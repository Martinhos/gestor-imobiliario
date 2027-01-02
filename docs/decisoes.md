# Diário de decisões

O que se decidiu, o que partiu e o que se aprendeu, com a data. As regras que
saíram daqui vivem no docs/design.md, escritas no presente e sem história; o
porquê comprido, as medições, os post-mortems e as correções de correções
ficam aqui, por ordem de data. Uma entrada não se reescreve quando deixa de
ser verdade: acrescenta-se uma nota com a data, ou uma entrada nova — e a
regra muda no design.md.

Como no design.md, as citações são ficheiro:símbolo, e o testes/docs.test.js
confere que cada uma aponta para código que existe.

Índice:

- 2026-09-08 · As formas dos gráficos deixam de ser paragens do Tab
- 2026-09-09 · O que aparece tarde, e o que não devia aparecer já
- 2026-09-09 · «Não tens nada» e «ainda não sabemos» são coisas diferentes
- 2026-09-09 · Os dados de exemplo, só onde fazem sentido
- 2026-09-09 · E o que a app FAZ antes de saber
- 2026-09-09 · A caixa de quem sai é a mesma caixa
- 2026-09-09 · A fita arranca do sítio
- 2026-09-09 · Não há planos
- 2026-09-09 · Ver a montra antes de a publicar
- 2026-09-09 · Um carregamento não pode misturar versões
- 2026-09-09 · A mesma consequência apanhou o dev — só produção guarda
- 2026-09-10 · «Quem manda na altura de trocar é a app» — só que a app não tinha como
- 2026-09-10 · A cache guardava coisas que não são a app
- 2026-09-10 · A cura não pode curar offline
- 2026-09-10 · Publicar sem subir a versão é publicar para meio de um carregamento
- 2026-09-10 · O ecrã que tranca a app não trancava nada
- 2026-09-10 · As ferramentas, e o que ficou de fora
- 2026-09-12 · A chave da navegação partiu produção
- 2026-09-13 · O addDays deixa de recuar um dia no verão
- 2026-09-15 · A avaliação de 2026-09-14, e o que ela mudou nas regras
- 2026-09-15 · A CSP sem «unsafe-inline»: os eventos e os estilos saem do HTML
- 2026-09-24 · O repositório passou a público
- 2026-09-24 · A app de dev instala-se ao lado da de produção
- 2026-09-29 · Um grupo partilha-se como grupo, e a vista geral começa pela jornada
- 2026-10-08 · O IRS ganha uma versão por ano, e a Declaração deixa de deduzir a mais
- 2026-10-12 · O que tinha ficado de fora do IRS entra
- 2026-10-17 · Uma cara nova, desenhada antes de escrita
- 2026-10-19 · Os erros dos robôs não são pedidos
- 2026-10-19 · A cara nova depois de usada, e a Declaração fica em dev
- 2026-10-20 · As listas imitam os Movimentos, e a nuvem diz se liga
- 2026-10-20 · A terceira volta da v40: sem saltos, por quartos, e sem o filtro de proprietário
- 2026-10-20 · A quarta volta da v40: o realce que o Samsung escurece, as fotos em carrossel e os quartos a partir do fim
- 2026-10-20 · A quinta volta da v40: o carrossel dos separadores, uma seleção só, os Inquilinos e as Visitas selecionáveis, o Anular que se afasta e o Início que não é uma casa
- 2026-10-22 · Um proprietário é uma conta: a lista das partilhas e o realce que ficava preso
- 2026-10-22 · O realce que ainda ficava, a ligação repetida e as listas por origem
- 2026-10-22 · Os Grupos nas Casas, a página Segurança e os títulos das secções sempre
- 2026-10-22 · Os grupos selecionáveis, o novo grupo no + e as folhas que se arrastam para fechar
- 2026-10-22 · Apagar um imóvel que não criei é sair dele
- 2026-10-22 · Duas escritas na mesma casa não se esmagam
- 2026-10-23 · A montra diz o valor nos primeiros segundos
- 2026-10-25 · A casa partilhada funde em vez de gravar por cima, e as tarefas guardam-se de uma vez
- 2026-10-25 · Os registos fundem como a casa
- 2026-10-25 · As miniaturas sobem com as fotos
- 2026-10-25 · Transferir a propriedade é um pedido que o outro aceita
- 2026-10-25 · As fotos a descer mostram que estão a chegar
- 2026-10-25 · Passar o controlo, não a propriedade
- 2026-10-26 · Passar o controlo pede a ligação a todos os comproprietários
- 2026-10-26 · Passar o controlo precisa do sim de todos os comproprietários
- 2026-10-27 · A app apresenta-se, e o ícone passa a cobalto
- 2026-10-28 · «Transferir o controlo», «Descarregar» e as frases sem género
- 2026-10-28 · Os tickets de QA
- 2026-10-28 · As sessões de teste no back office
- 2026-10-28 · Quem fecha uma apresentação a meio é perguntado, uma vez
- 2026-10-28 · Trinta sessões numa conta de teste
- 2026-10-28 · A segunda ronda de tickets de QA: o ano inteiro, os donos no seletor, os grupos nos filtros
- 2026-10-28 · Os tickets de QA com três estados: novos, em resolução, resolvidos
- 2026-10-28 · A pílula do QA no back office, com o qa.js da app
- 2026-10-28 · A hipoteca que começa no futuro
- 2026-10-28 · O dev só abre pela ligação do /test
- 2026-10-28 · A terceira ronda de tickets de QA
- 2026-10-28 · A APK de dev abre as ligações do /test
- 2026-10-28 · Os pedidos das pessoas decidem-se antes, e a resposta é da equipa
- 2026-10-29 · O rasto das pessoas, debaixo de um pseudónimo
- 2026-10-29 · A quarta ronda de QA e o email dos planeados em atraso
- 2026-10-29 · O «?» da Ajuda no lugar da nuvem
- 2026-10-29 · A quinta ronda de QA: nada antes da compra, o sync em lote e o rasto em palavras
- 2026-10-29 · A sexta ronda de QA: o email confirma-se, os limites contam, e os planeados começam hoje
- 2026-10-31 · O rasto de uma pessoa lê-se do mais recente para o mais antigo
- 2026-11-01 · Os gráficos mês a mês mostram os últimos 12 meses
- 2026-11-01 · A FINE preenche a hipoteca, com o Workers AI e só no dev
- 2026-11-03 · O cashflow acumulado da Visão geral é o do ano
- 2026-11-03 · Abrir a app começa na visão geral; recarregar fica onde estavas
- 2026-11-03 · A FINE mista com «base» e «contratada», e o visto do menu de escolha
- 2026-11-06 · Os filtros mostram o que dizem, o menu fecha ao toque, e a redução de spread tem prazo
- 2026-11-06 · A pesquisa não sai do documento enquanto se escreve
- 2026-11-06 · Criar é no +, o selo «personalizado», e o que rola por cima não rola a página
- 2026-11-08 · Um guia de declarar as rendas, sem prometer a Declaração
- 2026-11-08 · O IRS na montra como guia, e a pílula do QA nas páginas públicas
- 2026-11-08 · O «O que podes fazer» fecha-se, e a gaveta da montra fechada não ocupa espaço
- 2026-11-09 · O back office do dev abre com a sessão de teste
- 2026-11-09 · O back office com a navegação da app, e o kanban da equipa no lugar do Jira
- 2026-11-09 · O kanban à maneira da app: folhas, seletores, a prioridade em palavras e a ordem por coluna
- 2026-11-10 · Os tickets de QA nas colunas do kanban, nos dois sentidos
- 2026-11-11 · Em Human Tests decide-se em vez de mover, e comentar devolve o ticket a Auto Tests
- 2026-11-11 · A janela do back office tranca a página, e o rascunho do cartão fica no aparelho
- 2026-11-11 · A folha do kanban tem dois tamanhos, e não uma altura livre
- 2026-11-11 · O cartão por enviar fica no quadro, e pode haver vários
- 2026-11-11 · A janela segue o teclado; a folga só quando rolar não chega (KAN-110)
- 2026-11-11 · As tarefas por guardar ficam no aparelho até ao Guardar (KAN-105, a app)
- 2026-11-12 · O kanban é uma fonte de trabalho do Claude, como os tickets (KAN-5)
- 2026-11-12 · Os dados de exemplo têm um dono só: a própria conta (KAN-10, KAN-78)
- 2026-11-12 · Os tickets de segurança decidem-se com Aceitar e Recusar (KAN-114)
- 2026-11-12 · Em Human Tests aceita-se num toque, e recusar é explicar (KAN-116, KAN-117)
- 2026-11-12 · A pílula do QA é uma vista dos Erros do kanban (KAN-115)
- 2026-11-12 · Os anexos do kanban aceitam ficheiros, numa lista fechada pelos bytes (KAN-119)
- 2026-11-12 · A Declaração é sempre a tua: sai o seletor de proprietário (KAN-73)
- 2026-11-12 · A FINE verdadeira: as frases fixas da ficha passam por cima do modelo (KAN-15)
- 2026-11-12 · A leitura da FINE sai do dev, e a política de privacidade di-la (KAN-14)
- 2026-11-12 · A Declaração chega a produção
- 2026-11-12 · A Declaração na montra, no quarto ecrã
- 2026-11-13 · A Análise com abas, e a casca do telemóvel
- 2026-11-13 · A montra muda de foco: as rendas organizadas e o IRS preparado (KAN-123)
- 2026-11-13 · Os movimentos aceitam anexos: a fatura fica junto da despesa (KAN-122)
- 2026-11-14 · As rendas antigas de um contrato terminado, e o valor de cada mês (KAN-131, KAN-132, KAN-133)
- 2026-11-14 · As secções das tarefas passam a ser pastas (KAN-136, KAN-135)
- 2026-11-14 · Sem zoom na app, e as rendas antigas de um contrato em vigor (pedidos)
- 2026-11-15 · Comentar devolve a A fazer, e um toque a meio da saída de uma janela não carrega na de baixo (KAN-140)
- 2026-11-15 · A secção aberta pelo arrasto volta a fechar se nada lá cair (KAN-135)
- 2026-11-16 · Os cartões dos pedidos entram nas regras de Human Tests, e o back office sem zoom (KAN-137, KAN-138)
- 2026-11-16 · Confirmar um planeado regista o movimento no dia em que se confirma (KAN-141)
- 2026-11-17 · A pinça trava-se no próprio toque: o Samsung Internet passa por cima do viewport (KAN-137)
- 2026-11-17 · A vaga 1 da auditoria ao IRS: dados, motor, versões, termos, guia e a Declaração (KAN-126)
- 2026-11-17 · A vaga 2 da auditoria ao IRS: o fim dos contratos, os prazos da AT, a situação de cada ano e o reporte (KAN-127)
- 2026-11-18 · A vaga 3 da auditoria ao IRS: o bloco fiscal do contrato, as receitas da Declaração, os quadros raros e o guia (KAN-128)
- 2026-11-18 · A vaga 4 da auditoria ao IRS: os quadros raros nos formulários e na Declaração, a renda abaixo e os encargos do inquilino (KAN-129)
- 2026-11-23 · A ronda 1 das correções da auditoria ao IRS de raiz: o quadro 10, as categorias pelo id, as cópias e as quotas (KAN-147, KAN-148, KAN-149)
- 2026-11-23 · A ronda 2 das correções da auditoria ao IRS de raiz: rendas, taxas, gastos, textos e o caminho linear (KAN-150 a KAN-154)
- 2026-11-24 · O consumo à cabeça da Operação, com o gráfico de cada valor (KAN-144)
- 2026-11-24 · Staging, Adiado e Produção; a pílula «Tickets»; o promove só do que está em Staging (KAN-155 a KAN-158)
- 2026-11-25 · A data de celebração à vista, e as explicações do bloco fiscal no «?» (KAN-160, KAN-161)
- 2026-11-25 · Os subtickets KAN-N-X e o «O que testar» em lista numerada (KAN-159, KAN-162)
- 2026-11-26 · O Lab e os modelos de dados (KAN-167)
- 2026-11-27 · O IRS que o Martinho testou no telemóvel: a situação fiscal à cabeça, a folha de cálculo e a parte de cada quarto (KAN-126, KAN-127, KAN-128, KAN-129, KAN-152, KAN-153, KAN-154, KAN-170)
- 2026-11-27 · O contrato e os planeados como o Martinho os testou: a taxa, a comunicação, os encargos do inquilino e a renda paga em parte (KAN-169, KAN-126-10, KAN-127-18, KAN-129-3, KAN-129-4)
- 2026-11-27 · O Lab para uma sessão de testes seguida: tocar no modelo, setas entre tickets, Para depois e os subtickets por pai (KAN-165, KAN-167, KAN-168, KAN-171, KAN-172, KAN-173, KAN-174, KAN-164)
- 2026-11-28 · As respostas do Martinho à ronda de 11-27: as freguesias do INE, o pai virtual, os movimentos numa folha de cálculo e os Termos (KAN-173, KAN-171, KAN-174, KAN-175, KAN-176)
- 2026-11-30 · A ronda do kanban de 30/11: a seta das janelas, o seletor da coluna, a página IRS, os quartos, o «É só meu», as rendas pagas em parte, o Lab e a pílula (KAN-129, KAN-151, KAN-152, KAN-153, KAN-154, KAN-171, KAN-174, KAN-177, KAN-178, KAN-179, KAN-180, KAN-181, KAN-182)
- 2026-11-30 · O nome da coluna muda-se no próprio quadro (KAN-178)
- 2026-11-30 · Na importação do Splitwise escolhe-se a coluna de cada campo (KAN-185)
- 2026-11-30 · Os avisos do IRS que mandam fazer levam o botão que o faz, e os cinzentos o «Já vi» (KAN-183, KAN-184)
- 2026-11-30 · O Lab do back office sai do caminho das respostas-tipo (KAN-186)
- 2026-11-30 · A ficha do movimento anda pela lista filtrada (KAN-187)
- 2026-11-30 · A coluna do Anexo F muda-se em vários movimentos pela seleção (KAN-188)
- 2026-12-01 · A barra da seleção dos Movimentos tem só Editar e Apagar (KAN-188)
- 2026-12-01 · Na APK, o Google entra pelo browser (KAN-189)
- 2026-12-02 · A ficha com setas fica na altura máxima (KAN-187)
- 2026-12-02 · O aviso do reembolso do seguro diz porque pergunta e tem «Não é», que só esconde (KAN-183)
- 2026-12-02 · Na APK, a escolha de conta do Android, e o passe do aparelho no dev (KAN-189)
- 2026-12-02 · O «Não é» do reembolso do seguro passa a «Fechar» (KAN-183)
- 2026-12-02 · O «Já vi» e o «Mostrar» de «A tratar» com contorno (KAN-191)
- 2026-12-02 · Na APK, o teclado chega à WebView (KAN-192)
- 2026-12-02 · A escolha de conta pelo fluxo do botão, e a queda com a razão escrita (KAN-189)
- 2026-12-02 · Na APK, as Definições dizem a versão da app, e o APK chama-se Rendorium.apk (KAN-193)
- 2026-12-03 · Guias para senhorios: a página /guias, o «Guias» no cabeçalho e dois guias novos (KAN-195, KAN-196)
- 2026-12-03 · Os avisos ao inquilino contam pela chegada da carta (KAN-207)
- 2026-12-03 · As taxas do IRS de 2026 são as do Decreto-Lei 212/2026 (KAN-208)
- 2026-12-03 · A carta dos guias: proposta, formato de carta e copiar (KAN-210, KAN-211, KAN-212)
- 2026-12-03 · O botão do Google: três hashes da folha, sem unsafe-hashes (KAN-194)
- 2026-12-03 · O guia «Atualizar a renda»: uma cláusula acima dos 2,56 % (KAN-209)
- 2026-12-03 · A resposta curta e as perguntas frequentes nos guias (KAN-213)
- 2026-12-03 · O guia do IRS: as respostas do KAN-205 e duas correções (KAN-205)
- 2026-12-03 · O aviso do Discord liga ao pedido no back office, e a procura acha pelo id (KAN-219)
- 2026-12-03 · A seta de voltar ao topo nos guias, igual à da app e sem JavaScript (KAN-217)
- 2026-12-03 · A cláusula de atualização não tem teto na lei, mas tem limites (KAN-213)
- 2026-12-03 · As respostas das perguntas frequentes em lista, e «no Modelo 3» (KAN-205, KAN-213)
- 2026-12-03 · O guia «Renda em atraso» (KAN-198)
- 2026-12-03 · O guia «Recibos de renda eletrónicos» (KAN-199)
- 2026-12-03 · A fila do kanban.mjs conta como a pílula (KAN-222)
- 2026-12-03 · O guia «Comunicar o contrato às Finanças» (KAN-200)
- 2026-12-07 · O nome de outro guia leva a esse guia (KAN-225)
- 2026-12-07 · O passo de entrar num serviço do Portal leva à entrada do Portal (KAN-224)
- 2026-12-07 · As páginas públicas usam a marca da app, a casa (KAN-226)
- 2026-12-07 · A APK escreve as margens em todas as páginas (KAN-218, KAN-223)
- 2026-12-07 · O servidor MCP: as calculadoras dentro dos assistentes (KAN-214)
- 2026-12-07 · O guia «Acabar o contrato» (KAN-201)
- 2026-12-07 · O guia «Arrendar quartos» (KAN-202)
- 2026-12-07 · O guia «IMI e AIMI para senhorios» (KAN-204)
- 2026-12-07 · Os pedidos da Ajuda leem-se (KAN-229)
- 2026-12-07 · A caixa do pedido novo com o teclado da APK (KAN-228)
- 2026-12-07 · As tarefas com dia no calendário do telemóvel, por subscrição (KAN-227)
- 2026-12-07 · O simulador público estima o englobamento (KAN-197)
- 2026-12-07 · O guia «Mais-valias de uma casa arrendada», com simulador (KAN-203)
- 2026-12-07 · Os dados estruturados da montra (KAN-242, nascido do KAN-230)
- 2026-12-07 · A ligação do calendário passa a porta do dev (KAN-227 reaberto)
- 2026-12-07 · A ligação do calendário leva também as visitas e os planeados, à escolha (KAN-240)
- 2026-12-07 · Uma minuta tem tipo: carta ou contrato (KAN-235)
- 2026-12-07 · O IRS das mais-valias, passo a passo (KAN-203)
- 2026-12-07 · Os 20 anos exatos são o n.º 5 do art. 72.º, nos dois regimes (KAN-239)
- 2026-12-07 · A renovação proposta segue o 1096.º: três anos num contrato de habitação mais curto (KAN-233)
- 2026-12-07 · O teclado vale para todas as janelas (KAN-237)
- 2026-12-07 · O véu das janelas empilhadas da app segue o da pílula (KAN-232)
- 2026-12-07 · Puxar para atualizar, da app e em todo o lado (KAN-236)
- 2026-12-07 · As prestações do IMI pela nota de cada dono (KAN-231)
- 2026-12-07 · As perguntas frequentes na montra (KAN-243)
- 2026-12-09 · Uma ligação nova do calendário leva tudo, e chama-se pela marca (KAN-227)
- 2026-12-09 · As janelas que a de cima tapa não se pintam, e o corpo do ticket é opaco (KAN-245 reaberto)
- 2026-12-09 · A skill kanban acabou: tudo pela skill ticket
- 2026-12-09 · Um endereço só por página, e a raiz deixa de esconder as ligações partidas (KAN-253)
- 2026-12-09 · A /guias mostra os da época, e todos os guias pesquisam-se (KAN-254)
- 2026-12-11 · Os objetivos e os roadmaps: cada um os seus, nos dois back offices (KAN-498)
- 2026-12-11 · Os roadmaps têm skill própria, e não um ticket
- 2026-12-14 · Todo o valor de um registo escapa-se onde entra no HTML (KAN-462)
- 2026-12-14 · O anexo solto é de quem o carregou, o preso segue a casa (KAN-451, KAN-464)
- 2026-12-14 · A ficha do imóvel segue a regra dos anexos do colaborador (KAN-450)
- 2026-12-14 · O teto de espaço reserva-se na mesma instrução (KAN-379)
- 2026-12-14 · Terminar sessão pergunta se o aparelho é teu (KAN-452)
- 2026-12-14 · O teto da FINE por ambiente (KAN-378)
- 2026-12-14 · Sem «Ver planeados», as despesas fixas não saem do servidor (KAN-449)
- 2026-12-14 · O token de deploy só no passo que o usa, e as ações presas por SHA (KAN-448)
- 2026-12-14 · A APK deixa de entrar nas cópias de segurança do Android (KAN-368)
- 2026-12-14 · «Mudar email» no back office deixa o email por confirmar (KAN-457)
- 2026-12-14 · Sem listas de papéis, ninguém tem papel na equipa (KAN-377)
- 2026-12-14 · Um travão conta e decide numa instrução só (KAN-466)
- 2026-12-14 · O travão por conta conta só as falhas, e o aparelho conhecido entra (KAN-456)
- 2026-12-14 · Os emails de repor têm teto (KAN-453)
- 2026-12-14 · Recusar os termos pede a palavra-passe (KAN-454)
- 2026-12-14 · O repor confirma o email (KAN-375)
- 2026-12-14 · Mudar a palavra-passe anula os repor por usar (KAN-374)
- 2026-12-14 · Proteger a conta não depende de a confirmar (KAN-373)
- 2026-12-14 · A entrada e o repor fazem o mesmo trabalho com conta e sem ela (KAN-455)
- 2026-12-14 · A ligação do /test abre uma vez (KAN-376)
- 2026-12-14 · O ?entrar= só fora de produção, e pergunta antes de trocar de conta (KAN-465)
- 2026-12-14 · A porta do dev não diz a quem não entrou que ali há um ambiente de testes (KAN-372)
- 2026-12-14 · O back office num host só dele (KAN-467)
- 2026-12-14 · O perfil segue o gesto, não a partilha (KAN-463)
- 2026-12-15 · A ligação do /test é um código cifrado (KAN-376)
- 2026-12-16 · A matriz de autorização (KAN-491)
- 2026-12-16 · Cada cargo entra só no back office do seu ambiente (KAN-509)
- 2026-12-16 · O aceite de um ticket de segurança de produção chega ao dev (KAN-506)
- 2026-12-16 · O back office instala-se à parte (KAN-512)
- 2026-12-16 · A ficha só oferece adicionar anexos a quem pode (KAN-536)
- 2026-12-16 · Os componentes escapam o texto que recebem (KAN-535)
- 2026-12-16 · O ecrã «Confirma o teu email» deixa proteger a conta (KAN-537)
- 2026-12-16 · O Lab deixa uma conta de teste com o email por confirmar (KAN-537)
- 2026-12-16 · O Semgrep CE no CI, com as regras no repositório (KAN-477)
- 2026-12-16 · A equipa vê a conta só com a autorização da pessoa (KAN-528)
- 2026-12-16 · A equipa entra com chave de acesso, por convite do master (KAN-514)
- 2026-12-16 · Os desafios das chaves de acesso vivem na D1, não no KV (KAN-514)
- 2026-12-16 · A recuperação do master vai para um endereço fixo e não remove as chaves (KAN-514)
- 2026-12-16 · A sessão de chave é revista na base em cada pedido (KAN-514)
- 2026-12-16 · Os limites da entrada com chave não trancam a equipa (KAN-514)
- 2026-12-16 · A vista só de leitura da equipa (KAN-527)
- 2026-12-16 · O «Email por confirmar» é um modelo de dados, não um botão da pílula (KAN-537)
- 2026-12-17 · As pesquisas não guardam histórico no browser (KAN-543)
- 2026-12-17 · A vista da equipa é um ensaio (KAN-527)
- 2026-12-17 · A autorização da equipa passa a ser por pedido (KAN-528, KAN-527)
- 2026-12-17 · A Política diz quando mudou, sem pedir nova aceitação (KAN-528)
- 2026-12-17 · Os detalhes do cartão têm a moldura das janelas (KAN-541)
- 2026-12-17 · Um pedido toma-se, decide-se e só depois se conclui (KAN-545, KAN-527)
- 2026-12-17 · Os avisos no telemóvel vão pelo Firebase, só com o sim (KAN-527)
- 2026-12-17 · As notificações dizem o estado verdadeiro e o porquê de uma falha (KAN-527-13)
- 2026-12-17 · O cartão do kanban abre na janela de um ticket da pílula (KAN-541)
- 2026-12-18 · O pedido concluído leva o cartão a Staging (KAN-548, KAN-549)
- 2026-12-18 · Os Objetivos mandam o cabeçalho do back office (KAN-552, KAN-554)
- 2026-12-18 · Os dois back offices dizem onde se está (KAN-553)
- 2026-12-18 · Os objetivos são de cada pessoa, numa base da equipa (KAN-555)
- 2026-12-18 · As etiquetas dos objetivos filtram a lista (KAN-556)
- 2026-12-19 · As etiquetas dos objetivos vivem no objetivo aberto, e a lista tem o funil da app (KAN-556)
- 2026-12-19 · O aviso do ResizeObserver não é um erro (KAN-558)
- 2026-12-19 · Um planeado confirma-se antes do dia previsto (KAN-557)
- 2026-12-19 · Os guias do IRS das rendas e a lei de hoje (KAN-354, 360, 428, 421, 433, 430, 353, 352, 351, 350, 361)
- 2026-12-19 · O IMI das boas-vindas pela nota do dono (KAN-346)
- 2026-12-19 · Os prazos dos contratos e a lei (KAN-460, 443, 349, 418, 441, 442, 365)
- 2026-12-19 · Privacidade, Termos e retenção: o servidor exige os Termos, e a versão sobe (KAN-458, 438, 439, 437, 434, 363, 364, 340, 435, 436, 338)
- 2026-12-19 · Os outros guias e a lei de hoje (KAN-444, 440, 427, 343, 429, 432, 358, 359, 446, 426, 419, 354)
- 2026-12-19 · A Declaração do IRS e a lei de hoje (KAN-461, 445, 339, 342, 366, 423, 424, 425, 431, 356, 357)
- 2026-12-19 · A partilha não diz quem é dono (KAN-422)
- 2026-12-19 · Os modelos do contrato em PDF (KAN-459, 347, 348, 345)
- 2026-12-20 · A recusa do registo do service worker não é um erro (KAN-562)
- 2026-12-25 · O que se apagou não volta de um aparelho parado (KAN-568)
- 2026-12-25 · O gráfico da Operação segue os valores (KAN-563)
- 2026-12-25 · O «Voltar à app» do back office abre a app instalada (KAN-564)
- 2026-12-25 · Uma seleção para o prédio anterior a 1951 (KAN-348)
- 2026-12-25 · As explicações das categorias passam para um «?» (KAN-345)
- 2026-12-25 · A foto de perfil só se mostra com partilha aceite (KAN-565)
- 2026-12-25 · O Confirmar da ficha de um planeado confirma logo (KAN-557)
- 2026-12-25 · A versão nova dos Termos avisa-se também por email (KAN-364)
- 2026-12-26 · A ligação do /test só vale cifrada (KAN-540)
- 2026-12-26 · O «percurso» corre em todos os PRs, e o primeiro passo decide (KAN-551)
- 2026-12-26 · Os indicadores em português (KAN-405, KAN-410)
- 2026-12-26 · Três meses de renda por confirmar são três rendas (KAN-389, KAN-388)
- 2026-12-26 · Um aparelho vazio espera pelo servidor enquanto o pedido estiver a caminho (KAN-414)
- 2026-12-26 · A APK segue o tamanho de letra do telemóvel, até 130% (KAN-413)
- 2026-12-26 · O convite para ligar as contas entra no sino (KAN-381)
- 2026-12-26 · O código de cada conta chama-se «código de partilha» (KAN-399)
- 2026-12-26 · A pergunta do rasto espera pelo primeiro registo (KAN-268)
- 2026-12-26 · Os Termos também têm «Última alteração» (KAN-279)
- 2026-12-26 · O subtítulo do guia do IRS é a frase direta (KAN-274)
- 2026-12-26 · O contrato em PDF diz a atividade, os exemplares e o que falta (KAN-561, KAN-316, KAN-266, KAN-409)
- 2026-12-26 · Património líquido, e nunca capital próprio (KAN-405)
- 2026-12-26 · Os Termos não dizem a morada de quem opera (KAN-279, KAN-362)
- 2026-12-26 · A pergunta do rasto não aceita respostas no primeiro segundo (KAN-332)
- 2026-12-26 · Sem contrato, uma despesa diz sempre que não conta no IRS (KAN-416)
- 2026-12-26 · Nada se dá a testar sem os passos percorridos na app (KAN-416, KAN-408)
- 2026-12-31 · As fotos dos outros não se tornam a enviar (KAN-575)
- 2026-12-31 · Um grupo partilhado pode voltar a privado, e cada ação mostra-se logo (KAN-574)
- 2026-12-31 · Colaboradores, partilha e ficha do imóvel: cada ação mostra-se logo (KAN-576)
- 2026-12-31 · «Não fui eu» no email de confirmar (KAN-394)
- 2026-12-31 · Terminar um contrato num dia que ainda vem (KAN-577)
- 2026-12-31 · O acordo para acabar o contrato, em PDF (KAN-578)
- 2026-12-31 · «Dados oficiais», e não «Dados registais» (KAN-579)
- 2026-12-31 · Os movimentos antigos quando as quotas mudam (KAN-580)
- 2026-12-31 · «Pedir ajuda» nos avisos de falha (KAN-303)
- 2026-12-31 · O sino guarda o que já se leu (KAN-381)
- 2026-12-31 · Continuar a usar a app é aceitar os Termos novos (KAN-582)
- 2026-12-31 · As novidades de cada versão vão por email a todos (KAN-581)
- 2026-12-31 · As novidades por email só se escolhem nas Definições, em «Comunicações» (KAN-581, KAN-583)
- 2027-01-01 · O registo das ações vive 2 anos, sem o nome de quem apaga a conta (KAN-542)
- 2027-01-01 · A Avaliação sem rendas no ano usa os últimos 12 meses (KAN-591)
- 2027-01-01 · As imagens de uma nota do Claude são anexos do cartão (KAN-497)
- 2027-01-01 · «Aceitar e pedir mais» são dois pedidos (KAN-493)
- 2027-01-01 · O resolver pede as respostas aos pontos cegos (KAN-483)
- 2027-01-01 · Um pedido de ajuda reabre com «Não ficou resolvido» (KAN-534)
- 2027-01-01 · Os feriados contam como dias úteis na caixa dos pedidos (KAN-532)
- 2027-01-01 · O CI corre-se em casa pelo próprio testes.yml (KAN-481)
- 2027-01-01 · A bateria em três fusos, e o check «testes» a juntar (KAN-487)
- 2027-01-01 · Os registos do servidor voltaram (KAN-484)
- 2027-01-01 · Porque não se dão 10 % das pessoas à versão nova (KAN-475)
- 2027-01-01 · A referência dos ecrãs é um commit, e não imagens no repositório (KAN-490)
- 2027-01-01 · O dia fixo do servidor é uma entrada à parte, e não uma variável (KAN-490)
- 2027-01-01 · O planeado de quem colabora julga-se pelo que está na base (KAN-588)
- 2027-01-01 · Um pedido sobre os dados pessoais não se recusa (KAN-525)
- 2027-01-01 · A cópia dos dados faz-se no servidor, com um teste que a compara com a da app (KAN-523)
- 2027-01-01 · Os tipos conferidos pelo tsc, sem compilar (KAN-478)
- 2027-01-01 · A mutação só nas linhas mudadas (KAN-474)
- 2027-01-01 · A mutação corre todas as semanas, à parte (KAN-473)
- 2027-01-01 · Os erros de produção chegam ao dev pela base da equipa (KAN-507)
- 2027-01-01 · O quadro não vai à produção, só o ponto de cada cartão (KAN-504)
- 2027-01-01 · O bot confere o ambiente antes de tudo (KAN-508)
- 2027-01-01 · A faixa de incidente vive no servidor da app, com um prazo obrigatório (KAN-526)
- 2027-01-01 · Os avisos da equipa saem do worker, sem serviço pelo meio (KAN-513)
- 2027-01-01 · O que se apaga esvazia-se, e a linha fica (KAN-595)
- 2027-01-01 · Só a pessoa ganha prazo ao reabrir um pedido sobre os dados (KAN-525)
- 2027-01-02 · O .zip da cópia monta-se no aparelho (KAN-603)

## 2026-09-08 · As formas dos gráficos deixam de ser paragens do Tab
A lista das dívidas tinha como «média» uma coisa que se via a usar o teclado:
cada barra e cada arco de cada gráfico era uma paragem do Tab anunciada como
botão — catorze das trinta e nove na visão geral —, porque o tornarFocavel
(vistas.js:tornarFocavel) dá tabindex e role=button a tudo o que tem onclick,
e cada forma tinha um para abrir o balão da dica.

Fechou-se no gráfico e não no tornarFocavel: o balão saiu de vez (a legenda e
as linhas já diziam o que ele repetia), as barras, as linhas e as barras
horizontais deixaram de ter onclick, e o gráfico ganhou uma descrição só
(graficos.js:descricaoDoGrafico). Medido: de 37 formas alcançáveis pelo Tab
para zero. A regra está em «Um gráfico lê-se com o dedo», no design.md.

A entrada ficou na lista das dívidas até 2026-09-15, a citar como caminho da
dica um ajudante que já ninguém chamava (o hit do graficos.js, apagado nesse
dia). Na lista ficou só o que resta dela: as fatias do donut e os itens da
legenda, que têm toque a sério — entrar na categoria.

## 2026-09-09 · O que aparece tarde, e o que não devia aparecer já
Ao abrir a visão geral havia cerca de um segundo em que o ecrã dizia duas
coisas erradas.

**O sino anunciava um número que ainda não sabia.** A conta sai em parte do
que está guardado no aparelho e em parte do que o servidor manda
(notificacoes.js:notifConta). Ao abrir, a app pinta com o que tem em casa — e
se esses planeados já foram confirmados noutro lado, o sino anuncia um atraso
que já não existe, e corrige-se um segundo depois. Um número errado durante
um segundo é pior do que nenhum, pela mesma razão que o selo de sincronização
tem três estados: o silêncio era ambíguo.

A primeira tentativa fez o crachá esperar pelo `CW._pulled` («já falámos com o
servidor»), e não chegou: **a raiz não era o sino**. Está em arranque.js, antes
de haver servidor nenhum. A app corre o `syncAllContractRecs` sobre o que está
guardado no aparelho e decide dali o que falta confirmar; se essa renda já foi
confirmada noutro lado, o aparelho ainda não sabe. Nasce um «por confirmar» que
não existe — e **três sítios** o afirmavam: o crachá do sino, o cartão dos
movimentos por confirmar (planeados.js:pendingCard) e o aviso dos 600 ms do
arranque. Um segundo depois o estado chega, o `render` refaz tudo, e as três
coisas desaparecem à frente de quem estava a olhar.

O trabalho do arranque fica: é preciso, e o pull corrige-o. O que passa a
esperar é o que a app **afirma**, pela mesma regra nos três sítios
(espera.js:sabemosOEstado). O aviso do arranque, além de esperar, só conta
as rendas nessa altura — contá-las antes era guardar o número errado.

**E a espera tem de acabar.** Medir «o servidor já falou» era o erro seguinte:
sem rede isso nunca acontece, e o sino ficava calado *para sempre* num aparelho
offline — trocar um erro de um segundo por um silêncio permanente é mau
negócio. Acaba em três alturas (nucleo.js:fimDaEspera): o servidor falou, o
pedido falhou, ou já passaram seis segundos e a rede ficou pendurada. Nas duas
últimas o que está no aparelho é tudo o que há, e diz-se.

O `CW._pulled` fica como está, e distinto: a página dos cargos precisa dele
para não confundir «não tens colaboradores» com «ainda não sabemos», e aí a
resposta certa é dizer que se está à espera — coisa que um crachá não sabe
fazer. Numa app sem nuvem, ou sem sessão iniciada, não há espera nenhuma.

### E o guarda não valia na pintura que interessa

A primeira versão do guarda perguntava «há `window.CW`?». O `app/arranque.js`
corre **antes** do `cloud/nucleo.js` (é a ordem do index.html), e na primeira
pintura — a única que se vê antes de o servidor falar — o `CW` ainda não
existe. O guarda respondia «não há nuvem, diz tudo» exatamente no instante em
que devia calar-se, e o sintoma continuava lá, intacto.

A pergunta certa não é «a nuvem já carregou?», é **«há sessão?»** — e isso
sabe-se do aparelho, sem depender de ordem nenhuma: a sessão está no
localStorage muito antes de a nuvem a ler (espera.js:haSessao). A chave
passou a viver em dados.js, com o resto do armazenamento, e o cloud/nucleo.js
usa a mesma — duas verdades sobre onde está a sessão seria pior do que o
problema.

Pelo caminho, mais dois do mesmo: o crachá dos «Planeados» no menu e na barra
de baixo contava a mesma lista velha (navegacao.js:buildNav), e o tecto de seis
segundos estava armado dentro do `startSync`, que só corre depois de o
`GET /api/me` responder — com esse pedido pendurado, o tecto nunca chegava a
existir. Passa a armar-se onde a sessão se lê, que é onde se sabe que há por
que esperar.

## 2026-09-09 · «Não tens nada» e «ainda não sabemos» são coisas diferentes
A base local vive numa chave só — `gi_v13` (dados.js) —, e não uma por conta.
Terminar sessão não a limpa, e por isso o `finishLogin` tem de a apagar quando
quem entra é outra pessoa (entrada.js): a alternativa era mostrar os imóveis de
um a outro. Está certo.

(Revisto a 2026-12-14, KAN-452: terminar sessão pergunta se o aparelho é teu,
e só quem diz que é fica com a base.)

O que estava errado era o que vinha a seguir. A app pintava essa base vazia e
afirmava **«Ainda não há nada registado»** a quem tem doze imóveis, com um
botão de **«Carregar exemplo»** ao lado — e o `seed()` não acrescenta:
substitui a base inteira e acaba em `save()`, que a nuvem embrulha para agendar
um envio (nucleo.js). A frase era falsa e o botão era uma armadilha.

E não é «uma vez por aparelho», como cheguei a dizer: é em **todos os logins**
de quem partilha o aparelho com outra conta, mais a navegação privada, o
armazenamento limpo pelo browser, a app reinstalada, e todos os arranques num
aparelho onde o armazenamento está cheio ou vedado.

Nove ecrãs afirmavam o vazio: a visão geral, os imóveis, os contratos, os
inquilinos, os proprietários, os movimentos, as visitas, os créditos e a
avaliação. Passam todos pelo `esperaDoServidor()` (espera.js), que só fala
quando não se sabe **mesmo** nada — sessão à espera do primeiro estado e base
local inteiramente vazia. Quem tem dados cá nunca o vê; uma conta nova vê-o um
instante antes do «ainda não há nada registado» verdadeiro. Duas frases certas,
em vez de uma errada.

É o molde que a página dos cargos já usava (partilha.js), e pela mesma razão:
dizer «não tens» a quem tem parece perda de dados.

Junto com isto, o `finishLogin` passou a limpar o `CW.state`: ele não está
guardado no aparelho, mas sobrevivia a uma troca de conta na mesma página, e
quem entrava a seguir via os cargos, os colaboradores e as ligações de quem
saiu até o primeiro estado chegar.

## 2026-09-09 · Os dados de exemplo, só onde fazem sentido
Em produção não se carregam dados de exemplo: quem chega à app a sério deve
encontrá-la vazia e ser levado pelos primeiros passos. O ambiente vem do
servidor (`/api/auth/config` devolve `env.ENV_NAME` ou `'producao'`), e até a
resposta chegar vale `'producao'` — o lado seguro.

O que mudou foi **onde** se decide. O botão chegou a ser apagado do DOM depois
de cada `render`, e isso tinha um furo: a pesquisa das listas repinta pela via
parcial (vistas.js:refrescarListasVivas), que não passa pelo `render`, e por lá
o botão voltava — bastava escrever uma letra na pesquisa dos imóveis. Agora
pergunta-se **antes de escrever** (espera.js:podeExemplo). Perguntar antes
de escrever não tem furos; o embrulho do `seed` fica como fecho, para o caso de
alguém lá chegar por outro caminho.

**A variação do ano anterior chegava tarde.** Estava à espera de tempo morto —
`requestIdleCallback` com 400 ms de tecto — e num arranque cheio o tempo morto
não chega. Passa para o **quadro seguinte**: não bloqueia a primeira pintura e
ninguém vê a espera. Num separador escondido o quadro nunca corre, e aí
pinta-se já: não há pintura nenhuma para atrasar e ninguém está a ver.

**E o ano não cabia.** A silhueta, a percentagem e o «2025: 8 100 €» numa
linha de 22px: o terceiro era o último a caber e o primeiro a ser cortado
pelas reticências — desaparecia, e sem ele a percentagem não diz de que
números fala (é o mesmo princípio do «face a»). Passa para a linha de baixo, e
o cartão cresce com ele (estilos.css:.kserie). A altura continua **dada**, e
não a do conteúdo: a caixa nasce vazia e é enchida depois, e sem uma altura
fixa tudo o que está por baixo saltava quando a variação aparecesse.

Medido depois, em 375px: a caixa com 38px, a silhueta e a percentagem em cima,
o ano e o valor em baixo, nada cortado. E em cinco separadores, entre os 30ms
e os 1230ms depois de pintar, mais nada muda — o único movimento tardio que
resta é a contagem dos números, que é deliberada.

## 2026-09-09 · E o que a app FAZ antes de saber
Calar o que a app afirma resolveu metade. A outra metade é o que ela **faz** a
partir do mesmo estado pré-pull — e aí três coisas eram irreversíveis. Vieram
todas de uma auditoria em paralelo, com cada achado posto à prova por dois
céticos; sete sobreviveram, de dezasseis levantados.

**O push apagava por diferença.** O retrato do servidor (`snap`) é por
utilizador e **não** se apaga ao sair; o db é apagado no `finishLogin` quando
quem entra é outra conta. Base vazia mais retrato cheio lê-se como «apagou
tudo», e o `pushNow` gerava um `del` para cada chave. Bastava um `save()` na
janela entre entrar e o estado chegar — o `notifPartilha` grava a marca de
leitura logo na primeira contagem — para o envio partir. As remoções por
diferença passam a esperar pelo primeiro estado (nucleo.js:pushNow); os `put`
seguem, porque acrescentar não destrói nada. E o `finishLogin` larga também o
retrato: sem retrato não há sequer diferença para ler.

**Arrumar a despensa chegava à nuvem.** O `cleanFiles` decide o que é órfão a
partir do db, e no arranque o db é o que está no aparelho. Pior: o `idbDel`
está embrulhado pela nuvem para mandar um `DELETE /api/files/:id`, porque
«apagar o anexo» é apagá-lo em todo o lado. Uma arrumação local podia assim
destruir no servidor fotos, PDF de contratos e documentos de hipotecas que este
aparelho ainda não sabia que existiam. Separaram-se as duas operações: o
`idbDelLocal` deita fora o blob **daqui**, e é esse que a limpeza usa; e a
limpeza espera por saber antes de decidir o que é lixo.

**Os lembretes do telemóvel ficavam com a versão velha.** São agendados no
arranque, e o `applyState` grava com `rawSet` — que não passa pelo `save()`,
onde o `scheduleReminders` vive. Uma renda confirmada no computador continuava
a tocar no telemóvel no dia certo. Passa a reagendar-se a seguir ao db novo.

**E o arranque derivava às escuras.** O `syncAllContractRecs` e o
`syncAllLoanRecs` não são leituras: escrevem em `db.recurring`. Criam a renda
planeada, movem o cursor — e **apagam**: as duas deitam fora as recorrências
automáticas cujo contrato ou cuja hipoteca já não aparecem no db. No arranque o
db é o que está neste aparelho, e aí «já não aparece» quer muitas vezes dizer
«ainda não sei que existe»: o estado do servidor não chegou, ou chegou sem os
movimentos de um imóvel onde o cargo não abre as finanças. O `save()` a seguir
gravava isso no disco e agendava um envio — e um colaborador com `rec.add`
pode gravar o `next` de um planeado alheio, portanto a decisão tomada às
escuras subia.

Chegou a pôr-se a hipótese de a app ficar **só de leitura sem rede**. Não é a
regra certa, por três razões. Não é o problema: a escrita é automática, não é
de ninguém, e acontece com rede e sem rede. O `navigator.onLine` mente
exatamente no caso que interessa — wifi de hotel com portal cativo, TCP aceite,
resposta que nunca chega. E o `web/sw.js` promete o contrário logo na primeira
linha: «a app abre offline (a API sincroniza quando voltar a rede)» — é offline
que mais se precisa de escrever, na cave do prédio ou no imóvel sem cobertura.

O estado em que a app não deve **decidir** não é «sem rede»: é «antes de
saber». As derivações passam para o `derivarDoArranque` (arranque.js), atrás do
mesmo guarda. E adiar não custa nada offline, porque a espera tem tecto: sem
rede o pedido falha depressa e a espera acaba logo; no pior caso são seis
segundos; sem sessão nenhuma, corre na mesma linha.

E dois ecrãs continuavam a afirmar o que o sino já calava: o cartão dos
**Prazos** (um aviso silenciado noutro aparelho reaparecia, com selo vermelho)
e o `decoratePending`, que escreve «1 movimento por confirmar» nos cartões dos
contratos. Este último era o pior de todos: tinha lá o botão **Confirmar**, e
confirmar um fantasma criava a renda em duplicado — o `rendaJaLancada` não via
o movimento verdadeiro, porque ele ainda não tinha chegado.

## 2026-09-09 · A caixa de quem sai é a mesma caixa
A fita dos separadores saltava antes de deslizar: o ecrã dava um pulo, parecia
assentar um pouco mais abaixo, e só depois começava a correr para o lado.

Medido no browser, no instante zero da travessia: um cartão que estava em
y=282 aparecia em y=252, 15px mais à esquerda e 30px mais largo. A causa é o
`velho` — a caixa para onde os filhos do `#view` são mudados enquanto ele
repinta. Era um `<div>` pelado, e o `#view` tem a classe `.wrap`, que é quem
lhe dá o espaçamento lateral. Sem ela o conteúdo estica-se de encosto a
encosto, as linhas voltam a partir noutro sítio, os blocos encurtam, e tudo o
que está em baixo sobe. O olho lê isso como um salto — e o deslize, que só
começa no quadro seguinte, aparece depois dele.

A classe vai copiada do próprio `#view`, e não escrita à mão: se um dia o
`.wrap` mudar de nome ou ganhar companhia, isto acompanha. Menos o `.entra` —
essa é a que manda os gráficos desenharem-se de novo, e quem está a sair não
volta a entrar em cena. A largura leva `box-sizing:border-box`, senão o
espaçamento reposto empurrava o conteúdo para fora da medida que foi tirada.

Depois da correção, o mesmo cartão fica em y=282, x=15, com 345px — salto zero
nos três eixos.

## 2026-09-09 · A fita arranca do sítio
Corrigido o salto, ficava o arranque: a travessia entrava a andar, sem
aceleração nenhuma.

As duas fitas — a dos separadores (`deslizarPainel`) e a das listas
(`correrAFita`) — usavam a `--curva-entra`, que é a curva de quem **chega**:
sai à velocidade máxima e vai abrandando. Num elemento que aparece, está
certo. Numa fita que estava parada, não. Medido no browser, na mesma animação,
com uma curva e com a outra:

| tempo | `--curva-entra` | `--curva-fita` |
|---|---|---|
| 17 ms | **17%** do caminho | 1% |
| 34 ms | **30%** | 3% |
| 68 ms | 50% | 13% |
| 102 ms | 64% | 37% |

Trinta por cento do percurso em dois fotogramas: é isso que se lê como um
empurrão.

A curva nova sai das duas que já existiam — o arranque da `--curva-sai`
(`.4,0`) com a chegada da `--curva-entra` (`.2,1`) —, o que lhe dá velocidade
zero à partida **e** à chegada. E é **uma só** para os dois painéis de
propósito: eles viajam agarrados, e curvas diferentes abriam uma fenda entre
eles a meio do caminho.

O `aplicarContinuidade` fica com a `--curva-entra`: as peças soltas que se
acompanham entre repinturas estão mesmo a chegar a um sítio, e para essas a
curva de chegada é a certa.

## 2026-09-09 · Não há planos
Havia três escalões — `free` (3 imóveis, sem contratos nem planeados), `plus`
(10) e `pro` (sem limite) —, um interruptor no back office que marcava a data
em que passavam a valer, e um aviso de 30 dias que os Termos prometiam. Estava
tudo escrito e suspenso pelo modo de demonstração.

A intenção mudou: é um projeto pessoal, e a utilização é gratuita sem escalões
nem limites. Saiu tudo.

**A remoção espalhou-se por quinze ficheiros**, e a ordem importava: o módulo
dos planos era importado estaticamente por `lib/acesso.js`, `rotas/casas.js` e
`rotas/sync.js`, portanto apagá-lo primeiro rebentava o arranque do worker. Primeiro o back office, depois os chamadores e o cliente, e só no fim o
ficheiro.

Três coisas que valem a regra, e que um levantamento cuidadoso apanhou antes de
partirem alguma coisa:

**A coluna `users.plan` não se apaga.** A D1 não tem `DROP COLUMN` reversível, e
o `restaurar.js` constrói o `INSERT` com as colunas do despejo — uma coluna a
menos partia a reposição de qualquer cópia tirada antes disto. Deixa de se ler,
que custa zero e mantém a porta aberta.

**O 403 fica.** O ramo do 402 vivia colado ao do 403 na mesma cadeia de
`else-if`, e o do 403 é o que diz a quem escreve num imóvel de colaboração sem
permissão que o registo não subiu. Levá-lo à frente devolvia o bug que o
comentário do `recusaRegisto` diz ter sido corrigido.

**O `lib/limites.js` não é dos planos.** Estava arrumado no mesmo capítulo da
documentação, mas é o travão contra força bruta. O capítulo passou a chamar-se
o que é.

E os Termos deixaram de prometer o que já não existe: a §3 perdeu a suspensão
dos limites e o aviso dos 30 dias, e a §6 passou de «Utilização gratuita e
limites» a «Utilização gratuita», com os três marcadores substituídos pela
única frase que continua verdadeira.

## 2026-09-09 · Ver a montra antes de a publicar
A página de entrada só era servida no domínio raiz, portanto a única maneira de
a ver era **publicá-la**: o `dev.rendorium.com` servia a app, e o servidor local
também. Quem lhe mexesse escrevia às cegas.

Passa a haver **`/montra`** em qualquer endereço. Em produção é um atalho
inofensivo para o que já está em «/»; fora dela é a única porta, porque a raiz
do dev tem de continuar a ser a app — é para isso que esse ambiente serve. Os
documentos legais respondem em todo o lado pela mesma razão, e não colidem com
nada: a app é uma página só, sem rotas.

Fora do domínio raiz as duas páginas levam `noindex` e não declaram `canonical`
nem `og`. Duas cópias da mesma página indexadas são uma a competir com a outra,
e um `og` que aponta para produção a partir do dev mente a quem partilhar a
ligação. Nos documentos, o «início» aponta para `/montra` em vez de «/» — ali a
raiz é a app.

Chegou a pôr-se a hipótese de um comando do Discord para isto. Não é a forma
certa: o problema não era faltar um atalho, era não haver **para onde apontar**.
Os comandos do bot existem para o que precisa de identidade ou de estado — uma
sessão de teste com um token por pessoa; uma página pública é um endereço, e um
endereço que nunca muda é um favorito.

## 2026-09-09 · Um carregamento não pode misturar versões
A v31 chegou a produção e a app **não arrancava**: `ReferenceError` em cadeia —
`LS_SESSAO`, `CW`, `ic`, `go`, `idbPut` — e um ecrã em branco.

A prova de que era mistura de versões está numa linha só. O
`LS_SESSAO is not defined` em `cloud/nucleo.js:4` só é possível com o
`nucleo.js` da **v31** (a única versão com `var LS_USER = LS_SESSAO`) e o
`dados.js` da **v30** (a única sem a constante) — no mesmo carregamento.

Duas causas, ambas no service worker:

**O `skipWaiting()`.** O worker novo assumia o controlo a meio do
carregamento: os primeiros `<script>` vinham do worker antigo, servidos da
cache da versão anterior; os seguintes do novo. Como os endereços dos
ficheiros não levam versão no nome, nada detetava a troca. É o motivo pelo
qual não se chama `skipWaiting()` sem ficheiros versionados no endereço.

**O `caches.match(pedido)` sem `cacheName`.** Procura em *todas* as caches. Um
`fetch` que falhasse era respondido com o ficheiro da versão anterior, em
silêncio, enquanto os irmãos vinham da rede já com a nova.

O worker passa a servir tudo da **mesma cache**, cheia de uma vez no
`install`, e o worker novo **espera**. Quem manda na altura de trocar é a app,
que já tinha esse caminho: o `verificarVersao` lê o `/versao.json`, limpa as
caches e recarrega uma vez, à vista.

> Este último parágrafo estava errado quando se escreveu, e ficou assim uma
> semana: a app não tinha canal nenhum para mandar o worker trocar, e a versão
> nova chegava por um efeito lateral. Está corrigido mais abaixo, em «Quem manda
> na altura de trocar é a app — só que a app não tinha como».

### E quem já estava partido não se curava sozinho

Esta é a metade que importa mais. Um arranque que falha assim é um ecrã em
branco — e o código que sabe atualizar a app é precisamente o que não chegou a
carregar. Sem mais nada, essas pessoas ficavam presas até fecharem tudo.

Por isso o `index.html` ganhou uma rede de segurança **inline e antes de todos
os `<script>`**, que não depende de ficheiro nenhum: um `<script>` que não
carrega, ou um símbolo que devia existir e não existe, limpam o que está
guardado, largam o service worker e recarregam. Uma vez por sessão — uma
recarga que não resolve não se repete.

Testado como se testa uma cura: envenenou-se a cache com um `dados.js` sem a
constante, reproduzindo a avaria exata de produção. A rede apanhou-a, limpou,
recarregou, e a app arrancou.

Uma consequência a registar: com cache primeiro, um servidor local serviria
ficheiros velhos até a versão mudar. O service worker deixa de se registar em
`localhost` — localhost não é uma publicação.

## 2026-09-09 · A mesma consequência apanhou o dev — só produção guarda
Ficou escrito aqui que o dev mantinha a cache «que é onde as travessias entre
versões a sério se exercitam». **O raciocínio estava errado**, e custou um dia
de trabalho invisível: as travessias acontecem quando a VERSÃO muda, e no dev
ela não muda — publica-se dezenas de vezes com a mesma. A cache chama-se pela
versão, portanto nunca rodava, e o ambiente congelava no primeiro carregamento
dessa versão. Publicava-se, atualizava-se a página, e não acontecia nada: a
cache respondia antes da rede.

Agora só produção guarda. Fora dela o worker existe — o PWA instala-se, o
manifesto vale — mas deixa passar tudo à rede: sempre fresco, e sem poder
misturar versões porque não guarda nenhuma. O caminho da cache exercita-se onde
importa, que é onde há utilizadores e onde a versão sobe a cada publicação.

E a regra diz quem **não** é produção, não quem é. Esteve ao contrário —
`hostname === 'app.rendorium.com'` — e uma auditoria antes de promover apanhou
o que isso deixava de fora: o `wrangler.toml` liga o `workers.dev` **à mão**,
com o comentário de que as instalações antigas (PWA e APK) apontam para lá e
não podem partir. Essas pessoas estão em produção, e a regra tratava-as como se
não estivessem: perderiam o offline, em silêncio.

Os ambientes que **não** são produção sabem-se todos — o localhost, o
`dev.rendorium.com` e o endereço do worker de dev. Os de produção, não: há os
de hoje e os que ficaram de ontem. Por isso a lista é a dos primeiros. E o
teste passou a correr a regra em vez de fixar o literal, porque fixar o literal
foi precisamente o que não apanhou a omissão.

E a transição desenrasca-se sozinha: fora de produção o worker novo assume já
(`skipWaiting`, seguro aqui porque não há cache a proteger) e apaga **todas** as
caches no `activate`. Quem ficou preso numa publicação anterior sai na primeira
navegação, sem ter de limpar nada à mão. Medido: duas caches com ficheiros
envenenados, uma navegação, e ficam zero.

## 2026-09-10 · «Quem manda na altura de trocar é a app» — só que a app não tinha como
Ficou escrito aqui, e no `web/sw.js`, que tirar o `skipWaiting()` era seguro
porque a app decidia a troca. **Metade disso não existia.** Uma auditoria
adversarial ao caminho inteiro — seis levantamentos independentes, cada achado
entregue a um cético com o ónus de o derrubar — foi buscar a frase ao código e
não a encontrou: em todo o `web/` não havia um `postMessage`, um
`registration.waiting`, um `controllerchange` nem um ouvinte de `message` no
worker. As únicas chamadas ao service worker eram registar, `update()` e
`unregister()`.

E o passo que faltava não é acessório: **um `location.reload()` não promove um
worker em espera.** O documento antigo e o novo sobrepõem-se, o registo nunca
fica sem clientes, e o passo de ativação não corre — é a razão de existir do
`skipWaiting` e do «Update on reload» das ferramentas do browser.

O que a app fazia era outra coisa, por efeito lateral: apagava **todas** as
caches e recarregava. Como o worker antigo continuava a mandar e a cache dele
tinha desaparecido, tudo ia à rede, e da rede vinha a versão nova. Funcionava,
e trazia três consequências que ninguém tinha visto:

- a cache que se apagava incluía a que o worker em espera **acabara de encher**
  no `install` dele — a versão nova inteira, gravada de uma vez. O `install`
  corre uma só vez por worker, e um `caches.open` sobre um nome apagado devolve
  uma cache nova e vazia, sem se queixar;
- o worker antigo recriava a cache com o nome da versão **antiga** e enchia-a
  ficheiro a ficheiro com o que a rede desse, que já era a versão nova. A
  atomicidade do `addAll` — a invariante que resolveu a v31 — deixava de valer
  para lá do primeiro carregamento;
- e o botão «Atualizar» destruía a única cópia local **antes** de saber se havia
  substituta. Sem rede, quem lhe carregasse ficava sem app. O ecrã que tranca a
  app por a versão ser velha demais leva a esse botão, e não a mais nenhum.

Agora pede-se. O worker atende um `{tipo:'assumir'}` e só nessa mensagem chama
`skipWaiting()`. A diferença para o que partiu a v31 é toda: aquele acontecia a
meio de um carregamento; este só acontece depois de a app já ter decidido
recarregar, portanto não há carregamento nenhum para partir.

E a troca vale mais do que evitar o estrago. Um worker que chega a «em espera» é
a **prova** de que a versão nova está inteira em disco, porque o `install` dele é
um `addAll`, que só termina com todos os ficheiros lá dentro. Trocar por ali é
arrancar de uma cache construída de uma vez — que era, desde o início, a razão de
o desenho ser este.

O machado fica, porque continua a ser preciso: quando não há worker em espera, é
ele que faz a versão nova chegar a um separador que ficou aberto. Mas passa a
poupar a cache da versão para onde se vai, deixa de ficar pendurado num `update()`
sem tecto, e no botão só corre depois de o servidor responder — com uma sonda
curta, porque uma rede que fica à espera não é uma rede. E o `activate` de
qualquer worker que ative com a cache vazia volta a enchê-la, de uma vez.

Uma nota sobre o registo: passou a `updateViaCache: 'none'`. O valor por omissão
é `'imports'`, e o `sw.js` é igual entre versões de propósito — o que muda é o
`/avisos.js` que ele importa. Detetar a versão nova ficava a depender dos
cabeçalhos de cache de um ficheiro.

## 2026-09-10 · A cache guardava coisas que não são a app
A mesma auditoria trouxe um segundo grupo de achados, todos com a mesma raiz: a
regra do `fetch` era uma **lista de exclusões** — guardava-se tudo o que não
fosse `/api/`, `/versao.json` ou de outro método. O que passa por lá é mais do
que parece, porque o Cache API **não lê `Cache-Control` nenhum**: um
`no-store` do servidor não impede nada.

O caso que dói: o back office `/equipa` responde no mesmo endereço da app e está
dentro do âmbito do worker. A página do já autenticado sai com 200 e ia para a
cache **com a sessão da equipa lá dentro**, para depois ser servida do disco sem
o servidor ser consultado — e, quando a sessão expirasse, um ciclo de recargas.
Ironicamente a página do não autenticado escapava por acaso, porque sai com 401.
Pelo mesmo caminho entravam o `/termos`, o `/privacidade`, a montra e o APK, e
nada tinha tecto: a cache crescia até a quota estoirar, que é exatamente onde o
`install` do worker seguinte deixa de caber.

Agora é uma **lista de permissão**: `SHELL.indexOf(url.pathname) < 0` e sai. A
cache tem o tamanho que o `install` lhe deu e mais nada. Acrescentou-se também
uma verificação de origem, que faltava — o filtro era só por caminho.

E há um segundo defeito, este independente de tudo o resto e sem precisar de
worker nenhum a trocar. O `Cache.match` compara o **URL inteiro, query
incluída**, e a `SHELL` só tem `/` e `/index.html`. Qualquer aterragem com
parâmetros — e são as ligações que o produto envia por email: `?entrar=`,
`?repor=`, `?convite=`, `?ligar=`, `?criar=1` — falhava **sempre** na cache e ia
buscar o `index.html` à rede, enquanto os `<script src>` que ele referencia,
sendo caminhos sem query, acertavam na cache da versão antiga. Metade de cada
versão na mesma página: a avaria da v31, por uma porta que ninguém tinha olhado.
Bastava uma cache coerente e uma publicação pelo meio.

A chave de uma navegação passa a ser sempre `/index.html`, seja qual for o
endereço que a pessoa clicou. De caminho, deixam de ficar gravados em disco, como
chaves de cache, endereços que levam segredos lá dentro — o contrário do que o
resto do código faz de propósito (o `history.replaceState` que tira o token da
barra, o `mascararTokens` dos relatos, o `Referrer-Policy: no-referrer`).

> Nota de 2026-09-12: esta chave partiu produção. O `/index.html` redireciona
> para «/», e o browser recusa a resposta guardada numa navegação; a chave
> passou a ser o «/» — ver «2026-09-12 · A chave da navegação partiu produção».

Dois pormenores da mesma leva: guarda-se só `status === 200` (o `res.ok` abrange
o 206, e uma resposta parcial guardada é uma resposta partida), e o falhanço do
`put` passa a ser apanhado — ele comunica-o devolvendo uma promessa rejeitada, e
o `try/catch` que lá estava não apanhava nada.

### Dois hostnames que caíam do lado errado

O `run_worker_first = ["/"]` faz com que só a raiz passe pelo worker: o
`rendorium.com/index.html` e os `/app/*.js` são servidos direto dos ficheiros, e
o redirecionamento para o `app.rendorium.com` nunca chega a correr para esses
caminhos. Ou seja, **a app existe no domínio da montra** — e o domínio da montra
não estava no `SEM_CACHE`. Um service worker com âmbito `/` acabaria a servir a
montra da cache da app. Agora o apex e o `www` não guardam, e a app nem sequer
regista lá o worker.

O outro é o `hn.indexOf('gestor-imobiliario-dev.') !== 0`. Os endereços de
pré-visualização de versão do Cloudflare levam o nome do worker **a seguir a um
prefixo** (`<versão>-gestor-imobiliario-dev.…`), portanto o `indexOf` devolvia 9
e eles caíam do lado de produção. Testa-se o nome como rótulo, e o teste corre a
regra com os três casos — o endereço normal do dev, o de pré-visualização, e o
de produção, que tem de continuar a guardar.

### A lista SHELL, amarrada nos dois sentidos

O CI já confirmava um dos sentidos, e só para os módulos: cada `web/app/*.js` e
`web/cloud/*.js` tem de aparecer no `index.html` **e** no `sw.js`. Faltava o
resto — o `avisos.js`, o `legal.js`, o manifesto, os ícones — e faltava o sentido
contrário: uma entrada na `SHELL` que não corresponda a ficheiro nenhum rebenta
o `addAll` **inteiro**, porque o `addAll` é tudo ou nada, e a cache fica vazia.
Agora que a `SHELL` é também a lista de permissão do `fetch`, uma omissão passou
a tirar um ficheiro da cache em silêncio — razão a mais para a prender.

## 2026-09-10 · A cura não pode curar offline
A rede de segurança do arranque é a ação mais destrutiva que a app tem: apaga
**todas** as caches e faz `unregister` de **todos** os service workers. Fazia-o
sem perguntar se havia rede — e sem rede o que está guardado é a única cópia da
app que existe. O que era «meia app partida» passava a «nenhuma app», sem volta
enquanto a rede não voltasse. Os dois guardas que lá estavam não travavam nada:
o `readyState` ainda é `loading`, porque os `<script>` estão no fim do `body`.

Agora sai à porta com `navigator.onLine === false`, **antes de marcar seja o que
for** — sair sem gastar a tentativa é o que deixa a cura disponível para quando
houver rede. Só o `=== false` é de confiança: o `onLine` a `true` mente com
frequência (portal cativo, wifi sem rota), por isso ele trava mas não autoriza.

E a marca passa a guardar **quando** se curou, não só **que** se curou. O
comentário dizia «uma vez por sessão», mas numa app instalada a sessão não é uma
visita: o `sessionStorage` sobrevive a recargas e a janela pode ficar aberta
semanas. Uma cura gasta numa segunda-feira desarmava a rede de segurança para o
resto da vida daquele separador. Dez minutos, e volta a armar-se.

## 2026-09-10 · Publicar sem subir a versão é publicar para meio de um carregamento
O maior dos achados que tinham ficado por verificar, e que ao ser verificado se
revelou pior do que estava escrito.

A premissa é o desenho: a cache offline **chama-se pela versão**
(`gi-shell-v<VERSAO>`), e a versão sai da primeira entrada do `web/avisos.js`.
Isso trocou uma dependência humana por outra — já não é preciso lembrar-se de
subir um número dentro do `sw.js`, mas passou a ser preciso lembrar-se de
escrever uma entrada nas novidades. E **nada o obrigava**.

Publicar sem subir a versão parecia ser apenas «não chega a ninguém»: quem tem a
app instalada continua a ser servido da cache que já tem, e a app nunca pergunta
nada, porque o `/versao.json` responde o mesmo número. Mau, mas silencioso.

Não é isso. É pior. O `install` do worker novo faz
`caches.open(CACHE).then((c) => c.addAll(SHELL))` — e com a versão na mesma,
`CACHE` é **o nome da cache que o worker antigo está a usar neste momento**. O
`addAll` sobrepõe-lhe as entradas por baixo. Uma página que começou a carregar
com os ficheiros velhos passa a receber os novos a meio do carregamento. É
exatamente a avaria da v31, por uma porta que não tem nada a ver com trocas de
worker.

Duas medidas, e as duas fazem falta:

**O `install` deixa de encher por cima.** Só enche uma cache vazia. Uma cache com
conteúdo e este nome é a de quem está a servir, e não se toca. Assim a falha
volta a ser silenciosa em vez de destrutiva — que é o pior que ela pode ser sem
depender de um passo do CI. O `install` mantém-se **sem `.catch()`**, de
propósito: é o falhanço do `addAll` a abortar o `install` que faz de «este worker
chegou a estar em espera» a prova de que a versão nova está inteira em disco.

**E o CI recusa a publicação** (`scripts/chegada.js`). Compara os ficheiros que a
cache guarda — a lista sai do `SHELL` do próprio `sw.js`, mais o `sw.js`, que
manda nela — entre esta árvore e a da publicação anterior. Se algum mudou e a
versão não subiu, não sai, e diz quais e o que fazer. Corre em dois sítios: no
*pull request* de promoção, que avisa cedo, e no `deploy`, imediatamente antes de
publicar, que é o que conta.

A regra só se aplica às promoções. Nos ramos de trabalho a versão sobe uma vez, no
fim, e não a cada alteração — que é como a casa já trabalhava.

## 2026-09-10 · O ecrã que tranca a app não trancava nada
O último dos oito, e o mais fácil de ver depois de apontado. O ecrã que tranca a
app quando a versão desce abaixo da mínima nascia com `z-index: 198` — **por
baixo** do ecrã de entrada, que é 200. Invisível a quem ainda não entrou; e é
justamente por causa dessas pessoas que a versão se verifica de propósito sem
sessão, como o comentário do fim do `novidades.js` diz: «quem está preso no ecrã
de entrada por causa de um erro já corrigido também precisa».

O mais dado a pensar é que este bug já tinha sido encontrado e corrigido ao lado,
no ecrã de reposição de palavra-passe, e o comentário dele di-lo em três linhas:
«abria por baixo do ecrã de entrada e ninguém o via — a ligação do email parecia
não fazer nada. **O mesmo bug do ecrã de atualização, o mesmo remédio.**» O
remédio foi aplicado a um e não ao outro.

Os portões vivem em JS, com o `z-index` escrito à mão em cada um, e por isso não
passavam por nenhuma das regras da escada das camadas, que lê o CSS. Agora
passam: um teste lê os números dos quatro e prende a ordem.

E, já que o ecrã diz que a app não pode ser usada: o ciclo de sincronização de
30 segundos continuava armado por trás dele, a empurrar o estado local para o
servidor a partir de uma versão declarada inutilizável. Se ela é velha demais
para se usar, é velha demais para escrever.

## 2026-09-10 · As ferramentas, e o que ficou de fora
Perguntou-se que ferramentas gratuitas se podiam trazer para facilitar a vida
de quem programa, opera, atende e usa. A resposta veio de um levantamento por
seis lentes com um cético por recomendação, e as três perguntas do cético eram
as que decidem tudo aqui: **é mesmo gratuito, e permanente? funciona com
repositório privado? encaixa num projeto sem passo de compilação, com 43
globais, e sem servidor sempre ligado?** A maior parte do que toda a gente
recomenda cai na segunda pergunta — CodeQL, o secret scanning do GitHub, o
`dependency-review`, o Codecov acima de 250 envios por mês — porque só é grátis
em repositórios públicos, e o Rendorium não é.

O que entrou, por ordem de proveito a dividir pelo custo de entrada:

**A fatura, primeiro.** Medido pela API do GitHub: 226 artefactos vivos, 1,9 GB
contra os 500 MB do plano, todos capturas do percurso guardadas em corridas
verdes que ninguém abre. E ~1 300 dos 2 000 minutos por mês, sem `concurrency`
em dois dos três workflows. Quatro linhas de YAML. O `cancel-in-progress` é só
em *pull request*, porque um push a `main` é uma promoção e tem de acabar —
senão fica um check «cancelled» precisamente onde o guarda da chegada corre.

**Os tokens saíam nos logs.** A linha automática de invocação dos Workers Logs
grava o URL em bruto, e as ligações que se entregam às pessoas levam o segredo
no endereço (`/?convite=…`, `/?ligar=…`). O código mascara tokens em tudo o que
escreve; esta linha passava por fora. `invocation_logs = false` nos dois
ambientes — a observabilidade não é herdável entre eles —, e cada relato passa
a deixar um registo estruturado e mascarado, para o `dev` não ficar às escuras.

**Os testes dizem o que cobrem e o que colide.** Cobertura nativa do
`node:test` com limiares inteiros, e uma verdade sobre o que o número mede: o
arnês carrega o `web/` em `vm` e a cobertura não o vê — é sobre `worker/` e
`scripts/`, um terço do código. E o guarda de globais, nos dois sentidos: a
leitura do texto apanha `var` e `function` duplicados entre os 43 ficheiros; o
`carregarTudo()` avalia a app inteira, nuvem incluída, no mesmo contexto — onde
um `const` repetido rebenta como no browser. Havia uma colisão real, `var css`
em três ficheiros de `cloud/`, precisamente a parte que o arnês não carregava.

> Nota de 2026-09-15: a cobertura já vê o `web/` — o arnês passou a dar a cada
> módulo um endereço de ficheiro (testes/arnes.js). E há uma configuração do
> ESLint (eslint.config.mjs) com um passo no CI que trava: a primeira leitura
> (323 acusações) foi triada até zero, e o eslint@10.10.0 e o globals@16.5.0
> ficam fixados às versões provadas.

**Quatro olhos.** `gitleaks` e `actionlint` como binários fixados à versão e ao
byte, com o checksum conferido antes de correr — não pelas *actions* deles, que
pedem chaves de licença ou mudam de runtime. O `shellcheck` do runner apontou
catorze coisas de nível *info* e *style* no bash do deploy, e uma a sério; a
resposta certa foi travar só a partir de *warning*, não reescrever 18 KB que
funcionam para calar sugestões. Um `madge --circular` encontrou dois ciclos no
worker; a causa era a mesma nos dois — o `worker/src/discord.js` tinha coisas
lidas de mais do que um lado — e saíram para `worker/src/lib/papeis.js` e
`worker/src/lib/bot.js`. O guarda dos ciclos ficou como teste, sem download.

**O worker mede-se.** As cinco consultas D1 mais pesadas no resumo diário — e
importa mais desde 2026-09-01, porque passar dos 5M de linhas lidas deixou de
ser um aviso e passou a ser a app em baixo até à meia-noite. O Analytics Engine,
que está no plano gratuito, com um ponto por pedido e um por relato, sempre com
a rota genérica e nunca com um id de pessoa — o código ficou, a ligação espera:
o Analytics Engine tem de ser ligado uma vez na conta, à mão, e com a ligação
declarada antes disso o deploy é recusado (código 10089), como aconteceu ao dev
à primeira. E o batimento para fora: o alarme
da casa é a ausência de linhas no `op_log`, mas quem deteta a ausência é o
próprio cron — se ele morrer, ninguém dá por isso. Um GET a um URL opaco, só
depois de o trabalho ter corrido bem, é a única peça que não pode ser feita de
dentro da Cloudflare.

**Os testes à prova de mutação.** Com ~800 testes verdes, a pergunta que fica é
se eles verificam alguma coisa ou se só passam por lá. O Stryker altera o código
de propósito e vê se algum teste se queixa. Corria à mão, nunca no CI; desde
2027-01-01 corre uma vez por semana, num workflow à parte de que nada depende
(KAN-473), sobre o que é lógica pura e bem coberta — o worker inteiro levaria horas a medir
sobretudo ficheiros que falam com a D1 e o Discord, onde um mutante sobreviver
diz pouco.

A primeira corrida, sobre `worker/src/lib`, a salvaguarda e o guarda da chegada:
2 023 mutantes, **70,7 % mortos** (77,8 % entre o código coberto), em 15
minutos. O número que interessa não é esse — é a lista. O
`worker/src/lib/relatos.js` fica em **38,7 %**: o caminho que recebe um erro,
decide se abre um pedido ou engorda o que existe, e se avisa quem programa, tem
64 mutantes a sobreviver — os testes tocam-lhe, mas não o verificam. O
`worker/src/lib/bot.js` em 0 %, sem teste nenhum, como se esperava de uma
chamada HTTP. Do outro lado, `worker/src/lib/permissoes.js` e
`worker/src/lib/medidas.js` acima de 84 %. É por aqui que se escreve o próximo
teste — e não por onde a cobertura de linhas manda, que dava o
`worker/src/lib/relatos.js` como bem coberto.

### O que ficou de fora, e porquê

**`tsc --noEmit`** com `jsconfig.json`: 474 erros, 470 dos quais são a
arquitetura — as guardas `module.exports` fazem-no ler módulos onde há scripts
(237 «cannot find name»), o `CW` é um saco (165), e o embrulhar por reatribuição
dá 35 «cannot assign to function». Ferramenta que luta contra a casa. Apanhou
uma chave duplicada num literal, que se corrigiu, e ficou por aí. Desde 2027-01-01
corre no CI, mas só nos ficheiros escolhidos (KAN-478, mais abaixo).

**Sentry** é genuinamente grátis e até encaixa sem *build* — descartado por ser
o item que mais facilmente derrama dados pessoais numa app cheia de nomes de
inquilinos e valores de renda; a região UE só se escolhe na criação da
organização. **SonarQube Cloud** é grátis até 50 000 linhas e há 40 244: a
margem acaba a curto prazo, e é o único caso em que o código privado passaria a
ser analisado fora da máquina. **Codecov** dá repositórios privados mas 250
envios por mês, e o `Testes` correu 319 vezes em 30 dias.

## 2026-09-12 · A chave da navegação partiu produção
A app em app.rendorium.com deixou de abrir a quem já a tinha usado: o Chrome
mostrava «Não é possível aceder a este site», sem uma linha na consola da
página. O servidor, a D1 e o KV estavam bons; uma visita num browser limpo
carregava, e só a navegação SEGUINTE — já servida pelo service worker —
falhava.

A causa era a chave das navegações, que a entrada de 2026-09-10 tinha passado
a `/index.html`. Os assets do Cloudflare respondem ao `/index.html` com um
307 para «/»; o `addAll` do install segue o redirecionamento e guarda a
resposta marcada como redirecionada; e o browser recusa entregar uma resposta
redirecionada a uma navegação. Fora de produção o worker não guarda nada, e o
percurso do CI corre em 127.0.0.1 — nenhum dos dois o podia ver.

Corrigiu-se no mesmo dia, como v36: a chave é o «/», o `/index.html` saiu da
SHELL (sw.js:SHELL), e uma resposta redirecionada que já esteja numa cache é
refeita sem a marca antes de ser servida (sw.js:inteira). O testes/sw.test.js
corre o sw.js num contexto com cache e fetch fingidos, que é o único sítio
onde isto se vê antes de produção.

O que fica: nunca pôr na SHELL um caminho que os assets redirecionam (o
`/index.html`, uma pasta sem barra). E, para diagnosticar «não abre» em
produção, abre-se a app duas vezes num browser limpo: a primeira carrega
sempre, ainda sem worker.

## 2026-09-13 · O addDays deixa de recuar um dia no verão
O addDays (formato.js:addDays) construía a data em hora local e devolvia-a
pelo toISOString: meia-noite local no verão virava o dia anterior, e a janela
next..until ao avançar um planeado (planeados.js:recAdvance) e o lembrete «Em
atraso» do Android (dados.js:scheduleReminders) recuavam um dia. Passou a
montar o AAAA-MM-DD a partir das partes locais, como o pzAddDias
(prazos.js:pzAddDias) e o today() (formato.js:today) já faziam; um teste de
revisão (testes/revisao-cliente.test.js) prende-o.

Ficou na lista das dívidas marcado «Resolvida» até 2026-09-15, dentro de uma
secção que abre com «não está corrigido». Saiu nesse dia: uma dívida que fecha
sai da lista no mesmo commit, e vem para aqui com a data.

## 2026-09-15 · A avaliação de 2026-09-14, e o que ela mudou nas regras
Sete revisores avaliaram o projeto a 2026-09-14 — 124 achados. A 2026-09-15
cada um foi posto à prova contra o código, e o que se manteve foi corrigido,
cada correção com um teste que falhava antes dela. O que isso mudou nas regras
já está escrito nas secções delas, no presente; aqui fica onde procurar, para
quem der pela diferença:

- a leitura do estado passou a uma fusão a três com o retrato como base, com
  um selo (ETag, e um 304 quando nada mudou), e a sessão passou a viver no
  cookie HttpOnly em vez de um token guardado no aparelho — «A sincronização:
  o que é daqui e o que é do servidor»;
- o capital em dívida de uma hipoteca deriva-se do capital da data de início,
  e o fim da taxa fixa tem um relógio só — «O capital em dívida deriva-se»;
- a renda planeada conta só rendas, pelo mês a que respeitam, e a caução deixou
  de passar por renda do primeiro mês — «A renda planeada e as rendas já
  lançadas»;
- o calendário e os prazos abrem a ficha, e não o formulário — «Tocar num
  registo é lê-lo»;
- a raiz das Definições é uma só, e é dados (definicoes.js:DEF_LINHAS); a
  Amortização é dos Créditos (creditos.js:amortModal); a base ganhou o ecrã
  «não carregou», distinto do «desligado»; e a pasta web/cloud/ é a segunda
  camada — «A app em serviços»;
- a regra dos nomes — «Escrita»;
- proibições novas, cada uma com o defeito que a trouxe: new Function e eval, um
  id num on…= sem jsq, texto de quem usa num summary sem esc, um object URL sem
  quem o revogue — «O que não se faz».

E três coisas de arrumação. O diário saiu do design.md para este ficheiro, e as
dívidas pagas saíram da lista. O editor rico saiu da app, e com ele a regra de
não meter uma caixa contenteditable dentro de um <label>, que já não tinha a
que se aplicar. A cobertura dos testes passou a contar o web/ (o arnês dá-lhe
um endereço de ficheiro, testes/arnes.js), e há uma configuração do ESLint com
um passo no CI que trava, com o eslint@10.10.0 e o globals@16.5.0 fixados.

## 2026-09-15 · A CSP sem «unsafe-inline»: os eventos e os estilos saem do HTML
A app pedia ao browser que corresse o que estava escrito dentro do próprio
HTML: centenas de atributos `on…=` e de `style=`. Isso obriga a política a
trazer `'unsafe-inline'` no `script-src` e no `style-src` — e com ele a CSP
deixa de valer contra a única coisa que existe para travar: um pedaço de HTML
que alguém consiga injetar traz o seu próprio código, e ele corre. A app é de
senhorios, com dados de inquilinos e valores de contratos, e boa parte do que
aparece no ecrã é texto escrito por pessoas: nomes, notas, etiquetas.

O trabalho foi de tradução, sem mudar nada do que se vê ou se faz. Cada `on…=`
passou a um dos cinco atributos declarados, lidos por um mecanismo da app
(web/app/eventos.js) e não pelo browser. Cada `style=` passou a uma classe —
utilitária quando era uma declaração só, do módulo quando as declarações se
sobrepunham — numa folha a sério (web/estilos.css), que era o bloco de estilos
de 812 linhas do index.html; o que vinha dos dados (uma largura, uma cor, um
atraso) passou a atributos que um observador aplica no `el.style`, que é CSSOM
e a política deixa passar (web/app/estilos-calculados.js). As regras ficaram
escritas no presente nas secções novas do design.md.

Três decisões que custaram a tomar.

A primeira: uma gramática, e não um interpretador. O valor de um `data-click`
podia ir a um `new Function`, e era meia hora de trabalho — mas a política
também não tem `'unsafe-eval'` e, sobretudo, isso devolvia ao atacante
exatamente o que se lhe estava a tirar. O eventos.js:analisarAcao lê uma
gramática pequena — chamadas, `&&`, `||`, `!`, textos, números — e mais nada.
O que não cabe lá passou a ser uma função com nome no ficheiro que a usa, e a
ação chama-a: é de onde vieram o calendario.js:calMarcarVisita (um objeto
`{date:…}` não cabe numa ação), o creditos.js:pagarCreditoDaHipoteca, o
contrato.js:ctRegistarRenda, o painel-geral.js:dashVerSemImovel e o
notificacoes.js:notifPedidoAceitar (o `window.CW&&…` também não cabe). Cada
uma faz o que o atributo fazia, pela mesma ordem.

A segunda: os nomes fecham-se no arranque. Uma ação só chama o que a app
declara no topo, e a lista fecha-se no `DOMContentLoaded`: o que um script de
fora pendura no `window` depois disso fica de fora, e um `window.x` posto
dentro de uma função também. Os três sítios que precisam de despachar por nome
— o `onchange` de um sel(), o apagar de um anexo, a chamada a um serviço —
passam todos pelo eventos.js:funcaoDaApp, o único sítio da app onde se lê
`window[nome]` com um nome vindo de fora. E todo o valor que circula numa ação
passa pelo eventos.js:acaoValor: uma função nativa, o `window`, o `document` ou
um nó do DOM nunca circulam, nem quando é uma função da app que os devolve — a
revisão achou o caminho de um `var` da app que guardava um nó até ao
`ownerDocument.defaultView`, e é esse que o acaoValor fecha.

A terceira: fechar o limite das funções que recebem HTML, em vez de o
documentar. Uma ação chega ao openModal e aos irmãos, e isso vale por uma
injeção de HTML: um `iframe` com `srcdoc` corre qualquer script desta origem
com acesso ao `parent`, e a CSP não o trava — o srcdoc herda-a e o `script-src
'self'` aceita os ficheiros da app. Procurou-se em web/ e nenhuma janela usa
`iframe`, `meta`, `base`, `object` ou `embed` de propósito; passaram a ser
tirados de todo o HTML que entra numa janela, num sítio só
(componentes.js:semEtiquetasQueCorrem). Não substitui o escape, que continua a
ser a primeira defesa, mas tira a porta.

O que se aprendeu pelo caminho está nas armadilhas: o hash de um script em
linha conta os fins de linha; um `el.style.x = ''` apaga um estilo em linha mas
não apaga uma classe; e um predicado em texto passado ao Playwright é um eval,
que a política recusa — o percurso da interface passou a passar funções
(testes/ui/percorrer.js).

E uma coisa que só o browser disse, e que nenhum teste de texto podia ter
apanhado: tirar o `'unsafe-inline'` do `style-src` partia o botão de entrada
com Google. A biblioteca deles injeta uma folha na página, o browser passou a
recusá-la, e o botão saltou de 72px para 357px de altura — medido contra a
mesma página sem CSP nenhuma. Ficou o sha256 dessa folha na política: não abre
a porta a mais nada, ao contrário do `'unsafe-inline'`, e devolve o botão aos
72px exatos. O preço é depender de um terceiro — quando o Google mudar a
biblioteca o hash caduca e o botão volta a crescer —, e por isso o caso está
nas armadilhas com o sintoma e o remédio. Os dois atributos de estilo que a
mesma biblioteca escreve ficaram recusados de propósito: um hash não cobre um
atributo sem `'unsafe-hashes'`, que abriria a porta a todos, e medimos que não
mudam nada do que se vê.

A prova é de três lados, e nenhum chega sozinho: o testes/csp.test.js varre a
app à procura do que a política recusaria e confere os hashes nos dois sítios
onde ela vive; o percurso corre a app inteira no browser com a política nova, e
uma recusa aparece como erro de consola e falha-o; e as fotografias dos mesmos
estados, antes e depois, dizem se alguma coisa mudou no ecrã.

## 2026-09-24 · O repositório passou a público

O que era defensável num repositório fechado deixou de o ser, e duas coisas
mudaram de sítio no mesmo dia.

**A chave de assinatura do APK.** Estava versionada, com a palavra-passe em
claro no build.gradle, e o comentário explicava porquê: uma chave fixa é o que
deixa a atualização instalar por cima da anterior. Com o repositório público,
qualquer pessoa passava a poder assinar um APK com a identidade da app, e o
Android aceitá-lo-ia como atualização — por sideload, que é precisamente como
esta app se distribui. A chave foi substituída por uma nova, que vive nos
segredos do GitHub e nunca no repositório; o Gradle lê-a de fora e recusa-se a
compilar um release sem ela. A antiga conta-se como perdida para sempre, e
reescrever o histórico não mudaria isso. O preço está na app, no botão de
descarregar: quem já tem a app instalada tem de a desinstalar antes de instalar
o APK novo, e quem não tem conta na nuvem deve guardar uma cópia primeiro.

**O estado do Terraform.** Era commitado pelo próprio deploy. Hoje não tem
segredo nenhum — são ids de recursos —, mas um estado é um ficheiro que por
natureza acaba por apanhar atributos sensíveis, e num repositório público isso
é uma questão de tempo. Passou a viver num balde R2 só dele. O deploy traz-o
antes do Terraform e volta a guardá-lo depois de um apply que mude alguma
coisa, com uma cópia datada ao lado. Se o estado não estiver lá, o deploy para
em vez de continuar: sem ele, o plano proporia criar de novo a base e os baldes,
e o que protege os dados é precisamente o estado saber que eles já existem.

A 2026-12-14 (KAN-369) viu-se que a mudança tinha ficado a meio: o balde nunca
foi criado, o estado continuava versionado e era dele que os deploys liam, e o
limpar-dev ia buscar ao ficheiro o id da base de dev. O limpar-dev passou a
achar a base pelo nome exato na API da Cloudflare, o deploy põe no R2 o estado
que ainda vier no checkout quando o R2 diz que não o tem (nunca por cima de um
que lá esteja), e o ficheiro sai do índice do git depois de o deploy o pôr no
R2. O histórico continua a tê-lo: reescrevê-lo não apagava o que já foi
público, e os ids não são credenciais.

## 2026-09-24 · A app de dev instala-se ao lado da de produção

O ambiente de dev existia para se testar no browser, mas no telemóvel não
havia como o ter: o APK só saía do `main`, com o domínio de produção escrito
na concha, e a PWA de dev.rendorium.com instalava-se com o mesmo nome e o
mesmo ícone da de produção — dois ícones iguais no ecrã inicial, sem se saber
qual era qual. Passa a haver uma app de dev com a sua cara, que se instala AO
LADO da de produção, e nunca por cima.

**O que separa as duas.** No Android é o `applicationId`, não a assinatura: o
flavor `dev` tem o sufixo `.dev`, e dois pacotes diferentes coexistem seja qual
for a chave. O HOST deixa de estar escrito na `MainActivity` e vem do
`BuildConfig` de cada flavor; o nome é «Rendorium DEV» e o ícone é âmbar, com
«DEV» a traço por baixo da casa, no source set do flavor. Na PWA é a origem: o
`id` do manifesto é «/», que resolve contra app.rendorium.com num caso e
dev.rendorium.com no outro, e o browser trata-as como duas apps.

**A identidade de dev nasce no worker, não em ficheiros à parte.** Os
ficheiros de web/ são os mesmos nos dois ambientes; fora de produção o worker
reescreve ao passar o manifesto e a página «/» — o nome, o título, o nome no
iPhone e os ícones (worker/src/lib/identidade.js:identidadeDeDev). O manifesto
passou a entrar no `run_worker_first` para chegar ao worker. Só o `<head>`
declarativo muda: os scripts em linha ficam iguais, e os sha256 da CSP
continuam a bater. Em produção não muda um byte, e um teste lê os dois casos
de ponta a ponta (testes/app-dev-web.test.js). O pedido vai aos assets sem
as condições do browser (If-None-Match, If-Modified-Since): o ficheiro do
manifesto é o de produção e a etiqueta dele também, portanto um browser que
já o tivesse em cache recebia dos assets um 304 sem corpo, e não havia nada
para reescrever — a PWA de dev instalava-se «Rendorium» com os ícones verdes,
e assim ficava, porque o ficheiro não muda entre publicações. A resposta de
dev leva a sua própria etiqueta (a do ficheiro, com «-dev»), e o 304 faz-se no
worker contra essa (identidade.js:etiquetaDeDev). Os ícones de dev saem do mesmo
desenho que os de produção (make-icons.js:makeIcon), com a geometria do vetor
Android replicada em píxeis, para a PWA e o APK de dev terem a mesma cara.

**A assinatura.** Não é preciso uma chave diferente para as apps coexistirem,
mas o APK de dev passou a compilar-se a cada push ao `dev`, e assinar isso com
a chave de produção era pô-la a rodar no runner dezenas de vezes por semana
sem necessidade. O flavor `dev` aceita uma chave própria — os segredos
`ANDROID_KEYSTORE_DEV_B64` e `ANDROID_KEYSTORE_DEV_PASS`, ou as entradas
`dev*` do keystore.properties — e cai na fixa quando ela não existe, dizendo-o
no resumo do deploy. Uma chave de dev conta-se como descartável: perdê-la
custa uma desinstalação da app de dev, e mais nada.

**O que se diz a quem descarrega.** O cartão «App para Android» das
Definições (cloud/partilha.js:cartaoDaAppNoTelemovel) explica, fora de
produção, que o APK é o Rendorium DEV e que se instala ao lado. A regra do
service worker não muda: fora de produção não guarda nada (sw.js:GUARDA), por
isso os ícones de dev não entram na SHELL nem contam para a chegada.

## 2026-09-29 · Um grupo partilha-se como grupo, e a vista geral começa pela jornada

Seis pedidos do Martinho num só dia, e duas decisões de produto que ficam
aqui com o porquê.

**Os grupos partilhados.** A partilha era casa a casa, dentro de uma ligação
aceite entre duas contas. Um grupo de casas que se quer partilhar com a
família obrigava a N escolhas de casas com N pessoas, e uma casa nova no
grupo não chegava a ninguém. Passa a haver grupos partilhados: quem está no
grupo é comproprietário de todas as casas dele, e a regra entra no mesmo
sítio que já decidia as partilhas por ligação (worker/src/lib/acesso.js:participantsOf),
por isso as quotas, as propostas, o sino e o cliente inteiro não souberam de
nada. Três escolhas: (1) entra-se por uma ligação multi-uso com prazo de
sete dias, e quem a abre fica com um pedido que o dono aceita ou recusa (a
migração 0018; web/cloud/grupos.js:CW.grupoAceitarPedido); (2) qualquer
membro põe no grupo casas suas, porque um grupo em que só o dono põe casas é
uma partilha por ligação com outro nome — e quem entra aceita no modal que as
casas que puser ficam com todos; (3) um movimento atribuído a um grupo
parte-se por imóvel ao guardar, e cada parte vive no seu imóvel
(movimento.js:parteId). Um grupo privado que se partilha mantém o id
(web/cloud/grupos.js:CW.grupoPartilhar), para os planeados e os modelos que o
apontam continuarem a apontar.

A primeira versão, no mesmo dia, fazia as duas coisas ao contrário, e o
Martinho corrigiu-as. Entrava-se SEM o dono aceitar, com o argumento de que é
o dono que distribui a ligação; mas uma ligação enviada à pessoa errada dava
logo as casas todas, e um pedido pendente custa ao dono um toque. E o
movimento de grupo ficava inteiro nos registos de quem o registou: os outros
membros não o viam, e os saldos entre proprietários de cada um discordavam.
Partido por imóvel, cada parte chega a quem partilha esse imóvel; as partes
levam o lote (o id, quantas são, o total, o alvo e a divisão), a lista mostra
o lote numa linha (lista-movimentos.js:linhasDaLista), e as contas de um lote
ficam como foram gravadas mesmo que o grupo mude depois. Os movimentos de
grupo antigos partem-se no arranque com os mesmos números
(movimento.js:migrarMovimentosDeGrupo); uma renda de grupo com retenção passa
a contar no Anexo F de cada imóvel, pelo titular dele.

**A jornada.** A vista geral pedia um imóvel e, criado ele, mostrava quatro
indicadores a 0 € e dois gráficos vazios com o cartão dos primeiros passos por
cima. O Martinho perguntou se fazia sentido pedir os movimentos antes de
mostrar cartões a zero, e não faz: enquanto não há movimentos a vista geral é
a jornada — a fita dos passos com o atual em destaque
(guia.js:cartaoPassos) — mais o portefólio quando já há imóveis
(painel-geral.js:vDashboard). O primeiro movimento traz os números.

**O resto, mais pequeno.** No formulário do movimento, com mais do que um
proprietário à escolha, o meu nome leva «(eu)» (acessos.js:rotuloDoDono).
O imóvel de um movimento tem duas opções que antes eram uma: «Sem imóvel»,
que não é de imóvel nenhum e conta só nos totais da vista geral, e «Todos os
imóveis», que se parte pelos imóveis que eu tinha na data do movimento
(saldos.js:imoveisDeTodos) e conta em cada um. A opção vazia chamava-se
«Todos os imóveis» e servia para as duas; os movimentos que já a tinham ficam
«Sem imóvel», para nenhum número antigo mudar. Num acerto a opção vazia
continua «Todos os imóveis», porque um acerto sem imóvel é mesmo de todos. E
nos Colaboradores sem imóveis o cartão «Colaboradores», cujo vazio mandava
criar uma ligação de convite que não se pode criar, deixa de se escrever
(colaboradores.js:quemColaboraCard).

## 2026-10-08 · O IRS ganha uma versão por ano, e a Declaração deixa de deduzir a mais
O Martinho pediu duas coisas: ter a certeza de que a feature do IRS está bem
feita, e uma versão das regras por ano, com o nome do ano. Começou por uma
pesquisa (o Doutor Finanças como guia, confirmado no impresso e nas
instruções oficiais do Anexo F, no CIRS e no Diário da República), e a
pesquisa achou na app coisas ditas mal:

- o não habitacional pagava 25 % na estimativa — a lei diz 28 % (CIRS art.
  72.º n.º 1 e)); e a redução pela duração aplicava-se a qualquer contrato
  longo, quando é só da habitação permanente;
- não havia a taxa de 10 % das rendas até 2 300 €/mês, criada pelo DL 97/2026
  com efeitos desde 1 de janeiro de 2026 — a renda líquida de quase todos os
  contratos de 2026 estava subestimada;
- os contratos ainda no regime de 2019 (começados entre 2019 e 6 de outubro
  de 2023) ficavam com os 15 % da Lei 56/2023 quando ficam com o regime antigo
  até renovarem; e as renovações iguais (−2 pontos cada) não contavam;
- tudo ia ao «quadro 4.1», quando os contratos com redução pela duração vão
  ao 4.2, com o 4.2A;
- os gastos de um imóvel com um contrato declarado e outro não declarado
  caíam todos no declarado — deduzia-se o dobro; e o condomínio pago com a
  casa vazia contava, quando só conta o período arrendado.

As regras de cada ano passaram para uma versão por ano dos rendimentos
(irs.js:irsAno; a regra está no design.md, «As regras do IRS têm uma versão
por ano»). Decisões que não se leem no código: o nome é o ano dos
rendimentos (o Martinho pode preferir o da entrega — renomear é barato); não
há versão de 2024 nem anteriores, que usam a de 2025 com as datas recuadas e
o aviso de que não é a do ano; a versão de 2026 é provisória enquanto não sair
a portaria do Modelo 3 (fevereiro ou março de 2027), e a de 2027 nasce do
scripts/nova-versao-irs.js quando o Orçamento for publicado — a proposta
entregue a 2026-10-08 não mexe na categoria F. Os 10 % aplicam-se também à
habitação não permanente, porque a lei só pede «exclusivamente habitação» (o
Doutor Finanças diz que pede permanente; seguiu-se a lei). A finalidade por
indicar continua a assumir-se habitação, mas a redução pela duração passa a
pedi-la como falta. As renovações «de igual duração» lêem-se como do mesmo
escalão que o contrato. A coluna escolhida à mão numa despesa passa por cima
da regra do período arrendado. E as rendas de anos anteriores ficam na linha
(a lei conta-as no ano em que se recebem) e são só apontadas para o quadro 8.

Ficou de fora, para o Martinho decidir: o simulador do englobamento (precisa
dos outros rendimentos da pessoa), o quadro 9 do AIMI, os códigos do quadro
10, o titular A/B da tributação conjunta, a dispensa dos recibos e o Modelo 44,
as isenções do RSAA e dos programas municipais, e os n.ºs 23 e 24 do art.
72.º (os limites da renda e o bónus da renda mais baixa).

## 2026-10-12 · O que tinha ficado de fora do IRS entra
O que a versão por ano deixou para o Martinho decidir (entrada de
2026-10-08) entrou a pedido dele («faz tudo»), por dois agentes, um do lado
do contrato e outro da página Declaração.

No contrato: as comunicações de fevereiro já feitas (o aviso do ano
cala-se), a isenção de um programa de arrendamento acessível (0 %, quadro
6D), as duas perguntas dos n.os 23 e 24 do art. 72.º e o «Renovar…» que
guarda a renovação em vez de mudar o fim. Na Declaração: o cartão «A tua
situação» (conjunta, titular A/B, dispensa dos recibos, outros rendimentos),
o quadro 9 do AIMI, o 6D, a comunicação no 4.2A, o 4.2B e o 4.2C, o
simulador do englobamento e o Modelo 44.

Decisões que não se leem no código. No n.º 24 leu-se «5 %» da renda
anterior (a pesquisa escrevia «5 p.p.»), a partir de 1/1/2024 como o n.º 23,
só no período inicial e nunca abaixo de 5 % — a letra daria 0 % num contrato
de 20 anos. No n.º 23 «Não sei» conta a redução, para não mudar a taxa de
todos os contratos de 2024 sem a pessoa ter dito nada. Os contratos isentos
ficam na linha do 4.1, e não à parte como o pedido ao agente dizia, porque as
instruções do quadro 6D pedem «o campo do quadro 4.1, onde o imóvel foi
identificado» — saem só do líquido e do imposto. O AIMI que abate é estimado
pelo VPT dos prédios da app e limitado ao imposto estimado das rendas, a
leitura prudente do CIMI art. 135.º-I. As parcelas a abater dos escalões não
vêm na lei: calculam-se para a tabela ser contínua, e o teste confere-as com
as taxas médias publicadas de 2026. O código do RSAA no 6D fica por conhecer
até sair o Anexo F de 2026. Um imóvel dos dois cônjuges em conjunta diz «A/B»
sem titular escolhido.

Uma mudança de comportamento: o período inicial passou a acabar na véspera
da primeira renovação (irs.js:irsPeriodos) — com o «Renovar…» a levar o fim
para a frente, um contrato de 5 anos renovado por mais 5 lia-se como um de
10 e ficava com 10 % em vez de 15 %. Os contratos antigos, com o fim
original, dão o mesmo que antes.

## 2026-10-17 · Uma cara nova, desenhada antes de escrita
A Rendorium mudou de cara inteira de uma vez, a partir de um canvas do Claude
Design («Rendorium — app», sessenta pranchetas: a linguagem, os ecrãs no
telemóvel e no computador, os estados, a montra e as páginas legais, os
emails e o back office). Fez-se por uma árvore de quinze folhas — a fundação,
a casca, nove folhas de ecrãs e três de fora da app —, cada uma com o seu
contrato, as suas provas no browser contra as pranchetas e a sua lista de
conformidade, e uma revisão adversária no fim. As regras novas vivem no
design.md; aqui fica o porquê das que custaram.

O vermelho deixou de ser o negativo. Uma despesa a vermelho lia-se como um
erro, e um atraso não se distinguia de um gasto normal: o dinheiro passou a
ter três cores (o que entra, o que sai, a prestação — estilos.css:--in,
estilos.css:--out, estilos.css:--loan) e o vermelho ficou só para o perigo
(estilos.css:.perigo). O cobalto da marca passou a ser só a ação: o verde
antigo fazia de botão, de positivo e de «em vigor» ao mesmo tempo. As séries
dos gráficos deixaram de ter hex à mão (tema.js:COR_SERIE), o que fechou duas
dívidas antigas de uma vez.

As letras são da casa e servem-se da casa. A CSP só deixa font-src 'self', e
um Google Fonts pedia abrir a CSP a um terceiro e mandar-lhe o IP de cada
pessoa: a Geist e a Bricolage Grotesque vivem em web/fonts/, variáveis e só
com o latino, pré-carregadas e na concha do service worker (sw.js:SHELL),
com swap para nunca haver texto invisível.

A navegação arrumou-se em cinco grupos do dia a dia (navegacao.js:NAV_GROUPS)
e a barra de baixo em áreas (navegacao.js:AREAS): Casas e Dinheiro juntam
três separadores cada, e lembram-se do último. «Pessoas» é uma porta para os
Inquilinos e os Proprietários (navegacao.js:PESSOAS), que continuam serviços
à parte — um serviço desligado não pode deixar meia porta acesa. Os Grupos e
os Colaboradores saíram do menu para as Definições: são arrumação da conta, e
o menu tinha opções a mais. O FAB saiu de todos os ecrãs: cobria o último
cartão de cada lista e no computador repetia a ação que o cabeçalho passou a
ter (navegacao.js:pintarAcaoDoCabecalho); cria-se no + da barra e no «Criar»
da barra lateral, que abrem a mesma folha (navegacao.js:abrirAdicionar). O
estado da sincronização subiu ao cabeçalho (cloud/entrada.js:setSyncBadge) e
o sino passou a «Pede atenção», onde o que está por confirmar se confirma sem
sair dali (notificacoes.js:atencaoCorpo).

A montra deixou as capturas. Seis imagens que envelheciam a cada mudança da
app, em claro e escuro, deram lugar a maquetes de HTML e CSS com números que
fecham (landing.js:RECEITA_MES) e barras geradas dos dados
(landing.js:alturasDasBarras), porque a página não tem JavaScript nem
atributos de estilo. Fica uma captura só, a imagem de partilha, que as redes
mostram sem correr CSS (scripts/capturas.js:CAPTURAS).

Os emails vestiram a linguagem sem nada de fora — nem imagens, nem letras —,
porque o Gmail e o Outlook cortam o que vem de fora e as letras não chegam lá:
as cores do contrato vão escritas por extenso (correio.js:COR) e a marca é
uma tabela (correio.js:marca). O back office ficou com a barra lateral
grafite, de propósito diferente do azul-noite da app, e perdeu o último
confirm(): desligar um serviço pergunta no próprio cartão e diz quem cai junto
(equipa-guiao.js:mostrarAvisoDesligar).

Os ecrãs trouxeram três decisões que o desenho não mostra. O que não destrói
não leva vermelho: «Recusar desta vez» um planeado não apaga nada, e passou
do botão vermelho para o ⋯ da linha (planeados.js:pendMenuItens). Os números
que mudam uma página da Análise — o yield exigido, o horizonte, o aumento
das rendas, a inflação — saíram do painel dos filtros para a própria página
(a caixa .ana-pin, que saiu a 2026-10-20 para a janela da roda dentada):
escondidos lá, mudavam todos os números sem se ver porquê. E o «Partilhar» passou a estar no cartão de cada grupo
(definicoes.js:cartaoDoGrupo), o que tornou inútil o «Partilhar um grupo que
já tens», que listava os privados à parte: as portas passaram de três a
duas.

Fechou a dívida das cirurgias da nuvem sobre o HTML da app. A secção dos
proprietários do formulário do imóvel era trocada por expressão regular, e a
expressão deixara de casar a 2026-10-01, quando o título passou a
«Proprietários e quota-parte (%, opcional)»: sem erro nenhum, quem tinha
conta via a secção local, com as quotas escritas à mão, em vez das quotas
por proposta. O formulário pede agora a secção a um ponto de extensão
(imovel.js:donosDoFormulario), que a nuvem preenche quando há sessão. O
embrulho do cartão por confirmar, que acrescentava o «Recusar» ao lado do
botão de silenciar, deixou de casar quando o Silenciar foi para o ⋯, e saiu:
o «Recusar desta vez» e o «Preencher N em falta» vêm das linhas do próprio
cartão, e os cartões dos contratos usam as mesmas linhas
(cloud/painel.js:pendBlock).

As linhas das listas deixaram o ⋮, como no canvas: a ficha já tinha as
mesmas opções no ⋯ e no «Editar», tocar na linha abre-a, e o toque longo
continua. O que custou foi a regra do percurso que pedia um botão dentro de
cada linha com toque longo («o gesto tem sempre um caminho visível ao
lado»): queria dizer um caminho visível e dizia um botão, e passou a aceitar
a linha focável que abre a ficha (testes/ui/invariantes.js). Nos Movimentos a
seleção ficou com portas à vista — o «Selecionar vários» no cabeçalho e, no
ecrã largo, as caixas da tabela —, e a barra das ações, que o canvas punha
entre os totais e a tabela, flutua no fundo: ali empurrava a lista ~56px ao
primeiro visto (cloud/selecao.js:selBarraHtml). O título do mês ganhou
classe própria (estilos.css:.mov-mes), e a metade dos Movimentos da dívida
dos cabeçalhos com um utilitário por cima fechou.

O caminho curto dos Movimentos (lista-movimentos.js:refrescarMovimentos)
trazia um defeito desde a casca nova: refazia a vista sem a faixa do âmbito
e sem os separadores da área, e a primeira tecla da pesquisa levava os
separadores do telemóvel. Passou a refazer o mesmo molde que o render, como
a via parcial das outras listas (vistas.js:refrescarListasVivas). E trocar
de tipo no segmentado do formulário de um movimento limpa o que só o tipo
antigo tinha (movimento.js:limparDoTipo): escondidos pelo tipo novo, uma
hipoteca, um contrato ou uma coluna do Anexo F ficavam gravados sem ninguém
os ver.

Nos Contratos, a linha ganhou dois andares (lista-contratos.js:ctLinha): o
de fora recebe o bloco dos por confirmar que a nuvem pendura
(cloud/painel.js:decoratePending), o de dentro abre a ficha, e assim o toque
no Confirmar não chega ao que abre. O cabeçalho de cada imóvel ganhou classe
própria (estilos.css:.ct-grupo-cab), e com ele fechou a outra metade da
dívida dos cabeçalhos com um utilitário por cima. O PDF do contrato vestiu
as cores do tema claro (contrato-pdf.js:PDF_COR) mas ficou na Helvetica: a
Geist e a Bricolage só entravam embutidas, a partir dos woff2, que vêm em
Brotli e o escritor do PDF teria de desfazer, e a Helvetica é uma das
catorze letras que todo o leitor de PDF já tem.

Na conta, os portões — a entrada, os termos novos, a versão velha demais —
estão acima do aviso e das janelas, e isso escondia duas coisas. O
«Esqueci-me da palavra-passe» pedia o email com o prompt() do browser, o
último da app, que no WebView do Android podia devolver null sem aparecer, e
a resposta ia num aviso por trás do ecrã de entrada; agora aponta o campo, e
a resposta fica escrita no próprio ecrã (entrada.js:esqueci). E «Não aceito
— apagar a conta» abria a confirmação por baixo do ecrã dos termos, e o
toque não fazia nada que se visse; a janela que um portão abre leva agora a
classe que a põe por cima dele (estilos.css:.modal.sobre-portao). O pedido
ao suporte levava a versão dos termos em vez da da app, e chegava a dizer
«v2026-09-09»; leva o VERSAO (ajuda.js:CW.sendTicket). Com estes ecrãs
fecharam as dívidas do prompt(), dos emojis e dos vistos escritos como
caracteres (entrada.js:pintarRequisitos), e os caminhos que os textos
ensinam passaram a ser os das Definições, «Definições → Grupos» e
«Definições → Colaboradores e cargos».

A revisão adversária do fim foi um revisor por folha, com capturas contra as
pranchetas, e um cético por achado, a tentar derrubá-lo antes de ele contar:
ficaram 136 achados confirmados em dez folhas, a casca e as nove de ecrãs.
Os que mais pesaram não eram de aspeto, eram contas erradas com cara nova:
o plano de amortização contava anos de doze prestações a partir de hoje, e
não anos civis (creditos.js:yearRows); o total dos por confirmar somava
entradas e saídas como positivas (planeados.js:pendTotal); a confirmação de
apagar uma seleção somava os valores sem sinal, e dizia «1 305,00 €» com a
barra a dizer «+1 195,00 €» (cloud/selecao.js:CW.selApagar); e os chips dos
Contratos contavam contratos fora do âmbito que a lista não mostrava
(ambito.js:visiveis). Nenhuma destas se via numa prancheta, que tem os
números certos por construção: só uma revisão que lia os números, e não só o
desenho, as apanhava. Da mesma revisão saíram regras que valem para lá da folha
onde nasceram: gravar não tira o foco a quem usa o teclado (o render troca a
vista inteira, e o foco caía no body), uma grelha ao lado da navegação
lateral parte-se pela largura do cartão e não pela do ecrã, um botão nunca
vive dentro de um elemento tocável, e o realce de passar por cima só existe
com rato, porque num ecrã de dedo largo ficava preso.

## 2026-10-19 · Os erros dos robôs não são pedidos
Os doze pedidos abertos no back office eram todos relatos automáticos, sem
uma pessoa por trás: dez «… is not defined» no arranque (NAV_GROUPS,
driveOpen, CW, vSettings, registarServico e outros), uma cura do arranque e
uma promessa rejeitada no registo do service worker. Quase todos diziam
«Chrome 153 · Android 6.0.1», que não existe — o Chrome deixou o Android 6
há muito, e esse par é a cara do Googlebot de telemóvel —, e a promessa
rejeitada passava pelo wrsParams, o renderizador do Google. Na versão em
produção cada símbolo em falta está definido num script que carrega antes de
quem o usa; o erro só nasce quando um script anterior não chegou, ou chegou
de outra versão, que é o que o renderizador faz com a cache e o orçamento
dele. Nenhuma pessoa o vê, e cada passagem reabria os pedidos fechados.

A porta fecha-se no servidor (rotas/relatos.js:deRobo): um relato cujo
user-agent, o do cabeçalho ou o que o browser mandou, é de um robô
conhecido, ou cuja stack passa pelo wrsParams, recebe ok e não se grava,
não vai ao Discord e não gasta o tecto do endereço. No servidor e não no
cliente porque apanha também as cópias antigas da app que os robôs guardam.
Os robôs vão nomeados um a um: um /bot/ solto apanhava os telemóveis da
Cubot. O HeadlessChrome fica de fora da lista, porque é o browser dos
percursos de teste, e um erro que lá apareça é para ver.

## 2026-10-19 · A cara nova depois de usada, e a Declaração fica em dev
A v40 ainda não foi publicada, e o Martinho usou-a primeiro em dev. Do que
apontou saíram quatro folhas (os Créditos, os filtros, o deslizar entre
separadores e o modelo sem montante) e três mudanças à mão. As regras vivem
no design.md; aqui fica o porquê.

A Declaração sai de produção. O Martinho ainda não confirmou todas as contas
dela, e uma conta do IRS errada à vista de quem declara é pior do que não a
ter. Fica em dev, onde se continua a conferir. Faz-se no catálogo, com o
soDev (servicos.js:SERVICOS), e não desligando-a conta a conta no back
office: um interruptor por conta deixava de fora as contas novas e voltava
a ligar-se à mão. A pergunta é uma só (servicos.js:servicoForaDoAmbiente),
feita onde já se pergunta se um serviço está ligado
(servicos.js:servicoLigado, acessos.js:separadoresEscondidos), e por isso
todos os caminhos que já respeitam um serviço desligado a respeitam também.
Até o servidor dizer o ambiente vale 'producao', o lado seguro: o pior que
acontece em dev é a Declaração aparecer um instante depois. Por isso o
cloud/guia.js refaz a barra quando o ambiente chega, e repõe a página
guardada: o restorePage do arranque correu sem saber que ela existia, e em
dev um recarregamento na Declaração caía na visão geral.

O plano da hipoteca mostra o primeiro ano mês a mês e o resto ano a ano
(creditos.js:planoLinhas), a pedido do Martinho. O ano que se vive paga-se
mês a mês, e é aí que se quer ver cada prestação; os anos seguintes só
interessam pela soma. Os meses contam a partir da primeira prestação (a
próxima por confirmar), e não de janeiro, para a primeira linha ser sempre
a próxima a pagar. A taxa saiu da coluna própria: a 375px a tabela já rolava
com seis colunas, e a coluna nova, a do que se paga, é a que explica o salto
de uma mista; a taxa lê-se onde muda. As barras da dívida do resumo leem-se
com o dedo pela maquinaria do graficos.js, e não por uma própria
(creditos.js:credBarrasLer): o mesmo gesto, a mesma leitura no canto e as
mesmas regras em toda a app. O desenho ficou, porque o Martinho gosta dele;
só a leitura e a guia ganharam as cores da barra lateral.

O «Limpar» e o «Fechar» dos filtros desapareciam ao rolar um painel
comprido, e o botão dos filtros, primário com o painel aberto, ficava no
telemóvel da cor do cabeçalho, justamente quando era a maneira de fechar.
O pé (vistas.js:fpanelPe) é pegajoso dentro da caixa que já rolava, e não
um cartão partido num corpo que rola e num pé fora dele, como o .sheet:
o cloud/filtros.js segue as listas abertas dos seletores pelo scroll de
`.fpanel .card`, e com outro elemento a rolar elas ficavam paradas enquanto
a caixa andava; e num painel curto o pé assenta logo a seguir aos filtros
sem regra nenhuma a mais. O preço é a caixa não ter padding em baixo e o pé
levar margens negativas para ir de lado a lado. Pelo caminho, escolher a
ordenação no fundo do painel atirava a caixa para o topo, porque o render a
refazia; agora volta à rolagem em que estava (vistas.js:reporRolagemDoPainel).

Deslizar de lado entre os separadores das Casas e do Dinheiro usa a fita da
barra de baixo (continuidade.js:deslizarPainel), e não um vizinho pintado ao
lado. O calendário mostra os meses vizinhos a espreitar porque um mês é uma
grelha pequena; pintar o separador vizinho inteiro enquanto se arrasta era
um render a mais por gesto, e um painel de quinhentas linhas. O nome do
vizinho no vazio diz para onde se vai, e a fita, ao largar, mostra-o a
chegar de onde o dedo deixou a página. «O que rola de lado» mede-se, não se
nomeia (navegacao.js:sepRolaDeLado): uma lista de classes envelhecia a cada
ecrã novo. Só o dedo e a caneta, porque num computador com a janela
estreita arrastar com o rato é selecionar texto; e as bordas de 20px ficam
ao voltar do Android e do Safari, que nasce lá.

> Nota de 2026-10-20: o vizinho passou a ser pintado de verdade enquanto o
> dedo arrasta, a pedido do Martinho («o conteúdo deve ser como um
> carroucel», «a barra de cima não deve ir»), e o nome no vazio ficou só para
> quem pede menos movimento — ver «2026-10-20 · A quinta volta da v40».

O modelo pode ficar sem montante (movimento.js:txMontanteOpcional). O
Martinho nem sempre sabe quanto vai pagar — a luz, a água, uma obra —, e o
modelo serve para não reescrever a descrição, o imóvel, a categoria e a
divisão; o valor escreve-se no dia. Só o modelo que se guarda sozinho fica
sem montante: tudo o que regista um movimento continua a exigi-lo, porque
um movimento de 0 € não tem sentido nas contas. Grava-se 0, e não vazio nem
null, para o normTx e as vistas não mudarem, que já tratam o 0 como «sem
montante». A distribuição da prestação sai do modelo sem montante, em vez de
se gravar a calculada: o movimento que nasce dele calcula a sua com o
montante e a dívida desse dia, e uma distribuição velha seria ruído. As
somas da divisão por valores ficam para o movimento: sem total não há como
as conferir, e recusar o modelo obrigava a inventar um montante.

Dois acertos de desenho. No calendário, um vizinho de seis semanas tem mais
uma fila do que um mês de cinco, e durante o arrasto ela ficava por cima da
legenda: a grelha corta agora em altura enquanto se arrasta
(estilos.css:#calDias.arrasta, overflow-y:clip), e a fila só aparece depois
de largar, quando a fita abre o espaço. Clip, e não hidden, para os
vizinhos continuarem a espreitar dos lados. Na barra lateral, o espaço de
baixo vivia no padding do #nav, e o sticky do fundo parava acima dele: os
grupos viam-se a passar por baixo e pelos lados do fundo. O #nav ficou sem
padding em baixo, e o fundo leva o espaço e a área segura por dentro, com
margens de -14px (estilos.css:.nav-fundo).

## 2026-10-20 · As listas imitam os Movimentos, e a nuvem diz se liga
A segunda volta do Martinho pela v40 em dev. Do que apontou saíram seis
folhas (as listas em duas, as etiquetas, os Colaboradores, as tarefas e a
nuvem) e duas mudanças à mão: a linha «A tua situação fiscal» saiu das
Definições, porque levava para fora delas, à página do IRS · Anexo F, onde a
situação já vive; e o «Movimentos · N» passou à frente na ficha do imóvel.
As regras vivem no design.md; aqui fica o porquê.

Os Movimentos são o modelo, e as outras listas imitam-nos. O Martinho
queixava-se de que, nos Movimentos, o botão dos filtros do cabeçalho era o
«Selecionar vários» e o painel era diferente dos outros, e pediu-o igual. A
resposta foi a contrária da pergunta: os Movimentos ficam como estão — «os
outros menus é que o devem imitar: filtros rápidos, e botão de filtros mais
completos». Por isso há um componente só (vistas.js:lfCabeca), que veste as
classes dos Movimentos, em vez de copiar o markup para cada lista: imitar à
letra é usar o mesmo desenho, e uma cópia afasta-se ao primeiro ajuste. Os
chips rápidos são seletores, o menu da casa vestido de chip, e não as filas
de chips de estado que os Imóveis, os Contratos, os Planeados e os Créditos
tinham: com dois feitios de chip a fila não se lia como uma só. As
contagens por estado passaram para as escolhas do chip («Em vigor · 3») e
não se perderam. Os chips escolheram-se pelo que já existia e é mais usado
(nos Imóveis o arrendamento só no ecrã largo, para a fila caber numa linha
aos 390px). O funil não conta a pesquisa, que está à vista ao lado. A barra
fica no documento na via parcial, em vez de sair e voltar como a dos
Movimentos (lista-movimentos.js:txGuardarNo): um nó que sai do documento
perde o foco, e o teclado do telemóvel fechava-se a meio de uma palavra. E
fica por cima do que filtra, não sempre no topo: o cartão «Por confirmar»
dos Planeados e o resumo dos Créditos não seguem os filtros, e um chip por
cima deles dizia o contrário. Nos Créditos a coluna passou a ser a mesma em
todos os ecrãs (as liquidadas por baixo das ativas, atrás de um botão): com
o estado num chip, «Ativas e liquidadas» tem de mostrar as duas, e os chips
Ativas / Liquidadas do computador escolhiam uma ou a outra e contradiziam o
filtro. Os intervalos das Visitas passaram a campos da grelha com o nome
inteiro à vista, como o «De» e o «Até» dos Movimentos, para o leitor de ecrã
ouvir o que se vê. Fecha a dívida do «✕» em texto na pesquisa das listas: o
limpar é o ic('x'), com o nome «Limpar a pesquisa» (vistas.js:lfBarraHtml).

O «Limpar» e o «Fechar» vão no topo do painel das listas, ao lado do título,
como nos Movimentos. Desfaz o pé preso ao fundo da véspera nas listas: o
Martinho escolheu o feitio dos Movimentos, e um painel com os botões em
cima e outro com eles em baixo era o que ele tinha pedido para acabar. O pé
(vistas.js:fpanelPe) fica só nas análises, que ele pediu para não mudarem.

O «Selecionar vários» fica no cabeçalho dos Imóveis e dos Contratos, as
listas que têm seleção de vários; nas outras cinco o botão do cabeçalho sai
(vistas.js:LF_COM_CABECALHO). Abrir o mesmo painel que o funil ao lado da
pesquisa eram dois botões para a mesma coisa. O «Selecionar vários» é da
camada da seleção e não da base (cloud/selecao-listas.js:selLCabecalho),
porque a nuvem repõe o título e o nome do botão depois de cada render e só
quem corre depois dela o pode vestir; sem a camada, o botão continua a abrir
o painel. Em seleção, o cabeçalho segue o dos Movimentos — a caixa de tudo e
a contagem no lugar do título —, porque o toque longo o deixava vazio, só
com o hambúrguer e a nuvem.

Nas etiquetas dos Movimentos basta uma (lista-movimentos.js:txTemEtiqueta):
foi o que o Martinho pediu, «várias, basta uma». As etiquetas marcam coisas
diferentes («Urgente», «Dedutível»), e a pergunta habitual é «mostra-me o
que é urgente ou dedutível». Contam como um filtro no funil, como as datas:
o número diz quantas escolhas de filtro há, e cinco etiquetas não são cinco
filtros. O chip rápido só aparece com etiquetas escolhidas, porque o menu
da casa é de escolha única e a fila do telemóvel já enche uma linha. Um
filtro comum não guarda etiquetas, e por isso aplicá-lo limpa as escolhidas
(definicoes.js:aplicarFiltroComum): somadas ao comum, o chip dele não
aparecia ligado e o filtro não era o que se tinha escolhido. Apagar uma
etiqueta tira-a do filtro (definicoes.js:delTag); as escolhidas que deixam
de existir por outro caminho continuam no painel, para se poderem desligar.

O «Movimentos · N» é o primeiro chip da ficha do imóvel, aceso a cobalto e
com a contagem (imovel.js:imvAcoesRapidas): o Martinho pediu-o «mais
saliente». É o que mais se procura na ficha, e no fim da fila, que rola de
lado, ficava fora de vista.

Os Colaboradores são das Pessoas. O Martinho procurava-os lá, e estavam nas
Definições desde o canvas de 2026-10, como «arrumação da conta». Quem ajuda
a gerir é gente, como os inquilinos e os proprietários: passaram a terceiro
segmento das Pessoas (navegacao.js:PESSOAS), e a linha «Colaboradores e
cargos» saiu das Definições. A contagem é de pessoas e só aparece depois de
o servidor responder (cloud/colaboradores.js:contarColaboradores): um «0»
antes disso afirmava o que ainda não se sabe. O resumo da linha que saiu
(pessoas e convites) ficou como subtítulo do ecrã no computador.

As tarefas. A secção criada no formulário grava-se com a tarefa, e não logo
(tarefas.js:tfSecNovas): gravar logo repintava a janela da lista por baixo
do formulário e deixava uma secção vazia a quem cancelasse. A tarefa
agarrada flutua acima do dedo, porque debaixo dele tapava o que o pedido
manda mostrar — a linha entre as duas tarefas e o nome da secção acesa. A
alternativa ao arrasto é a própria pega, um botão que abre o «Mover tarefa»
(tarefas.js:tfMoverTarefa): um ⋯ por tarefa acrescentava um terceiro alvo a
cada linha de 358px. O recolhido é do aparelho, como a gaveta: um telemóvel
e um computador pedem arrumações diferentes. E uma secção recolhida continua
a ser alvo, como o pedido diz, com um aviso a dizer para onde foi a tarefa.

A nuvem diz se está ligada. O Martinho pediu-a laranja com um relógio
enquanto a app tenta ligar, verde quando liga, vermelha com uma cruz quando
não liga, e laranja de novo em cada nova tentativa. O laranja é o --out, e
não o --warn: o --warn é âmbar acastanhado, era a cor do «Sem ligação» de
antes, e os dois lado a lado confundiam-se; os pares dão 4,5:1 ou mais nos
dois temas. O relógio senta-se na base da nuvem, que abre para ele: um
relógio inteiro lá dentro, no traço de 1.8 e a 18px, era uma mancha. Não
roda: uma peça a girar no cabeçalho até 45 segundos, ou de 30 em 30 sem
rede, era ruído. Sem ligação, o ciclo tenta a cada 30 segundos
(cloud/nucleo.js:syncCycle) em vez de esperar pelo intervalo de leitura,
que chega a meia hora parado: é o «laranja de novo em cada nova tentativa»,
e o vermelho não fica mais tempo do que a falta de rede; sem rede, um
pedido falhado não chega ao servidor e não gasta a D1. No telemóvel o «A
ligar» da abertura é só o ícone, e a tentativa depois de uma falha fica com
a faixa, laranja, para o cabeçalho não mexer de 30 em 30 segundos. À vista,
«Sem ligação ao servidor»; o «— sincroniza mais tarde» ficou no aria-label:
com ele a frase tinha 340px e, entre 901 e 1024px, comia o título do ecrã.

O segmentado do destino e do tipo de arrendamento desliza, e o formulário
cresce (pedido do Martinho no mesmo dia: «devem deslizar em vez de fazer pop
no outro lado, e o ecrã deve crescer»). O realce passou a peça própria porque
a repintura do formulário troca o segmentado inteiro, e uma transição CSS no
botão velho nunca chegava a correr: a peça nova nasce no sítio novo e
anima-se a partir do velho. A altura vai pela única caixa onde os campos
mudam (o primeiro grupo), como no painel do dia do calendário — uma caixa
só, e não a janela inteira, que no computador está centrada e saltaria de
sítio a cada fotograma.

## 2026-10-20 · A terceira volta da v40: sem saltos, por quartos, e sem o filtro de proprietário
A terceira volta do Martinho pela v40 em dev, no mesmo dia. Do que apontou
saíram seis folhas — o formulário e a ficha do imóvel, os contratos e as
visitas, a seleção nos Planeados, o cartão da Agenda, as Projeções e a
Avaliação, e o filtro de proprietário — e duas mudanças à mão: o ⋯ aberto
fecha ao rolar (web/app/arranque.js, o ouvinte de scroll na captura), e o
«Selecionar vários» e as opções de uma análise ganharam ícone próprio
(icones.js:caixaVisto, icones.js:roda). Quatro perguntas foram ao Martinho
antes de se escrever código, e as respostas estão abaixo. As regras vivem no
design.md; aqui fica o porquê.

O formulário do imóvel saltava ao passar a Uso próprio ou a Imóvel inteiro
(«o UI salta, faz uma animação estranha»). Mediram-se três defeitos,
fotograma a fotograma, antes de se mexer: numa grelha a encolher, a altura
a mais repartia-se pelas linhas (o nome descia 70px, a morada 210px, o
segmentado 280px, e voltavam); medir depois de pintar prendia o scroll ao
fundo novo, e o conteúdo saltava 303px; e o que saía sumia de golpe,
deixando um vazio a encolher. A caixa que cresce
(continuidade.js:crescerEmAltura) passou a acompanhar as peças lá dentro
(continuidade.js:acompanharPartes), pela chave data-parte, em vez de só
animar a altura: animar só a altura era o que deixava o vazio. O que sai
fica dentro da caixa, que o recorta, e não na camada de saída das listas,
que vive por baixo das janelas.

O realce do segmentado tem de se ver no escuro («o slider desapareceu em
modo escuro»). No escuro a escolha acesa era o --card, mais escuro do que o
trilho, com uma sombra que lá não se vê. Passou ao --line2 sem sombra, 1.52:1
contra o trilho — e em todos os segmentados, não só no do formulário: o
tipo do movimento, o tema, o «pago por» e as abas da área tinham o mesmo
defeito, e um segmentado que se visse e os outros não era pior. No claro
fica como sempre: o branco com a sombra lê-se.

As Projeções e a Avaliação só com os chips e a roda dentada. O Martinho
escolheu «B · só os chips»: sem pesquisa (numa análise não há o que
procurar), sem funil e sem painel, com o chip «Imóvel» no sítio da barra das
outras listas. O lfCabeca põe sempre a pesquisa e o funil e guarda o estado
no lf(k) de uma lista, e o foco de uma análise é do serviço (projProp,
repProp): ensiná-lo a ler o estado de fora e a calar metade do que faz era
dobrar o componente, e o chip com as mesmas classes (vistas.js:anaChips) dá
o mesmo desenho. Os números da projeção não são filtros: estavam na página,
numa barra, e competiam com o chip no topo. A roda abre uma janela, e não um
painel ancorado, porque são poucos campos e no telemóvel a folha de baixo é
o sítio das opções; o desenho é o das Definições › Valores por omissão,
porque são os mesmos valores, e uma terceira forma de os escrever era ruído.
Gravam ao escrever, e não só ao sair: o Escape fecha a janela sem passar
pelo blur, e perguntava «Sair sem guardar?» de um valor que o resto da app
diz que já está gravado. A roda volta a escrever o nome numa microtarefa
(vistas.js:pintarRoda), porque as camadas da seleção, que correm depois do
render, ainda despem o botão pela marca e não pelo valor; sai quando elas
compararem pelo valor, como o cloud/painel.js:patchHdr já faz
(cloud/painel.js:HDR_CONCLUIR).

O filtro global de proprietário saiu de todo. O Martinho escolheu «tirar de
todo»: sai da gaveta, da faixa por cima da vista e dos filtros das listas,
das análises e dos filtros comuns. Era um estado escondido que mudava todos
os números da app (a quota-parte) a partir de um sítio só, com uma faixa
para o lembrar; com dois ou três donos, quem quer saber de um procura-o ou
abre a ficha dele. O ownerFilter ficou, como titular do IRS · Anexo F: a
declaração é por titular (é ele que entrega o anexo), e o fisco.js lê o
titular dali — tirá-lo partia o IRS, e dar ao titular um estado próprio é
trabalho do fisco.js. Para não haver um filtro escondido, o render e a
mudança de separador largam-no fora do IRS (o ambitoSemDono do ambito.js): a
regra é «fora do IRS é sempre ''», e não «ninguém o escreve», que um atalho
antigo ou um filtro comum guardado podiam desmentir. A canalização
(ambito.js:visiveis, ambito.js:scope, a quota do saldos.js:sh) ficou: com o
ownerFilter vazio é a identidade, e tirá-la era refazer as contas da quota
em seis ficheiros e uma dúzia de testes de aritmética sem mudar nada do que
se vê. O «Ver a app na quota de …» da ficha do proprietário saiu com ele:
sem o filtro, levava à Visão geral e não mudava nada.

Nota de 2026-11-12: o titular do IRS também saiu (KAN-73), e com ele o
ambitoSemDono — a regra passou a ser «ninguém o escreve». Ver a entrada
desse dia.

O cartão «Por confirmar» na Agenda. O crachá da Agenda contava os planeados
vencidos e não silenciados, mas a Agenda não mostrava nenhum: o Martinho via
um «1» no ícone sem perceber de onde vinha. Pediu, «no calendário, por baixo
de marcar visita e movimento recorrente, um cartão abatível com os por
confirmar». O cartão usa as linhas dos Planeados para confirmar ali mesmo, e
o crachá passou a contar pela mesma função que o cartão mostra
(calendario.js:calPendentes): o número do ícone e o do cartão não podem
discordar. Abre fechado, com uma chave sua: nos Planeados a lista é a razão
de lá se ir, na Agenda é um aparte do mês.

O toque longo nos Planeados abre as opções. O Martinho respondeu que o
toque longo abre as opções, com «Selecionar vários» no fim
(planeados.js:lpPortaSelecao); nos Imóveis e nos Contratos continua a
selecionar. Em seleção, o toque longo marca como o toque: nos Imóveis e nos
Contratos voltava a entrar e deitava fora o que estava marcado.

Ou planeados ou modelos na seleção, nunca os dois. As ações não são as
mesmas (um modelo não se silencia), e uma barra que servisse os dois teria
de explicar a cada toque o que fazia a cada um. Tocar no outro tipo sem
marcas troca; com marcas avisa e não as deita fora — perder uma seleção de
cinco por um toque ao lado era pior do que um aviso. O Silenciar e o
Reativar só aparecem com os marcados todos no mesmo estado, como o Martinho
pediu («silenciar todos se estiverem todos ativos, reativar todos se
estiverem todos silenciados»): um «alternar» trocava uns para um lado e
outros para o outro. As regras de apagar um planeado (planeados.js:recTirar,
planeados.js:recRepor) passaram a viver uma vez em planeados.js, usadas pelo
delRec e pela seleção: a seleção tinha de fazer aos automáticos exatamente o
que o delRec faz, e duas cópias divergiam à primeira mudança.

O contrato da casa inteira é recusado num imóvel com quartos arrendados. O
pedido do Martinho: uma casa arrendada por quartos com quartos já
arrendados não pode ter um contrato da casa toda; o que se arrenda são os
quartos que sobram. O formulário abria no «Imóvel inteiro» e deixava
escolher um quarto já arrendado «para o contrato seguinte», e quem gravava
sem reparar criava um contrato da casa toda por cima dos dos quartos. Agora
abre no primeiro quarto livre, os arrendados não se escolhem, e o guardar
recusa a casa inteira (contrato.js:ctSaver): o contrato seguinte de um
quarto faz-se quando o de agora acabar, ou renovando-o. Os arrendados ficam
à vista, desligados, em vez de desaparecer: dizem porque é que o quarto não
está na escolha, e sem nenhum livre explicam a frase de que não há contrato
novo possível. A exceção é o que já estava gravado — um contrato antigo da
casa inteira, ou um quarto partilhado por dois contratos, continua a
editar-se (contrato.js:ctInteiroGravado), para não trancar dados de antes da
regra. No contacto do senhorio, o telefone não parte a meio e o email e o
nome partem onde for preciso: um «912 345 / 678» lê-se mal, e por isso não
é só um overflow-wrap no texto todo.

Fica uma questão em aberto, levantada pela folha da Agenda. A regra da casa
diz que a --curva-sai serve o que se fecha (ver «Movimento», no design.md),
e as secções da gaveta fecham nela (estilos.css:.navsec-corpo). Mas o guia
do movimento (/animate) desaconselha numa interface curvas que arrancam
devagar: a --curva-sai (cubic-bezier(.4,0,1,1)) atrasa o instante para que
se está a olhar. O cartão «Por confirmar» da Agenda abre e fecha na
--curva-entra (estilos.css:.cal-pend-corpo), e as duas dobras que se veem
iguais fecham hoje com curvas diferentes. Falta decidir se a regra continua,
ou se passa a valer só para o que sai do ecrã a deslizar (a gaveta, o
toast).

## 2026-10-20 · A quarta volta da v40: o realce que o Samsung escurece, as fotos em carrossel e os quartos a partir do fim
A quarta volta do Martinho pela v40 em dev, ainda no mesmo dia. Saíram cinco
folhas — o realce dos segmentados, as fotos em carrossel, as datas dos
contratos por quartos, o toque longo dos Planeados e o botão de partilha da
Avaliação — e duas mudanças à mão: o Início e o Fim da visita em duas
colunas iguais (estilos.css:.vis-par), e o fecho dos ⋯ ao rolar
(web/app/arranque.js) a pôr o aria-expanded do botão a false, pelo
componentes.js:menuExpandido, como o clique fora já fazia. As regras vivem
no design.md; aqui fica o porquê.

**O seletor do imóvel não se via no telemóvel do Martinho.** «Não consigo
ver (tenho modo escuro no OS e tem um efeito diferente no tema da aplicação
do que só o tema escuro ou tema claro).» A pergunta que desfez o mistério
foi qual o browser: o Samsung Internet, com o tema da app em Automático e o
telemóvel em escuro — e a app aparecia clara. O que se aprendeu:

- O Samsung Internet tem um modo escuro próprio que escurece as páginas à
  força, transformando as cores que o autor escreveu, sem lhe pedir licença
  (o blog da Samsung chama-lhe «Force Dark Mode», o nome do Chrome:
  https://developer.samsung.com/internet/blog/en/2020/12/15/dark-mode-in-samsung-internet).
  Nesse modo a página ouve prefers-color-scheme:light, e o Automático da app
  pinta o claro — que o browser depois inverte. O mesmo blog descreve uma
  escolha experimental entre só escurecer à força, só a media query, ou
  preferir a media query quando o site declara o color-scheme; na versão que
  o Martinho tem, é o «Definições → Labs → Usar o tema escuro do site».
- Há programadores a dar com o mesmo: o tema escuro do site passado por cima
  pelo escuro do Samsung Internet
  (https://forum.developer.samsung.com/t/websites-dark-mode-gets-overridden-by-samsung-internets-default-dark-mode/22937).
  O meta color-scheme, que no Chrome do Android chega para desligar o
  escurecimento no claro («only light», ver o design.md), no Samsung
  Internet não chega.
- O WebView do Android tem as mesmas peças com outros nomes: o
  prefers-color-scheme vem do tema da app (isLightTheme), e o escurecimento
  algorítmico só corre quando a app o deixa e o autor não o desliga; com o
  escurecimento só do browser, a media query de escuro dá falso
  (https://developer.android.com/guide/webapps/dark-theme). A app Android
  já desliga o escurecimento no seu WebView; no browser, quem decide é o
  browser.
- A página não consegue saber que está a ser escurecida: o getComputedStyle
  continua a dar as cores claras, porque o filtro é da pintura. No
  Chromium, o escurecimento forçado liga-se com
  `--blink-settings=forceDarkModeEnabled=true`; o
  `--enable-features=WebContentsForceDark` não faz nada no headless shell, e
  o contraste só se mede nos pixeis da captura.

Medido assim: o fundo do realce (o branco com sombra sobre a pista quase
branca) caía a 1.1:1 da pista — dois pretos quase iguais —; uma sombra por
dentro ficava no cobalto escuro, a 2.5:1; uma borda no cobalto, que para o
filtro é cor da frente, passava a azul claro a 3.3:1. Ficou o contorno de
2px no --accent, com o fundo --accent-soft e o texto --accent-text, o
desenho que os chips e as opções já tinham, em todos os segmentados e nos
dois temas: o defeito era o mesmo em todos, e o realce do escuro da volta
anterior (o --line2, 1.52:1) era também só luz. O tipo do movimento acende
o contorno no cobalto e só o texto na cor do dinheiro, porque o verde e o
laranja, escurecidos à força, ficam escuros contra a pista (2.1:1 e 2.7:1).
Ponderado: o --accent-text no contorno dava 4.1:1 sob o escurecimento, mais
margem, mas o --accent já passa o 3:1 do WCAG para componentes; fica
registado, se o aparelho mostrar pouco. Como a app não sabe que a escurecem,
a nota nas Definições → Tema aparece só no Samsung Internet e só em
Automático (definicoes.js:notaDoSamsung): diz onde se desliga, ou que se
escolha o Escuro da app. Uma nota para todos falava de um problema que a
maioria não tem.

**As fotos de um imóvel em carrossel, com volta, e as setas só no
computador.** «A ver as fotos, quero poder fazer scroll lateral entre elas.
No final faz loop.» O gesto é o do calendário e dos separadores (o eixo aos
10px, um quarto da largura ou um sacudir), para o dedo não ter de aprender
um terceiro. O palco tem tamanho fixo e a foto cabe inteira: com fotos ao
alto e ao comprido no mesmo imóvel, a janela saltava de altura a cada
passagem, e a fita não pode correr numa caixa que muda a meio; o quadrado é
o meio-termo entre as da sala (ao comprido) e as do telemóvel (ao alto).
Duas curvas na mesma fita: das setas parte parada; largada por um dedo já
vai à velocidade dele, e uma curva que arranca a zero travava no instante
em que o dedo saía. As setas veem-se só com rato — no dedo o gesto é o
caminho, e duas setas por cima da foto tapavam-na —, e ficam para o leitor
de ecrã e para o Tab. O teclado passa sem fita, que um atalho de teclado não
anima. Com uma foto só não há carrossel: setas e «1 de 1» eram ruído.

**O Início e o Fim da visita enchem a linha.** «Não ficam centrados. Quero
que preencham o espaço disponível de forma uniforme.» As duas colunas da
largura da hora, encostadas à esquerda, deixavam um vazio à direita; duas
colunas iguais (repeat(2,minmax(0,1fr))) repartem a linha.

**A casa inteira e os quartos arrendados voltam a escolher-se, a partir do
fim.** A volta anterior tinha tirado o «Imóvel inteiro» de um imóvel com
quartos arrendados; o Martinho corrigiu: um contrato da casa inteira, ou de
um quarto arrendado, faz-se desde que comece no dia do último fim dos
contratos dos quartos (o do contrato mais longo), ou depois. É o caso de
quem já sabe quem entra quando os quartos vagarem. O dia do fim conta,
porque foi assim que o pedido o disse. Um contrato sem data de fim bloqueia
(resposta do Martinho): sem fim não há data a partir da qual a casa fique
livre, e o chip da casa inteira nem aparece, que nenhuma data o mudaria. A
escolha não se perde ao mudar o início: quem recua a data vê o erro junto
do campo e decide, e trocá-la sozinha esconderia a mudança. A data de cada
quarto lê-se no chip dele, e a frase fica para a casa inteira e para a
regra — uma lista de quartos e datas, com quatro quartos, ninguém a lia.

Sem quartos livres, o contrato abre no 1.º quarto da lista que tenha fim,
com o início nesse fim (resposta do Martinho). A ordem da ficha é a que a
pessoa conhece; «o que vaga primeiro» mudava de quarto conforme as datas.
Tocar num chip «livre a …» muda o início para essa data (outra resposta),
em vez de obrigar a ir ao campo da data, e um aviso di-lo. Para o toque
chegar, o chip deixou de ser disabled e passou a aria-disabled, com o
rótulo «livre a …, toca para começar nessa data»; só o «já arrendado» sem
fim fica disabled, porque não há data para onde ir.

**O toque longo dos Planeados e dos Modelos entra na seleção, como no resto
da app.** «O longpress dos planeados deve ter o mesmo comportamento que o
resto da app.» Substitui a resposta da volta anterior, em que abria as
opções com «Selecionar vários» no fim: o mesmo gesto a fazer coisas
diferentes conforme a lista obrigava a aprender cada ecrã, e as opções de
um só já estavam todas no ⋯ da ficha, a um toque. O «editar no fundo» do
pedido é a barra de sempre — Silenciar com todos ativos, Reativar com todos
silenciados, e Apagar. Entra-se mesmo num planeado que não posso silenciar
nem apagar, como nos imóveis: as ações da barra recusam com a razão e
contam os que ficam de fora.

**O «Partilhar» da Avaliação num menu, atrás do ícone dos três pontos
ligados.** «O partilhar ou exportar CSV deve estar dentro de um botão de
partilha, com icon de partilha.» Os dois botões de texto ocupavam uma linha
só deles no telemóvel; um botão de ícone cabe na linha do chip, e a página
ganha essa altura. O menu é o da casa, escrito à mão, porque o
componentes.js:menu leva sempre o ⋯ e o nome «Opções»; abre pelo mesmo
menuOpen, para fechar e se posicionar como os outros. O ícone é o dos três
pontos ligados (icones.js:partilhar), e não a seta a sair da caixa: a app
vive no Android (a app e o Samsung Internet), onde a partilha é esse sinal,
e a seta para cima ao lado do «down» das descargas lia-se como «carregar».

**Os menus ⋯ têm aria-expanded e fecham com o Escape.** Ao rever o botão de
partilha viu-se que nenhum ⋯ da casa dizia ao leitor de ecrã se estava
aberto, e que o Escape não o fechava (só o sel() e as janelas o ouviam). O
botão nasce com aria-expanded="false" e muda ao abrir e ao fechar, pelo
clique fora, pelo scroll ou pelo Escape (componentes.js:menuEscape), que
devolve o foco ao botão e deixa a janela de baixo onde está. O fecho ao
rolar tirava o .on sem passar pelo closePops, e o botão ficava a dizer
«aberto» com o menu fechado: foi a mudança à mão no arranque.

## 2026-10-20 · A quinta volta da v40: o carrossel dos separadores, uma seleção só, os Inquilinos e as Visitas selecionáveis, o Anular que se afasta e o Início que não é uma casa
A quinta volta do Martinho pela v40 em dev, ainda no mesmo dia. Saíram
quatro folhas — o carrossel dos separadores com as abas paradas, a seleção
dos Movimentos como a das Casas, os Inquilinos e as Visitas selecionáveis
(com a barra dos Planeados), e o cartão do «Anular» que se puxa para baixo —
e uma mudança à mão: o ícone do Início e a marca. As regras vivem no
design.md; aqui fica o porquê.

**Deslizar entre os separadores de uma área é um carrossel.** «Quando faço
scroll lateral nos movimentos, casas, etc, a barra de cima não deve ir. Deve
deslizar para o submenu correspondente. O conteúdo deve ser como um
carroucel.» Reverte o que se tinha decidido no dia 19 (a nota está lá, em
«A cara nova depois de usada»): o vizinho pinta-se de verdade enquanto o
dedo arrasta (vistas.js:pintarVistaAParte), e as abas da área ficam paradas
por cima, com o realce a correr entre as duas (navegacao.js:abasPolegarEm).
O custo que antes nos fez recusar — um render a mais por gesto — paga-se uma
vez por lado e por gesto, no arranque (navegacao.js:sepVizinho), e mediu-se:
com os dados de exemplo, 3 a 16ms a 1x e 11 a 80ms com o processador a um
quarto; o pior é ter os Movimentos como vizinho (~80ms de JavaScript e um
fotograma de ~200ms a 4x), menos do que o render que qualquer ida aos
Movimentos já custa nesse processador (220 a 330ms). A pintura é o render de
sempre, e não um esboço: um vizinho sem os pendentes por confirmar mudava de
forma no fotograma em que chegava.

As abas saíram do #view para a casa delas (index.html:#abasArea,
navegacao.js:abasAssentar), porque um nó que se repinta por cima de si mesmo
não desliza o realce, e porque o arrasto e a fita movem o #view inteiro. De
área para área elas entram com o conteúdo (continuidade.js:abasNaFita): são
a cabeça de outra página. Os Inquilinos, os Proprietários e os Colaboradores
ficam fora da fila, como antes. A espreita do nome ficou só no caminho sem
movimento.

**Os Movimentos selecionam-se como as Casas.** «O modo de seleção multipla
no menu casas é diferente do do menu dinheiro. Quero que seja igual ao das
casas, tendo em conta os botões que já existem. Mantém os botões, muda o
feel e visual.» A resposta do Martinho fixou o modelo: o das Casas, em todo
o lado. Saíram o deslize do nome do mês — o FLIP à mão do cloud/selecao.js,
com os fantasmas das caixas na camada de saída da continuidade — e as caixas
por mês, que só os Movimentos tinham; o título do mês ficou igual dentro e
fora da seleção, sem caixa e sem se colar ao topo. As caixas entram a
desvanecer como as das Casas (cloud/selecao.js:selCaixasEntram), e sair é
sem animação, como lá. O «⋯» que o botão do cabeçalho era em seleção saiu,
com o menu das ações que abria: as ações estão todas na barra do fundo.

A barra passou a ser a delas — × Cancelar, a contagem ao meio, as ações — e
foi para o body (cloud/selecao.js:selBarraPor), para não andar com o #view.
No telemóvel ficou em duas linhas, como na prévia que o Martinho escolheu:
os quatro botões dos Movimentos (Categoria, Etiquetas, Editar, Apagar) não
cabiam numa linha com o Cancelar e a contagem a 375px, e com o ícone por
cima de um rótulo curto cabem lado a lado. O toque longo em seleção passou a
marcar, como nas Casas: antes voltava a entrar na seleção e deitava fora o
que estava marcado. A linha marcada ganhou o realce dos cartões das Casas, e
o contorno, que é cor da frente, distingue-a no escurecimento forçado do
Samsung Internet (ver a volta anterior).

**Os Inquilinos e as Visitas selecionam-se; os Proprietários não.** «As
pessoas e visitas também devem ser selecionáveis. Para as visitas, para
além de apagar vários, devo poder marcar como realizada ou como falta. Para
as pessoas, devo poder apagar várias.» O pedido dos proprietários — ver as
casas partilhadas com ele e as percentagens — já existia: a ficha tem
«Imóveis e quota-parte», e cada imóvel abre a ficha dele. O Martinho («Não
vi que já existia») deixou-a como está, e a seleção nas Pessoas é só nos
Inquilinos. As visitas da Visão geral usam a mesma linha, mas não se
selecionam: a seleção é do separador das Visitas.

Quem não se pode levar não se marca (cloud/selecao-listas.js:selLRecusa):
marcar e só ouvir a recusa no fim era um botão que serve para ouvir «não
podes»; assim o toque diz porquê logo ali. Apagar vários inquilinos tem
Anular, ao contrário do delPerson de um só, porque é o padrão da barra e
são vários de uma vez; por isso os documentos esperam pelo fim do Anular
para sair do IndexedDB (cloud/selecao-listas.js:selLApagarInquilinos).

A barra dos Planeados escondia a contagem no telemóvel, e o Cancelar
encolhia para só o ×, porque não cabiam ao lado de três botões. Com as
ações numa segunda linha (estilos.css:.sel-l-duas) — a forma da prévia que o
Martinho escolheu para os Movimentos —, cabem a contagem, o nome do
Cancelar e as ações a 375px; as Visitas, com Realizada, Falta e Apagar,
usam a mesma.

**O cartão do «Anular» puxa-se para baixo.** «Devo poder deslizar para
baixo o cartão que aparece que permite anular quando apago alguma coisa.
Posso querer ver alguma coisa que está por detrás dele.» Fechá-lo é só tirar
o cartão da frente — por isso não anula (seria a ação contrária ao gesto)
nem liquida mais cedo: os seis segundos de arrependimento não mudam por se
ter afastado o cartão. O prazo pausa com o dedo pousado
(componentes.js:avisoPousar) porque o «Anular» à vista com o desfazer já
liquidado repunha um registo sem os ficheiros do IndexedDB. Só o dedo e a
caneta arrastam (componentes.js:AVISO_PONTEIROS): com o rato, arrastar é
selecionar texto, e no computador o aviso não tapa o que tapa no telemóvel.

**O Início deixou de ser uma casa, e a marca voltou a ser.** «O icon de
inicio e de casas na barra de navegação são demasiado parecidos.» A casa do
Início e a casa das Casas, lado a lado na barra de baixo, liam-se como o
mesmo destino; o Início passou a ser os quatro mosaicos do ícone `painel`
(icones.js:ic, navegacao.js:BARRA_ROTULO). No mesmo pedido: «Quero que o
icon da aplicação na gaveta seja como o antigo. o mesmo formato, não
necessariamente a mesma cor.» A marca (estilos.css:.marca) voltou a ser a
casa do ícone da app — o telhado com beirais, as paredes e a porta pequena,
o `home` do icones.js:ic —, em branco no quadrado cobalto: a forma é a dos
ícones da PWA e do Android, e a cor fica a da cara nova.

## 2026-10-22 · Um proprietário é uma conta: a lista das partilhas e o realce que ficava preso

**O realce que ficava preso.** «Quando clico em qualquer botão, até eu
clicar em mais algum, aquele fica com cor de highlight. Uma cor mais clara.»
A regra já dizia que o realce de passar por cima só existe com rato, mas
dezassete :hover de base — o .btn e as variantes, o .iconbtn, o .chip, as
opções dos menus e dos seletores, o .card.tap — tinham ficado fora do
@media(hover:hover). No Android o :hover cola-se ao último elemento tocado
até se tocar noutro sítio, e o botão fica com o --tint até lá. Foram todos
para dentro do portão, e o fecho da gaveta deixou de precisar do desfazer
no dedo; o testes/estilos.test.js chumba um :hover solto.

**Um proprietário é uma conta.** «O meu nome não deve estar listado. É uma
lista de proprietários com que tenho casas partilhadas»; e, perguntado o que
fazer às fichas feitas à mão: «Não é suposto haver fichas criadas à mão. Só
contas reais.» Com sessão — que em produção é sempre — o db.owners já se
refazia só dos perfis do servidor (cloud/nucleo.js:rebuildDb), as fichas à
mão nunca subiam e caíam na leitura seguinte, e as quotas de uma casa
partilhada já só mudavam por proposta (cloud/utilizadores.js:cwOwnersBlock).
O que sobrava eram as portas que criavam uma ficha fantasma — o + e o
cabeçalho, o vazio da lista, o «Criar novo» do formulário do imóvel — e
saíram. Por isso apagar as fichas que havia não pediu migração: no servidor
o KINDS_RETIRADOS já as apagava, e no aparelho não sobrevivem a uma leitura.

A lista (pessoas.js:donosComPartilha) é a das outras contas com quem
partilho: uma casa em comum, uma ligação ativa — o Martinho quis que uma
ligação sem casas também apareça — ou um grupo partilhado. Ficam de fora eu
e quem só é referido nos movimentos (contas apagadas, ex-comproprietários),
que continua no db.owners para o «Pago por» se ler. O selo «Tem conta» saiu
da linha: na lista todos têm.

**O cadeado deu lugar ao botão.** A nota «só quem tem a conta o edita…
desfaz a partilha em Pessoas → Proprietários» mandava o utilizador para
outro sítio fazer o que queria fazer ali. O rodapé da ficha de outro com
conta leva «Editar casas partilhadas» (pessoas.js:casasPartilhadasDaFicha):
a ligação abre as «Casas partilhadas» dela; quem só partilha comigo por um
grupo não tem ligação, e aí abre os meus imóveis do grupo
(cloud/grupos.js:CW.casasDoGrupoCom) — a escolha do Martinho entre isso,
nada, ou um botão para ligar. A ação vem da nuvem por um gancho
(pessoas.js:partilhaComDono), porque a base não chama funções de serviço sem
guarda.

## 2026-10-22 · O realce que ainda ficava, a ligação repetida e as listas por origem

**O realce continua: o foco e a caneta.** «O realce continua. Estou a
experimentar nas abas dos menus casas e dinheiro», e depois: «Seleciono uma
aba (contratos, imóveis, etc) e faço scroll para o lado. A aba que selecionei
permanece com highlight.» Reproduzido com toques a sério (Playwright com
hasTouch e toques pelo CDP): depois de tocar em «Contratos» e deslizar para
Pessoas, o <a> de Contratos continuava com :focus e :hover. O Chrome não pinta
nenhum dos dois; o Samsung Internet do Martinho pinta. Duas causas. O foco: um
toque dá-o ao elemento, e as abas vivem fora do #view, por isso o foco ficava
lá depois de o conteúdo deslizar. E o :hover: as abas são um <nav>, e o nav
a:hover da barra lateral apanha-as; alguns Galaxy com caneta respondem
(hover:hover) num ecrã de dedo, e o portão da correção de 16d279b não chegava.
Agora o toque larga o foco (eventos.js:largarFocoDoToque) — antes de a ação
correr, porque depois era tarde para o gatilho do openModal e para as
repinturas que devolvem o foco ao nó novo — e o portão do rato pede também
(pointer:fine), o mesmo que a landing e as páginas legais já usavam. O
teclado não muda: o click dele não tem ponteiro. Não há Samsung nesta
máquina: a prova é o reprodutor com toques reais, não o browser dele.

**A ligação aparecia duas vezes.** «A outra conta com que partilho casas
aparece duas vezes. Na listagem tipo contactos (a 1a lista, e é onde deve
ficar) e antes de inserir o id de outro user.» O cartão de baixo dos
Proprietários repetia as ligações ativas que a lista de cima já mostra; ficou
para o que ainda não é ligação — os convites por responder, o campo, os
pedidos e a ligação de partilha (partilha.js:comproprietariosCorpo). «Não
quero que diga "o id dele". Mas "o id do outro utilizador"»: o rótulo, a dica
e o erro do campo vazio. O «Remover ligação», que vivia no ⋯ da linha que
saiu, foi para onde o Martinho o pôs: «Fica num kebab no topo da ficha do
proprietário. Ao lado do x para fechar» (pessoas.js:removerLigacaoDaFicha).
Removida, a ficha fecha se ele saiu da lista; se continua por um grupo, fica
aberta e repinta-se — por isso o rodapé da ficha passou a ler-se a cada
repinte, em vez de ficar a apontar para a ligação que já não existe.

**As listas por origem.** «Quero que as casas na lista de imóveis, os
inquilinos, as visitas e os contratos, estejam divididos em 3 secções. "Os
meus ...", "partilhados comigo", "em que colaboro". Deve haver o filtro
correspondente.» Numa lista misturada, uma casa onde só se tem um cargo
parecia nossa. A origem lê-se do imóvel (acessos.js:origemDaCasa), e o
Martinho escolheu: as Próximas/Passadas das visitas e os grupos por imóvel dos
contratos ficam dentro de cada secção; com uma origem só não há títulos — é o
caso de quase toda a gente, e um título que não separa nada é ruído. O chip
«Origem» decide se aparece pela lista inteira e não pelo que a pesquisa deixa,
para não aparecer e sumir a cada tecla; um valor guardado que deixou de
servir sai do estado, para o funil não contar um filtro que não se vê.

## 2026-10-22 · Os Grupos nas Casas, a página Segurança e os títulos das secções sempre

**Os Grupos são uma aba das Casas.** «Os grupos devem ser uma aba em casas»,
e o Martinho escolheu o lugar: a seguir aos Imóveis (navegacao.js:AREAS,
navegacao.js:NAV_GROUPS). Os grupos juntam casas e eram procurados ao lado
delas; nas Definições eram uma porta escondida atrás de um toque a mais. Saíram
das Definições (definicoes.js:DEF_LINHAS já não tem a linha, e a porta das
Definições não acende neles), perderam a cabeça das subpáginas — têm as abas
das Casas por cima, como os outros separadores da área —, e o crachá dos
pedidos para entrar passou para a aba e para a linha da gaveta. Os textos que
ensinam o caminho dizem «Casas → Grupos» (web/cloud/grupos.js:desfechoDoGrupo,
entrada.js:modalGrupo). Os caminhos velhos — o goSet('groups') e a página
guardada — continuam a levar ao separador, para nenhum atalho antigo dar na
raiz sem explicação. São da base: nenhum serviço desligado os esconde.

**A página «Conta e partilha» passou a «Segurança».** «O menu Conta e Partilha
deve mudar o nome para segurança e só deve ter a parte da segurança lá
dentro», e «No menu Conta e Partilha, o meu codigo de partilha deve migrar
para os proprietários». A página tem agora só a palavra-passe, as sessões e o
apagar da conta (partilha.js:vCloud); o perfil está no cartão do topo das
Definições, e os comproprietários e os grupos deixaram de ter porta lá. O id,
com «Copiar», está nas Pessoas › Proprietários, logo acima do campo onde se
escreve o do outro (partilha.js:comproprietariosCorpo), porque é o mesmo
gesto: dar o meu, escrever o do outro. Sem o separador dos Proprietários nesta
conta, a partilha entre contas não tinha outra casa, por isso fica na
Segurança numa secção à parte, «Partilhar com outras contas» — o pedido era
sobre o caso normal. O aviso do serviço Colaboradores desligado foi para os
Proprietários (partilha.js:comproprietariosHtml), que é onde agora se vem
procurar o id. O «Terminar sessão» diz «Entraste como <email>», para se saber
de que conta se sai. O «Copiar» dizia «copiado» mesmo quando o browser
recusava a cópia; agora diz o id (partilha.js:CW.copyId). O cartão da conta no
fundo da gaveta abre a janela «O meu perfil» (navegacao.js:abrirOMeuPerfil):
mostra o nome e o email, que é o que se muda no perfil, e já não havia a
página da conta para onde levava. O caminho no aviso legal passou a
«Definições → Segurança» (legal.js) sem subir a versão dos termos: é o nome
do menu, não uma mudança dos termos.

**Os títulos das secções por origem aparecem sempre.** «Os nomes das secções
que tiverem itens devem aparecer sempre. Se uma secção não tem itens, não
aparece.» Desfaz a escolha da entrada de cima (com uma origem só não havia
títulos): a lista de quem só tem casas suas passa a dizer de quem são, como
dirá quando chegar a primeira partilha, e o ecrã não muda de forma quando a
segunda origem aparece (vistas.js:listaPorOrigem). A secção única mantém os
ids de sempre das listas vivas («imoveis», «inquilinos», «visitas:Próximas»,
«contratos»), e não `imoveis:meu`: nada fora da lista muda, e no caso comum a
pesquisa continua pela via parcial (vistas.js:refrescarListasVivas), com o
mesmo nó do cartão. A troca de ids só acontece quando a lista passa de uma
origem a duas, ou o filtro «Origem» se liga, e aí faz-se o render normal.

## 2026-10-22 · Os grupos selecionáveis, o novo grupo no + e as folhas que se arrastam para fechar

**Os grupos selecionam-se como as outras listas.** O Martinho: «Os grupos
devem ser seleccionáveis. Checkbox no canto e long press. Shortpress, abre
modal de edição. O botão de editar desaparece», e trocar o tipo sai da
seleção. Decidido com ele: os partilhados comportam-se como os privados (o
«Abrir o grupo» também sai); a barra só tem o Apagar; num partilhado meu
apagar é no servidor, e num de outro é sair. Os botões que ficam dentro do
cartão (Partilhar, Aceitar, Recusar, a ligação) ficam inertes na seleção e
não escondidos: escondê-los encolhia os cartões ao entrar e o cartão fugia de
debaixo do dedo; ativos, um toque para marcar podia aceitar um pedido ou
desativar a ligação. Uma só confirmação para todos, com o que acontece a cada
lado, e os pedidos ao servidor sem a confirmação de cada um
(cloud/selecao-listas.js:selLApagarGrupos) — eram N janelas seguidas. O aviso
do fim espera pelas respostas: um aviso de erro a seguir ao do Anular
apagava o Anular. Apagar vários limpa agora também os filtros da Visão geral
e do proprietário que apontavam para eles (definicoes.js:gruposApagarLocal);
o delGroup antigo só limpava o dos Movimentos. O botão de «Sair de 1 grupo»
diz «Confirmar», como o «Sair do grupo» de um só: o confirmModal só tira o
verbo de Apagar/Remover/Eliminar/Terminar, e um «Sair» vermelho ficou por
decidir.

**Criar um grupo é no +.** «O botão + em baixo deve ter a opção de criar um
novo grupo (imóveis, proprietários ou contratos). A seleção do tipo de grupo
deve ser num sub menu de seleção para não encher muito o modal.» Os botões
«Novo grupo de …» e «Novo grupo partilhado» saíram do cabeçalho do
separador; o vazio de cada tipo guarda o seu. Por isso o «Grupo» do + está
para toda a gente que vê o separador, sem serviço nem cargo
(acessos.js:ACOES_DE_ADICIONAR) — sem ele, quem só colabora e já tem um grupo
não teria onde criar o segundo; um cargo que só vê passa a ter o +, só com o
«Grupo». Nos Grupos o destaque «neste ecrã» é o tipo à vista
(acessos.js:acaoNaturalDoEcra), para criar um grupo de contratos num toque
quando se está a ver os contratos. O título da escolha é «Novo grupo» e não
«Novo grupo de…»: a quarta opção, «Partilhado», não é um tipo.

**As folhas arrastam-se para baixo para fechar.** «Todos os modals que têm a
barra em cima devem ser arrastáveis para baixo para fechar.» A barra estava
lá desde o redesign a prometer o gesto que o Android e o iPhone ensinam, e
não o cumpria. Decidido com ele: pelo cabeçalho sempre, pelo corpo só no
topo do scroll; num formulário mexido, ao largar pergunta «Sair sem
guardar?» como o X. O arrasto é o do «Anular» (as mesmas contas, os mesmos
ponteiros, o mesmo sacudir — componentes.js:avisoFechaAoLargar), para os dois
gestos de puxar para baixo se sentirem iguais. O rodapé não agarra: é onde
estão Guardar e Cancelar, e um arrasto que começasse num deles era um toque
falhado a fechar a janela. Um cartão com toque longo no corpo nunca arranca
o arrasto (componentes.js:FOLHA_NAO_ARRANCA), para o segurar continuar a ser
segurar.

**As abas da área com a largura do texto.** «As abas das casas ficaram com a mesma
largura e agora, com mais um item, tenho de fazer scroll para o lado.» Com os
Grupos, a fila das Casas passou a cinco colunas iguais, cada uma da largura de
«Contratos», e não cabia aos 390px. O Martinho escolheu a largura pelo texto, a
encher a linha, e rolar só como último recurso. Medido: com a letra de sempre as
cinco ocupam 339px, e há 358 aos 390 e 343 aos 375; com um número numa aba
passam a 372. Por isso a fila aperta-se (13px, 4px de enchimento) só quando não
cabe (navegacao.js:abasApertar), e não por uma largura de ecrã: aos 390 sem
número fica a letra de sempre. O realce deixou de supor colunas iguais e mede a
aba (navegacao.js:abasPolegarEm); anima o transform e a largura, e não um
clip-path, que lhe cortava o contorno.

## 2026-10-22 · Apagar um imóvel que não criei é sair dele

**Apagar da minha lista é deixar de colaborar.** O Martinho: «Um colaborador
que apague um imóvel em que está a colaborar da sua lista de imóveis, está a
indicar que não pretende colaborar mais nesse imóvel. Logo esse imóvel deve
deixar de estar indicado como colaborado no lado do proprietário.» Até aqui,
o «Apagar» de um imóvel de outra pessoa só existia na seleção das Casas, e
só apagava no aparelho: o envio para o servidor não manda o apagar das casas
dos outros (cloud/nucleo.js:pushNow), e por isso o imóvel voltava na
sincronização seguinte e o dono continuava a ver o colaborador. Agora sai-se
mesmo no servidor (worker/src/rotas/casas.js:sairComoColaborador), e só
desse imóvel: o «Deixar de colaborar» que já havia saía de todas as casas
desse dono de uma vez, porque a colaboração é uma linha por dono e cargo.

**O nome fica «Apagar», e a confirmação diz o resto.** Decidido com ele: o
«Apagar imóvel» vermelho de sempre, sem Anular. A frase diz que as
permissões são retiradas, que não se desfaz, e que para voltar é preciso um
convite novo do dono (imovel.js:imvFraseSaida). Na seleção, o título começa
sempre por «Apagar», mesmo só com imóveis dos outros, porque o confirmModal
só pinta de vermelho um título que começa por Apagar, Remover, Eliminar ou
Terminar. O «Sair de N grupos» dos grupos continua «Confirmar».

**O comproprietário também sai, e a quota dele vai para os outros.** «Remover
a compropriedade. A propriedade desse utilizador é dividida por quotas pelos
restantes.» A quota de quem sai vai para os que ficam, na proporção das
deles (worker/src/lib/acesso.js:redistribuirQuotas). É a primeira escrita
das quotas que não passa por uma proposta aceite, e é de propósito: quem sai
não tem de pedir licença aos outros para sair, e uma proposta pendente sem
ele deixava a casa com uma quota de alguém que já não é participante. Por
isso a proposta pendente apaga-se na mesma escrita. Os saldos e o IRS
continuam calculados pelas quotas atuais, também nos movimentos passados,
como depois de um «Remover ligação»; a confirmação di-lo. Quotas por data
ficam para outra vez.

**Quem chegou por um grupo sai só daquela casa.** Decidido com ele: fica no
grupo. A pertença a um grupo é uma linha só para todas as casas dele, e por
isso a saída guarda-se à parte, em `house_exits` (migração 0019), e todas as
consultas que dão casas por grupo a respeitam
(worker/src/lib/acesso.js:SAIU_DA_CASA). Sair também tira um cargo que a
pessoa tivesse na mesma casa: sem isso, a precedência dono > comproprietário
> colaborador devolvia-lhe a casa como colaborador. Só o criador a partilhar
outra vez desfaz a saída. Voltar a ser aceite no grupo não a desfaz, e
regravar o mesmo conjunto de casas do grupo também não: o cliente regrava o
conjunto inteiro a cada mudança.

**Os avisos são a primeira notificação de um utilizador para outro.** O sino
era todo feito no aparelho, com os dados que já lá estavam. Uma saída não
deixa nada nesses dados, porque a pessoa simplesmente desaparece da casa. Por
isso o servidor guarda um aviso por destinatário (`house_events`), com os
nomes escritos no momento, e manda-os no /api/state durante 90 dias. O sino
mostra-os na atividade das casas partilhadas, com a mesma marca de leitura
(notificacoes.js:notifSaidas). Ficam nessa secção e não numa à parte: o
cloud/painel.js:pedidosNaPilha reconhece o cartão pelo título, e um segundo
cartão partia a junção com os pedidos.

## 2026-10-22 · Duas escritas na mesma casa não se esmagam

O Martinho perguntou se, para dois comproprietários a sair do mesmo imóvel ao
mesmo tempo (ou duas pessoas a aceitar o mesmo convite), fazia sentido uma
fila resolvida item a item. A ideia de pôr em fila as escritas sobre o mesmo
item estava certa, mas uma fila do Cloudflare (Queues) não era a ferramenta. É
assíncrona: a resposta chegava antes de a saída acontecer, e a confirmação
«Saíste de…» já não podia esperar por ela nem dizer o erro do servidor.
Entrega a mesma mensagem mais de uma vez, e cada item tinha de poder correr
duas vezes. E era mais uma peça para configurar e testar no dev e na
produção. Quem serializa mesmo por imóvel no Cloudflare são os Durable
Objects, um por casa: pesado demais para três escritas.

O que se fez foi gravar só se ninguém tiver gravado entretanto. Os dados da
casa são um JSON que se lê, se muda e se grava inteiro, e havia três sítios
onde duas leituras ao mesmo tempo davam uma escrita perdida: a saída de um
comproprietário, a aprovação de uma proposta, e a gravação da ficha pelo
cliente, que a meio de uma saída repunha a quota de quem tinha saído.
Medido: sem a verificação, os testes de cruzamento acabam com as quotas
50/30/20 de volta (testes/revisao-da-casa.test.js). Cada escrita leva uma
revisão nova e diz sobre que revisão escreveu, e um trigger da base recusa-a
quando a casa já mudou (worker/src/lib/acesso.js:gravarCasa, migração 0020).
Um trigger, e não uma condição em cada instrução: a recusa desfaz o lote
inteiro, e as saídas, as partilhas e os avisos que iam com a casa também não
ficam. A revisão é um id ao acaso e não um número que sobe, porque duas
escritas sobre a mesma revisão escreviam o mesmo número seguinte e o trigger
deixava passar as duas.

Aceitar o mesmo convite duas vezes já estava resolvido: o convite gasta-se
numa só instrução (`UPDATE … WHERE used_at IS NULL`), e só um dos dois
pedidos o consegue gastar.

## 2026-10-23 · A montra diz o valor nos primeiros segundos

O Martinho quis que quem abre o rendorium.com perceba logo o que a app faz,
que vantagem tem e como se aplica aos seus imóveis. A montra abria com «O teu
portefólio de arrendamento, arrumado» e uma grelha de seis cartões, «O que
faz»: dizia que arruma, não porque é que isso importa. A vantagem que o
Martinho apontou é a dos planeados: nenhum pagamento, nem a falta dele, passa
despercebido. Passou a ser o título («Nenhuma renda te passa despercebida»),
com o chapéu a dizer o que é e o subtítulo a dizer como. «O que faz» deu lugar
a «Do imóvel à renda, tudo ligado»: o Martinho propôs «Gere o teu portfólio
de forma integrada», e a frase escolhida mostra o que «integrada» quer dizer
(o contrato cria a renda, o imóvel cria o IMI). A seguir, cada ecrã que
entrega a vantagem (Imóveis, Contratos, Planeados) tem a sua secção, com
um telemóvel a imitar a app (landing.js:ECRAS). Dos seis cartões ficam três,
os que não têm ecrã. O Anexo F saiu, e com ele o IRS dos metadados: a
Declaração só existe em dev, e a montra de produção não pode prometer o que a
produção não tem (testes/landing.test.js guarda-o). O título e a descrição
levam os termos que um senhorio escreve no Google («gestão de arrendamento»,
«rendas em atraso», «controlo de rendas»), dentro do que os motores mostram
sem cortar.

## 2026-10-25 · A casa partilhada funde em vez de gravar por cima, e as tarefas guardam-se de uma vez

O Martinho adicionou tarefas e 16 fotos a uma casa partilhada com outra
conta; vista da outra conta, não tinha nada, e quando voltou à dele tinha
perdido tudo. A produção mostrou a casa gravada inteira, sem elas, num envio
que gravou as duas casas partilhadas no mesmo lote: o aparelho da outra conta
tinha cópias das duas de antes das fotos, e as duas diferiam do retrato
porque a v40 passou a acrescentar as tarefas a cada casa ao carregar. Diferir
do retrato era «mudei aqui», e a casa subia inteira por cima. As fotos
ficaram no armazenamento e na tabela files, presas à casa; as tarefas não
ficaram em lado nenhum.

A resposta do Martinho foi «fundir sem perder»: cada envio só muda o que essa
pessoa mudou, campo a campo, tarefa a tarefa, foto a foto; se as duas mudaram
a mesma coisa, fica a última; nunca se apaga o que a outra conta adicionou.
Cada envio da casa passou a dizer que versão leu (a base, guardada no
aparelho), e o servidor funde a três. A base vai só com os campos que
mudaram: com a casa inteira duas vezes, o pedido dobrava. A fusão é o mesmo
código nos dois lados (o cliente funde ao ler), comparado por um teste, em
vez de duas versões que divergiam com o tempo. Um envio sem base (as versões
de antes) só junta, e por isso a versão mínima subiu para a 41: essas versões
continuavam a pôr os campos simples de uma cópia velha por cima. O rev da casa
(2026-10-22) continua: protege as escritas do worker umas das outras; a base
protege o que outra conta gravou antes de este cliente ler. Os registos
(contratos, movimentos) ainda gravam por cima e são o passo seguinte.

As tarefas eram a outra metade. Cada toque na janela gravava, e cada gravação
era um envio ao servidor: a adicionar tarefas uma a uma, o Martinho bateu no
limite de 60 envios em 15 minutos (worker/src/rotas/sync.js), e o que não
subiu ficou só no telemóvel. Havia duas saídas: juntar os envios em toda a app
(um a cada 20 segundos, sem mudar nada no ecrã), ou a janela das tarefas
passar a rascunho com um «Guardar». O Martinho escolheu o Guardar: quem
escreve quinze tarefas seguidas pensa nelas como uma lista, e grava-as de uma
vez. Por isso a regra «cada toque grava logo» saiu da janela das tarefas, e o
Cancelar dela pergunta antes de deitar fora, ao contrário do dos outros
formulários.

As fotos eram lentas a renomear e reordenar no telemóvel. Medido, a
miniatura de cada foto acabada de adicionar era o original da câmara até
recarregar (dez fotos, uns 480 MB de imagem para caixas de 64×52), o campo do
nome andava 27px debaixo do dedo aos 260ms, e o arrasto corria duas vezes por
movimento e saltava ao largar. Nenhuma destas coisas era a gravação: era o
trabalho de ecrã.

## 2026-10-25 · Os registos fundem como a casa

A casa partilhada passou a fundir de manhã; os contratos, as fichas e os
movimentos continuavam a gravar-se inteiros, e corriam o mesmo risco: um
aparelho com a cópia de antes (ou com uma versão nova que normaliza o
registo de outra maneira) apagava as tarefas, os documentos e as chaves que
outra conta tinha juntado a um contrato, e desfazia a nota que ela tinha
mudado num movimento. O Martinho disse «faz isso tudo».

Cada registo passou a ter a sua base, como a casa, e o servidor funde com o
mesmo código. A fusão aprendeu a tirar um campo que se removeu: um
movimento que deixa de ser prestação perde o juro e o capital, e sem isto
esses campos ficavam no servidor. As bases de todos os registos ficam em
memória, mas no aparelho só as dos que estão por enviar: as outras são o
próprio registo, e guardá-las todas era voltar a ter a base duas vezes no
localStorage, o que já tinha rebentado a quota (foi por isso que o retrato
passou a resumos). O custo: uma edição de um campo simples que nunca chegou
a tentar subir (a app morta à força no segundo a seguir) perde-se ao ler; o
que se adicionou a uma lista nunca. Os registos não têm revisão: a escrita
só pega se o registo ainda for o texto que se leu, e senão repete a fusão —
sem migração.

## 2026-10-25 · As miniaturas sobem com as fotos

Noutro telemóvel, as miniaturas obrigavam a descarregar as fotos originais: o thumbSrc só
tinha o original para as fazer. Medido no 8788: 5 fotos de 2000×1500 eram 6,9 MB a descer
para pintar cinco caixas de 64×52; agora são 53 KB. A lista de imóveis pinta as fotos de todos
os imóveis (lista-imoveis.js:propsDepois), por isso num aparelho novo era a conta inteira de
fotos a descer no primeiro ecrã. A miniatura ficou no R2 sem linha própria para não ser um
anexo em lado nenhum (teto, linkFiles, regras dos cargos, varredura) e sem migração.

Dois defeitos achados pelo caminho e corrigidos nos meus ficheiros:
- O `cleanFiles` do arranque deitava fora todos os `tn_` (só guardava os ids dos anexos): cada
  sessão refazia as miniaturas a partir dos originais (descodificar fotos de 12 MP de cada vez
  que a app abria).
- O upload de uma foto começa no takeFiles, sem casa; com a gravação do imóvel a chegar antes
  (o envio sai 1,2 s depois do Guardar), a foto ficava solta — só quem a carregou a via, o
  comproprietário recebia 404 — até o imóvel voltar a ser gravado. A prova apanhou-o em 4 e 5
  das 5 fotos. Agora o fim do upload prende-a (prenderAnexo/handlePrender). E o
  `subirPendentes` subia os primeiros vinte anexos da conta inteiros a cada envio aceite (dados
  móveis gastos sempre nos mesmos, e o vigésimo primeiro nunca revisto): agora só o que a
  sessão ainda não tratou.

## 2026-10-25 · Transferir a propriedade é um pedido que o outro aceita

O Martinho pediu para transferir a propriedade de uma ou várias casas a outra pessoa, e respondeu: em cada transferência escolhe se sai ou continua como comproprietário (e então as quotas vão no pedido); quem recebe tem de aceitar; só para quem já está ligado; os colaboradores do dono antigo saem dessa casa.

A transferência é um pedido e não uma ação: muda o dono, as quotas, quem tem
acesso e para onde contam os anexos de outra pessoa, e por isso precisa do
sim dela, e até lá não muda nada (o Martinho: «quem recebe tem de aceitar»).
O Aceitar vive na folha do «Ver», e não na linha do sino como o dos pedidos
de partilha, porque aceitar um imóvel é ficar responsável por ele — lê-se
antes. Só aparecem as ligações aceites porque o servidor só aceita essas (um
comproprietário só por um grupo não tem ligação). Cancelar não pergunta:
não destrói nada e pode-se pedir outra vez.

- O acesso de um comproprietário por ligação é uma partilha do criador
  nessa ligação (`shares.owner_id` = o criador, a outra ponta vê). Uma
  partilha numa ligação A–C não pode dizer «o B partilha com o C»: com o B
  como criador, o C só continua pela ligação B–C. Sem ela, o C perde o acesso
  e é avisado — deixar a partilha velha com `owner_id` = A dava ao A, que já
  não é o dono, uma partilha que o PUT das partilhas dele recusa com 403.
- Os grupos: num grupo partilhado cada membro só põe casas suas; uma casa de
  quem não é membro não fica lá.
- A decisão faz parte do lote do aceitar, e o trigger recusa uma linha já
  decidida: um cancelar que chegue entre a leitura e a escrita desfaz o
  aceitar dessa casa, e vice-versa.

## 2026-10-25 · As fotos a descer mostram que estão a chegar

O pedido do Martinho (2026-10-25): «Quando adiciono fotos, a outra pessoa vê que
há x fotos, mas não vê nenhuma até terminar de descarregar. Quero que haja um
feedback. Tipo um donut que roda ou assim.» As caixas vazias com o fundo --chip
pareciam fotos que não existiam; e no carrossel o toque numa foto não fazia nada
até a foto inteira descer.

## 2026-10-25 · Passar o controlo, não a propriedade

O Martinho corrigiu a transferência (2026-10-25): «A casa continua a ser de
todos, só o controlo na aplicação passa para outra pessoa». Por isso a ação
chama-se «Passar o controlo» e não «Transferir propriedade»: a propriedade
(as quotas) não muda, e o nome antigo dizia o contrário. Só se passa a um
comproprietário (é a correção dele), e com vários imóveis a quem o é de
todos — o servidor recusa os outros, e oferecê-los era levar a um erro. A
frase diz o que fica igual (a minha quota, as quotas, os grupos, os outros
comproprietários, o cargo dos colaboradores) porque é isso que a pessoa
precisa de ler para não ter medo de carregar no botão. Continua a ser um
pedido que o outro aceita (resposta dele: «quem recebe continua a ter de
aceitar»), porque quem recebe passa a responder pelas partilhas e pelos
colaboradores.

- O Martinho corrigiu a transferência de e71935f: só se passa a quem já é
  comproprietário, e só muda quem controla a casa na app; grupos, outros
  proprietários e quotas ficam. Os colaboradores do criador ficam com o mesmo
  cargo e passam a ser geridos pelo novo; quem recebe continua a aceitar.
- Mudar o `owner_id` das partilhas existentes para o novo criador partia o
  acesso: numa ligação A–C, uma partilha de B daria a casa às duas pontas
  (B não é nenhuma). Por isso as partilhas ficam com quem as deu, e só se
  mudam as que se podem mudar sem perder ninguém (a da ligação entre os dois,
  e as de terceiros também ligados a quem recebe).
- Mudar as partilhas de terceiros para as ligações de quem recebe, quando as
  há, é o que deixa o novo criador gerir com quem a casa está partilhada.
- O `added_by` passa ao novo criador mesmo que não seja membro do grupo:
  com o de quem pediu, o cliente dele (que só manda as casas dele no
  conjunto) tirava a casa do grupo ao regravar.

## 2026-10-26 · Passar o controlo pede a ligação a todos os comproprietários

Uma partilha pertence à ligação onde está. Quando a Alice passava o controlo de uma casa ao Bruno, o Carlos — comproprietário pela ligação Alice–Carlos, sem ligação ao Bruno — continuava a ver a casa por uma partilha que já não era de quem a geria: o Bruno não a podia gerir nem remover, a Alice também não, e se a Alice cortasse a ligação ao Carlos ele perdia a casa sem ninguém dar por isso, com a quota a ficar nas contas. Havia três saídas: pedir as ligações primeiro, criá-las sozinho ao aceitar (uma ligação que ninguém pediu), ou desligar a compropriedade das ligações (a mais limpa e a maior: muda a partilha em toda a app). O Martinho escolheu pedir as ligações primeiro: só se passa o controlo se todos os comproprietários que chegam por uma partilha estiverem ligados a quem recebe, e a folha diz quem falta antes de se enviar. Assim as partilhas mudam-se todas para as ligações de quem recebe, e ele gere-as como as outras.

## 2026-10-26 · Passar o controlo precisa do sim de todos os comproprietários

A casa é de todos: mudar quem a gere na app mexe com todos os que a têm (quem
lhes gere a partilha, os colaboradores). O Martinho quis que todos os
comproprietários aceitem, e não só quem recebe, e trocou a regra da ligação
pedida antes: aceitar liga a quem recebe quem lhe chegava por uma partilha
sem estar ligado, e a partilha dessa pessoa muda-se para essa ligação ao
passar. Uma recusa faz cair a casa (e avisa quem pediu e os outros); num lote
com várias casas, cada casa passa quando os DELA aceitarem. Os sins guardam-se
por cima do que se leu, como os das propostas de quotas, para dois
comproprietários a aceitar ao mesmo tempo não perderem um sim nem passarem a
casa duas vezes (a passagem continua presa à revisão da casa e ao trigger da
0021). Quem chega só por um grupo não ganha ligação: o grupo não muda ao
passar, e uma ligação que ninguém pediu só se cria onde é precisa para gerir
a partilha.

O Martinho (2026-10-26): «Melhor, quero que todos os comproprietarios
aceitem a transferência». Passar o controlo muda quem gere as partilhas, os
colaboradores e o apagar de uma casa que é de todos, por isso todos dizem
sim — e uma recusa faz cair o pedido nessa casa. A folha diz os nomes de
quem tem de aceitar porque é o que a pessoa precisa de saber antes de
enviar (quem vai receber o pedido no sino). A falta de ligações deixou de
travar o pedido (resposta dele: «Aceitar liga-os»): quem não está ligado a
quem recebe fica ligado ao aceitar; por isso a linha que o diz é
informativa, não um erro — não há nada a corrigir antes de enviar. O pedido
diz a quem vai («… a Bruno» / «… a ti») porque agora chega a quem não
recebe. Depois de aceitar o pedido sai dos pedidos por responder (já não
pede nada) e fica à espera dos outros, com quem falta, para quem aceitou
saber porque ainda não passou.

## 2026-10-27 · A app apresenta-se, e o ícone passa a cobalto
O pedido: «Quero que utilizadores novos tenham um onboarding simples»: uma
janela com um ✕ e um carrossel de imagens depois de criar a conta (os
parabéns, como se cria um imóvel, um inquilino e um contrato, o que são os
movimentos recorrentes e de onde vêm, o que são os modelos, e no fim o
primeiro imóvel com um botão para os Imóveis); «por cada menu que o
utilizador vê pela primeira vez, há um ecrã destes» (os separadores); e «o
icon da aplicação» ainda verde.

O Martinho decidiu: as imagens são maquetes da app em HTML com os tokens, e
não capturas (envelhecem a cada desenho e pesam na cache) nem ilustrações
abstratas (não mostram onde se toca); a primeira frase é «Parabéns, <nome>. A
partir de hoje, nenhuma renda te passa despercebida.», a da montra; os
separadores explicam-se a todas as contas, as antigas também, e as
boas-vindas são só das novas; quem chega por convite também as vê, com o fim
adaptado — e a quem só colabora o título é «Os imóveis já estão à tua
espera», sem «teus», porque não são dele; cada separador é um carrossel curto
que acaba no «Percebi»; fechar as boas-vindas conta a Visão geral e os
Imóveis como vistos, para não abrirem duas janelas seguidas; revê-se tudo pela
Ajuda; o ícone é o cobalto liso do --marca, com a casa de sempre; e as
novidades dizem como o ver no iPhone e no Android, que não o trocam sozinhos.

O que se decidiu a fazer: a janela é um openModal e o carrossel copia o gesto
das fotos (o padrão; o código das fotos está preso a elas). O «visto» vive nas
definições, num objeto {id: 1}, porque a fusão a três o junta chave a chave e
dois aparelhos não se esmagam; o sinal de conta nova nasce no aparelho, porque
chega antes do servidor, e só depois de o servidor responder passa para as
definições como «por ver» — escrito antes, num aparelho sem base, a fusão
desfazia-o. A janela só decide com o estado do servidor na mão (a regra «A app
não afirma nem decide antes de saber»). Quem chega por convite vê primeiro o
convite e a confirmação, e só depois as boas-vindas, já com o cargo. Fechar as
boas-vindas fora da Visão geral, ou as novidades, deixa a apresentação desse
ecrã para a chegada seguinte. As apresentações dos separadores são verdade para
o código de hoje e para a conta: os textos de criar mudam com o ecrã (no
computador não há barra de baixo), quem só vê não lê como se cria, um serviço
desligado leva as imagens dele, e a da Visão geral mostra a cara que a conta
tem — eram duas no pedido, são cinco no código (a jornada, o vazio sem imóveis,
o vazio com eles, os números, e quem só colabora sem finanças). Os números das
maquetes fecham entre si e saem das contas da app (a amortização, a taxa do
IRS de cada ano); na projeção, os contratos do exemplo contam-se renovados,
porque as datas de fim do exemplo são fixas e a imagem envelhecia a mostrar um
portefólio sem rendas. O percurso do CI fecha as boas-vindas pelo ✕, marca os
separadores como vistos e prova uma apresentação por ecrã.

O ícone: o degradê verde na diagonal da PWA (make-icons.js:corDoFundo) e o
verde liso do APK (o ic_launcher_background do
android/app/src/main/res/values/colors.xml) passam ao cobalto liso; a casa é a
mesma, píxel a píxel. As cores da janela do Android, que ainda eram as
esverdeadas da paleta antiga, passam ao --bg e ao --card. O drawable
ic_launcher_background.xml, um degradê verde que nenhum recurso citava, saiu:
os mipmaps citam a cor pelo nome, é por esse nome que o flavor dev a troca
pelo âmbar, e uma segunda cópia da cor era o que deixava a PWA e o APK com
verdes diferentes. O dev continua âmbar. O versionCode não sobe: o Android
instala por cima com o mesmo número, como quando o nome passou a Rendorium.

## 2026-10-28 · «Transferir o controlo», «Descarregar» e as frases sem género

O Martinho pediu (2026-10-28) que o botão de passar o controlo dissesse
«Transferir controlo». Ficou «Transferir o controlo», com o artigo, como as
outras ações da app, e o verbo mudou em todo o lado onde a app o diz: o ⋯ da
ficha, a barra da seleção, a folha, o sino, a ficha com o pedido pendente e as
novidades da v42 (ainda não publicadas). O porquê de 2026-10-25 continua: o
que se transfere é o controlo na app, não a propriedade, e por isso não é
«Transferir propriedade». As rotas, as tabelas e os nomes no código já eram
transfer/transferir e não mudaram.

Na janela de uma foto, o «Guardar» passou a «Descarregar»
(web/app/anexos.js:fotoDescarregar), também pedido dele: na app, «Guardar» é
gravar um formulário, e ali o botão leva a foto para o aparelho.

As frases que falavam com quem lê no masculino passaram a neutras, pela regra
de não presumir o género: «És colaborador de Rui…» → «Colaboras com Rui…»
(web/app/acessos.js:fraseColaborador, web/app/imovel.js:imvNotaDeColaborador),
«Agora és colaborador de…» → «Agora colaboras com…», «Deixas de ser
comproprietário de…» → «Sais da compropriedade de…», «És comproprietário
de…» → «Tens … em compropriedade», «Já não és comproprietário deste imóvel»
→ «Já não és parte da compropriedade deste imóvel», «Ainda não estás ligado
a ninguém» → «Ainda não tens ligações», e «Estou dispensado dos recibos…» →
«Tenho dispensa dos recibos…». Falar de terceiros («um comproprietário»)
fica como estava.

A taxa de uma hipoteca variável ou mista escrevia a soma crua
(«3,0999999999999996%»); agora arredonda às milésimas
(web/app/credito.js:taxa3), como a ficha da hipoteca já fazia. As datas dos
contratos das maquetes das apresentações contam-se a partir deste mês
(web/cloud/apresentacao.js:aprMes), para não ficarem no passado.

## 2026-10-28 · Os tickets de QA

O Martinho pediu um botão no dev para escrever tickets de QA no momento em que
vê o problema, e que o Claude os fosse buscar quando lhe pedisse para os
resolver. As escolhas dele: guardar na D1 do dev, numa tabela nova; o ticket
leva o texto, a gravidade, o contexto automático e uma captura de ecrã; todas
as contas do dev veem a lista inteira; um resolvido fica numa secção
«Resolvidos» e pode reabrir-se; a pílula com a pega, «QA» e o número de
abertos, com a etiqueta na primeira vez; ao largar, cola à borda mais perto e
lembra-se do sítio. Depois de ver a primeira versão: a pílula sobe acima das
janelas abertas, o ícone é um inseto, e os tickets sobrevivem à limpeza do dev
e à conta de quem os escreveu.

Uma tabela própria, e não a dos pedidos de ajuda: um ticket de QA é trabalho
de quem programa, escrito por quem testa; um pedido de ajuda é suporte, vai ao
Discord, manda email e aparece no back office. Misturá-los enchia a fila do
suporte de notas de teste.

As rotas dão 404 em produção antes de lerem o corpo: não dizem que a
funcionalidade existe e nada de um pedido de produção chega à base. Remover é
brando por 24 h para o Anular da app poder desfazer sem a app guardar o
ticket; a limpeza corre de passagem nas rotas e apaga primeiro a captura,
para nunca ficar um objeto órfão no R2. Reabrir guarda a resolução, para quem
pega outra vez no ticket ver o que já se tentou. O tipo da captura lê-se dos
bytes, e não só do Content-Type, porque a imagem é escrita por uma conta e
aberta por todas na mesma origem (worker/src/lib/imagens.js:tipoDaImagem).

O user_id não tem chave estrangeira para users. Com ela, o DELETE FROM users da
limpeza do dev falhava, ou os tickets tinham de sair primeiro, e o Martinho
quer que fiquem. A app mostra «Conta apagada» quando o autor já não existe ou
foi anonimizado (web/cloud/qa.js:qaAutor).

A pílula sobe acima das janelas para se poder reportar a janela que está
aberta, que é muitas vezes onde está o problema, e o contexto passa a trazer o
título dela. Enquanto uma janela do próprio QA está aberta, a pílula volta para
baixo, para não tapar o formulário (web/cloud/qa.js:qaMarcarJanela).

O Claude lê os tickets com um script direto na D1 e no R2 do dev, e não pelas
rotas: as rotas pedem a sessão de uma conta da app, e o Claude não tem conta
nem deve guardar um token. O script só escreve com resolver e reabrir; remover
é do Martinho, na app.

Depois, no mesmo dia, o Martinho pediu que o autor de um ticket escrito numa
conta de teste fosse a conta do Discord que criou a ligação do /test, e não a
conta de teste (que se chama sempre «Conta de teste» e que o /test limpar
apaga). O id do Discord já estava em users.test_owner; o nome não chegava ao
dev, por isso passou a viajar assinado na ligação (worker/src/teste.js:ligacaoTeste).
A assinatura só conta o nome quando ele vem, para as ligações emitidas por um
worker ainda sem esta versão (o bot de produção, até à promoção) continuarem a
valer; essas aparecem como «Discord <id>». O ticket copia o id e o nome ao
ser criado (worker/src/teste.js:discordDoAutor), para o autor sobreviver à
conta de teste.

A seguir, o Martinho quis ver o nome logo, e não «Discord <id>» até à
promoção. O dev já tem o token do bot, por isso o nome que falta pergunta-se
ao Discord (GET /users/{id}: o nome de exibição, ou o de utilizador) e
guarda-se por 30 dias na mesma chave do KV (worker/src/teste.js:nomeDoDevNoDiscord).
O nome da ligação continua a ganhar, porque escreve por cima e sem prazo. O
GET /api/qa põe o nome nos tickets que ficaram só com o id, até cinco devs
por pedido, para o scripts/qa.mjs, que lê a base, também o ver. Pediu também
os abertos agrupados por gravidade e, em cada grupo, por data, do mais recente
para o mais antigo. É assim na API, na app e no listar.

## 2026-10-28 · As sessões de teste no back office

O Martinho pediu para ver no back office quantas sessões de teste existem, quem
as tem, e poder revogá-las. Escolheu: uma linha por sessão aberta (cada browser
onde uma ligação do /test foi aberta), agrupadas por quem as pediu no Discord;
revogar com as duas saídas, terminar a sessão ou apagar a conta; as duas também
para todas as de uma pessoa e para todas; e na Operação, para o master e o
admin, que já a veem (o dev não vê a Operação).

As sessões vivem no KV sem índice por conta, e não se criou um: lê-se a lista
das chaves sess: e fica-se com as das contas de teste. No dev há poucas, e um
índice à parte ficava desencontrado do KV a cada saída ou expiração. Para não
ter de abrir cada valor, as sessões novas guardam a conta, a época, a hora e o
browser nos metadados da chave (worker/src/auth.js:createSession); as de antes
leem-se pelo valor, e a hora de abertura tira-se da validade.

Terminar as de uma pessoa ou todas sobe o sess_epoch, o que a suspensão já
fazia: mata as sessões todas de uma vez, incluindo as de antes dos metadados, e
deixa as contas e os dados para o próximo /test. Terminar uma sessão só apaga
essa chave e não pergunta, porque basta abrir outra ligação; o resto pergunta.
O token nunca chega ao back office: cada sessão vai com os primeiros 16
caracteres do sha-256 dele (worker/src/sessoes-teste.js:idDaSessao).

## 2026-10-28 · Quem fecha uma apresentação a meio é perguntado, uma vez

Um ticket de QA do Martinho (61dee982): fechar as apresentações no ✕ ou fora
da janela pode querer dizer que a pessoa não quer ver nenhuma, e a app seguia
a abrir uma por separador. Agora, quem fecha uma por um caminho de abandono
antes da última imagem ouve «Não queres ver as apresentações?»
(cloud/apresentacao.js:aprPerguntar). As decisões foram dele: só antes do fim
(quem chegou ao «Percebi» viu tudo, e não está a recusar nada), só uma vez por
conta (perguntar a cada separador seria a mesma insistência de que o ticket se
queixa), também nas boas-vindas, e sem interruptor novo para as religar, porque
a Ajuda já reabre cada uma. A terceira resposta, «Voltar à apresentação», é
para o ✕ tocado por engano: reabre na mesma imagem e não gasta a pergunta.

A origem do fecho já existia (componentes.js:closeModal, para o «Sair sem
guardar?») e só não chegava ao aoFechar; passa a chegar. A resposta vai na
mesma chave das vistas, db.settings.apresentacoes, como mais duas marcas
(perguntou e nenhuma), para viajar entre aparelhos e passar pela fusão a três
como as outras. «Continuar a mostrar» é o primário: é o caminho que não muda
nada do que a app faz.

## 2026-10-28 · Trinta sessões numa conta de teste

O Martinho via no back office perto de trinta sessões abertas numa só conta de
teste, sem saber de onde vinham. O KV do dev tinha 62 sessões das contas de
teste e de outras: 19 na A972W2R4, 18 na FJXT22R3, todas abertas entre 28/09 e
hoje. Cada entrada criava uma sessão nova de 30 dias e deixava a anterior viva:
a ligação do /test (mesmo a retomar a mesma conta), cada troca no seletor das
contas, cada conta extra e o apagar com passagem à seguinte. Os grupos de três
e quatro no mesmo minuto em duas contas (26/10, 07:55) são trocas seguidas no
seletor. As de antes de hoje não têm o browser nos metadados, por isso não se
sabe de que aparelhos foram.

A app guarda uma sessão só por browser, por isso a que a nova substitui já não
servia a ninguém: passa a terminar no servidor
(worker/src/teste.js:largarSessoesDoBrowser, com os tokens do Bearer e do cookie),
e as dos outros aparelhos ficam. Pelo caminho, as pré-visualizações de ligações
deixam de entrar (worker/src/teste.js:eRoboDeLigacoes): um robô que abrisse a ligação
criava uma sessão que nenhum browser guardava, e numa ligação de limpar apagava
as contas. As 62 que já existem não se tocam: terminam-se no back office ou
expiram. A lista passou a ter uma secção que abre e fecha por conta, dentro do
bloco de quem as pediu no Discord, escolha do Martinho.

## 2026-10-28 · A segunda ronda de tickets de QA: o ano inteiro, os donos no seletor, os grupos nos filtros

Nove tickets do Martinho, todos de hoje, com decisões dele onde mudavam o que
estava decidido.

O gráfico «Entradas e saídas» da Visão geral acabava no mês corrente de
propósito (o canvas, e uma linha a seguir por novembro ao nível de hoje lia-se
como valor registado). Ele quis o ano inteiro com o que os planeados preveem
(07d39786): os meses seguintes saem das ocorrências da Agenda
(calendario.js:calPlaneados), com o valor que a confirmação registaria, em
barras esbatidas com «previsto» na legenda e na leitura. O cashflow acumulado
e os quatro indicadores ficam sem previsões, porque são o que aconteceu. Sem o
Calendário ligado não há previsão: o idioma de guarda entre serviços é o
servicoLigado, e a função vive no Calendário.

O filtro global de proprietário saiu na v40 (13c9769), e ele pediu-o de volta,
mas só na Visão geral (a0faa42e): «Os meus» e cada proprietário com quem
partilha, no seletor do que está em foco, depois dos grupos. Um proprietário
em foco é um 'g:o:UID' (registos.js:pidDono), um grupo que não existe na
base: todo o código que pergunta «um imóvel ou vários?» já trata o prefixo
g:, e um prefixo novo obrigava a mexer no peso dos movimentos, nas contas
entre proprietários e no «Novo movimento». Só entram proprietários com algum
imóvel no âmbito, para nenhuma opção dar uma vista vazia.

O filtro «Imóvel» dos Contratos, dos Planeados e dos Créditos passou a ter os
grupos depois de uma linha, como os Movimentos (b8bf3127), só os grupos com
coisas nessa lista (componentes.js:imoveisEGruposOpts); apagar o grupo
escolhido volta a todos (definicoes.js:gruposApagarLocal).

O aviso «Todos aceitaram: … passou a gerir …» abria a ficha e ficava por ler
(f48a5371), porque a leitura era só a marca temporal do «Marcar tudo como
lido». Os avisos das casas passam a ler-se um a um ao toque
(notificacoes.js:notifLerAviso), num objeto {id: 1} nas definições pela mesma
razão das apresentações: a fusão a três junta-o chave a chave.

Os outros: na Ajuda, «Marcar todas como vistas» (f6e09ead) e rever uma até à
última imagem conta como vista (ea801987); o «Fora dos totais» ligado fica
vermelho (61234ca0); na pílula QA, as secções da lista dobram, com os
resolvidos recolhidos por omissão (a2787d04), e a pega vira-se para a borda
onde a pílula encostou, só ao largar (89811267).

## 2026-10-28 · Os tickets de QA com três estados: novos, em resolução, resolvidos

Um ticket de QA do Martinho (1ca648f5): quer ver, na app, que um ticket já está
a ser tratado. As escolhas dele: três estados, Novos, Em resolução e
Resolvidos; só quem resolve (o Claude, pelo scripts/qa.mjs comecar) passa um
ticket a em resolução, logo que pega nele, e a app só mostra; reabrir devolve
aos novos; o número da pílula conta os novos e os em resolução, tudo o que
ainda não está resolvido.

Na base o novo continua a chamar-se 'aberto' e o em resolução é
'em_resolucao': o status é texto sem CHECK, por isso não houve migração, e os
tickets que já existiam ficaram novos sem se lhes mexer. A rota não ganhou
nenhum caminho para marcar em resolução: seria um botão a mais na app para uma
coisa que é de quem programa. O comecar confere todos os ids antes de mexer em
algum, e recusa um resolvido (esse reabre-se primeiro), para nunca tirar um
ticket dos resolvidos sem se ver.

## 2026-10-28 · A pílula do QA no back office, com o qa.js da app

Um ticket de QA do Martinho (fb92f4ba): o back office do dev deve ter a mesma
pílula de QA, com as mesmas funções. Perguntado entre uma versão própria do
back office e reaproveitar o qa.js da app, escolheu reaproveitar.

O back office não carrega a app, de propósito (equipa-vista.js), e o guião
dele tem um esc e um ic globais com outras assinaturas que os da app. Por isso
o qa.js não entra solto ao lado do guião: o worker embrulha-o numa função com
uma camada que faz de app (worker/src/equipa-qa.js), e os nomes não se tocam.
O qa.js, o icones.js e o formato.js vão tal e qual, lidos dos assets a cada
pedido, para a pílula do back office nunca ficar para trás da da app; o CSS
do QA corta-se do estilos.css pelos marcadores do bloco, e o teste falha se
eles mudarem. As ações data-click não correm pelo eventos.js da app (que
carregaria mais app); a camada lê a mesma gramática curta e só chama a tabela
das funções do QA.

As rotas são as mesmas, por um caminho da equipa (/api/equipa/qa), porque a
sessão é outra (o cookie da equipa) e uma sessão de equipa não deve abrir a
API de quem usa a app. O autor é a pessoa da equipa pelo Discord, nos campos
que os tickets das contas de teste já tinham. Qualquer cargo vê a pílula: o
QA é de quem testa, e não depende do que o cargo vê no back office.


## 2026-10-28 · A hipoteca que começa no futuro

Um ticket de QA (234da7c3): uma hipoteca com início a 1 de janeiro de 2027
tinha o plano de pagamento a começar hoje. O planeado da prestação nascia
sempre no mês de hoje, e o plano parte da próxima por confirmar. A primeira
prestação passou a ser a do mês do início quando o início ainda não chegou, no
mesmo dia em que a app já contava as prestações em falta desde o início (a do
próprio dia do início, preso aos 28). Um planeado que já existia e fica antes
do início novo anda para lá; as hipotecas que já começaram não mudam.

## 2026-10-28 · O dev só abre pela ligação do /test

Um ticket de QA (23899645) pedia a pílula do QA também na entrada e no criar
conta. Sem sessão, o servidor não aceita tickets, e perguntado como devia
ser, o Martinho decidiu outra coisa: «O dev.rendorium.com deixe de ser
acessível diretamente sem ser com link do discord. [...] Assim sei que só
quem está identificado tem acesso.» Nas respostas seguintes: só as sessões
das contas de teste (as que o /test cria) passam, e uma conta normal do dev
também não; a ligação continua como era (10 minutos para ser aberta); o back
office fica com a entrada dele; e o erro é um 404 seco, sem dizer que é o
ambiente de testes. A pílula na entrada deixou de fazer sentido: no dev já
não há entrada.

A porta fecha-se com duas variáveis juntas, o ENV_NAME «dev» e a PORTA_DEV
«fechada», porque o percurso corre com outro ENV_NAME e cria contas pela
entrada, e os testes da identidade de dev montam o worker com o ENV_NAME
«dev» sem a porta. Para fechar também os ficheiros da app, todos passam pelo
worker no dev: custa uma invocação por ficheiro, que no plano gratuito soma
aos pedidos da produção, e por isso a conferência da sessão fica lembrada 30
segundos por isolado. O deploy do dev confirma-se pelo /versao.json, que
passa a porta, e pelo 404 da raiz: um 200 lá quer dizer porta aberta, e o
deploy falha. A APK de dev abre o dev sem sessão e passa a ver o 404.

## 2026-10-28 · A terceira ronda de tickets de QA

Quatro tickets do Martinho (28/10, num Samsung) e um relato no chat. O aviso
de um registo adicionado leva «Ver» (cda8e547): vai ao separador e abre a
ficha, só nos novos — quem editou já estava a ver o registo —, e só quando o
que está aberto são fichas, para não navegar por baixo de um formulário ou da
pergunta das prestações em falta. Os avisos dos novos passaram a dizer
«adicionado». No telemóvel o «N alterações por enviar» ficou só o ícone
(47da849d): cada gravação passa por ele e pelo «Guardado», e a faixa fazia o
cabeçalho saltar a cada gravação; afasta-se do contrato do redesign («uma
faixa quando há algo por enviar») por pedido do ticket. Os movimentos do
mesmo dia ordenam-se pela hora a que foram adicionados (15f6d530): o
movimento novo guarda quando nasceu, e os antigos ficam sem o campo em vez de
uma data inventada, que os reenviava todos ao servidor. E um toque durante o
arranque (o relato «LFK is not defined», ao abrir a gaveta antes de o
vistas.js carregar) deixou de correr a ação com meia app: engole-se, em vez
de se guardar para depois.

## 2026-10-28 · A APK de dev abre as ligações do /test

Com o dev fechado a quem não vem do /test, a APK de dev via só o 404: o
WebView dela nunca tinha a sessão. O Martinho pediu que ela abrisse as
ligações do /test. O intent-filter vive só no flavor dev, com o caminho exato
que a MainActivity aceita, e com autoVerify: sem a verificação, o Android 12+
abre a ligação no browser, onde a sessão fica, e não na app. A verificação
pede o /.well-known/assetlinks.json com a impressão do certificado da APK de
dev, e quem a tira é o deploy, do APK que acabou de compilar — é pública, não
precisa da chave nem de segredos, e assim muda sozinha se a chave de dev
mudar. Uma falha a tirá-la não trava a publicação da app web: avisa e segue.

## 2026-10-28 · Os pedidos das pessoas decidem-se antes, e a resposta é da equipa

O Martinho pediu uma skill que resolvesse os tickets de produção e do dev (os
pedidos da Ajuda e os erros apanhados) junto com os de QA. Com ela, quatro
regras dele. Um pedido de uma pessoa só se implementa depois de alguém da
equipa o aceitar no back office; primeiro pensou-se numa caixa de visto, e
ficaram dois botões, Aceitar e Recusar, porque recusar também é uma decisão e
tem de ficar escrita: pede uma justificação, que a pessoa recebe, e fecha o
pedido. Quem aceita pode aceitar com alterações, e são elas que se
implementam. Fica sempre quem decidiu e quando (a migração 0024). O Claude
nunca responde a uma pessoa: deixa a resposta proposta no pedido, e uma pessoa
da equipa lê-a e envia-a como está ou mudada; o email só sai nesse envio.
E um ticket só fecha quando a correção está publicada no ambiente dele: no
dev, com o CI verde; na produção, só depois do «promove», quando o commit já
está dentro da etiqueta publicado, que o deploy de produção só move depois de
a produção responder. Um erro fechado antes disso reabria-se sozinho na
ocorrência seguinte. Até ao «promove», os de produção ficam em resolução, com
uma nota interna e o commit. A ferramenta é o scripts/ticket.mjs, e a skill
ticket fica na pasta acima do repositório, ao lado da qa.

## 2026-10-29 · O rasto das pessoas, debaixo de um pseudónimo

O Martinho pediu para o back office ver, por pessoa real, o que ela faz na app
e na montra, com um id para a seguir mas sem o nome: nesta fase, para perceber
se as pessoas percebem a interface e os fluxos. Por isso guarda-se cada toque,
e não só os ecrãs — mas onde, nunca o quê. Ficou um pseudónimo aleatório por
pessoa, e só quem já vê as pessoas vai do pseudónimo à ficha. Os toques
sozinhos não dizem onde a interface confunde; os cinco sinais (em vão,
repetido, vai-e-volta, desistência, erro ao guardar) e o resumo por ecrã é que
o dizem.

O consentimento é um só, para a montra e para a app, porque é a mesma pessoa:
vive em cookies com o domínio raiz em produção, e fora dela só no host, para um
cookie de teste nunca chegar à produção. A pessoa pode mudar de ideias num
aparelho e noutro, por isso a escolha leva a hora e ganha a mais recente. Quem
recusa depois de aceitar não fica com nada guardado: apaga-se logo. Fechar a
pergunta da app sem escolher não é escolha, e ela volta passados 7 dias. Na
montra a faixa é HTML puro e vai no fluxo, a seguir ao hero: quem recusa não
recebe JavaScript nenhum, e a página continua a não tapar nada. O visitante da
montra liga-se à conta quando entra, para o rasto de antes da conta não se
perder; um computador partilhado não junta duas pessoas, os eventos ficam com
quem os fez.

Os eventos vivem 90 dias e saem com a conta; não vão para a cópia de
segurança, que se guarda muito mais tempo. Uma ligação guarda as chaves da
query mas não os valores, que podem ser um token. Quem vê ficou numa função
só, por emenda dele: o admin vê todas as pessoas, o suporte só quem lhe
escreveu um pedido (enquanto o pedido existir), e a auditoria da equipa
continua só do master. Mudar a Privacidade subiu a versão dos termos, e toda a
gente os volta a aceitar uma vez.

## 2026-10-29 · A quarta ronda de QA e o email dos planeados em atraso

Três tickets do Martinho, do telemóvel. A Ajuda no fundo da gaveta, tocada já
dentro das Definições, abria a página por baixo da gaveta aberta: o caminho
de lá só fechava a gaveta quando mudava de separador. Fecha-a sempre. O botão
de filtros da Visão geral sem movimentos acendia-se e não abria nada, porque
a vista vazia não desenha o seletor; um botão que se acende tem de abrir
alguma coisa, e o painel passou a dizer porque está vazio e a levar ao
primeiro movimento.

O terceiro pediu um email aos proprietários quando um movimento recorrente
fica em atraso. As decisões foram dele: um resumo por dia e só nos dias em que
há atrasos novos, para o email não virar ruído diário enquanto um atraso velho
continua por confirmar (os velhos vêm lembrados no mesmo email); os
proprietários e também os colaboradores que veem os contratos, mas cada um só
com o que o cargo lhe deixa ver na app, porque um email não pode mostrar um
valor que a app esconde; ligado por omissão, com a linha nas Definições e a
ligação no próprio email para desligar; e com o montante, porque é o que se
precisa para decidir sem abrir a app. Um atraso só conta como avisado quando
o Resend aceitou o email: sem chave ou com erro, tenta-se no dia seguinte. A
Privacidade passou a nomear estes avisos nas comunicações do serviço, dentro
da versão dos termos de 2026-10-29, que ainda não tinha chegado à produção:
ninguém aceita os termos duas vezes.

A primeira versão do passo corria no cron diário e perguntava os
participantes casa a casa. Passou nos testes e rebentou na prova no 8788, onde
a base isolada tem 1576 casas com planeados vencidos: cerca de 4700 consultas
numa invocação. Ficou no cron de hora a hora, a partir das 9h de Lisboa, com 9
consultas fixas mais uma por email e no máximo 20 emails por execução; o «um
por dia» guarda-se na mesma tabela. Cada execução lê a tabela dos registos
inteira (não há índice no kind): enquanto ela for pequena, as 15 execuções do
dia cabem no teto de linhas lidas; quando crescer, uma marca de «dia feito»
evita reler depois de não haver nada por enviar.

## 2026-10-29 · O «?» da Ajuda no lugar da nuvem

O Martinho quis a Ajuda num «?» e, vendo as opções, foi mais longe: a nuvem da
sincronização sai do cabeçalho e o «?» fica no lugar dela. Com ligação, o que
se escreve sobe em segundos, e o «Guardado», o «A ligar» e o «N por enviar»
eram ruído a passar no canto a cada gravação; o que importa dizer é quando
não se consegue guardar, e isso passou a ser uma faixa vermelha por cima do
ecrã, com as alterações que esperam, que não empurra nada (a de antes fazia
o cabeçalho crescer). Igual no telemóvel e no computador. A Ajuda tem uma
porta só, o «?»: saiu da gaveta e da barra lateral. E o «?» não aparece nas
Definições, em página nenhuma delas: é a porta dos separadores, e quem já
está nas Definições tem a Ajuda à mão. Brilha uma vez por aparelho, na
primeira abertura, quando o ecrã fica livre das boas-vindas e da apresentação
— não na primeira abertura da gaveta, como ele pensou primeiro, porque o «?»
deixou de estar dentro dela.

Nota do mesmo dia: o Martinho viu o «?» a levar à Ajuda e pediu outra coisa:
«Quero que o ? abra o tutorial da página, não que leve à ajuda nas
definições». O «?» abre agora a apresentação do separador onde se está, a
mesma que a Ajuda revê, sem mudar de ecrã; num separador sem apresentação
para esta conta não aparece. A Ajuda continua fora da gaveta, nas Definições
(«Ajuda e sugestões»).

## 2026-10-29 · A quinta ronda de QA: nada antes da compra, o sync em lote e o rasto em palavras

**Um contrato desde 1870.** O Martinho criou, numa conta de teste, um contrato
com início em 1870 numa casa comprada em 2020. A app propôs «Preencher 600
períodos» — as rendas de 1870 a 1919, porque o teto do
planeados.js:datasEmFalta guardava as 600 mais antigas —, e as 600 entraram «1
a 1»: o servidor gastava três consultas sequenciais por operação, e um pedido
de 200 batia no teto de 50 consultas por invocação do plano gratuito da D1
perto da 15.ª; o resto era 500, o cliente reenviava de 30 em 30 segundos, e
cada volta gastava o travão de ritmo e o plafond diário. Decisões dele: o chão
é só a data de compra (sem ela não há limite); vale para o início de um
contrato, de um crédito e para a data de um movimento, e o servidor também
recusa; nos movimentos só as receitas («Despesas podem»: o sinal do
contrato-promessa, a avaliação do banco e o IMT pagam-se antes da escritura).
Só se confere o que é novo ou cuja data mudou, para os dados que já estão
assim continuarem a sincronizar. O sync passou a ler tudo de uma vez e a
gravar em db.batch, que a D1 conta como uma consulta: 7 consultas com 1
operação e com 200, onde eram 8 e 605 (testes/sync-lote.test.js).

**Os registos da Cloudflare.** Os Workers Logs passam a ser pagos, e o
Martinho não os quer. Saíram os blocos dos dois ambientes do wrangler.toml; o
wrangler deploy manda enabled:false quando a configuração não diz nada (lido
no código do wrangler 4.148), e o testes/ferramentas.test.js garante que o
bloco não volta. O relato estruturado de cada erro fica para o wrangler tail;
o que conta continua na D1 e no Discord. A nota de 2026-09 sobre a linha de
invocação dos logs deixa de valer.

**A pergunta da apresentação.** Tinha três respostas, e «Continuar a mostrar»
fazia o mesmo que fechar e seguir. Ficam duas, «Voltar à apresentação» (o
primário) e «Não mostrar mais», e escolher a segunda diz que a de cada ecrã
continua no «?». Quem já tinha respondido «Continuar a mostrar» não volta a
ouvir a pergunta.

**Sem sugestões nos números.** O Samsung Internet mostrava, ao lado do
montante de uma despesa, os valores escritos antes. Os 38 campos de números
levam autocomplete="off", como os de texto já levavam, e o
testes/campos-numericos.test.js apanha um campo novo que o esqueça.

**O rasto em palavras.** Dois tickets dele, a ler o rasto no telemóvel: a
posição de cada toque não dizia nada quando o toque era num botão, e o rasto
não dizia que páginas a pessoa visitou nem o que fez com os dados. Decidiu:
só textos da app — num botão, o nome dele e sem posição; fora de botões, a
posição e o nome do sítio. Nunca nomes, moradas, valores nem texto da página:
o «nunca o quê» fica. O cliente continua a mandar só descritores e é o back
office que os traduz com um dicionário, para nada mudar no que sai do
aparelho e uma tradução melhor valer também para o rasto já guardado. O
dicionário cobre todas as ações dos data-click (uma regra de reserva dava
frases em meio inglês), e um teste falha quando aparece uma ação sem rótulo.
Os dados contam-se no servidor, por tipo e por operação, só com o sim e nunca
o conteúdo — contar por categoria («rendas em atraso») era ler um campo dos
dados, e ele escolheu não ir aí. A Privacidade passou a dizê-lo e a versão
dos termos subiu para 2026-10-30, como ele escolheu: quem tem conta volta a
aceitar uma vez.

## 2026-10-29 · A sexta ronda de QA: o email confirma-se, os limites contam, e os planeados começam hoje

**O email por confirmar.** Ticket do Martinho: nenhum email de verificação saía
no registo — qualquer endereço, de outra pessoa ou inexistente, ficava dono de
uma conta e destino dos avisos. Decidiu: a conta entra logo e tem 7 dias; depois
disso, só com o email confirmado. As contas que já existiam e as da Google
contam como confirmadas (a migração 0027 preenche email_verified_at com o
created_at). O portão está no servidor e não só no ecrã, senão a API ficava
aberta; ficam de fora o que deixa sair, apagar a conta, aceitar os termos e
pedir ajuda (decisão dele: quem está preso no ecrã pode falar com a equipa). A
folha encontrou a pré-apropriação — registar o email de outra pessoa com uma
palavra-passe, e o dono entrar mais tarde pela Google numa conta onde o estranho
ainda tem sessão —; decisão dele: a Google, ao confirmar, remove a palavra-passe
e as outras sessões.

**Os limites abrem tickets de segurança.** Um 429 não deixava rasto. Decidiu:
todos os limites, um ticket por limite e por conta ou IP, e nenhum se trata sem
uma pessoa escrever a resolução proposta (como os pedidos aceites). Para uma
força bruta não virar uma escrita na D1 por pedido, só a primeira recusa de cada
janela escreve (o contador passa de limit a limit + 1 num UPDATE condicional).
O limites.js deixou de importar o relatos.js (o ciclo relatos → notify → limites
→ relatos que o testes/quatro-olhos.test.js apanha) e escreve o ticket sozinho,
com a mesma assinatura; o notify.js deixou de usar o rateLimit na deduplicação
dos avisos, para o limites.js poder avisar o Discord. Reutilizam-se as colunas da
0024: accepted_changes guarda a resolução proposta e refused_* o arquivo.

**Começar a partir de hoje.** Um contrato com início no passado deixava a renda em
atraso para sempre: só havia silenciar, recusar uma de cada vez ou preencher
tudo. A ação nova precisava de um chão (desde) no planeado: sem ele, o arranque
seguinte (syncContractRec) puxava a renda de volta aos meses largados. O mesmo
desfazia o «Recusar desta vez» numa renda de contrato desde sempre (bug antigo,
achado pela folha); decisão dele: corrigir já, com o mesmo chão, só nas rendas
de contrato — numa hipoteca o chão esconderia ao preenchimento prestações que
ninguém recusou.

## 2026-10-31 · O rasto de uma pessoa lê-se do mais recente para o mais antigo

Ticket de QA do Martinho (89e70111, 31/10, num Samsung): na linha do tempo de
uma pessoa, as sessões vinham da mais recente para a mais antiga, mas os eventos
de cada uma do mais antigo para o mais recente — duas ordens opostas no mesmo
ecrã. Os eventos passaram a vir também do mais recente, em cima. A passagem da
montra para a app continua a dizer o sentido do tempo («da montra para a app»)
e fica entre os dois eventos onde a origem mudou. As páginas visitadas ficam
pela ordem do tempo: são um caminho com «›», e ao contrário as setas
apontariam para trás.

## 2026-11-01 · Os gráficos mês a mês mostram os últimos 12 meses

Três tickets de QA do Martinho (a814718f, 6d8d079c, 64aeede6, 01/11, no
Samsung). Os gráficos mês a mês iam de janeiro a dezembro do ano corrente:
em novembro, metade de cada gráfico era o que ainda não tinha acontecido, e
em janeiro um mês só. Ele quis os últimos 12 meses de registos, com uma
barra entre dezembro e janeiro, e, filtrado por um ano, só os meses desse
ano (no corrente, de janeiro até ao mês atual). A janela é uma só
(metricas.js:janelaMeses) e serve a Visão geral, os indicadores, a Avaliação
e os Movimentos; as Projeções são anos para a frente e ficaram como estavam,
escolha dele.

Isto desfaz a decisão de 2026-10-28, em que as entradas e saídas iam até
dezembro com o que os planeados preveem, esbatido. Com a janela a acabar no
mês corrente, os previstos já não cabiam: em janeiro dariam 23 colunas. Ele
escolheu tirá-los, e a função que os calculava saiu.

Só há filtro de ano onde já havia, o chip Período dos Movimentos. A Visão
geral e a Avaliação mostram sempre os últimos 12 meses, e os números grandes
dos indicadores continuam a ser do ano corrente: um filtro de ano novo nesses
ecrãs mudava os indicadores, a comparação com o ano anterior e a avaliação,
e não era isso que os tickets pediam. Num intervalo de datas que não é um
ano, os cartões dos Movimentos mostram os meses dele, no máximo 12, com o
título «De mar 2026 a jun 2026».

A silhueta dos indicadores desenhava os doze meses do ano, com os futuros a
zero, e a janela que abre ao tocar-lhe cortava no mês corrente: duas formas
diferentes para o mesmo número. Agora os dois saem da mesma série.

No dia 1 a faixa acendia o mês anterior, de propósito (o mês novo ainda está
vazio). Ele preferiu nenhum mês aceso: a leitura do canto fica no mês
corrente, mesmo a zero. O cashflow acumulado recomeça em janeiro, também
escolha dele: o último ponto continua a ser o Cashflow do ano, e a barra da
passagem de ano marca o recomeço. Um movimento de data futura só estende a
janela se contar nos totais: uma caução em dezembro dava meses vazios no fim.

## 2026-11-01 · A FINE preenche a hipoteca, com o Workers AI e só no dev

Pedido do Martinho (via /reprompt): escolher a FINE do banco, ou o documento
complementar do contrato, em PDF, e ter o formulário da hipoteca preenchido,
dentro da quota gratuita do Workers AI (10 000 neurons por dia para a conta
inteira), com atenção à injeção nos documentos. Aceitou as recomendações: só
PDF com texto (sem OCR, uma digitalização diz «preenche à mão»), também o
documento complementar, o PDF fica anexado à hipoteca, 5 leituras por conta e
por dia, só no dev, e o legal.js fica para a promoção (mudá-lo pede nova
aceitação dos termos a toda a gente). Pediu o botão no topo do modal, com o
preenchimento à mão por baixo.

O modelo é o @cf/ibm-granite/granite-4.0-h-micro, o mais barato do catálogo:
cerca de 3 neurons por FINE, medido pelo usage.neurons que o Workers AI
devolve. Foi o único barato que acertou as duas FINE de prova. O
llama-3.2-3b lia «3,000 %» como 3000, o llama-3.1-8b-instruct-fast errava a
TAN da mista por três vezes o preço, e o qwen3-30b pensava até acabar os
tokens. O teto global é de 500 leituras por dia (rotas/fine.js:TETO_GLOBAL):
o pior caso de uma leitura, com o texto cortado aos 20 000 caracteres, são
cerca de 14 neurons, e 500 × 14 fica abaixo dos 8 000 (80% da quota).

O granite obedece a instruções escondidas. Na FINE envenenada de prova (texto
branco a mandar devolver spread 0, um banco com HTML, um capital de milhões e
um prazo de séculos) pôs o spread e a Euribor a 0 e propôs os valores
absurdos. O esquema fechado, as gamas e a lista fechada dos bancos
(lib/fine.js:validar) seguraram o HTML e os absurdos. Mas, sem capital, a
verificação cruzada da prestação não tinha com que contar e o formulário
ficava sem aviso nenhum. Daí o segundo aviso: um valor que o servidor recusou
diz que o documento pode não ser de confiança (fine.js:fineFraseEstranhos), e
ao escrever o capital à mão o aviso da prestação aparece. Ficou o granite
porque a defesa não é o modelo: é o esquema, as gamas, as duas contas do
cliente e a revisão da pessoa antes do Guardar. Mudar de modelo é mudar o
lib/fine.js:MODELO, medir de novo e refazer a conta do teto.

O [ai] do wrangler.toml é uma ligação remota: o wrangler dev abre-a ao
arrancar e, sem sessão do wrangler (o CI), não arranca. O Interface levanta o
servidor com --local, e aí a rota dá o 503 dela.

As novidades ganharam a secção soDev (novidades.js:afetaMe): a v50 fala da
FINE no dev, e em produção o aviso some porque fica sem secções.

Nota do mesmo dia (v51): o Martinho não quer a app a falar como «eu» — saiu o
«Preenchi N campos» (a linha e o aviso flutuante) e o «Não consegui ler»
passou a «Ficou por ler». E pediu que se dissesse que os produtos facultativos
não são tidos em conta; escolheu que a leitura use as condições SEM eles (o
spread, a TAN e a prestação base), coerente com essa frase
(lib/fine.js:SISTEMA), provado com uma FINE de prova com as duas condições.
Com o prompt novo, a FINE envenenada passou a dar 503: o granite escrevia os
campos e enchia o resto da resposta de tabulações até ao teto, sem fechar o
JSON. A resposta cortada depois de um valor completo passou a ler-se
(lib/fine.js:respostaDoModelo), e a validação e o aviso do cliente fazem o
resto.

Nota do mesmo dia (v52): a pergunta dos produtos facultativos. O Martinho
perguntou se fazia sentido um botão para os produtos; a proposta aceite foi uma
pergunta, «Tens os produtos facultativos deste crédito?», só quando o
documento traz as duas condições, com o Não por omissão (a leitura continua
sem os produtos) e o Sim a trocar a TAN, o spread e a prestação da conferência
pelos bonificados (a função saiu a 2026-11-02, na nota seguinte). Não é um botão para escrever os
produtos: o custo deles (seguros, cartão) é uma despesa, não uma condição da
hipoteca, e a nota do Sim di-lo. Medido na FINE de prova com produtos: com as
três chaves bonificadas no fim do esquema, o granite não via o spread
bonificado e trocava a prestação base pela bonificada em 2 leituras de 3 — o
que dava o aviso da prestação sem razão. Com cada chave bonificada logo a
seguir à base (lib/fine.js:ESQUEMA) e a regra das duas prestações no prompt,
3 em 3 certas no spread e na prestação base; a prestação bonificada fica por
ler, e com o Sim a prestação não se confere em vez de dar um aviso falso.

Nota de 2026-11-02 (v53): os produtos facultativos, um a um, guardados na
hipoteca. A pergunta Sim/Não da v52 não apareceu ao Martinho: muitas FINE não
dão o spread bonificado somado, dão a redução de cada produto (seguro de vida
−0,10, ordenado −0,25…), e então o modelo não tinha onde pôr nada. E não
deixava ter só alguns produtos. Decisões dele: os produtos guardam-se na
hipoteca (também à mão, sem FINE), para se desligar um que se cancelou e o
spread subir sozinho; o nome é de uma lista fechada da app
(dados.js:PRODUTOS_HIPOTECA), para uma FINE envenenada não conseguir escrever
texto no ecrã; o custo dos produtos fica de fora. O spread e a TAN guardados
passam a ser a base, sem produtos, e a taxa em vigor deriva-se dos ligados
(credito.js:spreadEmVigor) — assim a base do documento nunca se perde e ligar
e desligar não acumula arredondamentos. A FINE preenche a lista desligada,
porque a app não sabe quais a pessoa tem e a leitura é sem produtos. Quando a
FINE só traz o total bonificado, entra um produto só, «Todos os produtos
facultativos», com a diferença. A prestação só se confere com nenhum ou com
todos ligados: são as duas que o documento dá. Uma app anterior à 53 calcula
com a base: ao promover, a versão mínima tem de subir.

Medido com o granite (3 leituras de cada FINE de prova, todas 3/3): a lista
de produtos vem logo a seguir ao spread bonificado e antes da prestação
(lib/fine.js:ESQUEMA). Com ela antes, o modelo voltava a trocar a prestação
base pela com produtos; com ela no fim, esquecia um produto e punha o total
num só. As reduções levam minimum 0 no esquema, porque o modelo as escrevia
negativas apesar do prompt. Quando a ficha dá a lista e também o total, a
lista só fica se somar ao total: na FINE só com o total, o modelo punha os
0,4 em cada um dos três produtos. A comissão da taxa variável passou para
antes da da fixa no esquema, porque na variável o modelo a punha no campo da
fixa. Numa mista, o modelo escreve os tipos todos da lista com as reduções a
null; o validar deita-os fora, e para a resposta caber o teto passou de 400
para 600 tokens (lib/fine.js:MAX_TOKENS_RESPOSTA). O pior caso de uma leitura
passa a ≈17,7 neurons, e por isso o teto global desce de 500 para 450
leituras por dia (rotas/fine.js:TETO_GLOBAL). Na variável, o modelo copia às
vezes a redução do spread para a da TAN; sai sem rasto, porque a variável
não tem TAN.

Nota do mesmo dia (v54): numa mista, ligar um produto não mexia na
prestação. A FINE dava só a redução do spread, que só conta depois da fase
fixa, e a prestação de agora é a da taxa fixa. O Martinho escolheu que, na
mista, um produto sem redução própria na taxa fixa a baixe tanto como o
spread (credito.js:reducaoDoProduto), em vez de só explicar que a redução
vem depois. Com uma redução própria na taxa fixa, conta essa.

## 2026-11-03 · O cashflow acumulado da Visão geral é o do ano

Ticket de QA do Martinho (87084237, 03/11, no Samsung). Desde a decisão de
2026-11-01, o acumulado seguia a janela dos últimos 12 meses e recomeçava em
janeiro, a meio do gráfico: a linha descia a pique sem nada ter acontecido.
Ele quis só desde janeiro e o ano no título («Cashflow acumulado 2026»). O
acumulado passou a usar a janela do ano (metricas.js:janelaMeses com o YEAR),
de janeiro ao mês corrente, estendida pelos movimentos de data futura como as
outras; as entradas e saídas ao lado ficam nos 12 meses, escolha dele. A
Visão geral não escolhe ano: é sempre o corrente. A nota das amortizações do
cartão passou a dizer só as do ano. Como a ordem guardada dos cartões
reconhece cada um pelo título, o cartão diz a chave de antes
(data-bloco="card:Cashflow acumulado"): com o ano no título, a chave mudava
todos os janeiros e a ordem perdia-se.
## 2026-11-03 · Abrir a app começa na visão geral; recarregar fica onde estavas

Pedido do Martinho: quando abre a app depois de a ter fechado noutro
separador, quer começar na visão geral; o refresh continua a manter a mesma
página. A página guardava-se no localStorage, que sobrevive a fechar a app,
e por isso ela reabria onde se tinha ficado. Passou para o sessionStorage
(web/cloud/nucleo.js:rememberPage), que é de cada sessão do separador ou da
app instalada: sobrevive ao recarregar (o refresh e as recargas da própria
app ao mudar de versão) e começa vazio quando se abre de novo. A página que
as versões anteriores deixaram no localStorage apaga-se no primeiro
arranque (web/cloud/nucleo.js:restorePage), e sair esquece a desta sessão.
Ir para segundo plano e voltar não é abrir de novo: a app continua onde
estava.
## 2026-11-03 · A FINE mista com «base» e «contratada», e o visto do menu de escolha

Seis tickets de QA do Martinho (4fcf78ab, 8994d49a, 38420a6f, d7da7025,
d2d149d8, fc2e9daa, 03/11, no Samsung), todos da mesma FINE mista: escreve as
condições duas vezes, a «base» (sem produtos) e a «contratada» (só com as
vendas associadas facultativas da secção 8). O granite punha a contratada no
lugar da base (taxa fixa 4,0 em vez de 4,8, spread 0,7 em vez de 1,5),
calculava o indexante (3,335 − 0,8 = 2,535) em vez de ler o 2,635, e
inventava dois produtos com a redução de 0,1 que vinha do exemplo do prompt.
O prompt passou a dizer o que são a base e a contratada e que nenhum número é
uma conta; os números de exemplo que se colavam às respostas saíram (o
granite copia também os nomes dos exemplos). A chave da taxa fixa passou de
tan a taxa_fixa (lib/fine.js:ESQUEMA): com «tan», ele punha lá a TAN base do
período variável, dissesse o prompt o que dissesse. Medido com o Workers AI
verdadeiro em 3 leituras de cada uma das 7 FINE de prova, 3/3 todas
(.unlazy/fine-mista-contratada/medir.mjs, .unlazy/fine-produtos/medir-a.mjs).

A redução que só vale com todas as vendas associadas juntas entra como um
produto só, «Todos os produtos facultativos», com a redução da taxa fixa e a
do spread (escolha do Martinho, em vez de «Outro produto»). Quando a ficha dá
o total, uma lista de um produto só também dá esse conjunto: o granite punha
o total inteiro num dos produtos pedidos. O validar desfaz ainda o ponto dos
milhares lido como casa decimal nos euros (1.206,73 lido como 1.20673,
lib/fine.js:euros). O prompt cresceu de ≈1 350 para ≈1 670 tokens, e o
TETO_TEXTO desceu para 19 000 caracteres para o teto global continuar abaixo
dos 8 000 neurons diários.

O visto do menu de escolha ficava na opção desenhada à abertura do
formulário: o selPick mudava o valor, o rótulo e o aria-selected, mas não o on
nem o visto (no tipo de produto ficava sempre «Seguro de vida»). As opções
passaram a desenhar-se pela mesma função no sel() e no selPick
(componentes.js:selOpcaoDesenho), nos mesmos botões, para o foco ficar.

A caixa do indexante que não aceitava outro valor (8994d49a) não se
reproduziu no browser (384×785, toque, o agente do Samsung, quatro maneiras
de escrever, com vírgula e com ponto): a caixa, o l.euribor e a prestação
depois da fase fixa seguem sempre o que se escreve, e Guardar grava-o. Só uma
leitura nova da FINE o repõe, como está desenhado. Não se inventou correção.

## 2026-11-06 · Os filtros mostram o que dizem, o menu fecha ao toque, e a redução de spread tem prazo

«Pago ou recebido por X» deixava entrar os movimentos sem pessoa: o
interruptor «Incluir movimentos sem pessoa atribuída» está ligado por
omissão, e a regra juntava-os aos de X. Com uma pesquisa, muitas vezes só
sobravam esses, e o filtro parecia não fazer nada (ticket de QA ea46d9cd). O
Martinho escolheu «só os de X»: com uma pessoa escolhida, passam só os
movimentos que ela pagou ou recebeu (lista-movimentos.js:txMatch), e o
interruptor sai do painel enquanto ela lá está. A pesquisa com cada um dos
outros filtros, nos Movimentos e nas outras listas, foi conferida num teste e
estava certa.

O «Limpar» escondia-se no telemóvel quando só havia um filtro com o seu ×, e
não aparecia só com a pesquisa: poupava uma linha à fila, mas quem procurava
como limpar não o achava (tickets aca2564c e 9d5c886e). O Martinho preferiu a
fila em duas linhas, e em todas as listas: o «Limpar» aparece sempre que há
alguma coisa para limpar (vistas.js:lfChipsHtml,
lista-movimentos.js:txChipsHtml). O Enter na pesquisa aplica logo e fecha o
teclado (vistas.js:enterDaPesquisa); no computador o foco fica no campo,
porque lá não há teclado a fechar. O painel passou a secções sem nome
(vistas.js:filtrosEmSeccoes): numa grelha só, conforme apareciam a
subcategoria ou o «Pago por», o «De» e o «Até» e a ordenação caíam em linhas
trocadas (ticket 79389e90).

O menu de escolha piscava e ficava aberto ao escolher no telemóvel (ticket
b0c85090). Desde a v57 o selPick redesenha as opções pelo innerHTML, também a
tocada; o sel() vive quase sempre dentro de um <label>, e o Chromium de antes
de 2026 (o Samsung Internet 30) decide a ação do label pelo DOM de depois dos
ouvintes — com o <span> tocado fora do documento, o label clicava no botão do
sel() e o selOpen reabria o menu. Em vez de desfazer o redesenho da v57 (que
pôs o visto na opção escolhida), o selPick passou a cancelar a ação por
omissão do clique (componentes.js:selPick): é uma linha, vale para todos os
browsers e não depende do que o onchange faça ao DOM. O Chromium do percurso
já não tinha o defeito, e por isso o CI não o viu.

Os bancos oferecem às vezes um spread mais baixo durante um tempo (ticket
1cfb57ac). O Martinho escolheu «meses desde o início»: um produto facultativo
novo, «Redução de spread», com a redução e «Durante (meses)» obrigatório,
contado pelo relógio da rateAt (as prestações registadas, o mesmo da fase
fixa da mista). Na mista baixa só o spread — fica fora da regra que faz um
produto sem redução própria baixar a taxa fixa como o spread
(credito.js:reducaoDoProduto) — e na fixa não conta. Os planeados seguiram sem
código novo (o valor é o loanCalc, que já segue o relógio); os prazos ganharam
o aviso do fim da redução, a 60 dias. A FINE não a lê. Uma app anterior a esta
versão faria dela um «Outro produto» sem prazo ao gravar, e por isso a versão
mínima sobe para a 58.

## 2026-11-06 · A pesquisa não sai do documento enquanto se escreve

Escrever na pesquisa dos Movimentos no telemóvel fazia o texto saltar e
duplicar-se, e no Samsung a app congelava (ticket de QA ebd1bce7, na v58, mas
o defeito vinha de antes). A via parcial dos Movimentos guardava o campo da
pesquisa levando-o para o molde, fora do documento, e repondo-o; e quando a
pesquisa ficava sem resultados, ou numa lista quando nascia um cartão, o
render punha a vista inteira por innerHTML. Em qualquer dos casos o campo
saía do documento a meio da palavra: o teclado perdia a composição, o campo
herdava-a, o teclado voltava a metê-la e a pesquisa corria outra vez.
Medido com composição pelo CDP no 384×785: escrever «renda» devagar dava 10
render, 12 perdas de foco e o valor «rrerenrendrendarendaq…».

Ficou uma regra só, no render e nas vias parciais: com o foco no campo de
uma barra da pesquisa, a barra fica no documento e o resto troca-se à volta
dela (vistas.js:pintarAVoltaDaPesquisa, vistas.js:trocarAVoltaDaBarra). Sem o
foco lá, o render pinta como sempre — guardar a barra sempre deixaria um
valor posto por código a perder para o do campo. Tornar a via parcial dos
Movimentos capaz do vazio teria poupado o render inteiro, mas não protegia a
sincronização nem as listas; ficou como melhoria possível.

## 2026-11-06 · Criar é no +, o selo «personalizado», e o que rola por cima não rola a página

Três tickets de QA do Martinho, da v59 no Samsung Internet.

O «Nova hipoteca» ao lado do título «Ativas» (ticket 8ef0d039) era o único
botão de criar o registo principal de um ecrã dentro de uma lista com
registos: nos outros separadores cria-se no + da barra de baixo, com a ação
do ecrã à cabeça, e no botão do cabeçalho do computador. Saiu; o vazio
«Sem hipotecas» ficou com o seu, como os outros vazios. O parecido era o
«Novo modelo» ao lado de «Modelos», nos Planeados. Perguntado, o Martinho
respondeu «Retira e no + adiciona a opção de adicionar modelo»: o «Modelo»
já estava no +, mas lá em baixo, em «Outros registos»; nos Planeados passou
a subir com o «Movimento recorrente», os dois marcados «neste ecrã»
(acessos.js:outrasDoSeparador). A apresentação dos Créditos e a dos Modelos
mostram o + (e o cabeçalho, no computador) em vez dos botões que saíram.

O selo «à mão» dos planeados que a pessoa cria (ticket 7df0696b) passou a
«personalizado», a palavra que o Martinho sugeriu, e o filtro do estado a
«Personalizados»; o valor guardado do filtro continua 'manual', para um
filtro aberto não se perder.

A lista das categorias nos filtros dos Movimentos (ticket 4e947e54), presa ao
ecrã pelo cloud/filtros.js, rolava os movimentos por baixo quando chegava ao
fim: o .selpop rolava sem overscroll-behavior, e de uma caixa fixa o gesto
salta para o documento. Medido no 384×785 com o dedo pelo CDP: 410px de
página no fim da lista comprida, 185px por cima de uma lista curta, 111px no
corpo de uma janela, 480px na barra lateral do computador e 282px por baixo
do ecrã «A atualizar»; todos a 0 depois. A varredura conteve tudo o que rola
por cima da página ou a cobre, e o que rola de lado; as caixas em linha
(o plano da hipoteca, o nome de uma foto) deixam o fim seguir para a página,
porque contê-las prendia o dedo. Uma lista curta não é uma caixa que rola, e
o contain nela só conta a partir do Chrome 144 — o Samsung Internet 30 é um
143 —, por isso as opções de uma lista sem nada para rolar não deixam o dedo
arrastar (touch-action, num @container scroll-state). Uma consequência
aceite: num ecrã alto, onde a barra lateral cabe inteira, a roda por cima
dela deixa de rolar a página. Ficou por decidir o html.noscroll com
overscroll-behavior:none, que tiraria o puxar para recarregar com uma janela
aberta.
## 2026-11-08 · Um guia de declarar as rendas, sem prometer a Declaração

O Martinho escreveu e verificou (a 2026-11-08, contra o artigo 41.º do Código
do IRS e oito fontes da AT e do Diário da República) um guia do que o
senhorio pode e não pode deduzir às rendas, e pediu-o na montra. Ficou em
/guias/declarar-rendas (guia-vista.js:paginaGuia), a pasta pensada para mais
guias. A montra tinha uma regra contra o IRS (testes/landing.test.js «não
promete o IRS»), porque a Declaração da app só existe em dev; a regra fica,
e o guia não a fura: é informação, e o cartão e a ligação da montra não usam
a palavra nem dizem que a app declara. Perguntado, o Martinho escolheu o
cartão e o rodapé, o endereço, as listas só de leitura (visto e cruz, sem
caixas de marcar nem JavaScript) e o texto por tu; o conteúdo fiscal ficou
como ele o escreveu, só com a pessoa do verbo trocada.

As fontes foram confirmadas a abrir uma a uma. Do artigo 41.º, o n.º 1 diz
«suportados e pagos» e o n.º 9 a comprovação documental, que é o «n.os 1 e 9»
do guia; as fichas de 2016 a 2018 ainda citam «n.os 1 e 8», a numeração de
antes de o n.º 8 passar a ser o da habitação própria a mais de 100 km.

## 2026-11-08 · O IRS na montra como guia, e a pílula do QA nas páginas públicas

O Martinho autorizou o IRS na montra («vou autorizar o IRS no futuro
próximo») e pediu SEO para ele. A regra «nada do IRS» deu lugar a outra mais
estreita: o IRS pode aparecer como guia (o «IRS» do cabeçalho, o cartão, o
rodapé, o title e o h1 do guia), e o que continua proibido é prometer a
funcionalidade enquanto a Declaração for só de dev — nenhuma frase diz que a
app declara, calcula, preenche ou entrega o IRS (testes/landing.test.js,
«promessasDoIrs»). O botão do topo diz «IRS» enquanto houver um guia só; com
o segundo passa a «Guias», para uma página /guias que hoje não existe.

O cabeçalho não levava quatro coisas a 360 px. Esconder o «Entrar» no
telemóvel foi proposto e o Martinho preferiu uma gaveta: marca, «Criar conta»
e ☰ à vista, «IRS» e «Entrar» lá dentro, num <details> para não pôr
JavaScript na montra de produção.

A pílula do QA deixou de acabar na app: o Martinho quer reportar a partir da
montra e do guia no dev, e ir ao back office a partir dela. As páginas
públicas ganharam uma camada como a do back office, com o mesmo qa.js, mas a
falar com as /api/qa pelo cookie da conta; só no dev, só com sessão de conta,
e nunca na raiz.

## 2026-11-08 · O «O que podes fazer» fecha-se, e a gaveta da montra fechada não ocupa espaço

Dois tickets de QA do Martinho. No primeiro, a montra no Samsung Internet
ficava mais larga do que o ecrã, com «botões do lado direito»: era o painel da
gaveta do ☰, que, fechado, ficava preso ao botão e saía pela direita. O
contexto do ticket dizia 434 px de janela num telemóvel de 384, a mesma
largura até onde o painel chegava. Com a gaveta fechada, o painel deixou de
existir, na montra e no guia.

No segundo, o Martinho pediu para se poder fechar o cartão «O que podes
fazer». Escolheu um X no canto, como o do tutorial, em vez de um «Dispensar» no
fundo, e que o cartão volte quando o cargo muda, em vez de ficar fechado para
sempre ou só até à próxima visita: um cargo novo deixa fazer outras coisas, e
isso merece ser lido outra vez.

## 2026-11-09 · O back office do dev abre com a sessão de teste

Um ticket de QA do Martinho (68c59ce4, bloqueia): no dev, «Back office» na
pílula dava a página «Entra-se a partir do Discord», que ele leu como um erro.
Não era: a sessão de equipa é outra, e só nascia do /entrar. Perguntado, ele
escolheu que a sessão de teste abrisse o back office «como quem pediu o
/test»: em nome da pessoa do Discord que pediu a ligação, com os cargos que
ela tem no Discord, e quem não tem cargo continua a ver a página de entrada.
Ficaram de fora dar acesso total a qualquer conta de teste e deixar como
estava.

A sessão de teste não passou a valer como sessão de equipa: ela abre uma
sessão de equipa nova, igual à do /entrar (worker/src/equipa.js:guardarSessao),
e daí para a frente nada sabe por onde se entrou — os papéis revistos de 15
em 15 minutos, o sair, a pílula e os autores «equipa:<id>». A API do back
office continua a pedir o cookie da equipa, e só as páginas (um GET ao
/equipa, ao /equipa/ ou ao /equipa/docs) abrem a sessão, de volta ao próprio
endereço. A pessoa é o users.test_owner, que só uma ligação assinada escreve;
os cargos perguntam-se ao Discord nesse pedido, e como a ligação do /test não
diz o servidor, perguntam-se nos servidores onde o bot do dev está
(worker/src/equipa.js:servidoresDoBot) — os mesmos onde vivem os cargos das
listas do dev. Uma navegação vinda de outro site não abre nada (o cookie da
sessão de teste é SameSite=Lax e iria com ela), e sem a linha da auditoria a
sessão apaga-se. Em produção e no percurso a função sai na primeira linha,
sem ler nada.

O «Sair» do back office apagava a sessão, mas o recarregar que se lhe segue
voltava a entrar pela sessão de teste. Perguntado, o Martinho escolheu «Sair
fica fora até novo /test»: no dev, o sair deixa uma marca num cookie
(o gi_equipa_saiu, HttpOnly, um mês; saiu no mesmo dia, mais abaixo), com ela a sessão
de teste não abre o back office, e tiram-na uma ligação nova do /test e o
/entrar do Discord — as duas maneiras de dizer «quero entrar». Fora do dev
não há marca.

O discordDoAutor passou do rotas/qa.js para o teste.js
(worker/src/teste.js:discordDoAutor): usá-lo do teste.js fazia um ciclo de
importações (testes/quatro-olhos.test.js), e é ao teste.js que pertence.

O menu da pílula no back office tinha só os tickets, porque a sessão da equipa não passava a porta do dev e a app e a montra davam 404. Desde que o back office se abre com a sessão de teste (equipa.js:entrarPelaSessaoDeTeste), quem lá está costuma ter o cookie dela, e na APK de dev, sem barra de endereços, ficava-se preso (ticket 895366f1, bloqueia). O menu passa a oferecer «Ver a montra» e «Voltar à app», mas só quando o servidor diz que a app abre daí: o index.js pergunta à porta do dev (teste.js:portaDoDev) para o / e põe o resultado nos dados da pílula (equipa-vista.js:htmlDoQa, QA_EQUIPA.app). Quem entrou pelo /entrar do Discord, sem sessão de teste, continua com os tickets apenas, em vez de um botão que dá 404. Fica de fora o «Back office», que é onde já se está.

O guia do IRS das rendas (worker/src/guia-vista.js) lia-se como um parecer:
«nos termos de», «cumulativamente», «documentalmente comprovados». O Martinho
pediu um tom amigável e próximo, o da frase que deu para a abertura («Neste
guia podes encontrar se tens de declarar as rendas no IRS, como o fazer e
algumas despesas que podes descontar»), e escolheu o guia todo, incluindo a
parte 4, o texto que ele próprio verificou (ticket 8615e719, KAN-72). Ficaram
os factos, os números, os artigos, as fontes, os ids e o número de linhas de
cada lista; mudaram as frases. O H1 e o título ficaram, porque a montra e o
rasto os importam e o SEO depende deles.

A marca de quem saiu do back office (o cookie gi_equipa_saiu) saiu no mesmo
dia em que entrou. O Martinho carregou em «Sair», teve de voltar ao /entrar
do Discord, e escreveu que entre o /test e o back office não deve haver
barreira (ticket ab76041d, bloqueia, KAN-75). Sem a marca, recarregar depois
do «Sair» voltava a entrar logo, e o «Sair» não fazia nada; por isso, no dev
e com uma sessão de teste que abre a app, o «Sair» leva à app, e voltar ao
back office é entrar outra vez. A quem ainda tem a marca no browser manda-se
apagá-la (worker/src/equipa.js:apagarMarcaVelha), até ao fim do mês dela.

A Declaração ficou mais curta a pedido do Martinho (tickets de QA ee55d6fe,
75c3536b, 33db56fc, fb6fab4b e 0bab07a5, KAN-73). O ano passou de uma pílula
por ano a um seletor, porque a fila crescia com os anos. Saíram a faixa azul
das regras do ano e a dobra «Como preencher, passo a passo»: ele escolheu ter
um guia só, o público (/guias/declarar-rendas), e o botão «Guia de
preenchimento» leva lá; o prazo, o que mudou e os passos passaram para o guia,
escritos de fontes oficiais (KAN-74), e o aviso de um ano sem versão própria
foi para «A tratar antes de entregar». Saiu também a simulação do
englobamento («não faz sentido»): pedia os outros rendimentos do agregado e
dava um veredito que não se percebia; o guia explica a escolha. Os quadros
4.1 e 4.2 eram tabelas largas que rolavam de lado no telemóvel; passaram a um
cartão por contrato, campo → valor pela ordem do impresso, e a um PDF com os
mesmos campos (fisco-pdf.js:fiscoPdf), que ele pediu. O PDF usa o escritor do
contrato e por isso só aparece com os Contratos ligados.

Ao passar para o guia, uma das novidades da versão de 2025 não se confirmou:
o limite abaixo do qual o senhorio pode dispensar a retenção já era 15 000 €
(o art. 53.º do CIVA, na redação de 2022), e não «subiu». Saiu do irs-2025.js
e o guia di-lo como o que não mudou.

O PDF do contrato deixou a Helvetica (que ficara a 2026-10-17 por o woff2
vir em Brotli): o Martinho pediu-o com o estilo da app (KAN-76) e escolheu
as letras da app embutidas, o aspeto com cartões e pílulas, e a marca só no
rodapé, discreta, por ser um documento que as partes assinam. O Brotli
desfaz-se uma vez, fora da app: um script converte os woff2 variáveis em TTF
estáticos nos pesos usados (Geist 400 e 600, Bricolage 700 com o tamanho
ótico a 24), cortados ao WinAnsi, cerca de 16 a 20 KB cada
(.unlazy/pdf-estilo/letras.py). A licença é a OFL sem nome reservado, por
isso os nomes ficam. As letras não entram na cache offline: sem rede o PDF
sai na Helvetica em vez de não sair, e cada instalação poupa 52 KB que
quase ninguém usa. O mesmo estilo foi para o PDF do Anexo F, que nasceu no
mesmo dia.

Na Declaração, o resumo dos quadros 4.1 e 4.2 numa tabela só, com o quadro
numa coluna, lia-se como um cartão que falava dos dois quadros, e o Martinho
ficou «sem perceber onde preencher» (ticket de QA 5cbde185). Das três saídas
(um cartão por quadro, o resumo em duas tabelas, ou só mudar o texto) escolheu
um cartão por quadro: o resumo misto saiu, e cada quadro abre com onde se
preenche e os contratos dele (fisco-quadros.js:fiscoQuadroResumoHtml), em linhas e não
numa tabela, para não voltar a rolar de lado no telemóvel. O PDF já ia por
quadro e não mudou.

## 2026-11-09 · O back office com a navegação da app, e o kanban da equipa no lugar do Jira

O Martinho pediu o back office «numa gaveta e barra de navegação como na app»,
com as secções que se recolhem e o que vai na barra à escolha de quem o fizesse.
A barra lateral ganhou as secções da app: o Kanban ao cimo, «Atendimento»
(Pedidos e Pessoas) e «Plataforma» (Erros, Operação e Rasto), que se recolhem,
e o fundo com a Documentação e quem está. Os pedidos e as pessoas são de quem
atende; os erros, a operação e o rasto, de quem constrói e opera — é a mesma
divisão dos papéis (worker/src/lib/papeis.js:CATS_DO_PAPEL), e por isso a
maior parte das pessoas da equipa vê uma secção só. No telemóvel saiu a fila
de separadores que rolava de lado: a gaveta tem tudo, e a barra de baixo os
quatro destinos de todos os dias. No dev são o Kanban, os Pedidos, os Erros e
as Pessoas, com o + a criar um cartão; na produção, onde o kanban não existe,
a Operação toma o lugar dele e não há +.

No mesmo pedido: «um kanban com as mesmas funcionalidades do Jira. A partir
de agora fica tudo neste kanban.» O board KAN do Jira (2026-11-08) já era o
sítio de todas as tarefas, mas vivia fora do projeto: o Claude só lá chegava
pelo conector, e o Martinho raramente lá ia. O kanban vive no back office,
com as chaves do Jira (KAN-N) para as citações nos commits, no diário e na
memória continuarem a valer. Tem as colunas do board (A fazer, Auto Tests,
Human Tests, Concluído e Para depois), os tipos, os épicos e as subtarefas,
as etiquetas, a prioridade, o responsável, os comentários, o histórico, os
filtros e, a pedido dele, colunas editáveis (só o master), anexos de imagem
e ligações entre cartões. Backlog e sprints ficaram de fora: nunca os usou.

As escolhas dele: o kanban vive só no dev. Primeiro escolheu começar no dev e
passar para a produção no «promove»; ao perguntar-se como um ticket de QA,
que vive na base do dev, criaria o cartão no kanban da produção, decidiu
«afinal mantém só em DEV». As rotas respondem 404 sem ENV_NAME, como as do
QA, e a limpeza do dev não leva as tabelas do kanban. E «cartão automático»:
cada ticket de QA novo e cada pedido aceite criam o seu cartão, e o cartão
move-se quando o ticket muda de estado (em resolução para Auto Tests,
resolvido para Human Tests, reaberto para A fazer). Os estados mudam em três
sítios — as rotas do worker, o scripts/qa.mjs, que escreve por SQL direto, e o
scripts/kanban.mjs, que lê os pedidos da produção —, e por isso a regra e o SQL
vivem num módulo só (worker/src/lib/kanban.js:passosDaSincronizacao), que o
worker liga com bind e os scripts escrevem em texto
(worker/src/lib/kanban.js:sqlEmTexto). Um cartão só se move sozinho quando o
estado da origem muda, e mover um cartão à mão nunca mexe no ticket: era a
maneira de a sincronização nunca brigar com quem arruma o quadro. Um cartão
que ele já passou a Concluído só sai de lá sozinho se o ticket reabrir.

## 2026-11-09 · O kanban à maneira da app: folhas, seletores, a prioridade em palavras e a ordem por coluna

O Martinho testou o kanban no Samsung no próprio dia e escreveu dezasseis tickets de QA, quase todos a
dizer «como na app». O kanban tinha nascido com peças próprias — a janela centrada, os chips que abriam
janelas, as etiquetas escritas à mão, um ícone por prioridade — e no telemóvel isso lia-se como outro
produto. Passou a usar as maneiras da app: as janelas são a folha de baixo com a barra e o pé fixo
(worker/src/equipa-kanban-janela.js:kbJanela), os filtros um painel com seletores
(worker/src/equipa-kanban-filtros.js:kbFiltrosHtml), as etiquetas um seletor com «Nova etiqueta», e as
colunas reordenam-se a arrastar como as tarefas.

Três decisões foram dele, com mockups à frente. A prioridade é um selo com a palavra, e a Média, que é a
de omissão, fica sem selo: as duas linhas do ícone dela eram o que não se percebia, e um selo «Média» em
quase todos os cartões seria ruído (worker/src/equipa-kanban.js:kbPrioridadeHtml). A ordem é de cada
coluna e de cada aparelho, e não do quadro para todos: ordenar é uma maneira de ler, e a ordem manual,
que é a que se partilha, continua intacta por baixo; numa coluna ordenada o arrasto deixa de reordenar,
porque o lugar onde se largava não seria o lugar onde o cartão ficava
(worker/src/equipa-kanban-filtros.js:kbOrdemManual). E deslizar entre colunas no telemóvel é levar o
cartão até à borda, e não um gesto rápido de lado: é o arrasto que já existia, que deixa escolher o
lugar na coluna nova, e um deslize de lado num cartão disputaria a rolagem das colunas
(worker/src/equipa-kanban-arrasto.js:kbArrBorda).

O «Mover para» deixou de reordenar dentro da coluna, a pedido dele: só muda de coluna, e reordenar é a
arrastar. O retângulo azul do toque já tinha sido resolvido na app; o back office ficou sem a regra até
agora (worker/src/equipa-guiao.js:largarFocoDoToque). Para quatro agentes trabalharem ao mesmo tempo, o
guião do kanban, que tinha 2080 linhas num só texto, ficou em quatro pedaços — o quadro, os filtros, o
arrasto e a janela —, juntos num só script como antes.

## 2026-11-10 · Os tickets de QA nas colunas do kanban, nos dois sentidos

O Martinho pediu os tickets de QA «sincronizados com o Kanban. As mesmas colunas». Até aqui um ticket
tinha três estados (novo, em resolução, resolvido) e o cartão só o seguia: arrumar o quadro à mão nunca
mexia no ticket, e um ticket posto de lado no kanban continuava «em resolução» na pílula e no
scripts/qa.mjs. Agora o ticket está sempre na coluna do seu cartão: o status de qa_tickets guarda o id da
coluna (migrations/0029_qa_no_kanban.sql), a pílula mostra uma secção por coluna do quadro, pela ordem
dele, e o «Para depois» passa a querer dizer o mesmo nos dois sítios — fora da fila de trabalho.

Os dois sentidos têm donos diferentes. Do kanban para o ticket é um gatilho na base (kanban_qa_coluna):
o cartão muda-se em três sítios — o arrasto e o Mover para do back office, o scripts/kanban.mjs, que
escreve por SQL, e a própria sincronização —, e só um gatilho os apanha a todos sem nenhum se esquecer.
Do ticket para o kanban fica a regra partilhada (worker/src/lib/kanban.js:passosDaSincronizacao), que
agora leva o cartão para a coluna do ticket venha de onde vier, também de Concluído: quem age sobre o
ticket (comecar, resolver, reabrir, mover) quer que o cartão o acompanhe. O ticket muda primeiro e
sozinho (worker/src/lib/kanban.js:ticketQaNaColuna), como antes, para uma falha do kanban nunca o
prender. Os pedidos de ajuda ficam com a regra antiga: o pedido vive na produção e o kanban no dev, e
um gatilho não atravessa bases.

Os tickets de antes do kanban não têm cartão; ficam na coluna que o estado antigo diz (resolvido conta
como Concluído, porque foram testados antes de o kanban existir) e ganham cartão quando mudarem de
coluna. O resolved_at acompanha a coluna: posto em Human Tests e nas de fim, tirado nas outras.

## 2026-11-11 · Em Human Tests decide-se em vez de mover, e comentar devolve o ticket a Auto Tests
O Martinho reabriu o KAN-98 com dois pedidos novos. «O aceitar, recusar ou adiar nos tickets deve ser
em vez do mover, não adicionalmente» (KAN-106): em Human Tests o rodapé passa a ter só o «Remover» e as
três decisões (cloud/qa.js:qaRodapeTicket), e a 384px os quatro cabem numa linha, com o «Remover» só
com o caixote. «Devo poder adicionar comentários aos tickets. Se tiverem comentários, passam para auto
tests e resolves o comentário» (KAN-107): os comentários de um ticket são os do cartão dele no kanban,
sem tabela nova; comentar, na pílula ou no quadro, passa ticket e cartão a Auto Tests de qualquer coluna,
numa transação só (worker/src/lib/kanban.js:passosDoComentarioQa); o scripts/qa.mjs listar mostra os
comentários por responder, que se deduzem das datas (scripts/qa.mjs:porResponder), e a nota do resolver,
que entra como comentário do Claude, é a resposta.

## 2026-11-11 · A janela do back office tranca a página, e o rascunho do cartão fica no aparelho
O Martinho reabriu o KAN-96 (a janela «Ordenar»): «Posso fazer scroll da página por debaixo do modal».
O showModal torna a página inerte, mas não a impede de rolar: um dedo no véu (o ::backdrop, que não está
dentro da caixa que rola da janela) passava o gesto direto à página, e o overscroll-behavior do dialog e
do corpo só trava os gestos que começam neles, e só quando têm por onde rolar — a «Ordenar» não tem.
Medido no browser sem cabeça a 384×785 com toque: o dedo no véu mexia a página 17 px para cada lado. A
janela passa a trancar a página como a app tranca a dela (vistas.js:lockPage), com o html.eq-trava e o
body preso com o top a -scrollY (worker/src/equipa-guiao.js:travarPagina), em todas as janelas do
dialog#dialogo, as do kanban e as do guião; ao fechar, a página volta ao scrollY onde estava.

No KAN-105 o Martinho esclareceu que «as alterações por enviar ao servidor devem estar no device». O
cartão novo já só ia ao servidor no Adicionar; o que se perdia era o formulário ao fechar a janela. O
rascunho vai para o localStorage a cada tecla e a cada escolha, um para o cartão novo e um por cartão
editado, por pessoa da equipa (worker/src/equipa-kanban-filtros.js:kbRascunhoGuardar), e guarda só o que
difere do que a janela abriu: ao editar, um cartão que outra pessoa mudou entretanto mostra o que ela
mudou nos campos em que não se mexeu, em vez de o desfazer com o rascunho. Caduca aos 30 dias, para os
abandonados não se acumularem.

## 2026-11-11 · A folha do kanban tem dois tamanhos, e não uma altura livre
No KAN-108 o Martinho pediu para «arrastar o topo do modal para cima para aumentar o tamanho»: a janela
«Ordenar» tem a altura do conteúdo, e a lista do «Critério», que abre dentro do corpo, encolhia para
caber nele (worker/src/equipa-kanban-filtros.js:kbSelAjustar). Medido a 384×785 com toque: a folha com
318 px, a lista com 114 px dos 276 que tem, e puxar a barra 300 px para cima só a levantava 18 px, que a
folha resistia. Abaixo dos 520px a folha passa a ter dois tamanhos, a natural e a alta, os 93dvh que já
eram o teto (worker/src/equipa-kanban-janela.js:kbFolhaPosicao): puxada pela barra cresce colada ao dedo,
e largada assenta numa das duas. Dois tamanhos e não uma altura livre onde se larga, como as folhas do
sistema: assenta sempre num sítio previsível, uma folha a meia altura não serve a ninguém (nem cabe a
lista, nem se vê o quadro), e uma altura que ficasse onde o dedo a deixou pedia que se lembrasse dela,
janela a janela. Cada janela abre natural e a alta não passa para a que vem a seguir. O que cresce é a
altura e não um transform, que só a mudava de sítio: o corpo precisa do espaço a sério para a lista se
medir nele, e o pé fica em baixo. Um sacudir para baixo numa alta fica na natural e não fecha: um passo
por gesto, que fechar é sair da janela e está a um gesto de distância
(worker/src/equipa-kanban-janela.js:kbFolhaAltaAoLargar).

## 2026-11-11 · O cartão por enviar fica no quadro, e pode haver vários
O Martinho reabriu o KAN-105: «Adicionei uma tarefa, não guardei e fechei a aplicação. Quando voltei, a
tarefa não estava lá. Deve estar e deve dizer que não foi enviada para o servidor.» Reproduzido no 8788
a 384×785 com toque: o rascunho estava no aparelho (kb_rascunhos:<id> com o título escrito), mas o quadro
não o mostrava nem depois de Cancelar nem depois de recarregar — só voltava a quem abrisse de novo o
«Novo cartão», e quem procura uma tarefa procura-a no quadro. O cartão por enviar passa a estar no quadro
(worker/src/equipa-kanban.js:kbRascunhoCartaoHtml), na coluna onde vai ficar e no topo, que é onde o
servidor põe um cartão novo: ao enviar, o cartão real aparece no mesmo sítio e nada salta. Diz-se pelo
selo «Por enviar» e pela frase «Ainda não foi para o servidor.», na cor da frente, para se ler também no
escuro forçado do Samsung. Não conta no número da coluna, que continua a ser o dos cartões que a equipa
vê, e os filtros não o escondem: só existe neste aparelho e é desta pessoa, e um filtro que o escondesse
voltava a fazê-lo parecer perdido. Pode haver vários: com um só, cada «Novo cartão» abria com o anterior
por enviar e o quadro só podia mostrar um; com um rascunho por «Novo cartão»
(worker/src/equipa-kanban-filtros.js:kbRascunhoNovoId), começar outro não esconde o primeiro, e cada um
reabre-se do quadro com o seu. As edições por guardar ficam no cartão do servidor, com o selo «Alterações
por enviar» e a linha no painel (Continuar a editar, Descartar), e não noutro cartão ao lado: o cartão é
um só, o que falta é enviar o que mudou. Um Adicionar que falha deixa o cartão por enviar, e sem rede a
janela di-lo em português em vez do «Failed to fetch» do browser.

## 2026-11-11 · A janela segue o teclado; a folga só quando rolar não chega (KAN-110)

No telemóvel, a «Nova tarefa» (ticket de QA 9903fee2) abria «muito em cima»
e as Notas ficavam fora do ecrã. Medido a 384×785 com o teclado simulado
(visualViewport de 450px, o modo do Chrome por omissão): a folha (483px)
continuava encostada ao fundo do layout, com o rodapé debaixo do teclado; e
um toque nas Notas punha a folga .kb, que alongava o corpo de uma folha que
não rolava — a folha crescia até 93dvh e o topo ia parar 172px acima do ecrã.
Com o browser a deslocar o que se vê até ao fim, o cabeçalho já saía 33px por
cima sem tocar em nada. E era o campo do nome que o Martinho via sair (o
comentário dele: «a janela desliza muito para cima e o nome da tarefa ou o
texto que estou a editar fica fora do ecrã»): com o foco automático no
Tarefa, quando a janela visível encolhe antes de o browser a deslocar, o campo
(429–475) fica atrás do teclado, a folga entra e a folha sobe 247px (topo de
302 para 55); quando o deslocamento chega a seguir, medido com o campo onde
ele estava, o que se vê começa em 227–278 e o nome ficou em −96…−50 (ou
−45…1), por cima do ecrã. Só o cursor da escrita o trazia de volta, ao topo.

Decidiu-se: (1) com o teclado aberto, o .modal ocupa só a janela visível
(componentes.js:janelaSegueTeclado), para todas as janelas — o movimento
tinha o mesmo rodapé debaixo do teclado; (2) a regra antiga da folga («só
quando o corpo não tem para onde rolar sem ela», para centrar o campo) passa
a «só quando, rolado até ao fim, o campo continua tapado»
(componentes.js:campoAVista): centrar não vale uma folha a crescer.

Não se usou o interactive-widget=resizes-content da meta viewport: faria o
layout da app inteira encolher com o teclado (as barras fixas subiam por cima
dele em todos os ecrãs), e o Safari do iPhone ignora-o.

## 2026-11-11 · As tarefas por guardar ficam no aparelho até ao Guardar (KAN-105, a app)
O Martinho reabriu o KAN-105: «Adicionei uma tarefa, não guardei e fechei a aplicação. Quando voltei,
a tarefa não estava lá. Deve estar e deve dizer que não foi enviada para o servidor.» O ticket é sobre
os dois (decisão dele, 2026-11-11): o kanban do back office e as Tarefas da app. Reproduzido no 8788 a
384×785 com toque: Tarefas › Adicionar tarefa › Adicionar, sem Guardar, e recarregar — a ficha voltava
com «Ainda não há tarefas.» e a janela vazia. O rascunho da janela vivia só em memória
(tarefas.js:tfRascunho) e deitava-se fora ao fechar por qualquer caminho, até a mudar de separador.

O rascunho passa a ficar no aparelho a cada mudança, e não a ir logo para o servidor: a decisão do
Guardar continua (2026-10-25: cada toque a gravar batia no limite de 60 envios em 15 minutos), e o
Guardar é que envia, tudo de uma vez. O aparelho é o sítio de guardar o que ainda não se decidiu
enviar. Volta fundido a três com o registo, como a casa ao ler, porque entre fechar e voltar outra
pessoa (ou outro aparelho) pode ter mudado a lista: abrir com o rascunho tal e qual e guardar desfazia
o que ela fez. Diz-se pela linha no cimo da janela e pelo selo «Por enviar», com as mesmas palavras do
kanban, e a ficha mostra as tarefas por enviar, porque é por lá que se volta. Sai no Guardar, no
«Sair sem guardar» (é a pessoa a escolher), no Descartar (com Anular) e aos 30 dias, como no kanban;
sair da app, mudar de separador ou a página morrer não o tira. Por conta, para o de uma pessoa nunca
aparecer a outra que entre no mesmo aparelho.

## 2026-11-12 · O kanban é uma fonte de trabalho do Claude, como os tickets (KAN-5)

O kanban da equipa substituiu o Jira a 2026-11-09, mas o Claude só o usava de lado: ao resolver os
tickets lia os pedidos, os erros, a segurança e o QA, e o kanban servia apenas para sincronizar os
cartões dos pedidos. Uma tarefa escrita no quadro à mão nunca entrava no trabalho. O Martinho pediu
que a skill dos tickets visse também os cartões, e uma skill própria que fizesse com eles o que a do
QA faz com os tickets de QA; no KAN-5 escreveu «Já não quero utilizar o jira. Passa tudo para o
kanban do backoffice».

O scripts/kanban.mjs ganhou a fila e os passos dela, à imagem do scripts/qa.mjs: a fila é A fazer e
Auto Tests, por extenso, com os bloqueios, os anexos e os comentários por responder
(kanban.mjs:sqlFila, numa só leitura); comecar passa a Auto Tests e confere todos antes de mexer
(kanban.mjs:impedimento); resolver leva a Human Tests com a nota, o commit e o que testar, e só com
o commit publicado no dev (o ticket.mjs:publicadoDev, a mesma regra de quando um ticket fecha);
reabrir volta a A fazer; anexo descarrega as imagens. Um cartão que nasceu de um ticket de QA ou de
um pedido é esse ticket: os comandos da fila recusam-no e dizem o do qa.mjs ou do ticket.mjs, para
cada coisa ter um caminho só — a resolução de um ticket de QA vive no ticket, e mover o cartão de um
pedido não mexe no pedido. A configuração antiga do Jira na pasta do projeto saiu com o sim dele.

## 2026-11-12 · Os dados de exemplo têm um dono só: a própria conta (KAN-10, KAN-78)

O exemplo criava duas proprietárias à mão (Maria Costa e Pedro Costa, com quotas de 60/40). Desde
2026-10-22 os proprietários da nuvem são contas, e só o perfil de quem tem a sessão sobe: depois da
primeira sincronização as duas fichas desapareciam, os imóveis ficavam só da conta sem contacto
nenhum, os movimentos ficavam «pagos por» alguém que já não existia e o «Usar o contacto de» dos
contratos deixava de reconhecer a dona. Medido no 8788 isolado a 2026-11-12. Agora a dona do
exemplo é a própria conta (arranque.js:donoDoExemplo): o exemplo só preenche os campos vazios do
perfil, e sem sessão continua a ser a Maria Costa. A compropriedade sai do exemplo, porque precisa
de duas contas. O exemplo só corre fora de produção (espera.js:podeExemplo), por isso os dados
inventados nunca chegam ao perfil de ninguém a sério.

Na mesma volta o exemplo ganhou um contrato de dez anos (o Quarto 4 do T3 Coimbra), para o quadro
4.2 do Anexo F ter o que mostrar a quem testa.

## 2026-11-12 · Os tickets de segurança decidem-se com Aceitar e Recusar (KAN-114)

O cartão «Por decidir» de um ticket de segurança tinha Arquivar e Decidir, e o de um pedido de uma
pessoa Recusar e Aceitar, no mesmo ecrã do back office e com a mesma rota por baixo. O Martinho, a
testar no telemóvel, pediu as mesmas palavras: «a opção para aceitar o ticket não deve ser Decidir,
mas aceitar. A outra opção deve ser Recusar». Passou a ser assim em tudo o que a equipa lê (os
botões, as janelas, a linha da lista, o detalhe, os erros do servidor, o bot, o aviso no Discord e o
scripts/ticket.mjs). O que cada ação faz não mudou: Aceitar pede a resolução proposta e Recusar a
justificação. Os ids da auditoria (pedido.decidir, pedido.arquivar) e as notas antigas «Arquivado:»
ficam como estavam, para o rasto não mudar de nome a meio.

## 2026-11-12 · Em Human Tests aceita-se num toque, e recusar é explicar (KAN-116, KAN-117)

Em Human Tests quem decide é o Martinho, e até aqui o kanban não o ajudava: o cartão aberto tinha
só o «Mover para…», e um comentário a dizer o que estava mal deixava o cartão onde estava. Só os
cartões dos tickets de QA voltavam a Auto Tests com um comentário (KAN-107). No KAN-10, a
2026-11-12, ele comentou às 08:44, escreveu um ticket às 08:45 a pedir que fosse assim
(«um ticket que eu adicione um comentário em human tests, passa para auto tests») e moveu o cartão
à mão cinco segundos depois. No mesmo dia pediu a outra metade: «deve ter fixo em baixo a opção de
aceitar. Se eu quiser recusar, tenho de fazer um comentário a explicar o que está mal».

Ficou assim. Um cartão aberto em Human Tests tem no fundo uma barra fixa com o Aceitar, que o leva a
Concluído, e a frase que diz como se recusa (hoje, desde o KAN-541, as decisões no pé da janela de um ticket da pílula, que é também a do cartão: web/cloud/qa.js:qaHtmlDecisoes). Não há botão Recusar:
recusar sem dizer porquê não serve a quem vai corrigir, e o comentário é a explicação. O comentário
de uma pessoa num cartão em Human Tests devolve-o ao topo de Auto Tests, a fila do Claude
(lib/kanban.js:colunaDepoisDoComentario). Só a partir de Human Tests, porque é aí que um comentário
é uma recusa; noutra coluna é conversa. O comentário do Claude não conta: é a nota com que ele
deixa o cartão em Human Tests. Os cartões dos pedidos ficam de fora: a coluna deles segue o pedido,
que se decide nos Pedidos. A pílula do QA na app mantém as três decisões dela (Recusar, Adiar e
Aceitar). Como o resto do back office, a mudança não leva aviso de novidades nem versão nova.

## 2026-11-12 · A pílula do QA é uma vista dos Erros do kanban (KAN-115)

A pílula lia a tabela qa_tickets e o kanban lia os cartões, e os dois só se encontravam pelas
colunas (2026-11-10). No resto divergiam. O Martinho mudou o KAN-10 de Tarefa para Erro e ele não
apareceu na pílula; e um cartão de QA removido no kanban continuava lá e no scripts/qa.mjs listar,
porque o gatilho kanban_qa_coluna só corre com o cartão vivo e nada mais levava a remoção ao
ticket. Reproduzido no servidor isolado antes da correção. O pedido dele: «Quero que o pill seja uma
vista do kanban. Os dados são os mesmos, portanto está tudo sempre sincronizado.»

As duas decisões dele, perguntadas antes de começar:
- A pílula mostra todos os cartões do tipo Erro do kanban, venham de onde vierem: os dos tickets de
  QA, os criados à mão, os que a skill ticket cria. Um cartão que deixa de ser Erro sai, um que passa
  a Erro entra. Os de QA continuam com a captura e o contexto.
- A pílula agrupa pela prioridade do cartão (Mais alta a Mais baixa, os nomes do kanban), a mesma
  para todos, no lugar da gravidade. O «Novo ticket» continua a pedir a gravidade, que vira a
  prioridade do cartão como antes.

Ficou assim. O GET da pílula lê os cartões Erro vivos e junta o ticket aos de QA. Um item de QA usa o
id do ticket, para as rotas da captura e o scripts/qa.mjs não mudarem; um Erro sem ticket usa a
chave KAN-N, que as mesmas rotas aceitam e escrevem no cartão: mover, reabrir, as três decisões e
comentar, este como o comentário do kanban. Remover num Erro sem ticket não aparece, porque remover
um cartão é do master, no kanban. O ticket e o cartão saem e voltam juntos, com o mesmo removed_at, e
é por ele que cada Anular reconhece o par. A sincronização vive nas rotas, com o SQL em
lib/kanban.js, sem migração nova.

Duas consequências que ficam escritas. Os 75 tickets do dev que não têm cartão (os de antes do
kanban, todos em Concluído) deixam a pílula, porque não estão no kanban; continuam no
scripts/qa.mjs listar --todos. Um cartão de um pedido que alguém mude para Erro só aparece a quem vê
os pedidos: a descrição é o texto que a pessoa escreveu na Ajuda, e as contas de teste da app nunca
a viram nem veem. A pílula só existe fora de produção, por isso a mudança não leva aviso de
novidades nem versão nova, como as outras mudanças só da pílula (KAN-97).

## 2026-11-12 · Os anexos do kanban aceitam ficheiros, numa lista fechada pelos bytes (KAN-119)

O Martinho quis anexar as FINE ao KAN-14 e não conseguiu: «Há uma secção de anexos, mas só aceita
imagens». O kanban vive no back office, que tem a sessão da equipa, e um anexo é escrito por uma
pessoa e aberto por outras na mesma origem. Um ficheiro que o browser lesse como página (HTML, SVG,
XML) corria lá dentro com essa sessão. Por isso não se abriu a porta a qualquer ficheiro.

Ficou uma lista fechada, e cada tipo reconhece-se pelos próprios bytes, nunca pelo Content-Type nem
pela extensão que o browser manda (worker/src/lib/imagens.js:tipoDoFicheiro). Entram as imagens de
sempre e o PDF, pela assinatura no primeiro byte. Entram o Word, o Excel e o PowerPoint de agora,
um ZIP com a peça principal de um deles, e sem macros nem ActiveX: os .doc e .xls antigos e os
docm e xlsm ficam de fora, porque é neles que vivem as macros. Entram o texto e o CSV, só em
UTF-8, sem nulos e sem marcação, para um HTML com outro nome não passar por texto. O CSV do Excel
em Windows-1252 fica de fora por isso, e o Excel grava «CSV UTF-8» quando se pede.

Só as imagens abrem no sítio. O resto desce como ficheiro (attachment), com a extensão do tipo
verdadeiro no nome: um texto chamado «instalar.bat» desce como «instalar.bat.txt». O PDF desce
também, e foi o que se perguntou primeiro. O visor de PDF do Chrome cancela um PDF em caixa de
areia, e todos os anexos saem com a CSP_ANEXO, que traz sandbox. A outra saída era tirar o sandbox
ao PDF, o que tirava a caixa de areia a um ficheiro escrito por outros nesta origem. O teto subiu
de 5 para 10 MB, porque uma FINE digitalizada passa dos 5. A tabela já guardava o tipo e o nome,
por isso não houve migração. Como o resto do back office, a mudança não leva aviso de novidades
nem versão nova.

## 2026-11-12 · A Declaração é sempre a tua: sai o seletor de proprietário (KAN-73)

O Martinho perguntou no KAN-73: «Vale a pena ter o seletor de proprietário? O IRS deve ser só
para mim. Os valores dividem-se pela percentagem de propriedade, ou é o valor total?» E decidiu,
na conversa: «Só eu, sem seletor», com a conjunta a juntar o B. O seletor dava a declaração de
outro proprietário, ou a de todos «por inteiro», e nenhuma das duas é a que alguém entrega: o
Anexo F é por titular (CIRS art. 19.º), e num imóvel a meias cada um declara a sua quota.

Ficou assim. A Declaração é a de quem tem a sessão (fisco-titulares.js:fiscoTitulares): só os imóveis onde
essa conta tem quota, e as rendas, as retenções, os gastos, as obras dos 24 meses e o AIMI pela
quota-parte dela. A resposta à segunda pergunta é a quota-parte, e não o total. Em tributação
conjunta entra também a parte do proprietário marcado como B na «A tua situação fiscal» (o
cônjuge): um imóvel dos dois dá duas linhas, uma por titular, cada uma com a sua letra e a sua
quota, e o contrato conta uma vez nos avisos e nos totais de contratos. O painel do funil fica só
com o ano, e o ponto dele só o conta a ele. A Declaração continua só em dev.

Três regras que o pedido não trazia, decididas aqui:
- Sem sessão, «eu» é o único proprietário, quando há um só (o exemplo sem conta tem a Maria Costa
  sozinha). Com vários, não se adivinha: os valores vão por inteiro e «A tratar antes de
  entregar» diz que não se sabe qual és. Na nuvem há sempre sessão; é o caminho dos testes.
- Um movimento sem imóvel é da conta que o registou (na nuvem vive nos registos dela): conta por
  inteiro para quem o recebeu ou pagou, se é titular da declaração, e para quem declara quando
  não tem «pago por»; de outro, fica fora. Vale para as rendas, que vão a «Rendas sem contrato»,
  fora do quadro, e para o AIMI do quadro 9. Antes, com um titular escolhido, uma renda sem imóvel
  saía calada, e um AIMI sem imóvel só contava se o pagador era ele.
- A lista do A/B tem os donos de todos os imóveis com rendas no ano que a conta vê, quem declara à
  cabeça, e não só os desta declaração: o cônjuge com um imóvel só dele tem de lá estar para
  poder ser marcado como B. Quem só colabora em imóveis de outros vê «Nenhum imóvel teu».

O que saiu com o seletor: o anaSelDono e o onOwnerFilter do vistas.js, o limparAmbito do
navegacao.js (o × de um chip que já não existia) e o ambitoSemDono do ambito.js, que largava o
ownerFilter fora do IRS. Sem o IRS, nada na app o escreve a não ser para o pôr a '', e é um teste
que o confere (testes/sem-filtro-de-dono.test.js), no lugar do guarda. O ownerFilter e a
canalização dele ficaram: o saldos.js, o metricas.js, a avaliacao.js e a lista dos movimentos
ainda o leem, e os testes das contas por dono põem-no à mão para exercitar a quota; tirá-los é
reescrever essas contas, um trabalho à parte. O rótulo «Limpar o titular» do guião do back
office (worker/src/equipa-guiao.js) ficou sem botão que o use.

INCERTO: as instruções do Anexo F não dizem como vão os bens comuns do casal em conjunta. A app
faz uma linha por titular com a quota de cada um, como o código já dizia e como o guia das regras
de 2025 diz para a compropriedade («cada um declara a sua quota»). Se a AT quiser tudo na linha do A, a
estimativa da página dá o mesmo imposto, que é linear na quota; mudam só as linhas.

## 2026-11-12 · A FINE verdadeira: as frases fixas da ficha passam por cima do modelo (KAN-15)

O Martinho leu a FINE dele no dev (uma mista do Millennium bcp, com o ActivoBank como
intermediário, 109 páginas) e comentou o ticket de QA do indexante: «Foi essa FINE. Não está a
preencher as taxas corretamente». Medido com o Workers AI verdadeiro, 3 leituras de 3: o granite
acertava a taxa fixa, o spread, os anos, o capital e o prazo, mas deixava o indexante por ler,
punha a prestação com as vendas associadas facultativas (564,22 €) no lugar da base (633,19 €) e
não chegava às comissões, que estão depois do corte do texto. As FINE de prova tinham uma página;
a verdadeira tem 200 000 caracteres de texto, com o rodapé de cada página colado às linhas.

Tentou-se pelo modelo e não deu: com o texto cortado na secção 10 e sem os rodapés, e depois só
com as secções dos valores (menos de metade), o indexante continuava por ler; com o prompt a
dizer onde estão o indexante, a prestação e as comissões, perdeu também as condições contratadas.

Ficou assim. Os valores que a ficha escreve em frases que a lei fixa leem-se do próprio texto,
sem o modelo (lib/fine.js:lidoDoTexto): o indexante da frase da TAN do período variável, o spread
e a taxa fixa base e contratados, as linhas «Prestação sem/com vendas associadas facultativas» e
as comissões da secção 9. Só da secção 1 à 9, só quando a frase dá um valor sem ambiguidade, e
nunca da frase do cenário de stress («se a taxa de juro subir para…»). O que elas leem passa por
cima do modelo nessas chaves (lib/fine.js:comOTexto) e segue pelo validar como o resto. Com o
spread e a taxa contratados lidos assim, o validar tem o total dos produtos facultativos, e uma
lista que o modelo inventa (0,5 no seguro de vida e no multirriscos, numa ficha sem reduções por
produto) cai para o «conjunto» que a ficha diz. Se o documento é um crédito, continua a decidir o
modelo: sem nada aceite do que ele leu, as frases sozinhas não fazem uma hipoteca (é 422).

Na FINE do Martinho, 5 leituras de 5 deram tudo certo. Nas FINE de prova, as regras leem o
indexante certo e mais nada, e o modelo faz o resto como antes. Uma FINE envenenada pode escrever
estas frases como escreve outra coisa qualquer: dá números, que as gamas e a verificação cruzada
do cliente seguram como os do modelo.

## 2026-11-12 · A leitura da FINE sai do dev, e a política de privacidade di-la (KAN-14)

A leitura da FINE ficou só no dev desde 2026-11-01, à espera de FINE reais. Com a do Martinho a
ler certa em 5 leituras de 5 (o KAN-15), perguntou-se se se preparava a promoção. Escolheu «Sim,
preparar já», em vez de esperar por mais fichas de outros bancos.

Ficou assim. A rota responde em produção como no dev, com o limite de 5 leituras por conta e por
dia (que o dev.rendorium.com não tem) e o mesmo teto global. O botão aparece com sessão a quem
edita a casa (fine.js:finePodeLer), em qualquer ambiente. O Workers AI já estava ligado à
produção no [ai] do wrangler.toml. A política de privacidade diz o tratamento no ponto 4 (só a
pedido, um modelo do Workers AI da Cloudflare, nem o texto nem a resposta guardados, o PDF só como
anexo da hipoteca) e no ponto 5 (a Cloudflare também faz essa leitura). Por ser uma mudança de
substância, a versão dos documentos subiu nos dois lados (web/legal.js e lib/http.js), e toda a
gente aceita de novo ao abrir a app depois do «promove». Não se diz nada sobre o que a Cloudflare
faz com os dados além disto, porque não se verificou daqui. A mínima continua a 58, acima dos 53
que a FINE pedia.

## 2026-11-12 · A Declaração chega a produção

O Martinho pediu «Ativa o IRS para toda a gente». Saiu o soDev do fisco no catálogo
(servicos.js:SERVICOS), e por isso a Declaração passa a existir em produção para todas as contas
com o serviço ligado (ausência na user_services = ligado), como os outros serviços. O mecanismo do
soDev fica, sem nenhum serviço a usá-lo. As novidades da v68 anunciam-na; as secções soDev das
versões antigas continuam escondidas em produção, porque falam de mudanças pequenas a uma página que
quem chega agora não viu antes. A montra não muda: continua a mostrar o IRS só como o guia, sem
prometer a Declaração (testes/landing.test.js:promessasDoIrs), até o Martinho decidir mostrá-la. A
mínima fica a 58: um aparelho na v67 só vê a Declaração quando atualizar.

## 2026-11-12 · A Declaração na montra, no quarto ecrã

Com a Declaração em produção, o Martinho pediu «Integra a declaração na montra». Ficou um quarto
ecrã a seguir aos Planeados (landing.js:ECRAS, id irs), igual aos outros três: o texto de um lado e
o telemóvel do outro, com o separador IRS · Anexo F (o cartão «A tratar antes de entregar» e o
quadro 4.1 com as rendas e o imposto estimado de cada imóvel). Os números saem do mesmo portefólio
(landing.js:quadroDaMontra): as rendas somam a receita do hero, e os gastos são o condomínio e o
IMI que os Planeados mostram. O título e a descrição da montra ficam sem o IRS, para não competirem
com o guia na pesquisa. A guarda testes/landing.test.js:promessasDoIrs deixou de proibir o IRS e o
Anexo F e passou a proibir o que a app não faz: declarar, entregar, submeter ou enviar por ti, a AT
e o Modelo 2.

## 2026-11-13 · A Análise com abas, e a casca do telemóvel

A Avaliação, as Projeções e o IRS · Anexo F eram três ecrãs soltos no telemóvel (o ticket de QA do
KAN-120: «deveriam estar organizados por abas como os outros grupos de menus»). A Análise passou a
ser uma área (navegacao.js:AREAS), com as abas, o carrossel, o nome no cabeçalho e a memória do
último separador das Casas e do Dinheiro. Continua fora da barra de baixo, que fica com quatro
destinos (a decisão de 2026-10): abre-se pela gaveta. A aba do IRS leva o rótulo inteiro, porque as
três cabem aos 360px.

No KAN-22 o Martinho decidiu, sobre as maquetes, o subtítulo no telemóvel por baixo do nome da área
(a opção A, no cabeçalho, e não por baixo das abas), com o estado dos Contratos («4 em vigor · 1 a
acabar») no lugar da descrição; a faixa sem rede com «— sobem quando houver rede» (continua a só
existir sem ligação); e, depois da auditoria dos rodapés, o «Fechar» sozinho azul em todas as
janelas, quando a sugestão era o branco da ficha. O ecrã «Palavra-passe nova» fica com os botões
dentro do cartão: é uma página de entrada, fora da app. O título da área no cabeçalho e os botões
dos formulários no fundo ficam como estavam.

## 2026-11-13 · A montra muda de foco: as rendas organizadas e o IRS preparado (KAN-123)

Num ticket de QA, o Martinho pediu para passar o foco da montra de «Nenhuma renda te passa
despercebida» para organizar as rendas e o portefólio, e preparar o IRS. Dos três títulos
propostos escolheu o primeiro, com uma palavra dele: «As rendas organizadas e o IRS preparado.»
O subtítulo diz o como: «Imóveis, contratos, rendas e despesas num só sítio. Cada pagamento fica
planeado e, quando chega a altura, o Anexo F já está resumido.» Com a Declaração em produção, o
IRS deixou de ser só o guia e passou a ser uma das razões fortes para usar a app.

Muda também a decisão de 2026-11-12 sobre os metadados: a descrição e o og:title passam a levar o
IRS (landing.js:DESCRICAO, landing.js:TITULO_PARTILHA), e o title fica «Rendorium — gestão de
arrendamento para senhorios», para a pesquisa pelo IRS continuar a chegar ao guia. A imagem de
partilha volta a tirar-se do topo novo. A guarda testes/landing.test.js:promessasDoIrs não muda:
«preparado» e «resumido» dizem o que a app faz, e quem declara continua a ser a pessoa. A frase
antiga fica nas boas-vindas da app, que são outra coisa.

## 2026-11-13 · Os movimentos aceitam anexos: a fatura fica junto da despesa (KAN-122)

O ticket de QA 209e937f: «Os movimentos devem poder aceitar ficheiros. Imagens ou PDF. É
recomendado inserir uma fatura nas despesas dedutíveis.» A fatura de uma despesa dedutível é o que
as Finanças pedem se quiserem ver a despesa, e o sítio dela é o próprio movimento. Os contratos, as
fichas das pessoas e as hipotecas já aceitavam anexos; os movimentos não tinham onde os juntar.

O Martinho respondeu a duas perguntas. A recomendação é só uma dica no formulário, numa despesa que
entra no Anexo F: sem pontos «A tratar» no IRS nem selos na lista dos Movimentos. E os movimentos
divididos por vários imóveis (um grupo, «Todos os imóveis») também aceitam anexos: o anexo vai com
o movimento inteiro, quem o carregou vê-o sempre, e um comproprietário vê-o se partilhar o imóvel
a que ficou preso.

Ficou assim. O formulário tem o grupo «Anexos» antes dos Comentários, em todos os tipos, nos
divididos e no confirmar de um planeado, com o bloco de ficheiros do contrato a aceitar imagens e
PDF (movimento.js:txAnexosSect). A dica pede a fatura quando a coluna do Anexo F da despesa conta
(movimento.js:txDicaDosAnexos), e é neutra no resto. Os modelos e os planeados não têm anexos: uma
fatura é de um movimento, e não de um molde. A ficha lista os anexos, e tocar abre cada um
(movimento.js:txAnexosDaFicha). Cada parte de um lote leva a mesma lista. O servidor não mudou: já
prendia a uma casa os anexos que um registo refere (worker/src/files.js:linkFiles).

Num dividido, o anexo fica preso à casa da última parte pela ordem dos imóveis, e não à da
primeira, como se supôs ao começar. O servidor prende-o a cada parte que grava, e as partes sobem
pela ordem dos imóveis (cloud/nucleo.js:exportEntities), por isso fica a última. O cliente diz a
mesma casa ao subir o ficheiro (cloud/anexos.js:casaDoMovimento). Se dissesse a primeira, o
reenvio de cada sessão mudava o anexo de casa, e a gravação seguinte do lote devolvia-o à última.
Mediu-se contra o servidor de teste (testes/movimentos-anexos.test.js). Um movimento sem imóvel
não tem casa: o anexo fica solto, e só quem o carregou o vê.

Duas armadilhas tinham de ficar fechadas antes de se poder juntar um ficheiro. A arrumação do
arranque apaga do aparelho o que não está na lista do que deve existir, e essa lista não conhecia
os movimentos (web/app/anexos.js:allFileMetas). Aplicar um modelo a um movimento aberto trocava o
movimento do formulário inteiro e largava-lhe os anexos (planeados.js:applyTemplate). Apagar um
movimento, um lote ou os marcados na seleção leva os ficheiros quando o Anular expira, como num
contrato, e só os que nenhum registo ainda refere (web/app/anexos.js:apagarAnexosSemRegisto).

## 2026-11-14 · As rendas antigas de um contrato terminado, e o valor de cada mês (KAN-131, KAN-132, KAN-133)

Três tickets de QA do Martinho na ficha de um contrato. Um contrato adicionado já terminado não
tinha como registar as rendas dele de uma vez: a janela «Preencher N períodos» vive de um planeado,
e um contrato terminado não ganha planeado (planeados.js:syncContractRec só os quer vivos). E a
janela registava tudo ao valor atual, sem lugar para um aumento ou um mês diferente.

O Martinho escolheu: a oferta abre sozinha ao adicionar um contrato já terminado, uma vez, e fica
na ficha um botão enquanto faltarem rendas; e um valor por mês, numa lista, em vez de um campo para
todos. O plano de um contrato terminado é o que ele teria, sem ir para db.recurring
(planeados.js:ctPlanoTerminado): assim as mesmas datasEmFalta, jaRegistado e recTx servem, e não há
planeado fantasma a sincronizar nem a aparecer nos Planeados. A oferta automática de um terminado
basta com uma renda em falta, porque não há Confirmar que a registe. Um valor vazio deixa esse mês
por registar: é o mês que não foi pago.

O aviso do Modelo 2 dizia o que fazer mas não levava lá; ganhou «Ver na ficha», que rola até ao
cartão «Perante a AT». O da comunicação de fevereiro também, porque o «Marcar como comunicada» vive
no mesmo cartão. O da cessação não: o cartão não tem nada sobre ela.

## 2026-11-14 · As secções das tarefas passam a ser pastas (KAN-136, KAN-135)

Dois tickets de QA do Martinho na janela das tarefas de um imóvel: as secções deviam ser como
diretorias, umas dentro das outras, com o caminho escrito com «/»; e, a arrastar uma tarefa,
parar uns instantes no nome de uma secção recolhida devia abri-la.

O Martinho escolheu a árvore indentada (a subsecção dentro da mãe, recuada, com a sua seta), o
caminho com «/» ao criar e ao mudar o nome, o «Mover secção» no ⋯ e também o arrasto pela pega do
cabeçalho, e a conta da mãe a somar tudo o que tem dentro. Cada secção guarda só a mãe (pai) e a
ordem entre irmãs continua a ser a do array: não há campo de caminho para manter certo quando uma
secção muda de nome ou de sítio, e a fusão a três da casa funde o pai campo a campo, como o nome.
Duas fusões podem cruzar dois «mover» e fechar um ciclo; o normTarefas desfaz-o na primeira
secção do ciclo, que vai para o topo, em vez de a perder.

O caminho é sempre a partir do topo, e o «Mudar o nome» abre com o caminho inteiro: assim tirar o
prefixo leva a secção para o topo, e não há caminho relativo a adivinhar. Um caminho que já é de
outra secção recusa, em vez de fundir duas secções sem se ver. Largar uma secção no nome de outra
põe-na em 1.º lugar, como uma tarefa. A secção agarrada levanta-se recolhida: uma mãe com vinte
tarefas a flutuar tapava a lista toda.

A secção aberta por parar em cima fica aberta, como se se tivesse tocado no cabeçalho: largada lá
dentro, a tarefa vê-se onde ficou, e fechar outra vez era voltar a esconder o que se acabou de
mover. 600 ms chegam para não abrir as que se atravessam a caminho de outra.

Uma versão antiga da app normaliza as secções sem o pai e achataria a árvore ao gravar a casa;
por isso a versão mínima sobe para a desta mudança.

## 2026-11-14 · Sem zoom na app, e as rendas antigas de um contrato em vigor (pedidos)

Três pedidos da mesma pessoa, de um iPhone, na produção (v68), aceites pelo Martinho com
alterações.

Dois eram o mesmo problema: ao escrever um pedido na Ajuda a página ficava ampliada e, depois de
enviar, «torta». Os campos da app têm 15px, e o Safari do iOS amplia a página ao focar um campo com
letra abaixo de 16px e não volta atrás sozinho. Acontecia em todos os campos, a Ajuda foi só onde
se notou. O Martinho decidiu ir mais longe do que tirar o zoom automático: «Não deve ser possível
fazer zoom». Sabe-se o preço — quem vê mal perde a pinça —, e por isso a regra fica só na app; a
montra, os guias e os documentos legais, que são para ler, continuam a deixar ampliar. Subir a
letra dos campos para 16px também tirava o zoom automático, mas mudava o desenho de todos os
formulários e não tirava a pinça. O iOS ignora o user-scalable=no desde o 10 (acessibilidade), por
isso a pinça trava-se nos gesturestart/gesturechange do WebKit; um touchmove não passivo no window
também a travava, mas atrasava o scroll em todos os aparelhos, e ficou de fora. O back office usa o
mesmo estilos.css e perde só o duplo toque.

O terceiro: «Contrato antigo. Não se encontra o cartão para preencher automaticamente as rendas
antigas.» A janela «Preencher N períodos» abre-se sozinha uma vez ao adicionar um contrato com
rendas para trás; depois disso o único caminho era o ⋯ de uma linha por confirmar em Planeados — e
o planeado de um contrato novo arranca no mês corrente, por isso até ao dia da renda nem essa linha
há. Os terminados já tinham o botão «Registar as N rendas em falta» na ficha (KAN-132); passa a
haver o mesmo nos em vigor, a abrir a janela do planeado (com o «Começar a partir de hoje» a quem o
pode). Num em vigor só com duas ou mais: uma só é a renda do mês, que o «Registar renda» do mesmo
cartão já regista.

## 2026-11-15 · Comentar devolve a A fazer, e um toque a meio da saída de uma janela não carrega na de baixo (KAN-140)
O Martinho, num ticket de QA: «Quando comentei um ticket e voltou para auto tests (em vez de auto tests
deve ir para A Fazer) quis fechar o modal e pergunta-me se quero fechar e diz que vou perder coisas
guardadas.» São duas coisas.

A primeira muda as regras de 2026-11-11 (KAN-107) e de 2026-11-12 (KAN-116). Auto Tests é a marca de
quem pegou no cartão (o comecar do qa.mjs e do kanban.mjs); um comentário não é pegar, é pedir. Por
isso comentar um ticket de QA leva-o a A fazer (lib/kanban.js:colunaDoComentarioQa), e o comentário de
uma pessoa num cartão em Human Tests também (lib/kanban.js:colunaDepoisDoComentario) — perguntado, o
Martinho escolheu as duas. Um ticket que já está na fila (A fazer ou Auto Tests) fica onde está: quem
já pegou nele não o perde, e o comentário aparece como por responder.

A segunda: com a janela das Tarefas por guardar por baixo da pílula, o X do ticket abria o «Sair sem
guardar?» com o ticket ainda à vista. Reproduzido com três toques seguidos no X (.unlazy/qa-modal-por-
baixo/reproduzir.mjs): enquanto o ticket sai do ecrã (200 ms), a lista já é a de cima e o X dela está
no mesmo sítio, por isso o segundo toque fechava a lista e o terceiro chegava às Tarefas. Até ao fim
da saída, os cliques de um dedo ou de um rato engolem-se (componentes.js:cliqueASair); o teclado, o
«voltar» e a automação passam. Vale para todas as janelas, não só as do QA: a cascata era a mesma em
qualquer pilha.

## 2026-11-15 · A secção aberta pelo arrasto volta a fechar se nada lá cair (KAN-135)

O Martinho reabriu o KAN-135: a secção recolhida que abre ao parar em cima dela, a arrastar, ficava
aberta mesmo quando a tarefa acabava largada noutro sítio. Agora o arrasto lembra-se das secções que
abriu e, no fim do gesto, fecha as que não contêm o sítio onde caiu; a secção onde se largou (e as
mães dela) fica aberta, porque lá dentro vê-se o que se acabou de mover. Fecha-se no fim e não ao
sair do nome a meio do arrasto: fechar a meio encolhia a lista debaixo do dedo e mudava o alvo. O Esc
e o pointercancel fecham todas as que o arrasto abriu; as que já estavam abertas não se tocam.

## 2026-11-16 · Os cartões dos pedidos entram nas regras de Human Tests, e o back office sem zoom (KAN-137, KAN-138)
O KAN-140 fez o comentário de uma pessoa num cartão em Human Tests devolvê-lo a A fazer, e o KAN-117 pôs
no cartão aberto a barra com o Aceitar e o Comentar. As duas regras deixavam de fora os cartões de
pedidos, porque «a coluna deles segue o pedido, que se decide nos Pedidos». Desde 2026-11-15, porém, o
cartão de um pedido da produção vai a Human Tests à mão quando a correção está no dev, e o Martinho
testa-o no quadro como os outros. Comentou o KAN-137 e o cartão ficou em Human Tests: «Este ticket não
passou para a fazer quando comentei. Porquê?». No KAN-138: «Todos os tickets deve ter a opção de
aceitar que passa para concluído».

A exceção sai (lib/kanban.js:colunaDepoisDoComentario; os botões de um cartão de um pedido, desde o KAN-541: equipa-kanban.js:kbRodapeDoPedidoHtml). Aceitar e
comentar só mexem no cartão: o pedido decide-se, responde-se e fecha-se nos Pedidos, depois do
promove. A sincronização só mexe num cartão de pedido quando o estado do pedido muda, e nunca o tira
de Concluído a não ser quando o pedido reabre: um cartão aceite fica em Concluído quando, depois do
promove, o pedido ganha a resposta proposta ou fecha (preso em testes/kanban-servidor.test.js).

E «O backoffice deve ser igual»: as páginas do /equipa (equipa-vista.js:pagina) e a Documentação
(docs-vista.js) têm o viewport da app (maximum-scale=1,user-scalable=no), o touch-action:manipulation
no html e a pinça do iOS travada no guião (equipa-guiao.js:travarZoom). Os campos ficam com o tamanho
que têm, como na app: é o maximum-scale=1 que tira ao iPhone o zoom ao tocar num campo. O ecrã de
entrada sem sessão não carrega guião, e lá só a pinça do iOS fica por travar.

## 2026-11-16 · Confirmar um planeado regista o movimento no dia em que se confirma (KAN-141)
O movimento que nasce de confirmar um planeado tinha a data prevista (r.next). Num planeado em atraso
essa data já passou: a renda de outubro confirmada a 15 de novembro ficava com 1 de outubro, como se o
dinheiro tivesse entrado nesse dia. O Martinho pediu (ticket de QA e8ec9555) que tenha a data do dia em
que se confirma, para todos os planeados. Perguntado, escolheu também que o «Rever» abra com a data de
hoje (editável) e que o «Preencher N em falta» mantenha a data de cada mês, porque são estimativas de
meses passados lançadas de uma vez.

O mês previsto vai no periodo (o «Mês a que respeita», planeados.js:recPeriodo). Sem ele, a data de hoje
fazia da renda de outubro a de novembro: o rendaJaLancada via novembro lançado e o cursor saltava-o.
Numa despesa ou numa prestação o problema era o mesmo pelo jaRegistado, que lia o mês da data: a
despesa de setembro confirmada em novembro dava novembro por registado, e o «Preencher N em falta»
deixava de o pedir. Por isso todos os confirmados guardam o mês previsto, e o jaRegistado lê o periodo
antes da data. O IRS só o lê nas rendas (fisco.js, os anos anteriores do Anexo F), onde uma renda de
dezembro confirmada em janeiro entra no ano em que o dinheiro entrou, marcada como de um ano anterior.

Rejeitado: exceções para a prestação e a despesa (o pedido é para todos os planeados), e pôr o periodo
dentro do recTx (o fillCriar partilha-o e passa a data de cada mês).

## 2026-11-17 · A pinça trava-se no próprio toque: o Samsung Internet passa por cima do viewport (KAN-137)
Depois do 27357fa, o Martinho comentou o KAN-137: «Estou a conseguir fazer zoom no tlm». Foi no back
office, com os dedos a afastar, no Samsung Internet; na app não, porque no telemóvel dele a app é a APK,
um WebView com o zoom desligado (setSupportZoom(false)). O user-scalable=no é um pedido que o browser
pode ignorar: o Samsung Internet com o «Zoom manual» e o Chrome com o «Forçar zoom» ampliam qualquer
página, e o touch-action:manipulation do html deixava a pinça (é pan-x pan-y pinch-zoom).

O que segura a pinça em qualquer browser é cancelar o próprio toque: um touchmove com dois ou mais dedos
com preventDefault nunca chega a gesto. O travarZoom (arranque.js, equipa-guiao.js e o do GUIAO_DOCS)
pendura esse ouvinte fora do iOS, onde os eventos de gesto do WebKit já chegam, e a app também fora da
APK (window.Android). O html passa a touch-action:pan-x pan-y, que tira a pinça ao compositor nos
browsers que o respeitam, sem custo. A prova (.unlazy/zoom-backoffice/prova.mjs, fora do git) mostra os
toques de dois dedos cancelados e o de um dedo a passar.

Isto muda a decisão de 2026-11-14 «nada de touchmove não passivo»: o ouvinte não passivo faz o primeiro
touchmove de cada toque esperar pela linha principal antes de a rolagem começar (depois de começar, o
browser já não espera). Aceita-se esse custo onde não há outra forma de cumprir «Não deve ser possível
fazer zoom»; no iOS e na APK, onde há, não se paga.

Rejeitado: o touch-action:none no html (travava também a rolagem da página) e pendurar o ouvinte só
quando o segundo dedo pousa (o browser decide se um toque espera pela página quando o primeiro dedo
pousa, e um ouvinte novo a meio já não conta).

## 2026-11-17 · A vaga 1 da auditoria ao IRS: dados, motor, versões, termos, guia e a Declaração (KAN-126)
A auditoria de 2026-11-13 (KAN-124) achou 125 defeitos confirmados no IRS da app. A vaga 1 corrige os que não precisam
dos formulários novos (esses são das vagas 2 a 4). As decisões que ficam:

- **Os termos** têm a cláusula do IRS que o Martinho aprovou, palavra por palavra, no §2 a seguir às minutas: o resumo
  é um apoio ao preenchimento, o imposto é uma estimativa, quem declara é a pessoa. A versão dos documentos passa de
  2026-11-12 a 2026-11-17 nos dois lados (legal.js:VERSION, http.js:TERMS_VERSION): toda a gente aceita de novo depois
  do promove. O aviso curto (irs.js:IRS_AVISO) vai em todas as saídas da Declaração e no guia.
- **A Declaração requer os Contratos e os Movimentos** (D57): sem eles o quadro ficava vazio e as rendas iam a «sem
  contrato». Uma conta que os tenha desligados perde a Declaração no promove.
- **Na Declaração a taxa é a da lei do ano** (Q9/D17, art. 72.º); a escrita no contrato fica como nota e aviso, e
  continua a mandar fora da Declaração (as projeções, a renda líquida).
- **As renovações dos dois regimes contam-se pelo OC 20217/2020** (Q1/D40): cada uma a partir da taxa do período
  anterior, com o limite global de 10 pontos, nunca pior do que a do seu escalão e nunca acima da anterior. Substitui
  a leitura «renovações de igual duração» de 2026-10-08. Uma renovação que vem de um período sem redução (2019 a 23 %
  renovado por 5 anos; 3 anos a 25 % renovado por 5) fica com a taxa do escalão da renovação, 15 % (o Martinho, a
  2026-11-17: «15 %, o do escalão»). O bónus do n.º 24 não entra na cadeia.
  *Nota de 2026-11-23:* na renovação que atravessa a mudança de regime (um contrato do regime de 2019 renovado
  depois de 7/10/2023), o «15 %, o do escalão» fica substituído pelos 13 % do OC 20268/2024, ponto 8 (D1, N028):
  ver a entrada de 2026-11-23.
- **O n.º 24 do art. 72.º vale desde 7/10/2023** (Lei 56/2023), e não desde 1/1/2024 — corrige a de 2026-10-12.
- **A dispensa dos recibos usa o IAS do ano das rendas** (o folheto do Modelo 44 e a FAQ 5929; a FAQ 5937 diz o do ano
  da dispensa — fica INCERTO, com o limite mais baixo).
- **As categorias que o IRS lê têm um identificador fixo** (Q6/D19): o nome muda à vontade. Uma categoria renomeada
  antes da migração fica sem id, porque não se adivinha.
- **Na dúvida, a app não deduz**: o que não tem regra, e o que depende do caso (os seguros, a água e luz, a caldeira,
  os serviços profissionais, «Outros»), fica «a confirmar» e só conta depois de a pessoa escolher a coluna. O AIMI
  nunca é gasto (D66).
- **O papel das receitas**: «Reembolsos › Condomínio» sem contrato abate ao gasto do condomínio, sem aviso (Q7: «não
  faz sentido ser o inquilino a pagar renda sendo que é um reembolso do condomínio»); com contrato é renda. O «Fora
  dos totais» só se ignora dentro das Rendas: fora delas, uma receita excluída fica fora. Nas despesas, o IMI, o selo
  e as Devoluções ao inquilino contam mesmo fora dos totais.
- **O imposto estimado é titular a titular** (CIRS art. 55.º): a perda de um titular nunca abate às rendas do outro,
  e nenhuma linha tem imposto negativo. A falta a pagar do KPI e do PDF já conta com o abate estimado do AIMI.
- **A regularização do n.º 20** (D10, vaga 2) segue a lei: a taxa da duração efetivamente decorrida do período em que
  o contrato acabou (irs.js:irsTaxaDecorrida), e não «taxa base menos a da linha», que o plano dizia.
- **As quotas com data**: uma proposta leva os comproprietários sem conta e o dia em que muda (migração 0030); o dia
  é o de Lisboa; a soma acerta-se na última quota (0,05 pontos por percentagem); com um dono só aplica-se logo. Uma
  data para trás corta os períodos seguintes (é o que deixa corrigir uma data errada); sem data, confirmar os de fora
  vale também para trás, nos períodos por confirmar; passar de «por confirmar» a «não há outros» não abre período; na
  purga, a quota de quem apaga a conta sai, com histórico. Sair, apagar a conta, deixar de partilhar e tirar a casa
  de um grupo fecham o período, e a proposta pendente cai. Substitui o «Quotas por data ficam para outra vez» de
  2026-10-22.
- **As migrações das definições sobem uma vez à nuvem** (nucleo.js:definicoesDaBase): sem isso, a escolha de
  propósito de uma pessoa numa chave migrada voltava a «a confirmar» na leitura seguinte. Uma conta sem as marcas no
  servidor envia as definições uma vez, mesmo sem nenhum valor mudado.
- **As isenções do 6H (rendas antigas) e do 6F (ex-alojamento local)** estão nas versões, mas o formulário do contrato
  só as oferece quando chegarem as perguntas que as confirmam, na vaga 3 (o Martinho, 2026-11-17: «Esconder até à
  vaga 3»).
- **O guia** segue a AT na caução (OC 20256) e diz as rendas isentas, os quadros 4.4/5/6D/6F/6H, o prazo do 8B, a quem
  é o Modelo 44 e os limites do n.º 23 desde a Portaria 454/2026/1; a montra estima à taxa do ano; sem ressalva no
  hero (Q8). Ficam para o Martinho rever antes do promove: o texto novo do guia, as regiões autónomas no limite dos
  2 300 € (D109) e se um contrato de 2024 a agosto de 2026 se mede, nas rendas de 2026, pela tabela antiga ou pela
  nova (D78).
- **Iguais à omissão do plano** (o Martinho, 2026-11-17): várias frações por contrato não se suportam (Q3: a falta e a
  frase); sem as letras F e D/DG (Q4: a nota); sem regras de 2023 e 2024 (Q5: o aviso vermelho); imóvel no
  estrangeiro sem estimativa (Q12); o n.º 24 com a renda de hoje (Q2).

Por decidir (vaga 2): quem envia a migração das comunicações (c.fisco.comunicacoesV) de um contrato partilhado, que
hoje não sobe à nuvem; e remover uma categoria com id.

## 2026-11-17 · A vaga 2 da auditoria ao IRS: o fim dos contratos, os prazos da AT, a situação de cada ano e o reporte (KAN-127)
A vaga 2 corrige os defeitos que pediam os formulários e os ecrãs: o contrato, os prazos, os planeados, os
movimentos, os inquilinos, o imóvel, as Definições, os titulares, o resumo, os avisos, a situação do ano e a
exportação. As duas perguntas que a vaga 1 deixou «por decidir» decidiu-as o Martinho a 2026-11-17, com a
recomendação:

- **As categorias que o IRS lê não se removem** (as de dados.js:CATS_DO_IRS com id, e as subcategorias com id): o
  «Remover» não aparece nelas, e uma nota diz «O IRS usa esta categoria: podes mudar-lhe o nome»
  (definicoes.js:menuDaCategoria, definicoes.js:catDoIrs). Removida, a Declaração perdia as rendas ou o IMI sem
  aviso; com outro nome continua a reconhecê-las, porque o id segue o nome (definicoes.js:moverEscolhas). Rejeitado:
  remover com a confirmação a dizer o que o IRS deixa de reconhecer.
- **A migração das comunicações de um contrato sobe com a primeira alteração dele** (nucleo.js:comunicacoesPorMigrar):
  a base de um contrato que o servidor ainda não tem migrado fica com as comunicações de antes da migração, e o
  primeiro envio dele — só quando muda — leva as chaves novas e a marca. Sem isto, desmarcar ou mudar a data de uma
  comunicação migrada voltava atrás na leitura seguinte. Rejeitado: subir logo a seguir à leitura, como as
  definições, que escrevia em todos os contratos antigos de todas as contas, com autor, data e linhas de histórico
  que ninguém fez, quando cada aparelho já migra igual ao ler (dados.js:migrarComunicacoes é determinística e
  idempotente). Fica o limite das definições: um aparelho que leu antes de outro desmarcar e altera o mesmo contrato
  dentro de um minuto ainda repõe a comunicação.

O porquê do resto:

- **O termo e o dia em que acabou são duas datas** (D02/D39): o «Terminar» grava fisco.cessacao e nunca o c.end
  (contrato.js:ctTerminar). A alternativa, c.end = o mais cedo dos dois, mudava o escalão da redução dos anos já
  entregues. Pela mesma razão o «Reativar» deixou de apagar o fim (D14): limpa a cessação, e com o termo passado é
  uma renovação. O motivo é o código do impresso (D09), porque é o que o quadro 10 pede e o que decide a
  regularização do n.º 20; é obrigatório só num contrato declarado. Os contratos terminados à moda antiga, sem o
  dia, não se migram (não se distinguem de um fim escrito): a Declaração pede-lhes o dia
  (fisco-avisos.js:fiscoAvSemCessacao).
- **A regularização do n.º 20** (D10) segue a lei: a taxa da duração efetivamente decorrida, só no período em que o
  contrato acabou, estimada sem os juros compensatórios, e acresce à falta a pagar do ano da cessação, na página e
  nas exportações (fisco-resumo.js:fiscoRegularizacoes, fisco.js:fiscoRegularizacao).
- **A comunicação da duração é por período, e não por ano** (D01/D12/D35; Portaria 110/2019, FAQ 5936): só assim o
  aviso da Declaração pode existir sem acender em todos os contratos a partir do 2.º ano. A janela de marcar deixou
  de propor o dia do prazo: passava por um dia que a pessoa sabia e respondia SIM no 4.2A a uma comunicação fora de
  prazo. Um período que acabou antes do ano anterior já não avisa (não pesa em nenhuma declaração por entregar), para
  quem regista contratos antigos não ver uma fila de prazos de 2020.
- **Os prazos da AT pela lei** (D02/D44/D45/D46/D82/D83/D85/D91): a cessação comunica-se quando acontece (CIS art.
  60.º), e um contrato ativo com o termo passado renovou-se (CC art. 1096.º); a oposição segue o art. 1097.º n.os 1
  e 3, pela duração do período; o recibo é de quitação e passa-se no dia em que se recebe (CIRS art. 115.º); a
  atualização legal da renda não se comunica (FAQ 5005); o Modelo 2 só existe desde 1/4/2015; a caução pede recibo
  (OC 20256, a decisão D03); a dispensa e o Modelo 44 são de cada ano. O aviso do IHRU fica depois do prazo, porque
  é o único sítio onde se grava o dia do envio. As chaves dos recibos mudaram de forma: um recibo silenciado antes
  volta uma vez.
- **Confirmar uma renda de outro ano pergunta o dia em que entrou** (D22): a renda conta no ano em que se recebe, e o
  KAN-141 (2026-11-16) pôs a data de hoje em todos os confirmados — certa no mesmo ano, mas a renda de dezembro
  confirmada a 5 de janeiro pode ter entrado a 30 de dezembro. Só nas rendas (planeados.js:recPedeODia). Rejeitado:
  abrir o formulário inteiro do movimento (a data vinha escrita com a de hoje e o Guardar confirmava-a sem a ler, e o
  «Pede atenção» abria por cima dele), e um dia já escrito na folha, pela mesma razão. O «Rever» continua a abrir o
  formulário com a data de hoje.
- **O mês a que respeita vem do planeado, e não da data** (D54; movimento.js:txSugereMesDaRenda): a renda de dezembro
  paga em janeiro saía como a de janeiro e perdia o quadro 8. Risco aceite: um planeado deixado por confirmar há
  meses faz cada renda à mão sugerir esse mês; a dica diz de onde veio. A sugestão do contrato e da categoria
  desfaz-se com o montante mudado (D05): uma caução escrita à mão não pode ficar Renda mensal, que marcava o mês do
  planeado como pago.
- **O planeado da renda guarda o que entra** (D23; planeados.js:recRendaComRetencao): a retenção acompanha a renda na
  mesma proporção porque é uma taxa da renda; um montante igual à renda inteira, com a retenção por cima, contava-a
  duas vezes.
- **Um contrato com rendas depois do termo continua** (D15): renovou-se sozinho (CC art. 1096.º), e o planeado da
  renda fica sem fim; o resumo dá-lhe a taxa base nesses meses e conta os gastos (fisco-resumo.js:fiscoFimDaVida),
  em vez de cortar no termo. O planeado só volta quando há uma renda registada depois do termo; manter o de todos
  os contratos ativos com o termo passado seria outra decisão.
- **Os donos fora da app e as quotas escrevem-se em % da casa toda** (D08/D29/D93): é o que está na escritura; o
  servidor continua a guardar as quotas entre as contas (os Saldos não mudam) e a conversão faz-se na janela.
  Confirmar os de fora pela primeira vez não pede dia (vale para trás): o irmão que herdou a meias não entrou na casa
  no dia em que alguém o escreveu. As quotas já não se normalizam em silêncio: 25/25/25 sem a quarta herdeira
  recusa-se.
- **A maior quota do ano decide se a casa entra** (D29; fisco-titulares.js:fiscoQuotaNoAno): quem vendeu a quota em
  julho declara as rendas de janeiro a junho. Por inteiro, sem saber quem declara, a parte dos de fora não entra.
- **O imóvel vendido** (D33): os «anos por entregar» são o corrente e o anterior até 30 de junho (as declarações de
  substituição de anos mais antigos não avisam); num vendido o «Novo contrato» sai da ficha e o «Registar despesa»
  fica, porque o IMI do ano da venda chega depois. Os planeados param no dia da venda sem se apagar nada, para o
  «Desfazer venda» os devolver; o condutor estendeu o corte à grelha da agenda (calendario.js:calPlaneados).
- **Em conjunta entra o cônjuge escolhido, não a letra** (D30): «todos os de letra diferente da minha» punha na
  conjunta os irmãos e os sócios com casas partilhadas, porque a letra por omissão é A. As letras são a posição no
  Rosto. Quem usou o contorno de antes (eu B e o cônjuge B, nos campos de topo) perde o cônjuge até o escolher; a
  falta «conjunta sem o cônjuge escolhido» di-lo.
- **A situação grava-se por ano** (D91/D111): é a do último dia do ano (CIRS art. 13.º) e a conjunta opta-se ano a
  ano (art. 59.º); os campos de topo ficam só como o ano de omissão, porque reescrevê-los refazia as declarações já
  entregues. Saíram o fiscoSetIrs e o fiscoSetTitular, que gravavam no topo, para o
  fisco.js:fiscoSetSituacao; o cartão chama-se «A tua
  situação fiscal em AAAA», e uma situação herdada diz de que ano vem.
- **O AIMI é pessoal** (D32; CIMI art. 135.º-C): multiplicá-lo pela quota de um imóvel dava metade ao que pagou e
  metade ao que não pagou. **A afetação decide o quadro 9, e não a finalidade do contrato** (D71): é a classificação
  da matriz que o CIMI art. 135.º-B n.º 2 usa; uma loja sem afetação escrita fica, e diz-se.
- **O prejuízo dos anos anteriores abate ao imposto estimado** (Q10/D73, a decisão do Martinho de 2026-11-17): com
  o que a app sabe, titular a titular, seis anos para trás (CIRS art. 55.º n.º 1 b)), com um aviso do que pode faltar
  — imóveis fora da app, anos sem registos, os 36 meses do n.º 8, que só se sabem depois. Os totais dos quadros não
  mudam; o KPI, a falta a pagar e as exportações usam o imposto depois do abate. Substitui a linha «só informação»
  do plano.
- **O que não se sabe, diz-se, e não se decide** (D12/D47): a app não tira a redução por um 4.2C em «Não sei» nem
  muda a natureza de um inquilino empresa; aponta o que falta. A pergunta do inquilino empresa
  (fisco.empresaHabitacao) era da vaga 3 e veio para esta (contrato.js:ctEmpresaVisivel, contrato.js:ctResponderEmpresa):
  sem ela, a falta acendia e não havia onde a calar. O selo da compra calava o aviso do selo do contrato (D27).
- **As exportações dizem o mesmo que a página**: o reducao_4_2b do CSV passou a dizer «o 4.2B preenche-se» (era «a
  taxa desceu», que escondia o 4.2B dos contratos já no mínimo — D36); a descida fica no taxa_desceu_4_2b. As
  colunas novas vão sempre depois das antigas. O CSV do Anexo F das Definições é o da Declaração (D75): o
  exportarSoMeu tirava o imóvel do cônjuge partilhado como colaboração, e o CSV ficava com menos linhas do que a
  página.
- **As Projeções explicam, não recalculam** (D100): a projeção não sabe repartir os gastos dedutíveis pelos contratos
  e pelas taxas, por isso o texto diz que o IRS é sobre a renda bruta. Escolher o vazio numa categoria com regra de
  origem grava «a confirmar» (D61): apagar a chave fazia a regra de origem voltar no fillCats seguinte.
- **A versão mínima sobe para 78** (web/avisos.js:VERSAO_MINIMA): o «Terminar» da v77 ainda escrevia por cima do fim
  do contrato (c.end), o que esta vaga proíbe; uma app velha a gravar um contrato estragava o escalão.

Ficam INCERTOS, ditos no código e nos handbacks: a consequência exata de comunicar fora do prazo (a app diz «pode»),
o «outros fins» fora do quadro 9, o 9102 da demonstração antes ou depois da dedução, o NIF do senhorio do quadro 5
só português, os prejuízos de 2022 e antes com a mesma janela, e o recibo devido no dia (a lei não lhe dá prazo).

Ficou decidido o que a entrada da vaga 1 deixava «por decidir (vaga 2)»: as duas decisões acima.

## 2026-11-18 · A vaga 3 da auditoria ao IRS: o bloco fiscal do contrato, as receitas da Declaração, os quadros raros e o guia (KAN-128)
A vaga 3 corrige os defeitos que pediam as perguntas novas do contrato, o papel de cada receita no resumo, os quadros
raros da ronda 2 no motor e nos dados, e o guia. Duas decisões do Martinho de 2026-11-17 mudam o plano:

- **Sem alojamento local na app** (o Martinho: «Esta aplicação é exclusiva para senhorios que fazem arrendamento com
  contratos»). Anula a Q11 (D130 na parte do AL, D131, D132): não há categoria «Alojamento local», nem migração
  catsV=3, nem papel `al` no irs-papeis.js:irsReceitaDe — uma categoria da pessoa com esse nome fica por classificar,
  como as outras —, nem texto do AL no guia. A única menção que fica no guia é a isenção do 6F, que é de
  arrendamento: o imóvel que passou do AL a habitação permanente. O exemplo de uma categoria de receitas nova é
  «Garagem». A parte do D130 sobre as rendas recebidas antes do início do contrato fica para a vaga 4.
- **A caução não conta para o limite dos 2 300 € das rendas moderadas** (o Martinho: «Não deve contar»): o
  irs.js:irsRendaMensalDoTeste soma só as receitas com o papel de renda — também as das Rendas «Fora dos totais» e
  o reembolso do inquilino —, sem a caução, a indemnização (05) e as outras receitas prediais (02). O DL 97/2026,
  art. 3.º, fala da renda; uma caução de dois meses no primeiro mês subia a média do ano e podia passar o limite. No
  resumo a caução continua a ser renda do ano em que se recebe (D03).

O porquê do resto:

- **As isenções com condições que a app não vê só contam com a confirmação da pessoa** (D18, D46): o motor já o
  fazia; o formulário pergunta-o e oferece só as isenções cujas datas servem à celebração. As do 6H e do 6F voltam ao
  formulário com a pergunta delas (era o «Esconder até à vaga 3» da vaga 1). A renda antiga oferece-se a qualquer
  contrato, porque a versão não escreve o dia do RAU (14 ou 18 de novembro de 1990, INCERTO); o 6F junta numa
  pergunta o registo do AL até 31/12/2022 e a inscrição do contrato até 31/12/2024.
- **A pergunta das obras dos 24 meses não exclui o primeiro contrato do imóvel** (D28): é o caso típico do art. 41.º
  n.º 7 (PIV 26713). Até à resposta «Sim», as obras ficam por confirmar e não passam a conservação.
- **As rendas antecipadas e a caução registam-se com o dia em que se receberam** (D56): é o ano do recibo (OC 20256).
  O planeado arranca depois delas, e o «em falta» propunha-as no mês a que respeitam, no ano errado. A caução só se
  propõe com a subcategoria dela na conta: sem ela, ia às rendas sem se saber que é a caução.
- **A Declaração escolhe as receitas pelo papel, e não pelo nome** (D19, D20, D21, D51): renomear as Rendas, ou
  pô-las fora dos totais, tirava rendas do Anexo F. A caução segue a AT (OC 20256, D03). A devolução de uma renda
  nunca é gasto (art. 41.º), nem com a coluna escolhida à mão: abate às rendas. O reembolso do seguro não abate
  sozinho, porque não se sabe a que coluna pertence o gasto.
- **A indemnização (05) e as outras receitas prediais (02) vão à taxa base da finalidade**, sem a redução pela
  duração, as rendas moderadas nem a isenção do contrato: a lei dá-as às rendas do contrato e não diz se valem para
  a indemnização ou a cedência de uso (INCERTO).
- **O quadro 5 vai à taxa base, e a diferença negativa não abate às outras rendas** (D52; art. 41.º n.º 6). Se a AT
  a reporta fica INCERTO. A renda paga ao senhorio estima-se pela renda escrita no imóvel e pelos meses do
  subarrendamento, e não pelas despesas, que podem ter outra categoria.
- **Os 5 % do 6A seguem a PIV 28153** (D117; despacho de 2026-09-25: quem era dono a 6/10/2023, reabilitação iniciada
  entre 2/1/2008 e 6/10/2023), a doutrina mais recente, contra a PIV 23119 (2025: só até às rendas de 2024); o
  benefício leva um aviso da mudança de posição. Os quadros raros (6A, 6B, 6C, 4.3) suportam-se todos, decisão do
  Martinho de 2026-11-13 (D117–D121). O 6C guarda a vigência da lei (até 31/12/2026): sem nova prorrogação, não conta
  em 2027. O 6B pode ter caducado pelo art. 3.º do EBF (INCERTO); descreve-se como as instruções do Anexo F em vigor.
- **O direito real de habitação duradoura guarda-se já, mas só entra no formulário com o 4.3 na Declaração**
  (D120; dados.js:FISCO_FINALIDADES_TODAS): escolhido antes, a linha ia ao 4.1.
- **O código da freguesia tem letras** (D136): a tabela da AT das freguesias repostas em 2025 tem códigos como 0302FE
  (Barcelos, Guimarães), nas uniões e nas repostas. A base guarda-os em maiúsculas; um número perde o zero à
  esquerda e não casa com as uniões dos distritos 01 a 09. Bicos (Odemira) repõe-se a partir de duas uniões: são 303
  linhas e 302 códigos novos.
- **O guia** diz a renda do recibo (antes da retenção, da comissão e de descontos), com a gestora e a obra
  descontada na renda (D112, D113); o que não vai ao Anexo F (a categoria B nos dois casos, os imóveis de fora no
  Anexo J); os 5 % da reabilitação pela PIV 28153, com a mudança de posição; os quadros 4.3, 6A, 6B e 6C; e a
  caderneta atual depois da reposição das freguesias («cerca de 300»: a imprensa disse 302, a tabela tem 303). A
  montra diz «de cada imóvel arrendado». As frases novas ficam para o Martinho verificar antes do promove.
- **A ficha de um movimento diz o recibo eletrónico** nas receitas que o resumo conta nos recibos por emitir — a
  renda, a caução e o reembolso do inquilino de um contrato declarado —: a ficha lia o ehRenda, pelo nome, e o recibo
  da caução que a Declaração pede não se via nela.
- **Os códigos da natureza guardam-se por ano** (irs.js:irsNaturezasDoAno): o papel lido por receita custava ao
  resumo mais de metade do tempo novo só no irsAno de cada natureza.

Os avisos, os cartões, a exportação e o Splitwise (lote B):

- **«A tratar» avisa o que a Declaração não sabe arrumar**, sem decidir por ninguém. A casa que conta por inteiro sem
  os donos fora da app confirmados é âmbar (D08, decisão do Martinho de 2026-11-13: avisar uma casa a 100 % não
  confirmada), e as quotas que mudaram no ano dizem-se (D29). Com o cônjuge escolhido, um âmbar diz que só entram os
  imóveis dele partilhados com esta conta (D31, a mesma decisão): a app não vê as casas da outra conta, por isso não
  sabe se faltam, e o aviso não se cala. O reembolso do condomínio sem contrato abate sem pedir o contrato (Q7). As
  receitas fora das Rendas dão um aviso condicional (D05, D51): a app não sabe se são do imóvel; a compensação do
  IHRU aos contratos anteriores ao RAU (DL 132/2023 e o corte a 18/11/1990 ficam INCERTOS) não é rendimento.
- **Os imóveis do exemplo têm os donos fora da app confirmados** (arranque.js:seed, comproprietariosFora vazio): sem
  isso, uma conta nova via um âmbar por imóvel do exemplo.
- **Os nomes das colunas são os do impresso, lidos da versão** (D90): é a referência de quem copia para o Portal. O
  CSV fica com os ids no cabeçalho, porque são chaves de máquina e não mudam de sítio.
- **Um inquilino de fora sem NIF português leva o país, e não um código inventado** (D59): a app não tem a tabela X
  do Anexo J para as pessoas, e o cartão manda escolher o código no Portal. O número estrangeiro não é falta
  (fisco-resumo.js:fiscoFaltaDoInquilino); sem NIF nem país, é. O nif_ou_pais do CSV deixou de repetir o número
  estrangeiro (a vaga 1 tinha-o deixado como era): é a coluna que se copia, e o impresso não o aceita.
- **A quota mostra-se com as casas decimais que tem** (D93): arredondar 50,2 % a 50 % escondia a quota que a
  Declaração usou. As quotas escritas que não somam 100 % dizem-se.
- **Em conjunta, as letras A e B são as do Rosto** (D30): o subtítulo do PDF dizia sempre «titular B», e a pessoa
  pode ser a B com o cônjuge A.
- **O quadro 5 e as linhas 05/02 à taxa base** (herdado da 2.3.2): o cartão diz o que a app faz («não abate uma
  diferença negativa às outras rendas»), e não o que a lei diz. A coluna da atualização de 2023 vai no quadro 5 pelo
  contrato, e não nas linhas 05/02 (INCERTO).
- **A importação do Splitwise lança o custo total** (D122): a Declaração já reparte pela quota do imóvel com data
  (D08), e uma despesa cortada pela quota não se distingue de outra; a quota-parte da importação aplicava-se duas
  vezes. O «Só desde» por omissão é o dia da última importação (D127): o dia a seguir à despesa mais recente andava
  para trás quando se apagavam as últimas, e elas voltavam. «Meu» é quem criou (_createdBy), e não quem escreveu por
  último (D128): uma correção do outro dono a uma despesa minha não muda de quem é o lote. Os reembolsos ficam de
  fora e listados (D125), sem os lançar como receita «Reembolsos»: não se sabe que despesa abatem, e o Splitwise
  não traz o contrato. Uma repetida não se importa à força (D126): pela chave e por multiplicidade, é a mesma linha.
  Os nomes do acerto e das colunas noutras línguas não se confirmaram numa exportação real (INCERTO), por isso há a
  rede pela forma da linha.
- **«Como a categoria» grava-se numa subcategoria com regra de origem** (dados.js:IRS_MAPA_HERDA,
  definicoes.js:setIrsMapa): apagar a chave fazia a regra de origem voltar no fillCats seguinte, como o vazio de uma
  categoria, que grava «a confirmar» (D61).

## 2026-11-18 · A vaga 4 da auditoria ao IRS: os quadros raros nos formulários e na Declaração, a renda abaixo e os encargos do inquilino (KAN-129)
A vaga 4 leva aos formulários e à Declaração o que as vagas 1 a 3 deixaram nos dados e no motor: o direito real de
habitação duradoura (4.3), o 6A, o 6B e o 6C, a categoria B, os imóveis fora de Portugal (Anexo J), o código da
freguesia com letras, a renda abaixo da do planeado e os encargos a cargo do inquilino. As decisões do Martinho de
hoje:

- **O aviso da conjunta sobre os imóveis do cônjuge que não estão partilhados é informativo** (o Martinho: «os imóveis
  do cônjuge que não estiverem na aplicação devem ser inseridos no portal das finanças manualmente»). Substitui o âmbar
  da vaga 3 (D31): a app não vê as casas da outra conta, e a pessoa não tem nada a tratar na app.
- **A natureza 03 do 4.3 é só um aviso em «A tratar»**: a parte da caução de um DHD que o proprietário fica por
  incumprimento do morador (CIRS art. 8.º n.º 5 b)) é rendimento do ano, mas a app não sabe que parte da caução foi
  retida. Sem campo nem marca: o aviso diz que se declara à mão, no 4.3, com a natureza 03.
- **Num imóvel fora de Portugal, os prazos do Código Civil português não aparecem** (o Martinho pediu «o que diz a
  lei»): o arrendamento rege-se pela lei do país do imóvel, salvo escolha das partes (Regulamento Roma I, arts. 3.º e
  4.º n.º 1 c)). Sem a oposição à renovação, o fim nem o aumento da renda; a ficha e o formulário dizem porquê
  (prazos.js:PZ_LEI_DO_PAIS). O contrato continua com as datas, os planeados e as rendas.
- **As de antes que mudam esta vaga**: sem alojamento local (2026-11-17; fica do D130 só a renda recebida antes do
  início do contrato); o imóvel no estrangeiro sem estimativa (Q12), fora do Anexo F, com as rendas, os gastos, o país
  e o imposto pago lá, para o quadro 7A do Anexo J; os encargos a cargo do inquilino (Q13), com o campo no contrato e
  a suspensão do planeado desse encargo; sem campo «Descontado» (D112–D116): uma pergunta ao gravar uma renda abaixo,
  com o pagamento parcial e os descontos.

O porquê do resto (lote A):

- **O DHD sem aviso nos contratos sem termo**: apanharia os de duração indeterminada. Pela mesma razão do 4.3, a caução
  inicial de um DHD não é rendimento (CIRS art. 8.º n.º 5 b), na redação da Lei 2/2020): não pede recibo, não entra
  nas rendas, e devolvê-la não é gasto; a prestação anual do 11.º ano em diante é. A regularização de um DHD cessado
  por acordo segue o art. 72.º n.º 20, «desde o início do contrato», à taxa base, porque o DHD não tem escalões de
  duração. O momento e o valor da prestação anual (5 % da caução, no aniversário da escritura) ficam INCERTOS.
- **Sem estimativa fora de Portugal e na categoria B**: fora de Portugal por decisão do Martinho (Q12); na categoria B
  porque a taxa depende do regime da atividade, e inventá-la seria pior do que não a dar. A categoria B guarda o Modelo
  2 e os recibos; se nas rendas da atividade o documento é a fatura fica INCERTO.
- **O 6C pela letra da lei**: o EBF art. 59.º-G n.º 11 diz «50 % do seu valor» — o fator é das rendas, e os gastos
  deduzem-se por inteiro. O plano dizia «50 % do líquido» e cedeu.
- **A pergunta da freguesia deixa guardar sem confirmar**: quem não tem a caderneta à mão não fica preso, e nas
  declarações de substituição de 2024 e antes o código da união é o certo. A app nunca troca o código: escolher uma
  reposta sem a caderneta era adivinhar. A Loja com História só se pergunta num imóvel de afetação não habitacional,
  para não encher o formulário de quem não a tem; com o 6A a data de aquisição é obrigatória, porque sem ela o motor
  não dá os 5 %.
- **A renda abaixo compara-se com o planeado desse mês, e não com o c.rent**: o contrato não guarda o histórico da
  renda, e o c.rent de hoje acusava as rendas de antes de uma atualização. O parcial não fecha o mês, para o resto
  continuar a pedir-se; o desconto abre a despesa num formulário em vez de a gravar sozinha, porque a categoria (e,
  numa obra, a fatura em nome do senhorio) é da pessoa. A comissão da gestora vai a Gestão e mediação › Gestão do
  imóvel (a comissão de quem cobra a renda), com a coluna Outros. Na Declaração, a renda abaixo tem uma folga de 7 %
  por ano (o maior coeficiente legal desde 2020 é 1,0694), para nunca acusar uma atualização.
- **A suspensão dos encargos passa à frente só o que já venceu**: um contrato que acabe antes não deixa meses por
  pedir. Só se reconhecem pelo id ou pela coluna do IRS: o seguro e os consumos feitos à mão, sem id fixo, não se
  suspendem.

O porquê do lote B (os avisos, os cartões e a exportação):

- **A conjunta é cinzenta** (a decisão do Martinho de hoje, acima): o aviso diz o mesmo, mas não há nada a corrigir na
  app. **A natureza 03 é um âmbar num DHD que acabou no ano com caução**, sem campo novo (a decisão de hoje): é nesse
  ano que o proprietário faz a dedução (CIRS art. 8.º n.º 5 b)); se a caução se acerta depois do fim, o ano é o do
  acerto (INCERTO).
- **As despesas do Splitwise cortadas repõem-se num toque, e as repetidas não** (D122): uma despesa com outra igual no
  mesmo imóvel pode ser a parte de cada dono, e repor dobrava a dedução. O total é o valor a dividir pela quota de hoje
  (a da importação não ficou guardada), e a confirmação mostra cada um para o conferir no Splitwise. A chave que o
  repor grava não tem a categoria do CSV, que a app não guardou: a reimportação procura também a chave sem ela
  (splitwise.js:swPrepare), senão a despesa reposta entrava outra vez.
- **A frase da informação vinculativa só nas condições da reabilitação** (D117): é aí que a doutrina da AT mudou
  (PIV 23119 para a PIV 28153).
- **O 6A, o 6B e o 6C em cartões à parte, como o 6D**: o impresso pede em cada um o campo do 4.1 da linha, e não uma
  coluna da linha. A ordem das linhas pelos campos 01 a 05 do quadro fica INCERTA.
- **A união de freguesias extinta é um aviso na página e uma falta na exportação** (D135): na exportação é a falta que
  se copia para o Portal; confirmada na caderneta, deixa de o ser. A confirmação conta com qualquer data, porque o
  campo só existe depois da reposição de outubro de 2025.
- **O Anexo J sem estimativa** (Q12): o cartão, o texto, o CSV e o PDF dizem as rendas, os gastos, o líquido e o
  imposto pago lá, e nenhum soma ao imposto da página. As colunas do quadro 7A seguem o achado (INCERTO: não se abriu
  o impresso).

## 2026-11-23 · A ronda 1 das correções da auditoria ao IRS de raiz: o quadro 10, as categorias pelo id, as cópias e as quotas (KAN-147, KAN-148, KAN-149)
A segunda auditoria ao IRS (KAN-143), feita de raiz sobre o código de 2026-11-18 e a lei, deixou os achados N001 a
N156 e dezassete perguntas (D1 a D17). O Martinho leu o relatório a 2026-11-23 e respondeu: D1, 13 %, como a AT; D6,
quem sai da app também sai da casa; D8, as maquetes da linearidade antes; as outras, as recomendações do relatório. A
ronda 1 corrige as vagas V1 (o fim dos contratos e o quadro 10), V2 (as categorias com id, as cópias, a
sincronização e o Splitwise) e V3 (as quotas dos comproprietários). As decisões:

- **D1 · A renovação que atravessa a mudança de regime paga 13 %** (N028; OC 20268/2024, ponto 8, que trata este caso
  exato e vincula a AT). Substitui, só para este caso, o «15 %, o do escalão» da entrada de 2026-11-17, que fica como
  estava, com uma nota. O que se copia para o Anexo F é o mesmo nos dois casos; muda a taxa mostrada e o imposto
  estimado. O motor muda com a vaga V5 (KAN-151), na ronda 2: até lá, a app continua a dar 15 % neste caso.
  *Nota de 2026-11-23, mais tarde:* o motor mudou na ronda 2 (KAN-151) e a app já dá 13 % neste caso
  (irs.js:irsPassoDaCadeia); ver a entrada da ronda 2.
- **D6 · Quem sai da app também sai da casa** (N021, N067, N068): a regra de 2026-10-22 fica — deixa de ser dono no
  dia em que sai, e a quota passa aos que ficam desse dia em diante, nunca para trás. O relatório recomendava manter
  a quota de quem sai até alguém registar a mudança (CIRS art. 19.º: conta quem é dono, não quem está na app); o
  Martinho preferiu a regra simples, e a app passa a avisar: o sino de quem fica diz o dia e para quem passou a quota
  (worker/src/lib/acesso.js:avisoDeSaida, notificacoes.js:notifFraseDoAviso), também quando a ligação ou a partilha
  deixa de dar a casa, quando o outro apaga a conta (`casa.sair_conta`) e quando o criador apaga o imóvel ou a conta
  com ele (`casa.apagada`, `casa.apagada_conta`); «A tratar» diz a saída do ano a quem fica
  (fisco-avisos.js:fiscoAvQuotasDasCasas). Quem sai leva o PDF dos meses em que foi dono, como já levava (N068 fica).
  A quota de uma conta apagada passa pelos que ficam, como uma saída (N136; antes as quotas ficavam a somar 70 %).
  Uma conta apagada não deixa nome nos avisos nem nos períodos das quotas: diz-se «Um comproprietário».
- **D5 · A conjunta com o cônjuge sem conta** (N020): o «Escolhe-o» mandava escolher quem não existe. A falta diz o
  caminho (os imóveis do cônjuge fora da app inserem-se à mão no Portal) e a situação do ano tem «Os bens são comuns
  do casal» (fisco.js:fiscoBensComunsHtml): num imóvel com um só dono fora da app, esse dono é o cônjuge, e a quota
  dele vai a uma linha da letra dele, como com o cônjuge com conta (2026-11-12). Com dois ou mais donos de fora não se
  adivinha; sem nenhum, a linha fica inteira em quem declara. Como a AT quer um bem comum do casal em conjunta fica
  INCERTO (o verificador da lei não encontrou FAQ). A escolha é do ano e não do imóvel: numa casa com um só dono de
  fora que não é o cônjuge, ele conta como cônjuge, e o aviso mostra quem conta como tal em cada imóvel.
- **D10 · O resumo de 2025 mudou, e as Novidades dizem-no** (N007, N117): quem tem contas de antes vê o resumo de
  2025 mudar — a caução passou a renda do ano em que se recebe (OC 20256), e o seguro multirriscos, o fundo de
  reserva, a reparação de eletrodomésticos, o notário e a avaliação deixaram de se deduzir. Ninguém entregou 2025 no
  prazo com números da app, mas pode haver declarações de substituição: a entrada da v81 manda conferir. «A tratar»
  lista essas despesas a cinzento, com o porquê (fisco-avisos.js:fiscoAvNaoAceites). Sem recalcular o resumo antigo.
- **D11 · O Splitwise lança o custo dos donos** (N038): o custo total só é o gasto suportado quando o grupo é o dos
  donos (CIRS art. 41.º n.º 1). Num grupo de duas ou mais pessoas a janela pergunta, obrigatória, se alguém não é dono,
  e a parte dessas pessoas sai do custo pelos saldos do CSV (splitwise.js:swParteDosDonos); a linha cujos saldos não
  dizem quem pagou fica de fora, listada, em vez de se adivinhar. Atualiza a de 2026-11-18 («lança o custo total»,
  D122): num grupo só de donos continua a lançar o total, e a quota-parte continua a ser da Declaração.
- **D14 · O ano da cessação** (N100, N101): o motivo continua obrigatório em todos os contratos declarados, com a
  frase certa — só diz que o quadro 10 o pede quando o contrato lá vai nesse ano (contrato.js:ctMotivoDica). A linha
  com a redução caída toda pelo n.º 20 fica no 4.2, com a marca e o porquê (fisco-quadros.js:fiscoReducaoCaida), até a
  AT responder pelo e-balcão se vai ao 4.1: as instruções dizem-no pela letra, mas não se muda o quadro sem a
  confirmar. Só os textos mudam, e os avisos da comunicação deixam de falar de uma redução que já caiu.
- **D15 · A devolução da caução** (N084): é gasto de quem é senhorio no dia em que a devolve, mesmo sem a ter recebido
  (ficha 26360). O «Terminar» pergunta «Já devolvi a caução», com o dia e o valor, e a ficha de um contrato terminado
  pergunta «Devolveste a caução?» (contrato.js:ctDevolucaoCampos, contrato.js:ctDevolucaoCaucao); a despesa nasce pelo
  id, também com a categoria renomeada. O aviso de um ano sem rendas desse imóvel (as instruções mandam não referir
  prédios sem rendimento, N024) fica para a vaga V4.
- **D16 · O inquilino empresa** (N034): para a AT basta o contrato identificar quem lá mora (PIV 28246, 26024, 30248);
  a proibição de sublocar não é condição (PIV 30723). Substitui a pergunta junta da vaga 2 (D47,
  fisco.empresaHabitacao): a nova (fisco.empresaMorador, irs.js:irsEmpresaMorador) pergunta só a identificação, e com
  «Não» a Declaração aplica a natureza do não habitacional (06, 28 %, no 4.1, sem a redução), em vez de só pedir que
  se mude a finalidade — corrige o «nem muda a natureza de um inquilino empresa» de 2026-11-17. Um «Não» antigo, da
  pergunta junta, é ambíguo: volta a por responder, e não passa sozinho a 06.
- **D17 · Os anos depois da última versão** (N122): a decisão «um ano sem versão mostra um aviso vermelho, sem taxa
  nem imposto» falava de 2023 e de 2024, antes da primeira versão. Um ano depois da última usa a versão mais recente,
  com as datas passadas e o aviso (irs.js:irsAno, o `exato`), como o design.md já dizia; a frase das decisões de
  produto foi acertada, e o código não muda.

O porquê do resto, por vaga:

- **O quadro 10 aparece, e diz tudo o que o impresso pede** (N001, N008, N040): o cartão existia e não se desenhava
  (fisco.js:vFisco). As instruções mandam preencher a matriz, o titular e o NIF ou o país «conforme as instruções do
  quadro 4.1», e um contrato que acaba sem rendas no ano não tem linha do 4.x de onde os copiar: o resumo junta-os a
  cada entrada, uma por titular (fisco-resumo.js:fiscoCessadosDoAno). O art. 72.º n.º 20 manda declarar a cessação no
  ano em que acontece, com ou sem rendas, e a regularização é imposto dessa declaração: um ano só com o quadro 10 tem
  página e PDF. Se o Anexo F é obrigatório só pelo quadro 10, sem outro rendimento predial, fica INCERTO; as saídas
  dizem só que o quadro não depende de haver rendas.
- **O ano de início do benefício vai «a confirmar»** (N009): as instruções pedem o ano da primeira declaração com o
  benefício, que a app não conhece; sabe o início do período com o regime e as rendas que tem. Por isso estima a
  partir do período (fisco-resumo.js:fiscoAnoInicioBeneficio) e diz «a confirmar» quando não tem as rendas desse ano
  nem a comunicação do período no prazo, em vez de dar como certo o primeiro ano com rendas na app.
- **Terminar com o termo passado pergunta se o contrato continuou** (N002): o CC art. 1096.º renova o contrato de
  prazo certo no termo, salvo estipulação, e a folha propunha o termo antigo com o motivo do fim do prazo (03), que
  apagava as renovações e o condomínio de três anos. A duração da renovação não é pacífica (há acórdãos que leem os 3
  anos como imperativos e outros como supletivos) e decide a taxa no 4.2 (OC 20217/2020): num contrato com redução, a
  folha deixa-a em branco. A oposição à renovação é o caso em que o termo antigo está certo: por isso pergunta, e não
  escolhe o 03. O «Renovar…» da ficha continua a propor a duração, também num contrato com redução.
- **O prazo da cessação só para as do ano de hoje e do anterior** (N097): o mesmo limite para o dia do «Terminar» e
  para o fim de um terminado de antes (o verificador do código corrigiu o auditor: o limite só no c.end deixava
  passar uma cessação de 2022 com dia). A obrigação não caduca, por isso a ficha continua a dizê-la, sem alarme.
- **Apagar um contrato ou um inquilino diz o que a Declaração perde** (N036): uma linha por entregar perdia a taxa, as
  datas e o NIF sem ninguém o saber; terminar é quase sempre o que se queria.
- **A comunicação marcada na app antiga fica por confirmar** (N003): a marca anual dizia «comuniquei as rendas de
  AAAA», e não quando se comunicou a duração do período; a migração da vaga 2 passava-a a dia da comunicação, e uma
  data depois do prazo dava NÃO no 4.2A (Portaria 110/2019, art. 2.º b)), o que pode custar a redução. Só uma data
  até ao prazo passa (dados.js:migrarComunicacoes); as outras ficam por confirmar e a ficha, os avisos e as saídas
  perguntam o dia, sem afirmar o NÃO. Os contratos já migrados no dev pela v77 a v80 não se distinguem de uma data
  tardia escrita à mão e ficam como estão (a produção, na v68, ainda não migrou nenhum).
- **O papel fiscal viaja com o movimento** (N005, N006, N073, N074, N043): as categorias e as árvores vivem em cada
  conta, e os movimentos de uma casa partilhada levam os nomes de quem os gravou; ler pela árvore de quem lê tirava as
  rendas e o IMI da Declaração da outra conta, e mudar o nome às Rendas tirava as dos planeados (D19). A marca t.catIrs
  leva os nomes de então para não ficar velha quando a categoria muda num cliente que não a conhece
  (dados.js:txCatIrsId). Os planeados que já ficaram com o nome antigo não se reescrevem — duas contas com árvores
  diferentes reescreviam-nos uma à outra a cada gravação —: leem-se pelo nome de origem. O renameCat continua a mudar
  o nome também aos movimentos que a outra conta registou (INCERTO de produto: ela passa a ver os nomes de quem
  renomeou). Apagar uma subcategoria «Não dedutível» fixa a coluna em cada despesa, também a «a confirmar» (o
  verificador da lei: «seja ela qual for»), para os gastos não mudarem sem ninguém o decidir.
- **As datas que não existem não se guardam** (N104): um 30 de fevereiro ou um mês 13 passavam na base e no CSV do
  Splitwise.
- **Os avisos do resumo** (N031, N032, N033, N035, N069, N070, N098, N135, N136, N138): a regularização diz os anos do
  período que faltam na app, porque também se regularizam; as rendas depois do termo num contrato curto sem redução
  repetiam uma falta todos os anos com uma redução que nunca houve, e o 4.1 não pede o termo — ficam uma nota, e só a
  renovação de 5 anos ou mais a pode ter (num contrato de habitação permanente); as rendas depois do dia da cessação e
  as casas sem histórico das quotas com movimentos de quem já saiu perguntam, porque a app não sabe o que está certo; o
  «Terminar» até à v77 escrevia o dia da saída no termo, e seguir o aviso não repunha o prazo
  (fisco-avisos.js:fiscoAvTermoNoFim). A renda de um mês conta pela quota de quem era dono nesse mês (CC art. 213.º n.º 2) e o IMI pela
  de 31 de dezembro do ano anterior (CIMI art. 8.º n.º 1), salvo a nota própria («suportado e pago»); a renda
  antecipada conta pelo dia (CIRS art. 8.º). O AIMI de um prédio comprado depois de 1 de janeiro não incidiu sobre ele
  (CIMI art. 135.º-A n.º 3). O âmbar de quem está sozinho sem os de fora confirmados alarga-se às casas de várias
  contas (a herança a três com dois na app), e as quotas que não somam 100 % e a proposta à espera dizem-se.
- **O usufruto** (N137): o Anexo F é de quem tem direito às rendas, pela sua quota-parte — havendo usufruto, o
  usufrutuário, e não quem tem só a nua-propriedade (PIV 25058, 2025-11-13).
- **Repor uma cópia com sessão é registo a registo** (N004): repor uma cópia antiga com sessão apagava no servidor as
  rendas que o comproprietário e os outros aparelhos registaram depois dela, e punha por cima a cessação vazia; recusar
  com sessão deixava sem saída quem quer mesmo repor. A reposição com sessão nunca tira o que é dos outros nem o que é
  mais recente do que a cópia (copias.js:planoDaReposicao). Fica INCERTO o relógio de uma cópia sem sessão, que compara
  o relógio do aparelho com o do servidor: um telemóvel muito adiantado faria contar como antigas escritas recentes,
  que então podiam sair, só nas casas só minhas.
- **A versão mínima também no servidor** (N103): a mínima só no cliente deixava escrever uma versão velha aberta sem
  rede. O servidor recusa só quem diz a versão (worker/src/rotas/estado.js:recusaPelaVersao): os clientes de antes do
  cabeçalho continuam a escrever, para não obrigar todos a atualizar de uma vez. Ao voltar a rede a app lê só a
  mínima, e não instala a versão nova, que recarregava a meio de um formulário.
- **O «Só desde» por omissão do Splitwise** (N037): o corte pelo dia da última importação (D127, 2026-11-18) tirava as
  despesas lançadas tarde, que são gastos dedutíveis. Fica onde protege: as importações sem chave e, até a marca das
  apagadas viver no imóvel (N102, ronda 2), as casas com outras contas.
  *Nota de 2026-11-23, mais tarde:* a marca passou a viver no imóvel na ronda 2, e o corte das casas com outras contas
  saiu.
- **A entrada também fecha o período das quotas** (N017, N018, N019, N059, N139): «partes iguais para trás» dava a
  casa a quem comprou a meio, e as quotas escritas antes de partilhar perdiam-se no modal. A partilha parte da divisão
  real e pergunta «… já era dono deste imóvel?»; o «desde sempre» por omissão mantém o caso comum (o casal dono desde
  sempre) num toque (worker/src/lib/acesso.js:DESDE_SEMPRE). Num imóvel só meu com conta, a pergunta dos donos de fora
  está no formulário, e uma casa nova guarda no servidor os de fora e o histórico
  (worker/src/lib/acesso.js:quotasDaCriacao). A primeira resposta «Desde um dia» deixa o período anterior por
  confirmar, que conta a casa toda para os donos da app — certo para quem passou a ter um dono de fora nesse dia; um
  «e antes?» para quem tinha outro dono de fora antes fica por fazer (INCERTO). As outras portas de entrada (os grupos
  e os pedidos de partilha aceites) ainda não fecham o período.
  *Nota de 2026-11-23, mais tarde:* fecham desde a ronda 2 (N018), com a mesma pergunta; ver a entrada da ronda 2.
- **A versão mínima sobe para 81** (avisos.js:VERSAO_MINIMA): um cliente 79 ou 80 que lesse um contrato por migrar
  migrava-o à maneira antiga — gravava a data tardia como dia da comunicação e subia a marca, sem volta —, lia pelo
  nome os movimentos da casa partilhada, e partilhava casas sem a proposta, deixando o recém-chegado a 0 % para trás
  sem ninguém o dizer. Os clientes 79 e 80 também repunham uma cópia à maneira antiga, que apaga.

Ficam para o Martinho: o «e antes?» da primeira resposta «Desde um dia»; se o «Renovar…» da ficha também deve deixar
a duração em branco num contrato com redução; e se renomear uma categoria deve mudar o nome aos registos de uma casa
com outros participantes.

## 2026-11-23 · A ronda 2 das correções da auditoria ao IRS de raiz: rendas, taxas, gastos, textos e o caminho linear (KAN-150 a KAN-154)
A ronda 2 corrige as vagas V4 (as rendas e as outras receitas, KAN-150), V5 (as taxas, as isenções e o imposto
estimado, KAN-151), V6 (os gastos, KAN-152), V7 (os textos, o guia e as exportações, KAN-153) e V8 (um caminho
linear: cada opção só quando conta, KAN-154), em doze folhas sobre a ronda 1. A V8 só mexeu nos formulários depois de
o Martinho ver o antes e o depois de cada ecrã e aprovar as seis maquetes (D8). As decisões:

- **D1 · 13 % na renovação que atravessa a mudança de regime** (N028): o período de antes recontado no regime novo
  desde o início da cadeia (OC 20268/2024, pontos 7 e 8, «ab initio»), e a renovação desce a partir daí
  (irs.js:irsPassoDaCadeia). A segunda renovação no regime novo desce a partir do resultado (11 %): o ofício só tem um
  exemplo, INCERTO. Vinda de um período sem redução (os 26 % de um contrato de 3 anos), o ofício não decide e fica o
  «15 %, o do escalão».
- **D2 · O teste dos 2 300 €** (N013, N054): o que se recebeu, a dividir pelos meses decorridos do contrato no ano (a
  letra do art. 3.º n.º 3 do DL 97/2026), com aviso quando difere da renda do contrato (irs.js:irsTesteModerada). Um
  mês decorrido por pagar baixa a média; os meses que ainda não chegaram não contam, e um pagamento de três meses de
  uma vez já não tira os 10 %. Os quartos da mesma fração só se avisam, sem somar (irs.js:irsModeradaPorFracao).
- **D3 · O n.º 23 nas rendas de 2026** (N092): a página diz as portarias do ano com as datas, como o PDF, e a nota
  da versão sobre o DL 97/2026, art. 14.º b) (fisco-quadros.js:fiscoLimitesDoN23).
- **D4 · Por quartos e contratos seguidos** (N012, N049): os gastos abatem-se «relativamente a cada prédio ou parte
  de prédio» (CIRS art. 41.º n.º 1; instruções do Anexo F; PIV 27168), e a lei não diz como se reparte uma casa por
  quartos: o n.º 4 é o da parte com utilização independente, e só para o condomínio (KAN-234, 2026-12-07). A área é
  o critério prudente, como diz o guia dos quartos, e a omissão aceite é a dos quartos com contrato sobre o
  total, dia a dia, com a parte da área escrita na ficha a mandar (fisco-resumo.js:fiscoParteArrendada). O IMI conta
  pela parte com contrato algum dia do ano, como a casa inteira conta o IMI todo no ano em que deu rendas. Com
  contratos seguidos, um gasto pago com o primeiro em vigor não serviu as rendas do segundo: vai ao contrato do dia
  (fisco-resumo.js:fiscoAlvoDoGasto; INCERTO como a AT o quer).
- **D7 · A categoria B atrás de uma pergunta** (N015, N056, N029): «Tens atividade aberta com estas rendas na
  categoria B?», dentro da particularidade fiscal; ligada, vê-se em qualquer estado, porque a categoria B não depende
  de o contrato estar comunicado (o CIS art. 60.º é do Imposto do Selo). Só a correção (a) do N056: a (b) poria no
  Anexo F as rendas de um contrato da B ainda não comunicado. O recibo de renda é só de quem não optou pela
  categoria B (Portaria 98-A/2015, art. 5.º n.º 1): o documento é a fatura da atividade, e isto fecha o INCERTO de
  2026-11-18.
- **D8 · As seis maquetes aprovadas, com as condições da lei.** (1) O contrato depois de «Sim, tem n.º» pede o n.º e
  a finalidade, e o raro fica atrás de «Este contrato tem alguma particularidade fiscal?». A celebração e o que se
  paga à parte ficam à vista como perguntas próprias, e não dentro da particularidade: perto de 1/1/2019, 1/1/2024,
  31/12/2024 e 1/9/2026 a data muda o regime, e o DL 97/2026 soma os móveis à parte mesmo em contrato separado —
  esconder pela renda dava 10 % sem razão. (2) A renda só mostra «Retido na fonte» quando conta: à vista, convidava a
  escrever a comissão da gestora, que abatia ao imposto (N016); a ligação «O inquilino reteve IRS?» fica sempre,
  porque um empresário em nome individual com contabilidade organizada retém (CIRS art. 101.º n.º 1). (3) A coluna do
  Anexo F numa linha com «Mudar», e o seletor só quando a categoria não decide; decide-se por haver rendas ou
  contratos no ano e não pelo destino de hoje (um imóvel arrendado até junho tem linha). (4) «Confirmar e emiti o
  recibo» no Confirmar da renda: o prazo e o aviso dos recibos nasciam de cada renda confirmada e só se resolviam a
  editá-la, quatro toques por renda (planeados.js:recConfirmarComRecibo). (5) O aviso dos donos com «É só meu» e «Há
  outros donos», um por imóvel: um botão para vários confirmava por engano um imóvel herdado (imovel.js:imvSoMeu).
  (6) A Declaração começa pelo que se copia — os números, «A tratar» e os quadros —, com a situação fiscal numa linha
  depois dos quadros e os prazos só se houver (fisco.js:vFisco). No imóvel, os campos do Anexo F ficam opcionais para
  guardar (obrigatórios bloqueavam quem não tem a caderneta à mão) e a ficha diz o que falta meses antes da época; a
  fração fica em todos os tipos (num rústico é a secção) e o tipo de prédio não se infere. «Não vou declarar» diz que
  o Modelo 2 é do Imposto do Selo, para não sugerir que deixa de ser devido (N061).
- **D9 · Os gastos** (N044, N045, N046, N041): (a) a quota do condomínio com o fundo de reserva — o fundo só se deduz
  no ano em que o condomínio o gasta numa obra (DL 268/94, art. 4.º; PIV 13921, 27168): a regra diz-se onde se
  escreve o valor, sem partir o planeado. (b) Os gastos pagos antes do contrato ficam fora, e o guia alinha com a
  app: «Na dúvida, não os abatas» (o processo 26713, de 2024, ponto 7, só aceita as obras). A obra sem subcategoria, a
  cozinha, a casa de banho e a remodelação passam a «a confirmar» (irsMapaV=3, dados.js:IRS_MAPA_MIGRA3): tanto são
  conservação (PIV 11676) como beneficiação (PIV 23775, 26713), e «na dúvida, a app não deduz» passa a valer também
  para as obras; o que é conservação por natureza (a pintura, a canalização) continua a deduzir-se sozinho. (c) A
  nota própria pergunta-se — «É o total da casa» ou «É só a minha parte» — em qualquer despesa de um imóvel com mais
  de um dono, obrigatória só no IMI.
- **D12 · Natureza 02 e reembolsos fora dos totais** (N076, N078): a linha 02 leva o NIF de quem paga e o n.º da
  cedência (fisco-resumo.js:fiscoPagadorDe), e uma 02 sem contrato tem linha própria. O reembolso do inquilino e o
  do condomínio com contrato são renda (CIRS art. 8.º n.º 2 a), art. 115.º n.º 5 a)) e ficam na Declaração mesmo com
  «Reembolsos» fora dos totais. **A extensão decidida pelo condutor (2026-11-23):** com «Reembolsos» fora dos totais,
  o do seguro, o do condomínio sem contrato e o do Estado num imóvel saíam da Declaração e deixavam de abater ao gasto
  que devolvem — uma dedução a mais, contra a AT. Ficam todos na Declaração a abater-lhe (irs-papeis.js:irsReceitaDe;
  CIRS art. 41.º n.º 1: só conta o gasto suportado); fora fica só o do Estado sem imóvel (o do IRS) e um reembolso
  sem subcategoria. Muda a regra «o «Fora dos totais» só se ignora dentro das Rendas»: uma escolha dos gráficos não
  tira da Declaração o que a lei manda declarar ou abater.
- **D15 · A caução devolvida num ano sem rendas** (N024): sem linha (as instruções mandam não referir prédios sem
  rendimento; OC 20256 n.º 6), só o aviso com o valor (fisco-avisos.js:fiscoAvCaucoesSemLinha).
- **D6 · As outras portas de entrada e de saída** (N018, N021): o grupo e o pedido de partilha eram portas que
  faltavam. Por elas, quem entrava ficava dono desde sempre e a quota de quem saía passava sem ninguém saber. Agora
  fazem às quotas o mesmo que a ligação, com a mesma pergunta «já era dono?» (cloud/partilha.js:abrirJanelasDaEntrada),
  e quem fica com as casas recebe o aviso da saída também por um grupo. Num grupo grande isto dá uma janela por casa
  e um aviso por casa e por membro: é o D6 à letra.

O porquê do resto, por vaga:

- **As rendas e as outras receitas (V4).** Uma renda recebida depois da venda é do ano em que se recebe (CIRS art. 8.º
  n.º 1), e por isso o imóvel vendido entra nesse ano; os outros gastos do ano a seguir à venda ficam fora (incluí-los
  seria decisão a tomar de propósito) (N022). Na sublocação, só a renda da parte subarrendada abate, e a app pede o
  valor em euros porque a lei não fixa o critério (N023). A 02 paga 28 % porque não é arrendamento habitacional (CIRS
  art. 72.º n.º 1 e)) e pede recibo como a renda (art. 115.º n.º 5 a)) (N075, N077); a indemnização continua sem
  recibo. A escolha do imóvel e do contrato numa receita nova evita rendas fora de todas as linhas (N027, N083), e um
  contrato que acabou continua a receber a renda em atraso (N025). A regra do dia do Confirmar valia só num dos três
  caminhos (N026); a renda de janeiro pergunta o dia porque o regime supletivo a vence no mês anterior (CC art. 1075.º
  n.º 2) e o IRS é o do dia em que entrou (N146). As rendas por estimativa contam como recebidas e por isso pedem-se
  conferidas (N079). A renda abaixo compara também com a do contrato sem planeado, e a retenção na fonte é uma saída
  da pergunta (N080, N081). O reembolso do Estado num imóvel reduz o gasto suportado (N071), e o seguro de renda
  conta-se pago no ano ou no anterior — «em qualquer ano» apanharia um seguro de há muitos anos (N072). O email dos
  atrasos repete no servidor a regra do cliente, porque o cliente só passa os encargos à frente quando a app abre
  (N147). O mínimo de 25 € da retenção vale desde 1/7/2025 (DL 49/2025), e os 10 % da retenção desde 25/5/2026: o DL
  97/2026 não tem dia de entrada em vigor, e conta a Lei 74/98 (N148, INCERTO).
- **As taxas, as isenções e o imposto estimado (V5).** O regime conta-se pela celebração, como a lei e a AT definem
  os contratos novos (Lei 56/2023, art. 50.º n.º 7; OC 20268/2024, ponto 2 b)) e como a dica do campo já prometia; a
  AT pode ler a data de início comunicada (N086, INCERTO). As isenções leem as datas da versão: o PAA desde
  1/7/2019, o ex-alojamento local com o AL registado e afeto «a 31/12/2022» (a PIV 25740 recusou um AL fechado em
  setembro de 2022), a renda antiga só pela celebração escrita até ao fim de 1990 (N150, N156). O RSAA confere o prazo
  mínimo (N088). Os 5 % do 6A começam no mês a seguir à conclusão: a renda do mês da conclusão ainda paga, em parte,
  um imóvel em obras; não há doutrina, e o aviso manda confirmar (N091, INCERTO). A regra do quadro 5 vive no motor,
  porque as análises a usam com a Declaração desligada; os 10 % no subarrendamento estão por confirmar pela AT (DL
  97/2026, art. 2.º n.º 1 b); N053). A renda de outro ano paga as regras do ano em que se recebe (N014). Um imóvel lá
  fora e a categoria B não têm estimativa em lado nenhum (N052), e as Projeções testam os 10 % com a renda projetada
  (N121). Na regularização, os anos sem versão saem da soma: o art. 72.º n.º 20 usa a taxa de cada ano, e a app não
  tem as de antes de 2025 (N125). O KPI diz à vista as taxas do continente (nos Açores descem 30 %, DLR 2/99/A, art.
  4.º; na Madeira as especiais não, DLR 3/2001/M — N120), «sem estimativa» sem linhas do Anexo F (N051) e «—» num ano
  sem regras (N050); o número de cima continua o de depois do reporte (D73), com o par de nomes «imposto estimado» /
  «depois dos prejuízos de anos anteriores» (N123), e os prejuízos dos anos que não estão na app só no porquê (N124).
  Os benefícios fiscais só valem sem dívidas por regularizar (EBF art. 14.º n.os 5 a 7; PIV 30751), e não se diz nas
  reduções pela duração (N151).
- **Os gastos (V6).** A coluna escolhida à mão numa categoria «a confirmar» já não fura sozinha o período arrendado:
  só a ligação ao contrato o faz, que é a resposta própria que existe (PIV 26713: gastos contemporâneos do contrato;
  N048). O «Fora dos totais» continua a tirar a despesa (D19), mas já não em silêncio (N042). A divisão própria longe
  da quota diz-se a 20 pontos, e a regra continua a quota: os gastos seguem a proporção das rendas, desde que
  suportados (CIRS art. 41.º; PIV 25058; N115). Os encargos que o contrato põe a cargo do inquilino dizem-se sem o IMI,
  que a AT liquida ao dono (N111). Frações do mesmo prédio repartem os encargos comuns pela permilagem (CIRS art. 41.º
  n.º 3), e a frase aponta para «Partes à escolha», que leva o número do título sem contas (N114). A marca de uma linha
  apagada do Splitwise é da casa, não de quem apagou, numa lista com ids para dois aparelhos ou duas contas não se
  esmagarem, e um resumo da chave porque a ficha também a lê quem colabora (N102).
- **Os textos, o guia e as exportações (V7).** A dispensa do arrendamento rural é das rendas desses contratos e não
  da pessoa (Portaria 98-A/2015, art. 5.º n.º 3 a)), e o Modelo 44 delas é opcional (art. 8.º n.º 4; Portaria 2/2024)
  (N030, N093). O Anexo J é individual (instruções do Anexo J, quadro 3A) e o 7A não tem coluna de titular: um total
  dos dois punha a quota do cônjuge no anexo de quem declara (N010). O 4.2C é resposta obrigatória sempre que o 4.2 tem
  contratos de 2024 em diante, e o CSV não a pode calar (N039). O quadro 8 só o preenche quem quer o regime do art.
  74.º: lido como obrigação, levava a preencher o 8B sem entregar a substituição (N082, N110). No PDF o que se vê é o
  que se copia: o NIF vai seguido, e os euros mantêm o formato da app; na página os separadores são do CSS (N107). O
  guia explica os contratos longos (N095, com o OC 20268/2024), o IMI e o selo pagos com a casa vazia (art. 41.º n.º 5;
  N094), a cozinha e a casa de banho (N045) e os benefícios com dívidas (N151); o quadro 10 também dos programas
  (N155). A pergunta da retenção do inquilino esconde-se num particular de habitação, porque a maior parte não
  retém, e fica a ligação (N128).
- **O código de uma união de freguesias extinta nunca se dá por confirmado (N087).** Desde outubro de 2025 nenhum
  código de união está numa caderneta atual (Lei 25-A/2025; a tabela da AT tem 135 uniões e nenhuma coincide com
  uma reposta): a marca «Confirmei na caderneta» calava um código que a matriz já não tem. O aviso, o cartão do
  quadro, o texto, o CSV e o PDF dão-no como falta, e o imóvel só oferece «Corrigir o código» ou «Guardar assim»
  (o código da união ainda serve nas substituições de 2024 e antes); a caixa da caderneta fica para os outros
  códigos. Na integração, o cartão e as exportações ainda diziam «confirmado» depois da marca: passaram a seguir
  o aviso.
- **A versão mínima sobe para 82** (avisos.js:VERSAO_MINIMA): um cliente 81 que grave um imóvel subarrendado
  reconstrói o subarrendamento só com o NIF e a renda, e a parte subarrendada perde-se; e o formulário da despesa da
  81 põe «É só a minha parte» a falso fora do IMI ao editar, e a Declaração volta a cortar pela quota.

Ficam para o Martinho:

- **N088:** a pergunta «A renda cabe no limite da tipologia no concelho?» do RSAA, com «Não sei» a tirar a isenção.
  Pedia o campo, a pergunta e a condição na versão ao mesmo tempo; a forma está pronta (fisco.rsaaLimite e
  pede: 'rsaaLimite'). Até lá conta o prazo mínimo, e o texto da isenção diz o limite.
- **O inquilino empresa ficou fora da particularidade fiscal** (a maqueta 1 punha-o lá dentro): só aparece com um NIF
  coletivo num contrato de habitação, e lá dentro um «Não» à particularidade apagava uma resposta que dá 28 %.
- **A renda de janeiro pergunta o dia sempre** que se confirma no próprio ano, uma vez por ano e por contrato, e não
  só nos primeiros dias de janeiro; a renda do contrato supõe a atualização no aniversário do início.
- **O tipo de prédio por omissão** (D8 g): nasce «—»; «Urbano» quando há tipologia ou fração fica por decidir.
- **O campo «dos quais, fundo de reserva»** no condomínio (D9 a, sem recomendação): hoje só a frase.
- **Um campo de permilagem** na ficha: hoje a frase só aparece quando a ficha diz que as frações são do mesmo prédio.
- **«Conta mesmo com a casa vazia»** numa despesa «a confirmar»: não existe; hoje a saída é ligar a despesa ao
  contrato.
- **«É o total da casa» por omissão** fora do IMI: no IMI a resposta é obrigatória; se a quiser obrigatória em todas,
  muda-se uma regra.
- **O nome do programa no quadro 10:** «Programa de Apoio ao Arrendamento» (as instruções do Anexo F) contra
  «Programa de Arrendamento Acessível» (a parte 1 do guia); e as frases novas do guia (GUIA_REVISTO 2026-11-23),
  conferidas por ele antes do promove.
- **Outros sem resposta escolhida:** a moradia inteira arrendada com o dono a viver noutra parte (a parte arrendada
  só se pergunta por quartos); «É só meu» com nuvem sem Anular; os selos da lista dos contratos com os rótulos antigos
  (Por indicar, Declarado, Não declarado); o imóvel vendido a escolher numa receita depois da venda; o limite dos
  contratos terminados no seletor da receita (desde 1 de janeiro do ano antes do anterior).
- **Os INCERTOS de lei, por confirmar com a AT:** a segunda renovação no regime novo a 11 % (N028); o regime pela
  celebração (N086); os 5 % do 6A desde o mês a seguir à conclusão, e como declarar as rendas de antes (N091); o dia
  25/5/2026 da retenção a 10 % (N148); os 10 % no subarrendamento (N053); os gastos de dois contratos seguidos (N049);
  a diferença negativa do quadro 5 e o líquido negativo do Anexo J (N140, N142); o início das obras noutro ano
  (N116); o que o Portal faz ao colar um valor (N107); «os imóveis do mesmo país somam-se numa linha» no Anexo J; o
  número do art. 74.º no prazo das substituições; a presunção do arrendamento rural num rústico (N093, parte de
  «Não»); o vermelho do código de uma união extinta (o verificador preferia âmbar, N087).

## 2026-11-24 · O consumo à cabeça da Operação, com o gráfico de cada valor (KAN-144)
O Martinho, num ticket de QA no back office, no Samsung: «O consumo deve ser a primeira secção. Os valores
devem abrir cartões com gráficos que mostram a evolução ao longo do tempo. Devo poder selecionar o horizonte
temporal por gráfico. 1d, 7d, 14d, 1m, 3m, 1a». O consumo era a fotografia do momento, sem histórico nenhum, e a
tendência não se via.

O Consumo passa a primeira secção, antes da sessão de teste e das tarefas. Para haver gráfico tinha de haver
histórico, e não havia: a migração 0031 cria a tabela consumo_amostras (medida, instante, valor), e a vigia de
hora a hora grava lá uma amostra por hora — os números da D1 e os tectos da Cloudflare que vieram com número —
num só INSERT (o json_each de um texto JSON, um bind só) e apaga o que passar dos 400 dias
(worker/src/lib/consumo-serie.js:amostraDaVigia). A vigia pede o consumo à Cloudflare uma vez e dá-o aos
avisos e à amostra (notify.js:watchLimits aceita-o pronto); a amostra corre à parte, e uma falha dela fica no
op_log como «consumo» sem calar os avisos. A tabela não entra na cópia diária (salvaguarda.js): não são dados
de ninguém, e um ano dela eram umas duzentas páginas de consultas a mais numa invocação que já as conta.

O passado só se reconstrói onde a D1 o diz com honestidade: as contas, pelo created_at e pelo deleted_at (uma
conta apagada fica na tabela com a hora). O pedido falava também das casas e dos registos «pelos created_at»,
mas essas tabelas não têm created_at — só o updated_at e o deleted, que não dizem quando nasceram nem quando se
apagaram —, por isso começam no deploy, como os ativos, os erros, os pedidos e os tectos. O gráfico diz «Sem
dados antes de <dia>» em vez de inventar. O passado das contas faz-se uma vez: a vigia vê que a amostra mais
antiga das contas é mais nova do que a primeira conta e preenche-o, dia a dia, sem marca à parte.

Cada intervalo do gráfico é o pico nos tectos (o que interessa é se passou perto) e o valor no fim nos outros.
O horizonte é de cada gráfico e lembra-se por medida na sessão do browser, como o Martinho pediu («por
gráfico»), e abre no 7d. O gráfico é escrito no guião (o back office não tem o graficos.js da app) mas lê-se
como os da app, com a leitura no canto e o gesto horizontal. O «Casas · registos» do resumo partiu-se em dois
quadrados para cada número ter o seu gráfico; o resumo diário e o /uso do Discord ficam iguais.

## 2026-11-24 · Staging, Adiado e Produção; a pílula «Tickets»; o promove só do que está em Staging (KAN-155 a KAN-158)
O Martinho, em quatro tickets de QA no Samsung: «Quando disser promove, só promoves o que estiver na coluna para
produção», «Deve haver a opção para enviar para produção (staging) ou adiar a produção», «O pill de qa deve mudar
de nome. Não é só para QA, é para todos os tickets» e «A skill qa deve desaparecer. Já não faz sentido. Fica tudo
como kanban». Até aqui o Aceitar de Human Tests levava o cartão a Concluído, e o promove levava o dev inteiro ao
main num PR com merge commit: tudo o que estava no dev ia junto, testado ou não, e um cartão aceite não dizia se ia
ou ficava.

**As colunas.** O Aceitar passa a ter duas saídas, com os nomes que ele escolheu: «Enviar para produção» leva o
cartão a **Staging** (vai no próximo promove) e «Adiar a produção» a **Adiado** (resolvido e testado, mas fica no
dev; vai a Staging quando ele quiser). Concluído passa a chamar-se **Produção** e é para onde o promove leva os
cartões de Staging depois do deploy de produção. O id fica `concluido`: está no qa_tickets.status, nos scripts e em
dezenas de regras, e mudar o nome não pede migrar nada disso. Staging e Adiado são fixas (a automação usa-as) e de
fim (contam como feitas num épico e, num ticket de QA, o resolved_at fica posto). Os cartões que já estavam em
Concluído ficam em Produção: são o histórico, e só daqui para a frente o Aceitar vai a Staging. A migração é a 0032.

**A pílula.** A pílula do dev chama-se «Tickets» e lista todos os cartões que não estão em Produção, por coluna,
porque quem testa quer ver tudo o que está por acabar e não só os tickets que escreveu. Os cartões dos pedidos das
pessoas aparecem só com a chave e o título: a pílula abre-se com as contas de teste do /test, e o texto, o nome e o
email de quem pediu ajuda não são para elas. O filtro faz-se no servidor, não no ecrã.

**A skill qa acabou.** O cartão de um ticket de QA trata-se como os outros, pela skill kanban e pelo
scripts/kanban.mjs: o comecar, o resolver e o reabrir levam o ticket com o cartão na mesma escrita, o ticket
primeiro (worker/src/lib/kanban.js:ticketQaNaColuna, a regra que as rotas e o scripts/qa.mjs já usavam), o
resolver grava a resolução no ticket (a nota, o commit e o que testar, que é o que a pílula mostra) e a fila mostra
o ticket por extenso (quem, a gravidade, o contexto do ecrã, a captura e a resolução anterior), com a captura a
descarregar-se pelo anexo. Havia duas maneiras de mexer no mesmo cartão, com regras quase iguais, e a de QA obrigava
a saber o id do ticket em vez da chave. O scripts/qa.mjs fica como módulo do kanban.mjs (o contexto, o «quem», a
nota) e como ferramenta de recurso; nenhuma skill o manda usar. A skill ticket fica, porque tem os tickets de
produção; os pedidos das pessoas continuam a ser dela.

**O promove selectivo.** O promove leva só os commits dos cartões em Staging, por cherry-pick, num ramo
`promover/AAAA-MM-DD` a partir do main (o scripts/promover.mjs, e a skill promove com o fluxo). Cada commit diz os
KAN-N na mensagem, e é por eles que se sabe de que cartões é. Um commit que também traz um cartão que não está em
Staging, um sem KAN-N, um cujos cartões já estão em Produção mas que nunca chegou ao main, ou um de um cartão fora do
quadro pergunta-se ao Martinho antes do ramo, sempre. O cherry-pick é com `-x`, para o trailer «(cherry picked from
commit …)» dizer de onde veio cada commit: é por ele (e, sem ele, pelo patch) que o próximo plano sabe o que já foi,
e que o `publicado --prod` do scripts/ticket.mjs reconhece um commit do dev que chegou à produção sem ser
antepassado do main. Um cherry-pick que não aplica limpo pára o ramo e pergunta-se: nunca se resolve um conflito às
cegas. A exceção é o web/versao.json, que não se escreve à mão (um desencontro com o web/avisos.js faz a app
recarregar em ciclo): gera-se do avisos.js do ramo com o scripts/versao.js, no conflito e no fim, e confere-se a
versão e a VERSAO_MINIMA contra as do main e do dev. O script nunca faz push nem abre o PR: isso fica com o
Martinho, e o PR junta-se com merge commit, para os trailers chegarem ao main. Depois do deploy de produção, o
`promover.mjs fechar` leva a Produção os cartões de Staging cujos commits estão todos na etiqueta `publicado`.

O preço: o main deixa de ser um antepassado do dev. Os commits do dev que já foram por cherry-pick continuam a
aparecer no `git log origin/main..origin/dev`, e só o plano (pelos trailers e pelo patch) sabe que já lá estão.
Foi a escolha do Martinho («só os commits desses cartões»), e a alternativa — um ramo por cartão, ou
reverter no main o que não vai — trocava um log menos limpo por conflitos maiores a cada promove.

## 2026-11-25 · A data de celebração à vista, e as explicações do bloco fiscal no «?» (KAN-160, KAN-161)
Dois tickets de QA do Martinho, os dois escritos no telemóvel com o «Editar contrato» aberta: «Em vez de uma
seleção se o contrato foi assinado noutro dia, deve haver um seletor de data pré-preenchido com o dia de
hoje.» e «As especificidades do IRS têm muito texto. Cada uma deve ter um "?" que abre um modal a explicar.»
Medido no 8789, a 384×785, num contrato declarado com a particularidade fiscal aberta: 1441 caracteres de
texto à vista no grupo do contrato perante a AT; depois, 604.

A celebração. O interruptor «Foi assinado noutro dia» obrigava a um passo a mais para a data que decide o
regime da redução (2019, 2024, setembro de 2026). Fica um campo de data sempre à vista no declarado. Hoje só
nos novos (decisão do Martinho, às perguntas de 2026-11-25): um contrato novo abre com hoje; um que já existe
e não tem celebração abre com o início, porque em branco a app sempre contou o início — e o dia do início
grava-se em branco, que quer dizer o mesmo, para um contrato antigo aberto e gravado sem mexer não mudar de
regime nem ganhar uma data que ninguém escreveu. Um contrato é novo enquanto o id do formulário não está na
base (o ctModal sem id cria um id novo que só entra ao guardar). A data que veio do início segue-o quando o
início muda, até ser escrita à mão: sem isto, corrigir o início de um contrato antigo gravava o início de
antes como dia da assinatura. O risco do hoje está num contrato antigo registado agora: a assinatura depois
do início diz-se por baixo, na cor de aviso («Esta data é depois do início (…). Se assinaram antes ou no
próprio dia, corrige-a.»). Depois de lida uma vez, a data em branco de um novo é o início, e não volta a hoje
num repaint (quem escreveu o dia do início não o vê trocado).

O «?». A lei, o que é e onde vai no Anexo F saíram de baixo das perguntas para uma janela por cima do
formulário (decisão do Martinho: explicações no «?»). Já havia janela por cima de janela — o openModal
empilha, a de baixo fica inerte e sem ids e volta intacta —, por isso não nasceu componente novo: a janela é
um openModal com o título da pergunta, o texto e um «Fechar». O texto lê-se no toque, do contrato como está
escrito, porque várias explicações mudam com as respostas (a finalidade DHD, a categoria B ligada, a isenção
escolhida, o prazo do IHRU pela celebração); e lê-se ANTES de a janela abrir, porque o openModal tira os ids
à de baixo. O «?» fica fora do <label>: dentro, era o primeiro elemento rotulável e o rótulo rotulava-o a
ele em vez do campo, e o nome dele («Explicar: …») entrava no do campo. Por baixo de cada pergunta ficou só o
que diz deste contrato agora, quando o há: as frases partiram-se das que já existiam, sem reescrever a lei.
Os «Em branco: …» ficaram à vista, por serem a regra dos formulários. Os encargos do inquilino e o imposto,
fora do bloco fiscal, ficaram como estavam.

## 2026-11-25 · Os subtickets KAN-N-X e o «O que testar» em lista numerada (KAN-159, KAN-162)
O Martinho, em dois tickets de QA no telemóvel: «Os passos a seguir para testar devem estar formatados como lista
numerada» e «Um ticket do kanban que tenha várias coisas para testar deve abrir vários subtickets. Devem ficar com o
número do ticket pai com "-X" no final», com o comentário «Aplica aos tickets em aberto». Até aqui cada cartão
resolvido chegava a Human Tests com um «O que testar» só, muitas vezes com várias coisas diferentes seguidas num
parágrafo corrido: ele testava tudo de uma vez, e uma coisa que falhava devolvia o cartão inteiro a A fazer,
escondendo as que tinham passado.

**Uma coisa a testar, um subticket.** Perguntado, escolheu cartões próprios, com o pai a segui-los, mas não um
cartão por passo: um subticket é uma coisa diferente a testar, com os seus passos numerados; um teste de vários
passos é um subticket só. Quem decide as divisões é quem resolve (o Claude, no scripts/kanban.mjs resolver, com um
`--teste "Título :: passos"` por coisa), porque é quem sabe o que mudou e o que pode falhar sozinho. O `--testar`
de sempre fica para um teste só. Os cartões que já estavam em Human Tests partem-se com o `partir`, um a um, porque
separar os passos em coisas diferentes é juízo e não regra.

**A chave no modelo.** O kanban_cartoes.numero é NOT NULL UNIQUE desde a 0028, e as rotas, o quadro, a pesquisa, o
endereço do cartão e os scripts procuram todos pelo numero e escrevem a chave com o chaveDe. Um subticket podia ter
um numero do contador e a chave guardada à parte, mas isso queimava números KAN (o KAN-163 passava a ser um
subticket escondido) e pedia que trinta sítios soubessem ler outra coluna. Ficou o numero do pai e o X num inteiro
negativo, -(N × 1000 + X), mais a coluna sub com o X (a 0033, só aditiva): o chaveDe e o numeroDaChave conhecem os
dois, o contador sobe pelo MAX(numero) e um negativo nunca o mexe, e nenhum numero de subticket bate numa chave
KAN-N. O preço é o teto de 999 subtickets por pai. O X conta de 1 por pai e não se repete (um subticket trocado por
outro guarda o seu).

**O pai segue os filhos.** As regras que o Martinho não detalhou, e que ficaram: todos os subtickets em Staging → o
pai vai a Staging; todos em Staging ou Adiado, com algum Adiado → o pai vai a Adiado, porque um commit não se
promove aos bocados (o promove lê o KAN-N do pai na mensagem, e um subticket adiado deixa o commit no dev); um
subticket comentado (volta a A fazer) → o pai volta a A fazer; resolver o pai de novo traz para Human Tests os que
voltaram a A fazer, e, com um `--teste` novo, troca os que ainda não foram aceites pelos novos (os aceites ficam,
porque o Martinho já os testou). Um desvio do pressuposto, pelo código: o pai só segue quando está em Human Tests,
Staging, Adiado ou Produção. Em A fazer e em Auto Tests alguém está a trabalhar nele, e um subticket aceite a meio
não o deve tirar da fila antes de o resolver. Cada mudança automática fica no histórico do pai assinada pelos
«Subtickets» (com o subticket e quem mexeu) e no rasto como `kanban.seguir`, para se ver que não foi uma pessoa.
Enquanto algum subticket espera em Human Tests, o pai não tem o Aceitar, nem na pílula nem no quadro: decide-se em
cada subticket, que é o que ele pediu, e evita um pai aceite com testes por fazer. Um cartão sem subtickets funciona
como antes.

**A lista numerada.** O texto continua a guardar-se como texto («O que testar: 1. … 2. …»): a lista é só a forma de
o mostrar, e um texto sem passos fica como sempre. A regra de partir os passos é uma só (lib/kanban.js:passosDoTexto),
porque a pílula e o back office são código diferente e duas regras parecidas acabavam por divergir; a pílula, que
não importa módulos, tem uma cópia, e o guião do back office outra (um guião String.raw não leva o texto de outro
ficheiro sem quebrar a regra de ser o texto dos seus ficheiros tal e qual); um teste obriga as três a serem iguais
letra a letra.

## 2026-11-26 · O Lab e os modelos de dados (KAN-167)

O Martinho pediu que os dados de teste deixassem de ser um exemplo fixo: cenários prontos, gravar a conta como
modelo novo, renomear e ordenar, e um cenário novo sempre que um ticket precise de dados que não há (vários subtickets
do IRS voltaram com «não há dados para testar»). Decidiu: a pílula passa de «Tickets» a «Lab», com o frasco, porque já
não é só para bugs; os modelos são de cada pessoa (o dono das contas de teste), e os que o Claude cria para um ticket vão
para quem o escreveu; usar um modelo substitui os dados da conta de teste em que se está, depois de confirmar; os modelos
escritos em código geram as datas ao carregar, relativas a hoje, para não envelhecerem, e os gravados da conta guardam as
datas tal como estavam. O Exemplo completo é o mesmo dadosDoExemplo do «Carregar exemplo».

## 2026-11-27 · O IRS que o Martinho testou no telemóvel: a situação fiscal à cabeça, a folha de cálculo e a parte de cada quarto (KAN-126, KAN-127, KAN-128, KAN-129, KAN-152, KAN-153, KAN-154, KAN-170)

A situação fiscal passou para a cabeça da Declaração (KAN-127-17). O Martinho pediu-a «logo no início», com os textos
de ajuda num «?» e só uma ou duas linhas para se saber se o botão interessa. Troca a maqueta 6 da vaga V8 (D8), que a
tinha posto no fim: o cartão é o primeiro, antes dos números, porque é a situação que decide o que entra neles (a
conjunta junta as rendas do cônjuge e o imposto muda). As explicações foram para trás de um «?» por escolha, e o «Quem
tem dispensa?» saiu (a explicação está no «?» da dispensa).

Os números da Declaração abrem numa janela, como os da Visão geral (KAN-170): o porquê a abrir por baixo deixava a
página «muito comprida».

O Anexo F exporta-se numa folha de cálculo .xlsx, e não em CSV (KAN-126-8). A captura do Martinho mostrava «ï»¿"ano"»
na primeira célula: a app do Google Sheets no Android lê o CSV como Latin-1 e ignora a marca de ordem de bytes, por
isso a correção de 2026-11-26 (os acentos no cabeçalho, para o Sheets da web adivinhar a codificação) não chegava ao
telemóvel. Das três saídas (juntar o .xlsx, o CSV em Latin-1, trocar), o Martinho escolheu trocar. O .xlsx escreve-se
no aparelho, sem bibliotecas (a CSP não deixa carregar de fora): um zip sem compressão, com o CRC32 calculado. O CSV
dos Movimentos não foi pedido e fica.

A parte arrendada de um imóvel por quartos passou a ser uma parte por quarto (KAN-152-1). O Martinho perguntou «Onde
escrevo a parte arrendada? Devo fazê-lo nos quartos? Cada quarto tem uma parte atribuída?», e escolheu, entre manter
o campo único da casa e uma parte por quarto, a parte por quarto: fica certo com quartos de tamanhos diferentes e
quando mudam a meio do ano, porque a app soma, dia a dia, as partes dos quartos com contrato. Os quartos sem parte
dividem em partes iguais o que sobra até 100 %. O campo único (de 2026-11-23, nunca em produção) saiu.

Copiar um valor da Declaração levava o espaço dos milhares (KAN-153-2): os valores estavam dentro de cartões que se
tocam (o .tap traz o user-select:none), e as linhas levam o espaço no próprio texto. Um copiar dentro da página passou
a limpar os euros e o NIF, venha de onde vier.

Os cartões que «não apareciam» (o Anexo J de um imóvel em França, KAN-129-2; o aviso dos donos num imóvel novo,
KAN-154-4) tinham a regra certa: só aparecem com rendas no ano. O que faltava era a página dizer porque não havia
nada; o vazio e o cartão do Anexo J passaram a dizê-lo. O corte do valor no cartão «Fora do Anexo F» (KAN-129-5) era
o min-width:0 das linhas a deixar o valor encolher.

## 2026-11-27 · O contrato e os planeados como o Martinho os testou: a taxa, a comunicação, os encargos do inquilino e a renda paga em parte (KAN-169, KAN-126-10, KAN-127-18, KAN-129-3, KAN-129-4)

O «Escrever outra taxa» era um botão fantasma, que se lia como texto solto, e a dica do imposto, posta fora do
.form, ficava por cima do campo (a margem negativa do .ct-colado conta com o espaço da grelha) (KAN-169).

As isenções 6H e 6F no contrato (KAN-126-10) estavam certas no motor: o teste estava mal escrito (um contrato sem
isenção mostra a particularidade desligada e «Nenhuma»; e «aparece só X» é falso, porque os programas do 6D também se
oferecem). Ficou a frase que nomeia a isenção que as datas abrem, para se saber que ela existe sem ligar nada, e o
modelo «Isenções 6H e 6F» passou a trazer também um contrato com cada uma já escolhida.

A comunicação da duração (KAN-127-18) tinha a condição certa, mas vivia no fim das notas do «Perante a AT», depois de
um parágrafo longo: o Martinho não a viu. Passou para a cabeça do cartão.

O encargo a cargo do inquilino (KAN-129-3) só passava à frente as ocorrências vencidas, e o planeado continuava na
lista com a próxima do mês seguinte; desmarcar perdia a quota do mês. Passou a suspender o planeado (fora da lista, do
«Por confirmar» e do calendário) e a devolver as ocorrências desde r.saltadoDesde ao desligar. O contrato não guarda
desde quando o encargo é do inquilino, por isso vale para o contrato todo, como o datasEmFalta já fazia.

A renda paga em parte (KAN-129-4) deixava o resto em dívida (D115), mas o «Por confirmar», o sino e a Visão geral
mostravam a renda inteira. Passaram a mostrar o resto, e as fichas do contrato e do inquilino as rendas por receber.

## 2026-11-27 · O Lab para uma sessão de testes seguida: tocar no modelo, setas entre tickets, Para depois e os subtickets por pai (KAN-165, KAN-167, KAN-168, KAN-171, KAN-172, KAN-173, KAN-174, KAN-164)

Pedidos do Martinho escritos no Samsung enquanto testava. «O clicar no cartão conta como selecionar o modelo de dados»:
tocar na linha usa o modelo, e o botão «Usar» saiu. Arrastar um modelo levava a janela: a folha pegava em qualquer
gesto que começasse no corpo, também no da pega; passou a não pegar num gesto que começa num elemento que se arrasta
por si, em todas as folhas. As setas e o deslize no topo dos tickets, e a janela a seguir para o que ficou no lugar
depois de uma decisão, para continuar a testar sem voltar à lista. «Devo poder mover um ticket de Human Tests para
Depois»: o Para depois, com o Voltar a Human Tests, e o pai de um subticket em Para depois a ficar em Human Tests (os
pormenores ficaram como pressupostos, para ele corrigir). Os subtickets com a aparência de um ticket, juntos e cada
grupo de um pai só: quando o pai voltava a A fazer, os subtickets de pais diferentes apareciam juntos como se fossem do
mesmo.

O KAN-165 (os anexos nos tickets) ficou preso em A fazer sem nada por fazer: o comentário de teste do Martinho devolveu
o subticket, e o pai com ele; aceite o subticket, o pai já estava em A fazer, onde não segue os subtickets. É o
comportamento escrito (em A fazer o cartão é de quem o trata), e resolveu-se de novo.

Uma escolha de sim/não é sempre o interruptor, nunca uma caixa de visto (KAN-172: «Quero o pill»): o input desenha-se
como o .interruptor pelo CSS, para não mexer em nove ficheiros; ficam caixas as listas de seleção, a marca das tarefas
na lista e os termos. O código da freguesia preenche o distrito e o concelho (KAN-173), com os códigos do INE (revisão
de 2025), conferidos com a tabela da AT de 2025; os nomes das freguesias só das repostas em 2025, porque a lista
completa do INE é um ficheiro por descarregar, e descarregar pede o sim do Martinho.

As ligações do guia a um artigo de lei (KAN-164, reaberto: «O link deve ser para o documento no Diário da República, e
não para o artigo em si») vão ao documento consolidado do DR, com um fragmento de texto (#:~:text=Artigo N.º-,epígrafe)
para o browser saltar para o artigo. A página do artigo tem o texto, mas no telemóvel abre com o «Relacionados» e o
«Em vigor» por cima. O DR não tem âncoras nem um parâmetro para o artigo, e desenha o diploma depois de a página
carregar: o salto só acontece quando o texto chega a tempo (nos códigos grandes, o CIRS, o EBF, muitas vezes não), e
sem ele o documento abre no topo.

## 2026-11-28 · As respostas do Martinho à ronda de 11-27: as freguesias do INE, o pai virtual, os movimentos numa folha de cálculo e os Termos (KAN-173, KAN-171, KAN-174, KAN-175, KAN-176)

Os nomes das freguesias vêm do INE (KAN-173, reaberto: «Sim. Guarda a versão atual. Se houver alterações, consegues
atualizar»): a exportação total do SMI, versão V00017 (Revisão 2025), guardada tal como veio em
scripts/dados/freguesias-ine/, com o pedido, a data e o sha256 no fonte.json. O web/freguesias-ine.json é gerado dela
pelo scripts/freguesias-ine.mjs, carrega só quando o formulário do imóvel abre (não pesa no arranque de toda a gente) e
fica na SHELL do service worker, para o formulário funcionar sem rede. O distrito e o concelho continuam nas tabelas do
freguesias.js, conferidas com a lista pelo `conferir`; dois nomes de concelho passaram a ser os do INE (Castanheira de
Pêra, Vila da Praia da Vitória). O `verificar` e o `atualizar` correm à mão quando o INE publicar uma revisão: um cron
seria decisão do Martinho.

Os movimentos exportam-se numa folha de cálculo .xlsx (KAN-175, «Passa»), como o Anexo F desde o KAN-126-8: o CSV
abria mal no Google Sheets do telemóvel. O cabeçalho fica com os nomes técnicos de sempre, para não partir as folhas que
já os leem, e a data vai como texto AAAA-MM-DD, porque o escritor não tem datas. O escritor passou para a base
(copias.js:xlsxBytes), porque a base não chama um serviço sem guarda; o Anexo F sai igual byte a byte.

Os Termos dizem «a folha de cálculo» onde diziam «o CSV» (KAN-176, «Agora»), e a versão dos documentos subiu para
2026-11-28 dos dois lados: um texto legal que muda em silêncio é sempre o que a pessoa leu. A cláusula veio do a60edf4
(KAN-126), e por isso o KAN-176 não vai a produção sem ele.

O pai de um cartão partido em subtickets é virtual (KAN-171, KAN-174). Ao pressuposto «um subticket em Para depois deixa
o pai em Human Tests», o Martinho respondeu: «O pai é virtual. É o resultado de todos os filhos. Portanto, onde houver
subtarefas, deve haver um "container" que é o pai». Para depois fica entre Human Tests e as colunas de fim: enquanto há
um filho por testar agora, o pai está em Human Tests; quando os que sobram estão todos em Para depois, o pai vai para
lá, e o commit dele não vai no promove. Na pílula e no quadro, o pai deixa de ser uma linha e passa a ser o contentor
dos filhos em cada coluna. Não se decide nem se move à mão. O comentário no pai devolve a A fazer os filhos que esperam
em Human Tests («Devolve os filhos», 2026-11-28): ficar só escrito no pai escondia-o da fila de quem programa, que só
lê A fazer e Auto Tests. Os de Para depois ficam, porque estão de lado por decisão de quem testa. No quadro, os subtickets ficam irmãos na lista e o contentor é o cabeçalho com o contorno
desenhado, para o arrasto não mudar. «Onde houver subtarefas» lê-se como os subtickets: as Subtarefas comuns e os
épicos ficam como estavam.

## 2026-11-30 · A ronda do kanban de 30/11: a seta das janelas, o seletor da coluna, a página IRS, os quartos, o «É só meu», as rendas pagas em parte, o Lab e a pílula (KAN-129, KAN-151, KAN-152, KAN-153, KAN-154, KAN-171, KAN-174, KAN-177, KAN-178, KAN-179, KAN-180, KAN-181, KAN-182)

A coluna do Anexo F de uma despesa volta a ser sempre o seletor (KAN-181). O Martinho testou a linha de leitura com
«Mudar» da maqueta 3 (N064, D8) e escreveu «O botão de mudar a coluna do IRS não deve haver. Deve manter o dropdown
menu»: um toque a mais para mudar o que ele quer ver e mudar logo. A regra da categoria continua à cabeça, como a
primeira opção («Pela categoria: …»), e a regra geral do art. 41.º fica sempre por baixo.

A página chama-se só «IRS» (KAN-153): «Se pode haver mais anexos, então a página deve chamar-se só IRS, e não anexo
F». Desde a ronda 2 a página tem o Anexo J por titular e a categoria B fora do Anexo F. O PDF e a maqueta da montra
dizem o mesmo; as Novidades antigas ficam como foram escritas.

As janelas empilhadas têm a seta para trás e o X fecha todas (KAN-180, pedido do Martinho no ticket 403b465e). A seta é
um passo atrás e pergunta só por essa janela; o X pergunta uma vez se alguma tiver alterações. Na pergunta «Sair sem
guardar?» o X e a seta são o caminho seguro, porque quem carrega no X de uma pergunta quer fugir dela, não deitar fora
o trabalho. O véu, o Escape, o «voltar» do Android e o arrasto continuam a ser um passo atrás: são gestos de recuar,
não de sair. Com uma janela só nada muda.

Os quartos de um imóvel por quartos são cartões, com o cabeçalho alinhado às percentagens (KAN-152-5: «Cada quarto
deve ter o seu cartão horizontal. A 1a linha deve estar alinhada com as percentagens»). O remover depois da parte
deslocava o «Parte da casa» para o fim da linha; o cabeçalho usa agora as colunas dos cartões.

O «É só meu» dá sinal e não repete (KAN-154-6: «tive de clicar várias vezes. Não tive nenhum feedback»). Com sessão, a
resposta vai ao servidor e o ecrã só mudava quando ela voltava; cada toque mandava outra proposta. O botão fica ocupado
logo ao toque e o aviso sai quando a resposta chega, não antes (a app não afirma antes de saber).

A renda moderada paga com dois meses de uma vez (KAN-151-2: «Como posso associar um movimento a 2 rendas?»): um
movimento não se associa a duas rendas, e não precisa. Lança-se um só movimento com o valor das duas, e o teste das
rendas moderadas divide o recebido pelos meses em vigor (N013). O cenário «Renda moderada paga de uma vez» mostra-o no
Lab. O aviso que pede para partir um pagamento de vários meses dizia que «o limite das rendas moderadas» se contava
assim, o que deixou de ser verdade com a N013 e provavelmente motivou a pergunta: passou a falar só dos meses.

As rendas pagas só em parte entram no «Registar as rendas em falta» com o resto escrito (KAN-129-9: «Deve aparecer com o
valor em falta como predefinição»). O Martinho decidiu tratá-lo apesar de o KAN-129 estar bloqueado pelo KAN-128, que
só estava em Para depois por um subticket adiado. O resto calcula-se pelas funções que já o davam (ctRendasEmDivida,
recRestoDaRenda), sem segunda conta.

No Lab, os modelos procuram-se pelo nome, o modelo atual atualiza-se com os dados de agora, e as linhas deixam de ter
selos da origem (KAN-179). O atual é o último usado ou gravado nessa conta, lembrado no aparelho, sem coluna nova na
qa_modelos. Atualizar um cenário de base transforma essa linha num modelo gravado e o cenário volta a nascer, para
nunca se perder o cenário do código; o momento da atualização fica no resumo gravado, porque a coluna atualizado_em muda
também ao renomear e ao reordenar.

O pai em A fazer segue os filhos (KAN-171). O comentário de teste no pai devolveu-o com os filhos a A fazer; o Martinho
aceitou os filhos a partir de lá, e o pai, que em A fazer não seguia, ficou preso com os dois em Staging. Como o pai é
virtual («o resultado de todos os filhos», 2026-11-28), A fazer passou a seguir; Auto Tests não, porque é o Claude a
trabalhar nele. O cabeçalho do contentor aparecia cru no back office porque as regras novas tinham ficado fora do bloco
do QA, o único que o back office recebe; um teste guarda-o agora (KAN-174). O menu do «Mover» saía do ecrã no back
office: a correção do KAN-121 vivia no componentes.js, que o back office não carrega, e a camada recebeu a mesma
(KAN-177). «Devo poder mudar o nome das colunas no kanban. O pill segue sempre o kanban»: os nomes saem do quadro em
todo o lado, e as ações que não são colunas ficam como estavam (decisão de 2026-11-24) (KAN-178). O épico na pílula
mostra-se como no quadro, num cartão próprio (KAN-182), para o commit não ficar preso ao épico do IRS no promove.

## 2026-11-30 · O nome da coluna muda-se no próprio quadro (KAN-178)

«Devo poder alterar o nome também diretamente no kanban. Um kebab ao lado das setas para reordenar» (KAN-178-1). O ⋯ do
cabeçalho da coluna leva as mesmas ações do ⋯ das Colunas, porque é o que o kebab de uma coluna faz e as ações já
existiam; só o master o vê, como a lista e as rotas. As de ordem dizem «para a esquerda» e «para a direita», porque no
quadro as colunas estão lado a lado. Vindo do quadro, cada ação fecha a janela em vez de abrir a lista, porque quem está
no quadro quer ver o resultado lá.

## 2026-11-30 · Na importação do Splitwise escolhe-se a coluna de cada campo (KAN-185)

«Ao importar do splitwise, devo poder atribuir colunas do splitwise às colunas dos movimentos criados na app» (ticket de
QA 4d285156, «bloqueia»). A janela só dizia que colunas tinha adivinhado: um cabeçalho que o SW_COLS não conhece deixava
todas as linhas sem data, e uma coluna a mais antes das pessoas contava como uma pessoa do grupo, e entrava na pergunta
de quem não é dono e na quota. Os cinco campos que a importação lê passaram a seletores, já com o que a app adivinha.
São só as colunas: um mapa das categorias do Splitwise para as da app fica de fora, porque o mapCat já lê a categoria e
a descrição. A mesma coluna em dois campos deixa o outro em «Nenhuma», em vez de dar erro, porque o caso típico é trocar
duas colunas e o erro encravava a troca. A chave da linha segue as colunas escolhidas: é a regra de sempre (as colunas
do CSV), e não muda o que o D11 e o D122 a D129 fazem com as linhas.

O mesmo dia, depois do comentário do Martinho com o CSV do grupo dele («Este é o formato exportado pelo splitwise»): os
cabeçalhos já eram os que a app conhece (Data, Descrição, Categoria, Custo, Moeda), mas o ficheiro vinha codificado duas
vezes («DescriÃ§Ã£o», «Martinho FÃ© Santos»: o UTF-8 lido como Latin-1 e gravado outra vez, pelo WhatsApp por onde
passou). A descrição não se encontrava, as 90 despesas entravam como «Despesa Splitwise» e as categorias com acentos
iam a «Outros»: era isto que os seletores não resolviam, porque o texto continuava estragado. A importação passou a
repará-lo ao ler, só quando os bytes dão UTF-8 válido, para um ficheiro bom nunca mudar. O mesmo ficheiro trazia um
«Liquidar todos os saldos» em «Geral», que entrava como despesa de 261,59 €: passou aos nomes do acerto.

## 2026-11-30 · Os avisos do IRS que mandam fazer levam o botão que o faz, e os cinzentos o «Já vi» (KAN-183, KAN-184)

«A app diz para ver a categoria do IRS, mas não consigo alterar a categoria na receita» (ticket de QA 9019f2cd). O
seletor funcionava: no 8788, a 384 com toque, numa casa de um dono e numa partilhada entre contas, a categoria mudava,
gravava e chegava à outra conta. Perguntado, o Martinho «não achou onde»: procurava a «categoria do IRS», como a coluna
do Anexo F das despesas, e o aviso dizia «Rendas › Indemnização» sem dizer que são a Categoria e a Subcategoria. O aviso
e a dica da receita passaram a dizer os dois campos, e o aviso de um só movimento leva «É uma indemnização» (decisão
dele). Com vários não, porque nem todos são indemnizações. Com um contrato para ligar, o botão abre a receita já mudada
em vez de gravar, porque o aviso pede também o contrato e o Cancelar deve deixar tudo como estava.

«A app diz para rever os movimentos, mas não há forma de retirar esse aviso» (ticket de QA 30a181e5). O aviso das
despesas que a AT não aceita só saía escolhendo a coluna em cada despesa, e nada o dizia. O Martinho escolheu as duas
saídas: «Confirmar as N» neste aviso, que escreve a coluna «Não dedutível» em cada uma, porque a decisão fica nas
despesas e uma nova volta a aparecer; e «Já vi» nos outros avisos cinzentos, que só informam. O «Já vi» é por pessoa,
nas definições da conta, como o silenciar dos prazos, e a marca é o texto do aviso, para voltar quando muda. Esconde só
na lista da página: o PDF, o CSV e o texto são o que se leva para a declaração, e levam todos.

## 2026-11-30 · O Lab do back office sai do caminho das respostas-tipo (KAN-186)

«No backoffice de prod, carregar num ticket dá rota desconhecida. Há 3 tickets que já foram resolvidos mas continuam em
resolução» (ticket de QA 44a04bb8). Abrir um pedido pede o detalhe e as respostas-tipo (GET /api/equipa/modelos) ao
mesmo tempo. O Lab (KAN-167) pôs os modelos de dados do back office no mesmo caminho, e o index.js encaminhava-o para o
Lab antes das rotas da equipa: fora do dev o Lab responde 404, e nenhum pedido abria. Chegou à produção no promove da
manhã (PR #184). No dev, o mesmo caminho dava os modelos do Lab no lugar das respostas-tipo. O Lab passou a
/api/equipa/lab/modelos, porque as respostas-tipo são mais antigas e o guião já as chama por esse nome. Os três
pedidos presos (os da Marina, com a resposta proposta desde as 13:31) não se fecham daqui: fecha-os quem envia a
resposta no back office, que voltou a abrir.

## 2026-11-30 · A ficha do movimento anda pela lista filtrada (KAN-187)

«Devo poder navegar pelos gastos filtrados (se aplicável) com setas como nos tickets» (ticket de QA b623d238), escrito
a conferir as despesas que a Análise aponta. O molde é a janela dos tickets (KAN-168), mas o código é da base
(componentes.js, a ficha com nav), porque a pílula é do dev. A ordem é a da lista quando a ficha abriu e não muda por
baixo de quem confere; o que sai do filtro ou é apagado sai dela. A linha continua a chamar txView, porque os testes,
o percurso e o rasto contam com isso: é o clique, na captura, que diz que veio da lista. Só a ficha do movimento leva
setas, e apagar pelo ⋯ continua a fechar a janela, com Anular.

## 2026-11-30 · A coluna do Anexo F muda-se em vários movimentos pela seleção (KAN-188)

«Devo poder atribuir categoria do IRS em "massa" vários movimentos selecionados. Fazer 1 a 1 demora muito tempo»
(ticket de QA 0243308a). Numa despesa, a «categoria do IRS» é a coluna do Anexo F (como no KAN-183, o Martinho chama
assim à classificação). Vive nas janelas que já existem, Categoria e Editar, porque a barra não leva um quinto botão
a 375px. Escreve-se só onde o formulário mostraria o seletor: numa casa de uso próprio sem contrato, uma coluna escrita
fazia a despesa contar na Declaração. Os movimentos de outra pessoa ficam fora do Aplicar inteiro, porque o servidor já
recusava a mudança e ela sumia no pull seguinte. O Aplicar, que não tinha, ganhou o Anular.

## 2026-12-01 · A barra da seleção dos Movimentos tem só Editar e Apagar (KAN-188)

«Sendo que o botão editar já permite fazer o mesmo que os outros 2 botões, não faz sentido haver esses dois»
(comentário do Martinho no KAN-188-1). O Editar já mudava a categoria, a subcategoria, a coluna do Anexo F e as
etiquetas, e os botões Categoria e Etiquetas repetiam-no. Perguntado se o ecrã largo, que não tinha Editar e mostrava
«Mudar categoria» e «Adicionar etiquetas», ficava como estava, o Martinho escolheu a mesma barra em todos os tamanhos.

No mesmo cartão: «Quando faço long press, a página faz scroll para o topo». Medido a 384px com 117 movimentos: o
scrollY passava de 4021 para 0. Não era só o toque longo: qualquer repintura dos Movimentos a meio da lista fazia o
mesmo, até a da sincronização. O render media as abas da área antes de a lista estar cheia, e o browser prendia o
scroll a 0 com a página mais curta do que o ecrã. Os 39px que sobravam eram do cabeçalho, que só vestia a seleção
depois de pintar. As abas passaram a medir-se com a vista inteira, e a seleção veste o cabeçalho antes do render.

## 2026-12-01 · Na APK, o Google entra pelo browser (KAN-189)

«Em prod, no apk não é possível fazer login com o GOOGLE. O ecrã fica branco depois de selecionar a conta google»
(ticket de QA 729fbf87, bloqueia). A Google não deixa entrar dentro de uma WebView, e o popup do botão dela, na APK,
abria no browser do sistema sem window.opener: escolhia-se a conta e a página ficava em branco. Havia três caminhos:
nativo (a Credential Manager do Android, com dois clientes OAuth Android a criar na consola da Google), pelo browser
(um Custom Tab e uma tabela nova), ou só um aviso. O Martinho escolheu o browser, sem mexer na consola da Google.

O desenho é o do PKCE (RFC 7636), com um código no regresso. O verificador nunca sai da app, e o código vai do
browser para a app de quem entrou. Só com o verificador, quem mandasse a outra pessoa uma ligação com o seu desafio
ficava com a sessão dela; só com o código, quem apanhasse o endereço de regresso não tinha o verificador. Um desafio
repetido derruba a linha (409): nem o primeiro a gravar entra. O token da Google não se grava, e a página do browser
não cria sessão. A entrada com o Google não se prova no dev, porque a porta do dev só abre às contas de teste
@rendorium.com, que a Google recusa: prova-se localmente com uma ponte falsa, e em produção depois do promove.

## 2026-12-02 · A ficha com setas fica na altura máxima (KAN-187)

«Funciona, mas a altura da janela muda com o conteúdo, e é fácil de clicar fora da janela por engano» (o Martinho, no
KAN-187-1). A ficha tinha a altura de cada movimento: na folha de baixo, um movimento mais curto baixava o cabeçalho,
as setas fugiam do dedo e o toque seguinte caía no fundo, que fecha a janela. Uma altura que só cresce continuava a
mexer as setas quando vinha um mais comprido. Por isso, com setas, a janela fica na altura máxima e só o corpo muda,
como o palco das fotos e o formulário do imóvel no computador. O fundo continua a fechar, como em todas as janelas:
com a folha nos 93% do ecrã, sobra pouco onde tocar por engano.

## 2026-12-02 · O aviso do reembolso do seguro diz porque pergunta e tem «Não é», que só esconde (KAN-183)

«Porquê uma indemnização? E se eu não quiser classificar assim?» (o KAN-183 reaberto, depois do «É uma indemnização»
de 30/11). O aviso dizia «Se compensa rendas que não recebeste, é uma indemnização…» sem dizer porque perguntava, e
tinha um só botão, o do sim: para quem sabia que o seguro tinha pago uma reparação, não havia saída, e o aviso ficava
lá. A pergunta vem da lei: a indemnização que compensa rendas é rendimento do Anexo F (natureza 05), e o que reembolsa
uma despesa não é rendimento, mas a despesa só conta no que pagaste de facto (CIRS art. 41.º n.º 1). A app não sabe o
que o seguro pagou; só suspeita mais quando o imóvel tem seguro de renda (a despesa Seguros › Renda garantida do ano
ou do anterior). O aviso passou a dizer primeiro esse porquê — com o imóvel e o prémio, quando há seguro de renda —,
e a pôr as duas hipóteses lado a lado, cada uma com o seu botão.

O Martinho escolheu o «Não é» que só esconde, e rejeitou o botão que abatia o reembolso a uma despesa escolhida:
abater continua a fazer-se à mão, a editar a despesa. O «Não é» é por pessoa, como o «Já vi» (cada comproprietário
decide o que vê), e a marca é por movimento e não pelo texto do aviso: um reembolso novo que chegue faz o aviso
voltar só com ele, sem trazer os já escondidos. Esconde só na lista da página: o PDF, o CSV e o texto levam-no, como
os do «Já vi».

## 2026-12-02 · Na APK, a escolha de conta do Android, e o passe do aparelho no dev (KAN-189)

«Quando clico no botão para fazer login no Google, abre uma página web do rendorium, e depois posso fazer login com
o Google. Fica estranho. Devo poder testar o apk em dev» (o Martinho, no KAN-189-1). A entrada pelo browser
(2026-12-01) resolvia o ecrã branco, mas mostrava uma página nossa no meio, e o dev não a deixava testar. O Martinho
decidiu duas coisas.

A escolha de conta do Android: a lista das contas Google aparece por cima da app, como nas outras apps (o Credential
Manager com o Sign in with Google, na APK 25.0). Ele cria na consola da Google os dois clientes OAuth «Android» (um
por pacote, com a SHA-1 do certificado). O client id vem do servidor (o GOOGLE_CLIENT_ID do /api/auth/config) e não
fica escrito na APK: o mesmo código serve a produção e o dev, e o token, que tem o cliente web como audiência, entra
pelo /api/auth/google de sempre, sem rota nova. Enquanto a consola não tiver os clientes, ou noutra falha que não seja
cancelar a lista, a app cai no caminho do browser de ontem, para a produção nunca ficar sem entrada. A consola sem o
cliente Android aparece às vezes como um cancelamento («[16] Account reauth failed», depois de se escolher a conta), e
esse também cai.

O passe do aparelho: a ligação do /test deixa, ao lado da sessão, um cookie de 30 dias que abre o dev a esse aparelho,
mesmo sem sessão e depois de «Sair». Lá entra-se com a conta Google de quem testa, numa conta só do dev, com o Gmail
dele, separada da produção. O passe é por aparelho e não por conta. É assinado e não guardado: a porta confere-o em
cada ficheiro de cada carregamento, e um HMAC na memória custa menos do que uma leitura do KV, sem migração. O preço
é não se poder tirar o passe a um aparelho só: roda-se a TESTE_CHAVE e saem todos. O separador do browser da queda
não leva os cookies da WebView, por isso a página /entrar/google e o que ela chama passam a porta sem sessão; o que
dá a sessão (a troca) continua atrás dela.

## 2026-12-02 · O «Não é» do reembolso do seguro passa a «Fechar» (KAN-183)

«Em vez de "Não é", fica "Fechar"» (o Martinho, no KAN-183-1, ao testar o «Não é» da manhã). O botão faz o mesmo —
esconde o aviso só para quem toca, com «Anular» e o «Mostrar» —, e só o rótulo mudou: o texto do aviso diz «toca em
«Fechar»», e o nome acessível começa por «Fechar o aviso» e diz que não é uma indemnização, para quem ouve o botão
saber o que fechar responde. As marcas já gravadas continuam a valer: os nomes internos (fiscoAvNaoE, as chaves
«nao_») não mudaram.

## 2026-12-02 · O «Já vi» e o «Mostrar» de «A tratar» com contorno (KAN-191)

«O botão Já vi não parece um botão» (o Martinho, num ticket de QA, no telemóvel em escuro). O «Já vi» e o «Mostrar»
eram fantasmas — sem fundo nem contorno, com a cor da letra do aviso —, ao lado do «Abrir contrato» com contorno:
no cartão, liam-se como mais uma linha de texto. Passaram ao .btn.sm, o mesmo dos outros botões do cartão. O fantasma
fica para onde a cor da ação o distingue do texto (as ligações a cobalto dos filtros e das tarefas).

## 2026-12-02 · Na APK, o teclado chega à WebView (KAN-192)

«No apk, uma caixa de texto que esteja abaixo do teclado, não desliza para cima» (o Martinho, num ticket de QA, na
APK de dev, Galaxy A55 com a WebView 158). A MainActivity desenha de bordo a bordo desde que passa as medidas da área
segura à página, e aí o adjustResize do manifesto já não encolhe a janela: o teclado só chega como inset ime. O
ouvinte dos insets estava posto na própria WebView, e um ouvinte toma o lugar do tratamento dela: a WebView nunca via
o ime, a janela visível não encolhia, e a página, que sobe o campo tapado quando a janela visível encolhe (KAN-110),
não tinha por onde saber do teclado. A WebView passou a viver numa raiz que ouve os insets: as barras e o recorte vão à
página e descem a zero (devolver CONSUMED deixa a WebView sem saber das mudanças, diz a documentação dela), e o ime
desce até à WebView, que desde a M139 encolhe a janela visível como o Chrome do Android — o caminho que a página já
trata. Numa WebView mais antiga a raiz encolhe pelo fundo, o mesmo que o layout a encolher nos Samsung. Não há
emulador nesta máquina: o Java compila no Deploy, e a prova é no telemóvel, com a APK 26.0.

## 2026-12-02 · A escolha de conta pelo fluxo do botão, e a queda com a razão escrita (KAN-189)

«Tenho a versão 94. Já esperei umas horas, mas continua a não dar» (o Martinho, no KAN-189-4, depois de criar os dois
clientes Android na consola). O que se via dos dados: um ticket da APK de dev da mesma tarde trazia no rasto a entrada
pelo browser (a troca do código), sem nenhum pedido ao /api/auth/google. Ou a APK ainda não era a 25.0 — dentro da APK
as Definições não mostram a versão dela, e a «versão 94» é a da web —, ou a escolha nativa falhou e caiu no browser,
uma queda calada que não deixava rasto. Fizeram-se duas coisas, que valem seja qual for a causa. O pedido passou da
folha de baixo (GetGoogleIdOption, primeiro as contas autorizadas e depois todas) para o fluxo do botão
(GetSignInWithGoogleOption): o guia de erros do Credential Manager diz que a folha de baixo dá NoCredentialException
com os pedidos de início de sessão desligados na conta Google, e que no Android 14+ com várias contas no aparelho não
abre, e que o fluxo do botão não tem nenhuma das duas — e é o que a Google manda usar quando é a pessoa a tocar. E a
queda continua calada para a pessoa, mas deixa um relato de erro com a versão da APK, o estado e a classe e a
mensagem da falha (a ponte nova tem o versaoApk e um terceiro argumento no __googleNativo), para a tentativa seguinte
dizer o que falhou em vez de «continua a não dar». Na APK 25.0 e 26.0 o relato já leva o estado, sem o detalhe.

## 2026-12-02 · Na APK, as Definições dizem a versão da app, e o APK chama-se Rendorium.apk (KAN-193)

No KAN-189-4 o Martinho respondeu «Tenho a versão 94», que é a da página: dentro da APK as Definições não mostravam
a versão da app, e o cartão do APK só existia no browser. Propus um cartão com a versão instalada e o aviso de uma
nova, e ele pediu-o («Faz isso»). Três decisões dele. O botão descarrega dentro da app: a APK 28.0 entrega o APK ao
gestor de transferências do Android, com os cookies da WebView — é isso que deixa o dev descarregar sem abrir a
porta, porque o passe do aparelho vai com eles —, e não pelo browser, que no dev esbarrava na porta. O APK de dev fica
atrás da porta: nas APK de dev anteriores à 28.0, que não sabem descarregar, o cartão avisa sem botão. E o ficheiro
passa a chamar-se Rendorium.apk (era gestor-imobiliario.apk, o nome antigo do projeto), com o caminho antigo a levar
ao novo, para nenhuma ligação partir. A versão publicada sai do build.gradle para o /versao.json, que a app já lê ao
abrir e o CI já confere: um número escrito à mão noutro sítio ia desencontrar-se do APK que o deploy publica.

## 2026-12-03 · Guias para senhorios: a página /guias, o «Guias» no cabeçalho e dois guias novos (KAN-195, KAN-196)

Um estudo das pesquisas dos senhorios portugueses (as sugestões do Google e o Google Trends, 2026-12-02) mostrou que a
porta de entrada a custo zero são guias que respondem ao que eles procuram, e o Martinho pediu os dois com prazo: a
atualização da renda em 2027 (a procura tem o pico na primeira semana de janeiro) e as taxas do IRS das rendas baixas
(a renda moderada a 10 %, a isenção do RSAA e o que o Orçamento do Estado para 2027 mudou, que bateu o recorde de
procura em novembro). Os outros oito do estudo ficaram em cartões. Com o segundo guia cumpriu-se o que ele decidira a
2026-11-08: o «IRS» do cabeçalho passa a «Guias» e nasce a página /guias. Cada guia é só dados, e um desenho único
serve todos, para um guia novo não ser trabalho de interface. O pedido dele foi explícito sobre o rigor («É muito
importante não induzir ninguém em erro»): por isso cada regra tem a fonte oficial aberta e citada à letra antes de se
escrever, e um verificador que não escreveu o guia relê-o frase a frase contra a lei. A calculadora é um formulário
que o servidor calcula, porque as páginas públicas não têm JavaScript. O «Criar conta grátis» aparece dentro do guia
onde o leitor percebe o trabalho que a app lhe poupa, e não só no fim, também a pedido dele.

## 2026-12-03 · Os avisos ao inquilino contam pela chegada da carta (KAN-207)

A pesquisa do guia da atualização da renda achou que os Prazos e a ficha do contrato diziam que o aviso ao inquilino
«segue até» a data limite. A lei conta a antecedência a partir da receção (Código Civil, artigo 224.º; NRAU, artigos
9.º e 10.º): uma carta enviada nesse dia chega tarde. O Martinho mandou corrigir («Corrige já»), e passou a «tem de
chegar até» no aumento anual e na oposição à renovação.

## 2026-12-03 · As taxas do IRS de 2026 são as do Decreto-Lei 212/2026 (KAN-208)

As regras de 2026 (web/app/irs-2026.js) tinham as taxas gerais do artigo 68.º do CIRS da Lei 73-A/2025 (OE 2026). O
Decreto-Lei 212/2026, de 4 de novembro (DR n.º 214/2026, no uso da autorização da Lei 64-B/2026), baixou as taxas
normais dos seis primeiros escalões para 12,2 %, 15,2 %, 20,7 %, 23,6 %, 30,6 % e 34,6 %, com os mesmos limites, e o
preâmbulo diz que «a redução aplica-se aos rendimentos obtidos em 2026, produzindo efeitos desde 1 de janeiro» (o mesmo
no Despacho 12523-A/2026, o das retenções de novembro). A versão de 2026 passou a ter a tabela do decreto-lei; os
rendimentos de 2025 ficam com a Lei 55-A/2025. As parcelas a abater calculam-se pela continuidade da tabela e
conferem-se contra a taxa média publicada (coluna B), a três casas, no limite de cada escalão
(testes/irs-escaloes-2026.test.js). A página não simula o englobamento (saiu na v80) nem mostra o guia passo a passo:
os escalões e o texto do passo do 6G são dados, e nada muda à vista. Achado da pesquisa do guia «Renda moderada e
RSAA», confirmado no Diário da República a 2026-12-03.

## 2026-12-03 · A carta dos guias: proposta, formato de carta e copiar (KAN-210, KAN-211, KAN-212)

O Martinho, a testar o guia «Atualizar a renda» no telemóvel, pediu que a carta dissesse que é só uma proposta e que
confirmar o texto é sempre responsabilidade do senhorio («bloqueia»), que tivesse o formato de uma carta no telemóvel,
e um botão no canto para a copiar inteira. O aviso é de todas as cartas dos guias, não só desta, e fica por cima da
carta, na caixa âmbar, antes de se copiar. A carta passou a escrever-se por partes nos dados (o formato antigo, uma
lista de parágrafos, falha alto), para qualquer guia com carta sair igual. O botão copia o texto dos dados, guardado
no data-texto, e não o que o browser desenhou: o que se cola num email ou num processador de texto é a carta em texto
simples, por blocos. As páginas dos guias ganharam o primeiro JavaScript (um ficheiro da mesma origem, com defer, só
nas páginas com carta); a página continua inteira sem ele. O copiar não vai ao rasto: as páginas dos guias não
carregam o guião do rasto (só a montra, com consentimento), e registá-lo pedia o consentimento também nos guias.

## 2026-12-03 · O botão do Google: três hashes da folha, sem unsafe-hashes (KAN-194)

O Google mudou a folha que o botão de entrada injeta, e no Chrome e no Safari o hash da CSP deixou de bater: o «G»
passou de 18px para a largura do ecrã (344px num telemóvel de 384, o botão com 393px de altura). A folha vem em três
variantes por família de browser, e o hash antigo era o da do Samsung Internet (por isso o telemóvel do Martinho
continuava bem). Ficaram os três hashes, um por variante: cada um deixa passar um texto exato e mais nada, e a altura
e o «G» voltam a ser os de sem CSP nenhuma (40px e 18px, medidos). O cartão perguntava se se aceitava o unsafe-hashes:
não foi preciso. Os atributos de estilo do botão continuam recusados — a largura fixa de 320px (o botão fica à largura
do texto) e, numa experiência do Google que sai em cerca de um carregamento em dez, o recorte do «G» (fica um quadrado
de cores do mesmo tamanho). O percurso da interface passou a medir o botão no ecrã de entrada e a não desculpar a
recusa da folha.

## 2026-12-03 · O guia «Atualizar a renda»: uma cláusula acima dos 2,56 % (KAN-209)

O Martinho, a testar o guia, escreveu que ele deixava a dúvida sobre se se pode aumentar mais do que 2,56 % quando o
contrato o diz («Nos limite algo tipo 10%»), e confirmou a leitura: a secção dos limites passou a dizer que os 2,56 %
são o limite da regra geral, que uma cláusula escrita (10 %, por exemplo) vale acima deles (Código Civil, artigo
1077.º), e os casos em que a lei a limita, com uma ligação para a secção de cada um. Para isso, os guias passaram a
poder ligar a uma secção da própria página com {texto|#id} (guia-vista.js:seccaoPorId), que falha alto se a secção não
existe. Um verificador jurídico independente conferiu as frases contra o Diário da República e os quatro achados dele
foram corrigidos antes de publicar.

## 2026-12-03 · A resposta curta e as perguntas frequentes nos guias (KAN-213)

Para o ChatGPT, o Perplexity, o Gemini e as respostas de IA do Google citarem os guias, cada guia ganha uma resposta
curta por baixo do h1 (o pedaço que estes motores tiram: duas ou três frases com o número, a regra e a fonte) e de 4 a
8 perguntas frequentes no fim, escritas como as pessoas as pesquisam, com o FAQPage nos dados estruturados. As
perguntas ficam numa parte numerada antes das fontes, com linha no índice, e não soltas depois delas, para o guia
continuar a acabar nas fontes; abrem e fecham num <details> (sem JavaScript, e a pesquisa do browser abre a que tem o
que se procura), porque oito respostas de três frases abertas tornavam o fim do guia comprido de mais no telemóvel. A
pergunta não leva referências (vai no <summary>, que é um botão); as fontes vão na resposta. Os dois campos podem
faltar, e quando estão conferem-se ao desenhar (guia-vista.js:conferirPerguntas) e no
.unlazy/guias-rendas/verificar-guia.mjs.

## 2026-12-03 · O guia do IRS: as respostas do KAN-205 e duas correções (KAN-205)

As quatro perguntas do KAN-205 (a coluna «Atualização da renda superior a 1,02?», a conservação e manutenção, a
caução, os não residentes) e duas das sugestões do Google (a retenção na fonte, o englobamento) entram como perguntas
frequentes do guia; o Decreto-Lei n.º 68/2019 passa a dizer-se revogado com efeitos a 1 de setembro de 2026 (os
contratos em vigor mantêm os efeitos fiscais), e o englobamento diz que as rendas isentas do RSAA, do Programa de
Apoio ao Arrendamento e dos programas municipais contam, sem deduções, para a taxa dos outros rendimentos. As regras
novas (marcadas «NOVA — o Martinho verifica» na pesquisa da folha 2.1) só vão para produção depois de ele as
verificar. Três verificadores jurídicos independentes leram os textos novos dos três guias contra as fontes oficiais
(24 achados, nenhum grave), e o condutor corrigiu-os todos antes do commit.

## 2026-12-03 · O aviso do Discord liga ao pedido no back office, e a procura acha pelo id (KAN-219)

Um erro da app (a entrada com o Google na APK, sem sessão) chegou ao Discord com «report <id>» no rodapé, e o Martinho
não o encontrou no back office: estava em Erros, e ele procurava em Pedidos, onde estava a trabalhar; a procura só
olhava para o assunto, o corpo e quem escreveu, e só dentro do separador. O título de cada aviso (pedido, erro,
limite) passa a ligar ao sítio dele no back office do ambiente de onde veio, e a procura reconhece um id (o inteiro,
o curto ou o começo) e mostra-o em qualquer separador e em qualquer estado: um id é único, e quem o cola não sabe se é
um pedido ou um erro. O papel continua a mandar no que se vê (o suporte não vê os erros técnicos pelo id).

## 2026-12-03 · A seta de voltar ao topo nos guias, igual à da app e sem JavaScript (KAN-217)

Os guias têm 36 a 49 ecrãs de telemóvel, e quem acaba uma parte não tinha como voltar ao índice sem arrastar. A
primeira seta era redonda, em vidro como o cabeçalho, de 48 px e no canto de baixo à direita; o Martinho testou-a e
pediu, a 2026-12-03: «A seta deve ser igual à que está na app (por exemplo na visão geral)». Ficou igual ao «Topo» da
app (a .totop): o mesmo desenho, os 44 px, o fundo, o contorno e a sombra, ao centro em baixo, o mesmo limiar de 420
px, a mesma entrada e saída, o mesmo premido e o mesmo foco, para quem usa a app reconhecer o botão nos guias. O
mecanismo é que não é o da app: os guias continuam sem JavaScript e com a CSP estrita, por isso a seta aparece por
uma animação presa ao scroll que muda um número no body e uma consulta de estilo na seta; a entrada e a saída são
transições, que se retomam a meio, em vez de uma opacidade arrastada pelo scroll. A única diferença à vista é a
altura no telemóvel: na app a seta sobe a 92 px para ficar por cima da barra de baixo; os guias não têm barra e ficam
nos 20 px da app no computador. O salto suave fica preso ao #topo:target, e não ao html inteiro, porque o
scroll-behavior:smooth global fazia deslizar 4 000 a 30 000 px ao abrir uma página com âncora; preso ao foco da seta
também não servia (o salto tira o foco antes de começar). A regra que passava a seta para a esquerda quando a pílula
do QA estava à direita saiu: ao centro, as duas nunca se cruzam. A lista /guias, com 2,6 ecrãs, fica sem seta.

## 2026-12-03 · A cláusula de atualização não tem teto na lei, mas tem limites (KAN-213)

O Martinho perguntou (KAN-213-3): «Garante mesmo que não há um limite estabelecido para a taxa de aumento. Se eu quiser
aumentar a renda em 20, 30, ou mesmo até 50% posso fazê-lo se disser isso no contrato». Nenhuma lei em vigor fixa uma
percentagem máxima para a cláusula de atualização de um contrato comum: o Código Civil, artigo 1077.º, n.º 1, deixa-a
ao contrato, e o STJ (acórdão de 16 de abril de 2026) chama-lhe liberdade contratual. O guia passou a dizê-lo sem
deixar de dizer os limites: os contratos anteriores a 1990 dos artigos 35.º e 36.º do NRAU (DL 132/2023); numa
minuta que o inquilino só assinou, as cláusulas contratuais gerais (DL 446/85, artigo 22.º, n.º 1, alínea e): subidas
em prazos muito curtos ou exageradas são proibidas e nulas, e é o senhorio que prova que a cláusula foi negociada); a
usura (Código Civil, artigos 282.º e 283.º); e os benefícios fiscais que uma renda alta faz perder (RSAA, renda
moderada e, novo no guia, a redução do IRS pela duração do contrato, CIRS 72.º, n.º 23). O abuso do direito e os bons
costumes ficam de fora: nenhuma fonte os aplica às rendas. Um verificador independente leu o texto contra as fontes
(5 achados, nenhum grave, todos corrigidos).

## 2026-12-03 · As respostas das perguntas frequentes em lista, e «no Modelo 3» (KAN-205, KAN-213)

O Martinho pediu, no KAN-205-1: «Se é uma lista, deve estar formatada como tal». A resposta de uma pergunta frequente
passa a aceitar, além de um texto, uma lista de blocos com os mesmos blocos das partes, {p} e {info}: um vocabulário
só, o mesmo desenho das listas que o guia já tem, e o verificador já os conhece. Ficam de fora o visto e a cruz das
deduções (sim, nao, que dizem «Podes deduzir» a quem ouve), e uma lista vem sempre a seguir ao parágrafo que a
apresenta, acabado em dois pontos, com cada linha acabada em ponto: assim o FAQPage leva o mesmo texto, corrido, sem
marcas de lista, e lê-se em frases. As oito respostas que já existiam passaram a lista só partidas, com o mesmo
sentido; a verificação independente pediu que as fontes que valem para a lista toda fiquem na frase que a apresenta,
e não coladas ao último ponto. Ao mesmo tempo (KAN-213-1, KAN-205-2), «na Modelo 3» passou a «no Modelo 3» em todos
os guias: é o nome do modelo da declaração; «da declaração Modelo 3» fica, porque concorda com «declaração». O
«declara-las» (tu declaras + as) fica sem acento: é o presente por tu, como o resto do guia; «declará-las» é o
infinitivo («podes declará-las»). A ligação do artigo 101.º-B do Código do IRS deixa de levar o título e a
epígrafe no fragmento, a única exceção à regra do KAN-164: o artigo foi aditado pela Lei n.º 82-E/2014, e o
consolidado do DR mostra primeiro o texto de 2014 dele (5 €, só a categoria E), com o mesmo título e a mesma
epígrafe; a ligação abre agora na alínea d) em vigor (os 25 €, as categorias B, E e F), um texto que só existe uma vez.

## 2026-12-03 · O guia «Renda em atraso» (KAN-198)

O quarto guia (/guias/renda-em-atraso), o tema mais próximo da promessa da montra e o que mais se procura depois do
IRS («despejo», no estudo SEO de 2026-12-02). Segue o molde dos guias legais: cada regra tirada da lei com a fonte
oficial aberta e citada à letra (49 fontes, quase todas no DR consolidado, abertas no artigo), e um verificador
jurídico independente que leu o guia contra as fontes (168 frases, 3 achados, nenhum grave, corrigidos). Diz o que a
lei diz a 3 de dezembro de 2026: os três meses de mora contam-se em tempo, não em rendas; o Balcão Nacional do
Arrendamento chama-se Balcão do Arrendatário e do Senhorio desde 4 de fevereiro de 2024, mas o guia usa os dois
nomes, porque é o antigo que se pesquisa; a Proposta de Lei n.º 103/XVII (dois meses em vez de três) diz-se que não é
lei. A carta é a do montante em dívida (NRAU, artigo 14.º-A), que dá título para cobrar as rendas; a da resolução tem
forma própria, e o guia manda fazê-la com um advogado, um solicitador ou um agente de execução. As chamadas à app
prometem só os avisos das rendas em atraso e as rendas por receber de cada contrato; nada de despejo, de cartas
enviadas pela app ou de tribunal. O Martinho verifica-o antes de promover.

## 2026-12-03 · O guia «Recibos de renda eletrónicos» (KAN-199)

O quinto guia (/guias/recibos-de-renda), cuja procura sobe em fevereiro e março. No mesmo molde: 32 fontes oficiais
(o Código do IRS, a Portaria n.º 98-A/2015, a Portaria n.º 2/2024, as perguntas frequentes e os folhetos da AT),
citadas à letra, e um verificador fiscal independente (149 frases, 4 achados, nenhum grave, corrigidos). Onde a lei e
a AT dizem coisas diferentes, o guia diz a lei e a diferença: o Modelo 44 entrega-se até ao fim de fevereiro desde o
Decreto-Lei n.º 49/2025 (o cartão, a Portaria n.º 98-A/2015 e algumas respostas da AT ainda dizem janeiro), e só pela
internet, pela Portaria n.º 2/2024 (a 98-A/2015 ainda fala em papel). O limite da dispensa é duas vezes o IAS sobre as
rendas do ano anterior (1 045 € nas rendas de 2025), a leitura prudente. As ligações dos artigos 78.º-E e 101.º-B do
Código do IRS abrem num texto que só existe na redação em vigor, porque o consolidado do DR mostra primeiro o texto de
2014 deles. As chamadas à app prometem só o que ela faz: marcar cada renda com o recibo emitido, lembrar o Modelo 44 a
quem tem a dispensa e somar as retenções; a app nunca emite recibos nem fala com a AT. O Martinho verifica-o antes de
promover.

## 2026-12-03 · A fila do kanban.mjs conta como a pílula (KAN-222)

O Martinho viu na pílula dos tickets 20 cartões em A fazer, e na fila que o Claude lhe mostrou (o cabeçalho do
`node scripts/kanban.mjs fila`) 22. A diferença eram os pais virtuais: o KAN-213 e o KAN-205 tinham subtickets vivos,
e a pílula não os conta (são só o contentor dos subtickets, que contam por si), mas a fila contava. A fila passou a
contar como a pílula, porque a pílula é o que a equipa vê, e diz os pais à parte; continua a mostrá-los por extenso,
porque é por eles que o Claude trata os subtickets (`comecar`, `resolver`). A pílula não mudou.

## 2026-12-03 · O guia «Comunicar o contrato às Finanças» (KAN-200)

O sexto guia (/guias/comunicar-o-contrato), para quem pesquisa como e até quando comunica o contrato às Finanças e
quanto paga de imposto do selo. No mesmo molde: 24 fontes oficiais (o Código do Imposto do Selo e a Tabela Geral, as
Portarias n.os 98-A/2015, 106/2025/1 e 110/2019, o Código do IRS, o Regime Geral das Infrações Tributárias, a página do
contrato, as perguntas frequentes e as instruções da AT), citadas à letra, e um verificador fiscal independente (114
frases, 5 achados, nenhum grave, corrigidos: a isenção dos contratos do Programa de Apoio ao Arrendamento, as coimas a
dobrar para uma sociedade, o mínimo de 25 € da coima reduzida, e duas promessas da app que diziam mais do que os avisos
fazem). Onde a lei não tem regra, o guia di-lo: a renovação sem mudanças não tem comunicação própria na lei nem na AT, e
o guia manda confirmar com a AT; a cessação não paga selo, pela leitura da verba 2. As chamadas à app prometem só os
avisos que ela tem (o início, a cessação e o 15 de fevereiro) e o selo no resumo do Anexo F; a app nunca comunica, nem
paga, nem fala com a AT. O Martinho verifica-o antes de promover.

## 2026-12-07 · O nome de outro guia leva a esse guia (KAN-225)

Num ticket de QA de 2026-12-03, o Martinho pediu que o nome de um guia citado noutro leve a esse guia, numa aba nova,
para quem lê não perder o sítio onde estava. Os guias passaram a ter um terceiro destino nas ligações,
{nome|/guias/<slug>}, conferido contra o registo. O registo chega à paginaGuia pelo index.js (op.guias), como à
paginaGuias: o guia-vista.js não pode importar o worker/src/guias/indice.js, que importa dele o GUIA_IRS, e o ciclo deixava o GUIAS
por inicializar quando o guia-vista.js carrega primeiro.

## 2026-12-07 · O passo de entrar num serviço do Portal leva à entrada do Portal (KAN-224)

Num ticket de QA de 2026-12-03, o Martinho pediu que o passo de aceder a um serviço do Portal das Finanças leve à
página desse serviço («Não necessariamente todos os passos, mas o passo de aceder ao serviço específico», incluindo a
comunicação do contrato). Os endereços dos serviços são os que a AT liga nas páginas de apoio do contrato de
arrendamento urbano e dos recibos de renda e no mapa dos serviços do Portal, abertos a 2026-12-07: cada um
redireciona para a autenticação da AT (acesso.gov.pt) com o caminho do serviço, e abre-o depois da entrada.

No mesmo dia, o Martinho abriu a ligação dos recibos na APK. Entrou com a CMD e com o NIF e a senha, e o Portal deu
uma página de erro: «O link está a dar erro. Faço login com as credenciais (cmd e nif/password) e dá uma página de
erro». O endereço era o que a própria AT publica, e sem sessão leva à autenticação com o caminho do serviço. O erro só
aparece depois da entrada, e não se reproduz sem as credenciais dele. Das três saídas (mandar a captura, ligar à
entrada do Portal, tirar as ligações), o Martinho escolheu ligar à entrada do Portal. O passo passa a dizer o caminho
no menu e o que escrever na pesquisa, e perde-se o salto direto ao serviço. Os caminhos confirmaram-se a 2026-12-07 no
mapa do Portal (sitfiscal.portaldasfinancas.gov.pt/geral/siteMap) e na pesquisa pública
(sitfiscal.portaldasfinancas.gov.pt/geral/search), sem entrar.


## 2026-12-07 · As páginas públicas usam a marca da app, a casa (KAN-226)

A montra, os guias, os documentos legais e a entrada de teste desenhavam outra marca (o quadrado cobalto com dois
arcos brancos em gradiente), e a app, a APK e o ícone usam a casa. O Martinho, dentro da APK num guia: «O icon do
rendorium na montra de dev não é o correto. Deve ser a casa» (KAN-226). Passam a desenhar a casa do cabeçalho da app,
com a mesma proporção; o mosaico das capas (os arcos e os pontos) fica, porque é desenho e não a marca. O back office
(equipa-vista.js, docs-vista.js) ainda tem os arcos: não é página pública e ficou fora deste cartão.

## 2026-12-07 · A APK escreve as margens em todas as páginas (KAN-218, KAN-223)

As páginas públicas não têm JavaScript (a montra não terá, regra da skill rendorium-montra), por isso não podiam
receber as margens como a app e o back office; e dentro da APK o env() vale 0. Das duas formas possíveis — a APK
escrever as --inset-* no <html> e as páginas lerem-nas, ou a APK afastar ela própria a WebView das barras quando a
página não as trata — ficou a primeira: o vidro do cabeçalho continua por baixo da barra de estado, como na app (a
segunda punha uma faixa lisa por cima, de outra cor, e obrigava a APK a adivinhar que páginas tratam as margens); é uma
regra só para todas as páginas, e no browser nada muda. Pede a APK 29.0. Em produção a APK mostra lá dentro as páginas
do app.rendorium.com (os guias abertos pelos botões «Guia» e «Ver no guia» da app, a montra pelo /montra do cabeçalho
de um guia, os documentos legais); o rendorium.com abre fora, no browser (o shouldOverrideUrlLoading só deixa dentro o
HOST).

## 2026-12-07 · O servidor MCP: as calculadoras dentro dos assistentes (KAN-214)

As pessoas pedem cada vez mais a um assistente em vez de pesquisar, por isso a calculadora da atualização da renda passou a estar também em `https://rendorium.com/mcp`, um servidor MCP público, sem conta e sem dados pessoais (`worker/src/mcp.js`), com a página `/assistentes` a explicar como se adiciona ao Claude. O estudo e as 13 decisões do Martinho (2026-12-03) estão no `Rendorium-mcp.md`, na pasta-mãe.

- **Escrito à mão, sem biblioteca.** A biblioteca da Cloudflare (`agents` + `@modelcontextprotocol/server` + `zod`) acrescentava 1,2 MB e obrigava ao `nodejs_compat` no Worker inteiro (a app, a montra e os guias); à mão são umas 300 linhas, nenhuma dependência, e 5 vezes mais rápido. Revê-se na fase 2 (OAuth), se vier.
- **Sem estado, para as duas eras do protocolo.** O Claude e o ChatGPT ainda falam a era do `initialize` (até 2025-11-25); a 2026-07-28 tirou as sessões. Um servidor só da versão nova não servia nenhum dos dois. Sem Durable Objects: as contas não guardam nada entre pedidos.
- **Nenhuma escrita na D1 por pedido.** A D1 gratuita tem 100 000 linhas escritas por dia e falha passado o limite: um contador por chamada gastava as escritas das gravações da app. Os abusos travam-se com a regra de limite da Cloudflare no painel (do Martinho) e um contador em memória por isolado (`mcp.js:passouDoLimite`, 60 pedidos em 10 s por endereço).
- **Mede-se só a contagem** (método, ferramenta, resultado, cliente em grosso) no Analytics Engine (`lib/medidas.js:medirFerramenta`, inerte até a ligação ser ativada), nunca os valores nem o IP.
- **A ligação para criar conta sem «grátis»** nas respostas: a OpenAI e a Anthropic recusam promoção nas ferramentas. A palavra fica na página para onde a ligação leva.
- **A `TERMS_VERSION` não mudou:** o ponto 13 da Política é um acrescento informativo sobre um serviço sem conta, e não muda o que se faz com os dados das contas. Vai junto com a próxima mudança que obrigue a aceitar.
- **As páginas legais passaram a ser escritas no servidor** a partir do mesmo `web/legal.js` (o passo 0): os revisores dos diretórios leem a política sem JavaScript e recusam uma que pareça vazia. Continua a haver um texto só.
- **Aberto no dev sem sessão** (`teste.js:SEM_SESSAO`), para se provar com o Claude real antes da produção: expõe só a calculadora, que já é pública no guia.

## 2026-12-07 · O guia «Acabar o contrato» (KAN-201)

O sétimo guia (/guias/acabar-o-contrato), para quem pesquisa como acabar um contrato de arrendamento como senhorio: a
oposição à renovação nos contratos com prazo (os prazos de aviso conforme a duração, a carta que conta quando chega, a
regra dos três anos), a denúncia nos contratos sem prazo (com aviso, para habitação própria ou de um filho, para obras),
os casos protegidos e o que fazer se o inquilino não sai, com a carta da oposição à renovação por partes e duas chamadas
à app (a data limite da carta e o fim do prazo). No mesmo molde: 37 fontes oficiais citadas à letra e um verificador
jurídico independente (128 frases, 6 achados, um grave, todos corrigidos: a proteção dos inquilinos com 65 anos ou mais,
reformados por invalidez ou com deficiência acima de dois terços na denúncia para habitação dos contratos sem prazo de
antes de 2006, que vem do artigo 107.º do RAU pelo artigo 26.º do NRAU). Onde a lei não diz, o guia di-lo e manda ao
advogado (a Lei n.º 13/2019 nos contratos anteriores a ela, as «devidas adaptações» do artigo 1097.º, n.º 4). A Proposta
de Lei n.º 103/XVII (acaba com os três anos e baixa a denúncia para três) entra como ainda não sendo lei. O Martinho
verifica-o antes de promover.

## 2026-12-07 · O guia «Arrendar quartos» (KAN-202)

O oitavo guia (/guias/arrendar-quartos), para quem arrenda quartos (a estudantes ou não): o contrato por escrito e o que
o Decreto-Lei n.º 160/2006 pede, a duração (a habitação permanente e a do estudante), as despesas e a caução, a
comunicação às Finanças e o selo, o IRS (os 10 % das rendas moderadas de 2026 a 2029, os 25 % fora disso, o
englobamento, o que se abate quando o senhorio mora na casa), a fronteira com o alojamento local, e uma proposta de
contrato do quarto, curta e por partes. No mesmo molde: 37 fontes oficiais citadas à letra e um verificador jurídico e
fiscal independente (120 frases, 10 achados, um grave, todos corrigidos: o guia dava os 25 % como a regra, e as rendas
de um quarto pagam quase sempre os 10 % do artigo 45.º-C do Estatuto dos Benefícios Fiscais). Onde a lei não tem regra,
o guia di-lo com a leitura prudente: como se repartem os gastos da casa quando o senhorio mora nela, e se as rendas de
vários quartos da mesma casa se somam para o limite dos 2 300 €. A fronteira com o alojamento local segue as
informações vinculativas da AT. O Martinho verifica-o antes de promover.

## 2026-12-07 · O guia «IMI e AIMI para senhorios» (KAN-204)

O nono guia (/guias/imi-e-aimi), o tema com mais procura do estudo SEO, pelo ângulo do senhorio: quem paga o IMI, as
taxas e as prestações (que dependem do imposto total de cada pessoa, numa só nota com todos os prédios), a casa
arrendada ou vazia (a redução que o município pode dar, os devolutos, as zonas de pressão urbanística), as isenções que
tocam a uma casa arrendada, o AIMI (a soma do VPT a 1 de janeiro, o desconto de 600 000 € que não vale para os prédios
devolutos ou em ruínas, as taxas, os casais, a herança) e o IMI e o AIMI no IRS das rendas (o IMI como gasto do Anexo
F; o AIMI no quadro 9). No mesmo molde: 34 fontes oficiais citadas à letra e um verificador fiscal independente (132
frases, 5 achados, um grave, todos corrigidos: o desconto dos 600 000 € dos prédios devolutos, CIMI 135.º-C, n.º 4).
A verificação achou também que a app calcula as prestações do IMI imóvel a imóvel (planeados.js:syncPropRecs), e a lei
pelo total de cada dono: o cartão da app no guia dizia o que ela fazia então; a correção é o KAN-231 (2026-12-07), e o
cartão da app no guia passou a dizê-la.
O Martinho verifica-o antes de promover.

## 2026-12-07 · Os pedidos da Ajuda leem-se (KAN-229)

Na Ajuda, a lista «Os teus pedidos» mostrava a última resposta e nada mais: quem tinha escrito não conseguia voltar a
ler o que contou, nem as respostas anteriores (a coluna reply é só a última; o fio vive em ticket_msgs desde a
migração 0011). O Martinho marcou-o como «bloqueia». Cada pedido passa a abrir-se numa janela só de leitura com o
pedido inteiro e as respostas todas; o GET /api/tickets junta as respostas do fio, só o texto e a hora (as notas
internas e quem respondeu são da equipa). Responder ao pedido a partir da app fica de fora, num cartão próprio.

## 2026-12-07 · A caixa do pedido novo com o teclado da APK (KAN-228)

Reproduzido no headless 1234 a 384×832 com as margens da APK (__setInsets 37/48) e um teclado de 420 e 470px: o corpo
da janela ficava com 175 e 129px, a caixa (130px, a crescer até 499px) não cabia, e a escrever ficavam à vista 33px
dela: o browser segue o cursor respeitando os 180px de scroll-padding-bottom do corpo, e num corpo de 175px isso
empurra a caixa para debaixo do cabeçalho. Com um teclado de 300px e sem margens (a prova de sempre) cabia: é por
isso que o defeito só se via no telemóvel. Depois: com o teclado de 420px a caixa fica inteira à vista (88px ao
tocar, 115 de 115px depois de seis linhas). A correção é desta janela (o bloco da Ajuda do estilos.css); a mesma
margem do rodapé por baixo do teclado existe nas outras janelas, num cartão próprio.

## 2026-12-07 · As tarefas com dia no calendário do telemóvel, por subscrição (KAN-227)

O Martinho pediu (ticket de QA 63602d43, 2026-12-05) que uma tarefa pudesse ter uma data e aparecesse no calendário
da app e no do telemóvel. A 2026-12-07 escolheu: a data é o dia com a hora opcional (sem hora, um evento do dia
todo), e o telemóvel segue a conta por uma subscrição — uma ligação secreta que o Google Calendar, o calendário da
Samsung ou o do iPhone leem sozinhos, sempre atualizada — e não uma cópia de cada tarefa para o calendário (que
ficava velha a cada mudança e precisava de permissões do calendário do Android). Ele sabe que quem tiver a ligação vê
as tarefas. Por isso: o segredo (64 hex aleatórios) só se guarda como SHA-256 (migração 0037, calendario_ligacoes,
uma por conta), o endereço só sai na resposta de quem o cria ou troca, trocar deixa a antiga sem servir no mesmo
instante, um segredo errado dá sempre o mesmo 404 sem pistas, e o evento leva o mínimo (o nome da tarefa, o do imóvel
ou do contrato, o dia e a hora; nunca as notas nem os inquilinos), só das tarefas que a conta vê na app (as regras do
/api/state: permissoes.js:projetarCasa tira as dos imóveis a quem colabora sem house.edit, e os contratos só com
contract.view), e só as por cumprir. Os limites de uso: 120 leituras por hora por IP, 60 por hora por conta, 20
criações ou trocas por hora.

A Política de Privacidade ganhou um parágrafo sobre a ligação, no ponto 5; a TERMS_VERSION não mudou, como no ponto 13 do KAN-214: descreve uma partilha que a própria pessoa liga e não muda o que se lhe pede.

## 2026-12-07 · O simulador público estima o englobamento (KAN-197)

O guia «Simulador do IRS das rendas» (/guias/simulador-irs-rendas) mostra o IRS das rendas de 2026 sem englobar e
com englobamento, lado a lado, em euros, e qual compensa. É a decisão do Martinho de 2026-12-03: «Com englobamento
estimado». Não contradiz a decisão de novembro (KAN-73), que tirou da Declaração da app a simulação do englobamento
porque «não fazia sentido» (pedia os rendimentos do agregado e dava um veredito que não se percebia): no simulador
público pergunta-se só o bruto do ano dos salários e das pensões de cada pessoa, a parte do senhorio no imóvel e se o
IRS se entrega sozinho ou em conjunto; o resultado é o imposto de cada opção em euros, a diferença e a tabela; diz
sempre que é uma estimativa e o que deixa de fora. A app continua sem simular o englobamento. A conta vive numa função
pura (worker/src/lib/simulador-irs.js:simularIrsDasRendas) com as regras lidas do próprio web/app/irs-2026.js
(worker/src/lib/irs-regras.js, a forma que a investigação do MCP provou): um teste compara a taxa sem englobar com a
da app em mais de 700 contratos. Escolhas prudentes: a dedução específica mínima (8,54 × IAS) a cada pessoa, que
encarece o englobamento e nunca o barateia; as renovações pela regra supletiva do Código Civil (artigo 1096.º); as
rendas de um ano com uma renovação repartidas pelos meses de cada período, como a AT e a app. A renda moderada mede a
renda inteira do contrato, e o imposto a parte de cada comproprietário. O formulário vai por POST, por decisão do
Martinho a 2026-12-07: os salários não ficam no endereço nem no histórico. Um verificador fiscal independente refez
13 casos à mão: 9 achados, um grave (o comproprietário), todos corrigidos.

## 2026-12-07 · O guia «Mais-valias de uma casa arrendada», com simulador (KAN-203)

O guia «Vender uma casa que esteve arrendada: as mais-valias» (/guias/mais-valias-casa-arrendada) traz um simulador
sem JavaScript (por POST, como o do IRS das rendas) que calcula a mais-valia (o valor de realização, o de aquisição
corrigido pelo coeficiente da Portaria n.º 457/2026/1, as despesas e as obras dos últimos 12 anos), os 50 % que se
englobam e o IRS estimado, com o mínimo de existência como a lei o faz (a mais-valia conta nos rendimentos brutos e
pode tirá-lo); num casal em conjunto, a parte é a do casal. Não faz a conta do reinvestimento: depende do que a pessoa
faz depois da venda, e a «parte proporcional» do n.º 12 do artigo 10.º não vem escrita como conta na lei. O guia diz
que o reinvestimento da habitação própria (artigo 10.º, n.º 5) e o dos 65 anos (n.º 10) não servem a uma casa
arrendada, e que o reinvestimento em casas para arrendar com a renda até ao limite do Decreto-Lei n.º 97/2026 (n.º 7,
vendas de 2026 a 2029) serve: o cartão dizia que o reinvestimento não valia para uma casa arrendada, como era antes
desse decreto-lei. Uma obra já abatida às rendas contar outra vez na mais-valia não tem regra nem informação
vinculativa: o guia manda, na dúvida, não a contar duas vezes. Um verificador fiscal independente refez 13 casos à
mão: 8 achados, dois graves (o casal em conjunto e o mínimo de existência), todos corrigidos. O Martinho verifica-o
antes de promover.

## 2026-12-07 · Os dados estruturados da montra (KAN-242, nascido do KAN-230)

A montra passa a dizer às máquinas o que é (Organization, WebSite e WebApplication em JSON-LD), para os motores de
busca e os assistentes de IA perceberem a página sem adivinhar; nada muda no que se vê (fotos de 384 px em escuro e em
escuro forçado, e de 1440 em claro, idênticas byte a byte antes e depois). Duas decisões: (1) sem FAQPage, porque a
montra não tem perguntas à vista e marcar perguntas que a página não mostra vai contra as regras do Google (o Martinho
pediu a secção de perguntas, KAN-243, e o FAQPage nasce dessa lista); (2) sem aggregateRating nem review na
WebApplication, porque a montra não tem avaliações e não se inventam; por isso o Google pode entender a app mas não lhe
mostra estrelas nos resultados. A Organization tem @id, para os guias poderem apontar para ela no futuro em vez de
repetirem uma Organization sem identidade.

## 2026-12-07 · A ligação do calendário passa a porta do dev (KAN-227 reaberto)

A ligação do calendário passa a porta do dev sem sessão (só o GET e o HEAD do caminho exato), porque nenhum calendário
leva cookies e o Martinho levava o 404 ao abri-la. A segurança fica na rota: o segredo de 64 hex só vive como hash, um
segredo errado dá sempre o mesmo 404 e há limites por IP e por conta. No Android, o «Abrir no calendário» sai em vez de
se inventar um caminho que não se prova sem telemóvel: fica o «Copiar» e o calendar.google.com.

## 2026-12-07 · A ligação do calendário leva também as visitas e os planeados, à escolha (KAN-240)

A ligação do calendário pode levar também as visitas marcadas e os planeados, à escolha (migração 0038,
calendario_ligacoes.leva). Uma ligação que já existe fica só com as tarefas até a pessoa escolher mais: um calendário
que já a segue não começa a receber outra coisa sem ela o pedir. Os planeados vão um a um numa janela de um mês para
trás a doze para a frente, e não por RRULE: o passo da app prende o dia ao fim do mês (31 de janeiro + 1 mês = 28 de
fevereiro) e a RRULE salta esses meses. A Política diz o que a ligação leva; a versão dos Termos não muda (acrescento
informativo, como no KAN-227).

## 2026-12-07 · Uma minuta tem tipo: carta ou contrato (KAN-235)

O guia «Arrendar quartos» traz um contrato para copiar. A minuta só sabia ser carta: «Esta carta é só uma proposta»,
«antes de a enviares», «Copiar a carta». Num contrato isso está errado, porque um contrato assina-se e não se envia.
Ficou um tipo na minuta, e não um texto livre por guia, para as palavras de cada tipo serem as mesmas em todos os guias
e um tipo novo ser uma entrada só.

## 2026-12-07 · O IRS das mais-valias, passo a passo (KAN-203)

O Martinho, no guia das mais-valias, fez dois comentários. O primeiro: «De onde vêm os 20 000 €?», no primeiro exemplo
do capítulo 8. O segundo: a estimativa do IRS vinha em texto corrido e devia vir em passos. Os 20 000 € eram as
despesas somadas sem o dizer: 4 000 € de IMT, selo e escritura, 6 000 € de comissão da venda e 10 000 € de obras em
2018, que o artigo 51.º do Código do IRS deixa abater. Passaram a passos com a origem de cada número, no resultado do
simulador e nos três exemplos. Os números não mudaram (57 000,00 €, 28 500,00 €, 10 731,79 €). Escolheu-se uma tabela
de duas colunas, e não uma lista, para os valores ficarem alinhados à direita e se lerem como uma conta.

## 2026-12-07 · Os 20 anos exatos são o n.º 5 do art. 72.º, nos dois regimes (KAN-239)

A Lei n.º 3/2019 dava o n.º 5 aos contratos de duração «superior a 20 anos» (e o n.º 4 acabava «inferior a 20 anos»: os
20 anos exatos não estavam em nenhum), mas a Lei n.º 119/2019 escreveu «igual ou superior a vinte anos» a partir de 1
de outubro de 2019, e a Lei n.º 56/2023 manteve «igual ou superior a 20 anos». As regras da app são as dos rendimentos
de 2025 e 2026, a que se aplica a redação desde 1 de outubro de 2019: meses:240 (240 meses ou mais) está certo nos dois
regimes (irs-2026.js e irs-2025.js, o campo taxas.duracao), e nada muda na app. O «superior a 20 anos» só valeu de 10
de janeiro a 30 de setembro de 2019, rendimentos que a app não tem. O testes/irs-duracao-20-anos.test.js prende as
fronteiras (239, 240, 241 meses) na app e no simulador dos guias; lido no Diário da República a 2026-12-07.

## 2026-12-07 · A renovação proposta segue o 1096.º: três anos num contrato de habitação mais curto (KAN-233)

A proposta da renovação repetia a duração do período que acabava, e num contrato de um ano propunha um ano; a lei
(Lei n.º 13/2019, em vigor a 13 de fevereiro de 2019) renova-o «por períodos sucessivos de igual duração ou de três
anos se esta for inferior», e o não habitacional por cinco (art. 1110.º n.º 3). A app não guarda a duração da
renovação escrita no contrato (só fisco.renovavel, sem campo no formulário), por isso propõe a da lei, e a data
continua editável; a divergência dos acórdãos sobre os três anos serem imperativos ou supletivos não muda a proposta
(sem cláusula, as duas leituras dão três anos). Nos contratos celebrados antes de 13 de fevereiro de 2019 a Lei n.º
13/2019 não tem norma transitória para o 1096.º: o CC art. 12.º n.º 2 e o NRAU art. 59.º n.º 1 apontavam para os três
anos, o NRAU art. 59.º n.º 3 (as normas supletivas) para a duração de antes. O Martinho decidiu a 2026-12-07 que
repetem a duração (contrato.js:CT_LEI_13_2019), e o simulador do IRS dos guias faz o mesmo
(simulador-irs.js:periodosDoContrato, LEI_13_2019).

## 2026-12-07 · O teclado vale para todas as janelas (KAN-237)

As regras do teclado numa janela valem para todas as janelas, e não só para a do pedido novo da Ajuda. O KAN-228
corrigiu a margem do rodapé e o scroll-padding do corpo só para .sheet:has(.tk-form); o movimento, o contrato e a
tarefa ficaram com o corpo de 175px e com o campo a fugir para debaixo do cabeçalho a cada letra. Medido na APK
(384×832, margens 29/48, teclado de 420px): o corpo passa de 175 para 223px, e os campos inteiros à vista depois de
escrever de 1/3, 1/11 e 0/2 para 3/3, 11/11 e 2/2.

## 2026-12-07 · O véu das janelas empilhadas da app segue o da pílula (KAN-232)

O véu das janelas empilhadas da app segue o da pílula (achado no KAN-216): a de baixo fica com o --veu, e a de cima
traz o --veu-pilha. Medido frame a frame na ficha de um movimento com o «Editar» por cima: a abrir, o escuro composto
descia de .66 para .30 num frame (escuro; .55 para .30 em claro) e só depois subia a .76; a voltar atrás, subia de
.76 para .88 antes de descer a .66. Agora sobe de .66 a .76 e desce de .76 a .66 sem contramão, em claro, em escuro e
no escuro forçado; o escuro final é o mesmo. A janela de baixo fica um pouco mais à vista por baixo da de cima (o véu
entre as duas é .3 em vez do --veu), como na pílula.

## 2026-12-07 · Puxar para atualizar, da app e em todo o lado (KAN-236)

Na APK não havia forma de forçar a atualização: a WebView não tem o gesto do browser (a MainActivity não tem
SwipeRefreshLayout). O gesto passa a ser da app (JavaScript), para valer na APK sem APK nova, e vale também na app
instalada e numa aba, onde o do browser sai (overscroll-behavior-y:contain): o do browser recarrega a app inteira, e o
desta lê o estado e repinta a página onde se está, sem perder o sítio, e com a mesma regra nos três sítios. Nunca há
dois ao mesmo tempo. Sem sessão (só no aparelho) não há servidor dos dados: o gesto vai só à versão da app e repinta,
porque o que há para ir buscar é a app nova. Sem rede diz-se pela faixa da sincronização, como as outras falhas dela,
sem bloquear. Um puxão que começa num gráfico que se lê com o dedo não atualiza (o gráfico é dono do dedo), como no
carrossel dos separadores.

## 2026-12-07 · As prestações do IMI pela nota de cada dono (KAN-231)

A AT manda a cada sujeito passivo uma nota com todos os prédios dele (CIMI art. 119.º n.º 1), e o número de
prestações é o do total dessa nota (art. 120.º n.º 1: até 100 € uma, em maio; acima de 100 € e até 500 € duas, maio
e novembro; acima de 500 € três, maio, agosto e novembro). A app escolhia-as imóvel a imóvel: dois imóveis de 300 €
do mesmo dono davam duas prestações em cada um, e a AT cobra três (600 €). Agora a app soma a nota de cada dono com
os imóveis que estão nela (planeados.js:imiNotas), e cada imóvel paga em cada mês a soma do que cada dono paga nesse
mês (planeados.js:imiPlanoDaCasa). Um prédio em compropriedade inscreve-se com a parte de cada um (art. 82.º n.º 1):
um imóvel a meias entra com metade na nota de cada um, os comproprietários sem conta juntam-se pelo nome, e o que
sobra de um imóvel sem donos é de quem usa a app. Um imóvel vendido antes deste ano já não está na nota (o IMI é de
quem é dono a 31 de dezembro, art. 8.º n.º 1). Os casais com a nota conjunta (art. 120.º n.º 6 e 7, só a habitação
própria e permanente) ficam de fora: a app não sabe quem é casado com quem.

Quando o número de prestações muda, os planeados que já existem passam ao lugar do seu mês, com o next que tinham
(planeados.js:imiAcertarLugares): o de novembro já pago não volta a pedir-se este ano, e o nome que a pessoa deu
fica. Mudar o IMI, os donos ou as quotas de um imóvel, ou apagá-lo, refaz as prestações dos outros imóveis dos
mesmos donos (planeados.js:syncImiDosOutros). Num imóvel que outra conta criou e partilha comigo, os meses são os
que a conta de quem o criou escolheu, com os imóveis que ela conhece, e um IMI novo reparte-se na proporção dos de
antes (planeados.js:imiNasQueJaHa): sem isso, duas contas que conhecem imóveis diferentes refaziam as prestações uma
da outra a cada vez que abrissem a app. A frase do formulário diz a nota de cada dono, ou que os meses são os da
conta de quem criou o imóvel (imovel.js:imvFraseImi), e a dica diz que a lei conta todos os prédios e a app só os
que estão nela. O cartão da app no guia do IMI e o exemplo da apresentação dos Planeados contam pela nota também.

## 2026-12-07 · As perguntas frequentes na montra (KAN-243)

A montra ganha uma secção de perguntas frequentes antes do fecho, e os dados estruturados o FAQPage com as mesmas
perguntas, à letra (decisão do Martinho de 2026-12-07, na ronda do KAN-242: «Abre um cartão e começa já a resolver»).
O que a secção prova: que um senhorio com poucos imóveis pode começar sem custo nem risco escondido. Oito perguntas:
as cinco objeções da skill da montra, pela ordem, e três práticas (dar acesso a quem ajuda sem o tornar dono,
instalar, levar os dados ou apagar a conta). Ficou de fora o IRS: os testes da montra só o deixam no hero, nos
metadados, no ecrã #irs, no cartão do guia e no rodapé, e afrouxá-los para uma pergunta abria a porta a promessas que
a app não faz; quem pergunta pelo IRS tem o ecrã e o guia. Também de fora: preços, testemunhos e números de
utilizadores, que não existem. A secção vem depois do cartão do guia e logo antes do fecho: as objeções desfazem-se
imediatamente antes do «Criar conta grátis», e não repetem, encostadas, o «Os dados são teus».

## 2026-12-09 · Uma ligação nova do calendário leva tudo, e chama-se pela marca (KAN-227)

O Martinho juntou a ligação ao Google Calendar e escreveu: «Já reconhece o nome do calendário (mas diz que é Tarefas,
não deveria ser tudo?)». O calendário chamava-se «Rendorium DEV · tarefas» porque uma ligação nova só levava as
tarefas: a escolha do KAN-240 guardou-se numa coluna com as tarefas por omissão, e o POST não a escrevia. Uma ligação
nova passa a levar tudo o que a conta vê (as tarefas, as visitas e os planeados; o que é de um serviço desligado fica
de fora, como antes), e a página di-lo antes de a criar. As ligações que já existiam antes da escolha continuam só com
as tarefas, pela razão do KAN-240. O calendário chama-se só pela marca, leve o que levar: o Google guarda o nome de
quando se junta, por isso um nome que seguisse a escolha ficava para trás, e «· tarefas» com as visitas desligadas
continuava a ler-se como um calendário só de tarefas.

«Os eventos não aparecem» não era um defeito: o Google leu a ligação às 06:59 e a tarefa ganhou o dia às 07:00. O
Google lê os calendários por ligação quando quer, às vezes só ao fim de um dia, e ignora o REFRESH-INTERVAL e o
X-PUBLISHED-TTL do ficheiro; não há maneira de o fazer ler mais cedo. A linha do estado, nas Definições, passa a dizer
que o que mudou depois da última leitura chega lá na leitura seguinte.

## 2026-12-09 · As janelas que a de cima tapa não se pintam, e o corpo do ticket é opaco (KAN-245 reaberto)

A janela de um ticket aberta por cima da ficha de um imóvel piscava no telemóvel do Martinho ao abrir, ao rolar e ao
deslizar para o lado, e o que se via era a janela de trás; no painel, sem a ficha por baixo, não. No PC não se
reproduziu (headless, Chromium com GPU, modo de aparelho fraco, pouca memória da placa, CPU 4× mais lento), e as
janelas de baixo estavam quietas. Proposta ao Martinho: uma janela que a de cima tapa por inteiro deixa de se pintar
enquanto a de cima está parada e volta no instante em que ela se mexe, em todas as janelas da app. Ele escolheu isso e
ainda o corpo do ticket com fundo opaco: onde o telemóvel não pintou a tempo vê-se a cor do cartão e não a de trás. O
ecrã parado fica igual (medido píxel a píxel; só o anti-aliasing das letras do corpo do ticket muda, por a camada que
rola passar a ser opaca). Prova-se na APK de dev.

## 2026-12-09 · A skill kanban acabou: tudo pela skill ticket

O Martinho: «Remove a skill kanban. A partir de agora, será tudo feito com a skill ticket». Havia duas skills para o
mesmo trabalho, com as mesmas regras escritas duas vezes (resolver pelo /reprompt, o prompt num ficheiro, os KAN-N no
commit, fechar só com o CI verde, perguntar antes de adivinhar) e a ticket a mandar ler a kanban para os cartões. A
skill ticket passa a ter tudo: os pedidos, os erros e os de segurança da tabela tickets, e os cartões do kanban com os
tickets de QA, as colunas, os subtickets, o resolver com o que testar e as ligações, o reabrir e o «Fecha o KAN-N».
«Resolve o kanban», «resolve o KAN-N» e «trata do QA» vão dar a ela. Os scripts não mudam (o kanban.mjs para os
cartões, o ticket.mjs para a tabela tickets); só o campo skill da origem, na fila --json, passa a dizer sempre ticket.

## 2026-12-09 · Um endereço só por página, e a raiz deixa de esconder as ligações partidas (KAN-253)

O Martinho quer o rendorium.com o mais indexado possível no Google. Três coisas no código dividiam ou escondiam as
páginas. O www.rendorium.com e o http:// respondiam com a mesma página, e o canonical sozinho é uma sugestão: o Google
junta os sinais de uma página num endereço só quando os outros reencaminham para ele com um 301. A barra no fim
(/guias/) fazia outra cópia. E qualquer caminho desconhecido da raiz ia num 302 para a app, que o robots.txt fecha: uma
ligação partida para o rendorium.com nunca se via partida, nem para quem a seguia nem para o Search Console. Agora
o www e o http dão um 301 para https://rendorium.com num salto só, a barra no fim sai, e na raiz só os caminhos da app
(lib/endereco-unico.js:caminhoDaApp) continuam a ir para ela; os outros dão a 404 própria
(legal-vista.js:paginaNaoEncontrada), com o estado 404 e noindex. A montra passou a ligar a todos os guias
(landing.js:outrosGuias), porque é a página com mais autoridade do sítio. O sameAs dos dados estruturados ficou de
fora: a marca ainda não tem perfis.

## 2026-12-09 · A /guias mostra os da época, e todos os guias pesquisam-se (KAN-254)

O Martinho: «Quero que a página dos guias mostre os mais relevantes. Deve haver outra página onde estão todos os guias
já escritos e devo poder pesquisar os guias por nome, data, tópico, etc». Com onze guias, a /guias deixava de se ler de
relance. As escolhas dele, entre as que lhe pus à frente: os mais relevantes são os da época do ano (o IRS na primavera,
a atualização da renda no outono), e fora das épocas os fixos; quatro em destaque, com a ligação para todos; a pesquisa
no cabeçalho, uma lupa ao lado do «Guias» e, no telemóvel, o campo dentro do ☰; e a pesquisa enquanto se escreve, com
um script pequeno em /paginas/ (a CSP estrita não deixa nada em linha), em que sem JavaScript o Enter faz a mesma
pesquisa no servidor e o endereço se pode partilhar.

Os meses de cada guia (guias/pesquisa.js:EPOCAS) tiraram-se do texto dele, não de memória: o Modelo 44 até ao fim de
fevereiro e a comunicação dos contratos a 15 de fevereiro põem os recibos e a comunicação em janeiro e fevereiro; os
quartos ficam no verão, quando os estudantes procuram casa. O corpo dos guias ficou fora da pesquisa: o índice que o
browser descarrega fica pequeno, e o resultado do script é sempre o do servidor, porque as funções são as mesmas,
copiadas pelo .toString() (guias/pesquisa.js:FUNCOES_DO_CLIENTE), e um teste confere-o em mais de cem combinações. O
cabeçalho de um guia, com a lupa, deixa de caber em linha abaixo dos 560 px (medido com as letras da casa: aos 560
sobram 29 px), e é aí que o «Guias», o «Entrar» e o campo passam para a gaveta.

## 2026-12-11 · Os objetivos e os roadmaps: cada um os seus, nos dois back offices (KAN-498)

O Martinho: «cada membro da equipa (dev, admin, etc) possa definir um objetivo no backoffice e depois pede-te para
criares um roadmap». Com data-alvo, cada passo tem datas; os passos são abrangentes e cada um expande-se; tudo com
aspeto de um grafo de gestão de projetos, editável, e cada passo marca-se como feito. As escolhas dele, entre as que
lhe pus à frente: quem escreve o roadmap é o Claude, por um script, até haver a ferramenta do MCP («O MCP deve ter essa
ferramenta. Para já, és tu, o Claude»; a ferramenta é o KAN-499); o grafo é a rede no tempo, caixas e setas da
esquerda para a direita com a régua de datas por cima, e não um Gantt de barras nem um mapa em árvore; expandir um
passo dá a nota e os subpassos, que se veem em lista ou em grafo, «com a opção de trocar entre eles»; e «Cada um vê os
seus», com o master a ver todos.

Primeiro os objetivos iam viver só no dev, como o kanban. Quando o Martinho descreveu o caminho dos cargos (os devs só
no back office do dev, o suporte e o admin só no da produção), perguntei-lhe onde ficavam os objetivos do suporte, e
ele escolheu os dois: cada objetivo fica na base do ambiente onde nasceu, as rotas não olham para o ENV_NAME
(rotas/objetivos.js:rotasObjetivos) e o script escreve no dev por omissão e na produção com --prod. As tabelas
ficam fora da limpeza do dev.

As regras vivem uma vez só (lib/objetivos.js), porque três sítios escrevem nos mesmos objetivos: as rotas, o script e,
mais tarde, o MCP. O roadmap que o Claude escreve passa todo pela mesma validação que o servidor faz a um passo
(lib/objetivos.js:confereRoadmap): as dependências só entre irmãos e sem ciclos, até quatro níveis, e com data-alvo
cada passo dentro do prazo e a começar depois do fim daquilo de que depende. O estado de um passo (feito, atrasado, a
decorrer, por fazer) calcula-se pelo dia de Lisboa (lib/objetivos.js:estadoDoPasso), nunca se guarda. Remover é
brando e leva os subpassos com o mesmo instante, para o Anular os repor todos.

## 2026-12-11 · Os roadmaps têm skill própria, e não um ticket

O primeiro pedido de roadmap (o do Martinho, no dev) levou-o a perguntar como é que o Claude lhe chega e se era melhor
uma skill. O pedido lê-se com o scripts/objetivos.mjs pedidos, e as regras de o escrever estavam numa secção da skill
ticket. Ele perguntou se um ticket com a etiqueta «roadmap» chegava; a resposta foi que não, por quatro razões: o
kanban é visível a toda a equipa e um cartão mostrava o objetivo de uma pessoa a todos, contra o «Cada um vê os seus»;
o kanban só existe no dev, e os objetivos vivem nas duas bases; o pedido já vive no objetivo, com o «Cancelar o
pedido», e um cartão seria uma segunda cópia a manter certa; e as colunas e o resolver do kanban são de código, que um
roadmap não tem. Ficou a skill roadmap (.claude/skills/roadmap, na pasta acima do repositório), com o método: enquadrar
o objetivo pelo repositório e pelo kanban quando é sobre a app e por uma pesquisa na web quando sai dela, perguntar só
o que muda as fases, escrever fases abrangentes, validar pelo confereRoadmap e passar por um verificador independente
antes de escrever na base. A skill ticket continua a listar os pedidos no «resolve os tickets», para nada ficar
esquecido, e passa-os à roadmap. O código não mudou.

## 2026-12-14 · Todo o valor de um registo escapa-se onde entra no HTML (KAN-462)
A auditoria de segurança de 2026-12-10 achou valores de registos a entrar crus
no HTML. O dia do pagamento e o aumento de um contrato iam para a ficha tal
como estavam (o ctKv devolvia `<b>${v}</b>`), e os `value="${…}"` dos
formulários de editar deixavam passar a data de nascimento, a validade do CC,
a do certificado energético, as taxas da hipoteca e outros números e datas. Um
colaborador com um cargo pequeno gravava HTML nesses campos pelo /api/sync, e
o primeiro toque do dono na ficha corria uma função da app (data-click), sem
precisar de script: a CSP não o trava.

- O `ctKv(rot, valor)` escapa o valor. Quem já tem HTML de propósito (as
  rendas por receber, a renda em atraso, o selo «Falta o n.º», o selo da
  empresa, o IBAN) chama o `ctKvHtml(rot, html)`, e cada chamada está numa
  lista revista no teste (testes/seguranca-xss.test.js).
- Cada `value="${…}"` de web/app e web/cloud passa pelo `esc()`; só três
  formatadores de euros (imvEurosNoCampo, txMontanteNoCampo,
  fiscoEurosNoCampo) ficam de fora, porque só devolvem algarismos, e o teste
  prova-o. O `dec()` não escapa: troca o ponto pela vírgula e mais nada, por
  isso é `esc(dec(x))`.
- Os ids de dentro de um registo (quartos, hipotecas, inventário, chaves,
  fotos, quotas) passam pelo `esc()` nos atributos e pelo `jsq()` nas ações,
  mesmo depois do `idSeguro` da entrada.
- Do lado do servidor, worker/src/lib/tipos-dos-campos.js diz que campos
  conhecidos de número ou de data de um registo trazem outra coisa (largo de
  propósito: «5», «2,5», null e o vazio passam; marcas de HTML, letras, listas
  e objetos não), e o validarOp recusa-os com um 422 e a frase do campo, que o
  cliente larga sem voltar a tentar. É a segunda porta: o escape continua a
  ser a primeira.

## 2026-12-14 · O anexo solto é de quem o carregou, o preso segue a casa (KAN-451, KAN-464)
A auditoria de segurança de 2026-12-10 mostrou dois buracos do mesmo lado. Um
anexo solto (subiu antes do registo) prendia-se a qualquer casa de quem
soubesse o id: o dono de outra casa referia-o num movimento seu, o `linkFiles`
prendia-o, e a partir daí lia-o e apagava-o — o dono verdadeiro ficava com 404
(KAN-451). E um anexo preso continuava de quem o carregou depois de essa
pessoa perder o acesso à casa: o colaborador removido lia, trocava («fatura
FALSA» no lugar da original) e apagava a fatura que tinha juntado a um
movimento do dono (KAN-464).

A regra ficou uma só, para os dois: o solto é de quem o carregou, o preso
segue a casa (files.js:acessoAoAnexo, files.js:linkFiles). E quem perde o
acesso deixa de ser dono do que lá carregou: os anexos passam ao dono da casa
em cada caminho de saída (acesso.js:anexosAoDono), as duas saídas pela ficha
do imóvel incluídas (casas.js:sairComoColaborador, casas.js:sairDaCasaUmaVez),
numa instrução só por lote, sem leituras — o `linkFiles` e o `anexosAoDono`
têm de caber na contagem de 50 da D1 por pedido. A alternativa de apagar os
anexos de quem sai foi posta de parte: a fatura de um movimento é do
movimento, e o dono perdia-a.

## 2026-12-14 · A ficha do imóvel segue a regra dos anexos do colaborador (KAN-450)
Um colaborador com «Editar a ficha» mas sem «Adicionar fotos e documentos»
juntava fotos e documentos de hipoteca à ficha: carregava-os soltos (sem
`?casa=`, onde o file.add não se pede) e gravava a ficha com eles, e o
`linkFiles` prendia-os à casa. Os registos já tinham a regra
(`regraDosAnexos`); a ficha passou a ter a mesma
(escritas.js:recusaDosAnexosDaFicha): conta só o id que a lista da ficha na
base ainda não tinha, para quem só edita a ficha continuar a gravar. A recusa
é um 422 e não um 403: é o que o cliente sabe largar numa ficha
(cloud/nucleo.js:recusaPorValidacao diz a frase e não reenvia); um 403 numa
ficha ficava a subir para sempre.

## 2026-12-14 · O teto de espaço reserva-se na mesma instrução (KAN-379)
O teto de 500 MB lia a soma e só depois gravava: dez envios em paralelo com
espaço para três passavam mais do que cabiam (no ataque contra o servidor
local, 4 de 10 com espaço para 3, e a conta ficou com 501 MB; nos testes,
contra o SQLite, passavam os 10). A linha do anexo passou a ser a reserva: o
INSERT só grava se a soma dos outros mais este couber (files.js:handleFiles),
e o R2 escreve-se depois; se falhar, a reserva larga-se. Sem migração.

## 2026-12-14 · Terminar sessão pergunta se o aparelho é teu (KAN-452)
A 2026-09-09 ficou que terminar sessão não limpa a base local, para quem volta
a entrar encontrar o que deixou. A auditoria de segurança de 2026-12-10 provou
o outro lado: depois de sair, num computador partilhado, quem vem a seguir lê
no browser os imóveis, os inquilinos com email, telefone e NIF, e os
movimentos (54 480 bytes, 6 inquilinos, sem sessão nenhuma). Os dados dos
inquilinos são de terceiros, e o senhorio responde por eles (RGPD, art. 32.º).

O Martinho escolheu a pergunta «Este aparelho é teu?», sempre, sem guardar a
resposta. Quem diz que sim fica como estava a 2026-09-09; quem diz que não sai
também com os dados da conta, os anexos incluídos (os documentos dos
inquilinos são o mais sensível que há no aparelho). O que ainda não chegou à
conta nunca se apaga calado: envia-se primeiro e, se não chegar, diz-se e a
pessoa escolhe. O «Não sou eu» apaga quando não há nada por enviar; havendo,
fica, porque quem toca não é a dona dos dados. Ficou de fora cifrar os dados
no aparelho (é uma lacuna à parte).

## 2026-12-14 · O teto da FINE por ambiente (KAN-378)
A quota do Workers AI é da conta Cloudflare, uma só para a produção e o dev,
mas cada ambiente contava o teto de 400 leituras por dia na sua D1: juntos
podiam passar a quota. Ficou 400 na produção e 50 no dev, somados os 450 da
decisão de 2026-11-01. Os números podem mudar, desde que a soma não passe de
450.

## 2026-12-14 · Sem «Ver planeados», as despesas fixas não saem do servidor (KAN-449)
Um colaborador sem «Ver valores e avaliação» recebia na ficha do imóvel o VPT
e a data de aquisição, e sem «Ver planeados» o IMI, o condomínio e o seguro. O
IMI, o condomínio e o seguro são do cartão «Despesas fixas», que é dos
Planeados; o VPT e a data de aquisição vão com os valores («Ver valores e
avaliação»). O servidor deixou de os mandar e de os gravar a quem não os pode
ver, e o formulário do imóvel deixou de mostrar esses campos a esse cargo:
vazios, pareciam valores. O 6A, que pedia a data de aquisição, já não a pede a
quem não a vê (o servidor guarda a do dono).

## 2026-12-14 · O token de deploy só no passo que o usa, e as ações presas por SHA (KAN-448)
A auditoria de segurança de 2026-12-10 achou o `CLOUDFLARE_API_TOKEN`, que
manda na conta inteira, no `env:` do job do deploy: todos os passos o liam,
incluindo ações de terceiros presas por etiqueta (o `setup-gradle`, o
`setup-terraform`) e o build do Gradle. Num repositório público, quem tomasse
uma dessas etiquetas corria código dentro do deploy com o token no ambiente. O
token passou para o `env:` dos passos que falam com a Cloudflare, todas as
ações dos cinco workflows ficaram presas pelo SHA do commit (com a versão em
comentário, para o Dependabot), e o wrangler passou a ser o do lock (`npm ci`
no deploy) em vez de `npx wrangler@4`. O id da conta foi com o token: não é
uma credencial, mas é um segredo do GitHub e só lhe faz falta quem fala com a
Cloudflare. Restringir o próprio token ao mínimo é na Cloudflare, e ficou com
o Martinho.

## 2026-12-14 · A APK deixa de entrar nas cópias de segurança do Android (KAN-368)
A auditoria de 2026-12-10 achou a APK com `android:allowBackup="true"` e sem
regras: num Android 10 ou 11 com a depuração USB, um `adb backup` levava a
pasta da app, e em qualquer versão a cópia automática do Google levava-a para
a nuvem — e lá dentro estão o cookie da sessão e a base no localStorage da
WebView, com NIF, números de documento e movimentos. Ficou
`allowBackup="false"` (APK 31.0) em vez de regras de exclusão: com conta, a
app traz tudo do servidor ao entrar; sem conta, a cópia passa a ser a que o
dono guarda nas Definições, quando quer. A passagem de um telemóvel para outro
no Android 12+ (que o `allowBackup` não desliga) fica de propósito: é o dono
que a faz, com os dois aparelhos na mão, e é por ela que quem usa sem conta
leva a base consigo. Para a desligar também, era um
`android:dataExtractionRules` com tudo excluído no `<device-transfer>`.

## 2026-12-14 · «Mudar email» no back office deixa o email por confirmar (KAN-457)
A ação «Mudar email» da ficha de uma pessoa mudava o email e dava-o logo por
confirmado, sem fechar sessões nem avisar ninguém. Agora muda o email, põe
`email_verified_at` a vazio, anula as ligações de repor ainda por usar (foram
para o endereço antigo, e repor confirma o email), manda a ligação de
confirmação para o email novo e um aviso para o antigo («O email da tua conta
mudou», com a resposta como caminho para quem não pediu). O registo na
auditoria diz se cada um foi enviado. As sessões ficam: a pessoa continua
dentro, e a app pede a confirmação antes de continuar. Porquê: um email mudado
e dado logo por confirmado tirava à pessoa a única forma de saber que a conta
mudou de mãos.

## 2026-12-14 · Sem listas de papéis, ninguém tem papel na equipa (KAN-377)
Até aqui, um worker sem nenhuma das listas DISCORD_MASTER, DISCORD_ADMINS,
DISCORD_DEVS e DISCORD_SUPORTE fazia de cada pessoa que chegasse ao bot um
master (a ideia era que, numa instalação nova, o único a lá chegar seria quem
a instalou). Um ambiente novo com a chave do Discord e sem as listas abria o
back office a qualquer membro do servidor. Agora `papeisDe` fecha: sem listas,
ninguém tem papel, o bot recusa e o /entrar não dá bilhete, e o worker deixa
um aviso nos registos («nenhuma lista … configurada»). Para as provas no
servidor local, e só fora de produção (com `ENV_NAME`), `wrangler dev --var
EQUIPA_SEM_LISTAS:master` repõe o comportamento antigo. O CI não usa o back
office, por isso não precisa de nada.

## 2026-12-14 · Um travão conta e decide numa instrução só (KAN-466)
A auditoria de segurança de 2026-12-10 mandou 40 tentativas de entrada em
paralelo: as 40 foram avaliadas e nenhuma abriu o ticket de segurança, porque
o rateLimit lia o contador e escrevia-o em dois passos, e o ticket só saía
quando o contador dava exatamente o limite. Agora é um INSERT … ON CONFLICT DO
UPDATE … RETURNING só (worker/src/lib/limites.js:rateLimit): das 40, passam 10
e 30 levam 429, e a escrita que chega ao limite mais um abre o ticket, uma vez
por janela.

## 2026-12-14 · O travão por conta conta só as falhas, e o aparelho conhecido entra (KAN-456)
Bastava saber o email de alguém para o deixar à porta da própria conta, sem
fim: 30 palavras-passe erradas em 15 minutos, de qualquer lado, davam 429
também ao dono com a palavra-passe certa. O travão por conta da entrada
continua de 30 em 15 minutos, mas conta só as falhas: a tentativa ocupa um
lugar antes de se conferir a palavra-passe (o passo é atómico, para uma rajada
não passar), e a entrada certa devolve-o. Passado o limite, a palavra-passe
certa só entra vinda de um aparelho onde esta conta já entrou: o cookie
gi_aparelho, HttpOnly, Secure, SameSite=Lax, só no caminho /api/auth, assinado
com um HMAC da PASS_PEPPER com o rótulo próprio «rendorium/aparelho/v1», preso
à conta, válido um ano e renovado em cada entrada que dá certo (palavra-passe,
Google, registo e repor), até 5 contas por aparelho. Um aparelho novo durante
um ataque continua com o 429 e sai pelo «Esqueci-me da palavra-passe»: o repor
confirmado deixa o cookie. Deixar entrar toda a gente com a palavra-passe
certa tirava o travão à força bruta.

## 2026-12-14 · Os emails de repor têm teto (KAN-453)
Um só IP mandava dezenas de emails de repor a palavra-passe à mesma pessoa. O
«Esqueci-me da palavra-passe» manda agora no máximo 3 emails por hora para a
mesma conta, venham os pedidos de onde vierem (a chave é a conta, não o email
escrito), e 50 por dia em todas as contas juntas (metade dos 100 por dia do
Resend grátis, que também leva as confirmações do email e os avisos dos
planeados). Passado um limite, a resposta é a mesma «Se esse email tiver
conta…» e não sai nada; o primeiro pedido travado de cada janela abre um
ticket de segurança. O travão da conta corre antes do do dia, para um pedido
travado pela conta não gastar o teto de todos.

## 2026-12-14 · Recusar os termos pede a palavra-passe (KAN-454)
«Recusar e apagar a conta», no ecrã dos termos novos, apagava a conta sem a
palavra-passe que o «Apagar a minha conta» das Definições exige: quem tivesse
a sessão de outra pessoa por instantes apagava-lha por aqui. Agora pede o
mesmo: escrever APAGAR e, numa conta com palavra-passe, a palavra-passe (as
contas só Google e as de teste não têm o campo; o /api/me diz
temPalavraPasse). A palavra-passe errada é 403 «A palavra-passe está errada.»
(um 401 nesta rota a app lia como sessão caída), e conta no travão da
palavra-passe (10 em 15 minutos). Só se recusa o que há para recusar: com os
termos em vigor aceites, a recusa responde 400 e não apaga nada.

## 2026-12-14 · O repor confirma o email (KAN-375)
Abrir a ligação do repor prova que a pessoa recebe os emails do endereço, como
a ligação de confirmar, mas o email ficava por confirmar, e ao fim de 7 dias o
portão fechava a app a quem acabava de repor a palavra-passe. O repor
confirmado preenche agora o email_verified_at no mesmo lote (uma conta já
confirmada guarda a data que tinha).

## 2026-12-14 · Mudar a palavra-passe anula os repor por usar (KAN-374)
Uma ligação de repor pedida antes de mudar a palavra-passe nas Definições
continuava a valer até ao fim da hora, e trocava-a outra vez. Mudar a
palavra-passe marca agora como usadas as ligações de repor ainda por usar, no
mesmo lote, como o repor e a entrada com Google já faziam.

## 2026-12-14 · Proteger a conta não depende de a confirmar (KAN-373)
Uma conta por confirmar há mais de 7 dias não conseguia terminar as outras
sessões nem mudar a palavra-passe: o portão do email dava-lhes 403. Agora
passa o portão para terminar a sessão nos outros aparelhos (DELETE
/api/me/sessions) e para mudar a palavra-passe (POST /api/me/password), além
do que já passava (api.js:PASSA_SEM_EMAIL): quem desconfia de que alguém lhe
usa a conta fecha as portas sem ter de confirmar primeiro. O ecrã «Confirma o
teu email» da app ainda não leva a essas ações; o servidor já as deixa.

Nota de 2026-12-16: o ecrã leva a essas ações desde o KAN-537.

## 2026-12-14 · A entrada e o repor fazem o mesmo trabalho com conta e sem ela (KAN-455)
A auditoria de segurança de 2026-12-10 mediu a entrada e o repor: um email com
conta demorava mais do que um sem conta, e isso dizia a qualquer pessoa se o
email tinha conta no Rendorium. O Martinho decidiu «Só o que não se vê». O
tempo da entrada e o do repor igualam-se: uma palavra-passe errada num email
sem conta faz o mesmo trabalho que numa conta (o cálculo da palavra-passe e a
escrita no travão: com conta na chave acct:<id>, sem conta na acctx:<SHA-256
do email>, com o mesmo limite de 30 e a mesma frase passado ele), e o repor
responde antes de procurar a conta, de escrever na base e de mandar o email
(tudo isso num ctx.waitUntil, worker/src/rotas/auth.js:reporEmFundo). As
mensagens à vista ficam como estavam: o registo responde 409 «Já existe uma
conta com este email.» e a entrada numa conta só com Google diz «Esta conta
entra com Google — usa esse botão.». As duas mensagens poupam trabalho a quem
se engana, e o travão por IP já limita quem tenta muitas; trocar o registo por
«Enviámos um email…» com um email ao dono ficou de fora. Um teste prende as
duas mensagens (testes/seguranca-aparelho.test.js), para não mudarem sem outra
decisão.

## 2026-12-14 · A ligação do /test abre uma vez (KAN-376)
A auditoria de segurança de 2026-12-10 mostrou que a ligação do /test servia
quantas vezes se quisesse nos 10 minutos, e cada abertura criava mais uma
sessão de 30 dias e mais um passe do aparelho; o 302 levava o token da sessão
no endereço (/?entrar=<token>), onde ficava no histórico.

A ligação passou a abrir uma vez: a primeira abertura marca-a no KV pelo hash
da assinatura até ao fim da validade, e cada ligação leva um acaso assinado
(&a=) para duas pedidas no mesmo instante não serem a mesma. A assinatura
antiga, só sobre exp:dados, saiu (o /test da produção já assina todos os
campos); as ligações sem o acaso continuam a valer. O 302 vai para
«/?entrou=1» só com o cookie, e a app entra com ele. O passe de 30 dias e os
10 minutos da ligação ficam como estavam (decisões de 2026-10-28 e
2026-12-02).

## 2026-12-14 · O ?entrar= só fora de produção, e pergunta antes de trocar de conta (KAN-465)
A app aceitava qualquer ?entrar=<token> também em produção, sem perguntar: uma
ligação mandada por outra pessoa punha a app na conta dela, e o que se
escrevia a seguir ia para lá. O ?entrar=<token> ficou para as provas locais:
só onde o /api/auth/config diz que não é produção, e com a sessão de outra
conta aberta pergunta «Entrar como …?» antes de trocar. Em produção sai do
endereço e mais nada.

## 2026-12-14 · A porta do dev não diz a quem não entrou que ali há um ambiente de testes (KAN-372)
As recusas do /t/entrar (sem pedaços, assinatura errada, expirada, já usada,
pré-visualização, sem chave) diziam a quem não tinha sessão que ali havia um
ambiente de testes. Agora são o 404 seco a quem não traz o passe nem a sessão
de teste, e o /api/auth/config responde-lhe só o client id da Google. No dev,
o run_worker_first passa também pelo worker os caminhos com um carácter
codificado, que os assets serviam por trás da porta. O /versao.json fica
aberto, como estava (decisão de 2026-10-28).

## 2026-12-14 · O back office num host só dele (KAN-467)
O back office vivia na origem da app (app.rendorium.com/equipa). A conferência
da origem do KAN-447 (a Origin, o Sec-Fetch-Site, o cabeçalho
X-Rendorium-Equipa e o JSON) trava um pedido de outro site, mas não um da
própria origem: um script ou um formulário injetado numa página da app (um
campo de um registo com HTML) corria uma ação de master com o cookie da equipa
do Martinho, que é dono de casas e master no mesmo browser. A variante com
JSON e o cabeçalho, mandada da app, mudava o email de uma conta (2 de 2
tentativas da origem da app). O Martinho decidiu «Endereço próprio agora»: a
única correção que não depende de nunca haver uma injeção na app é tirar o
back office da origem dela.

Agora vive em equipa.rendorium.com (produção) e equipa-dev.rendorium.com
(dev), duas routes custom_domain do wrangler.toml, e o mesmo worker decide
pelo host (a variável EQUIPA_HOST de cada ambiente;
worker/src/equipa.js:portaDaEquipa). No host da app a API da equipa dá 404 sem
redirecionamento, e um GET das páginas vai para o mesmo caminho no host da
equipa; a raiz e o www fazem o mesmo. No host da equipa só há o back office: o
«/» vai para o /equipa, o robots.txt fecha tudo e o resto é um 404. O cookie
passou a __Host-gi_equipa (sem Domain, Path=/, Secure), preso ao host da
equipa: um subdomínio vizinho não o pode pôr nem tapar. O SameSite fica Lax: o
Strict não separa dois hosts do mesmo site e partia as ligações do Discord. No
host da equipa só passa a origem dele: uma Origin de outro host é recusada, e
um Sec-Fetch-Site same-site também, em qualquer método
(worker/src/equipa.js:pedidoDeFora).

As ligações (o /entrar e o /docs do bot, os avisos no Discord, o pedido da
produção no kanban do dev) apontam para o host da equipa
(worker/src/lib/endereco-unico.js:enderecoDaEquipa); o que o back office
escreve para a app, como a confirmação de um email mudado e a ligação de
teste, leva a origem da app (worker/src/lib/endereco-unico.js:origemDaApp). No
dev, a passagem da app de teste para o back office
(worker/src/equipa.js:entrarPelaSessaoDeTeste) já não põe o cookie: dá um
bilhete de uso único, que a página do /equipa/entrar do host da equipa gasta
sozinha (worker/src/equipa-vista.js:GUIAO_ENTRADA), e o rasto diz a conta de
teste. A APK 32.0 abre o host da equipa de cada flavor dentro da WebView. Fica
de fora o back office instalável (KAN-512), e o servidor local (ENV_NAME
percurso) continua com o back office no host único.

## 2026-12-14 · O perfil segue o gesto, não a partilha (KAN-463)
Uma partilha numa ligação entra sem o outro aceitar nada, e com ela ia o
perfil inteiro de quem a recebia para quem a fazia: bastava pedir uma ligação,
vê-la aceite e partilhar uma casa qualquer para ler o NIF e o CC do outro. O
Martinho escolheu «Com um gesto de B»: o perfil de X vai para Y quando Y
recebeu de X uma casa, e para o dono de uma casa que X aceitou expressamente
(aprovou uma divisão das quotas, entrou por pedido aceite, transferência ou
grupo); numa partilha simples que X nunca aceitou, o dono vê só o nome. A
partilha continua a entrar logo (a alternativa da partilha a pedido ficou de
fora). Um gesto só conta se veio depois da última vez que a pessoa deixou a
casa. Sem migração: o gesto das quotas guarda-se no audit_log.

Quem perde: o dono de uma casa partilhada a quem o outro ainda não confirmou
nada deixa de ter o NIF e o CC dele no contrato até ele confirmar uma divisão;
os comproprietários que não são donos deixam de ver o perfil uns dos outros.
Os textos dizem-no onde se confirma (a divisão das quotas, o pedido de
partilha, o convite de um grupo, as notificações) e a Política de privacidade
também; a versão dos termos não sobe, porque a mudança só tira dados a quem os
via.

## 2026-12-15 · A ligação do /test é um código cifrado (KAN-376)
Depois de a ligação passar a abrir uma vez, o Martinho reabriu o KAN-376 com a
ligação que o /test lhe deu: via-se o id e o nome dele no Discord (q= e n=),
a validade, as bandeiras, o acaso e a assinatura. A escolha dele: «Quero-a
curta, sem o meu nome».

A ligação passou a ser /t/entrar?c=<código>: os campos (a validade, as três
bandeiras, o id, o email e o nome do dev) cifrados e autenticados com AES-GCM,
numa chave feita da TESTE_CHAVE só para isto (teste.js:cifrarLigacao). A cifra
autenticada faz o papel da assinatura: um byte mexido, ou outra chave, e o
código não decifra (teste.js:decifrarLigacao). O IV ao acaso faz de cada
ligação uma só, no lugar do &a=, e a marca de uso único é o hash do código;
só se aceita a escrita canónica do base64url, porque o último carácter tem
bits que o descodificador ignora e duas escritas dos mesmos bytes passavam
duas vezes. A ligação do Martinho passa de 197 para 145 caracteres; a pior
(email de 254, nome de 64) fica nos 652, folgada para uma mensagem do Discord.

Os campos continuam a viajar na ligação, e não num estado guardado por quem a
emite, porque o /test da produção emite ligações para o dev sem os dois
ambientes falarem um com o outro. Por isso, até o promove levar isto à
produção, o dev continua a aceitar o formato assinado que ela emite
(teste.js:lerLigacao), também de uso único; esse ramo sai depois do promove.

## 2026-12-16 · A matriz de autorização (KAN-491)
Nenhum teste provava, para todas as rotas, que a conta B não lê nem mexe nos
objetos da conta A, nem que um colaborador só faz o que o cargo dele deixa: os
testes eram por rota, escritos à mão, e uma rota nova podia nascer sem nenhum.
A cadeia mais grave da auditoria de segurança de 2026-12-10 (KAN-255) começava
num colaborador (KAN-462).

O testes/seguranca-matriz.test.js lê as condições que decidem cada rota da API
da app no próprio código (as de worker/src/rotas/, as de teste.js:rotasContasDeTeste,
as de files.js e as /api/ do index.js) e exige, para cada uma, uma entrada em
testes/lib/matriz-rotas.js: como se cria o objeto da conta A, o que recebe uma
conta B sem relação, o que recebe um colaborador de A por cargo e, nas rotas do
dev, o 404 em produção. Uma condição sem entrada chumba, e uma entrada que
aponta para uma condição que já não existe também. Corre sobre o SQLite a
sério (testes/lib/bd.js). Medido a 2026-12-16: 161 condições em 20 ficheiros
(28 são guardas com o porquê), 117 rotas, 118 entradas; tirar de propósito a
verificação do dono do GET de um anexo, do PUT e da proposta de uma casa, ou
criar uma rota nova sem entrada, chumba o teste.

A matriz cobre a API da app (/api/* fora de /api/equipa). Do back office prova
só que nenhuma sessão da app (A, B, um colaborador, uma conta de teste) muda a
resposta de nenhum caminho /api/equipa/… que o código cite: os papéis da
equipa lá dentro são do KAN-508 e do KAN-509. O código esperado de cada recusa
é o que a rota já devolvia (403 ou 404, e o 200 sem efeito de três rotas: o
DELETE de um registo e o de um anexo que não se podem apagar, e o PUT da ordem
dos modelos), e o que se prova sempre é que a base e o R2 ficam iguais. Os
tickets de QA do dev são partilhados por quem testa (B lê, move e comenta os
de A), como já dizia o testes/qa-servidor.test.js; só o DELETE de um
comentário é de quem o escreveu.

## 2026-12-16 · Cada cargo entra só no back office do seu ambiente (KAN-509)
O back office do dev aceita o dev e o master; o de produção aceita o suporte,
o admin e o master. Os cargos somam: entra quem tem pelo menos um cargo do
ambiente, e a sessão leva todos os cargos da pessoa (um dev e suporte entra
nos dois e, nos dois, vê o que os dois cargos veem). A regra vive numa função
só, lib/papeis.js:papeisDoAmbiente (com entraNoAmbiente e recusaDoAmbiente),
que recebe a lista de papéis e o env, e serve o /entrar do bot, o POST do
/equipa/entrar, a passagem da sessão de teste do dev e cada pedido com sessão
aberta (equipa.js:getEquipa, que fecha a sessão de um cargo que deixou de
servir, com a linha equipa.sair na auditoria). Não sabe nada do Discord: serve
também a entrada própria do KAN-514 e os outros comandos do bot (KAN-508). Um
ENV_NAME que não é o dev nem vazio (o percurso do CI, o servidor local, os
testes) aceita os quatro cargos, como antes.

Porquê (Martinho, 2026-12-11, épico KAN-500): «o dev só entra no back office
do dev; o suporte e o admin só no de produção; o master em tudo; quem tem o
cargo de dev e outro entra nos dois». A 2026-12-15 decidiu que a sessão leva
todos os cargos (e não só os do ambiente) e aceitou as perdas de quem tem um
só cargo: o só-suporte deixa de ver, no dev, os pedidos das contas de teste,
e o só-dev deixa de ver, na produção, os erros. O KAN-507, o KAN-504 e o
KAN-501 cobrem-nas.

## 2026-12-16 · O aceite de um ticket de segurança de produção chega ao dev (KAN-506)
Com o dev fora da produção (KAN-509), um ticket de segurança de produção só o
vê o admin (e o master). Quando o admin o aceita, a resolução proposta chega
ao kanban do dev pelo scripts/kanban.mjs sincronizar, como os pedidos aceites:
um cartão Tarefa, Alta, com as etiquetas seguranca e producao (origem_tipo
'seguranca', sem migração: a coluna da 0028 é texto livre), com o limite,
quantas janelas, a proposta por extenso, quem aceitou e quando, e o id curto
do ticket. Tarefa e não Erro: o que se faz é a resolução decidida pelo admin
(bloquear, subir um limite, contactar), não a correção de um defeito da app.

Os emails e os IPs da proposta saem trocados por «[email: ver o ticket]» e
«[IP: ver o ticket]» (lib/kanban.js:semDadosPessoais), e o cartão diz onde
estão (node scripts/ticket.mjs listar --prod): os dados de quem bateu no
limite ficam na produção. Um nome escrito à mão não se reconhece, por isso a
ajuda do campo «Resolução proposta» diz que o texto vai ao kanban do dev
(equipa-guiao.js:aceitarSeguranca). Um recusado nunca cria cartão; um recusado
que já tinha cartão vai para Para depois, com um comentário, porque sai da
fila sem se apagar o que se fez e volta sozinho a A fazer se o limite reabrir
o ticket. Os tickets de segurança do dev ficam no back office do dev, sem
cartão.

## 2026-12-16 · O back office instala-se à parte (KAN-512)
O back office ganhou manifest e ícones próprios, para se instalar como
«Rendorium Equipa» ao lado da app (o resto do endereço próprio ficou feito no
KAN-467). Duas escolhas:

- Sem service worker. O Chrome de hoje instala sem ele (medido pelo
  Page.getInstallabilityErrors no Chromium 1234: a lista vazia sem service
  worker nenhum), o back office não funciona sem rede, e uma cache das páginas
  deixava dados da equipa no aparelho.
- O manifest e os ícones servem-se pelo worker
  (equipa-instalavel.js:recursoInstalavel, com os bytes num módulo), e não pelos
  ficheiros de web/: esses respondem em qualquer host, e o ícone do back office
  ficava também no host da app; pelo worker, a porta da equipa já os prende ao
  host da equipa. Mudam com o ambiente (o DEV no nome e no ícone), como a
  identidade da app no dev. No iPhone, a página não sabe o ambiente, por isso o
  dev instalado chama-se «Rendorium Equipa», sem DEV.

## 2026-12-16 · A ficha só oferece adicionar anexos a quem pode (KAN-536)
Desde o KAN-450 o servidor recusa a ficha de um colaborador sem «Adicionar
fotos e documentos» quando ela traz fotos ou documentos novos da hipoteca
(lib/escritas.js:recusaDosAnexosDaFicha). O ecrã ficou por acompanhar: o
colaborador escolhia a foto, via «Foto adicionada.», gravava, e só no envio a
ficha era recusada, com o que ele tinha mudado noutros campos. Agora o
fileBlock das Fotos e o dos documentos de cada hipoteca saem sem o adicionar
(componentes.js:fileBlock, a opção semAdicionar), e o que já lá está continua
a ver-se e a abrir.

A leitura da FINE pede também «Adicionar fotos e documentos»
(fine.js:finePodeLer): o PDF lido fica anexado à hipoteca, e sem essa
permissão o servidor recusava a ficha inteira. O remover de uma foto continua
a aparecer a quem pode remover: o ecrã e o servidor já batiam certo.

## 2026-12-16 · Os componentes escapam o texto que recebem (KAN-535)
A ronda do KAN-462 escapou todos os valores de registos que entravam crus no
HTML, mas o fold() e a legenda dos gráficos confiavam em quem os chamava. Agora
escapam dentro o que recebem, como o ctKv: o fold() o título e o resumo, a
legenda o valor e a percentagem; o id de um cartão da Visão geral e o type de
um campo dos filtros passam pelo esc(), mesmo vindos do código. Das 12
chamadas do fold(), duas escapavam antes de chamar (os Dados registais da
ficha do imóvel e o NIF da ficha de uma pessoa) e deixaram de o fazer, senão
saía «&amp;»; nenhuma passa marcação de propósito. Nada do que se vê mudou:
16 capturas antes e depois, tiradas no mesmo dia e na mesma conta, sem um
píxel diferente.

Nota de 2026-12-16: a primeira varredura do Semgrep (KAN-477) achou mais um
valor cru, o aumento anual das Definições no formulário do contrato, e o
mesmo padrão no imposto do selo do crédito; os quatro sítios passaram pelo
esc(), e o teste prende que nenhum ${dec(db.settings.…)} entra cru.

## 2026-12-16 · O ecrã «Confirma o teu email» deixa proteger a conta (KAN-537)
Desde o KAN-373 o servidor deixa uma conta por confirmar há mais de 7 dias
terminar as outras sessões e mudar a palavra-passe, mas o ecrã tapava o
caminho para as Definições › Segurança. O Martinho decidiu «Os dois botões»:
quem desconfia de uma intrusão precisa dos dois, porque terminar as sessões
não chega se o outro sabe a palavra-passe. Os botões abrem as janelas das
Definições, sem código à parte; a palavra-passe só aparece a quem a tem.

## 2026-12-16 · O Lab deixa uma conta de teste com o email por confirmar (KAN-537)
O ecrã «Confirma o teu email» só aparece passados 7 dias, e as contas do /test
nascem agora e sem palavra-passe: o Martinho não o conseguia testar no dev sem
mexer na base. A regra dele (KAN-167) é que um teste que precisa de um cenário
que não existe ganha um no Lab: o «Email por confirmar» recua a conta 8 dias
e, se se quiser, dá-lhe uma palavra-passe.

Até aqui, uma conta de teste nunca contava como tendo palavra-passe
(rotas/conta.js:pedePalavraPasse), porque as de antes de 2026-09-04 (dd4d893)
nasciam com um hash ao acaso que ninguém conhece. O
.github/workflows/limpar-dev.yml, que se corre à mão e apaga todas as contas,
correu pela última vez a 2026-09-03, por isso o dev ainda as pode ter. Agora
só essas ficam de fora, reconhecidas pela forma do hash (48 algarismos
hexadecimais, rotas/conta.js:PALAVRA_AO_ACASO), que nenhum hash de verdade
tem; uma conta de teste com a palavra-passe que alguém lhe deu conta como
qualquer outra, para o /api/me, apagar a conta, recusar os termos e mudar a
palavra-passe. Uma com o hash ao acaso define uma palavra-passe sem dar a
atual, como uma só Google; numa conta normal nada muda.

## 2026-12-16 · O Semgrep CE no CI, com as regras no repositório (KAN-477)
O gitleaks só procura segredos. O passo «Análise estática de segurança
(Semgrep)» do testes.yml, logo a seguir a ele, corre o semgrep --test das
regras e a varredura da árvore, e trava com qualquer achado e com uma regra
que desiste de um ficheiro por tempo, que seria um verde falso.

A imagem oficial vai fixada pela versão e pelo digest do índice das
plataformas (semgrep/semgrep:1.188.0@sha256:6b97…80c8), como os binários do
gitleaks e do actionlint, e não o pacote do PyPI, que só ficava fixo ao byte
com o hash de cada dependência. O contentor corre sem rede, com o repositório
só para leitura e sem métricas: nada de semgrep login nem de regras do
registo, e o código não sai do runner.

As regras vivem em .semgrep/: as da casa em casa/ (o valor de um registo cru
no HTML, o XSS do KAN-462; o SQL da D1 montado com texto; o redirecionamento
para um endereço do pedido; as mensagens sem origem; o código feito de
texto) e sete do conjunto público em publicas/, copiadas sem alterações do
semgrep-rules (commit bcee624), com a origem e a licença. Cada regra tem os
seus casos, um que acusa e um que não, e o padrão do KAN-462 está lá tal como
estava antes da correção. A primeira leitura deu 54 achados: um verdadeiro,
o aumento anual das Definições cru no formulário do contrato (corrigido no
KAN-535), e 53 falsos, calados pela forma da regra ou por uma exceção com o
nome da função e a razão no cabeçalho da regra. Nenhum nosemgrep no código.
Custa uns 40 s a varrer, mais o puxar da imagem.

## 2026-12-16 · A equipa vê a conta só com a autorização da pessoa (KAN-528)

A base do KAN-527 (a equipa a ver a conta como a pessoa, só de leitura). As decisões do Martinho, a 2026-12-16: «24 h ou 7 dias, com nome». Os prazos são 24 horas ou 7 dias, e a lista das vistas mostra quem viu, «Vista por Ana (equipa) a 12/12, 10:40».

- **Autorizar de novo substitui, não prolonga.** Cada gesto é um consentimento para um prazo a contar desse momento, e é esse prazo que a pessoa lê («Autorizada até…»). Somar dava mais tempo do que ela escolheu e fazia de 24 horas por cima de 7 dias uma extensão. A vista da equipa aberta com a autorização anterior acaba também, e abre-se outra.
- **O motivo de cada vista fica para a equipa.** A decisão foi «com nome»; o motivo é escrito pela equipa para o seu registo e pode citar coisas internas. A pessoa já sabe porque é que a equipa entrou, porque foi ela que pediu ajuda, e o motivo entra num pedido de acesso aos dados (artigo 15.º).
- **A base legal é o consentimento** (artigo 6.º, n.º 1, alínea a)), revogável a qualquer momento ao remover a autorização. A execução do contrato não serve: ver a conta inteira não é necessário para responder a um pedido, e a equipa responde sem isso. A Política (ponto 5) diz o que a equipa já vê sem autorização (a ficha do back office: nome, email, termos, como entra, pedidos, ligações, contagens, última atividade, versão, serviços, limites) e que o conteúdo da app só com ela.
- **Os dados que outra pessoa partilhou com quem autoriza** (um imóvel em compropriedade, por exemplo) veem-se pelo interesse legítimo de ajudar quem pediu (artigo 6.º, n.º 1, alínea f)), não pelo consentimento dela, que não é a titular: a equipa vê só o que a pessoa já vê na app, só para ler e só para responder ao pedido. Os dados de terceiros que a própria pessoa introduziu seguem o ponto 9 (subcontratação): a autorização é a instrução dela. As fontes estão em `.unlazy/working-12-16/folha-1.3/legal-fontes.md`.
- **Um ano depois de a autorização acabar** (por fim do prazo ou por a remover) saem ela e as vistas: chega para a pessoa ver quem viu e para se demonstrar que só se entrou com autorização. A base desta conservação não é o consentimento (que já acabou): é o interesse legítimo, da pessoa e nosso (artigo 6.º, n.º 1, alínea f)), e o dever de demonstrar o consentimento (artigo 7.º, n.º 1). Saem logo com a conta; nas cópias de segurança, a regra geral do ponto 7.
- **A Política foi revista por um verificador independente** (`.unlazy/working-12-16/folha-1.3/verificacao-legal.md`), com os achados 1–4, 6, 8 e 9 aplicados; o 5 (o que a vista só de leitura tem de cumprir) é condição do KAN-527.
- **A `TERMS_VERSION` não mudou**, como no ponto 13 do KAN-214 e na ligação do calendário do KAN-227: a Política descreve uma coisa que a própria pessoa liga, e não muda o que se faz com os dados de quem não a liga.
- **Remover não pergunta.** Não se perde nada, e autorizar de novo é um toque.
- **A cópia em Definições › Importar e cópias não leva a autorização nem as vistas**, como não leva o rasto: é uma cópia dos dados da app para repor, e estas linhas vivem só no servidor e veem-se inteiras na Ajuda.

## 2026-12-16 · A equipa entra com chave de acesso, por convite do master (KAN-514)

O back office deixa de depender do Discord para saber quem entra: cada pessoa
entra com uma chave de acesso (passkey) do aparelho, criada pela ligação de um
convite do master, e os cargos vivem na base (equipa_membros), mudados só pelo
master na secção Equipa. Sem página de criar conta: ninguém se convida a si
próprio. A chave é descobrível e pede a verificação da pessoa (residentKey e
userVerification required), sem atestação (a confiança vem do convite, não do
fabricante), com o RP ID do host da equipa. A verificação é da
@simplewebauthn/server (fixada à versão e ao byte, carregada com import() só nas
rotas das chaves); o cliente do browser é escrito à mão, duas chamadas e quatro
conversões, sem o pacote do browser. O Discord continua a entrar até ao KAN-516,
e o que é novo não lhe pergunta nada.

## 2026-12-16 · Os desafios das chaves de acesso vivem na D1, não no KV (KAN-514)

O prompt dizia KV. Os desafios vão para a D1 (equipa_desafios) pela mesma razão
que levou o bilhete do /entrar para lá (equipa.js:criarBilhete): o KV demora a
concordar entre regiões, e o pedido das opções e o da resposta podem cair em
sítios diferentes; e só a D1 gasta um desafio de forma atómica (UPDATE … WHERE
usado_at IS NULL), o que torna o uso único verdadeiro. Poupa ainda o teto de mil
escritas por dia do KV. Cada desafio tem 32 bytes, 5 minutos e um fim (entrada,
registo, recuperação, chave), e o de registo vai preso ao membro e ao convite.

## 2026-12-16 · A recuperação do master vai para um endereço fixo e não remove as chaves (KAN-514)

Quem perde todas as chaves de acesso e é master recupera por email: um endereço
fixo, guardado no segredo EQUIPA_RECUPERACAO_EMAIL(_DEV) e nunca no repositório,
que é público. O pedido não leva nome nem endereço, para ninguém escolher para
onde vai, e a resposta é sempre a mesma frase, para não dizer se há segredo ou
master. A ligação vale 30 minutos, serve uma vez e cria uma chave nova para o
master mais antigo (o dono que fez o arranque). As chaves antigas ficam: remover
sozinho dava a quem lesse o email o poder de tirar as chaves ao dono. Os outros
recuperam com um convite novo do master. Enquanto a ligação está viva, um novo
pedido não manda outra nem a apaga (senão quem carregasse em «Perdi» estragava
a que o master tem aberta), e a resposta sai antes do trabalho, para o tempo
também não dizer nada. Um pedido por hora por IP e seis por dia protegem a
caixa do master e a conta do Resend que a app usa.

## 2026-12-16 · A sessão de chave é revista na base em cada pedido (KAN-514)

As sessões do Discord reveem os cargos de 15 em 15 minutos, porque perguntar ao
Discord custa. A sessão de chave relê o membro e a chave na base em cada pedido
(uma leitura por chave primária, sem escrita): remover um membro ou uma chave
fecha as sessões dele no pedido seguinte, e mudar os cargos muda-os já
(equipa.papeis no rasto). O último master conta-se na mesma instrução SQL que
muda os cargos ou remove, para dois pedidos ao mesmo tempo não deixarem a equipa
sem master. Com a base em baixo, a sessão não vale nesse pedido (e fica, para
voltar quando a base responder): não se sabe se o membro ainda existe. A
sessão do Discord de quem tem membro segue a base da mesma forma, para a
remoção e os cargos mudados no back office valerem nas duas entradas.

## 2026-12-16 · Os limites da entrada com chave não trancam a equipa (KAN-514)

Um teto global às entradas deixava qualquer um, de vários IPs, pôr a equipa
inteira fora numa hora. Os limites da entrada são por IP (eqip:); de todos fica
só um alarme às recusas (eqg:, 300 numa hora abrem o ticket de segurança sem
trancar) e um teto largo à tabela dos desafios (eqdes:, 5000 numa hora), que a
trabalhar não se atinge.

## 2026-12-16 · A vista só de leitura da equipa (KAN-527)

- **Recarregar acaba a vista.** Decisão do condutor: é o mais estrito, e o
  registo fica certo. Fechada a janela, a vista não fica a contar até aos 30
  minutos.
- **A sessão de leitura vive na D1 (migração 0042), não no KV.**
  - O «Sair» e o remover cortam no mesmo instante.
  - O bilhete gasta-se num UPDATE atómico.
  - Uma consulta por pedido dá a sessão e o estado da autorização.
- **O cookie de leitura só vale com o cabeçalho do id da vista.** Com Path=/,
  sem esta regra, sequestrava a app normal de quem é da equipa no mesmo
  browser. Com ela:
  - um formulário, um sendBeacon ou um `<img>` nunca agem como a conta vista;
  - os anexos vão por `fetch`, que leva o cabeçalho.
- **A janela da vista vive só em memória.** É o caminho mais curto para as
  duas regras dos dados locais: nada da pessoa da equipa se lê nem se escreve,
  e ao sair não fica nada da conta vista.
- **O save desfaz-se só logo a seguir a um toque.** Desfazer cada save fazia a
  app gravar outra vez ao pintar (a marca do sino), sem fim, e a página
  rebentava.
- **A linha `conta.ver` leva os ids e o motivo; a `conta.pedir` leva o id do
  pedido e o motivo** (KAN-527-7, 2026-12-17). Substitui a decisão de
  2026-12-16, «só os ids», que deixou de ter razão: desde a re-verificação
  de 2026-12-17, estas linhas saem da `audit_log` com a conta e com a poda
  do ano.
  - O motivo é texto da equipa, escrito ao pedir para ver a conta.
  - A pessoa lê-o no pedido e no email antes de autorizar, e o «Ver a
    conta» usa-o sem o pedir de novo.
  - A poda (lib/autorizacao-equipa.js:podarAutorizacoes) aceita o
    `'pedido <id>'` antigo e o `'pedido <id> · <motivo>'` novo.
  - O assunto do pedido é texto da pessoa e continua fora do rasto.
  - Uma autorização de antes da 0044, sem motivo, ainda o pede no «Ver a
    conta».
- **As linhas `conta.ver` e `conta.ver.sair` saem da `audit_log` com a conta
  e com a poda do ano** (2026-12-17, a re-verificação de segurança). A
  Política (ponto 7) promete que a lista de quem viu sai logo com a conta e
  se apaga um ano depois de a autorização acabar; só ids também é a lista.
  Cumpre-se a promessa publicada, sem mudar o texto. As outras ações da
  `audit_log` seguem como estavam.
- **A vista não leva nada para o aparelho**: nem descargas, nem partilha, nem
  a ponte da APK. Uma exportação inteira num toque, ou os lembretes da conta
  vista no telemóvel de quem vê, não são «só ler». Os botões ficam à vista,
  para a vista ser a da pessoa.
- **O rasto, o consentimento e o Lab ficam fora da vista** na guarda central,
  com qualquer método: são da pessoa ou escrevem. Não se confia no cliente
  para não os chamar.

## 2026-12-16 · O «Email por confirmar» é um modelo de dados, não um botão da pílula (KAN-537)

Decisão do Martinho: «O botão email por confirmar não deve
estar no pill. Deve ser um modelo de dados». O efeito é o mesmo (o ecrã
«Confirma o teu email», com ou sem «Mudar a palavra-passe»); o caminho é Lab ›
Modelos de dados › «Email por confirmar». Porque o modelo troca os dados como
todos os outros, leva os do «Vazio». A palavra-passe pede-se na hora, no «Usar»,
e nunca se guarda no modelo. É de base (nasce a toda a gente), porque substitui
um botão que toda a equipa tinha e serve qualquer ticket do ecrã do email. A rota
POST /api/teste/email-por-confirmar saiu.

## 2026-12-17 · As pesquisas não guardam histórico no browser (KAN-543)

Pedido do Martinho, no back office › Pessoas: as barras de pesquisa
sugeriam o que já se tinha escrito. É o preenchimento automático do
browser, e mostrava os emails das pessoas procuradas antes. Não há um
autocompletar nosso que se perca, por isso todos os campos de pesquisa e de
filtro levam `autocomplete="off"`.

## 2026-12-17 · A vista da equipa é um ensaio (KAN-527)

O Martinho, no KAN-527-1 e no KAN-527-2: quem vê a conta deve poder
«adicionar de forma não persistente» imóveis, movimentos e o resto, para
testar de ponta a ponta; a pessoa não vê essas alterações. Antes, o save
da vista desfazia-se logo a seguir a um toque e dizia «Só leitura», mas o
aviso de sucesso da app já tinha saído: «Imóvel adicionado.» e o imóvel
não aparecia.
- «Não persistente» quer dizer: nem no servidor, nem no aparelho, nem
  depois de sair. Fica na janela, o tempo da vista.
- O que só o servidor faz (convidar, partilhar, mudar o email…) continua
  recusado e diz porquê: fingi-lo dava a ideia de que funcionou.
- A guarda do servidor não muda: recusa todas as escritas da sessão de
  leitura. O ensaio é só do cliente.
- Os anexos do ensaio ficam em memória, à vista na janela: recusá-los
  partia o teste precisamente nos formulários que mais pedidos dão.
- Sem «Repor» nesta ronda: não cabe a 384px sem cortar a hora.

## 2026-12-17 · A autorização da equipa passa a ser por pedido (KAN-528, KAN-527)

Decisão do Martinho: «Por pedido, até 7 dias (Recomendado)». A equipa pede
num pedido de ajuda, só o suporte e o master (no dev, só o master); a pessoa
recebe na app e por email e autoriza ou recusa no pedido; vale enquanto o
pedido estiver aberto, até 7 dias a contar de autorizar; concluir o pedido
acaba com ela e fecha as vistas; reabrir não a traz; pede-se de novo depois
de acabar ou ser recusada. A autorização geral da Ajuda (24 horas ou 7 dias)
saiu, e a 0043 acabou as que ainda valiam. Porque por pedido: a finalidade do
consentimento fica presa ao que a pessoa pediu (artigo 6.º, n.º 1, alínea a),
e artigo 7.º do RGPD) e a autorização não sobrevive ao pedido. TERMS_VERSION
não sobe: a finalidade, o fundamento e a conservação são os mesmos, mudou
como se dá e quando acaba, e a pessoa vê o texto inteiro no próprio pedido
antes de autorizar (a mesma razão da decisão do KAN-528 de 2026-12-16).

## 2026-12-17 · A Política diz quando mudou, sem pedir nova aceitação (KAN-528)

O verificador legal independente da autorização por pedido: a TERMS_VERSION
não sobe (a finalidade, o fundamento, quem vê e a conservação são os mesmos,
e o tratamento ficou mais estreito), mas quem relê a Política tem de ver que
mudou (WP260 rev.01, pontos 29 a 31). Por isso a data de cima deixa de ser só a
da chave: «Em vigor desde 28/11/2026. Última alteração: 17/12/2026.», com o
que mudou numa frase (web/legal.js, ALTERADA e O_QUE_MUDOU).
- A VERSION continua a ser a chave da aceitação; a ALTERADA é só o que se lê,
  e aparece quando é depois da VERSION.
- Uma mudança do texto que não pede nova aceitação sobe a ALTERADA e troca o
  O_QUE_MUDOU. Uma que pede sobe a VERSION, e a linha da alteração desaparece.
- A ALTERADA diz o dia da mudança no dev. Se o promove for noutro dia, passa a
  ser o dia do promove, que é quando o texto chega a quem o lê.

## 2026-12-17 · Os detalhes do cartão têm a moldura das janelas (KAN-541)

O Martinho, no KAN-541: os detalhes de um cartão no kanban deviam ter o
aspeto das janelas da app, como o ⋯ das opções. Antes, eram um painel ao
lado no computador e o ecrã inteiro no telemóvel, sem véu, sem barra, sem
pé, com o X no cimo e o raio do .card.
- Agora são a mesma moldura do kbJanela: a folha de baixo abaixo dos 520px,
  com a barra, o arrastar e os dois tamanhos, e a janela centrada acima.
- Não são um modal. Um modal tapava o aviso, e o Anular com ele, debaixo do
  ::backdrop, e o ⋯ e o Editar não podiam abrir por cima no mesmo
  dialog#dialogo. O cartão é o dialog#kbCartao, aberto com o show(), com o
  véu no ::before do #kbPainel.
- A barra de decidir passou para o pé, por cima do «Fechar».
- No computador, a janela tem 600px de largura, contra os 480 das outras:
  a tabela dos campos, as subtarefas e os anexos apertavam-se a 480.

## 2026-12-17 · Um pedido toma-se, decide-se e só depois se conclui (KAN-545, KAN-527)

Decisão do Martinho: «O primeiro passo de um pedido deve ser tomá-lo. Depois
aceito ou recuso. Depois posso, ou não, pedir para ver a app e só no final
concluo o pedido». No KAN-545, ele concluiu um pedido sem o aceitar, e a app
continuou a dizer «Recebido».
- **O caminho de um pedido de uma pessoa:** Tomar → Aceitar ou Recusar →
  (Pedir para ver a conta) → Concluir.
- **Quem garante a ordem é o servidor** (equipa-api.js:foraDeOrdem). O
  guião só a mostra.
- **Por tomar:** aceitar, recusar, responder, pedir para ver a conta e
  concluir dão 409 «Toma o pedido primeiro».
- **Só quem tomou o pedido aceita ou recusa.**
- **Tomado e por decidir:** responder passa, para perguntar o que falta para
  decidir. O estado não muda e o pedido continua «Recebido». Concluir e
  pedir para ver a conta não passam.
- **Concluir só um pedido aceite.** Recusar conclui, com a justificação.
- **As corridas:** cada UPDATE repete a condição que se leu, como o
  atribuir, e a mensagem do fio também a repete. Uma recusa não deixa uma
  resposta solta.
- **Fora da regra:** as notas, o tomar e o largar, o reabrir e a categoria
  não contam. Os erros e os tickets de segurança seguem as regras deles, e
  os pedidos antigos não se migram.
- **Aceite, a pessoa vê «Em resolução», mas o estado da base não muda ao
  aceitar.** O lib/caixa-pedidos.js:estadoParaAPessoa dá `resolucao` a um
  pedido aceite que na base está `criado`, e o selo do back office
  (equipa-guiao.js:estadoVisto) diz o mesmo. Escrever `resolucao` ao aceitar
  movia o cartão do kanban para Auto Tests (lib/kanban.js:estadoDoPedido) e
  mudava o que o `scripts/ticket.mjs comecar` quer dizer.
- **O motivo de ver a conta escreve-se ao pedir** (KAN-527-7), e a pessoa
  lê-o no pedido, no sino e no email antes de autorizar.
- **A guarda de concluir conta as linhas mudadas com `>= 1`.** Na D1, o
  `changes` conta também a linha que o gatilho da 0043 muda. Com `=== 1`,
  concluir ou recusar com uma autorização aberta dava 409, mas concluía.

## 2026-12-17 · Os avisos no telemóvel vão pelo Firebase, só com o sim (KAN-527)

Decisão do Martinho: «Push pelo firebase. No futuro, quero mais notificações
por aí» (KAN-527-6).
- **Um canal geral no servidor** (lib/push.js:notificar), com textos fixos por
  tipo. O primeiro é o pedido da equipa para ver a conta.
- **O telemóvel regista-se só depois do «Ativar»** e com as notificações
  ligadas. A revisão legal mostrou que registar na Google sem o pedido é
  aceder ao aparelho sem consentimento (ePrivacy, art. 5.º da Lei 41/2004).
- **Desligar e sair largam o registo no Rendorium e na Google.** Desligar as
  notificações no Android só as escondia, e a Google guardava o identificador.
- **Mensagens só de dados, presas à sessão que registou o aparelho.** No ecrã
  bloqueado, só «Tens um aviso novo». Tocar abre só com o bilhete de uso
  único.
- **Um projeto Firebase com as duas apps Android** (produção e dev), sem
  Google Analytics.
- **A Política mudou sem pedir nova aceitação.** Nos pontos 3 a 7 e 11 entram:
  - a Google LLC nos Estados Unidos, com o Data Privacy Framework;
  - quanto tempo a Google guarda o identificador;
  - um dia por aviso;
  - o motivo dos pedidos da equipa.
  Só quem diz que sim é afetado, e a janela diz-lho antes. O fundamento é a
  execução do contrato, a pedido da pessoa, e o aviso não leva dados de
  terceiros.
- **As revisões de segurança e legal estão aplicadas.** A da segurança fez
  prender o aviso à sessão, o bilhete, o ecrã bloqueado, os textos fixos e o
  404 só com o `UNREGISTERED`.
- **O dev tem o seu segredo.** Pode ter o `FCM_CONTA_DE_SERVICO_DEV`, para não
  usar a chave da produção em código não promovido.

## 2026-12-17 · As notificações dizem o estado verdadeiro e o porquê de uma falha (KAN-527-13)
O KAN-527-13 voltou dos Human Tests: o cartão dizia «Ligados», mas a tabela
`push_aparelhos` do dev estava vazia, e o `wrangler tail` não viu nenhum
`POST /api/push/aparelho`. O «Ligados» só queria dizer «disse sim e o Android
deixa»; o `register()` da Google falhava calado (o Task deitado fora), e uma
falha prendia o registo até o processo morrer.
- **«Ligadas» só com o registo feito no servidor.** Antes, «A ligar…»; numa
  falha, «Não deu para ligar», com «Tentar outra vez».
- **A APK diz porquê.** Não há telemóvel do lado de cá: cada passo do registo
  fica num código fixo, e a página relata cada falha nova ao `/api/reports`,
  com a mensagem da Google limpa (sem o FID, os cookies, a chave nem o token).
- **O nome é «Notificações»**, a pedido do Martinho («Em vez de "avisos no
  telemóvel", diz notificações»).
- **A janela já não fala do Firebase nem da Google** («O user não precisa de
  saber disso. Vai na privacidade e está bom»). Liga à Política de
  Privacidade, onde estão a Google LLC, os Estados Unidos e os prazos, para o
  sim continuar informado. A Política só mudou o nome e o caminho
  «Definições › Notificações»: o TERMS_VERSION e o ALTERADA ficam.

## 2026-12-17 · O cartão do kanban abre na janela de um ticket da pílula (KAN-541)
Na primeira volta do KAN-541 o cartão aberto ganhou a moldura das janelas do
kanban. O Martinho comentou: «Não tem o mesmo aspeto. É mais parecido, mas
deve ser igual aos tickets do pill». Medido lado a lado, a moldura parecida
tinha outro cabeçalho (uma linha pequena com o tipo e a chave, o título grande
em duas linhas, só o ⋯), outro corpo (campos numa lista, títulos dos blocos em
maiúsculas), outro pé (Comentar, Adiar, Enviar e Fechar) e contorno e véu
diferentes.

Ficou assim: tocar num cartão abre a própria janela de um ticket da pílula,
pela ponte `window.QA_JANELA` da camada do back office
(equipa-qa.js:qaAbrirCartao). Não há uma segunda cópia do HTML nem do CSS: o
que a pílula mudar, o cartão muda.
- O que só o kanban faz entra na janela no sítio da pílula: um ⋯ no
  cabeçalho, ao lado das setas (Editar, Mover para…, Adicionar subtarefa,
  Detalhes do cartão, Ligações, Anexos, Histórico, Copiar a ligação,
  Remover), e «Editar» ao lado do «Remover» dos meus comentários.
- Os cartões que a lista da pílula não traz (Produção) abrem com o item feito
  do detalhe do kanban.
- Os de pedidos, que a pílula só mostra para ler, levam no back office os
  comentários, a origem e, no pé, o Comentar e as decisões (KAN-138).

Porque não a outra via (o mesmo HTML e as mesmas classes no kanban): é a que a
primeira volta tentou, e ficou «parecida». Duas cópias desencontram-se na
primeira mudança de uma delas.

## 2026-12-18 · O pedido concluído leva o cartão a Staging (KAN-548, KAN-549)
O Martinho criou e concluiu dois pedidos de teste no dev («Teste 4» e
«Vsjsbd»). Os cartões foram para Human Tests, como a regra mandava desde o
KAN-137/138 (2026-11-16: «concluído, Human Tests»). Ele comentou nos dois:
«Este pedido já foi fechado pelo dev. Devia ter passado para staging». O
comentário, num cartão em Human Tests, devolveu-os a A fazer, e ficaram na
fila com o pedido fechado.

Concluir um pedido é enviar a resposta à pessoa, e quem a envia já viu o que
se fez. Por isso, fechar é a aceitação, e o cartão vai no próximo promove.
A resposta proposta continua a levar o cartão a Human Tests, para se testar
antes de a enviar (worker/src/lib/kanban.js:colunaDaOrigem). O resto fica
como estava:
- a sincronização só move quando o estado muda;
- um cartão em Adiado ou em Produção não sai de lá (um pedido da produção
  fecha depois do promove, com o cartão já em Produção);
- um pedido que chega já concluído nasce em Produção;
- reabrir o pedido leva o cartão de Staging a A fazer.

Os tickets de segurança da produção (KAN-506) continuam a ir para Human
Tests quando se concluem: o Martinho falou só dos pedidos.

## 2026-12-18 · Os Objetivos mandam o cabeçalho do back office (KAN-552, KAN-554)
Adicionar um objetivo ou marcar um passo dava 403 «Este pedido não veio do
back office.», no dev e na produção. O `objApi` dos objetivos
(worker/src/equipa-objetivos.js:GUIAO_OBJETIVOS) nasceu a 2026-12-11
(KAN-498). A guarda do cabeçalho (worker/src/equipa.js:escritaSemCliente,
KAN-447) chegou três dias depois e pôs o cabeçalho no `pedir` e na pílula,
mas o objApi não tinha como o usar: a recusa dos objetivos traz o campo. O
teste que procurava fetch soltos tinha uma lista fixa de ficheiros, e o fetch
de exemplo do teste dos objetivos ignorava os cabeçalhos. Assim, nada ficou
vermelho, e o promove de 2026-12-17 levou o defeito para produção.

O objApi passa a levar o cabeçalho em todos os pedidos. O
testes/equipa-origem.test.js lê agora todos os guiões `/equipa/*.js` que o
worker/src/paginas-recursos.js:recursoDePagina serve, e cada fetch tem de
estar num cliente que leva o cabeçalho. O fetch de exemplo do
testes/objetivos-cliente.test.js recusa, como o servidor, uma escrita sem ele.

## 2026-12-18 · Os dois back offices dizem onde se está (KAN-553)
O Martinho perguntou se fazia sentido ter duas aplicações de back office:
«só 1 backoffice com as permissões devidas. Ter tags de dev e de prod». Juntar
os dois desfazia o que o KAN-509/511/512 decidiu: uma base por ambiente, as
sessões e as chaves de acesso presas ao host, e os cargos de cada ambiente.
Ele escolheu ficar com os dois e juntar só a experiência: o selo do ambiente
bem visível na marca, em todos os ecrãs, e uma ligação para o outro back
office para quem tem cargos nos dois (lib/papeis.js:outroBackOffice). Juntar
as bases, as sessões ou as chaves fica de fora. Os objetivos, que ele quer
iguais nos dois, passam a viver numa base só deles (KAN-555).

## 2026-12-18 · Os objetivos são de cada pessoa, numa base da equipa (KAN-555)
O Martinho: «Os objetivos no backoffice devem ser por membro, e não por
ambiente. Os meus objetivos devem aparecer no dev e em prod.» Até aqui cada
objetivo vivia na base do ambiente onde nasceu (KAN-498). Ele escolheu uma
base D1 nova, só da equipa (gestor-imobiliario-equipa), ligada aos dois
workers como EQUIPA_DB, em vez de os guardar na base de produção e de o dev
lhes chegar por uma ponte: o dev não ganha acesso aos dados das pessoas, e
funciona já, sem esperar por um promove. Escolheu também copiar os
objetivos que já existiam (scripts/objetivos.mjs juntar); as tabelas
antigas ficam nas bases dos ambientes, sem uso, como cópia.

A base nasceu à mão (wrangler d1 create, a 2026-12-18) e o terraform
adota-a por um bloco import, com prevent_destroy e o ignore_changes nos
atributos que só valem ao criar (primary_location_hint, jurisdiction), para
o import nunca virar uma substituição. O julgamento do plano
(scripts/entrega.js:analisarPlano) aceita um import e continua a recusar um
destroy ou um replace, com ou sem import. O id não vem do terraform: o
deploy acha a base pelo nome (scripts/entrega.js:idDaBase), porque o dev
precisa dela antes de o terraform da produção a adotar; na produção, se o
output do terraform já existir e disser outro id, o deploy pára.

As migrações dela vivem em migrations-equipa/ e só acrescentam: o deploy do
dev aplica-as à base que a produção usa, antes de o código chegar à
produção. O testes/objetivos-partilhados.test.js falha com um DROP, um
RENAME, um ALTER que não seja ADD COLUMN ou uma coluna NOT NULL sem valor
de omissão. O nome do autor de cada passo passou a uma coluna (autor_nome),
porque a base da equipa não tem audit_log; o rasto das escritas continua no
audit_log do ambiente onde se fizeram.

## 2026-12-18 · As etiquetas dos objetivos filtram a lista (KAN-556)
O Martinho: «Devo poder adicionar etiquetas aos objetivos». Escolheu que
apareçam na lista e no objetivo aberto, que tocar numa filtre a lista e
que, ao escrever, se sugiram as que já se usaram.

As etiquetas de um objetivo são uma lista JSON numa coluna do próprio
objetivo (migrations-equipa/0002), e não uma tabela à parte como as do
kanban: lê-se com o objetivo, na mesma consulta, e escreve-se num só
UPDATE. As regras são as do kanban, mas o campo é dos objetivos: o guião do
kanban não é servido em produção. As sugestões são as etiquetas dos
objetivos que a pessoa vê, pela regra «cada um vê os seus»: um dev não vê
as etiquetas dos objetivos dos outros, o master vê as de todos. O rasto diz
campos=etiquetas, nunca quais.

## 2026-12-19 · As etiquetas dos objetivos vivem no objetivo aberto, e a lista tem o funil da app (KAN-556)
O Martinho, a testar a primeira volta: «deveria poder adicionar etiquetas (e
listar já criadas) na vista do objetivo e não na edição», e «deve haver o
símbolo de filtro que permite filtrar por etiquetas e procurar por nome, nomes
do subobjetivos, texto», com ordenar «por nome, data de criação, percentagem
completo e outro que achares que faz sentido», o funil «como na app».

As etiquetas saíram dos dois formulários, o de criar e o de editar: um sítio
só, e o objetivo novo abre logo onde se adicionam. Cada uma grava sem Guardar.
O selo do objetivo aberto filtra e o × ao lado remove: dois botões, para um
toque no nome não apagar nada.

Várias etiquetas no filtro somam (qualquer uma), como os filtros de lista da
app; «todas» deixava quase sempre a lista vazia com poucos objetivos. A
quarta ordem é a Data-alvo, que era a ordem da lista e continua a primeira: a
«última mudança» ficou de fora porque um passo marcado como feito mudava a
ordem sem a pessoa perceber porquê. A barra «Só os objetivos com a etiqueta…»
deu lugar à fila da app (as escolhidas com o ×, o Limpar e o «N de M»).

A pesquisa corre no servidor, na leitura da lista (?q=), e não no browser: as
notas dos passos chegam a 8000 caracteres e um objetivo a 300 passos, e a
lista relê-se a cada volta. A lista continua em duas consultas, e a pesquisa
só procura no que a lista mostra.

## 2026-12-19 · O aviso do ResizeObserver não é um erro (KAN-558)
O dev tinha um ticket «ResizeObserver loop completed with undelivered
notifications.», de um Chrome a sério. É o aviso que o Chrome lança ao
window.onerror quando o callback de um ResizeObserver muda o tamanho de outro
observado no mesmo fotograma (os nossos: componentes.js:janelasTapadas e as
abas da navegação): a entrega passa para o fotograma seguinte e nada se perde,
e ninguém o vê. Fecha-se no servidor, ao lado dos robôs
(rotas/relatos.js:ruidoDoBrowser): a mensagem inteira, do princípio, e só os
dois textos do Chrome («… completed with undelivered notifications» e o antigo
«… limit exceeded»), para um erro nosso que fale de um ResizeObserver
continuar a chegar. No servidor pela mesma razão dos robôs: apanha as cópias
antigas da app que ainda estejam abertas.

## 2026-12-19 · Um planeado confirma-se antes do dia previsto (KAN-557)
O Martinho, num ticket de QA: «Deveria poder confirmar um planeado antes do
dia suposto». Das três opções (o rodapé da ficha, o menu ⋯, o rodapé e a
lista) escolheu o rodapé: na ficha de um planeado, o rodapé diz «Confirmar»
sempre que posso confirmar (planeados.js:recConfirmavel), também antes do
dia, e o «Editar» vai para o menu ⋯. O movimento fica com a data de hoje,
que se edita no «Rever» e nunca passa de hoje (movimento.js:txDataDepoisDeHoje,
que vale para todo o modo confirmar); o mês a que respeita é o previsto; e o
planeado passa à ocorrência a seguir ao dia previsto, e não a seguir a hoje:
a renda de fevereiro confirmada a 20 de janeiro deixa a de março agendada
(planeados.js:recPassarUma já contava a partir do next).

O «devido» não muda: a Agenda, o número da barra, o «Pede atenção», a ficha
do imóvel e os atrasos continuam a contar só os de hoje ou antes
(planeados.js:recPorConfirmar), e «posso confirmar já» é outra pergunta
(planeados.js:recPodeConfirmarJa). A ficha ganha uma linha antes do dia,
porque o Estado diz «Em dia» e o rodapé diz «Confirmar»: sem ela não se sabia
que data o movimento leva nem para onde o planeado passa.

A renda de janeiro do ano seguinte confirmada em dezembro entrou até hoje,
no ano de hoje: fica com a data de dezembro e conta no IRS desse ano, com o
mês de janeiro no periodo (D22), e já não pergunta o dia em que entrou
(planeados.js:recPedeODia). A de janeiro confirmada em janeiro antes do dia
continua a perguntar, porque pode ter entrado em dezembro (N146).

## 2026-12-19 · Os guias do IRS das rendas e a lei de hoje (KAN-354, 360, 428, 421, 433, 430, 353, 352, 351, 350, 361)
- **O fim dos 10 % diz-se aprovado e por publicar, com a data em que se viu o DR** (KAN-354, KAN-360, 2026-12-19): o
  Parlamento aprovou-o a 20 de novembro de 2026 no Orçamento do Estado para 2027; a 19 de dezembro de 2026 o Diário da
  República ainda não o tinha. Os guias dizem «aprovou», com a fonte das votações (`vot20`), e «a 19 de dezembro de 2026,
  a lei ainda não estava publicada», e não «proposta». Cada frase leva a sua data; o `revisto` dos guias não muda. O
  texto aprovado não diz que a mudança conta para as rendas de 2026, e os guias dizem-no assim, sem prever. O teste do
  S-2 que proibia «aprovou» passou a proibir «proposta do Orçamento» (a proposta do verificador S-2 do KAN-197).
- **O RSAA de um contrato de antes de 1 de setembro de 2026 fica por confirmar** (KAN-428): o simulador dizia «Não se
  aplica»; a lei põe o RSAA a produzir efeitos nesse dia (DL 97/2026, art. 18.º n.º 1 c)) e conta a isenção desde a
  celebração (anexo III, art. 6.º n.os 3 e 4), sem dizer se um contrato anterior pode entrar. Fica «Por confirmar», com o
  IHRU ou a AT, como na pergunta do guia da renda moderada; a conta não dá a isenção.
- **O simulador conta as rendas recebidas no ano, e não os meses do contrato** (KAN-421, a D22): o campo é «Rendas
  recebidas em 2026, em meses», até 24. Um contrato que começa em 2027 aceita as rendas adiantadas recebidas em 2026
  (Código Civil, arts. 1075.º n.º 2 e 1076.º n.º 1), com a taxa do período inicial; sem elas, pede-as no campo dos meses.
  A caução fica de fora da conta, e o guia diz que, para a AT, é renda do ano em que se recebe (OC 20256, ponto 4).
- **As dívidas que fazem perder um benefício contam no momento do EBF, art. 14.º, n.º 7** (KAN-433): os impostos do fim
  do ano que continuam por pagar no fim do prazo da audição da liquidação do IRS; a Segurança Social, na consulta. Pagar
  a tempo guarda o benefício.
- **O guia dos quartos tem o RSAA do quarto, as taxas dos contratos longos, o limite dos 10 % de 2026 e a hospedagem**
  (KAN-430, 353, 352, 351): um quarto de residência temporária que cumpra o RSAA não paga IRS nem selo (o selo pelo CIS
  art. 7.º n.º 1 y), lido como RSAA pelo DL 97/2026 art. 14.º a)), dito «se cumprir», porque o envio ao IHRU pode vir
  depois do selo; o alojamento local em quartos também é a hospedagem (DL 128/2014, art. 3.º n.º 4).
- **As deduções à coleta que passam o imposto podem mudar a diferença entre englobar e não englobar** (KAN-350): só as
  retenções e os pagamentos por conta se devolvem (CIRS art. 78.º n.º 3). O simulador diz «pode mudar», sem o sentido:
  depende de as deduções abaterem ou não o imposto das taxas especiais, que a fonte não decide.
- **O código da freguesia pode ter letras, sem data** (KAN-361, D136): a união 0302FE já as tinha antes da reposição de
  2025.

## 2026-12-19 · O IMI das boas-vindas pela nota do dono (KAN-346)
O KAN-231 passou os Planeados e a apresentação do Dinheiro para a nota do dono,
e as boas-vindas ficaram com a regra por imóvel (maio e novembro, metade cada).
Agora as três imagens (o «Novo imóvel», os Planeados e os Parabéns) contam pelas
mesmas funções que a apresentação do Dinheiro.

## 2026-12-19 · Os prazos dos contratos e a lei (KAN-460, 443, 349, 418, 441, 442, 365)
- **2026-12-19 · Cinco anos do não habitacional (KAN-460).** A contagem é a do 1097.º n.º 3 (a renovação que
  começaria antes dos cinco anos). Os contratos de antes de 13/02/2019 seguem `CT_LEI_13_2019` (sem os cinco anos). Os
  de cinco anos exatos ficam com a oposição (INCERTO).
- **2026-12-19 · Renova-se? num sítio só (KAN-443, KAN-349, KAN-459).** Ficou em `prazos.js:pzRenovaSe` porque
  prazos.js é base e contrato.js é um serviço. A habitação não permanente celebrada antes de 13/02/2019 fica
  renovável, com a oposição: é um INCERTO, com as duas leituras no relatório da folha 2.1 (decidido pelo condutor). O
  DHD fica como estava (renovável).
- **2026-12-19 · Última atualização da renda (KAN-418).** É um campo opcional e a app não o atualiza sozinha. Em
  branco, conta do início, como antes.
- **2026-12-19 · Caução (KAN-442).** É um aviso e não bloqueia a gravação, porque a lei não diz o que a app faz a um
  contrato já assinado. Só vale desde 2023-01-01 (Lei n.º 24-D/2022).
- **2026-12-19 · Correções do verificador.** A hnp de 2006 a 2012 não se renova; as frases da hnp ficam condicionais
  ao motivo escrito; o 1056.º depois do termo; «salvo cláusula» nos cinco anos e na última atualização; as antecipadas
  sem o 1075.º. O nh de antes de 2019 (CT_LEI_13_2019) fica para o Martinho rever, com a jurisprudência no relatório
  da folha 2.1.

## 2026-12-19 · Privacidade, Termos e retenção: o servidor exige os Termos, e a versão sobe (KAN-458, 438, 439, 437, 434, 363, 364, 340, 435, 436, 338)
- O Discord recebe só o número do pedido ou do erro e a ligação ao back
  office: sem texto, nome, email, conta nem IP, nos avisos (notify.js) e nas
  respostas do bot (discord.js: /pedido, /pedidos, /erros e os botões). A
  Política não muda; a frase da Ajuda diz o que vai (decisão do Martinho,
  2026-12-19, KAN-458).
- Os tickets de segurança apagam-se 90 dias depois da última tentativa, com
  as mensagens e as contas ligadas, de hora a hora (limites.js:podarSeguranca,
  KAN-438), decididos ou não.
- Apagar a conta leva os pedidos de ajuda, as respostas e os tickets de
  segurança da conta; os erros ficam, passados para a conta SISTEMA, e a
  pessoa sai do ticket_users. As contas de teste do dev ficam com os pedidos;
  os qa_tickets e o audit_log não mudam (acesso.js:apagarPedidosDaConta,
  KAN-439).
- As cópias de segurança: a Política diz 14 dias e 12 meses, e a mensal
  passa a contar meses do calendário (salvaguarda.js:aPodar, KAN-437).
- O ecrã dos termos tem «Guardar uma cópia» e «O que muda»
  (ajuda.js:copiaNosTermos, legal.js:MUDA; KAN-434, KAN-338).
- A cópia não leva fotos nem documentos: descarregam-se um a um, e a
  Política di-lo (KAN-363). Um «Descarregar tudo» em zip fica por decidir.
  (Desde 2027-01-02, o KAN-603, a cópia pode levá-los.)
- Os Termos deixam de prometer um email das alterações (KAN-364) e de
  apontar para a plataforma europeia de litígios, revogada pelo
  Reg. (UE) 2024/3228 a 20/07/2025 (KAN-435).
- A data acompanha o texto: testes/legal-privacidade-datas.test.js guarda o
  resumo de cada versão dos dois documentos e falha se o texto mudar sem a
  data (KAN-340).
- No browser, o SDK da Google só se carrega ao tocar em «Continuar com o
  Google» (entrada.js:CW.entrarComGoogleNoBrowser, KAN-436).
- O servidor exige os Termos (api.js:portaoDosTermos, KAN-338): sem a versão
  em vigor aceite, qualquer escrita fora de PASSA_SEM_TERMOS dá 403
  { erro: 'termos_por_aceitar' }. Ler passa sempre (a cópia, os artigos 15.º
  e 20.º do RGPD). Passa também aceitar ou recusar, apagar a conta, pedir
  ajuda e responder à autorização, proteger a conta, reenviar a confirmação
  do email e retirar o rasto e as notificações (artigo 7.º, n.º 3).
- TERMS_VERSION = VERSION = 2026-12-19: pede nova aceitação, porque mudou a
  conservação. A data é a do dia da mudança no dev; se o promove for noutro
  dia, passa a ser o dia do promove (a regra da ALTERADA, aplicada à VERSION).
- Correções do verificador (2026-12-19): os registos de segurança contam também a última vez que a equipa os
  tratou (uma coluna própria para a última tentativa fica para o Martinho); a conta apagada fica pseudonimizada; a
  Google é responsável independente; as cópias servem só para repor a base, e uma reposição pode trazer de volta as
  contas apagadas; a recusa dos termos deixa descarregar as fotos e os documentos.

## 2026-12-19 · Os outros guias e a lei de hoje (KAN-444, 440, 427, 343, 429, 432, 358, 359, 446, 426, 419, 354)

- Guia «IMI e AIMI» (KAN-444): o Programa de Apoio ao Arrendamento acabou a 1/9/2026 (DL 97/2026, 17.º e
  18.º), e as isenções do IMI (EBF 45.º-A) e do AIMI (CIMI 135.º-B n.º 2) dizem-se do RSAA, pela remissão do
  14.º a). A isenção do IMI é só da casa comprada, reabilitada ou construída para o RSAA. Os contratos do
  programa mantêm a isenção de IRS e de IRC do DL 68/2019 (15.º n.º 2); a de IMI vem do 45.º-A, que continua em
  vigor, com um «confirma com a AT» sobre como a AT a aplica.
- Guia «Comunicar o contrato» (KAN-440): a isenção do selo é do RSAA, pelo mesmo 14.º a) sobre o CIS 7.º n.º 1
  y), a mesma frase do guia dos quartos (KAN-430).
- Quadro 9 (KAN-427, KAN-343): o AIMI declara-se no quadro 9 do Anexo F da declaração do ano em que foi
  liquidado, que na regra é o ano a que respeita (o modelo do Anexo F; CIMI 135.º-G n.os 4 e 5, para a
  liquidação tardia). O IMI vai com os outros gastos, e o AIMI abate ao imposto.
- Guias «Comunicar o contrato» e «Recibos de renda» (KAN-429): antes da coima reduzida diz-se a dispensa do
  RGIT 29.º n.º 1 (sem condenação nem dispensa ou redução nos cinco anos anteriores; desde 1/1/2022, Lei
  7/2021), que a dispensa conta para os cinco anos seguintes, e a notificação do 28.º-A.
- A fronteira dos contratos antigos (KAN-432): diz-se «antes do NRAU, que entrou em vigor no fim de junho de
  2006» (NRAU 65.º n.º 2), sem fixar o dia, porque o Diário da República dá 27 e 28. Vale nos guias de acabar o
  contrato, da renda em atraso e de atualizar a renda.
- A denúncia para habitação nos contratos antigos (KAN-358): a proteção dos 65 anos acaba com a transmissão
  por morte para um filho ou enteado feita depois do NRAU (26.º n.º 5; 28.º n.º 1 para os de antes do RAU). O
  aviso de cinco anos não ganha essa exceção.
- A comunicação da resolução com falhas (KAN-359): sem um senhorio ou sem um cônjuge, a comunicação «não
  produz efeitos» (11.º n.º 1; 12.º n.º 1); sem um dos inquilinos, a lei não diz o efeito, e o guia di-lo como
  dúvida. Repete-se dentro do prazo do CC 1085.º n.º 2.
- Projeções (KAN-446): a nota diz a regra do KAN-213: o coeficiente só vale sem cláusula, e a cláusula não tem
  máximo (CC 1077.º).
- Mais-valias (KAN-426): o reinvestimento indica-se na declaração do ano da venda e nas dos três anos
  seguintes (CIRS 57.º n.º 4 a), à letra).
- Simulador das mais-valias (KAN-419): em conjunto, pergunta de quem é a casa (campo `dono`: dois, tu,
  cônjuge; opcional, «dos dois» por omissão), e a ajuda diz que, na comunhão de bens, a casa comprada depois do
  casamento é na regra dos dois (CC 1724.º b)). Para o mínimo de existência, a mais-valia entra nos rendimentos
  brutos de quem é dono (CIRS 70.º n.os 2 e 5 a); Anexo G, quadro 4); numa casa dos dois, em metades. O empate
  dos 50 % na predominância fica por decidir (a lei não o diz; a app lê «mais de metade»), e o exemplo usa 12
  100 € para não cair nele.
- Recibos (KAN-354): os 10 % de retenção levam a frase do guia das rendas moderadas: o fim foi aprovado no
  Orçamento do Estado para 2027 e ainda não estava publicado a 19/12/2026 (a mesma fonte, vot20).

## 2026-12-19 · A Declaração do IRS e a lei de hoje (KAN-461, 445, 339, 342, 366, 423, 424, 425, 431, 356, 357)

- **KAN-461 · a isenção num imóvel subarrendado (decisão proposta).** Uma isenção só conta num imóvel que a
  pessoa arrenda e subarrenda (irsSubarrendamentoDe) quando a versão do ano lhe dá `subarrendamento:{quadro,
  codigo}`: os programas municipais (PMA 02, PMAE 03, EBF art. 71.º-A n.os 3 a 6) e o RSAA em 2026 (DL 97/2026,
  anexo III, art. 6.º n.º 1, com o código por conhecer). Aí a diferença do quadro 5 fica a 0 %, fora do imposto
  estimado, e o contrato vai ao quadro 6E com o campo do 5, a matriz, o n.º e o código. No quadro 10, o regime é
  o de `sub` (06/08/10). O PAA não conta, porque o subarrendamento do programa é só com o IHRU como senhorio (DL
  68/2019, art. 2.º n.º 1 c)). O prerau (EBF 46.º-A) e o ex-AL (6F/6H) também não contam: o Anexo F só os
  identifica nas linhas do 4.1 e não tem lugar para eles no quadro 5. Nos três casos, a ficha e a Declaração dão
  a taxa do quadro 5, e «A tratar» diz porquê (`subTexto`). Para o prerau e o AL, o texto diz «confirma com a AT
  antes de contar com ela». Aceite pelo condutor a 2026-12-19.
- **KAN-461 · o quadro 5 numera-se.** A versão do ano tem `quadros.campos['5']=5001` (o impresso numera o
  quadro 5 de 5001 a 5005). Cada entrada de r.quadro5 leva `campo`, pela ordem final, como as do 4.1
  (fiscoNumerarCampos).
- **KAN-339 · irs.js:irsRegularizacaoTaxas.** As duas taxas do n.º 20 (a do período no dia, como se não
  tivesse acabado, e a da duração decorrida) saem de uma função só. O cartão do quadro 10 e o PDF
  (fiscoExpQuadro10 → `semDiferenca`) dizem «não há diferença nem juros» quando são iguais, como a ficha.
  Proposta à folha 2.1: o contrato.js usar a mesma função.
- **KAN-342 · o PDF da versão provisória usa o `modelo.texto`.** O guião `scripts/nova-versao-irs.js` só
  aceita `modelo:{oficial, texto}`, por isso não há um campo à parte para o PDF.
- **KAN-366 · `taxas.rendaModerada.emprestada`.** É o aviso da Declaração num ano sem versão que empresta
  esta, e só aparece com rendas a 10 %. Quando o KAN-206 criar as regras de 2027, a versão desse ano é exata e o
  aviso cala-se sozinho.
- **KAN-431, KAN-356, KAN-357 · uma Novidade antiga errada leva uma nota, e não se reescreve.** A regra do
  topo do decisoes.md é «Uma entrada não se reescreve quando deixa de ser verdade: acrescenta-se uma nota com a
  data». Junta-se a «as Novidades antigas ficam como foram escritas» (KAN-153). Por isso a frase antiga fica, e
  no fim do mesmo item vai «(Nota de 2026-12-19: superada na versão N. …)», com a regra que vale. Quando nenhuma
  versão a corrigiu, vai só «(Nota de 2026-12-19: …)». Escolhi isto e não marcar «superada» no vNovidades, por
  três razões. Os itens são texto (web/cloud/novidades.js escapa cada um num `<li>`). O vNovidades não é do OWNS
  da folha. E uma nota dentro do item lê-se igual no ecrã, no service worker e em qualquer cópia, sem mecanismo
  novo. Se um dia se quiser o selo «superada» à parte, a nota já tem o formato para ser lida por um regex
  (`/\(Nota de \d{4}-\d{2}-\d{2}: superada na versão (\d+)/`).

## 2026-12-19 · A partilha não diz quem é dono (KAN-422)

A auditoria de Legalidade (LP-01) mostrou que a app afirmava, como efeito legal, que aceitar um convite dá a
compropriedade e que sair da app a tira; a compropriedade vem do título (CC arts. 1316.º, 875.º e 1403.º), e o
IRS segue as quotas do título (CIRS art. 19.º). O Martinho decidiu «Só as frases»: as frases passam a dizer o
que a app faz, e junto de cada convite há uma linha a dizer quem convidar. A partilha, as quotas, a D6 («quem
sai da app também sai da casa») e a Declaração não mudam: nada de «Continuas dono?» nem de mexer no
redistribuirQuotas. Revê a forma da decisão de 2026-10-28 («És comproprietário de…» → «Tens … em
compropriedade»): a forma sem género passa a ser «Vês e geres …», porque «em compropriedade» também afirma um
efeito que a app não dá. Ficam por fazer, de outros cartões, o «à espera que ele aceite» e o «pede que
partilhes imóveis com ele» da ligação de partilha, que presumem o género (KAN-393).

## 2026-12-19 · Os modelos do contrato em PDF (KAN-459, 347, 348, 345)

- **KAN-459 · três modelos de contrato num XML só (decisão do Martinho, 2026-12-19: «Modelos novos»).** Os
  elementos levam atributos `modelo` e `renova`, e não há três constantes: o texto comum (caução, obras,
  entrega…) fica escrito uma vez, e o teste «o texto legal é o do modelo» lê os mesmos filtros
  (contrato-pdf.js:ctPdfDoModelo). O texto da habitação permanente que se renova não mudou: o PDF saiu igual
  byte a byte.
- **KAN-459 · a finalidade num contrato «Ainda não».** O motivo grava-se em fisco.motivoTransitoriedade. O IRS
  já lia a finalidade em qualquer estado (irs.js:irsFinalidade, a redução pela duração, a natureza 07 assumida)
  e fica como estava: escolher a finalidade num contrato por declarar muda a estimativa como num declarado. Um
  teste prova que um «Ainda não» com a finalidade X dá o mesmo que um declarado com X, e que um sem finalidade
  dá o de habitação permanente, como antes.
- **KAN-459 · o «No fim do prazo» volta ao formulário.** O «Renovável» do bloco fiscal saiu na v82 (N060). O
  controlo novo vive no grupo do Prazo, porque decide a cláusula do PDF e os prazos, e não o IRS. Na hnp grava
  null, e não false: sem estipulação, a lei decide.
- **KAN-459 · o PDF diz a celebração que aplica.** O «Celebrado … no dia» escreve a celebração do bloco
  fiscal, e só sem ela o dia em que se gera; a renovação e os cinco anos decidem-se pela mesma data, para o
  documento não afirmar uma data e aplicar o regime de outra (verificador independente, C1). No não habitacional
  com «Não se renova» e menos de cinco anos, a folha avisa e não impede: a Relação de Coimbra (2026) aceita a
  cláusula, e há quem defenda que ela não afasta os cinco anos do art. 1110.º n.º 4. A dúvida fica no KAN-560,
  para o Martinho.
- **KAN-347 · «Omisso» não se reconhece no campo da matriz.** O IRS lê esse campo, por isso a declaração de
  omisso não se escreve sozinha no PDF: «Omisso» chegaria ao quadro 4.1 e ao CSV como artigo, e a falta «artigo
  matricial» deixava de aparecer. Sem matriz, o aviso diz que a lei a pede «ou a declaração de o prédio se
  encontrar omisso». Fica para o KAN-561.
- **KAN-348 · «Não exigível» na licença.** Reconhece-se /^não (é )?exigível/ no campo da licença do imóvel
  (contrato-pdf.js:ctPdfLicencaNaoExigivel), sem campo novo no imóvel. No não habitacional, a lei pede também a
  autorização prévia da câmara municipal (DL 160/2006, art. 5.º n.º 4), que vai na frase e nos Anexos.
- **KAN-345 · os 10 % do fundo comum de reserva.** Contam-se sobre a parte do dono nas outras despesas do
  condomínio, e não sobre a quota (DL 268/94, art. 4.º n.º 2). A nota do condomínio (dados.js:IRS_MAPA_NOTAS) e
  o texto de reserva do imovel.js dizem-no.

## 2026-12-20 · A recusa do registo do service worker não é um erro (KAN-562)
O ticket de produção «Promessa rejeitada: Rejected» voltou a abrir-se, na v125
e sem sessão, depois de dois meses parado pelo filtro dos robôs. A causa estava
no nosso registo: o try/catch à volta do register() só apanha o erro síncrono,
e a promessa que ele devolve, quando o browser recusa (o renderizador do Google
substitui o register() por um que rejeita), chegava ao unhandledrejection. A
intenção do catch vazio já era calar a recusa, porque a app abre sem service
worker e só perde o abrir sem rede: o .catch() na promessa cumpre-a. O filtro
do servidor (rotas/relatos.js:deRobo) ficou como estava. A ocorrência de hoje
passou-o, mas o relato só guarda a stack da primeira vez, e uma regra nova
adivinhada sem a ver é pior do que nenhuma; se voltar depois do promove, a
versão do ticket diz se veio de uma cópia antiga da app.

## 2026-12-25 · O que se apagou não volta de um aparelho parado (KAN-568)
Um pedido de produção: um planeado e uma renda apagados voltaram a aparecer. O
aparelho do outro proprietário tinha cópias de antes de serem apagados, e
enviou-as como se fossem edições. Escolheu-se corrigir no aparelho, e não no
servidor: recusar lá um put sobre um apagado partia o «Anular», que é esse put.
O preço: uma edição feita sem rede num registo que outra pessoa apagou só
sobrevive se o aparelho tiver a base dele, o que é o caso desde que as bases
existem. As duas rendas do mesmo contrato resolvem-se sozinhas (fica a que vai
mais à frente), porque apagar uma à mão desliga a renda automática do contrato.

## 2026-12-25 · O gráfico da Operação segue os valores (KAN-563)
O Martinho escreveu que, com o limite das 20 000 contas no desenho, a linha não
se mexia. A escala passa a ser a da série, e o limite aparece a partir de 70 %
dele, o limiar do âmbar que a página já usa. Isto revê a regra de o eixo começar
sempre no 0 e de o limite estar sempre à vista. Uma série que não muda continua
a partir do 0, para não parecer que sobe.

## 2026-12-25 · O «Voltar à app» do back office abre a app instalada (KAN-564)
Usa o esquema que a APK já tem para a volta do Google, sem código: a app só vem à
frente, no ecrã onde estava. Assim serve as APK instaladas, sem publicar outra.

## 2026-12-25 · Uma seleção para o prédio anterior a 1951 (KAN-348)
Revê a decisão de 2026-12-19, que não punha um campo novo no imóvel: escrever
«Não exigível» na licença funcionava, mas ninguém o ia adivinhar (o Martinho,
2026-12-25). O imóvel ganha o anterior1951, uma seleção por baixo da licença. O
texto antigo continua a valer e mostra a seleção ligada (imovel.js:imvAnterior1951);
desligá-la apaga esse texto, e nunca uma licença a sério.
A lei fala da entrada em vigor do RGEU, poucos dias depois de 7 de agosto de 1951
(não há fonte que diga o dia): a app usa a data do diploma, que nunca dispensa quem
não devia. O aviso do PDF deixa de dizer o valor da coima (DL 160/2006, art. 5.º
n.º 5: um ano de renda, dentro dos limites do DL 433/82).

## 2026-12-25 · As explicações das categorias passam para um «?» (KAN-345)
O Martinho não percebeu a nota do condomínio e achou os textos compridos: pediu-os
mais simples e num «?» na linha da categoria. Saem dela os 10 % do fundo de reserva
(DL 268/94, art. 4.º n.º 2), que a decisão de 2026-12-19 tinha acertado: são um
mínimo, e não dizem que parte da quota é o fundo.

## 2026-12-25 · A foto de perfil só se mostra com partilha aceite (KAN-565)
«Quem tem partilha aceite comigo. Ligações pendentes não mostram» (o Martinho,
2026-12-25). Decide-se no servidor, num sítio só, worker/src/lib/foto.js:fotosQueVejo:
a rota da imagem e o estado perguntam-lhe as duas. Uma relação nova entre contas
entra nessa função e na tabela de testes/foto-de-perfil.test.js, e em mais lado
nenhum; estar em people no estado não prova partilha aceite.
- Só relações diretas: uma ligação aceite, um cargo, o mesmo grupo. Dois proprietários
  da mesma casa que só têm em comum quem a partilhou com os dois não se veem: nenhum
  aceitou nada do outro, e essa pessoa podia mostrar a foto de um ao outro sem ele
  saber. É a regra da ficha (KAN-463).
- Uma conta por confirmar que entra com a Google perde a foto que lá estava, como
  perde a palavra-passe: pode ter sido criada por outra pessoa com aquele email.
- A da Google é «Automática» (o Martinho, 2026-12-25): entra a cada entrada com a
  Google e acompanha a que a pessoa lá tiver. A que a pessoa adiciona ou remove
  ganha sempre. O nosso servidor vai buscá-la, e nenhum endereço da Google chega à app.
- Só se mostra a outros depois de a pessoa aceitar os Termos que falam dela
  (worker/src/lib/foto.js:FOTO_TERMOS), uma data fixa: uma versão futura não esconde
  as fotos de quem já aceitou esta.
- A equipa não a vê na vista só de leitura: não é precisa para ajudar, e a Política
  diz quem a vê.

## 2026-12-25 · O Confirmar da ficha de um planeado confirma logo (KAN-557)
O Martinho, ao testar a decisão de 2026-12-19: «Deveria ser ao contrário. O botão
Confirmar grande deveria confirmar sem rever (não mudes o nome). No Kebab, deveria
dizer "Rever e confirmar"». O rodapé da ficha passa a fazer o que já fazia o
«Confirmar» dos cartões e do «Pede atenção» (planeados.js:quickConfirmRec), e o
formulário (planeados.js:confirmRec) vai para o ⋯.

A ficha fecha depois de confirmar (planeados.js:recFecharFicha). Ficava aberta e
passava a mostrar a ocorrência seguinte, que também se confirma antes do dia: com o
botão a registar sem perguntar, dois toques seguidos registavam dois meses. O aviso
continua a levar o «Ver» do movimento.

## 2026-12-25 · A versão nova dos Termos avisa-se também por email (KAN-364)
A 2026-12-19 tirou-se dos Termos a promessa de um email que ninguém mandava. O
Martinho escolheu o contrário: «Quero enviar email quando alterar os termos de
prod». A promessa volta, e o cron manda-o (avisos-termos.js:avisarTermos).
- É automático, e só em produção: o texto do dev muda muitas vezes antes disso. Sai
  só de manhã, das 9h às 13h de Lisboa (avisos-termos.js:horaDosTermos). Um deploy
  da tarde espera pela manhã seguinte, com tempo de ver um erro e voltar atrás.
- Não o recebe quem já aceitou, quem não confirmou o email, quem está suspenso e
  quem nunca aceitou versão nenhuma.
- A pessoa reserva-se por 24 horas antes de se mandar, e só fica como avisada
  depois de o correio aceitar. A primeira versão marcava-a logo como avisada: se a
  resposta da D1 se perdesse, essa pessoa nunca recebia o email. Agora o pior que
  acontece é recebê-lo outra vez no dia seguinte.
- Um envio que ficou sem resposta repete-se logo com a mesma Idempotency-Key, que o
  Resend guarda 24 horas, e a pessoa recebe um só.
- A lista do que muda (web/legal.js, MUDA) compara-se com o que está em produção:
  é essa a versão que quem lê o email aceitou.

## 2026-12-26 · A ligação do /test só vale cifrada (KAN-540)
A produção passou a emitir o código cifrado no promove de 2026-12-26 (KAN-376), e
as ligações antigas duravam dez minutos. O ramo que ainda aceitava o formato
assinado saiu do teste.js:lerLigacao, com a chave HMAC que só ele usava: uma
ligação sem o código é inválida (400), mesmo com uma assinatura boa.

## 2026-12-26 · O «percurso» corre em todos os PRs, e o primeiro passo decide (KAN-551)
A ruleset do main pede os checks «testes» e «percurso». O interface.yml tinha um
filtro de caminhos no pull_request, e um PR só com scripts ou testes nunca recebia
o segundo: o PR #195 teve de ser junto com --admin. Agora o workflow dispara em
todos os PRs e o primeiro passo compara a junção com o destino (HEAD^1). Se nada
mudou na app, no worker, nas migrações nem no próprio percurso, o job acaba verde
sem browser; se a comparação falhar, corre tudo. No push o filtro fica: ali
nenhum check está à espera.

## 2026-12-26 · Os indicadores em português (KAN-405, KAN-410)
O Martinho escolheu «Tudo em português»: Fluxo de caixa, Rentabilidade bruta, Rentabilidade líquida, Resultado (sem o
crédito), Dívida face ao valor, Capital próprio e gráfico das despesas. Um senhorio não conhece cashflow, yield, cap rate,
NOI, LTV nem equity. O «Yield exigido» ficou «Rentabilidade que queres ter», porque é uma escolha de quem usa. O título
«Cashflow acumulado», pedido dele a 2026-11-03, passa a «Fluxo de caixa acumulado» com a mesma chave, para ninguém perder a
ordem dos cartões. No cartão da lista dos Imóveis fica «Rentabilidade»: o nome inteiro partia em duas linhas no telemóvel.

## 2026-12-26 · Três meses de renda por confirmar são três rendas (KAN-389, KAN-388)
Um planeado com três meses em atraso contava como um, e o total era só o do primeiro: quem tinha 1 800 € por receber lia
600 €. Conta-se por data em toda a parte. As datas contam-se a partir do próximo por confirmar, e não de todas as que
faltam, porque essas também trazem as que a pessoa recusou. Um mês deixado vazio no «Preencher» conta como por pagar só nas
rendas, ou quando não há nada registado depois: num condomínio com um mês registado à frente, parar no vazio fazia o
«Confirmar» registar esse mês outra vez.

## 2026-12-26 · Um aparelho vazio espera pelo servidor enquanto o pedido estiver a caminho (KAN-414)
Muda a de 2026-09-09 («O que aparece tarde, e o que não devia aparecer já»). Os seis segundos foram pensados para a rede
pendurada, mas cortavam também a rede lenta: com o estado a demorar 8 segundos, quem entrava num telemóvel novo via a conta
sem nada («0 de 3 feitos») e os imóveis só depois. O Martinho decidiu: sem dados no aparelho e com o pedido no ar, espera-se
até ele responder ou falhar. O preço é que, com a rede pendurada, a espera pode chegar aos 45 segundos do pedido em vez de
6; paga-o só quem não tem nada no aparelho. Sem pedido no ar, ou com dados cá, os seis segundos ficam.

## 2026-12-26 · A APK segue o tamanho de letra do telemóvel, até 130% (KAN-413)
Ao lado da de 2026-11-14 («Sem zoom na app»), que fica: a pinça e o zoom ao tocar num campo continuam desligados. A letra
fixa a 100% vinha do primeiro commit da APK, sem razão escrita, e deixava quem aumenta a letra do telemóvel sem caminho
nenhum. O teto é 130% porque foi até aí que os ecrãs se conferiram a 384px; o Android vai a 200%, e aí as barras e as linhas
partiam-se. Abaixo de 100% não se desce: há textos a 11,5px.

## 2026-12-26 · O convite para ligar as contas entra no sino (KAN-381)
Só se via na Visão geral, e quem abria a app noutro separador não dava por ele. O Martinho decidiu: entra no sino, como os
pedidos de partilha, com Aceitar e Recusar, e conta no número. O cartão da Visão geral fica. Substitui a regra «o sino não os
mostra».

## 2026-12-26 · O código de cada conta chama-se «código de partilha» (KAN-399)
«O teu id» não diz para que serve. «Do outro utilizador», a escolha de 2026-10-22, mantém-se: muda só «id». E as contas estão
«ligadas»; «ligação» fica para um endereço (KAN-398).

## 2026-12-26 · A pergunta do rasto espera pelo primeiro registo (KAN-268)
Uma conta nova passava por dez janelas antes de poder adicionar o primeiro imóvel. O Martinho decidiu tirar do caminho só a
pergunta «Ajudas-nos a melhorar o Rendorium?»: aparece depois do primeiro registo que a pessoa guardar. As boas-vindas em
sete imagens, o aviso e as apresentações dos separadores ficam como estão. Até lá conta como sem resposta, e sem resposta
nada se recolhe. Quem já tem registos vê-a como antes, e quem já respondeu não volta a ser perguntado. Muda a de 2026-10-29
(O rasto das pessoas, debaixo de um pseudónimo), só na altura em que a pergunta abre.

## 2026-12-26 · Os Termos também têm «Última alteração» (KAN-279)
Explicar siglas nos Termos obrigava a subir a versão, e isso manda um email a toda a gente e volta a pedir a aceitação. O
Martinho decidiu que uma alteração que só explica, sem mudar direitos, deveres, dados nem prazos, leva a «Última alteração»
com o que mudou, como na Política. Qualquer outra sobe a versão. O teste das datas continua a não deixar o texto mudar sem uma
delas subir.

## 2026-12-26 · O subtítulo do guia do IRS é a frase direta (KAN-274)
O Martinho escolheu «Se tens de declarar as rendas no IRS, como o fazes e que despesas podes deduzir.». Substitui a frase de
2026-11-09: «encontrar se» não se diz, e no resto do guia a palavra é «deduzir». O tom amigável dessa decisão fica.

## 2026-12-26 · O contrato em PDF diz a atividade, os exemplares e o que falta (KAN-561, KAN-316, KAN-266, KAN-409)
A atividade de um contrato não habitacional é opcional: o DL 160/2006, art. 2.º d), só pede «habitacional ou não
habitacional». Grava-se em fisco.atividade só nessa finalidade, e o servidor recusa o que não for um texto até 300 letras
(tipos-dos-campos.js:TEXTO). Um contrato antigo não ganha o campo, e o PDF dele sai como dantes. Os exemplares contam-se por
pessoa que assina, porque «partes» se lia por lado ou por pessoa. Um contrato sem data de fim é válido na app: só o PDF a
pede, e o formulário di-lo antes. Os 10% das rendas moderadas só se dizem num ano com regras próprias (irs.js:irsAno, exato);
nos outros, a nota diz de que ano é a taxa e que o Orçamento seguinte acaba com ela.

## 2026-12-26 · Património líquido, e nunca capital próprio (KAN-405)
Muda uma palavra da decisão do mesmo dia («Os indicadores em português»). A Visão geral dizia «Património líquido» e a
Avaliação «Capital próprio» para a mesma conta. O Martinho: «capital próprio é o dinheiro que eu já investi, e património
líquido é a avaliação das casas (que é volátil) menos as dívidas». A conta é a segunda, por isso o nome é «Património
líquido» nos dois. «Capital próprio» fica livre para o dia em que a app somar o dinheiro investido, que hoje não soma.

## 2026-12-26 · Os Termos não dizem a morada de quem opera (KAN-279, KAN-362)
O foro remetia para «a morada de quem opera o serviço», que não está publicada. O Martinho prefere não publicar nenhuma: a
frase passa a «onde vive quem opera o serviço» e a MORADA fica vazia. O DL 7/2004 (arts. 3.º, n.º 1, e 10.º, n.º 1) pede o
endereço geográfico e o NIF a quem presta um serviço pago ou no âmbito de uma atividade económica; se um projeto pessoal e
gratuito lá cabe é incerto, e o KAN-362 espera por um parecer. Se houver cobrança, a dúvida acaba e os dois publicam-se. O
ponto 11 passa a explicar o «Em vigor desde» e a «Última alteração».

## 2026-12-26 · A pergunta do rasto não aceita respostas no primeiro segundo (KAN-332)
Um toque que vinha a caminho de outra coisa podia cair em «Aceitar» sem ninguém ter lido a pergunta. O Martinho concordou:
no primeiro segundo, Recusar e Aceitar ignoram-se, como já acontecia ao toque no fundo. O ✕ e o voltar continuam a fechar.

## 2026-12-26 · Sem contrato, uma despesa diz sempre que não conta no IRS (KAN-416)
O Martinho abriu despesas de uma casa sem contrato e só algumas falavam do IRS: «Deve aparecer em todas as categorias». Na de uso
próprio, nenhuma. Desde agora, num dia sem contrato em vigor no imóvel, a ficha e o formulário dizem «Não conta no IRS» e a razão
em todas as categorias, e também sem categoria. A razão da casa vem antes da da categoria: sem rendas nesse ano, escolher a
coluna não muda nada, e o formulário deixa de o prometer. Muda a de 2026-11-30 só nisto: a casa de uso próprio continua sem a
coluna do Anexo F, mas passa a ter a frase. Com um contrato em vigor fica «Não dedutível» ou «A confirmar», como estava. O AIMI
diz o que diz sempre, porque conta no quadro dele.

## 2026-12-26 · Nada se dá a testar sem os passos percorridos na app (KAN-416, KAN-408)
O Martinho mandou para trás dois cartões: «o teste não corresponde nada à realidade (…) Isto não pode voltar a acontecer!». Os
passos tinham sido escritos a partir do código. O testes/ui/passos.mjs percorre-os num browser e guarda o que se via; o
scripts/kanban.mjs só publica um «O que testar» com essas provas (--provas), com as frases citadas à vista no ecrã e a versão
do commit, ou com a razão de não se poderem percorrer (--sem-provas), que fica escrita para quem testa. A janela dos tickets
passa também a avisar quando a app aberta é mais antiga do que a publicada: ele tinha a versão 143 à frente e o teste era da 144.

## 2026-12-31 · As fotos dos outros não se tornam a enviar (KAN-575)
Um pedido de produção: «Quando crio um movimento ou grupo ou qualquer coisa, aparece um aviso a dizer o anexo não subiu
(entrada)». «Entrada» é a foto de um imóvel que outra pessoa partilhou com ele: o aparelho guardou-a ao mostrá-la, e o
subirPendentes, que corre depois de cada gravação, tentava enviá-la uma vez por sessão. O servidor recusava com 409, por
o id ser de outra conta, e a app dizia «O anexo «Entrada» ainda não foi enviado». O 409 do servidor fica (é ele que impede uma conta de
trocar o ficheiro de outra); quem deixou de o provocar foi a app. Os anexos do próprio continuam a subir uma vez por
sessão, porque é esse envio que prende ao registo o que tenha ficado solto.

## 2026-12-31 · Um grupo partilhado pode voltar a privado, e cada ação mostra-se logo (KAN-574)
Um pedido de produção: «O aviso aparece logo a dizer que foi feito, mas a ação em si demora muito tempo», e «Porque é que não
posso voltar a ter um grupo como privado depois de o partilhar, se já não tiver ninguém?». A app avisava quando o servidor
confirmava e só repintava depois de ler o estado inteiro, que são cerca de vinte consultas à base. Agora muda o ecrã com o que
já sabe, e a leitura confirma por trás.
O «não volta a ser privado» era um limite do que estava feito, e não uma regra: o Martinho disse «Faz o tornar privado». Só o
dono, e só sozinho no grupo. Tornar privado com pessoas lá dentro tirava-lhes os imóveis sem que o botão o dissesse; removê-las
primeiro já o diz, uma a uma.

## 2026-12-31 · Colaboradores, partilha e ficha do imóvel: cada ação mostra-se logo (KAN-576)
Os grupos tinham uma espera entre o aviso e o ecrã (KAN-574), e a mesma existia em mais vinte ações: todas liam o estado inteiro
antes de repintar. O Martinho quis a mesma correção nos três sítios.
A regra antiga dizia que um imóvel de que se sai nunca sai da base à mão. Tinha uma razão: o envio seguinte compara a base com o
retrato, e um imóvel que falta parece um apagar. Agora sai, com o retrato e as bases dele no mesmo gesto, e um teste com dois
clientes contra o servidor confirma que não sobe nada: nem um apagar, nem a ficha de um inquilino a tornar-se de quem saiu.
As quotas põem-se à mão com as funções do formulário sem nuvem, que já tinham a regra do servidor. O mesmo teste compara o que se
pôs à mão com o que a leitura traz a seguir: têm de ser iguais.

## 2026-12-31 · «Não fui eu» no email de confirmar (KAN-394)
O Martinho pediu: «Deveria haver um botão que a pessoa deve clicar e avisa logo que não foi ela. Apaga logo a conta». «Logo» é ao
segundo toque, na página, e não ao abrir a ligação: há programas de email que abrem sozinhos todas as ligações, e uma que apagasse
sozinha apagava contas verdadeiras. E só com o email por confirmar, para a ligação nunca servir para apagar uma conta em uso.

## 2026-12-31 · Terminar um contrato num dia que ainda vem (KAN-577)
O Martinho escreveu: «Devo poder terminar um contrato numa data específica e não só hoje». O contrato com o fim marcado fica ligado, e
o estado sai da data. Gravar o terminado no próprio dia pedia uma tarefa no servidor, e falhava com o telemóvel sem rede.
O dia vai até ao termo, e não para lá dele: o que continua depois do termo é uma renovação, e a taxa do IRS precisa dela registada
(quadro 4.2A). Um cliente antigo lê um contrato ligado com cessação como já acabado e apaga o dia ao guardar: por isso a versão mínima
sobe com esta.

## 2026-12-31 · O acordo para acabar o contrato, em PDF (KAN-578)
O Martinho perguntou se há um papel assinado por todos para entregar nas Finanças. Há o papel; não se entrega.

- **É uma revogação por acordo** (Código Civil, art. 1082.º), e não uma denúncia nem uma oposição à renovação. O escrito é obrigatório quando a casa não se entrega logo ou quando há outras cláusulas (n.º 2), como o acerto da caução ou uma dívida; sem ele, o acordo é nulo (art. 220.º). A folha diz que a lei o pede por escrito, sem falar em nulidade.
- **O fim do contrato e a entrega da casa são dois dias**, e o documento diz sempre os dois: o primeiro conta para o prazo das Finanças, o segundo é a «data fixada por convenção» de um despejo (NRAU, art. 15.º, n.º 1). Sem outra resposta é o mesmo dia, como na lei (art. 1081.º, n.º 1).
- **Não se entrega nas Finanças.** O senhorio comunica o fim do contrato no Portal, até ao fim do mês seguinte (Código do Imposto do Selo, art. 60.º). O acordo guarda-se: num contrato com a taxa reduzida pela duração, é o comprovativo do fim que o senhorio tem de ter (Portaria 110/2019, art. 3.º, al. d)).
- **O cônjuge do inquilino** tem de consentir quando a casa é a morada de família, mesmo fora do contrato e em qualquer regime de bens (Código Civil, art. 1682.º-B, al. b)). O consentimento é para este ato (art. 1684.º, n.º 1), e por isso o papel di-lo na cláusula e por baixo da assinatura. A app pergunta, porque não sabe se é: vem ligado só com um inquilino, casado, em habitação permanente.
- **O fiador** só aparece quando o acordo o obriga a algo novo: a garantir uma dívida que fica por pagar. O fim do contrato não precisa da assinatura dele.
- **O motivo «por acordo» não existe** no Anexo F para um arrendamento (só para o direito real de habitação duradoura). Por isso a folha do «Terminar» não adivinha: oferece o documento quando o dia é antes do prazo e o motivo não é o fim dele. A folha também não diz que a redução da taxa se mantém: não há posição das Finanças sobre um acordo pedido pelo senhorio.
- **Não se oferece** fora de Portugal, no direito real de habitação duradoura, num contrato que ainda não começou nem num que acabou no fim do prazo.
- **Nada fica gravado.** Guardar o papel assinado é o anexo do contrato.

A 2027-01-01 o Martinho deu um acordo dele como exemplo: «Quero que o texto inclua isto tudo. […] O formato podes manter o teu, mas o conteúdo deve ser este». O documento passou a ter a vistoria, as chaves, as contas, a caução com o que fica como acerto final, a quitação dos dois lados, a formalização e o auto de restituição. O que se fez de outra maneira, e porquê:

- **A quitação vem sempre**, mas só vale «confirmados» o pagamento, a entrega e a devolução da caução. Por isso a folha passou a exigir a resposta às contas, e a caução do contrato já não pode ficar por dizer.
- **O auto só se assina com o acordo quando a casa se entrega até esse dia**, como no exemplo. Se a entrega é depois, vai à parte: ninguém declara que recebeu as chaves, ou que a vistoria não deu nada, antes de isso acontecer.
- **«Integralmente cumprido» só sem nada por pagar.** Com uma dívida ou rendas por vencer, o auto diz que não dá quitação delas, mesmo com o prazo antes da entrega: o papel imprime-se antes e não sabe se foram pagas.
- **«Não existem outras dívidas» ressalva** a caução por devolver e o que a vistoria assinalar: sem isso, a frase servia para as negar.
- **Num quarto entrega-se o quarto**, e não a casa, onde podem viver outras pessoas.
- **O PDF abre, em vez de descarregar logo** («Está bom. Mas em vez de descarregar logo o PDF, deve abri-lo», e a seguir «O mesmo deve ser aplicado ao contrato em PDF»: KAN-578 e KAN-585). Abre na app de PDF do telemóvel, e não num visor nosso: é lá que se imprime, assina e envia, e um visor dentro da app era mais uma biblioteca. O Anexo F em PDF continua a guardar-se: é um «Exportar», para levar ao contabilista.
- **O que fica da caução é um acerto por acordo**, e não o pagamento de danos nem de dívidas: uma dívida escreve-se já com esse acerto feito.

## 2026-12-31 · «Dados oficiais», e não «Dados registais» (KAN-579)
O Martinho escreveu: «Fica estranho. Arranja outro nome mais comum/normal».

- «Dados oficiais» e não «Dados da caderneta»: a descrição predial vem do registo, a licença da câmara, o certificado da ADENE. «Documentos do imóvel» confundia-se com os anexos, «Dados do imóvel» não dizia nada.

## 2026-12-31 · Os movimentos antigos quando as quotas mudam (KAN-580)
O Martinho pediu para se escolher se os movimentos antigos divididos por quotas também mudam, e para se dizer quantos são.

- A escolha guarda as quotas por extenso (`saldos` no período do quotasHist), e não um sim/não. Um período sem a marca conta pelas de hoje, e não pelas dele: marcá-lo com um «sim» mudava as contas que se queriam deixar quietas. E uma data para trás apaga o período de onde as quotas vinham.
- Os movimentos não se reescrevem: a escolha é da casa e só o servidor a escreve, por isso uma versão antiga da app não a apaga ao gravar.
- Com alguém acabado de entrar «desde um dia», «antigas» são as quotas de antes de ele entrar: é o que o ecrã da partilha já prometia («Até à véspera, conta como antes da partilha»). A divisão pode ser a mesma e ainda assim mexer em dinheiro, por isso pede o sim do outro e diz porquê.
- A frase de quem confirma conta os movimentos que essa conta vê, e não um número guardado na proposta.

## 2026-12-31 · «Pedir ajuda» nos avisos de falha (KAN-303)
Uma recusa por permissão leva o botão, embora a frase já diga «pede ao dono»: a pessoa quis fazer e não conseguiu, e a pergunta
frequente explica o que cada um pode, que não cabia num aviso.
O erro repetido não se trava. Avisa-se que já há um pedido em aberto e abre-se esse; o envio continua livre, porque pode ter
acontecido outra coisa, e o servidor já tem um limite de dez pedidos por hora.
A frase do aviso vai no texto do pedido tal como a pessoa a leu, com o nome ou o valor que trouxer: está à vista e ela muda-a. No
contexto, que não se edita, os nomes e os números saem.
As perguntas novas são duas (permissões e movimentos de vários imóveis). Os outros erros mais prováveis não têm uma resposta que
sirva a toda a gente, e uma pergunta que não resolve faz perder mais tempo do que o pedido.

## 2026-12-31 · O sino guarda o que já se leu (KAN-381)
Pedido do Martinho: «No sino
devem aparecer todas as atualizações aos imóveis, movimentos, créditos, grupos,
etc do user e tudo o que precisar de ação do user. Todas as notificações push
também devem aparecer lá». Decidiu que as atualizações são as dos outros e da
app, e que as lidas ficam 90 dias, a cinzento. Até aqui o que se lia desaparecia.

O registo é uma tabela nova, `notificacoes` (0049), e não a `house_events`: uma
linha é da casa ou da conta, sem nomes nem valores, e quem a vê decide-se na
leitura. Assim quem perde o acesso deixa de ver também o que está para trás. As
quotas, os grupos e os cargos leem-se do rasto das ações, que já os tinha: não se
escreve duas vezes. Quem muda a mesma parte do mesmo imóvel várias vezes numa hora
é uma linha, porque a app grava a cada alteração.

A Política diz que se guarda quem mudou o quê nos imóveis partilhados e os 90 dias desde a versão de 31/12/2026, a mesma
do KAN-581 e do KAN-582: os três vão juntos à produção.

## 2026-12-31 · Continuar a usar a app é aceitar os Termos novos (KAN-582)
Pedido do Martinho: «Quero que a continuação da utilização da app seja considerado aceitar a política e termos. Assim não
tenho de estar sempre a pedir para aceitar».

O DL 446/85, artigo 22.º, n.º 2, alínea b), deixa mudar um contrato sem prazo quando se avisa com antecedência razoável e a
outra parte pode sair. Por isso:
- As razões para mudar estão escritas no ponto 11 dos Termos, e o aviso vai 30 dias antes, na app e por email.
- A aceitação pede-se uma última vez, na versão que traz a regra: não se pode dar por aceite uma regra que a pessoa não leu.
- Usar é o primeiro toque depois do dia. Abrir a app, sincronizar ou só ter a conta não conta.
- O que se guarda é o que aconteceu, cada coisa no seu campo: o toque em «Aceitar», o aviso visto, o email aceite pelo correio e o
  primeiro uso. A versão aceite nunca se escreve pelo uso.
- O consentimento do RGPD não nasce do uso (considerando 32): o rasto e as notificações continuam a pedir-se à parte. Cobrar e
  as condições do ponto 9 da Política pedem um sim.
- A versão escrita a 31/12/2026 saiu para produção com a data do promove, 01/01/2027.

## 2026-12-31 · As novidades de cada versão vão por email a todos (KAN-581)
Pedido do Martinho: «Quando lanço novas versões para prod, devem ser enviados emails para os users com as novidades». Entre pedir
o sim a cada pessoa e mudar a Política para mandar a todos, decidiu «Mandar a todos».

A ponderação do interesse legítimo (RGPD, artigo 6.º, n.º 1, alínea f)):
- **O interesse**: quem usa a app saber o que ela passou a fazer. Muitas mudanças nasceram de pedidos de quem a usa.
- **A necessidade**: as novidades dentro da app só chegam a quem a abre, e só depois de a abrir.
- **O equilíbrio**: o email já é o da conta, não se junta nenhum dado novo além da escolha e da última versão enviada, não se mede
  se foi aberto, não leva publicidade, e nunca são dois no mesmo dia.
- **As garantias**: a Política di-lo antes do primeiro email, e só o recebe quem aceitou essa versão; sai-se com um toque em cada email, sem
  iniciar sessão, e nas Definições; fica guardado quando.

Se o email passar a levar preços, convites ou parceiros, passa a ser publicidade e precisa do consentimento de cada pessoa (Lei
41/2004, artigo 13.º-A). A carta diz isto no código, e o teste dela recusa essas palavras.

## 2026-12-31 · As novidades por email só se escolhem nas Definições, em «Comunicações» (KAN-581, KAN-583)
A primeira versão tinha um interruptor, ligado, no criar conta e no ecrã que pede a aceitação dos Termos. O Martinho viu e
decidiu: «Novidades por email não devem estar no criar conta, mas devem começar ativos por default e, se a pessoa quiser,
desativa-os nas definições. Cria uma secção nas definições de comunicações. Onde estão essas todas.»

Saiu dos dois ecrãs: o da aceitação é o criar conta de quem entra com a Google. O servidor deixou de aceitar a escolha por
esses caminhos, para haver um sítio só. O que se perde é a recusa no momento em que se dá o email, que a Lei 41/2004 pede
(artigo 13.º-A, n.º 3) para os emails de quem vende a clientes seus. Estes emails não vendem nada, mas a garantia ficou mais
fraca, e é um ponto a ver com o advogado antes de ir à produção. Ficam a Política, a linha em «O que muda» e a saída em cada email.

As «Notificações» não são um interruptor: o sim ao Android precisa da explicação ao lado do botão. No browser também aparecem, a
dizer que só chegam pela app para Android, para estar lá tudo.

A 2027-01-01, no KAN-583: «Em vez de secção, deve ser submenu». É uma linha da Conta que abre uma página, e o cartão das
notificações vive nela, sem outra página por baixo: um submenu dentro de outro escondia-o.

## 2027-01-01 · O registo das ações vive 2 anos, sem o nome de quem apaga a conta (KAN-542)

O audit_log guardava tudo para sempre, e a Política não lhe dava prazo. O Martinho: «2 anos, sem o nome». As linhas ficam com o
id, a ação e a hora. Os detalhes com texto livre saem por inteiro quando a conta se apaga, porque não há maneira segura de tirar
só o nome de dentro de uma frase. As exceções de 1 ano (os pedidos da equipa para ver uma conta) mantêm-se.

## 2027-01-01 · A Avaliação sem rendas no ano usa os últimos 12 meses (KAN-591)

A 1 de janeiro um imóvel arrendado valia 0 €, com -100 %. O Martinho escolheu os últimos 12 meses, ditos no ecrã, em vez de
esconder o valor. São os 12 meses inteiros antes do corrente, e não a janela dos gráficos: essa acaba no mês corrente, e a 1 de
janeiro só tinha 11 rendas. Não se leva a 12 meses o que um contrato recente ainda não rendeu: multiplicar uma despesa única, como
o IMI, dava um número que ninguém pagou.

## 2027-01-01 · As imagens de uma nota do Claude são anexos do cartão (KAN-497)

As do `resolver` ficam no cartão (no pai, quando há subtickets) e as do `comentar` no comentário. Vai primeiro o R2 e depois a
base, numa transação. O id de uma imagem sai dos bytes, do cartão e do comentário: resolver outra vez não a repete.

## 2027-01-01 · «Aceitar e pedir mais» são dois pedidos (KAN-493)

O formulário do cartão novo só se abre com o aceite confirmado, e fechá-lo não desfaz o aceite. O novo nasce em A fazer, com a
ligação «relaciona-se com» e as etiquetas do aceite, menos a `qa`. Num subticket liga-se ao pai. Aceitar um cartão em Human Tests
tem por isso três formas, na pílula e no back office: «Adiar a produção», «Aceitar e pedir mais» e «Enviar para produção», o
primário, no fim. Um formulário que se abre depois de uma ação já feita diz na primeira linha que ela está feita («O KAN-12 já está
aceite.») e fecha-se com «Fechar», não com «Cancelar».

## 2027-01-01 · O resolver pede as respostas aos pontos cegos (KAN-483)

Com `--commit`, o `kanban.mjs resolver` exige um ficheiro com as respostas aos 12 pontos cegos (`--pontos-cegos`). No cartão fica
só o que não se conseguiu testar. A lista vive só em `scripts/pontos-cegos.mjs`.

## 2027-01-01 · Um pedido de ajuda reabre com «Não ficou resolvido» (KAN-534)

- Reabrir volta a pedir a decisão da equipa: a aceitação de antes sai das colunas e fica escrita numa nota interna, com quem e quando, e nada do histórico se perde.
- O dono mantém-se, porque é quem conhece o pedido.
- Uma mensagem num pedido aberto não muda o estado nem avisa a equipa por outro caminho: marca a linha da caixa. O Discord está a acabar e nada novo lá passa.
- As mensagens da pessoa vão à app em `mensagens`, e `respostas` continua a levar só as da equipa: uma app antiga mostraria as da pessoa como se fossem da equipa.

## 2027-01-01 · Os feriados contam como dias úteis na caixa dos pedidos (KAN-532)

O código não tem uma lista de feriados, e uma lista à mão envelhece calada. O prazo só muda a cor e a frase de uma linha: num feriado, a equipa vê um atraso um dia mais cedo.

## 2027-01-01 · O CI corre-se em casa pelo próprio testes.yml (KAN-481)

`npm run ci` (scripts/ci-local.mjs) lê o `.github/workflows/testes.yml` e corre passo a passo, numa cópia com o que o runner veria (ficheiros que o git conhece, LF, só dependências de produção). Não há segunda lista de comandos: versões e limiares saem do YAML, um passo desconhecido chumba, e o que não corre na máquina dá «PARCIAL», nunca «VERDE». Sai com 0 em PARCIAL, para um gate o poder exigir (`/CI LOCAL (VERDE|PARCIAL)/`); o Semgrep só fica coberto com o Docker a correr e a imagem já puxada, porque o script não descarrega nada além do eslint.

## 2027-01-01 · A bateria em três fusos, e o check «testes» a juntar (KAN-487)

UTC corre no job `verificacoes`, com a cobertura; Lisboa e Açores na matriz `fusos`, sem repetir o resto. O check obrigatório chama-se pelo nome do job, por isso `testes` é um job sem matriz que precisa dos outros, corre com `always()` (um job saltado conta como verde) e só passa com todos a `success`. O deploy não muda: continua a esperar pela corrida do workflow Testes.

## 2027-01-01 · Os registos do servidor voltaram (KAN-484)

A Cloudflare pôs 0,5 GB por dia e 7 dias de histórico no plano gratuito, e ao chegar ao limite pára em vez de cobrar: a razão para os recusar («Os registos da Cloudflare», acima) deixou de valer. Ligados no dev e na produção com o `invocation_logs = false`, porque a linha por pedido guarda todos os cabeçalhos, com o IP de quem pediu, e com o `redact_query_string = true`, porque o que vem depois do «?» leva tokens. O preço: um pedido morto por tempo de CPU ou por memória pode não deixar linha, e vê-se só nas métricas do painel. Entre apanhar isso e não guardar o IP de toda a gente durante 7 dias, ganhou o segundo. O que o código escreve passa pelo `worker/src/lib/relatos.js:registarErro`, que tira emails, IP, tokens, números compridos e ids; o relato do browser deixa só a categoria, porque o texto vem de fora.

## 2027-01-01 · Porque não se dão 10 % das pessoas à versão nova (KAN-475)

O cartão pedia 10 % dos pedidos para a versão nova. Não se fez. Sem uma chave de afinidade, a Cloudflare escolhe a versão a cada pedido, e isso inclui os ficheiros da app. Os ficheiros têm o mesmo nome nas duas versões, e o telemóvel guarda a app pedindo cada um à parte (`web/sw.js:encherSeVazia`): a 10 %, guardava uns de uma versão e outros da outra, e essa mistura não se desfaz sozinha. Foi a avaria da v31, com outra causa. A afinidade resolvia-o em rendorium.com com uma regra na zona, mas o endereço antigo `workers.dev`, onde ainda há instalações, não a pode ter. E se o deploy morresse a meio, ficavam 10 % das pessoas na versão nova até alguém reparar. Com o tráfego de hoje, 10 % durante três minutos é quase nenhum pedido: não dava para decidir nada.

Em vez disso a versão nova entra a 0 %. Só o deploy lhe chega, faz-lhe os pedidos que importam, e se algum falhar ela sai sem ninguém a ter visto. Se passar, vai a 100 % de uma vez e é vigiada durante três minutos, contra a taxa de erro da anterior. O que se perde: um erro que só aparece com os dados de uma pessoa já apanha toda a gente, durante esses minutos.

**As provas não entram em contas.** Os pedidos à versão a 0 % não levam sessão. O `/api/state` e o `/api/sync` respondem o 401 de quem não entrou: prova-se que o encaminhador, a leitura da sessão e a base respondem, e não que os dados de uma conta se leem. Uma conta de prova em produção era uma porta a mais para guardar, e as contas de teste nunca existem lá.

**A taxa vem de dois sítios.** Os pedidos por versão vêm do GraphQL e os erros por versão dos registos do servidor: um 500 que o worker apanha e responde não conta como erro no GraphQL. Não contam os relatos do browser nem os limites atingidos, senão alguém de fora fazia recuar um deploy.

**Sem leitura.** Antes dos 100 %, não se publica (o `sem_taxa` passa à frente, à mão). Depois dos 100 %, a versão fica, porque passou nas provas, e a corrida acaba vermelha: recuar sem saber punha toda a gente numa versão antiga por causa de uma falha da Cloudflare.

## 2027-01-01 · A referência dos ecrãs é um commit, e não imagens no repositório (KAN-490)

Guardar as capturas engordava o histórico para sempre, dava conflitos binários nos cherry-picks do promove e caducava com cada imagem nova do runner. Um artefacto resolvia o primeiro e não o último. Levantar as duas versões na mesma máquina custa um job em paralelo e não guarda nada.

- A referência é o antepassado mais próximo com o Interface verde. Contam as linhas `Ecras:` de todos os commits desde ele: um push vermelho não obriga o seguinte a repetir a linha.
- Sem referência, diz-se e passa. Nos PRs para o main não se compara: o promove leva cartões à parte, e cada um já passou no dev.

## 2027-01-01 · O dia fixo do servidor é uma entrada à parte, e não uma variável (KAN-490)

Uma variável lida pelo worker era um caminho que a produção também tinha. A entrada `testes/ui/servidor-dia-fixo.mjs` embrulha o worker, e só os testes a passam ao wrangler. Um teste confere que o `wrangler.toml`, o `deploy.yml` e o worker não a conhecem.

## 2027-01-01 · O planeado de quem colabora julga-se pelo que está na base (KAN-588)

Um cargo que não recebia o contrato inteiro refazia a renda planeada com o que tinha, e apagava-a ou recuava-a a toda a gente. Dois caminhos ficaram de fora: deixar só o dono refazer os planeados (com o dono ausente, a renda do mês seguinte não se pedia) e confiar no cargo no servidor (uma app antiga com o cargo certo continuava a estragar).

- **No aparelho**, refaz quem recebe tudo o que a conta pede. Os outros só passam à frente os meses que já têm renda.
- **No servidor**, apagar, o fim, o valor e o recuo da data comparam-se com o contrato, a hipoteca e as rendas da base (`worker/src/lib/escritas.js:lerOrigens`, uma consulta por pedido). Um segundo automático vivo da mesma origem recusa-se.

## 2027-01-01 · Um pedido sobre os dados pessoais não se recusa (KAN-525)

A lei obriga a responder no prazo, mesmo que a resposta seja que não. Por isso não há «Recusar», e não se conclui sem uma resposta escrita. O suporte vê e responde; enviar a cópia e apagar a conta são só do master e do admin (decisão do Martinho).

## 2027-01-01 · A cópia dos dados faz-se no servidor, com um teste que a compara com a da app (KAN-523)

- A equipa precisa de a enviar sem abrir a app da pessoa, e a da app só existe no aparelho.
- Duas versões da mesma coisa divergem caladas. `testes/exportar-da-equipa.test.js` monta uma conta com um pouco de tudo e compara as duas depois de repostas: um campo novo no `rebuildDb` que a do servidor não leve falha lá.
- O ficheiro vive no R2, fora da base e das salvaguardas dela, e só a rota da própria pessoa o lê.

## 2027-01-01 · Os tipos conferidos pelo tsc, sem compilar (KAN-478)

Um passo do `testes.yml` corre o `tsc` nos 10 ficheiros listados no `tsconfig.tipos.json`: o motor, os papéis e as regras do IRS, os dois simuladores e a conferência dos campos do sync. O resto da app entra só como contexto, porque os scripts do `web/` partilham o mesmo âmbito. Os tipos são uma linha `/** @param … @returns … */` por cima do «Recebe/Devolve», que continua a ser o que se lê. O `noImplicitAny` fica desligado (o `db` não tem tipo, e ligá-lo pedia um comentário em cada função pequena); em troca, o `testes/tipos.test.js` exige os tipos em cada função de topo dos ficheiros listados. O TypeScript instala-se à parte, à versão, como o ESLint.

## 2027-01-01 · A mutação só nas linhas mudadas (KAN-474)

O `scripts/mutacao-do-diff.mjs` corre o Stryker só nas linhas que mudaram desde um commit e sai com 1 enquanto houver um sobrevivente por explicar. Aceita-se um com a razão escrita num ficheiro; o que o identifica é o texto da linha e o estrago, e não o número, que muda com a primeira linha nova mais acima. O estrago que só apaga uma frase do ecrã conta-se mas não se lista. Por cada estrago correm só os testes que passam nessa linha: o Stryker escolhe ao ficheiro, e um de 48 testes corria inteiro 660 vezes. O `--parte i/n` corta o trabalho em blocos, sempre entre funções, para não prender a máquina.

## 2027-01-01 · A mutação corre todas as semanas, à parte (KAN-473)

O `mutacao.yml` mede cinco grupos ao domingo, no dev, e compara com a semana anterior, que vem do artefacto da última corrida. Falha com uma descida de meio ponto ou mais, com um grupo abaixo do limiar e com um grupo por medir; a falha é o aviso. Cada grupo corre só os testes que importam os módulos dele: a bateria inteira por estrago levaria dias. O `stryker.config.json` saiu, para não haver duas listas do que se mede.

## 2027-01-01 · Os erros de produção chegam ao dev pela base da equipa (KAN-507)

- O dev não lê a base da produção, nem a produção a do dev. A produção escreve na base da equipa uma linha por erro, com o id do pedido: a assinatura guardada na produção traz o começo da mensagem por limpar.
- O que o dev muda fica escrito como pedido. Quem muda o erro é a produção, na ocorrência seguinte ou à hora certa, com quem pediu na auditoria dela. Se o erro mudou de estado na produção depois do pedido, vale a produção. Se voltou a acontecer depois de dado como concluído, reabre e avisa.
- A limpeza tira a mais, e não a menos: uma palavra com maiúscula que não esteja na lista das técnicas (`worker/src/lib/erros-de-producao.js:PALAVRAS_TECNICAS`) sai como «(nome)». O que não se apanha é um nome todo em minúsculas e sem aspas.
- Uma linha sai 90 dias depois de o erro ficar concluído.

## 2027-01-01 · O quadro não vai à produção, só o ponto de cada cartão (KAN-504)

Vão para a base da equipa o número, a coluna e o id do pedido de cada cartão, e nada do que está escrito nele. O dev escreve depois de cada mudança e à hora certa, porque o `scripts/kanban.mjs` move cartões sem passar pelo worker. Uma linha sai 180 dias depois de o cartão chegar a Produção, e logo se for removido.

## 2027-01-01 · O bot confere o ambiente antes de tudo (KAN-508)

A regra está no `worker/src/discord.js:encaminhar`, antes de qualquer comando, botão ou menu, e não em cada um: um comando novo nasce fechado. Um acesso dado à mão pelo /access não passa por cima dela.

## 2027-01-01 · A faixa de incidente vive no servidor da app, com um prazo obrigatório (KAN-526)

- O prazo é obrigatório e tem um máximo de sete dias: uma faixa esquecida deixa de se ler.
- Há um incidente de cada vez. Duas faixas no topo de um telemóvel empurravam tudo para baixo.
- Lê-se com momentos que já existem, e nunca mais de uma vez em cada cinco minutos com a app aberta: um relógio próprio custava um pedido por minuto a cada aparelho.
- Com o servidor em baixo, a faixa mostra-se a quem já a tinha recebido, até à hora dela. Não chega a quem ainda não a tinha, e não se pode ligar, mudar nem desligar, porque o back office vive no mesmo servidor e na mesma base. Cobrir esse caso pedia uma página fora do servidor, que ficou fora do cartão.
- Liga-a quem é master ou admin, os mesmos que abrem a Operação.

## 2027-01-01 · Os avisos da equipa saem do worker, sem serviço pelo meio (KAN-513)

- Web Push com o WebCrypto do worker: nenhuma dependência nova, e quem entrega (Google, Apple, Mozilla, Microsoft) só vê bytes cifrados.
- O cargo confere-se em cada envio, e não quando se liga o aparelho. Quem muda de cargo deixa de receber na hora. A regra é a das listas, `worker/src/lib/papeis.js:vePedido`.
- As 8 horas da sessão não desligam o aparelho: um aviso que só chega com o back office aberto não serve. O «Sair», uma sessão fechada pelo servidor, a chave removida e o membro removido desligam.
- O email é um recurso de quem não recebeu no aparelho. Um por tipo e por hora, e os seguintes juntam-se num só.

## 2027-01-01 · O que se apaga esvazia-se, e a linha fica (KAN-595)

Aos 30 dias sai o conteúdo, e não a linha. Sem o id e o `deleted = 1`, o servidor deixava de saber que aquilo se apagou, e um telemóvel que estivesse sem rede voltava a criá-lo ao mandar o que tinha por enviar.

## 2027-01-01 · Só a pessoa ganha prazo ao reabrir um pedido sobre os dados (KAN-525)

Quando é a equipa a reabrir, o prazo antigo fica: senão bastava fechar e reabrir um pedido para ter mais um mês.

## 2027-01-02 · O .zip da cópia monta-se no aparelho (KAN-603)

No servidor custava memória e tempo do worker, e ficava lá mais uma cópia de tudo. No aparelho, nada novo fica guardado, e o que a pessoa já lá tem nem desce. A decisão é do Martinho.

- O .zip não comprime. As fotografias e os PDF já vêm comprimidos, e assim cada anexo entra como está, sem passar pela memória da página.
- Um registo mais recente do que a cópia fica como está, também nos anexos. Trazer uma fotografia que a pessoa apagou de propósito desfazia o que ela fez.
- O pormenor das ações não vai na cópia que a equipa envia, porque leva nomes e quotas de outras pessoas. A linha diz `temPormenor`.
- As casas em que a pessoa só colabora também não vão nessa cópia: levavam o nome e o NIF dos inquilinos de outro dono. A cópia que a app faz já as deixava de fora.
- Os passos do rasto são escritos em JSON pela base, e não pelo worker. Com 20 000, montá-los no worker gastava mais de 100 ms de processador, e o plano gratuito dá 10 por pedido.
