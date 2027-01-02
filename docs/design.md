# Regras de design

Como a app se veste e como se comporta. Não é um manual de gosto: cada
regra aqui esteve primeiro no código, com a razão ao lado, e diz onde
está. Quando fizeres um ecrã novo, lê isto antes de inventar um botão.

Aqui ficam as regras vivas, escritas no presente. A história delas — os
post-mortems, as medições, as decisões de produto e as correções de
correções — vive no diário, por data (docs/decisoes.md). Quando uma regra
muda, muda aqui, e o que custou a mudá-la vai para o diário com a data; uma
dívida que fecha sai da lista no mesmo commit.

As citações são ficheiro:símbolo, nunca ficheiro:linha, porque as linhas
apodrecem a cada commit: no JavaScript o nome da função ou da constante
(componentes.js:sel, tema.js:PAL_LIGHT); no CSS da app, que vive em
web/estilos.css, o seletor, a variável, a animação ou a @media, sem espaços
(estilos.css:.btn.primary, estilos.css:--rapido); em web/index.html o id ou a
tag (index.html:#toast, index.html:<script src="app/prazos.js">). Um teste em
testes/docs.test.js confirma que cada citação aponta para código que
existe, aqui, no diário e nas armadilhas. anexos.js há em web/app e em
web/cloud, por isso leva sempre o caminho completo; o código do worker cita-se
com o caminho inteiro (worker/src/lib/servicos.js:SERVICOS).

Índice:

- Tokens: as cores e o papel de cada uma
- Tema escuro e a regra do color-scheme
- Tipografia
- Espaçamento, raios e sombras
- Movimento
- Componentes da casa, e quando usar cada um
- O motor das listas
- As famílias dos pontos de interação
- Padrões de página
- A Visão geral
- A jornada da vista geral
- A apresentação
- Um gráfico lê-se com o dedo
- Uma tabela só quando diz o que o gráfico não diz
- Uma comparação diz de que números fala
- Um número que chega a contar
- O que a app diz sobre o que guardou
- Uma porta, e nenhum beco
- Um aviso não tapa o que se pede para carregar
- Tocar num registo é lê-lo
- As tarefas de um imóvel ou de um contrato
- Um contrato tem três estados
- A renovação, a oposição e os avisos da lei
- A Avaliação e as Projeções
- A Declaração resume, não declara
- As regras do IRS têm uma versão por ano
- O que o contrato diz ao IRS para lá das datas
- A Declaração sabe a tua situação
- As categorias que o IRS lê
- A importação do Splitwise lança o custo dos donos
- Segurar não é selecionar
- Entrar na seleção é como nas Casas
- A fita da barra de baixo
- A renda planeada e as rendas já lançadas
- A data de compra é o chão das datas da casa
- Os Contratos
- As Pessoas e as Visitas
- Os Movimentos
- Os Planeados, os Créditos e a Agenda
- As datas leem-se como se escrevem em Portugal
- Um modal está acima de toda a navegação
- O hambúrguer só existe onde há gaveta
- Um portão por cima de tudo não mostra avisos
- O email confirma-se em 7 dias
- Na APK, o Google entra pela escolha de conta do Android
- Na APK, as Definições dizem a versão da app
- Na APK, as notificações no telemóvel
- O service worker e a versão
- A app não afirma nem decide antes de saber
- A sincronização: o que é daqui e o que é do servidor
- A cópia dos dados pode levar os anexos
- Repor uma cópia com sessão não apaga o que é dos outros
- As Definições
- Grupos partilhados
- Os colaboradores
- Os formulários dizem o que é obrigatório, o que é opcional e dão exemplos
- Um movimento de vários imóveis parte-se por imóvel
- O capital em dívida deriva-se
- Navegação
- Fora da app: a montra, os emails e o back office
- O servidor MCP e a página /assistentes
- A app em serviços
- Os tickets de QA
- O kanban da equipa
- Os objetivos e os roadmaps
- O rasto das pessoas
- A CSP sem «unsafe-inline»
- Os eventos declaram-se, e uma ação é uma gramática
- Os estilos vivem na folha, e nunca no HTML
- Escrita
- Números e datas
- Toque e acessibilidade
- O que não se faz
- Dívidas de design conhecidas

## Tokens: as cores e o papel de cada uma
Todas as cores vivem em variáveis: o claro no :root (estilos.css::root) e o
escuro no :root.dark (estilos.css::root.dark). Um hex fora daí só com um
comentário ao lado a dizer porquê. A paleta é a do canvas de 2026-10 (o
Claude Design «Rendorium — app»): fundo frio, cartões brancos com contorno,
cobalto para a ação, azul-noite na barra lateral. Claro → escuro, e o papel
de cada uma:

--bg #f2f3f6 → #0b111e é o fundo da página. --card #ffffff → #141c2c é o
cartão, a janela e a barra de baixo; --field, igual, os campos. --chip
#f6f7f9 → #1a2335 é a superfície 2: os selos cinzentos, o hover das opções
dos menus e o trilho do segmentado; --tint, igual, o hover dos cartões
tocáveis. --press #e9ecf2 → #253049 é o premido (nunca igual ao hover).
--ink #121826 → #e9edf5 é o texto; --muted #4f586b → #aeb7c9 o secundário
(rótulos, hints, .small); --faint #687083 → #8c96ab (estilos.css:--faint) o
terciário: os placeholders, as setas que dizem «abre», os rótulos inativos
da barra de baixo. --line #e2e5eb → #253049 são os contornos e --line2
#cdd2db → #33405c o contorno dos controlos (botões, campos, chips).

--accent #2952d9 → #7c9bff é o cobalto da AÇÃO: o botão primário
(estilos.css:.btn.primary), o ativo da barra de baixo, o chip ligado, o
foco, as ligações. Já não é o positivo: o dinheiro tem as suas cores.
--accent-ink #ffffff → #0b111e é o texto sobre ele; --accent-soft #e9eefc
→ #1e2a4d o fundo suave (o chip ligado, o selo «por
confirmar», os ícones das dobras); --accent-text #1d3fb0 → #b5c6ff
(estilos.css:--accent-text) o cobalto de texto sobre o suave;
--accent-press e --accent-fundo o premido e o carregado do primário.

O dinheiro tem três cores, que diferem também em luminosidade e não só em
tom (quem não distingue o verde do laranja distingue o claro do escuro):
--in #16775a → #4cc79a é o que entra — a receita, o positivo, o «em
vigor», o «em dia» (estilos.css:--in); --out #bd420c → #ff9a62 é o que sai
— a despesa e todo o dinheiro negativo (estilos.css:--out); --loan #6845c2
→ #b49bff é a prestação, o crédito e o automático (estilos.css:--loan); cada
uma com o seu -soft para os fundos. --warn #8f5600 → #f2c25a é o aviso (o
prazo breve, o vago) e --danger #b42318 → #ff8a80 o PERIGO — o atraso, o
erro, o que destrói —, com --danger-ink e --danger-press para o botão
vermelho cheio. O vermelho deixou de ser o negativo: uma despesa a vermelho
lia-se como um erro.

--side #0e1830 → #070c17 é a barra lateral azul-noite (estilos.css:aside),
com --side-ink (o ativo, branco), --side-text (os itens), --side-muted (os
títulos dos grupos), --side-hover, --side-on e --side-line só para ela;
--cnt e --cnt-ink são o crachá quente da barra. --marca (estilos.css:--marca)
é o cobalto da marca, igual nos dois temas, e é também o fundo dos ícones da
app; as cores da janela do Android (bg, surface, bg_night e surface_night do
android/app/src/main/res/values/colors.xml) são o --bg e o --card do claro e
do escuro, e o testes/app-dev-android.test.js lê-as do estilos.css: mudar a
paleta parte o teste até o Android a seguir. --toast, --toast-ink e
--toast-btn são o aviso de baixo (estilos.css:--toast), escuro no claro e
claro no escuro, para se destacar do fundo nos dois. --veu (estilos.css:--veu)
é o véu da gaveta e das janelas. --blur é o fundo translúcido do cabeçalho e
da barra de baixo (estilos.css:header.top, estilos.css:.tabbar) — vidro com
blur(12px) saturate(140%), a saturação para as cores de baixo atravessarem
vivas, e o prefixo -webkit- porque o iOS antigo só lê esse. A risca de baixo
do cabeçalho nasce transparente e só se acende com a página rolada
(estilos.css:body.rolada, posta pelo ouvinte de scroll do toTop em
componentes.js). --shadow (0 16px 40px rgba(16,24,40,.16) → 0 24px 60px
rgba(0,0,0,.6)) é a sombra dos menus e das janelas. --track, --rail 264px e
os --inset-* da área segura fecham a lista.

As semânticas são classes: .pos (verde), .neg (laranja, o dinheiro que sai),
.amber (aviso), .perigo (vermelho: «em atraso», «faltam N €») e .prest
(roxo) (estilos.css:.pos, estilos.css:.perigo). Os selos são .badge e as
variantes .grey, .amber, .red, .in, .out e .loan (estilos.css:.badge): os
pares passam 4,5:1 a 12px nos dois temas (medido na prova da fundação), e
os hex com licença que o .badge.amber e o .badge.red tinham saíram. Os
exemplos de hex fora dos tokens com licença são hoje a marca (o branco da
casa, estilos.css:.marca), o verde e o laranja do escuro nas setas do
Fluxo de caixa da Visão geral, que é azul-noite nos dois temas
(estilos.css:.vg-kpi.cf), e as cores do mosaico no claro.

Uma capa sem fotografia leva o mosaico do canvas — arcos em cantos opostos e
um ponto, num quadrado de 28px — numa de quatro cores, cobalto, âmbar, verde
e ardósia, escolhida pelo imóvel de forma estável: um FNV-1a do id, pelos
bits de cima (lista-imoveis.js:imvMosaico). O mosaico é um componente da
casa, e não dos Imóveis (ver «Componentes da casa»): estilos.css:.mosaico e
os tons estilos.css:.mosaico-t1 a .mosaico-t3, e o azul-noite
estilos.css:.mosaico-noite. Os hex do claro são os do canvas e
vivem só aí, com comentário; no escuro saem dos tokens suaves e de cor. A
etiqueta por cima de uma fotografia («3 fotos», «capa») é escura nos dois
temas, porque assenta numa imagem e não no fundo do tema
(estilos.css:.imv-nfotos).

Os gráficos têm paleta própria. PAL_LIGHT e PAL_DARK (tema.js:PAL_LIGHT,
tema.js:PAL_DARK) são a paleta CATEGÓRICA — as sete cores do canvas
(cobalto, laranja, verde, roxo, mostarda, petróleo, ardósia) e mais cinco
com a mesma luminosidade —, trocadas dentro do próprio array PAL pelo
applyTheme (tema.js:applyTheme), para quem guardou referência ver as cores
novas. As séries com PAPEL vêm de tema.js:COR_SERIE (receita, despesa,
prestacao, divida, cashflow), trocado da mesma maneira: um gráfico nunca
escreve a cor de uma série à mão. A cor da barra do sistema é #0e1830 no
claro e #0b111e no escuro (index.html:#metaTheme, escrito no mesmo
applyTheme), e o manifesto diz o mesmo.

## Tema escuro e a regra do color-scheme
O tema é 'light', 'dark' ou 'auto' (tema.js:isDark) e aplica-se com
a classe .dark no <html> (tema.js:applyTheme). Tudo o que depende do
tema segue os tokens; o código não pergunta o tema.

O meta color-scheme e a propriedade no :root dizem ambos «light dark»
(index.html:<meta name="color-scheme">, estilos.css::root). Declarar só
«light» faz o WebKit e o WebView do Android responder
prefers-color-scheme:light mesmo com o aparelho em escuro, e o automático
fica preso no claro. Só uma escolha explícita estreita o esquema
(tema.js:applyTheme, a nota sobre o modo automático).

No claro escreve-se «only light», não «light»: é o opt-out do «tema escuro
para sites» do Chrome Android, que escurecia à força o modo claro (a nota
seguinte, no mesmo applyTheme).

A MediaQueryList do sistema cria-se uma vez e guarda-se
(tema.js:mq). Registar o ouvinte numa criada de fresco deixa-a sem
referências, e há motores que a recolhem e param de avisar. O Safari só
ganhou addEventListener na versão 14, por isso fica o addListener de
recurso (a IIFE que fecha web/app/tema.js, a seguir a
tema.js:setTheme).

O Samsung Internet, com o telemóvel em escuro, responde
prefers-color-scheme:light e escurece a página à força (o «modo escuro»
dele), sem olhar ao color-scheme — nem ao «only light». Com o tema em
Automático a app pinta o claro e o browser inverte-lhe a luz: os fundos
claros passam a escuros, e duas superfícies que só diferem na luz (um realce
branco sobre uma pista quase branca) caem em dois pretos iguais. O que
sobrevive a esse filtro é a cor da frente: o texto e as bordas mudam de luz
mas ficam do lado contrário ao fundo. Por isso um estado (a escolha acesa)
diz-se com uma borda ou um contorno no --accent, e não só com um fundo de
outra luz; e uma sombra por dentro (inset) não serve, porque o filtro não
lhe toca (estilos.css, a secção ajustes-v40d 1.1). A app não sabe se o
browser a está a escurecer — o getComputedStyle continua a dizer as cores
claras, porque o filtro é da pintura.

Na linha do Tema das Definições, só no Samsung Internet (o UA tem
«SamsungBrowser») e só com o tema em Automático, uma nota diz onde se muda:
Samsung Internet → Definições → Labs → Usar o tema escuro do site, e aí o
Automático passa a seguir o telemóvel; ou o Escuro da app
(definicoes.js:linhaDoTema, definicoes.js:notaDoSamsung,
definicoes.js:eSamsungInternet). A nota liga-se ao segmentado por
aria-describedby.

A prova do escurecimento forçado corre no Chromium com
`--blink-settings=forceDarkModeEnabled=true` (o
`--enable-features=WebContentsForceDark` sozinho não faz nada no headless
shell, que não tem a camada do Chrome que o passa ao Blink), e o contraste
mede-se nos pixeis da captura (.unlazy/ajustes-v40d/prova-contraste.mjs).

## Tipografia
Duas letras, auto-alojadas em web/fonts/ (a CSP só deixa font-src 'self'): a
Geist no texto e a Bricolage Grotesque nos títulos e nos valores grandes,
variáveis (um ficheiro dá todos os pesos; a Bricolage traz também o eixo
ótico, que a abre nos tamanhos grandes), só com o latino — o português cabe
todo nele, com o espaço fino U+202F do dinheiro e o − tipográfico; o resto
cai na letra do sistema pelo unicode-range. As licenças (OFL) vivem ao lado.
Declaram-se com @font-face e font-display:swap (o texto aparece logo na
letra do sistema e troca quando a nossa chega: nunca há texto invisível),
pedem-se já no index.html (index.html:<link rel="preload">) e guardam-se na
concha do service worker (sw.js:SHELL), para a app abrir offline com a sua
cara. As pilhas são tokens: --letra e --letra-titulo (estilos.css:--letra,
estilos.css:--letra-titulo), com o sistema a seguir à nossa. As páginas que o
worker escreve declaram as mesmas duas (ver «Fora da app»).

O corpo é Geist a 15px com entrelinha de 1.45 e antialiasing em tons de
cinzento (estilos.css:body). h1, h2, h3 e a classe .disp são Bricolage a 650
e −0.015em (estilos.css:.disp): o título da página tem 32px no computador e
22 no telemóvel (estilos.css:header.top), o título da janela 20
(estilos.css:.sheet, o .head h2), o valor do KPI 28 e 21 no telemóvel
(estilos.css:.kpi, o .value). Os números alinham em tabular-nums nos
valores, nas tabelas e nas estatísticas (estilos.css:.value, a regra
partilhada com .table td, .stat b e .num), para as colunas não dançarem.

O resto da escala: o rótulo do campo é tinta a 14px e 600, por cima do
campo (estilos.css:label); o campo 15 (estilos.css:input); .small e .hint 13
em muted (estilos.css:.small, estilos.css:.hint); o .section-title e o .lbl
12px a 600, maiúsculas por CSS e .06em (estilos.css:.section-title); o
rótulo do KPI 13.5 a 600, sem maiúsculas, com a bolinha da cor ao lado; o
cabeçalho da tabela 12 a 600, sem maiúsculas (estilos.css:.table); o selo
12 a 600 (estilos.css:.badge); o botão 15 a 600 e o .btn.sm 14
(estilos.css:.btn, estilos.css:.btn.sm); o toast 14.5 (estilos.css:.toast);
a barra de baixo 11.5 a 600 (estilos.css:.tabbar, o a); os títulos dos grupos
da barra lateral 11.5 em maiúsculas (estilos.css:.navsec-tit).

Os pesos têm papel: 400 o que se escreve, 500 os itens, 600 os botões, os
rótulos e os títulos de lista, 650 os títulos e os valores na Bricolage, 700
o que tem de saltar (crachás, iniciais). Maiúsculas só por CSS (rótulos de
secção, títulos dos grupos), nunca escritas no texto.

## Espaçamento, raios e sombras
A página tem 24px em cima e clamp(16px,3vw,36px) aos lados, com 1240px de
largura máxima (estilos.css:.wrap), e o cabeçalho tem os mesmos lados; no
telemóvel 4 e 16 (a mesma .wrap dentro de estilos.css:@media(max-width:900px)),
porque o cabeçalho já dá o ar de cima.
O cartão tem 18px de enchimento, e 14 abaixo de 520px (estilos.css:.card).

Grelhas: estilos.css:.grid com gap 14 (10 no telemóvel) e colunas de 158px
para os KPIs; estilos.css:.cols com gap 14 e colunas de 290px para os
cartões de gráfico; estilos.css:.list com gap 11; estilos.css:.form com gap
13; estilos.css:.row e estilos.css:.row3 com gap 11, que empilham abaixo de
520px, salvo o intervalo De/Até, que se lê lado a lado
(estilos.css:.row.lado-a-lado), e o Início e o Fim da visita, em duas
colunas iguais que enchem a linha (estilos.css:.vis-par). A
estilos.css:.toolbar tem gap 10. O
estilos.css:.section-title leva 24px por cima e 10 por baixo. Um estado vazio
não se cola aos KPIs que o antecedem (estilos.css:.grid+.empty).

Os raios seguem a hierarquia da peça: 20px a janela (estilos.css:.sheet; 20
20 0 0 na folha de baixo, com a pega de 36×4 ao cimo — a mesma .sheet dentro
de estilos.css:@media(max-width:520px)), 16 o cartão, a secção de um
formulário (estilos.css:.sect) e o + da barra de baixo (estilos.css:.tabmais),
14 o vazio, a dobra, o addbox, os menus e o toast (estilos.css:.empty,
estilos.css:.fold-head, estilos.css:.addbox, estilos.css:.selpop,
estilos.css:.menupop, estilos.css:.toast), 12 os botões, os campos e as
opções .opt (estilos.css:.btn, estilos.css:input, estilos.css:.opt), o trilho
do segmentado (estilos.css:.segm) e os dias do calendário, sem contorno
(estilos.css:.calday), 10 o .btn.sm, as opções dos menus e os itens da barra
lateral (estilos.css:.btn.sm, estilos.css:.selopt, estilos.css:nav), 9 a
opção do segmentado, 6 o selo — retangular, deixou de ser pílula
(estilos.css:.badge) —, 999 os chips, as etiquetas e os crachás, e redondo o
avatar (estilos.css:.avatar).

O avatar de uma conta leva a foto de perfil por cima das iniciais, que ficam
sempre por baixo: sem foto, sem rede ou enquanto ela chega, vê-se o de sempre,
sem anel de espera (KAN-565). Escreve-se só com componentes.js:avatarDentro, que
recebe o nome e o id da conta; o cartão «O meu perfil» das Definições, que tem um
ícone, usa o componentes.js:avatarFoto. A imagem é decorativa (alt vazio), porque
o nome se lê ao lado. Ficam sempre com iniciais os inquilinos, as pessoas sem
conta, os convites, os pedidos, as ligações por aceitar e as apresentações. Em
«O meu perfil» a foto está no topo e muda logo que se escolhe, sem esperar pelo
«Guardar» da ficha (utilizadores.js:perfilFotoHtml): é da conta, e não um campo
do formulário, e por isso fechar a janela não pergunta por ela. Os erros leem-se
por baixo dos botões.

Só flutua o que sobe: --shadow nos menus e na janela (estilos.css:.selpop,
estilos.css:.menupop, estilos.css:.sheet); 0 10px 30px no toast; 0 4px 12px
no + da barra de baixo, na cor de destaque do tema translúcida (um color-mix
com o --accent, e não o cobalto do claro escrito à mão), que encolhe ao
carregar (estilos.css:.tabmais); 8px 0 32px na gaveta aberta do telemóvel
(estilos.css:aside); 0 16px 38px .30 no painel de filtros
(estilos.css:.fpanel>.card); a barra pegajosa deixa uma sombra só por baixo
(estilos.css:.toolbar.stick). Os cartões não têm sombra, têm contorno
(estilos.css:.card), e o que se toca não se marca com uma borda colorida à
esquerda: o risco do .card.tap saiu com a linguagem de 2026-10.

As camadas (z-index): 15 o menu de escolha (estilos.css:.selpop), 20 o
cabeçalho (estilos.css:header.top), 25 a barra pegajosa
(estilos.css:.toolbar.stick), 30 o menu de ações (estilos.css:.menupop), 40
a barra de baixo (estilos.css:.tabbar), 45 e 46 o painel de filtros
(estilos.css:.fpanel, estilos.css:.fwrap), 57 o «topo» (estilos.css:.totop),
59 o cartão do tutorial
(cloud/guia.js:#cwGuia), 61 o véu da gaveta (estilos.css:.scrim), 62
a gaveta (estilos.css:aside), 70 a janela (estilos.css:.modal), 71 o mesmo
cartão do tutorial quando há uma janela aberta
(cloud/guia.js:.sobre-janela), 90 o toast (estilos.css:.toast), 95 a dica dos
gráficos (estilos.css:.tip). Acima de tudo vivem os portões de ecrã inteiro
(ver «Um portão por cima de tudo não mostra avisos»): 195 o aviso prático
(cloud/ajuda.js:#cwLegal), 196 os termos novos (cloud/ajuda.js:#cwTerms), 197
a janela que se abre por cima deles (estilos.css:.modal.sobre-portao), 198
o ecrã «Confirma o teu email» (estilos.css:.email-portao), 199 a janela
que se abre por cima dele e a que abrir por cima dessa
(estilos.css:.modal.sobre-email), 200 a
entrada (cloud/entrada.js:#cwAuth), 210 um documento legal aberto
(cloud/ajuda.js:#cwDoc), 230 a reposição da palavra-passe
(cloud/entrada.js:#cwRepor), 235 a versão velha demais
(novidades.js:gateAtualizar) e 240 o progresso da atualização
(cloud/novidades.js:#cwUpd2).

A janela está acima da navegação de propósito, e é a partir dela que se
escolhe um número novo: o que tiver de aparecer por cima de uma janela aberta
fica acima de 70, e o resto abaixo. Esta lista é o sítio onde se vai buscar
esse número — quando ela mente, o erro sai daqui. Foi o que aconteceu ao
cartão do tutorial: o 61 dele foi escolhido contra um 60 que já não era
verdade.

## Movimento
Três durações: --rapido .12s para o que responde ao dedo, --medio .2s para
o que aparece e desaparece, --lento .34s para o que atravessa distância —
a folha da janela (estilos.css:--rapido). Um tempo escrito à mão numa regra
nova é uma decisão que ninguém tomou.

E quatro curvas, sendo que a escolha entre as duas de entrada é pela
DISTÂNCIA percorrida, e não pelo gosto. A --curva é um estalido: medida no
browser, faz 83% do caminho em 30% do tempo. Num botão que encolhe 3% é
exatamente o que se quer — a reação tem de parecer imediata. Numa folha
que sobe o ecrã inteiro em 260ms, quer dizer 83% da altura nos primeiros
78ms: a janela teleporta-se e passa o resto do tempo a assentar os últimos
4%. Foi o que nos disseram a usar a app — «nem se percebe que deslizou» —
e foi também porque os gráficos «apareciam» em vez de se desenharem. A
--curva-entra faz 64% em 30% e é a de quem percorre caminho: a folha, a
gaveta, as barras a crescer, o conteúdo de uma dobra (estilos.css:--curva-entra).
A --curva-sai faz o inverso das duas e serve o que se fecha
(estilos.css:--curva-sai). Na dúvida: se o que se move percorre mais do que
uns poucos pixeis, é a --curva-entra.

A quarta, a --curva-fita (estilos.css:--curva-fita), é das duas fitas — a dos
separadores e a das listas —, em que o que sai e o que entra viajam
agarrados: parte do sítio, ganha velocidade e chega devagar. A --curva-entra
arranca à velocidade máxima, e numa fita que estava parada isso lê-se como um
empurrão. É uma curva só para os dois painéis, de propósito: com curvas
diferentes abria-se uma fenda entre eles a meio do caminho.

A escolha entre transition e animation não é de gosto: é a arquitetura da
app. O render() troca o #view.innerHTML inteiro (vistas.js:render), o
openModal reconstrói a janela a cada escolha (componentes.js:openModal) e
o modalLayer nasce já com a classe .open (componentes.js:modalLayer) —
quase tudo o que muda de estado é um nó NOVO, e uma transition não tem
valor antigo de onde partir. Por isso as entradas escrevem-se em
@keyframes: a folha e o véu da janela (estilos.css:folhaEntra,
estilos.css:veuEntra), a folha que sobe abaixo dos 520px
(estilos.css:folhaSobe), os menus (estilos.css:popEntra), o «porquê» do KPI
(estilos.css:explEntra, e vistas.js:kpi, que o escreve solto dentro do
.expl), o conteúdo de uma dobra (estilos.css:foldEntra), os crachás de
contagem, que o buildNav e o buildTabbar recriam (estilos.css:selo;
navegacao.js:buildNav, navegacao.js:buildTabbar) e as barras e arcos dos
gráficos (estilos.css:gbar, estilos.css:ghbar, estilos.css:gdonut, postos
pelo graficos.js:cBars, graficos.js:cHBars e graficos.js:cDonut).

A transition fica para os poucos sítios onde a classe troca num nó vivo:
o dia escolhido do calendário (calendario.js:calSel troca o .on sem
redesenhar a grelha), as secções da gaveta e o cartão «Por confirmar» da
Agenda, que dobram num nó vivo, e tudo o que reage ao dedo, que é reação e
não entrada.

E uma entrada precisa sempre de um portão, porque «nó novo» não quer
dizer «alguém pediu». O render corre sempre que a app adota um estado novo
do servidor — a leitura de fundo é de três em três minutos, e repinta quando
alguma coisa mudou (cloud/nucleo.js:applyState) — e a cada gesto que só
mexe num cartão. Sem portão, os gráficos redesenhavam-se e os crachás
saltavam sozinhos a meio de uma leitura. São três portões, um por natureza de entrada:
os gráficos animam-se só quando foi uma navegação a pedir a pintura
(vistas.js:render põe a marca, navegacao.js:go e navegacao.js:goSet
ligam-na); o crachá pulsa só quando o número muda desde a última vez
(navegacao.js:cntNovo); a dobra entra só quando foi um toque a abri-la
(componentes.js:toggleFold). A folha da janela e os menus não precisam de
portão: só nascem quando alguém os abre.

O escalonamento das formas de um gráfico escreve-se em cada forma, onde
o índice se sabe (graficos.js:atrasoEntrada): em SVG as barras são irmãs
dos elementos do eixo, e um :nth-child conta-os a eles também. São seis
degraus de 30ms e depois pára — com mais, um gráfico de doze barras
demora mais a desenhar-se do que a ser lido.

Fechar uma janela troca-lhe o .open pelo .sai e tira o nó no fim da saída
(componentes.js:fecharComSaida); largada por um arrasto, a saída parte de
onde o dedo a deixou (componentes.js:folhaFecha).

Quando alguma coisa sai de UMA LISTA, a saída é metade do
que se está a dizer. Confirmar um planeado fazia o cartão desaparecer e as
linhas de baixo aparecerem mais acima — não porque tenham subido, mas
porque são nós novos que nasceram noutro sítio. Nada se moveu, e por isso
nada se via mover. O vistas.js:render mede onde cada peça está antes de
repintar e, depois, desliza as que mudaram de lugar, faz entrar as que
chegaram e desvanecer as que saíram (continuidade.js:medirContinuidade e
continuidade.js:aplicarContinuidade) — o nó que saiu não é clonado, é o
próprio, que continua vivo depois de o documento o deitar fora.

É o render que o faz, e não cada sítio a pedir: quando isto estava ligado a
três chamadas escolhidas à mão, todas as outras listas — inquilinos,
movimentos, visitas — continuavam a trocar de golpe, e ninguém tinha por
onde dar por isso. Quem repinta não se pode ter de lembrar.

Uma chave, um dono. O data-lp é do TOQUE LONGO e o data-fk é da
continuidade; uma linha que quer os dois põe os dois. Aceitar o data-lp
aqui pareceu economia e não era: os blocos da visão geral tinham-no então,
para o modo de edição, e passaram a deslizar sozinhos — 606px, medidos. Sem
chave, uma peça é só «mais uma».

Duas coisas que esta técnica não perdoa, e que custaram as duas um defeito
que só se viu a usar. A primeira: as posições contam-se a partir do
DOCUMENTO e não da janela (continuidade.js:ondeEsta). O
getBoundingClientRect conta a partir do canto do ecrã, e qualquer scroll
entre a medição e a aplicação vira um deslocamento que nunca aconteceu —
há um mesmo no meio, porque o navegacao.js:go faz scrollTo(0,0) depois do
render e antes da microtarefa. Medido: tocar no separador em que já se
está, com a página a 600, punha os blocos da visão geral a deslizar 606px
sem nada ter mudado.

A segunda: estar à vista decide o que vale a pena ANIMAR, nunca o que
EXISTE (continuidade.js:porPerto). Quando decidia as duas coisas, uma peça
fora da janela parecia ter chegado agora — entrava a desvanecer — ou ter
saído do ecrã, e ficava um fantasma fixo por cima do conteúdo. Existir é
uma pergunta ao documento.

Três limites que a regra tem de respeitar, e que são a razão de ela não ser
um simples embrulho: só dentro do MESMO ecrã, porque mudar de separador
troca tudo o que lá está e animar isso seria uma revoada; só o que está à
vista, com um ecrã de folga, porque animar quatrocentas linhas que ninguém
vê é trabalho para ninguém ver; e a aplicação fica para uma microtarefa,
porque o render é embrulhado quatro vezes pela camada da nuvem e são esses
embrulhos que acrescentam as caixas da seleção — medir antes deles seria
medir posições que ainda vão mudar.

Onde não há peças a acompanhar mas há uma direção — o mês seguinte do
calendário, entrar numa categoria do gráfico — usa-se o
continuidade.js:deslizarEntre, e o deslocamento é a largura INTEIRA, não uma
fração dela. A diferença não é de grau: um cartão que desvanece diz
«trocou», dois cartões a correrem juntos a largura toda dizem «andei para o
lado», que é o que um mês seguinte é. A meio caminho lê-se como um
estremeção — foi assim que ficou à primeira, e não passou no uso.

A largura inteira obriga a recortar, senão o que sai atravessa o resto da
página a caminho da margem: os dois correm dentro de uma caixa do tamanho
exato do sítio (continuidade.js:correrAFita). E não se vira a página para a mesma página: se o que entrou é igual
ao que saiu, houve uma repintura mas não houve troca, e uma fita a correr
para mostrar o mesmo lê-se como a app a fazer um gesto que ninguém pediu.
O que entra é um clone e o
verdadeiro fica no lugar, invisível, até a fita acabar — mexer na árvore
viva a meio de uma animação deixava-a a meio se chegasse uma repintura. E
tudo o que entra na caixa perde os ids: durante esses 340ms o nó antigo
ainda está no documento, e um getElementById que passasse por ali podia
apanhar o que já saiu (continuidade.js:semIds).

Estas animações são feitas pela API do JavaScript, e o
estilos.css:@media(prefers-reduced-motion:reduce) NÃO as apanha: cada uma
pergunta primeiro pelo continuidade.js:semMovimento. E nenhuma delas pode
ficar com a repintura — se não puder animar, chama e sai da frente
(testes/continuidade.test.js).

O que se toca afunda-se: sempre :active e nunca :hover, que no iOS fica
preso depois do toque, e num telemóvel é o único sinal que existe entre o
dedo e o resultado. E o premido tem cor PRÓPRIA — o estilos.css:--press,
mais fundo do que o --chip de passar por cima. Não é preciosismo: quando
as duas coincidiam, com rato o ponteiro ficava em cima depois do clique, o
:hover mantinha a cor, e o toque seguinte não mudava nada. A app parecia
deixar de responder à segunda vez. A régua é a superfície: scale(.97) nos botões, opções
e separadores, .98 no que é grande (estilos.css:.addbox, a dobra, a
legenda), .99 no cartão (estilos.css:.card.tap). Quem já usa o transform
para se colocar leva o scale a seguir ao que lá está, senão salta do
sítio (estilos.css:.totop:active). O fundo premido é o --chip, e só onde
há fundo neutro para escurecer: quem está ativo fica com o seu, o
primário escurece para --accent-press e a gaveta tem paleta própria
(estilos.css:.btn.primary:active).

O realce de passar por cima só existe com rato: todo o :hover vive num
estilos.css:@media(hover:hover) and (pointer:fine) — os botões, os cartões
tocáveis, as opções dos menus e dos seletores, os chips, as etiquetas, os
itens da barra lateral e da barra de baixo, os dias do calendário
(estilos.css:.calday), a barra azul-noite da seleção. Fora dele, no dedo, o
:hover fica preso depois do toque e o botão fica mais claro até se tocar
noutro sítio; e o (pointer:fine) é preciso porque há Galaxy com caneta que
respondem (hover:hover) num ecrã de dedo (testes/estilos.test.js chumba um
:hover fora desse portão, e um @media(hover:hover) sem o (pointer:fine)).

O toque não deixa foco. Um click do dedo ou da caneta num elemento com
data-click (eventos.js:clickDoToque — o pointerType do click, ou o do último
pointerdown quando o click não o traz e tem detail > 0) larga o foco que
ficou nesse elemento ou dentro dele (eventos.js:largarFocoDoToque): antes de
a ação correr, e outra vez depois se a ação lho devolveu. Antes, para o
openModal não guardar o elemento tocado como gatilho (o closeModal devolvia-
-lhe o foco) e para quem repinta e devolve o foco ao nó novo
(vistas.js:lfFocarFunil, vistas.js:lfClear) já não o encontrar no dedo.
Dentro de uma janela o foco largado vai para o .sheet dela (como o
componentes.js:focarModal), sem rolar; fora, sai. Ficam como estavam o
teclado (Enter e Espaço dão um click sem ponteiro e com detail 0), o rato, o
anel :focus-visible, os campos (input, textarea, select, contenteditable) e
o foco que a ação mandou para outro sítio.

O foco desenha-se com 2px de --accent e 2px de afastamento, em
:focus-visible e nunca :focus — quem chega de rato não pode ir deixando
anéis por onde passa. A lista de classes não chega: o tornarFocavel()
torna alcançável tudo o que tem uma ação declarada (vistas.js:tornarFocavel), e
medimos dezanove sítios sem anel só na visão geral — por isso há a rede
do estilos.css:[role="button"], que é o que ele escreve. Na gaveta o anel
vem da paleta dela e não do --accent: sobre o --side, o --accent dá
1.29:1 e o anel existia sem se ver (estilos.css:.railbtn:focus-visible).

Quem pediu menos movimento ao sistema não recebe nenhum: uma só regra
apaga animação e transição em tudo
(estilos.css:@media(prefers-reduced-motion:reduce)). É por isso que
nenhuma entrada pode ser a única coisa que torna um conteúdo visível — o
estado final tem de ser o que se vê sem animação nenhuma.

E os outros dois pedidos do sistema têm o seu recuo: quem pediu menos
transparência recebe o vidro sólido — o cabeçalho com o fundo da página,
a barra de baixo com o do cartão
(estilos.css:@media(prefers-reduced-transparency:reduce)) — e quem pediu
mais contraste recebe contornos mais fundos, só pelos tokens das linhas,
para tudo o que os cita mudar com eles
(estilos.css:@media(prefers-contrast:more)).


Um segmentado do formulário que muda o que o formulário mostra — o destino do
imóvel e o tipo de arrendamento — desliza o realce de uma escolha para a
outra, e o grupo onde os campos aparecem e somem cresce ou encolhe até à
altura nova (imovel.js:imvSegmentado, imovel.js:imvSegDeslizar,
imovel.js:repaintPropCrescendo). O realce é uma peça à parte, por baixo dos
botões (estilos.css:.segm-polegar), posta na escolha por classe; a repintura
troca o segmentado por um novo, e a peça parte do sítio velho por transform,
no --medio e na --curva-fita, porque atravessa em bloco. A altura é a do
continuidade.js:crescerEmAltura, no mesmo --medio, para o realce e o grupo
assentarem juntos. O fundo trocado de um botão para o outro e o formulário a
saltar de tamanho eram dois saltos no mesmo toque. Sem movimento, as duas
coisas mudam logo.

A caixa que cresce não mexe o que fica. Durante a viagem leva a classe
estilos.css:.a-crescer, que encosta as linhas ao topo: a encolher, a caixa é
maior do que o que já leva dentro, e numa grelha (o .sect) a altura a mais
repartia-se pelas linhas — o nome, a morada e o segmentado afastavam-se até
280px e voltavam. Quando a caixa animada é transparente e o que se vê é um
cartão lá dentro (o painel do dia do Calendário), é o cartão que fica com a
sobra durante a viagem (estilos.css:.cal-dia.a-crescer>.cal-dia-lista): numa
coluna flex a altura a mais ficava vazia por baixo, e o cartão e os botões
tomavam o tamanho novo no primeiro fotograma. O scroll de quem rola (continuidade.js:quemRola)
guarda-se antes de pintar e repõe-se depois de a animação começar: pintar
com o conteúdo já curto prende o scroll ao fundo novo, e o conteúdo saltava;
daí em diante encolhe com a caixa. As peças com chave (data-parte;
continuidade.js:partesDe) acompanham a caixa no mesmo tempo e na mesma curva
(continuidade.js:acompanharPartes): a que ficou e mudou de sítio dentro da
peça que a contém parte do sítio velho por transform; a que chegou desvanece
a entrar (só a de fora); a que saiu é o próprio nó antigo, sem ids, inerte e
surdo ao toque, posto de volta DENTRO da caixa (estilos.css:.tem-saidas) a
desvanecer no --rapido e na --curva-sai — a caixa recorta-o enquanto
encolhe, e some antes de as de baixo lhe chegarem. Não vai para a camada de
saída das listas (continuidade.js:camadaDeSaida), que está por baixo das
janelas.

Uma chave, um dono, também aqui: o data-fk é da continuidade das listas, o
data-lp do toque longo, e o data-parte só da caixa que cresce. No formulário
do imóvel têm chave o nome, a morada, cada segmentado, os quartos, cada
quarto e o «Adicionar quarto» (imovel.js:propBody, imovel.js:imvSegmentado).
Tocar outra vez a meio da viagem continua de onde ia: as alturas e as
posições medem-se como estão renderizadas. O foco não se perde na
repintura: se estava no segmentado (o Enter de quem anda de Tab, ou o toque
que deu o foco ao botão), volta à escolha nova, sem rolar o corpo
(imovel.js:imvSegTemFoco, imovel.js:imvSegFocar). No computador a janela do
formulário do imóvel fica na altura máxima e só o corpo muda: centrada, uma
janela que mudasse de altura mexeria as duas bordas.

O cartão «Por confirmar» da Agenda dobra como as secções da gaveta: o corpo
está sempre no HTML, e abrir e fechar é trocar a classe .fechado num nó vivo
(calendario.js:calPendAlternar). A altura anda por uma transição de
grid-template-rows de 1fr a 0fr com os dois valores escritos
(estilos.css:.cal-pend-corpo), o conteúdo desvanece com ela, e um segundo
toque a meio retoma do sítio onde ia, porque é uma transição e não
keyframes. O visibility tira as linhas do Tab e do leitor de ecrã no FIM do
fecho e põe-nas logo no início da abertura. O corte (overflow:hidden) só
existe fechado e durante a viagem (.viagem, que sai no transitionend do
grid-template-rows, com a rede de um setTimeout): aberto e parado, os menus
⋯ das linhas abrem para fora do cartão. No FIM da abertura, se o cartão
ficou abaixo da barra de baixo, a página rola o que falta
(calendario.js:calPendMostrar), sem nunca levar o cartão para cima de 12px
por baixo do cabeçalho pegajoso; no princípio não pode, porque a página
ainda não tem a altura nova e o scroll parava no fundo de antes. As duas
direções vão na --curva-entra e no --medio — também a que fecha, ao
contrário da regra da --curva-sai acima; a questão está em aberto no
docs/decisoes.md (2026-10-20). Sem movimento, a regra geral desliga a
transição e o scroll é de uma vez.

## Componentes da casa, e quando usar cada um
sel(id,value,options,onchange) (componentes.js:sel) é O menu de escolha.
Nunca um <select> nativo: destoava nos formulários e destoa no topo (o
banner de web/app/componentes.js; o seletor de contas de teste em
entrada.js:cwTrocaConta). O valor fica num input escondido que val(id) lê
(componentes.js:val); onchange é o NOME de uma função da app, ou a própria
função (o nome resolve-se pelo eventos.js:funcaoDaApp, que nunca chega a uma
nativa). {div:true} é
uma linha separadora; os grupos vão no fim com gdiv e gOpts
(componentes.js:gdiv, componentes.js:gOpts). O filtro «Imóvel» das listas é
o mesmo em todas: «Todos os imóveis», os imóveis um a um, a linha e os grupos
de imóveis, com o valor 'g:ID' e o rótulo «Grupo · Nome». Os Movimentos
montam-no à sua maneira, com o «Sem imóvel atribuído»
(lista-movimentos.js:txOpcoesImovel); os Contratos, os Planeados e os
Créditos pelo componentes.js:imoveisEGruposOpts. Só entram os grupos com
coisas nessa lista — um grupo sem contratos não aparece nos Contratos —, e o
escolhido fica no menu mesmo que já não tenha. Escolher um grupo filtra pelos
imóveis dele, e tudo o que a lista conta segue a escolha; apagar o grupo
escolhido volta a todos (definicoes.js:gruposApagarLocal). O menu vira-se para cima ou
encolhe para caber no primeiro antepassado que corta
(componentes.js:posicaoPop, componentes.js:ajustarPop). Nunca cresce até
ao espaço disponível: um menu de 16 categorias tomava 488px do ecrã (a
nota do posicaoPop). Na horizontal fica também dentro do que corta
(componentes.js:encostoPop): o .menupop encosta-se à direita do botão e
cresce para a esquerda, e quando assim sai do ecrã (ou da janela) passa a
alinhar-se à esquerda do botão; se nem assim couber, fica dentro do limite,
a 10px da ponta. Só mexe quando sai: os menus que já cabiam ficam como o CSS
os pôs (o ajustarPop marca os que encostou com data-encosto e só desfaz
esses).

menu(id,items) (componentes.js:menu) é o ⋯ das ações de um registo;
{danger:true} pinta a opção de vermelho, e só o que destrói a leva. O que
não destrói não leva vermelho — nem um .btn.danger nem uma opção danger no
⋯: «Recusar desta vez» um planeado não apaga nada, e vive no ⋯ das linhas
dos por confirmar, como as outras (planeados.js:pendMenuItens); e «Recusar»
um pedido — de partilha, para entrar num grupo, um convite de ligação — é o
botão secundário ao lado do Aceitar primário, porque quem pediu pode voltar
a pedir (partilha.js:linhasDosPedidos). As linhas das listas não têm ⋮:
tocar abre a ficha, onde as opções vivem no ⋯ da janela e no «Editar» do
rodapé, e o toque longo (data-lp) entra na seleção de vários — também nos
inquilinos e nas visitas; nos proprietários não faz nada (ver «Padrões de
página»). A lista de ações do tipo de registo, que é uma só, é a folha que o
componentes.js:lpMenu abre (o kebab, e o toque longo onde a nuvem não corre).
O que destrói (Apagar, Remover, Eliminar, Terminar) fica vermelho também nela
(componentes.js:lpShow). Todos os menus fecham ao clique fora
(componentes.js:closePops, chamada pelo ouvinte de click do arranque, em
web/app/arranque.js). Um ⋯ aberto (estilos.css:.menupop) fecha também
quando a página, ou a caixa onde ele está, rola: ficava pendurado onde o
botão estava, com o botão já noutro sítio. É o ouvinte de scroll do
arranque, na captura, porque o scroll de uma caixa (o corpo de uma janela, o
painel dos filtros) não sobe; ignora o scroll de dentro do próprio menu, que
um menu encolhido pelo ajustarPop pode ter. As listas dos seletores que
flutuam nos filtros não fecham: acompanham o scroll (cloud/filtros.js).

O botão que abre um ⋯ diz `aria-expanded`: false no HTML do
componentes.js:menu, true ao abrir (componentes.js:menuOpen) e false ao
fechar, seja pelo clique fora (componentes.js:closePops), seja pelo scroll
do arranque — os dois pelo componentes.js:menuExpandido. O Escape com um ⋯
aberto fecha o menu e devolve o foco ao botão que o abriu; a janela por
baixo fica (componentes.js:menuEscape, chamado pelo componentes.js:selTecla
quando a tecla não é de uma lista de um sel() aberta — a lista de dentro
fecha primeiro). Vale para os botões feitos à mão que chamam o menuOpen no
mesmo .menuwrap (o botão de partilha da Avaliação): o botão encontra-se pelo
`data-click^="menuOpen("` (componentes.js:menuBotao), e nasce com
aria-expanded="false" como o do menu.

pode(pid,perm) antes de mostrar uma ação (acessos.js:pode). Num imóvel onde
o utilizador só colabora, o cargo diz o que se vê e o que se adiciona; o
servidor já despe os dados e recusa as escritas, mas um botão que leva a
uma recusa é um botão a mais. Por isso cada ação pergunta primeiro: a folha
das opções filtra-as (componentes.js:lpMenu), a ação do cabeçalho, a
folha do + da barra de baixo e os seletores de imóvel dos formulários só
listam onde se pode adicionar (acessos.js:casasComo,
acessos.js:acoesDeAdicionar, acessos.js:propOptsPara; movimento.js:txBody), a
ficha do imóvel abre só de leitura sem «Editar a ficha»
(imovel.js:propView), uma ficha de inquilino idem
(pessoas.js:personView), e as contas entre proprietários são dos
proprietários (vistas.js:balancesCard, acessos.js:souDono). Editar e apagar
é só o que o próprio adicionou (acessos.js:podeEditar); quando a ação
chega mesmo a um guardar sem permissão, recusa-se com a frase de
acessos.js:motivoRecusa num toast, nunca com um selo vermelho mais tarde.
Sem sessão nada disto existe: tudo é «dono» (acessos.js:cargoDe).

Também nos anexos da ficha: a ficha do imóvel não mostra «Adicionar fotos» nem
«Anexar documento» (FINE e outros documentos da hipoteca), nem a leitura da
FINE, a quem não tem «Adicionar fotos e documentos» nessa casa
(pode(id,'file.add')). O fileBlock tem a opção semAdicionar, que tira o botão
e o input escondido e deixa ver e abrir o que já lá está
(componentes.js:fileBlock, fine.js:finePodeLer). O servidor recusa a ficha
inteira de quem junta anexos sem essa permissão
(worker/src/lib/escritas.js:recusaDosAnexosDaFicha), com o que a pessoa tinha
mudado nos outros campos: sem o botão, a gravação dela passa.

A vista geral de quem só colabora abre com o cartão «O que podes fazer»
(painel-geral.js:cartaoPodes), com um X no canto que o fecha
(painel-geral.js:podesFechar). O fecho é desta conta e deste aparelho, e vale
para o cargo de agora: guarda a assinatura das ações e de haver finanças
(painel-geral.js:podesAssinatura), e o cartão volta quando ela muda. Sem
finanças, o cartão fechado dá lugar a um vazio curto que diz porque não há
contas (painel-geral.js:vazioSemContasColab).

openModal(title,body,foot,menuHtml) (componentes.js:openModal) abre uma
janela por cima do que houver; a anterior desce na pilha, escurecida e
inerte, e volta quando a de cima fecha (componentes.js:modalStack,
componentes.js:demote, componentes.js:promote). Quem chama define onSave
depois (componentes.js:onSave, a propriedade que aponta sempre para a
janela de cima); o rodapé por omissão é Cancelar + Guardar
(componentes.js:fillModal). setModal substitui o conteúdo sem empilhar
(componentes.js:setModal). Fechar por um caminho de abandono (véu, X,
Escape, voltar, arrastar a folha para baixo) com alterações por guardar pergunta «Sair sem guardar?»
(componentes.js:closeModal); Guardar e Cancelar fecham sem perguntar,
porque são decisões e não acidentes. Enquanto uma janela ainda sai do ecrã, a
de baixo já é a de cima, com o X no mesmo sítio: até ao fim da saída, os
cliques de um dedo ou de um rato engolem-se (componentes.js:cliqueASair), para
um toque repetido no X não fechar as de baixo nem abrir a pergunta da que está
por baixo de todas. O teclado e o «voltar» continuam, que são deliberados. A exceção é a janela das tarefas, onde o
Cancelar encosta ao Guardar e deitava fora uma tarde de tarefas: com
alterações, pergunta (tarefas.js:tfFechar). Só conta como mexido o que vier de um
dedo ou de um teclado a sério (o isTrusted em componentes.js:openModal): a
renda sugerida não é trabalho de ninguém. A pergunta veste o tema da app,
nunca o confirm() do browser (a nota dentro do closeModal). Sair de um
formulário para outro ecrã por uma ligação dentro dele também é abandono, e
passa pela mesma pergunta quando há alterações: o componentes.js:closeAllModals
fecha tudo sem perguntar, e por isso não é o caminho dessas ligações — o
«Gerir» dos colaboradores no formulário do imóvel conta o «mexido» como o
closeModal e só depois sai (cloud/utilizadores.js:cwGerirColaboradores,
cloud/utilizadores.js:cwSairParaColaboradores). Abaixo de
520px a janela é uma folha encostada em baixo (estilos.css:.sheet dentro
de estilos.css:@media(max-width:520px)), que se arrasta para baixo para
fechar.

A barra por cima do cabeçalho (estilos.css:.sheet::before) promete o gesto
que o sistema ensina: puxar para baixo fecha. A janela de cima da pilha
arrasta-se com o dedo ou a caneta (componentes.js:folhaPousar,
componentes.js:folhaArrastoMove, componentes.js:folhaArrastoFim); o rato não
arrasta (componentes.js:AVISO_PONTEIROS, os mesmos do aviso), e acima dos
520px nada muda — a condição é a do CSS, lida pelo matchMedia
(componentes.js:folhaComBarra). Agarra-se pelo cabeçalho (o .head e a
barra) sempre; pelo corpo só com ele no topo do scroll e o gesto a começar
para baixo — a subir, ou com o corpo (ou uma caixa dentro dele) já rolado, é
o scroll de sempre (componentes.js:folhaZona). O rodapé não agarra: é onde
estão Guardar e Cancelar. Nunca arranca de um campo, de um cartão com toque
longo, de quem tem o seu próprio gesto (o data-pointerdown das fotos, do
calendário e do puxador; a leitura dos gráficos; o .pago-por; um slider; as
listas abertas do sel() e do ⋯) nem do que rola de lado
(componentes.js:FOLHA_NAO_ARRANCA, navegacao.js:sepRolaDeLado). O eixo
decide-se aos 10px, como no aviso e nos separadores. A .modal só ouve o
touchmove com passive:false quando o corpo pode agarrar a folha — com a barra
e o corpo no topo do scroll (componentes.js:folhaOuvirToque, reavaliado a cada
scroll do corpo) — e trava-o enquanto o gesto é dela, senão o browser tomava o
gesto e mandava um pointercancel a meio (componentes.js:folhaToqueMove). No
resto do tempo os toques na janela não esperam pela thread principal. O
cabeçalho tem touch-action:none, e a folha touch-action:pinch-zoom: a barra, o
espaço à volta dela e o rodapé não rolam; o corpo rola como sempre, porque o
touch-action recomeça em cada caixa que rola.

O teclado do telemóvel: um campo só se mexe quando o teclado (ou a borda do
corpo da janela) o tapa, medido pela janela visível
(componentes.js:kbAreaVisivel, visualViewport), e de uma vez, sem scroll suave
por baixo do dedo (componentes.js:campoAVista) — um campo à vista fica onde
está, e o toque longo para selecionar texto não o vê fugir. Espera-se o
teclado assentar: o último resize da janela visível, ou 300ms sem resize
(componentes.js:campoAVistaQuandoAssentar, chamado pelo focusin do
arranque.js). O corpo rola até onde pode; a folga do teclado (.sheet.kb,
300px no fundo do corpo) só entra quando, rolado até ao fim, o campo continua
tapado, e sai no focusout — ela alonga o corpo, e numa folha curta a folha
crescia para cima e o cabeçalho saía do ecrã.

Com o teclado aberto, a janela fica por cima dele. Quando o browser só
encolhe a janela visível (o Chrome do Android e o Samsung Internet por
omissão, o Safari do iPhone), o layout mantém a altura toda e o .modal, preso
a ele, tinha o fundo debaixo do teclado. O html.kb-aberto, com --vv-topo e
--vv-alto, põe o .modal no que se vê, e a folha assenta no fundo disso, com a
mesma proporção (93% no telemóvel, 88% até 880px acima dos 520px)
(componentes.js:janelaSegueTeclado, a cada resize e scroll da janela visível;
estilos.css, html.kb-aberto). Só conta como teclado uma diferença de 120px ou
mais entre o layout e a janela visível, sem zoom de pinça, com pelo menos
280px à vista (componentes.js:kbJanelaVisivel): as barras do browser, um zoom
e o telemóvel deitado (onde a folha ficava sem corpo) ficam como sempre, e
onde o layout encolhe com o teclado (alguns Samsung) a janela já cabe
sozinha.

Na APK o teclado chega à página da mesma forma. A app desenha de bordo a
bordo, e aí o teclado só chega como inset ime: a WebView vive numa raiz, e é a
raiz que ouve os insets (MainActivity.java:webViewTrataOTeclado). As barras e o
recorte vão à página pelo __setInsets e descem a zero até à WebView; o ime
desce até ela, e a WebView M139 ou mais recente encolhe a janela visível, como
o Chrome do Android. Numa WebView mais antiga, a raiz encolhe pelo fundo com a
altura do teclado (o layout encolhe, como nos Samsung acima), e o fundo da
página perde a barra de navegação, que fica por trás do teclado.

Uma caixa de texto numa janela tem de caber, com a folga, no corpo da janela
com o teclado aberto: na APK, com o teclado do Samsung e a barra de navegação
(uns 420px), o que se vê fica com 360 a 410px, e o corpo de uma janela curta
com 130 a 175px. Uma caixa que cresce com o texto (field-sizing) cresce até
60% do layout, que não encolhe com a janela visível: com o teclado aberto,
limita-se a uma fração do que se vê (--vv-alto) e rola por dentro. Com o
teclado aberto, tudo o que não é formulário sai do corpo de qualquer janela. A
escrever, o browser segue o cursor respeitando o scroll-padding-bottom do corpo
(180px sem teclado, estilos.css:.sheet): num corpo de 175px isso levava o campo
para debaixo do cabeçalho a cada letra; com o teclado aberto o corpo fica com a
folga do campoAVista (12px, componentes.js:KB_FOLGA). E o rodapé larga a margem
da barra de navegação (--inset-bottom), que fica por trás do teclado: na APK são
48px que voltam ao corpo (estilos.css, html.kb-aberto .sheet .foot e .body). Na
APK, com o teclado do Samsung (420px), o corpo de uma janela fica com 223px.

A folha segue o dedo e o véu aclara à proporção (componentes.js:folhaVeu);
para cima resiste (componentes.js:folhaElastico, nunca mais de 24px, com uma
sombra da cor do cartão para o fundo não descolar do ecrã). Largar passada
metade da altura, ou com um sacudir para baixo, fecha — a regra do aviso
(componentes.js:avisoFechaAoLargar). Fecha pelo closeModal('arrasto')
(componentes.js:folhaFecha): num formulário mexido pergunta «Sair sem
guardar?», e quem fica tem a folha de volta ao sítio. A saída é a de sempre
(estilos.css:folhaDesce), a partir do transform que o dedo deixou, com a
--curva (a .arrastada). Largar antes volta ao sítio
(componentes.js:folhaVoltaAoSitio: --medio, --curva-entra); um dedo que pega
na folha a meio do regresso apanha-a onde ela está, e uma janela nova por
cima a meio do gesto acaba-o. Sem movimento (continuidade.js:semMovimento)
não segue o dedo: desvanece (.sheet.pronto) quando largar já fecha, e fecha
sem animar.

Uma janela com um botão só no rodapé, o «Fechar», veste-o de primário (a
ficha sem «Editar», componentes.js:fichaRodape; as listas de anexos e de
fotos, os saldos, o grupo, as tarefas de quem só lê): é a única coisa a
fazer ali, e era azul em três janelas e branco em cinco. Ao lado de outro
botão, o «Fechar» é secundário e a ação é que é primária.

confirmModal(title,text,cb) (componentes.js:confirmModal) é para quando
NÃO há como desfazer. O botão diz o verbo do título e veste-se de perigo
se o título começar por Apagar, Remover, Eliminar ou Terminar: um
«Confirmar» primário igual ao Guardar convidava ao reflexo. O texto diz o
que se perde (componentes.js:delFileConfirm: «desaparece já daqui e do
armazenamento. Não há como desfazer.»).

comDesfazer(msg,restaurar,aoExpirar) (componentes.js:comDesfazer) é para
quando o apagar é frequente e reversível: sai já do ecrã e dos cálculos, e
o toast traz «Anular» seis segundos. É a regra do delTx
(movimento.js:delTx): sem confirmação, com Anular, porque a pergunta
constante ensinava o dedo a confirmar sem ler. A confirmação trava o
engano de quem lê; o Anular salva o engano de quem confirmou por hábito.
aoExpirar liquida o que não volta (blobs) só quando a janela fecha sem
cliques. Silenciar um prazo usa o mesmo (prazos.js:pzSilencia).

O aviso com botão afasta-se com o dedo (componentes.js:avisoPousar,
componentes.js:avisoArrastoMove, componentes.js:avisoArrastoFim). O cartão do
«Anular» tapa o fundo do ecrã seis segundos, e às vezes é o que está por trás
dele que se quer ver. Puxa-se para baixo: só o eixo vertical, a decidir aos
10px e sem salto (a folga não conta); para cima resiste
(componentes.js:avisoElastico, a curva do sepElastico, nunca mais de metade
da altura). Largar passada metade da altura dele, ou com um sacudir para
baixo (componentes.js:AVISO_SACODIR, 0,4px/ms, a velocidade dos últimos
instantes pelo e.timeStamp — componentes.js:avisoHora; parado mais de 100ms
antes de largar já não é sacudir), fecha-o a sair pelo fundo a partir de
onde o dedo o deixou (componentes.js:avisoSaiPorBaixo: --medio, --curva — o
largar continua a velocidade do dedo, por isso não é a --curva-sai). Largar
antes volta ao sítio (componentes.js:avisoVoltaAoSitio: --medio,
--curva-entra). Fechar o cartão não desfaz nem antecipa nada: o apagado
continua apagado e o aoExpirar corre aos 6400ms de sempre.

O prazo espera pelo dedo. Com o dedo pousado no aviso, o temporizador dele
para e o do comDesfazer também (o op.segura do toast): o «Anular» nunca fica
à vista depois de o que não volta ter sido liquidado. Devolvido ao sítio, o
aviso retoma o que faltava, com um mínimo de 1,5s para se ler
(componentes.js:AVISO_RETOMA_MS), e o prazo do desfazer anda o mesmo tanto
(continua a 400ms do fim do aviso). Afastado, o prazo é o de sempre; se o
dedo o segurou para lá dele, liquida ao largar.

O clique que o browser dispara a seguir a um arrasto não carrega no «Anular»
(componentes.js:toast, o _avisoEngole, 350ms como o sepEngolirToque). Só o
dedo e a caneta arrastam (componentes.js:AVISO_PONTEIROS): com o rato,
arrastar é selecionar texto, e no computador o aviso não tapa o que tapa num
telemóvel. Um aviso novo a meio de um arrasto ganha
(componentes.js:avisoInterromper): o arrasto acaba ali, o anterior deixa de
esperar pelo dedo, e o novo volta ao sítio pela transição do .on. Apanhado a
meio do regresso, o aviso segue o dedo a partir de onde a animação o tinha.
Sem movimento (prefers-reduced-motion, continuidade.js:semMovimento) não
segue o dedo: desvanece (estilos.css:.toast.arrastar.pronto) quando largar
já fecha, e fecha sem animar. O CSS: estilos.css:.toast.arrasta
(touch-action:none, sem seleção de texto) e estilos.css:.toast.arrastar (o
transform sem transição durante o arrasto).

toast(m,op) (componentes.js:toast) é para o que aconteceu: 2,8 segundos,
frase curta com ponto final. Tem role=status e aria-live
(index.html:#toast).

avisoComVer(m,separador,abrir) (componentes.js:avisoComVer) é para um
registo acabado de adicionar: o aviso diz o que se adicionou («Imóvel
adicionado.», «Visita adicionada.») e leva «Ver» seis segundos, como o
«Anular» — e, como ele, afasta-se com o dedo. Tocar em «Ver» vai ao separador
do registo (navegacao.js:go) e abre a ficha dele: o imóvel, o contrato, o
movimento (de vários imóveis, a primeira parte, que a ficha lê como o lote
inteiro — movimento.js:txFicha), o que nasce de confirmar um planeado
(«Movimento confirmado.», no formulário e no Confirmar da linha —
planeados.js:quickConfirmRec), o planeado, o modelo, a visita, o inquilino,
o proprietário e a hipoteca. A ficha vem de quem adiciona, em `abrir`: a
base não chama funções de serviço, e as de outro serviço passam pelo
chamarServico. O «Ver» só aparece quando cabe: com o separador ligado nesta
conta e só fichas abertas. Por cima de um formulário, ou de uma pergunta que
a app abre logo a seguir a gravar (as prestações em falta de uma hipoteca —
creditos.js:perguntarPrestacoesEmFalta; por isso o imóvel e a hipoteca dão o
aviso depois dela), o aviso é o de sempre, sem botão; e se um formulário se
abriu entretanto, tocar em «Ver» não navega por baixo dele. Mudar de
separador fecha primeiro as fichas abertas (são de leitura, não há nada por
guardar); no mesmo separador a ficha nova abre por cima. Uma edição fica com
o aviso de sempre («Imóvel guardado.», «Contrato guardado.», «Ficha
guardada.»), sem botão: quem editou já estava a ver o registo. A ficha de
pessoa criada a partir de um contrato volta ao contrato e não dá aviso. Um
contrato com movimentos fora das datas mostra o aviso deles, com o «Ver»
para a lista (contrato.js:ctGravar, contrato.js:verMovimentosFora) — esse
vem primeiro.

avisoComAjuda(m,id,op) (componentes.js:avisoComAjuda) é para o que a pessoa
quis fazer e não conseguiu: não gravou, não abriu, não seguiu, foi recusado. O
aviso leva «Pedir ajuda» e fica 10 segundos (componentes.js:AVISO_AJUDA_MS). O
id é o do erro na tabela da nuvem (cloud/ajuda.js:ERROS_COM_AJUDA) e não muda
quando a frase muda. A linha da tabela diz o que a pessoa tentou e, se houver,
a pergunta frequente que responde, ligada à mão. Com pergunta, o botão abre-a
já aberta (cloud/ajuda.js:ajAbrirResposta), com «Enviar um pedido» para quando
não chega; sem ela, abre o pedido já escrito (cloud/ajuda.js:CW.newTicket). Os
dois abrem por cima do que estiver aberto, e nada se fecha nem se perde.

Um campo por preencher ou mal preenchido não passa por aqui: fica no
falhaCampo, ou no toast sozinho, porque a frase já diz o que fazer. Um aviso
que já tem botão («Anular», «Ver») fica com o dele. O botão também não sai onde
a Ajuda não abre (cloud/ajuda.js:ajPodeAbrir: sem sessão, na entrada, com um
portão por cima, na vista só de leitura) nem numa falha que passa sozinha
(cloud/ajuda.js:ajFalhaPassa: sem rede, sem resposta a tempo, 429). Sem rede,
um erro com pergunta leva o botão na mesma: a resposta está na app.

O contexto do pedido (cloud/ajuda.js:ajContextoDoErro) é o id, o separador, a
janela, o código e a mensagem do servidor e a frase do aviso, sem dados de
ninguém (cloud/ajuda.js:ajSemDados): os nomes que a conta tem escritos, o que
vem entre aspas, os emails e os números saem. A janela diz, antes do Enviar, que
isso segue. Um erro novo com botão traz a sua linha na tabela: o
testes/ajuda-nos-erros.test.js falha sem ela.

Com o teclado, o primeiro Tab a seguir ao aviso vai ao «Pedir ajuda»
(componentes.js:avisoTab), e o aviso espera enquanto o foco lá está; o Tab
seguinte devolve o foco ao sítio de onde veio.

falhaCampo(id,msg) (componentes.js:falhaCampo) é para o que falta num
formulário: o campo aponta (estilos.css:.err) e diz o que fazer numa frase
por baixo dele (estilos.css:.erro-campo, com aria-describedby), vai ao ecrã,
recebe o foco e larga o realce à primeira tecla; o toast repete-o para o
leitor de ecrã. Não se mostra só um toast longe do campo — e num portão,
que está por cima do toast, é a frase junto do campo que se vê (ver «Um
portão por cima de tudo não mostra avisos»). Num menu da casa
(componentes.js:sel) o campo do erro é o botão (`selb_<id>`), e não o input
escondido, que não se vê nem toma o foco; escolher uma opção larga o erro.
Numa caixa de etiquetas o contorno vai na caixa (o #g_membros dos grupos, o
#c_tenants dos contratos). O erro de vários campos ao mesmo tempo — as quotas
que não somam 100 — continua num aviso, que se vê por cima da janela.

pickModal(title,options,onPick,extra) (componentes.js:pickModal) é
escolher de uma lista de cartões, com ícone ou avatar; o rodapé é
«Voltar». promptModal(title,label,value,cb) (definicoes.js:promptModal) é
um campo só, com Enter a valer Guardar; sem texto não fecha calada: fica
aberta e diz «Escreve um nome.» no campo (componentes.js:falhaCampo), em
todas as janelas que a usam — categorias, subcategorias, etiquetas, grupos
partilhados, e as do movimento.js e do tarefas.js. Nunca o prompt() do
browser.

fold(id,title,body,{open,icon,summary}) (componentes.js:fold) é a secção
que abre e fecha dentro dos formulários. open é só o estado inicial:
depois manda o foldState (componentes.js:foldState), que sobrevive aos
re-renders enquanto a janela estiver aberta. summary aparece no
cabeçalho, visível mesmo com a secção fechada (estilos.css:.fold-head, o
.fsum). É HTML: um texto que venha de quem usa — um NIF, uma categoria, a
taxa de um crédito — entra por esc(), como em todo o lado.

Uma lista não tem botão de criar seu. Quem cria é o + a meio da barra de
baixo no telemóvel e, no computador, o «Criar» da barra lateral e a ação
principal no cabeçalho (estilos.css:.tabmais, navegacao.js:abrirAdicionar,
navegacao.js:pintarAcaoDoCabecalho — ver «A fita da barra de baixo»), todos
com a mesma condição (acessos.js:acoesDeAdicionar); no vazio de uma lista é
o botão da ação, dentro da caixa (vistas.js:saida). O botão redondo do canto
(o FAB) escondeu-se em todos os ecrãs com a casca de 2026-10 e saiu em
2026-11 (KAN-8): a função que o escrevia, o leque, o espaço que o render lhe
deixava no fundo e as regras da folha.

kpi(label,value,cls,foot,why,evo,acao,o) (vistas.js:kpi) é o cartão
indicador: rótulo, valor grande, rodapé em muted. Com why ganha um «?» no
canto e abre a explicação ao toque (estilos.css:.kpi.why); com evo ganha o
ícone de tendência e abre a evolução mês a mês e ano a ano
(vistas.js:kpiModal), com o botão de acao no rodapé dessa janela. A
janela pinta as duas linhas na cor da série do cartão (a cor que o kpi
guarda no KPI_REG, de o.serie ou o.cor) — a Receita --in, as Despesas
--out, as Prestações --loan, o Fluxo de caixa --accent — e, sem ela, no cobalto
(tema.js:COR_SERIE). Um evo que traz os meses da janela (meses, divisoes e
mesTitulo) desenha-os tal e qual, que são os mesmos da silhueta do cartão
(metricas.js:janelaMeses); sem eles, o «Mês a mês» acaba no mês
corrente (vistas.js:mesesAMostrar). O «Ano a ano» (vistas.js:evoMoney) começa no
primeiro ano em que o campo tem valor — o corrente fica sempre, e o anterior
quando tem movimentos, que é com ele que a faixa compara — sem saltar anos:
os que faltam entram com o seu valor. As
explicações vivem em WHY (vistas.js:WHY): uma ou duas frases, o que é e o
que não é. O oitavo argumento, {cls, cor, extra}, é o que a Visão geral
acrescenta sem mudar os outros ecrãs: a bolinha da cor da série no rótulo
(.kdot, a cor de tema.js:COR_SERIE pelo data-fundo, nunca um hex à mão), uma
linha a mais e as classes do cartão. Um número que não é um cartão de KPI e
tem evolução regista-se no KPI_REG e abre pela mesma janela, em vez de nascer
uma segunda janela de evolução (o herói da Avaliação, ver «A Avaliação e as
Projeções»).

card(title,sub,body) (vistas.js:card) é o cartão genérico das vistas.
.card.tap é o clicável: hover, premido e a seta, sem risco à esquerda; o
informativo fica liso (estilos.css:.card.tap). O estado de uma linha diz-se
no selo dela, e não numa borda: nos por confirmar, «Em atraso» vermelho,
«Por confirmar» cobalto e «Silenciado» cinzento (planeados.js:recSelo). As
mesmas linhas (planeados.js:pendLinha) vão nas linhas dos contratos, num
bloco que a nuvem lhes pendura depois do render (cloud/painel.js:pendBlock,
estilos.css:.cw-pend; ver «Os Contratos»).

Os restantes: tagField para etiquetas removíveis
(componentes.js:tagField), fileBlock para anexos e fotos
(componentes.js:fileBlock), .addbox para «adicionar mais um»
(estilos.css:.addbox), .opt e .seg para escolhas visuais com ícone, como o
tipo de movimento (estilos.css:.opt, estilos.css:.seg), .empty para o
estado vazio (estilos.css:.empty), .tip para a dica dos gráficos
(estilos.css:.tip; graficos.js:chartTip).

O mosaico (estilos.css:.mosaico) é o desenho da casa: a capa de um imóvel
sem fotografia (lista-imoveis.js:imvCapa, imovel.js:imvCapaDaFicha), a faixa
da marca na entrada por uma ligação (entrada.js:showAuth), as capas dos
imóveis de um convite (entrada.js:casasDaChegada), as boas-vindas
(guia.js:boasVindas), os ecrãs da versão (novidades.js:ecraDaVersao) e o
fundo das cenas das apresentações (apresentacao.js:aprCena). Leva sempre um tom: .mosaico-t0 a .mosaico-t3 —
cobalto, âmbar, verde, ardósia —, o do imóvel pelo lista-imoveis.js:imvMosaico
ou o da cena; e .mosaico-noite, o azul-noite igual nos dois temas, onde
assenta no --side. Até 2026-11 chamava-se .imv-mosaico, com os tons .imv-t0
a .imv-t3, e vivia na secção dos Imóveis da folha; o desenho é o mesmo.

O segmentado (estilos.css:.segm) é um trilho --chip com a escolha acesa por
cima, no desenho do .chip.on e do .opt.on: o fundo --accent-soft, o texto
--accent-text e um contorno de 2px no --accent — um ::after colado às bordas
do botão, que não come largura ao texto (estilos.css, a secção ajustes-v40d
1.1). Vale em todos os segmentados — o tipo do movimento, o tema, o «pago
por», as abas da área, a entrada, as categorias, o titular A/B —, nos dois
temas, menos nas abas sublinhadas das Pessoas (.abas-pessoas), que já são um
traço. O contorno contra a pista tem 5.9:1 no claro, 6:1 no escuro e 3.3:1
sob o escurecimento forçado do Samsung Internet (medido nos pixeis): um
realce que fosse só luz (um branco com sombra no claro, o --line2 no escuro)
desaparece quando o browser escurece a página (ver «Tema escuro e a regra do
color-scheme»).

No segmentado que desliza (imovel.js:imvSegmentado) o contorno e o fundo vão
na peça que corre (estilos.css:.segm-polegar), e o botão aceso fica só com o
texto. O tipo do movimento acende o contorno no cobalto como os outros, e só
o texto na cor do dinheiro (--segm-texto: a receita --in, a despesa --out, a
prestação --loan; movimento.js:txTipoSegm): o verde e o laranja, sob o
escurecimento forçado, ficam escuros contra a pista (2.1:1 e 2.7:1).

Os dois segmentados mais apertados — os cinco tipos do movimento
(estilos.css:.mov-tipo-segm) e o Ainda não, Sim, tem n.º, Não vou declarar do
contrato (estilos.css:.ct-at-segm) — têm colunas iguais, a letra a 13px e
menos enchimento (3px e 1px de cada lado); as abas da área ficam com 6px
(estilos.css:.abas-area), mas não são flex:1 1 0: cada uma tem a largura do
seu texto, e não perdem o fim — apertam-se e, no limite, rolam (ver «As abas
da área, fora do #view», em «A fita da barra de baixo»). A 14px, «Despesa» a 600 não cabe num quinto da
linha a 375px e fica «Despes…». Com flex:1 1 0 cada botão recebe a mesma
largura de texto mais o seu enchimento, por isso o enchimento baixa em todos
os do grupo. A 375px sobram cerca de 3px a «Despesa» e 4px a «Não
declarado».

Os ícones vivem no icones.js:ic, e dois dizem uma ação de cabeçalho: a
caixa com o visto (icones.js:caixaVisto, o ☑) é o «Selecionar vários» em
todas as listas com seleção — o visto sozinho lia-se como «concluir» —, e a
roda dentada (icones.js:roda) abre as opções de uma análise (as Projeções e
a Avaliação), que não é a engrenagem das Definições.

Uma escolha de sim/não numa janela ou num formulário é sempre o interruptor,
nunca uma caixa de visto. O input type="checkbox" com role="switch" dentro de
um label.check desenha-se como o .interruptor (46×28, os mesmos fundos e a
mesma transição), com o botão num gradiente do fundo — um ::after num input
não se pinta em todos os browsers —, o texto à esquerda, o interruptor à
direita e a linha inteira a tocar, com 44px; o contorno de 2px da cor do
fundo é a frente que o escuro forçado não apaga. O checked e os data-change
ficam como numa caixa. Ficam caixas só as listas de seleção (escolher vários
itens), a marca das tarefas na lista e os termos da entrada; um teste percorre
web/app e web/cloud e falha qualquer caixa nova fora disto
(testes/formularios-11-27.test.js).

Uma folha que se arrasta para fechar não pega num gesto que começa num
elemento que se arrasta por si — com touch-action:none ou draggable, como a
pega de uma lista ordenável (componentes.js:folhaTemArrastoProprio): arrastar
uma linha nunca leva a janela. Puxar o cabeçalho para baixo continua a
fechar.

Um número da página que tem um porquê (o kpi com janela) abre-o numa janela,
como os da Visão geral: o rótulo no título, o valor em grande, as linhas do
cartão e o porquê (vistas.js:kpiJanela); o cartão nunca cresce para baixo.

## O motor das listas
A app pinta trocando o innerHTML: a vista é gerada em texto e o browser
volta a construir tudo. Medido com 500 movimentos, são 6 110 nós e ~48ms
por pintura, e a maior parte disso é o browser a ler HTML que descreve
linhas iguais às que já lá estavam. Escrever uma letra na pesquisa pagava
esse preço por tecla.

Os Movimentos são a primeira vista com motor próprio, e o motor entra ao
lado do antigo em vez de o substituir. A vista devolve a MOLDURA —
indicadores, saldos, dívidas, uns cem nós que não custam nada — e um
lista-movimentos.js:pintarListaTx enche a lista por chave: cada linha traz o id do
registo, guarda-se o HTML com que foi feita, e na pintura seguinte
compara-se texto com texto (lista.js:reconciliar). Igual, não se toca —
o nó fica com o scroll, o foco e as marcas de seleção que tinha.
Diferente, refaz-se só essa. A ordem acerta-se com insertBefore, que é
mover e não recriar.

Comparar o HTML e não os dados é de propósito. Uma linha não depende só do
movimento: depende do nome do imóvel, do contrato, de quem pagou, do modo
de seleção, do cargo de quem está a ver. Uma assinatura feita à mão sobre
os dados esquecer-se-ia de um desses e a linha ficava velha sem se saber
porquê. Gerar o texto é a parte barata — 3ms para as 500 linhas todas; o
que custa é o browser lê-lo.

O que muda tem de ficar FORA da assinatura de quem o contém. O saldo do
mês estava dentro do bloco do mês, e medimos o resultado: filtrar refazia
três meses inteiros e recriava as 63 linhas que sobravam, com zero nós
reaproveitados. O saldo passou a ser escrito depois de reconciliar
(lista-movimentos.js:txMesHtml deixa um span vazio).

E os caminhos que só mexem no que se vê deixaram de chamar o render:
escrever na pesquisa, mudar um filtro e trocar a ordenação passam pelo
lista-movimentos.js:refrescarMovimentos. Medido com 501 movimentos: uma tecla passou
de ~48ms e 6 110 nós refeitos para 4–12ms, com zero linhas recriadas e
zero movidas — só saem as que deixaram de servir.

As outras listas com chave (vistas.js:listaViva) têm uma via parcial comum,
a da pesquisa (vistas.js:refrescarListasVivas, chamada pelo
vistas.js:lfSearch): refaz a moldura e reconcilia cada lista pela chave; se
uma lista tem de fazer nascer um cartão, ou as duas árvores não batem certo,
desiste, e o render faz o resto.

Uma via parcial refaz a vista a partir de um molde, e o molde tem de ser o
que o render poria — com a casca que ele põe à frente de cada vista: os
separadores da área (navegacao.js:abasDaArea) — e é dali que o
navegacao.js:abasAssentar os leva para a casa deles, por cima do #view. Sem
ela, a primeira tecla da pesquisa levava os separadores do telemóvel. Nos
Movimentos o caminho curto deixa a barra da pesquisa no documento
(vistas.js:barraDaPesquisaViva) — a moldura nova entra à volta dela, e o
campo não perde o foco nem o que o teclado estava a compor — e guarda o
painel dos filtros (lista-movimentos.js:txGuardarNo), que não volta ao topo a
cada escolha e se repinta por dentro. A barra nunca vai para o molde: um
campo que sai do documento, nem que seja por um instante, perde a
composição do teclado.

Quem migrar a vista seguinte tem três coisas a respeitar: a chave é o id
do registo e vive num data-chave que o reconciliar escreve; quem refaz
linhas sem passar pelo render tem de repor o que vive no DOM (o
tornarFocavel e as marcas da seleção, CW.selPintar); e o caminho curto tem
de refazer a casca dentro do #view e acertar o que está fora dele — o botão
dos filtros (vistas.js:pintarBotaoFiltros) e, nos Movimentos, o da seleção,
que o pintarBotaoFiltros devolve ao funil (cloud/selecao.js:CW.selCabecalho).

## As famílias dos pontos de interação
A app tem 233 pontos em que alguém toca, escreve, arrasta ou chega pelo
teclado. Quase todos os defeitos de interface desta fase foram erros de
CATEGORIA — uma regra pensada para uma família aplicada a outra: o afundar
de um botão posto nas formas de um gráfico (as barras saltavam ao toque), a
chave do toque longo reaproveitada como chave de animação (a visão geral
deslizava 606px sozinha), a fita de virar a página posta num gráfico que só
devia redesenhar-se. Nenhum foi um erro de lógica.

São dois eixos, e só um se declara.

**O que o ponto toca** — declara-se num data-toca, porque não há como
adivinhá-lo de fora:

- nada — responde e acaba em si (uma dica, abrir uma dobra, copiar para a
  área de transferência). Repintar aqui É o erro: apaga o estado que se
  acabou de pôr.
- vista — muda o que se vê e não escreve nada (filtrar, pesquisar, ordenar,
  escolher o âmbito, redesenhar uma peça, virar a página). A posição de
  leitura e o foco do teclado têm de sobreviver.
- camada — abre uma janela por cima. O ecrã de baixo fica exatamente como
  estava; um render() aqui é um defeito.
- rascunho — muda o formulário em memória. Ritual obrigatório: colher antes
  de repintar, senão o que a pessoa escreveu desaparece.
- dados — escreve, na base ou no servidor. Recibo obrigatório, e a permissão
  reverificada no momento de gravar e não só no de abrir.
- modo — muda o significado de todos os outros pontos do ecrã (a seleção, a
  edição do painel). Precisa de saída garantida por todos os caminhos.
- ecra — leva a outro ecrã. É a única família a que a animação de chegada
  pertence.

**Como se alcança** — NÃO se declara: lê-se do DOM (testes/ui/invariantes.js).
Um button ou um a é nativo; um div com role=button é um alvo promovido pelo
vistas.js:tornarFocavel; o que está dentro de um svg é uma forma; o que só
existe por data-lp é um gesto. Um atributo a mais seria uma segunda verdade
a dessincronizar-se da primeira — foi exatamente isso que aconteceu quando o
data-lp passou a valer também como chave de animação.

Os contratos que se verificam no browser, a cada cena do percurso: uma forma
de gráfico nunca escreve nem navega (é a família do «reage com o desenho, não
com o afundar de um botão»); quem escreve tem de ter nome, porque um alvo mudo
que grava não tem como ser explicado a ninguém; e quem destrói declara-o, com
um data-risco, para o texto do aviso e a existência de Anular deixarem de ser
escolhas de hábito.

E a regra que sai de tudo isto, e que já foi aprendida duas vezes: uma
fábrica de botões não inventa a família — recebe-a de quem a chama. Era
assim que os pontos mais perigosos da app (apagar um imóvel, um contrato,
uma hipoteca) e todas as opções dos menus de escolha ficavam fora das
verificações. O mesmo botão, com o mesmo aspeto, ora filtra, ora mexe no
formulário, ora grava: só quem o cria sabe qual é.

A cobertura é medida e só pode subir: o percurso conta os pontos sem família
e falha se passarem do que estava. Uma taxonomia que só vive num documento
apodrece — e temos a prova, porque o data-lp ERA a categoria «linha com toque
longo», estava escrito, e foi reaproveitado na semana seguinte sem que nada
travasse.

## Padrões de página
O cabeçalho é o header.top (estilos.css:header.top): título e subtítulo
vêm de TABS (navegacao.js:TABS; vistas.js:render), escritos pelo
navegacao.js:tituloDoEcraHtml e pelo navegacao.js:subtituloDoEcra (ver
«Navegação»). O sino das
notificações só aparece na visão geral (notificacoes.js:notifSino).

Os filtros não ocupam a página. Nas análises estão atrás do botão de funil
do cabeçalho (vistas.js:hdrFiltToggle, vistas.js:hdrFiltN; o render
pinta-o). O botão ganha um ponto quando há filtros ativos
(estilos.css:.filtbtn) e acende com o painel aberto: primário no
computador; no telemóvel, onde o cabeçalho tira o fundo aos botões, o par
suave da escolha feita, --accent-soft com --accent-text
(estilos.css:#hdrFilt.primary, no header.top do telemóvel) — com o primário
só, o ícone ficaria na --accent-ink, da cor do cabeçalho, e o botão sumia
justamente quando é a maneira de fechar o painel. Diz o mesmo ao leitor de
ecrã pelo aria-expanded (vistas.js:pintarBotaoFiltros); nos Movimentos,
onde o botão do cabeçalho é o «Selecionar vários», não o leva. O painel
(estilos.css:.fwrap, estilos.css:.fpanel) é pegajoso e flutua por cima do
conteúdo sem o empurrar: preso ao topo, desaparecia ao primeiro scroll. Nas
listas e nos Movimentos o funil fica ao lado da pesquisa, que está sempre à
vista, e o botão do cabeçalho só existe onde há seleção de vários — os
Movimentos, os Imóveis, os Contratos, os Inquilinos, as Visitas e os
Planeados —, onde é o «Selecionar vários», a caixa com o visto
(vistas.js:LF_COM_CABECALHO, vistas.js:pintarBotaoFiltros; ver «Os
Movimentos»). Nos Inquilinos, nas Visitas e nos Planeados a base não o pinta,
e quem o mostra é a camada da seleção, que corre depois
(cloud/selecao-listas.js:selLCabecalho). Nos Proprietários e nos Créditos não
há botão no cabeçalho: dois botões para o mesmo painel eram ruído. Nas
Projeções e na Avaliação o botão é a roda dentada das opções (ver abaixo).

Os painéis de filtro têm um modelo só (a nota do vistas.js:lfSel): mexes, a
lista muda logo atrás, sem «Aplicar»; «Limpar» à esquerda, «Fechar» à
direita. Nas análises, o «Limpar» e o «Fechar» vivem num pé preso ao fundo
da caixa (vistas.js:fpanelPe, estilos.css:.fp-pe; vistas.js:anaPanel), na
forma do rodapé das janelas: o resto rola por trás,
o pé fica, com a divisória e o fundo do cartão; no telemóvel vão a meias,
com 48px. A caixa continua a ser quem rola (o cloud/filtros.js segue as
listas abertas pelo scroll dela) e o pé é o último filho, pegajoso em
baixo: num painel curto fica logo a seguir aos filtros, sem esticar a
caixa, e o scroll-padding da caixa é a altura dele, para o Tab não deixar um
campo escondido por trás. Mexer num filtro repinta o ecrã, e a caixa volta
à rolagem em que estava (vistas.js:rolagemDoPainel,
vistas.js:reporRolagemDoPainel): escolher a ordenação, no fundo de um
painel comprido, não atira a caixa para o topo. O anaPanel monta-o
(vistas.js:anaPanel; o seletor dos filtros comuns só onde o ecrã o pede), e
o da Visão geral — o imóvel em foco — é o vistas.js:anaPanelPadrao. Nas
listas e nos Movimentos o «Limpar» e o «Fechar» estão no topo, ao lado do
título (ver abaixo e «Os Movimentos»). Um botão de filtros que se acende
abre sempre um painel: na Visão geral sem movimentos (a jornada, o «Ainda
não há dados») o painel não tem o seletor, que não teria o que filtrar, e
diz porquê, com o «Adicionar movimento» quando a pessoa o pode fazer
(painel-geral.js:dashBarVazia, estilos.css:.fp-vazio).

Todas as listas filtram como os Movimentos (vistas.js:lfCabeca), e é um
componente só, que veste as classes deles, em vez de uma cópia por lista. A
lista declara o que tem — o nome no singular e no plural, quantos passam, os
campos e a ordenação — e recebe a barra (vistas.js:lfBarraHtml), o painel
(vistas.js:lfPainelHtml, vistas.js:lfPainelCorpo) e os chips
(vistas.js:lfChipsHtml), por esta ordem; a interface está no comentário por
cima do lfCabeca. A barra é a pesquisa sempre à vista, com o funil ao lado,
que diz quantos filtros estão ligados sem contar a pesquisa
(vistas.js:lfNFiltros) e abre o painel completo. A pesquisa vai por palavras
e frases entre aspas, sem ligar a acentos (vistas.js:lfHit), espera 280 ms e
devolve o foco com o cursor no fim quando o campo foi recriado
(vistas.js:lfSearch, como o lista-movimentos.js:onTxSearch); o limpar dela é
o ic('x') com o nome «Limpar a pesquisa». A barra fica por cima do que
filtra: no topo nos Imóveis, nos Contratos, nas Pessoas e nas Visitas; nos
Planeados depois da faixa de quem vem de trás e do cartão «Por confirmar»,
que não filtra; nos Créditos depois do resumo e do aviso dos pagamentos sem
hipoteca. Sem registos nenhuns não há barra: fica o vazio com o seu botão.

Os filtros mais usados estão à vista, em chips por baixo da pesquisa, e são
os mesmos do painel — mexer num muda o outro. Cada chip é o menu da casa
vestido de chip (vistas.js:lfChip, lista-movimentos.js:txChipSel):
desligado diz o nome do filtro; ligado diz o valor, com o fundo cobalto e um
× que limpa só esse (vistas.js:lfLimparCampo); as escolhas levam quantos lhe
cabem pelos olhos dos outros filtros («Em vigor · 3»). Um chip `'largo'` só
aparece a partir de 901px, ou ligado (o «Pago por» dos Movimentos). Um chip
que não é um seletor leva ao painel com o foco no campo dele
(vistas.js:lfAbrirEm; estilos.css:.lfm-chip-abre) — o «Dias e horas» das
Visitas, como o «Escolher datas…» dos Movimentos. Depois dos chips, o
«Limpar» (vistas.js:lfChipsHtml), em todos os ecrãs sempre que há alguma
coisa para limpar — um chip, um filtro só do painel ou só a pesquisa
(vistas.js:lfCount); uma lista sem chips rápidos fica com a fila só com ele.
A fila parte em linhas e não rola de lado. O chip diz o nome ao leitor de ecrã uma vez: quando o rótulo
já começa por ele («Ordenar: renda»), só o rótulo.

O painel é o dos Movimentos (vistas.js:lfPainelCorpo, as classes
estilos.css:.mov-fwrap, estilos.css:.mov-filtros-card,
estilos.css:.mov-grelha): o título com o «Limpar» (com alguma coisa para
limpar, a pesquisa incluída) e o «Fechar» NO TOPO, «Aplicam-se ao mexer · N
imóveis» e os campos em secções sem nome (vistas.js:filtrosEmSeccoes,
estilos.css:.mov-seccao): os seletores; os campos de data e de hora, cada
intervalo lado a lado e os soltos depois; o «Ordenar por» com a «Ordem» ao
lado (vistas.js:lfCampos: a «Ordem» só com uma ordenação escolhida). Cada
secção é uma grelha de duas colunas que começa numa linha nova, separada da
de cima por uma linha fina e sem título; uma secção sem campos não aparece.
Na grelha, a opção vazia diz o curto («Todos»), e o campo ligado veste o
cobalto (estilos.css:.mov-ligado). Além dos seletores (vistas.js:lfSel, que
aplica pelo vistas.js:lfMudar e respeita o `aplicar` do campo), há campos de
data e de hora (vistas.js:lfCampoNaGrelha), lado a lado como o «De» e o
«Até» dos Movimentos; um intervalo conta como um filtro no funil (o
`junto`, vistas.js:lfCount).

O estado é o lf(k) da lista, e nada mais. O «Limpar» (vistas.js:lfClear)
tira os filtros e a pesquisa e deixa a ordenação, que não é um filtro, como
o clearTxFilters dos Movimentos. Na via parcial (vistas.js:refrescarListasVivas)
a barra fica no documento (vistas.js:lfBarraViva) — o resto troca-se à volta
dela e só o funil se refaz, se mudou —, e quem escreve não perde o foco, o
cursor nem o que o teclado compunha: um nó que sai do documento perde o
foco, e o teclado do telemóvel fechava-se a meio de uma palavra. Quando a
via parcial desiste (nasce um cartão, a lista fica sem resultados) e quando
outra coisa repinta (a sincronização), o render também não tira do
documento a barra onde se está a escrever: com o foco no campo de uma
.mov-barra, a vista nova entra à volta dela (vistas.js:pintarAVoltaDaPesquisa,
vistas.js:trocarAVoltaDaBarra). Sem o foco lá, o render pinta como sempre.
Ao teclado, o funil abre e fecha o painel com o foco a
ficar nele, e o «Fechar» devolve-o ao funil (vistas.js:lfFocarFunil);
escolher num seletor deixa o foco no seletor refeito (vistas.js:lfReporFoco);
o «Limpar» do painel, que some, passa o foco ao «Fechar». O Enter na
pesquisa (vistas.js:lqTecla, lista-movimentos.js:txqTecla,
vistas.js:enterDaPesquisa) aplica logo, sem os 280 ms; no telemóvel tira o
foco ao campo, e o teclado fecha; com rato e teclado
(`(hover:hover) and (pointer:fine)`) o foco fica no campo.

Nos Imóveis, nos Contratos, nos Inquilinos, nas Visitas e nos Planeados o
botão do cabeçalho é o «Selecionar vários», a caixa com o visto
(icones.js:caixaVisto; cloud/selecao-listas.js:selLCabecalho, a seguir ao
cloud/selecao.js:patchHdrSel, que embrulha): é da camada da seleção e não
da base, que não conhece a nuvem; corre depois da base
(vistas.js:pintarBotaoFiltros) e da camada do painel (cloud/painel.js:patchHdr,
que só despe o «Concluir» que vestiu — cloud/painel.js:HDR_CONCLUIR).
Sem a camada, o hdrFiltToggle continua a abrir o mesmo painel. O caminho
curto repõe-no (CW.selCabecalho, chamado pelo vistas.js:refrescarListasVivas
depois do pintarBotaoFiltros).

As contagens de uma lista contam o que a lista pode mostrar: as escolhas dos
chips com quantos há e o «Aplicam-se ao mexer · N» contam só os registos que
passam pelo âmbito, como as linhas (ambito.js:visiveis) — nos Contratos, um contrato de um imóvel
fora do âmbito, ou sem imóvel, não entra na conta
(lista-contratos.js:vContracts).

As listas dos Imóveis, dos Inquilinos, das Visitas e dos Contratos dividem-se
pela origem de cada registo (vistas.js:listaPorOrigem): os meus, os
partilhados comigo e aqueles em que colaboro, por esta ordem. A origem é a do
imóvel (acessos.js:origemDaCasa): sem dono de fora é meu — mesmo que eu o
partilhe —; com cargo é um imóvel em que colaboro; com dono de fora e sem
cargo é partilhado comigo (a ligação ou o grupo). Sem imóvel, ou com um que
já não está na base, é meu. O inquilino segue a casa dele
(acessos.js:origemDoInquilino); a visita e o contrato seguem o imóvel. Cada
secção com registos é uma secção com um h2 e quantos registos tem
(estilos.css:.org-cab), sempre — mesmo sendo a única: quem só tem casas suas
lê «Os meus imóveis» por cima da lista (vistas.js:listaPorOrigem). Uma secção
vazia não aparece; sem registos nenhuns não há secção nem título, e fica o
vazio de sempre (o vazioFiltro, ou o vazio da lista com o seu botão — quem
chama já o pôs antes). A secção única guarda os ids de sempre das listas
vivas («imoveis», «inquilinos», «visitas:Próximas», «contratos»), para o
vistas.js:refrescarListasVivas os achar no ecrã a cada tecla da pesquisa; com
duas ou três, cada uma tem a sua lista viva com sufixo (`imoveis:meu`). O
título distingue-se dos grupos de dentro pela cor da
frente — o texto a --accent-text, com um traço por baixo — e pelo tamanho
(estilos.css:.org-tit), o que sobrevive ao escurecimento forçado do Samsung.
Os títulos: «Os meus imóveis», «Os meus inquilinos», «As minhas visitas», «Os
meus contratos»; «Partilhados comigo» («Partilhadas comigo» nas visitas); «Em
que colaboro» (lista-imoveis.js:ORIGEM_IMOVEIS,
lista-pessoas.js:ORIGEM_INQUILINOS, visitas.js:ORIGEM_VISITAS,
lista-contratos.js:ORIGEM_CONTRATOS). O agrupamento de sempre fica dentro de
cada secção, um nível abaixo: as Próximas e as Passadas das visitas (h3,
debaixo do h2 da secção), e os grupos por imóvel dos contratos
(lista-contratos.js:ctGruposDaLista), cada secção com a sua tabela no
computador.

O filtro «Origem» é um campo do lfCabeca com a chave or, chip rápido: Todos /
Os meus / Partilhados comigo / Em que colaboro (nas visitas, Todas / As
minhas / Partilhadas comigo / Em que colaboro), cada escolha com quantos lhe
cabem entre os que passam os outros filtros, e o «Todos» sem número
(vistas.js:lfOrigem). Só existe quando a lista inteira, antes de qualquer
filtro, tem registos de pelo menos duas origens — o chip não aparece e some a
cada tecla da pesquisa —, e só oferece as origens que há; um valor guardado
que deixou de servir sai do estado, para não cortar nem contar no funil um
filtro que não se vê. Ligado, fica só a secção dessa origem, com o título
dela. O estado dos
imóveis e dos contratos conta com a origem, e a origem com o estado.

Uma lista é um cartão com uma linha por registo, separadas por um traço — os
imóveis, que têm capa, vão em cartões soltos. Cada linha tem data-lp: o
título, o essencial numa linha curta separada por «·», os selos e, à
direita, o valor. Os contratos agrupam-se por imóvel, cada grupo com um
cabeçalho de classe própria e a renda do mês à direita
(estilos.css:.ct-grupo-cab; ver «Os Contratos»). Não há ⋮: tocar na linha
abre a ficha, onde estão as ações (o ⋯ da ficha), e o toque longo continua —
nos movimentos, nos imóveis, nos contratos, nos inquilinos, nas visitas, nos
planeados e nos modelos entra na seleção de vários com o tocado já marcado
(cloud/selecao-listas.js:lpLongo → cloud/selecao-listas.js:CW.selLEntrar), o
mesmo gesto em toda a app; nos proprietários não faz nada; sem conta, onde a
nuvem não corre, abre as opções. As opções de um planeado
vivem no ⋯ da ficha (planeados.js:recView: Rever e confirmar, Silenciar ou
Reativar avisos, Editar, Apagar) e as de um modelo também
(planeados.js:tplView: Editar e Apagar, com o «Usar modelo» no rodapé); o
«Recusar desta vez» e o «Preencher N em falta» de um por confirmar vivem no
⋯ da linha do cartão «Por confirmar» (planeados.js:pendMenuItens). A folha
das opções (planeados.js:lpPlaneado, planeados.js:lpModelo) continua a
existir para quem a chama, com «Selecionar vários» no fim
(planeados.js:lpPortaSelecao, cloud/selecao-listas.js:selLPortaNoFim) — como
a dos imóveis e dos contratos —, mas o toque longo já não a abre. Em
seleção, o toque longo marca e desmarca como o toque nos Imóveis, nos
Contratos, nos Inquilinos, nas Visitas e nos Planeados
(cloud/selecao-listas.js:CW.selLTocar). A
porta visível do toque longo é a própria linha, que o tornarFocavel torna
alcançável pelo teclado (Enter abre a ficha): o percurso aceita como caminho
visível a linha focável que abre a ficha (testes/ui/invariantes.js); a porta
da seleção pelo teclado é o ☑ do cabeçalho. Em seleção, a porta visível é a
barra do fundo.

No telemóvel (até 520px), as ações de uma renda por confirmar alinham-se em
colunas iguais, de ponta a ponta, e o «Confirmar e emiti o recibo» vai a toda
a largura por baixo (.acoes-renda e .com-recibo, KAN-408), no sino e nos
Planeados.

A lista dos imóveis é a exceção com capa, a prancheta M-Casas
(lista-imoveis.js:vProperties): cada cartão leva a capa à esquerda, da altura
do cartão — a primeira foto, pintada depois do render
(lista-imoveis.js:propsDepois), ou o mosaico do imóvel (ver «Tokens») —, e à
direita o nome, a morada, o selo do estado, três números e os
selos do que pede atenção (lista-imoveis.js:imvCartao,
lista-imoveis.js:imvNumeros, estilos.css:.imv-card). Os rótulos dos números
são o span filho direto (estilos.css:.imv-kv>span), para não vestirem o
valor; nas colunas estreitas do cartão, um valor de um milhão ou mais vai em
milhões («1,25 M€»), com o valor
inteiro no title e num .imv-so-leitor (lista-imoveis.js:imvEuroCurto),
porque a reticência num número de dinheiro escondia o próprio valor. Os três
números dependem do imóvel: com renda, Renda, Rentabilidade e Dívida; de arrendamento sem
renda, Renda vazia, Valor e Dívida; de uso próprio, Valor, Aquisição e
Dívida — cada um só com o cargo e o serviço que o deixam ver (contract.view
e os Contratos, report.view, loan.view e os Créditos). O selo do estado tem
as cores da linguagem:
arrendado verde, parcial («3/4 quartos») cobalto, vago âmbar, uso próprio
cinzento (lista-imoveis.js:imvCorDoEstado; a chave e o texto continuam no
registos.js:propStatus). Os selos do que pede atenção vão por esta ordem: os
por confirmar («1 renda em atraso» a vermelho, «2 por confirmar» a cobalto,
contados numa passagem só pelos planeados,
lista-imoveis.js:imvPendentesPorImovel), os contratos por começar, o que está
por acertar entre proprietários (cinzento: é uma conta, não um perigo), «Por
quartos» e os colaboradores.

Por cima da lista, a pesquisa à vista com o funil (vistas.js:lfCabeca), que
encontra também quem mora no imóvel — os inquilinos dos contratos vivos —,
para quem pode ver os contratos. Os chips rápidos são o estado — cada um
com quantos imóveis há nele entre os que passam os outros filtros,
«Arrendados · 2» (lista-imoveis.js:imvCampoEstado, aplicado pelo
lista-imoveis.js:imvFiltroRapido; ligado diz o rótulo curto do
lista-imoveis.js:ESTADOS_RAPIDOS) —; o do arrendamento só no ecrã largo,
para a fila caber numa linha aos 390px. No painel, mais a ordenação: nome e
valor sempre, a renda e a rentabilidade bruta com os Contratos, a dívida com os Créditos
(sem eles não ordenavam nada). Não há filtro de proprietário nem o seletor
dos filtros comuns, que ali não tinham o que aplicar: a pesquisa encontra os
imóveis pelo nome dos donos. Sem os Contratos não
há chip do estado. No computador os cartões vão numa grelha de colunas de
400px no mínimo (estilos.css:.imv-lista).

Um ecrã de análise é uma coluna de blocos, cada fila um .cols: a Visão geral
pela ordem do canvas (painel-geral.js:vDashboard; ver «A Visão geral»), a
Avaliação do herói aos gráficos (avaliacao.js:portCard; ver «A Avaliação e
as Projeções»).

As Projeções e a Avaliação filtram como as listas, mas só com a fila de
chips: no sítio da barra das listas (vistas.js:lfCabeca) está o chip
«Imóvel» — um imóvel ou um grupo, o foco da análise — e mais nada: sem
pesquisa, que numa análise não há o que procurar, sem funil e sem painel
(vistas.js:anaChips, projecoes.js:prjChips, avaliacao.js:avaChips). O chip é
o seletor da casa vestido de chip, com as classes dos das listas
(estilos.css:.mov-chip): desligado diz «Imóvel» e leva a seta; ligado diz o
nome, no cobalto, com o × que volta a todos os imóveis e deixa o foco no
chip (vistas.js:anaChipFocar). Escolher pelo teclado devolve o foco ao chip
refeito (projecoes.js:onProjProp, avaliacao.js:onRepSel, pelo
vistas.js:lfReporFoco). Não há chip de proprietário. Na Avaliação, as ações
da página são um botão só, na mesma linha do chip, à direita — também no
telemóvel (estilos.css:.ana-topo): o botão de partilha
(avaliacao.js:avaPartilha), de ícone (ic('partilhar'), os três pontos
ligados), .btn.so-icone de 44×44, com o nome «Partilhar» (aria-label e
title). Abre o menu de ações da casa (.menuwrap/.menupop, pelo
componentes.js:menuOpen) com «Partilhar avaliação» (copias.js:shareReport) e
«Exportar movimentos (folha de cálculo)» (copias.js:movimentosXlsx); cada opção fecha o menu
antes de correr, e o menu fecha também ao tocar fora, ao rolar e com o
Escape. O componentes.js:menu leva sempre o ⋯ e o nome «Opções», por isso o
menu escreve-se à mão, com a mesma .menuwrap/.menupop, para fechar e se
posicionar como todos os outros. Tem a largura das opções, sem as partir, e
não passa da largura do ecrã (estilos.css:.ava-partilha). Um nome comprido leva
reticências no chip, que nunca passa da largura (estilos.css:.ana-chips).
Sem imóveis no âmbito e sem foco, o chip não se escreve.

Nestas duas, o botão do cabeçalho é a roda dentada (icones.js:roda), e não
o funil: abre a janela das opções (vistas.js:ANA_RODA, vistas.js:registarRoda,
vistas.js:pintarRoda; o «alternar» do registo da análise —
projecoes.js:prjOpcoes, avaliacao.js:avaOpcoes). O nome é «Opções da
projeção» / «Opções da avaliação» (aria-label e title); diz que abre um
diálogo (aria-haspopup="dialog"), não diz aberto nem fechado, nunca acende e
não leva o ponto dos filtros — o chip já está à vista. A Visão geral e o IRS continuam com o funil e o painel
(vistas.js:anaPanelPadrao, fisco.js:vFisco). O da Visão geral tem o imóvel e,
quando os há, os filtros comuns; o do IRS tem só o ano dos rendimentos, sem
filtros comuns, e a frase de quem é a declaração — não há titular a escolher,
é sempre a de quem tem a sessão (ver «A Declaração sabe a tua situação»). É
só lá que se escolhe o ano: a barra do IRS (estilos.css:.ana-barra) tem só as
ações da página e não o repete. Por isso o ponto do funil conta o ano, quando
foi escolhido e não é o automático (fisco.js:fiscoAnaN,
fisco-resumo.js:fiscoAnoAuto): sem o ano à vista na barra, o ponto diz que a página
está noutro.

A janela das opções (vistas.js:anaOpcoes) tem as linhas das Definições ›
Valores por omissão (estilos.css:.def-vr; vistas.js:anaLinhaOpcao) — são os
mesmos números de db.settings —, a nota do que vale em branco, e só o
«Fechar». Projeções: o horizonte (anos), o aumento das rendas (%) e a
inflação das despesas (%); Avaliação: a rentabilidade que queres ter (%). Cada campo grava
ao escrever, e a página por trás acompanha (projecoes.js:prjOpcao →
prjDefinir; avaliacao.js:avaOpcaoYield → capTargetSet), com as regras de
definicoes.js:NORMA_DOS_VALORES; um valor igual ao gravado não redesenha, e
nenhum chama o vistas.js:setSet direto. Ao sair do campo, o campo passa a
dizer o que ficou gravado (o horizonte em branco é 1). Depois de cada
gravação o retrato da janela é o de agora (vistas.js:anaOpcaoGravada): o X,
o Escape e o fundo fecham sem «Sair sem guardar?». O placeholder é
«Opcional». Os ids ficam (#prjHorizonte, #prjAumento, #prjInflacao,
#avaYield), e o redesenho continua pelo prjRepintar/avaRepintar, que não
tiram o foco ao campo. A janela entra e sai pela folha da casa
(componentes.js:openModal), sem movimento próprio.

Gravar um campo ou um interruptor da Análise não tira o foco a quem usa o
teclado. O render troca a vista inteira, e quem tinha o foco desaparecia: o
foco caía no <body> e o Tab seguinte voltava ao topo. A escrita é logo, e o
redesenho devolve o foco a quem o tinha — pelo id, ou, nos botões sem id (o
A/B do titular), pelo data-click, que não muda ao redesenhar. No change de
um campo o foco ainda vai a caminho do seguinte, por isso o redesenho espera
que ele assente (um setTimeout); num clique é logo (avaliacao.js:avaRepintar,
projecoes.js:prjRepintar, fisco.js:fisRepintar; o fisco.js:fiscoGravarIrs
recebe o adiar de quem grava num change). Por isso cada campo
que grava ao sair tem id (#avaYield, #prjHorizonte, #prjAumento e
#prjInflacao, na janela das opções, vistas.js:anaOpcoes). São três cópias,
como os cartões: cada serviço carrega sozinho.

Um cartão da Análise tem o título na letra dos títulos, a 18px (16 no
telemóvel), com o subtítulo ao lado (estilos.css:.ana-cartao;
avaliacao.js:avaCartao, projecoes.js:prjCartao, fisco-quadros.js:fisCartao — três
cópias, porque cada serviço carrega sozinho). As tabelas da Análise têm o
cabeçalho em maiúsculas pequenas, rolam dentro da caixa e, as que começam
pelo nome, prendem a primeira coluna ao rolar (estilos.css:.ana-fixa); a
linha dos totais é cinzenta (estilos.css:.ana-total), e uma linha que abre
uma ficha tem hover e premido diferentes. Numa tabela com a primeira coluna
presa, a linha dos totais escreve o «Total» só na primeira célula, sem
colspan — a célula presa com várias colunas passava por cima dos valores ao
rolar —, e essa célula é cinzenta como o resto da linha
(o tr.ana-total td; avaliacao.js:repCard). No
telemóvel, o botão do canto do cabeçalho de um cartão fica à direita do
título e do subtítulo, numa grelha, em vez de cair numa fila só dele
(estilos.css:.ana-cab:has(>.ana-extra)).

Todo o vazio convida: um <b> a dizer o que falta e uma frase a dizer o que
fazer (painel-geral.js:vDashboard, lista-imoveis.js:vProperties, lista-contratos.js:vContracts,
lista-pessoas.js:vTenants, lista-pessoas.js:vOwners; planeados.js:vRecurring). Com
filtros ativos o vazio é «Nada neste filtro» com o botão «Limpar
filtros», que limpa seja o que for sem saber onde está — um vazio só,
escrito num sítio (vistas.js:vazioFiltro, vistas.js:limparFiltroAtual).

O que é longo abre fechado, e a escolha fica no aparelho: o cartão «Por
confirmar» (planeados.js:pendingCard, planeados.js:pendShut; a chave
gi_pend_shut é planeados.js:PEND_LS). A visão geral existe para se ver o
património de relance; quatro movimentos abertos ocupavam 600 dos 900px
antes de aparecer um único indicador. O cabeçalho diz o que é preciso
saber (quantos em atraso, o total, quantos esperam); a lista abre-se com um
toque. Guarda-se '0' explícito quando se abre, para distinguir «nunca
mexeu» de «quis aberto». O dos prazos não precisa: são quatro linhas curtas,
e o resto está a um toque, no sino filtrado (prazos.js:prazosCard). O
cartão «Por confirmar» da Agenda também abre fechado
(calendario.js:calPendCard, calendario.js:calPendShut; a chave
gi_agenda_pend_shut é calendario.js:CAL_PEND_LS), com outra chave de
propósito: nos Planeados a lista é a razão de lá se ir, na Agenda é um
aparte do mês, e abrir um não abre o outro.

Quando a mudança é local, repinta-se só o cartão, não a vista:
painel-geral.js:donutDrill, planeados.js:pendToggle e o dia do calendário
(calendario.js:calSel troca a classe .on na grelha e repinta só o painel
de calendario.js:calDiaPanel). O calendario.js:calPendAlternar nem repinta
o cartão: troca a classe num nó vivo. render() substitui o innerHTML de #view e
perde o estado do DOM (vistas.js:render; index.html:#view).

## A Visão geral
A Visão geral segue a ordem do canvas (painel-geral.js:vDashboard): o «Pede
atenção», os quatro indicadores do ano, a faixa âmbar das despesas sem
imóvel, as entradas e saídas mês a mês ao lado do fluxo de caixa acumulado do ano, as
despesas por categoria, o fluxo de caixa por imóvel e a renda por contrato lado a
lado, e o Portefólio ao lado das contas entre proprietários. Cada fila é um
.cols, e a nuvem parte-as em blocos arrumáveis e dá a cada cartão a largura
da fila (cloud/painel.js): dois numa fila são metades (.cw-wide), três são
terços (.cw-terco), um sozinho atravessa (.cw-full), e a faixa âmbar
atravessa sempre (.vg-cheia). A grelha tem doze colunas
(estilos.css:.cw-dash) e responde à largura da vista, não à do ecrã: abaixo
de 560px tudo atravessa, e os terços só começam nos 900px. Os valores são
por inteiro, e não há filtro global de proprietário (ver «Navegação»). O
painel dos filtros tem o seletor do que está em foco e, quando os há, o
seletor dos filtros comuns, que aqui aplicam o imóvel (painel-geral.js:dashBar).
O seletor tem as opções das análises (vistas.js:anaOpcoesImovel: todos, cada
imóvel do âmbito e, depois de uma linha, os grupos) e, depois de outra linha,
os proprietários (painel-geral.js:dashOpcoesImovel): «Os meus» (os imóveis de
que sou dono ou comproprietário, acessos.js:souDono) e «Proprietário · Ana
Costa» por cada proprietário com quem partilho (pessoas.js:donosComPartilha,
com os Proprietários ligados), que filtra os imóveis de que essa pessoa é
comproprietária. Só entra quem tem algum imóvel no âmbito — um proprietário
com quem só tenho uma ligação dava uma vista vazia — e, sem ninguém assim, não
há a secção, nem «Os meus». O título do cartão do Portefólio diz o que está
em foco (painel-geral.js:dashNomeDoFoco): o imóvel, «Grupo · Família»,
«Proprietário · Ana Costa» ou «Os meus imóveis». As Projeções e a Avaliação
escolhem do vistas.js:anaOpcoesImovel, sem proprietários. Um proprietário em
foco é um grupo que não está na base: 'g:o:UID', e 'g:o:*' para «Os meus»
(registos.js:DONO_EU, registos.js:pidDono). Fica com o prefixo dos grupos de
propósito: o registos.js:pidProps dá-lhe os imóveis, e tudo o que pergunta «é
um imóvel ou são vários?» — o peso dos movimentos (saldos.js:txW), as contas
entre proprietários (vistas.js:contasCard), o «Novo movimento»
(navegacao.js:criarMovimento), o fluxo de caixa por imóvel — já o trata como
vários. Um proprietário sem imóveis no âmbito larga-se, como um imóvel que
saiu (painel-geral.js:vDashboard). A
apresentação do separador segue as mesmas caras — a jornada, o vazio, os
números e o «O que podes fazer» (apresentacao-analise.js:aprACaraDoPainel).

O «Pede atenção» (painel-geral.js:pedeAtencao) é só o que muda decisões. No
computador são cartões lado a lado (estilos.css:.vg-atencao-grade): os por
confirmar (planeados.js:pendingCard, dos Planeados), os prazos legais e
fiscais (prazos.js:prazosCard) e, na terceira coluna, um cartão só,
«Pedidos e atividade»: os pedidos por responder no cimo e, por baixo, a
atividade dos outros nas casas partilhadas (painel-geral.js:atividadeCard).
No telemóvel é um cartão com uma linha por assunto
(painel-geral.js:atencaoLinha, o componente .linha), com a divisória entre as
linhas e não por baixo do título (estilos.css:.vg-atencao-linhas, o
.linha+.linha), que abre o sino só com
esse assunto: notifModal('confirmar'), notifModal('prazos'),
notifModal('pedidos'), e notifModal('') para a atividade. Qual se vê decide
o CSS, ao corte da casca (900px). Nada antes de saber o estado
(espera.js:sabemosOEstado), e a atividade só depois de o sino ter marcado a
primeira leitura — é ele que a marca e a grava (notificacoes.js:notifMarca).

Na mesma atividade vai quem saiu de uma casa que fica comigo
(notificacoes.js:notifSaidas, de CW.state.departures): «Rui deixou de
colaborar em T2 Benfica.» (só ao dono) e «Rui saiu de T2 Benfica a
10/07/2026: a quota que tinha passou para ti, desse dia em diante.» (a todos
os que ficam; as outras frases das casas em notificacoes.js:notifFraseDoAviso,
e em «Quem fica recebe um aviso», nos Grupos partilhados), com a data e a hora por baixo e as
iniciais de quem saiu (notificacoes.js:notifQuem). A atividade e as saídas
juntam-se pela hora (notificacoes.js:notifAtividade) no cartão do painel, e
são também atualizações do sino (notificacoes.js:notifNovas, o que o crachá
conta), com a mesma marca de leitura: o «Marcar tudo como lido» passa-as
também para as lidas. Tocar numa saída abre a ficha do imóvel quando ele
ainda está na base e os Imóveis estão ligados; sem isso a linha não é um
botão. Tocar num aviso das casas (uma linha de CW.state.departures: quem saiu,
«Todos aceitaram: … passou a gerir …», recusou, cancelou) lê esse aviso só,
antes de abrir a ficha, no sino e no cartão da atividade (o ir dele,
notificacoes.js:notifSaidas): sai das novas e do crachá, e os outros novos
continuam novos. A marca temporal (db.settings.notifLidoAte) não mexe — pô-la
até ao aviso tocado calava os mais novos que ainda ninguém viu. O id vai para
db.settings.notifLidos, um objeto {chave: 1} (notificacoes.js:notifLidos), que
sobe com as definições e se funde chave a chave entre aparelhos, pela razão
das apresentações (cloud/apresentacao.js:APR_CHAVE); guarda só os ids que o
servidor ainda manda (os 90 dias de worker/src/rotas/estado.js:DIAS_DOS_AVISOS),
e os outros saem a cada toque (notificacoes.js:notifLer). A atividade dos
registos (um movimento, uma visita de outra pessoa) não tem id de aviso: tocada
no sino, a chave dela é o tipo, o id e a hora (notificacoes.js:notifChave), e
um registo mudado outra vez volta a ser novo. Com os Colaboradores desligados, as saídas de colaboradores não
entram. Na linha do telemóvel, uma saída vai sozinha, sem o «Nome · » à
frente, porque já começa por quem saiu.

Os pedidos são da nuvem: a vista deixa o lugar `<!--vg-pedidos-->` na
terceira coluna, por cima da atividade, e a nuvem enche-o
(cloud/painel.js:pedidosNaPilha). Com atividade, as linhas dos pedidos
(partilha.js:linhasDosPedidos) entram no cimo do cartão dela, que passa a
chamar-se «Pedidos e atividade» — um cartão, como o canvas (Main), e não
dois empilhados. Sem atividade vai o cartão dos pedidos
(partilha.js:pedidosDashCard), sem o espaço nem a marca de quando vive à
cabeça (cloud/painel.js:pedidosNoAtencao). O sino mostra
todos os pedidos que esperam por mim, os convites para ligar as contas incluídos
(notificacoes.js:notifPedidos): contam no número, e respondem-se lá com Aceitar e
Recusar. Quem enviou o convite não ganha linha. Com um convite, o cartão dos
pedidos também fica à vista no telemóvel (.com-convites), e a linha «N pedidos
por responder» sai, para o mesmo não aparecer duas vezes. O vazio «Tudo em dia»
só aparece quando não há mesmo nenhum pedido. Uma proposta de novas quotas é um
pedido para quem ainda não a confirmou (notificacoes.js:notifQuotas): uma linha
no sino e outra nos «Pedidos por responder», com «Ver», que abre a janela da
proposta (cloud/utilizadores.js:CW.quotasVer) com a quota de agora e a nova de
cada um e, no rodapé, Rejeitar e Confirmar. Nunca se confirma sem a ver; quem
propôs não a recebe, e uma que não muda nada não pede resposta. Sem o «Pede atenção», os pedidos vão à cabeça da vista. A
marca do fim dos pedidos (`<!--fim-pedidos-->`, onde o guia pendura os
primeiros passos) fica no fim do bloco, para os passos entrarem depois do que
é urgente; a nuvem escreve-a ao recompor a vista, porque os filhos de um
elemento não trazem os comentários.

Os indicadores da Visão geral (.vg-kpi) usam o oitavo argumento do kpi (ver
«Componentes da casa»): a bolinha da cor da série no rótulo, o valor a tinta
na Bricolage, que encolhe com o próprio cartão — com os cêntimos tem 11 ou 12
letras — (estilos.css:.vg-kpi, container-type e 15cqi: de 16 a 30px no
computador, até 21 no telemóvel), a variação face ao ano
anterior numa linha («▲ 21% · 2025: 9 000 €»), a silhueta dos últimos 12 meses no
canto de cima, no lugar do ícone da evolução, e uma frase curta, só no
computador; a Prestações traz numa linha a mais o que se amortizou. O
Fluxo de caixa é o cartão azul-noite (estilos.css:.vg-kpi.cf: --side no claro,
--accent-soft no escuro), e por ser escuro nos dois temas a bolinha e as
setas dele levam as cores do tema escuro (tema.js:COR_SERIE_ESCURO). Nos
custos — as Despesas e as Prestações (.vg-kpi.custo) — a variação é neutra:
um «▲» verde por cima de despesas que subiram dizia o contrário. O Fluxo de caixa
passa serie:COR_SERIE.cashflow, porque a bolinha dele é a do tema escuro e a
janela da evolução precisa da cor do tema.

Os números da Visão geral são de duas naturezas, e cada uma tem a sua
escrita. Os fluxos levam sempre os cêntimos (formato.js:euro2), como o
canvas: os quatro indicadores, as amortizações da Prestações («+5 000,00 €
amortizados»), a renda contratada e a líquida do Portefólio, o fluxo de caixa por
imóvel e a leitura das entradas e saídas e do acumulado. Os stocks — o valor
de mercado e o de aquisição, a dívida, o património, as mais-valias —, o
centro do donut, a faixa «2025: …» e os eixos ficam ao euro. Os indicadores
passam o formatador à faixa (o fmtValor da série, painel-geral.js:vDashboard),
para ela poder conferir o texto (ver «Uma comparação diz de que números
fala»).

Os gráficos mês a mês mostram os últimos 12 meses de registos
(metricas.js:janelaMeses): a acabar no mês corrente, ou no último mês do ano
com um movimento de data futura que conte nos totais e esteja na vista (a
app aceita-os, e o fim do acumulado tem de bater com o cartão Fluxo de caixa).
Filtrados por um ano, só os meses desse ano — no ano corrente, de janeiro
até ao mês atual. As séries saem de metricas.js:mensalNaJanela (o peso das
métricas) e os rótulos de metricas.js:rotulosDaJanela: o eixo só com o mês,
a leitura com o mês e o ano («dez 2025»), e cada passagem de ano é uma
divisão (graficos.js:divisoesSvg). Na Visão geral, as entradas e saídas são
só o registado, sem previsões dos planeados, e nenhum mês fica aceso; o
fluxo de caixa acumulado é o do ano corrente — a janela do ano (janelaMeses com o
YEAR), de janeiro ao mesmo fim, com o ano no título («Fluxo de caixa
acumulado 2026») —, e o último ponto é o Fluxo de caixa do ano
(painel-geral.js:vgSeriesDaJanela). O cartão diz a sua chave de sempre
(data-bloco="card:Cashflow acumulado", painel-geral.js:vgCard), para a
ordem guardada não se perder quando o ano muda (cloud/painel.js:dashKey). A silhueta de cada indicador e o
«Últimos 12 meses» da janela dele (vistas.js:evoMoney, vistas.js:kpiModal)
mostram os mesmos meses, com a mesma janela; a silhueta marca a passagem de
ano com um traço fino (vistas.js:silhuetaKpi). Na Avaliação, as rendas e
despesas usam a mesma janela. Nos Movimentos, a janela dos cartões segue o
chip Período (lista-movimentos.js:txJanelaDoPeriodo): um ano dá esse ano
(«Mês a mês em 2025»), sem período os últimos 12 meses, e um intervalo os
meses dele, no máximo 12, até ao fim dele ou até hoje («De mar 2026 a jun
2026», «Em mar 2026»). As Projeções são ano a ano e não têm gráfico mês a
mês. Os números grandes dos quatro indicadores continuam a ser do ano
corrente, com a comparação com o anterior.
Nas entradas e saídas as prestações, que são constantes, descem junto ao
eixo, e as despesas, que variam, no fundo, como o canvas (o desceAoContrario
do graficos.js:cBars, que só inverte a pilha dos negativos, sem mexer na
legenda nem na leitura). No telemóvel os rótulos dos gráficos mensais ficam
a ~10,5px (estilos.css:.vg-cartao, o .chartbox:not(.pie) svg text, que ganha
ao atributo do SVG); o donut fica de fora.

Uma ligação no canto de um cartão («Avaliação», «Ver todos») lê-se na linha
do título: na grelha do telemóvel, sem nota, fica na linha 1 e acaba o texto
na margem do conteúdo; no computador, na linha de base, com margem negativa
para o alvo de 44px do dedo não engrossar a cabeça. No fim de qualquer página
há uma reserva de 52px por baixo do último conteúdo (estilos.css:#view), somada
ao enchimento de cada modo: o «Topo» flutuante (index.html:#toTop) ficava por
cima do último botão, e o toque no meio dele subia ao topo. E com um aviso no
fundo do ecrã o «Topo» sai, porque os dois caem no mesmo sítio.

O cartão dos prazos, «Prazos legais e fiscais» (prazos.js:prazosCard), mostra
os quatro mais urgentes em linhas curtas: o que há a fazer e de quem, com a
data (prazos.js:pzPartes), e o selo do que falta, por extenso
(prazos.js:pzQuando), na cor da linguagem (prazos.js:pzSelo). Cada linha é um
botão que abre o sítio certo, com o X ao lado, que silencia esta ocorrência
com «Anular» (prazos.js:pzSilencia). A frase longa — o porquê e o como —
fica no sino, e «Ver todos» abre-o só com os prazos
(notificacoes.js:notifModal).

As contas entre proprietários (vistas.js:contasCard) são um mosaico por dono
— «A receber» em verde suave, «A pagar» em laranja suave, «Em dia» em
cinzento, com «(eu)» na pessoa com sessão —, o plano de acerto num quadro
tracejado com o botão primário «Acertar contas», e os últimos quatro
acertos. Nas frases vai o primeiro nome, a menos que dois donos o partilhem
(vistas.js:nomeCurto). Fora da Visão geral, o mesmo cartão vai solto, na sua
fila (vistas.js:balancesCard).

O Portefólio (painel-geral.js:portefolioHtml) é uma grelha de números no
computador — o rótulo pequeno e o valor na Bricolage a 22px — e linhas no
telemóvel, cada número num .stat, que é por onde o painel arrumável o
reconhece. O telemóvel mostra o que o canvas M-Inicio mostra (imóveis ·
contratos ativos, renda contratada, valor de mercado, em dívida e património
líquido); o resto leva .vg-so-largo, e a porta «Avaliação», no canto, leva a
ele. No computador os valores de cada fila ficam na mesma linha mesmo com um
rótulo partido em duas («Renda líquida de impostos (estimativa)») ou com a nota
das mais-valias: cada .stat ocupa três linhas da grelha — o rótulo, o valor,
a nota — partilhadas com os vizinhos (grid-template-rows:subgrid), e o
espaço entre filas é o padding de baixo.

Um bloco pode dizer a sua chave (o data-bloco, que o cloud/painel.js:dashKey
lê primeiro): a faixa das despesas sem imóvel guardou a do cartão de antes
(«card:Despesas sem imóvel»), e uma ordem guardada não a perde.


Os pedidos para transferir o controlo chegam a todos os comproprietários das
casas (CW.state.transfers.incoming, notificacoes.js:notifTransfRecebidas),
não só a quem recebe. Enquanto me falta responder (porResponder,
notificacoes.js:notifTransfPorResponder) são pedidos por responder: contam no
crachá, têm linha no telemóvel e entram no cartão dos pedidos
(cloud/partilha.js:pedidoDeTransferenciaHtml) com «Ver» e «Recusar» — o
Aceitar não está na linha: transferir o controlo lê-se antes. A linha diz quem
pede, de quê e a quem: «Alice quer transferir o controlo de T2 Benfica a Bruno»
ou «… a ti» (notificacoes.js:notifTransfTitulo), e por baixo quem passa a
gerir se todos aceitarem e, com um imóvel, quem já aceitou e quem falta
(notificacoes.js:notifTransfSub). O «Ver» (notificacoes.js:notifTransfVer)
abre «Pedido de Alice»: as casas e a quem vai o controlo; que só muda quem as
controla na app (quem recebe — eu ou outro — passa a gerir as partilhas, os
colaboradores e o apagar); que quem pede fica com a quota que tem, eu com a
minha, e que nada muda nas quotas, nos grupos nem nos outros
comproprietários; os colaboradores dele nesses imóveis pelo nome, que
continuam com o mesmo cargo e passam a ser geridos por quem recebe; quando
chego à casa por uma partilha de quem pede e não estou ligado a quem recebe,
que a ligação fica feita quando aceitar
(notificacoes.js:notifTransfLigoAoAceitar); que todos os comproprietários
têm de aceitar e que uma recusa faz cair o pedido (com vários imóveis, casa a
casa, numa lista: estilos.css:.trf-prog), com quem já aceitou e quem falta
(notificacoes.js:notifTransfProgresso); e que nada muda até todos
aceitarem. O rodapé é Recusar e Aceitar enquanto me falta responder; depois
de aceitar, só o Fechar (não se recusa depois de aceitar). Quando todos
aceitaram e uma casa ficou por passar (quem faltava saiu — o servidor manda
`porResponder` com essa casa em `faltam: []`), o pedido continua por
responder, diz «Todos aceitaram; falta concluir.» e tem só o Aceitar que a
conclui, sem Recusar (notificacoes.js:notifTransfSoConcluir). Aceitar e recusar fecham a folha e o sino
(notificacoes.js:notifTransfFechar, a regra do notifPedidoAceitar). O aviso
de aceitar diz o que passou agora («Aceitaste: passas a gerir T2 Benfica.»,
ou «Aceitaste: Bruno passou a gerir …» quando o controlo vai para outro), o
que espera por quem («Aceitaste. T2 Benfica fica à espera de Bruno.») e o
que ficou de fora e porquê (notificacoes.js:notifTransfAvisoAceite); o de
recusar, que nada muda e que quem pediu e os outros comproprietários são
avisados. Os que já aceitei esperam no sino em «À espera dos outros»
(notificacoes.js:notifTransfAEspera, notifTransfEspera: «Já aceitaste. Falta
responder: Bruno. Até todos aceitarem, nada muda.»), com o «Ver»; os que fiz
esperam em «À espera de resposta», com quem falta (casa a casa com vários
imóveis) e o Cancelar — os dois nos filtros Tudo e Pedidos, sem contar no
crachá. Sem o campo no estado (um servidor de antes), não há nenhum; um
pedido sem `to`, `aceitaram`, `faltam` nem `porResponder` lê-se como dantes
(é para mim, e só eu aceito).

Pelo mesmo caminho chegam os avisos dos pedidos para transferir o controlo,
cada um com a sua frase (notificacoes.js:notifFraseDoAviso): «Todos
aceitaram: Bruno passou a gerir T2 Benfica.» (a quem pediu, quando o último
aceita; o ator é quem recebeu o controlo), «Carlos recusou o pedido para
transferir o controlo de …» (a quem pediu e aos outros comproprietários dessa
casa: o pedido caiu nela), «Alice cancelou o pedido para transferir o controlo
de …» (aos comproprietários, recebam ou não), «Bruno passou a gerir … na
app.» (aos outros comproprietários, 'casa.novo_dono') e «Bruno passou a
gerir …: continuas com o mesmo cargo.» (aos colaboradores de quem o geria,
'colab.novo_dono'); no «Todos aceitaram» e nos dois últimos, o nome é o do
aviso (quem recebeu o controlo). O pedido ('transf.pedido') não é linha da
atividade: enquanto está pendente já é um pedido por responder, e contava
duas vezes.

## A jornada da vista geral
A vista geral existe para se ver o património de relance, e enquanto não há
movimentos não há nada para ver: quatro indicadores a 0 € e dois gráficos
vazios diziam «não tens nada» com o ar de um relatório, logo a seguir a um
vazio que só pedia um imóvel. Enquanto não há movimentos — e não se é só
colaborador, e o cartão não foi dispensado — a vista geral É a jornada
(painel-geral.js:vDashboard, guia.js:jornadaInicial), a prancheta
M-PrimeirosPassos. Abre com as boas-vindas (guia.js:boasVindas): o olá pelo
primeiro nome da conta, de onde saem os números e por onde se começa — ou se
continua, quando já há passos feitos —; no computador ficam ao lado do
cartão. O cartão dos passos (guia.js:cartaoPassos) diz quantos estão feitos,
também numa barra, e é uma lista, um passo por linha (estilos.css:.jornada,
estilos.css:.jornada-passo, guia.js:linhaDoPasso): o feito riscado, com o
que já se fez; o atual com a faixa cobalto, o círculo cheio, o porquê, o
botão da ação — que diz o quê, «Adicionar imóvel», «Preencher o perfil», e
não um «Fazer agora» (guia.js:passos); o do perfil fica feito com o nome, sem o
NIF, e o dos movimentos leva aos Planeados quando há lá um por confirmar, com o
mês da renda (guia.js:passoPorConfirmar) — e o do tutorial dele; os que faltam
com o porquê. Só o atual tem botões: decide-se uma coisa de cada vez. Por
baixo do cartão, «Dispensar os primeiros passos» é um botão fantasma. Quando
já há imóveis, vem ainda o cartão do portefólio com o que já tem números
(painel-geral.js:portefolioInicial: o cartão genérico, vistas.js:card, com a
grelha do Portefólio) — sem o «Personalizar a Visão geral», que não teria nada
para arrumar (painel-geral.js:dashDepois). O primeiro movimento traz os
indicadores; o cartão dos passos fica no topo até estar tudo feito, ou até
ser dispensado (guia.js:passosDispensados). Os pedidos por responder
continuam por cima de tudo (partilha.js:pedidosDashCard).

Com o cartão dispensado (ou sem passos por fazer) e ainda sem movimentos, os
indicadores a 0 € também não voltam: a vista é um vazio, «Ainda não há dados
para mostrar», com o botão «Ir para os movimentos», mais o mesmo portefólio
(painel-geral.js:vDashboard, marca `<!--sem-movimentos-->`, também sem o
«Personalizar a Visão geral»). O «Pede atenção» fica por cima: os por confirmar e os
prazos são o caminho mais curto para o primeiro movimento.

A jornada não exige sessão: sem ela, o passo do perfil não se propõe, e o
resto fica igual. E a marca que a vista deixa no HTML (`<!--jornada-->`) é o
que impede o guia de a inserir segunda vez.

O tutorial de um passo — e os de «Como se faz», na Ajuda — é o cartão
azul-noite da prancheta M-Tutorial (guia.js:guiaPintar,
estilos.css:.guia-cartao): uma região com nome (o leitor de ecrã diz
«Tutorial:» e o nome), o nome com «passo N de M», o título e o texto do
passo, uma fita com um traço por passo — só desenho, que o número já está
escrito — e «Anterior» e «Seguinte» lado a lado; no último, «Terminar». Um
passo leva ao ecrã de que fala, e não abre janelas sozinho. O ✕ tem 44px no
dedo. As camadas são as de sempre: cloud/guia.js:#cwGuia, e o .sobre-janela
quando há uma janela aberta (ver «Espaçamento, raios e sombras»).

O tutorial guarda o seu espaço. O guia.js:guiaAjustar — chamado ao desenhar
o cartão e depois de cada openModal, closeModal e closeAllModals — dá ao body
a classe com-guia (com o cartão aberto) e guia-sobre (com uma janela aberta),
e a altura medida do cartão em --guia-alto; o guia.js:CW.guiaFechar tira
tudo. No telemóvel e no tablet a página ganha espaço em baixo, para o último
registo sair de trás do cartão, e a janela aberta começa abaixo dele: a
folha de baixo encolhe e, no tablet, a janela centra-se no que sobra, com o
par vh e dvh (estilos.css:body.com-guia, estilos.css:body.guia-sobre). O
texto do passo não se esconde: é quando ele faz falta.

As boas-vindas deste cartão (guia.js:boasVindas, o olá pelo nome) são da
vista; as da janela que recebe quem cria conta são outra coisa, e vivem em
«A apresentação».

## A apresentação
Quem cria conta é recebido pelas boas-vindas, e cada separador explica-se na
primeira vez que uma conta lá chega: a mesma janela, com um carrossel de
imagens (cloud/apresentacao.js). As imagens são a app em miniatura, desenhada
em HTML com os tokens — seguem o claro, o escuro e o escurecimento do Samsung
— sobre o mosaico da marca: o kit (apresentacao.js:aprCena,
apresentacao.js:aprTela e as peças a seguir) e um portefólio inventado, o da
montra, com números que fecham entre si (apresentacao.js:APR_EXEMPLO). Cada
separador regista a sua (apresentacao.js:registarApresentacao) num dos
cloud/apresentacao-casas.js, cloud/apresentacao-dinheiro.js e
cloud/apresentacao-analise.js; as boas-vindas vivem no apresentacao.js. Uma
imagem que só serve a algumas contas leva um `quando`, e um texto que só muda
numa parte é uma função: quem só colabora não lê como se cria o que o cargo
não deixa (apresentacao.js:aprPodeCriar), e um serviço desligado leva consigo
as imagens dele.

O IMI do exemplo conta-se pela nota do dono, como nos Planeados: os quatro
imóveis somam 938,40 €, e paga-se em três prestações, maio, agosto e novembro
(`apresentacao.js:aprImiMesesDaNota`). O T2 Paranhos das boas-vindas mostra a
prestação que vem a seguir, com o número dela («1.ª de 3») e o fim do mês
(`apresentacao.js:aprProximaPrestacaoIMI`); a apresentação dos Planeados do
Dinheiro usa as mesmas funções (`apresentacao.js:aprImiDaCasa`).

A janela é um openModal (apresentacao.js:aprAbrir): o ✕ da cabeça, o Esc, o
voltar e o arrasto da folha fecham-na como a qualquer outra, e é o aoFechar da
camada que a marca como vista, por qualquer caminho
(apresentacao.js:aprAoFechar). Quem a fecha por um desses caminhos antes da
última imagem pode estar a dizer que não quer nenhuma: a app pergunta-lhe, uma
vez por conta, «Não queres ver as apresentações?»
(apresentacao.js:aprPerguntar), nas boas-vindas e nos separadores, e a marca
espera pela resposta. O texto diz que a de cada ecrã continua no «?» do
cabeçalho (navegacao.js:abrirAjuda). Dois botões em coluna, o primário em
baixo, à mão do polegar (estilos.css:.apr-pergunta): «Não mostrar mais»
marca-a vista, nenhuma volta a abrir sozinha (as chaves perguntou e nenhuma)
e, com a pergunta já fechada, um aviso em baixo diz que a de cada ecrã fica no
«?»; «Voltar à apresentação», o primário — o caminho que não muda nada —,
reabre-a na imagem onde estava e não gasta a pergunta
(apresentacao.js:aprResponder). O aviso não tapa as novidades que esperavam
pela pergunta: a janela que abre levanta-o acima do rodapé dela
(componentes.js:avisoAcimaDoRodape). Fechar a pergunta sem escolher é o fecho
de sempre, que a dá por vista e pergunta outra vez da próxima. O «Percebi», a
última imagem, o «?» e a Ajuda nunca perguntam. Não há interruptor para as
voltar a ligar: o «?» reabre a de cada ecrã, e a Ajuda todas. No corpo, o
palco com as imagens lado a lado numa fita — cada uma é a maquete e, por
baixo, o título e o texto, e viajam juntas —, os pontos e a frase do leitor de
ecrã (apresentacao.js:aprCorpo); a imagem tem altura fixa
(estilos.css:.apr-imagem) e a fita estica as folhas à altura da maior, por
isso a janela não salta de tamanho entre elas. No rodapé, Anterior (sem ele na
primeira) e Seguinte, primário; na última, o botão do fim — «Percebi» nos
separadores, «Ir para os imóveis» nas boas-vindas (apresentacao.js:aprPintar,
apresentacao.js:aprFimDe). O palco é uma região com nome, cada imagem um grupo
«N de M», as de fora inertes, e a cada passagem o leitor de ecrã ouve «Imagem
2 de 7» e o título. Os pontos são só desenho, e o de agora é mais comprido: a
forma diz qual é, também com o escurecimento forçado
(estilos.css:.apr-pontos). No computador a janela tem 620px e as peças crescem
com ela (estilos.css:.apr-cena).

O gesto é o das fotos (web/app/anexos.js:fotoArrastar, o padrão copiado e não
chamado): o eixo decide-se aos 10px (apresentacao.js:aprEixo), largar depois
de um quarto da largura ou com um sacudir passa à vizinha
(apresentacao.js:aprDecide), nas pontas a fita resiste
(navegacao.js:sepElastico) e não dá a volta, um gesto vertical é do corpo da
janela, e o clique a seguir a um arrasto engole-se. Os botões correm a fita
parada no --lento e na --curva-fita; largada por um dedo, já vem a andar e
acaba no --medio e na --curva-entra (apresentacao.js:aprCorrer); um toque ou
um dedo a meio apanham-na onde ela vai. As setas do teclado passam sem fita
(apresentacao.js:aprTecla), e sem movimento a troca é de uma vez. Nas
boas-vindas, a janela mais rara da app, as peças da primeira imagem entram
umas a seguir às outras (estilos.css:aprSurge, a escada do
apresentacao.js:aprSurge); nas dos separadores, não.

Quando abre (apresentacao.js:aprTentar): a de um separador, na primeira
chegada a ele por qualquer caminho — quem repara é o render, embrulhado no fim
do ficheiro, e nunca o do vizinho que o carrossel dos separadores pinta às
escondidas (vistas.js:_pintarAParte) —; nas Definições só a raiz. Só depois de
o servidor responder (CW._pulled: num aparelho novo as definições chegam
vazias até lá) e só com o ecrã livre (apresentacao.js:aprEcraOcupado: sem a
entrada, sem portão, sem janela aberta, sem a ligação de um convite por abrir,
sem uma leitura do estado a meio, sem o tutorial, a gaveta ou um modo). Se a
pessoa sair do separador antes, fica para a próxima chegada. O que sai sem
avisar (os termos aceites no servidor, o convite, a leitura) fá-la tentar de
novo de 800 em 800ms; o resto avisa quando sai, pelos embrulhos do
closeModal, do closeDrawer, do CW.acceptLegal, do CW.acceptTerms, do
CW.guiaFechar e do pullNow.

As boas-vindas são de quem cria conta: o registo por email
(entrada.js:CW.submitAuth) e a primeira entrada com o Google, que o servidor
marca com novo:true (worker/src/rotas/auth.js, entrada.js:socialLogin), dão o
sinal de conta nova (apresentacao.js:aprContaNova). Ele nasce no aparelho,
porque chega antes do servidor, e depois de o servidor responder passa para as
definições como «por ver» (apresentacao.js:aprGuardarPorVer): quem fecha a app
antes de as ver vê-as noutro aparelho. Passam à frente de qualquer separador,
esperam pelo aviso inicial e pela janela de um convite (a marca
CW._chegadaPorAbrir do entrada.js:CW.resgatarChegada), e fechá-las conta
também a Visão geral e os Imóveis como vistos. Fechadas fora da Visão geral,
ou depois de fechar as novidades, a apresentação do ecrã onde se está fica
para a chegada seguinte: nada de duas janelas seguidas
(apresentacao.js:aprAdiarOEcra, novidades.js:CW.novFechar). São sete imagens:
os parabéns, com o primeiro nome da conta («Parabéns, Maria. A partir de
hoje, nenhuma renda te passa despercebida.»), o imóvel, o inquilino, o
contrato, os planeados e as quatro origens deles (planeados.js:recOrigem), os
modelos, e o fim. O fim adapta-se (apresentacao.js:aprBVFimTexto): «Cria o
teu primeiro imóvel» sem imóveis, «Os teus imóveis já estão à tua espera» com
eles, e «Os imóveis já estão à tua espera», com quem deu acesso e o cargo, a
quem só colabora.

O estado é da conta e viaja entre aparelhos: db.settings.apresentacoes, um
objeto {id: 1} numa chave sem «_» (apresentacao.js:aprMarcarVista). É um
objeto e não uma lista porque a fusão a três o junta chave a chave, no cliente
e no servidor: dois aparelhos que marcam separadores diferentes ficam com as
duas marcas. As novidades e a apresentação esperam uma pela outra: as
novidades não abrem com a janela aberta nem com as boas-vindas por ver
(novidades.js:ecraLivre, apresentacao.js:aprOcupaOEcra), e a apresentação não
abre por cima de janela nenhuma. A Ajuda reabre-as, na secção «Apresentações»
a seguir a «Como se faz», com as boas-vindas e cada separador que a conta vê,
pela ordem da navegação e com o selo «Vista» (ajuda.js:apresentacoesNaAjuda,
apresentacao.js:aprDaConta); rever acaba sempre no «Percebi» e não pergunta
nada (apresentacao.js:aprRever), e só mexe no estado quando se chega à última
imagem: aí, feche-se no «Percebi» ou no ✕, fica vista — só ela — e a Ajuda
repinta-se com o selo (apresentacao.js:aprMarcarRevista). Enquanto houver
alguma por ver, por baixo dos mosaicos, «Marcar todas como vistas» marca-as
todas numa gravação e nenhuma abre sozinha (apresentacao.js:aprMarcarTodasVistas).

As das Casas (cloud/apresentacao-casas.js) dizem, separador a separador, o que
se vê na lista, o que um toque abre, o ⋮ da ficha (o icones.js:dots, que é o
que se vê), o segurar que seleciona vários — só onde o há
(cloud/selecao-listas.js:TABS_SEL) —, por onde se cria e os filtros, e deixam
uma dica. O caminho de criar muda com o ecrã: o + da barra de baixo no
telemóvel, o botão do cabeçalho no computador (apresentacao-casas.js:aprCLargo,
apresentacao-casas.js:aprCNovo). O mesmo vale para a hipoteca nova dos
Créditos (apresentacao-dinheiro.js:aprDCreditosNova): no telemóvel o
«Criar» do + atrás, com a «Hipoteca» à cabeça, e à frente a escolha do
imóvel que o substitui; no computador o cabeçalho e a escolha por baixo; sem
imóvel nenhum, o texto manda criar primeiro o imóvel. E para os modelos
(apresentacao-dinheiro.js:aprDPlaneadosModelosTexto): a secção dos Modelos
não tem botão, e um modelo novo nasce no + (no computador, no «Criar» da
barra lateral). O portefólio delas continua o do kit
(apresentacao-casas.js:aprCExemplo).

As do Dinheiro e da Agenda (cloud/apresentacao-dinheiro.js) ensinam um assunto
por imagem: os Movimentos a lista, os filtros, o tocar e o segurar e o Criar;
os Planeados o «Por confirmar» com o Rever, a faixa do que vem de trás, as
origens e os modelos; os Créditos o capital que se deriva; o Calendário o mês,
o dia e o crachá da Agenda. Os números da hipoteca saem da conta da própria app
(credito.js:amort), e as datas contam-se a partir de hoje, a mostrar só o que a
app mostraria nesse dia: um planeado já confirmado não deixa ponto no dia dele
(apresentacao-dinheiro.js:aprDProxima,
apresentacao-dinheiro.js:aprDPlaneadosDoMes; o exemplo próprio,
apresentacao-dinheiro.js:aprDExemplo).

As da Visão geral, da Análise e das Definições (cloud/apresentacao-analise.js)
fazem as contas com as regras da app: o ano soma os meses do exemplo
(apresentacao-analise.js:aprAAno), a Avaliação reparte-o pelos imóveis
(apresentacao-analise.js:aprAPorImovel), as Projeções levam-no para a frente
com a taxa de cada ano (irs.js:irsRate), e o IRS estima o imposto à taxa de
cada contrato (apresentacao-analise.js:aprAFisco). A da Visão geral mostra a cara que a
conta tem, pela ordem do painel-geral.js:vDashboard
(apresentacao-analise.js:aprACaraDoPainel): a jornada, o vazio sem imóveis, o
vazio com eles, os números, e o «O que podes fazer» de quem só colabora sem
finanças; o «Personalizar a Visão geral» só a quem pode registar movimentos
(painel-geral.js:dashDepois). Como as boas-vindas a marcam como vista, ela é
sobretudo das contas de antes e de quem a revê pela Ajuda. A do IRS
só existe fora de produção, como o separador (apresentacao-analise.js:aprAFiscoAqui),
e diz o que a página faz e mais nada: quem declara é a pessoa, no Portal das
Finanças.

## Um gráfico lê-se com o dedo
Tocar numa barra cuspia um balão que aparecia DEBAIXO DO DEDO e ia-se
embora ao fim de 2,2 segundos. Três coisas mal, e todas se veem a usar: a
mão tapa o que se quer ler; o valor desaparece antes de se poder comparar
com o do lado; e ver outro mês obriga a outro toque, com o primeiro já
esquecido.

Agora o dedo percorre o gráfico, uma guia acompanha a coluna mais próxima e
os valores dessa coluna aparecem num cartão FIXO no canto superior direito,
POR CIMA do desenho — no sítio onde a mão não está, e sem sair enquanto o
dedo não sair (graficos.js:mostrarColuna). O gráfico é uma cabeça em grelha —
a legenda à esquerda e o lugar da leitura à direita — e, por baixo dela, a
caixa do desenho, as duas num contentor por onde a leitura se encontra
(graficos.js:cabecaDaLeitura, graficos.js:lugarDaLeitura). Chegou a ser uma
faixa sobreposta ao topo do desenho, a toda a largura: não mexia na altura,
mas tapava as barras mais altas e os valores do eixo. Depois foi um pé
debaixo do eixo, ao lado da legenda: já não tapava o desenho, mas no
telemóvel a mão vem de baixo, e o dedo que percorre o gráfico tapava a
leitura — o Martinho apontou as duas. Por cima, com lugar próprio, nem uma
coisa nem outra. Só a guia é sobreposta. E o gesto é horizontal
(estilos.css:.chartbox com touch-action), para o scroll vertical continuar a
funcionar por cima dele.

O lugar EXISTE SEMPRE, invisível sem leitura: um gráfico não pode mudar de
altura só por alguém lhe tocar. Quem lhe dá o tamanho é um molde escondido
(estilos.css:.chartmolde) com as mesmas linhas que a leitura vai ter — com
TODOS os rótulos e, por série, TODOS os valores escritos, empilhados na
mesma célula (graficos.js:linhasDaLeitura, graficos.js:pilha); a leitura que
se vê fica por cima dele, em absoluto, e não conta para a largura. Por isso
a largura é fixa enquanto se lê — não «dança» de mês para mês com o texto —
e os números vão em tabular-nums. O molde chegou a levar só o texto com mais
letras, e as letras não têm a mesma largura: «jan» e «mai» têm três, o lugar
era o do «jan», e o «mai» saía «m..» no gráfico de linhas. A coluna da
leitura nunca passa de 58% da cabeça (estilos.css:.chartcab), para a legenda
ter o resto. O valor nunca se corta; o nome de uma série, sim, com
reticências — o nome inteiro está na legenda, ao lado. Com uma série só não
há legenda nem nome: a leitura é uma linha (rótulo, bolinha, valor), sozinha
no canto por cima do desenho.

Um título de cartão comprido não colide com nada: está noutra linha, lá em
cima. O que colide são os NOMES DAS SÉRIES — os créditos levam o nome que o
senhorio lhes deu. Com um nome de mais de 16 letras, ou mais de quatro
séries, a cabeça empilha (graficos.js:cabecaEmpilha): a legenda toma a
largura toda e parte os nomes em linhas, e a leitura fica por baixo dela, no
mesmo canto, logo acima do desenho.
Com muitas séries a leitura mostra-as TODAS, uma por linha: mostrar quatro e
«+N» escondia o que o gráfico existe para mostrar (a dívida de cada crédito,
e o Total, que é o último); duas colunas partiam ao meio a largura de nomes
que já são o problema; e rolar não dá, o dedo está ocupado a percorrer o
gráfico. O preço é altura, e essa é constante.

Um gráfico pode nascer com a leitura acesa. O cabecaDaLeitura aceita ler, o
índice de uma coluna: a leitura nasce escrita nessa coluna e fica acesa
(.chartler.fixa, data-ler); o dedo troca-a enquanto percorre e, ao largar,
ela volta à coluna fixa (graficos.js:lerColuna, graficos.js:largarLeitura).
O cBars aceita também destaque, a faixa suave do cobalto por trás de uma
coluna (a .gdestaque, a primeira forma do desenho), que hoje nenhum ecrã usa:
na Visão geral nenhum mês fica aceso, e a leitura nasce no mês corrente,
mesmo vazio no dia 1 («nov 2026 · Receita 0,00 € …»), nos dois gráficos. O
cBars e o cLine aceitam divisoes, [{i, label}]: a linha tracejada na cor da
frente (var(--line2)) entre a coluna i−1 e a i, com o ano novo pequeno ao
lado (graficos.js:divisoesSvg) — é a passagem de dezembro para janeiro nos
gráficos mês a mês. E aceitam rotulos, o que a leitura e as dicas dizem por
extenso quando o eixo é curto (o eixo «nov», a leitura «nov 2026»). O cBars
aceita ainda desceAoContrario: os
segmentos negativos empilham pela ordem inversa, e a legenda e a leitura
ficam como estavam. E aceita previstoDe, o índice da primeira coluna prevista
(graficos.js:cBars): dessa coluna em diante as barras esbatem, a legenda ganha
a entrada «previsto» (graficos.js:legend, com cls e a bolinha sem cor de
série) e a leitura, as dicas e a descrição dizem «nov · previsto»; o eixo fica
«nov». Os dois gráficos mensais têm 150 de altura
no desenho (painel-geral.js:GRAF_ALTURA): ~150px no telemóvel, ~235px em
meio ecrã de computador.

No donut, o centro diz o total e o ano; a legenda da Visão geral diz o nome
e a parte, sem o valor de cada fatia, que espremia os nomes num terço de
ecrã. O cHBars aceita sub, a segunda parte do nome, mais apagada («Ana · T2
Lisboa»), e pinta o negativo a laranja (var(--out)), nunca a vermelho
(graficos.js:cHBars).

O eixo dos valores tem marcas redondas (graficos.js:axisY,
graficos.js:marcasDoEixo): múltiplos de 1, 2 ou 5 vezes uma potência de dez,
e 2,5 a partir dos milhares; cinco no máximo; sempre com o zero, que é onde
está a linha mais forte. Cada marca fica à sua altura pela mesma conta do Y()
de quem chama, e o intervalo dos dados não se alarga. Sem fmt, o
graficos.js:kfmt escreve o eixo inteiro na mesma unidade — em milhares quando
a maior marca chega aos mil —, com as casas do passo e o menos tipográfico.
Partido em quartos exatos, o eixo dizia «1,7k · 575 · -529 · -1,6k», com o
hífen e o zero sem rótulo.

Os dados de que a leitura precisa vivem no próprio elemento
(graficos.js:dadosParaLer), e os ouvintes vivem no documento: os gráficos
nascem e morrem a cada repintura, e ouvintes pendurados neles morriam com
eles.

A guia usa as POSIÇÕES que cada gráfico já calculou, e não uma fórmula
(graficos.js:dadosParaLer). Chegou a guardar só os limites do desenho e a
calcular o resto como se fosse um gráfico de linhas — onde os pontos se
espalham de ponta a ponta. Num histograma as colunas ficam no meio de
faixas iguais, que é outra conta, e a guia aparecia ao lado da coluna.
Quem sabe onde pôs as colunas é quem as desenhou.

E o balão desapareceu de vez. No donut, a legenda ao lado já tem o rótulo e
a percentagem de cada fatia (e o valor, fora da Visão geral); nas barras
horizontais, cada linha já
tem o nome e o número escritos por cima. O balão repetia o que já se lia e
cobrava caro: roubava o toque — no donut há uma ação a sério, entrar na
categoria — e, por ser um ponto de toque, fazia de cada forma uma paragem do Tab
sem destino.

Por isso as formas não têm toque próprio, e o gráfico tem uma descrição só
(graficos.js:descricaoDoGrafico). Toque só no que leva a algum lado: as
fatias do donut e os itens da legenda com onPick, que entram na categoria
(graficos.js:cDonut, graficos.js:legend). A história — 37 formas alcançáveis
pelo Tab, e zero depois — está no diário, a 2026-09-08.

As barras da dívida dos Créditos usam a mesma cabeça e o mesmo gesto, sem
legenda (uma série sem nome: a leitura de uma linha) e com a leitura acesa
no ano corrente (creditos.js:credBarrasLer; ver «Os Planeados, os Créditos e
a Agenda»).

## Uma tabela só quando diz o que o gráfico não diz
A janela de um indicador (vistas.js:kpiModal) mostrava sempre a tabela do
ano a ano — e, na visão geral, essa tabela era o segundo gráfico escrito por
extenso: os mesmos anos, os mesmos valores, mais nada. Ler duas vezes a
mesma coisa não é ler melhor.

Fica quando há uma **segunda coluna**, que o gráfico não pode mostrar e que
quase sempre está noutra unidade: a Rentabilidade bruta traz a renda anual em euros,
a Dívida face ao valor e o Património líquido trazem a dívida, a avaliação traz o Resultado. E fica quando não
há gráfico nenhum para repetir — com um ano só não se desenha uma linha, e
sem a tabela o bloco desaparecia (vistas.js:tabelaDoKpi).

Medido: na visão geral, quatro cartões e nenhum com segunda coluna — a
tabela sai dos quatro. Na Avaliação e nas Projeções, seis cartões trazem-na
e ficam com ela; cinco não, e perdem-na.

## Uma comparação diz de que números fala
Uma variação («▲ 18%») pendurada num número que não é da mesma natureza é
uma afirmação falsa, e das que ninguém deteta a olho. Aconteceu: a faixa dos
indicadores comparava anos por cima do Saldo dos Movimentos, que soma o
filtro inteiro — o cartão mostrava −17 000 € e a variação falava de
−3 400 €, o valor de 2026. Quem lê vê uma percentagem ao lado de um número
e assume que é dele.

Duas guardas, e são de naturezas diferentes de propósito. A faixa só NASCE
onde o valor é anual, e é quem cria os cartões que o declara
(painel-geral.js:vDashboard marca a série; vistas.js:kpi lê a marca) — na visão
geral o valor é o do ano, nos Movimentos é a soma do filtro. E, mesmo aí,
só FALA se o texto do cartão for exatamente igual ao do ano escrito com o
formatador do próprio cartão — o fmtValor da série quando o há, senão o fmt
dela (vistas.js:falaDoMesmo). A Visão geral escreve o valor com os cêntimos
e a faixa ao euro («29 910,00 €» e «2025: 27 690 €», como o canvas), e por
isso passa o fmtValor. A segunda guarda é a que se verifica
a si própria, e apanha o caso em que alguém mude um cartão sem se lembrar
da marca.

E diz o número de que fala. «face a 2025» nomeia o ano e não o termo de
comparação; «2025: 4 400 €» ao lado de 2 200 € dispensa a pergunta. A cor
da seta diz se é bom, e por isso nos custos fica neutra (ver «A Visão
geral»).

## Um número que chega a contar
Os valores dos indicadores contam até ao número, ao CHEGAR a um ecrã. É uma
escolha de gosto — mas há três coisas nela que não são de gosto.

Só a chegar, e nunca a cada repintura: o render corre também na
sincronização de fundo, e um número a contar de três em três minutos não é
vida, é ruído. É a mesma marca que os gráficos usam.

Não inventa o formato. O texto final é o que a app já formatou — com o
espaço a separar milhares, o sinal de menos próprio e o símbolo da moeda — e
a contagem lê a FORMA do original e troca só os dígitos
(vistas.js:comAFormaDe). No fim escreve de volta o texto original, tal e
qual: assim não há maneira de a animação deixar o número diferente do que
devia ser.

E nada salta: a largura fica presa no valor final antes de começar, porque
um número que ganha dígitos ganha largura e empurra o que está ao lado. Com
uma rede por tempo a devolvê-la, porque num separador escondido o
requestAnimationFrame não corre — e aí a contagem nem começa, o que é o lado
bom da falha: o texto de partida já é o final.

## O que a app diz sobre o que guardou
A app escreve no aparelho e sincroniza depois. Com ligação, o que se escreve
sobe em segundos, e não há nada para ver: o cabeçalho não tem selo nem
nuvem, e no sítio onde ela estava, antes do sino, está o «?» da Ajuda
(decisão do Martinho, 2026-10-29). O que a app diz é quando NÃO consegue
guardar no servidor: uma faixa (cloud/entrada.js:setSyncBadge, o
index.html:#hdrSync, que vive a seguir ao cabeçalho e não dentro dele) que
aparece por cima do conteúdo, rente ao cabeçalho, sem o empurrar nem mexer
com o scroll — o #hdrSync tem altura 0 e é a filha, a .faixa-sync, que é
position:fixed —, com 16px de cada lado no telemóvel. Igual no telemóvel e
no computador.

O setSyncBadge continua a receber os mesmos estados do núcleo, e é só a
maneira de os mostrar que mudou. «Sem ligação ao servidor.» é vermelha (o
par cheio do perigo, --danger com a --danger-ink, que dá 4,5:1 nos dois
temas), com o «N alterações por enviar.» na segunda linha quando as há —
o número que o núcleo deu, ou, sem ele, o que difere do retrato do servidor
(cloud/entrada.js:alteracoesPorEnviar). Quando o servidor responde mas não
aceita o envio por agora (nucleo.js:recusaPassageira), a faixa fica à vista e
diz quantas alterações estão só neste aparelho e que seguem sozinhas; sai quando
o envio passa, e uma leitura bem sucedida não a tira (nucleo.js:seloDaLeitura).
A nova tentativa depois de uma
falha mantém a faixa, em laranja (--out), com «A tentar ligar ao
servidor…» (a classe .tenta). O «A ligar» da abertura, o «Guardado» e o «N
por enviar» com ligação esvaziam-na (cloud/entrada.js:esvaziarFaixa). A
faixa entra a descer 8px com a opacidade, em --medio, só na primeira vez, e
sai pelo mesmo caminho em --rapido. Uma recusa do servidor (um 429, um 5xx)
não é falta de ligação: a frase do servidor diz-se num toast
(cloud/nucleo.js:avisoDoServidor). Sem sessão a faixa não existe: sair
esvazia-a (cloud/nucleo.js:encerrarSessao). Enquanto está à vista, tapa as
abas da área no telemóvel e fica com os toques: é por pouco tempo, e o que
ela diz é mais importante.

Quem decide é o núcleo, em três sítios: cloud/nucleo.js:tentarLigar antes de
cada conversa, cloud/nucleo.js:ligou quando o servidor responde (com dados,
com um 304 ou com uma recusa) e cloud/nucleo.js:caiuALigacao quando não
responde. Sem ligação, o ciclo de 30 segundos tenta outra vez a cada volta
(cloud/nucleo.js:syncCycle), uma tentativa por ciclo. O voltar online e o
voltar à frente também são tentativas. O /api/me a falhar no arranque não põe
a faixa, porque isso a fazia piscar, e mentia se só o /api/me tivesse
falhado.

O leitor de ecrã ouve as mudanças (o #hdrSync é um role=status), mas não a
roda das tentativas: sem rede, de 30 em 30 segundos, a faixa passa a «A
tentar ligar» e volta a «Sem ligação», e a tentativa e a falha repetida
mudam-na com o aria-live desligado; uma contagem nova anuncia-se. Há uma
cena do percurso por estado da faixa (sem ligação e a tentar) e uma regra
que guarda o sítio dela: abaixo do cabeçalho, dentro do ecrã, sem tapar o
«?», o sino nem os filtros (testes/ui/invariantes.js).

### A faixa de incidente

Quando a equipa já sabe de um problema, a app di-lo numa faixa no topo (KAN-526, web/cloud/incidente.js): o texto da equipa a negro e, a seguir, «Já se sabe e está a ser tratado.» A cor é a do aviso (`--warn-soft`, com o contorno e o ícone em `--warn`), e o estado lê-se pelo contorno, que sobrevive ao escuro forçado do Samsung.

- **Onde.** No fluxo da página, por baixo do cabeçalho, e rola com o conteúdo. A ordem das faixas é fixa: a da ligação por cima de tudo, que não ocupa espaço, a de incidente e a do email por confirmar. Aparece também no ecrã de entrada, quando é de toda a app, e por cima do formulário de um pedido de ajuda.
- **Num só separador**, vê-se nesse separador e na Ajuda. Fora dele diz «No separador …».
- **Quando entra.** Ocupa espaço, e por isso só entra com a página parada no topo, sem janela aberta e sem ninguém a escrever (incidente.js:incParada). Trocar de separador não espera.
- **Fechar** vale neste aparelho até o texto mudar ou haver outro incidente. Mudar só a hora ou o sítio não a traz de volta. No pedido de ajuda aparece sempre, mesmo fechada.
- **O fim** vai com o incidente. A faixa sai à hora marcada com a app aberta e sem rede, e um aparelho com a hora errada conta pela do servidor.
- **O leitor de ecrã** anuncia-a uma vez (`role=status`), sem levar o foco.

No back office liga-se em Operação → Incidente, que só o master e o admin abrem. Com um incidente ligado há um cartão no topo da Operação, com Mudar e Desligar.

## Uma porta, e nenhum beco
As opções de um registo — editar, duplicar, apagar, selecionar vários —
têm uma porta visível, o ⋯ (componentes.js:menu): o da janela de cada
ficha e de cada formulário, e o das poucas linhas que agem sem abrir nada
(as por confirmar, as categorias, as tarefas). As linhas das listas não
têm porta própria: tocar abre a ficha, e a linha, focável, é o caminho
visível do toque longo (ver «Padrões de página»); em seleção, é a barra do
fundo.

A porta é uma classe só (estilos.css:.opcoes): o mesmo ícone, o nome
«Opções» — sem nome, um leitor de ecrã anuncia «botão» e mais nada — e uma
caixa **dada**, 44×44, não calculada: com padding, o alvo saía do tamanho
do ícone mais a entrelinha do texto à volta, e dava 36×40 sem ninguém ter
pedido nada disso. O percurso mede-o em cada cena: quem chama lpMenu ou
menuOpen tem de ser esta porta (testes/ui/invariantes.js). Sem essa regra,
o próximo botão de opções nasce com outro desenho e ninguém dá por ele até
alguém tentar usar a app sem saber que o toque longo existe.

Um ecrã que diz «não há nada» e não diz por onde se começa é um beco.
Cada vazio tem o botão da sua ação, à vista, dentro da própria caixa
(vistas.js:saida) — o molde que as visitas já usavam. Primeiro foram os
quatro sítios onde não havia caminho nenhum: avaliação sem imóveis
(avaliacao.js:vReports), contratos sem imóveis e projeções sem contratos
(lista-contratos.js:vContracts, projecoes.js:vProjections) e hipotecas sem
imóveis (creditos.js:vCredits) — esta última com um botão que só dava um
aviso a dizer que faltava um imóvel, e um caminho que acaba num aviso não
é um caminho. Depois todas as listas: o + da barra de baixo
(navegacao.js:abrirAdicionar) e a ação do cabeçalho são um caminho que quem
chega de novo não associa ao ecrã vazio, e a vista geral já mostrava que um
botão verde no meio do vazio é o que se toca. A condição é a do + para essa
lista (acessos.js:casasComo, acessos.js:acoesDeAdicionar): sem poder
adicionar não há botão, e «Nada neste filtro» nunca o tem.

## Um aviso não tapa o que se pede para carregar
O toast mora a 22px do fundo, que é exatamente onde o rodapé de um modal
está: com um modal aberto, caía em cima de «Guardar» e «Cancelar». Sobe
a altura do rodapé que está aberto, medida e não adivinhada — há rodapés
de duas linhas (componentes.js:toast; estilos.css:.toast, o --acima). A
barra de baixo é o mesmo caso: sem rodapé de janela, o aviso sobe para cima
dela quando está à vista (componentes.js:avisoAcimaDoRodape mede o #tabbar),
e em seleção sobe acima da barra das ações (estilos.css:.sel-fundo), que lá
está no lugar dela. E o que fica por baixo do aviso vê-se puxando-o para
baixo (ver o comDesfazer, em «Componentes da casa»).

E «Anular» deixou de ser um link. Estava sublinhado, com cor de link,
deitado sobre a barra escura do aviso — e é a única saída de uma ação que
já aconteceu. O que desfaz o que se acabou de fazer não pode parecer
texto: passa a botão, com fundo e caixa (estilos.css:.toast .toastbtn).

## Tocar num registo é lê-lo
Tocar num contrato abria um formulário com quarenta campos editáveis. Num
imóvel, vinte e um. Quem só queria saber quando acaba o contrato tinha de o
procurar dentro de um formulário, e o «Apagar contrato» estava encostado ao
título de uma janela que ninguém tinha pedido para abrir.

Havia uma ficha de leitura no código inteiro, e só a via quem **não podia**
editar (imovel.js:propView). Para todos os outros, a app não tinha modo de
leitura nenhum: o que existia era o formulário com os campos desativados um a
um — um formulário a fingir de ficha, que mostrava a alguém tudo o que não
pode fazer, cinzento, e chamava-lhe leitura.

Esse já não existe. Quem não pode alterar recebe a ficha, e a verificação
está **antes** de abrir a janela (contrato.js:ctModal, movimento.js:txModal,
pessoas.js:personModal, planeados.js:editRec, visitas.js:visitModal): não se decora uma janela já
aberta, escolhe-se qual é a janela a abrir. E a ficha diz porquê com a frase
da permissão que falta (acessos.js:motivoRecusa), que é melhor do que o «só
de leitura» genérico que o formulário apagado dava.

Agora tocar lê, e editar é um passo deliberado: o botão do rodapé, que só
existe para quem pode (componentes.js:fichaRodape).

As entradas laterais também leem. O painel do dia do calendário abre a ficha
da visita (calendario.js:calDiaPanel, visitas.js:visView), e cada prazo abre
a ficha do registo de que fala — o contrato, o movimento, a pessoa, o imóvel,
a hipoteca (prazos.js:prazosDe). Um formulário aberto a partir de um aviso era
um beco para quem só pode ler.

Uma ficha mostra o que se sabe: uma linha sem valor não aparece, porque um
rótulo com um traço à frente é ruído a fingir que é informação. As fichas do
movimento, da hipoteca, do planeado e do modelo escrevem o corpo com
componentes.js:ficha, que recebe linhas e deita fora as vazias, nas mesmas
`.stat` que a app já usa em toda a parte (estilos.css:.stat); uma lista de
linhas que se tocam — os anexos de um movimento — é o tipo 'lista', com o
rótulo por cima e sem o texto pequeno do bloco. As que o canvas
de 2026-10 redesenhou — o imóvel (imovel.js:propFicha), o contrato
(contrato.js:ctFicha), a pessoa (pessoas.js:personFicha) e a visita
(visitas.js:visFicha) — já não passam por ele e têm as peças do canvas:
cartões com um título e linhas rótulo/valor, em que uma linha com uma
ligação toca toda (contrato.js:ctSecao, contrato.js:ctKv, pessoas.js:pesCartao,
pessoas.js:pesKv, visitas.js:visKv).
A regra é a mesma: sem valor não há linha, e sem linhas não há cartão.

O título e o corpo são **funções**, e não texto (componentes.js:abrirFicha).
O formulário abre-se por cima da ficha, e quem guarda por cima deixava-a a
dizer o que já não é verdade. Assim a ficha volta a ler a base sozinha
(componentes.js:refrescarFichas, chamada no fim de cada render — o sinal que
a app já dá quando alguma coisa mudou): ver, editar, e voltar ao que se
estava a ver, já mudado. O «depois» de uma ficha que pinta alguma coisa pelo
id — as miniaturas, a capa — recebe a raiz da própria camada, que o
abrirFicha devolve: o refrescarFichas repinta as fichas também com outra
janela por cima, e o componentes.js:paintThumbs sem raiz procura na janela
de cima (imovel.js:propView guarda a camada e passa-a).

A ficha de um movimento aberta de uma linha da lista dos Movimentos anda
pela lista, com o desenho da janela de um ticket: no cabeçalho, logo antes
do menu ⋯, ‹ «k de N» › (botões de 44px, desligados nas pontas, «Movimento
anterior» e «Movimento seguinte»). A ordem é a das linhas à vista quando a
ficha abriu, com os filtros, a pesquisa e a ordem, e um lote é uma linha;
fica igual até a ficha fechar (lista-movimentos.js:txNavDaLista). Quem diz
que a ficha abriu da lista é o clique na linha, e não a ação
(lista-movimentos.js:txMarcarToque): a linha continua a chamar txView, como
os avisos. Deslizar o corpo para o lado faz o mesmo, com as regras do
carrossel das fotos — o eixo decide-se aos 10px, vira passado um quarto da
largura ou com um sacudir, o vizinho entra colado, nas pontas resiste —, só
com o dedo e a caneta, e nunca a partir de campos, menus, de um toque longo
ou do que rola de lado; o gesto vertical continua a ser a rolagem e o
arrasto da folha. ← e → trocam sem animação. Passar troca o movimento na
mesma janela (componentes.js:fichaMostrar): o título, o corpo, o menu ⋯ e o
Editar passam a ser os do movimento à vista, e o refrescarFichas repinta
esse. O que é apagado, ou deixa de passar no filtro, sai da ordem
(componentes.js:fichaNavViva); o que está à vista fica até se sair dele e,
apagado por baixo, dá o lugar ao seguinte (componentes.js:fichaNavRefrescar).
Com um dedo a meio do deslize, um render não repinta a ficha. Aberta de
outro sítio (um aviso, a Visão geral, os saldos), a ficha não tem setas. O
mecanismo é da ficha (abrirFicha com nav), e por agora só o movimento o usa.
Com setas, a janela fica na altura máxima (a folha de baixo nos 93% do ecrã,
a centrada no max-height dela) e só o corpo muda, com o rodapé em baixo
(estilos.css:.ficha-nav-janela): passar de um movimento comprido a um curto
não mexe o cabeçalho, e as setas ficam debaixo do dedo. O max-height do
teclado e do guia continua a mandar.

E uma janela ou se lê ou se edita, nunca as duas coisas: uma janela com
«Editar» no rodapé não pode ter campos (testes/ui/invariantes.js). Sem essa
regra, o caminho mais curto de acrescentar mais um campo à ficha é escrever
lá um input, e ao fim de uns meses está tudo como estava.

### A lista agrupada
Os contratos são a única lista agrupada — um título por imóvel, e os contratos
desse imóvel por baixo. Entrar no motor pediu quatro coisas, e são as quatro
que qualquer outra lista agrupada vai pedir:

1. **O grupo é UM elemento.** O `pecaDe` fica com o primeiro filho do html de
   cada item; dois irmãos — o título e a lista — perdiam o segundo em
   silêncio, e apareciam os títulos sem contratos nenhuns.
2. **Os grupos precisam de contentor próprio.** Eram filhos diretos do
   `#view`; reconciliar contra ele deitava fora o painel de filtros, a linha
   de resultados e o botão flutuante — o motor tira todo o filho sem chave.
   (Medido: o `#view` passou de 28 filhos diretos para 4.)
3. **O total do imóvel sai da assinatura** para um span preenchido depois
   (lista-contratos.js:pintarRendasDosGrupos). Lá dentro, mudar uma renda refazia o
   grupo inteiro e com ele todos os cartões — o contrário do que o motor
   existe para fazer. É a mesma solução do saldo do mês nos movimentos.
4. **A assinatura de um grupo não pode ser o html dele**, porque esse html
   traz os filhos dentro: qualquer filtro reescrevia todos os grupos. O item
   passa a poder trazer uma `sig` própria (lista.js) — no grupo, o imóvel, o
   nome e o que o imóvel é (vago, por quartos e quantos estão arrendados). O
   interior já se compara a si próprio; o exterior compara o que é dele.

E o ajudante pinta **de fora para dentro**: as listas registam-se de dentro
para fora, porque o html do interior tem de estar pronto antes de o exterior
o receber, e nessa ordem o contentor interior ainda não existe no DOM quando
lhe chega a vez.

Medido com 12 imóveis e 120 contratos, a filtrar: 70 mantidas, 62 removidas,
**0 criadas e 0 refeitas** — e 33,6 ms contra 59,8 ms do render.

Há uma ficha por registo: o imóvel (imovel.js:propFicha), o contrato
(contrato.js:ctFicha), o movimento (movimento.js:txFicha), a pessoa
(pessoas.js:personFicha), a visita (visitas.js:visFicha), a hipoteca
(creditos.js:mortFicha) e o planeado com o seu modelo
(planeados.js:recFicha, planeados.js:tplFicha). Cada uma abre pela pergunta
que traz alguém lá: um contrato pergunta-se se ainda está em vigor e quando
acaba; um movimento, o que foi e quanto disto é meu; um inquilino, onde mora
e se a renda está em dia; uma visita, quem vem e quando; uma hipoteca,
quanto falta e a que taxa.

A ficha do imóvel é a prancheta M-Imovel (imovel.js:propFicha), por esta
ordem: a capa a toda a largura, com o «N fotos», que abre a galeria
(imovel.js:imvCapaDaFicha, imovel.js:imvGaleria); a morada, os selos e a
linha dos donos com as quotas e quem deve a quem (imovel.js:imvTopoDaFicha,
saldos.js:settlePlan); a nota de quem colabora
(imovel.js:imvNotaDeColaborador); as ações rápidas
(imovel.js:imvAcoesRapidas); o cartão dos números
(imovel.js:imvNumerosDaFicha); e os cartões — os por confirmar, os quartos ou
o contrato, as hipotecas, as despesas fixas, as tarefas, os «Dados oficiais»
(o registo e o fiscal) e o anúncio. O registo diz «descrição predial n.º …», e não «n.º …»
sozinho, na ficha e no resumo da dobra do formulário (imovel.js:imvRegistais).
O título é o da janela e o «Editar» o do rodapé, só para quem pode
(imovel.js:propView, componentes.js:fichaRodape), como nas outras fichas; o
Apagar está no ⋯ da janela. No computador a janela alarga até 940px e os cartões vão em duas colunas (estilos.css:.imv-ficha, e a regra
.sheet:has(.imv-ficha)).

O «Apagar imóvel» está no ⋯ de toda a ficha, também na de um imóvel que não
criei (imovel.js:imvPossoApagar), e no ⋯ do formulário e no toque longo.
Quem o criou apaga-o (imovel.js:delProp, com o Anular). Quem não o criou —
colaborador, ou comproprietário por uma ligação ou por um grupo — sai dele
(imovel.js:imvSair; o delProp encaminha para lá): apagar da minha lista um
imóvel de outra pessoa é dizer que não quero continuar nele. A confirmação
chama-se «Apagar «Nome»», com o botão vermelho de sempre, e diz o que se
perde e como se volta (imovel.js:imvFraseSaida). Ao colaborador: as
permissões neste imóvel são retiradas, o que registou fica com o dono, não se
desfaz, e para voltar pede ao dono um convite novo. Ao comproprietário: as
permissões são retiradas, a quota vai para os que ficam na proporção das
deles (imovel.js:imvFraseDaQuota), as quotas de antes ficam guardadas até
ontem — o IRS dos outros conta com elas nos dias em que quem sai era dono
(ver «As quotas com data», em «Grupos partilhados») — e os saldos passam a
contar com as novas, também nos movimentos já registados. O imóvel deixa de
entrar na Declaração de quem sai, também nos anos em que foi dono: a
confirmação oferece o PDF e a folha de cálculo de cada ano por entregar com movimentos
dele (imovel.js:imvFraseSaida, imovel.js:imvExportarAno). E
para voltar quem o criou
tem de o partilhar outra vez. Não há Anular: a saída é no servidor
(cloud/partilha.js:CW.sairDaCasa). Só depois da resposta aparece o aviso
«Saíste de Nome.», as janelas fecham, os filtros que apontavam para o imóvel
limpam-se e o imóvel sai logo da lista, com os contratos, os movimentos, os
planeados, as visitas e as fichas dos inquilinos dele
(cloud/nucleo.js:casasQueDeixei). Sai do aparelho sem deixar nada por enviar:
o retrato e as bases dele esquecem-se no mesmo gesto, senão o envio seguinte
mandava apagar registos que são do dono. Um erro diz a frase do servidor e
não muda nada.

O ⋯ da ficha do imóvel é «Transferir o controlo», «Marcar como vendido» (ou
«Desfazer venda») e «Apagar imóvel» (imovel.js:imvMenuDaFicha). Um imóvel
vendido marca-se com o dia da escritura, nunca antes da compra
(imovel.js:imvVendidoModal), e desfaz-se com «Desfazer venda»
(imovel.js:imvDesfazerVenda); a ficha e o cartão levam o selo «Vendido a
dd/mm/aaaa», ou «Venda a …» antes do dia (imovel.js:imvSeloVenda). A partir
desse dia sai da lista dos Imóveis — fica no chip «Vendidos · N», e só com
vendidos o vazio leva ao filtro (lista-imoveis.js:imvCampoVendidos) —, do
Portefólio da Visão geral e do «Fluxo de caixa por imóvel» de um ano em que já não
era meu (painel-geral.js:dashSemVendidos), dos seletores das análises, menos
o que está em foco (vistas.js:anaOpcoesImovel), do do contrato, salvo o do
próprio contrato, e do do movimento numa data depois da venda
(movimento.js:txVendidoNaData), e das
ações de contrato da ficha; o «Registar despesa» fica, porque o IMI do ano da
venda chega depois. As rendas e os gastos ficam na Declaração dos anos em
que foi da pessoa (dados.js:imovelVendido). Os planeados dele param no dia da
venda (planeados.js:recDepoisDaVenda): ver «Os Planeados, os Créditos e a
Agenda». Apagar um imóvel com rendas de um ano por entregar (o corrente e,
até 30 de junho, o anterior) diz quanto sai da Declaração e propõe marcá-lo
vendido na própria confirmação (imovel.js:imvAvisoDeApagar); apagar vários na
seleção das Casas avisa da mesma maneira, com um «Marcar «Nome» como
vendido» por imóvel (imovel.js:imvAvisoDeApagarVarios).

Com fotos, a capa toda da ficha abre a galeria (imovel.js:imvCapaDaFicha,
estilos.css:.imv-capa-abre): quem vê uma fotografia toca nela. É um botão
irmão do «N fotos», por baixo dele e por cima da fotografia — nunca um botão
dentro de outro. Para o teclado e o leitor de ecrã a porta continua a ser o
«N fotos», que diz quantas há: o da capa fica fora do Tab (tabindex -1), com
nome («Ver as fotos»), para não haver duas paragens seguidas que fazem o
mesmo. O premido escurece a capa com o --veu; o passar por cima só com rato.

As fotos de um imóvel andam em carrossel. Na janela de uma foto, arrastar de
lado passa à seguinte ou à anterior das fotos desse imóvel, com volta:
depois da última vem a primeira, e antes da primeira a última
(web/app/anexos.js:fotoCarrossel, web/app/anexos.js:fotoVolta). O «3 de 8»
fica por baixo da foto, antes do tamanho e da data, e o título da janela é o
nome da foto de agora («Foto 3» sem nome); o «Descarregar» descarrega para o
aparelho a que está à vista (web/app/anexos.js:fotoDescarregar) — não se diz
«Guardar», que na app é gravar um formulário. Entram as fotos do imóvel a que a foto
pertence, só as imagens, pela ordem dele — a primeira é a capa
(web/app/anexos.js:fotosDoImovel); vinda do formulário do imóvel (as
miniaturas do componentes.js:fileBlock, que chamam `openMeta(id,true)`), a
fila é a do formulário, com as fotos ainda por gravar e a ordem que lá
estiver. Um imóvel com uma foto só, e os anexos de imagem que não são fotos
de imóvel (contratos, pessoas, hipotecas, movimentos), abrem sem carrossel: setas e «1
de 1» sem para onde ir eram ruído.

As miniaturas em memória são sempre as de 220px (componentes.js:makeThumb),
nunca o original: uma foto de câmara de 12 MP descodificada são uns 48 MB, e
dez numa caixa de 64×52 punham o telemóvel a arrastar-se a cada repinte. Ao
escolher fotos, a miniatura começa logo a partir do ficheiro na mão
(web/app/anexos.js:takeFiles, componentes.js:fazerMiniatura); até ela chegar, a caixa
mostra o marcador de sempre (o fundo --chip da .pth). Fazem-se duas de cada
vez (componentes.js:naFilaDasMiniaturas), e um pedido a caminho serve quem
pedir a mesma foto (componentes.js:pedirMiniatura). Uma imagem que o browser
não encolhe só vai inteira para a caixa se for leve, até 1 MB
(componentes.js:miniaturaDoBlob); senão fica o marcador. O carrossel continua
a mostrar a foto inteira.

As miniaturas também vivem na nuvem. A de 220px que um aparelho faz (guardada como
tn_<id>) sobe para /api/files/<id>/miniatura depois do original (cloud/anexos.js:
subirMiniatura), e noutro aparelho o thumbSrc pede-a ao servidor antes de pensar no original
(cloud/anexos.js:baixarMiniatura, pelo idbGet embrulhado): pintar dez caixas são dez
pedidos de ~10 KB, não dez fotos de câmara. Sem ela no servidor — uma foto de antes, ou de
quem não a pôde subir —, cai no original como antes, faz a miniatura e sobe-a, uma vez: o
aparelho seguinte já não descarrega o original. O carrossel continua a abrir a foto
inteira. A arrumação do arranque guarda o tn_ de cada anexo que fica
(web/app/anexos.js:cleanFiles).

Uma foto que demora a chegar diz que está a chegar. Enquanto a miniatura de uma
caixa não chega (as caixas th_<id>: a .pth do formulário, as capas da lista e da
ficha, a galeria, o registo fotográfico do contrato), a caixa mostra um anel que
roda, centrado (componentes.js:paintThumbs, componentes.js:anelEnquanto). Só
aparece se a espera passar de 150 ms (componentes.js:ANEL_ESPERA_MS): o que já
está no aparelho — o thumbCache, o tn_ do IndexedDB — chega antes disso e não
pisca; uma que está em memória nem arma o temporizador. O anel vive exatamente o
que a promessa viver: sai quando a miniatura chega e quando falha (fica o fundo
de sempre). Enquanto roda, a caixa diz aria-busy="true". Cada caixa ouve só a
espera mais recente (um lugar do carrossel que passou a outra foto não perde o
anel quando a de antes chega).

O carrossel abre no toque, sem esperar pela foto inteira
(web/app/anexos.js:openFileMeta): noutro aparelho ela desce do servidor
(cloud/anexos.js:baixarAnexo), e esperar antes de abrir era um toque sem
resposta durante segundos. Cada lugar da fita cuja foto inteira ainda não está
na janela mostra a miniatura por baixo, esticada (web/app/anexos.js:
fotoMiniaturaPorBaixo — a do thumbCache, ou a que o thumbSrc já tem a caminho;
o URL é do thumbCache, não entra no c.urls da janela) e o anel por cima, com o
mesmo limiar (web/app/anexos.js:fotoPintar). Quando a inteira chega, troca-se o
src (o browser só larga a miniatura quando a inteira está pronta); se não
existir, o palco diz «Esta foto não está neste aparelho.», como antes. Um imóvel
com uma foto só e os anexos de imagem que não são fotos de imóvel continuam a
abrir depois do blob (ver «Dúvidas»).

Os movimentos também têm anexos: a fatura, o recibo, o comprovativo, em
imagem ou PDF. Juntam-se no formulário, no grupo «Anexos» antes dos
Comentários (movimento.js:txAnexosSect), com o bloco de ficheiros da casa e o
accept do input em imagens e PDF (componentes.js:fileBlock, opts.accept); o
«Adicionar ficheiro» e o lixo de cada um são os do contrato
(movimento.js:txAddFiles, movimento.js:txDelFile). Está em todos os tipos e
nos divididos, e no confirmar de um planeado; nos modelos e nos planeados não,
porque uma fatura é de um movimento e não de um molde (dados.js:TX_TPL_KEYS
não leva files, e aplicar um modelo a um movimento aberto guarda os anexos
dele: planeados.js:applyTemplate). Só o vê quem pode juntar anexos onde o
movimento fica, em cada imóvel de um dividido (movimento.js:txPodeJuntarAnexos):
sem isso o servidor recusa a gravação inteira (worker/src/files.js:regraDosAnexos),
e os anexos que lá estão ficam como estavam. A dica por baixo
(movimento.js:txDicaDosAnexos) pede a fatura numa despesa que conta no Anexo F
— a coluna dela não é «Não dedutível», nem a categoria está fora dos totais
(irs-papeis.js:irsColunaDe): «Junta a fatura: é o que as Finanças pedem se quiserem
ver esta despesa.» —, e no resto diz «Recibos, faturas ou comprovativos, em
imagem ou PDF.». É só uma dica: nada de «A tratar» nem de selos na lista. A
coluna escolhida à mão troca-a sem repintar (movimento.js:onIrsCol); a
categoria repinta o formulário inteiro.

Na ficha, «Anexos» é uma lista, uma linha por ficheiro com o clipe, o nome e a
seta, e tocar abre-o — uma imagem numa janela, um PDF descarrega
(movimento.js:txAnexosDaFicha, componentes.js:openMeta; o tipo 'lista' do
componentes.js:ficha, com as linhas do contrato.js:ctVerAnexos). Só aparece com
anexos e com «Ver fotos e documentos» no imóvel. Juntar e remover é no
«Editar».

Num dividido, o anexo vai com o movimento inteiro: cada parte do lote leva a
mesma lista (movimento.js:partirMovimento), e editar o lote mantém-na igual em
todas. Sobe para a casa do movimento (cloud/anexos.js:casaDoMovimento); num
dividido, para a da última parte pela ordem dos imóveis, que é a casa a que o
servidor o prende ao gravar o lote (worker/src/files.js:linkFiles prende-o a
cada parte, pela ordem por que sobem: cloud/nucleo.js:exportEntities). Quem o
carregou vê-o sempre; um comproprietário vê-o se partilhar essa casa. Um
movimento sem imóvel não tem casa: o anexo fica solto, e só quem o carregou o
vê.

Os anexos dos movimentos estão na lista do que deve existir
(web/app/anexos.js:allFileMetas): sem eles, a arrumação do arranque
(web/app/anexos.js:cleanFiles) apagava-os do aparelho. Um anexo ainda por gravar abre-se
do formulário (web/app/anexos.js:pendingMetas). Apagar um movimento, um lote ou os
marcados na seleção leva os anexos só quando o Anular expira, e só os que já
nenhum registo refere (web/app/anexos.js:apagarAnexosSemRegisto; movimento.js:delTx,
movimento.js:apagarLote, cloud/selecao.js:CW.selApagar). Apagar um imóvel não
os apaga um a um: as partes de um lote nos outros imóveis continuam a referi-los.

O anel é CSS (estilos.css:.a-carregar::after, no bloco «fotos a carregar»): é a
roda da espera da casa (estilos.css:.roda — o @keyframes roda, a --volta,
linear), com 22px, o traço no --line2 e o arco no --accent — o estado vê-se pela
cor da frente (o contorno), que o escuro forçado do Samsung não apaga —, num
disco do --card com uma auréola de 2px, para se ler em cima do mosaico e de uma
fotografia. Tamanho fixo, absolute e pointer-events:none: não empurra nada nem
apanha toques. Entra a desvanecer (veuEntra, --rapido, --curva) e sai de uma
vez, quando a imagem o tapa. Na .pth de 64×52 do formulário sobe para 6px do
topo, para não ficar por baixo da etiqueta «capa». Sem movimento
(prefers-reduced-motion) fica parado.

Reordenar as fotos no formulário: a linha agarrada segue o dedo e as outras
abrem o lugar (imovel.js:photoDragMove, ouvido só no documento — uma vez por
movimento). Ao largar, a linha troca de lugar no DOM e os transforms limpam-se
com a transição desligada (estilos.css:.pousar), por isso as vizinhas não se
mexem; a largada parte de onde o dedo a deixou e assenta no lugar novo no
--rapido e na --curva-entra (imovel.js:photoAssenta). Um dedo que pega numa
linha a meio do assentar apanha-a já no sítio (imovel.js:photoAssentaPara).
Sem movimento, pousa logo. Largar só lê os nomes das fotos
(imovel.js:photoLerNomes): nada mais mudou no formulário. Perto do topo ou
do fundo da área que rola (56px), ela rola sozinha, mais depressa quanto mais
perto da borda e no máximo 18px por quadro, como no arrasto das tarefas
(imovel.js:photoDragRolagem, imovel.js:photoDragPasso): a foto fica debaixo do
dedo e o lugar onde cai conta com o que rolou (imovel.js:photoDragPintar), e a
rolagem pára fora da zona, no fim do que há para rolar e ao largar. É o dedo
que a manda, e por isso vale também com o movimento reduzido.

O nome de cada foto é uma caixa de texto de uma linha que quebra a linha: um
nome comprido vê-se inteiro, até três linhas, e depois rola dentro dela
(estilos.css:.pnm). Continua a ser um nome de uma linha: o Enter acaba a
escrita em vez de abrir uma linha nova (componentes.js:fotoNomeTecla), e o que
se cola com quebras fica com espaços (componentes.js:fotoNomeEscrito). A
miniatura e os botões ficam no topo da linha.

O palco tem tamanho fixo — quadrado, até 60% da altura do ecrã — e cada foto
cabe lá inteira (object-fit:contain), sobre o --tint (estilos.css:.fc-palco):
com fotos ao alto e ao comprido no mesmo imóvel, uma janela à altura de cada
foto saltava a cada passagem, e a fita não corre numa caixa que muda de
tamanho a meio. A fita tem três lugares (a anterior, a de agora e a
seguinte), separados pela --fc-folga; no fim de cada viagem os lugares rodam
(web/app/anexos.js:fotoRodar), e quem já lá estava não volta a carregar. Só
ficam presos os object URLs das três fotos da fita, e todos se soltam quando
a janela fecha.

O gesto segue as regras do calendário e dos separadores
(calendario.js:calArrastar, navegacao.js:sepArrastoMove): o eixo decide-se aos
10px e a folga de decidir não conta (web/app/anexos.js:fotoEixo); um gesto que
começa na vertical é do corpo da janela, que rola (touch-action:pan-y no
palco); largar depois de um quarto da largura, ou com um sacudir para o
mesmo lado, passa (web/app/anexos.js:fotoDecide); antes disso a foto volta ao
sítio no --medio e na --curva-entra. O clique que vem a seguir a um arrasto
engole-se (navegacao.js:sepEngolirToque). O rato também arrasta. Um dedo que
pousa numa foto a meio da viagem apanha-a onde ela está, e uma seta tocada a
meio de outra continua dali (web/app/anexos.js:fotoParar) — sem salto. O
deslizar entre separadores não rouba o gesto: com uma janela aberta, o
navegacao.js:sepEstadoLivre já diz que não.

A viagem pelas setas parte parada, na --curva-fita e no --lento (como a fita
das listas); largada por um dedo já vem a andar, e acaba na --curva-entra e
no --medio, que arranca no máximo — com a --curva-fita havia um travão no
instante em que o dedo saía (web/app/anexos.js:fotoCorrer). As setas ‹ ›
(44px, «Foto anterior» e «Foto seguinte») veem-se só no computador, com rato;
no dedo ficam só para o leitor de ecrã, e aparecem quando o Tab lá chega. As
teclas ← e → passam sem fita — um atalho de teclado não anima
(web/app/anexos.js:fotoTecla) — e não mexem num campo de texto. As vizinhas
são aria-hidden; o «3 de 8» é aria-live polite; o palco é um grupo com
aria-roledescription «carrossel». Sem movimento (prefers-reduced-motion) a
foto não segue o dedo e a troca é de uma vez, como nos separadores.

As ações rápidas são chips, só os que o cargo e os serviços ligados deixam.
O primeiro é «Movimentos · N»
(tx.view, os Movimentos filtrados pelo imóvel, com quantos tem), aceso a
cobalto (estilos.css:.imv-acoes .chip.destaque): é o que mais se procura na
ficha, e no fim da fila, que rola de lado, ficava fora de vista. Depois, ao
dono: «Novo contrato» (num imóvel de arrendamento, contract.add), «Registar
despesa» (tx.add) e «Pagamento da hipoteca» (com uma hipoteca viva e o
acessos.js:motivoCredito vazio; com uma só, já vem escolhida). A quem
colabora, as do cargo (acessos.js:acoesNoImovel). Um chip que muda
de ecrã fecha antes a ficha (imovel.js:despesaNoImovel,
imovel.js:pagamentoNoImovel, imovel.js:verMovimentosDoImovel).

Os por confirmar do imóvel (imovel.js:imvPorConfirmar) usam as perguntas
públicas dos Planeados (recActive, recIsLate, recusaConfirmar, recSemCredito,
recCreditoPago): tocar no bloco do texto revê (confirmRec;
estilos.css:.imv-pend>.imv-linha-txt.tap), o «Confirmar», irmão dele e não
filho, confirma de um toque (quickConfirmRec), e nada aparece antes do servidor
(espera.js:sabemosOEstado). O planeados.js:pendingCard não filtra por imóvel;
se um dia filtrar, a ficha pode passar a usá-lo. Os quartos
(imovel.js:imvQuartos) dizem «N de M arrendados» e, quarto a quarto, o
contrato — quem lá mora, até quando ou desde quando, a renda —, e tocar
abre-o; um quarto livre diz «Livre», com «Marcar visita» e «Novo contrato»
para quem pode, e o «Novo contrato» abre o formulário já nesse quarto
(imovel.js:contratoNoQuarto: acende o chip pelo contrato.js:ctEscolheQuarto,
só se o formulário abriu mesmo, e volta a fotografar a janela, para ela não
contar como mexida). O «Marcar visita» abre a visita com esse quarto
(acessos.js:marcarVisitaNoImovel recebe o quarto e passa-o ao
visitas.js:visitModal com o imóvel): foi aí que se tocou, e com a casa
inteira por omissão, num imóvel com dois quartos livres, era preciso
escolher de novo. Os outros chamadores, sem quarto, abrem só com o imóvel. Num imóvel inteiro o cartão é o do contrato
(imovel.js:imvContratos). Cada hipoteca tem o seu cartão, com o tipo de taxa
num selo roxo, a taxa, as prestações por pagar, a prestação, o que está em
dívida hoje, o plano de amortização e a ficha da hipoteca com os documentos
(imovel.js:imvHipotecas). As despesas fixas são linhas com quando se pagam —
os meses das prestações do IMI que estão nos Planeados, ou, sem elas, os da
nota de cada dono (planeados.js:imiPlanoDaCasa) — e quanto (imovel.js:imvFixas).
Têm cartão mesmo sem nada escrito, a quem edita a ficha e vê os planeados
(imovel.js:imvFixasEdito); num imóvel vendido, só com despesas. O botão abre uma
janela só com esses campos (imovel.js:imvFixasAbrir), que são os do formulário
(imovel.js:fixasSect): lidos e gravados pelo mesmo caminho, sem segunda cópia.

O «Partilhar» começa no próprio imóvel (imovel.js:imvPartilhar): no ⋯ da ficha,
no cartão das quotas, no toque longo da lista e numa ligação do formulário
(imovel.js:imvFrasePartilhar). Só o tem quem criou o imóvel, com sessão e com o
serviço Colaboradores (imovel.js:imvPossoPartilhar); nunca um colaborador, seja
qual for o cargo. A janela mostra as contas ligadas, os convites à espera e o
código de partilha; tocar numa conta abre as casas partilhadas com ela, com este
imóvel marcado (imovel.js:imvPartilharCom). Aberta a partir do formulário fica
por cima dele, e fechá-la volta ao que estava escrito.

A ficha do contrato é a prancheta M-Contrato (contrato.js:ctFicha), pela
ordem das perguntas que trazem alguém lá. O topo (contrato.js:ctTopoDaFicha):
o selo do estado, o imóvel com a parte, e o período com a barra do tempo
decorrido (a largura pelo data-largura, estilos-calculados.js). Cada coisa
diz-se uma vez: com a barra, o selo diz só «Em vigor» e os dias que faltam
ficam por cima dela — a tabela da lista continua a juntá-los ao selo
(lista-contratos.js:ctSeloDoEstado). Um contrato por começar diz «Começa a
…», nunca «Desde …» com uma data futura (contrato.js:ctTopoDaFicha,
lista-contratos.js:ctPeriodo; ver «Um contrato tem três estados»). Os cartões
dos prazos que já avisam — os mesmos do sino —, cada um com o título e a
data, o selo do que falta, a frase do sino, Renovar e Terminar na oposição e
no fim, «Ver na ficha» no Modelo 2 e na comunicação de fevereiro — rola até ao
cartão «Finanças», onde se resolvem (contrato.js:ctIrParaAt, suave ou de
uma vez com o movimento reduzido) —, o «feito» do aviso quando o tem («Marcar
como comunicada», «Marcar como enviado», o mesmo botão do prazo no sino), e o
✕ que silencia (contrato.js:ctPrazosDoContrato, contrato.js:ctPrazoDaFicha,
prazos.js:pzSilencia). O título de cada prazo diz o que se faz: a cessação ou
a renovação a comunicar, o recibo da renda recebida no dia, o registo no
Portal sem data (contrato.js:ctTituloDoPrazo). A oposição à renovação diz a
antecedência do período — «120 dias», ou «41 dias, um terço do prazo» — e
aparece no topo até um mês antes dela; na primeira renovação, diz quando a
oposição produz efeitos (contrato.js:ctOposicao, prazos.js:pzOposicao). Os valores
(contrato.js:ctValoresDaFicha): a renda, o imposto e a líquida em três
números, o pagamento, a próxima renda, as rendas registadas e o aumento, com
«Registar renda» e «Ver movimentos» (contrato.js:ctVerMovimentos) e, num
contrato com rendas em falta desde o início (planeados.js:ctRendasPorRegistar:
num terminado, qualquer uma; num em vigor, duas ou mais, porque uma só é a do
mês, que o «Registar renda» trata, ou o resto de uma renda paga só em parte,
que basta sozinho), «Registar as N rendas em falta», que abre
a janela do preenchimento (cloud/painel.js:CW.fillContrato) — todos
com cêntimos (formato.js:euro2), a caução incluída, como na folha do PDF. Os
botões dos valores partem a linha entre eles e nunca por dentro
(estilos.css:.ct-botoes): cada um parte da largura do que diz, numa linha só,
e cresce para encher; quando não cabem lado a lado, desce e fica com a linha
inteira, como as decisões do QA (.qa-decisoes). No telemóvel ficam um por
linha. Em partes iguais, o das rendas em falta partia-se em quatro linhas a
384px. A
renda planeada tem os três estados dos Planeados
(contrato.js:ctRendaPlaneada): «Próxima renda … · planeada» antes do dia,
«· por confirmar» com a janela do pagamento aberta e, com ela fechada
(planeados.js:recIsLate), «Renda em atraso · desde …» a vermelho (.perigo),
com «· silenciada» quando o está. Nunca se chama «próxima» a uma renda em
atraso. «Perante
a AT» (contrato.js:ctAtDaFicha): o selo do estado, o número, a finalidade, a
celebração, as renovações, a comunicação da duração, uma linha por período
(contrato.js:ctComunicacaoNota), a cessação com o dia, o motivo e, quando vai
ao quadro 10, o ano dos rendimentos em que vai, os recibos eletrónicos das
rendas do ano (só onde a lei os pede: nem na categoria B nem num
arrendamento rural; a dispensa é a da situação fiscal do ano,
irs-papeis.js:irsSituacao), o quadro do Anexo F e as notas do IRS. Um
contrato terminado tem «Registar recebimento», nos valores e no ⋯
(contrato.js:ctRegistarRecebimento): a renda em atraso e a indemnização
registam-se ligadas a ele. Com um inquilino
empresa num contrato de habitação, a linha «Inquilino empresa» diz a
resposta, e por responder leva à pergunta (contrato.js:ctEmpresaDaFicha,
contrato.js:ctResponderEmpresa). Os inquilinos
(contrato.js:ctInquilinosDaFicha): as iniciais, o telefone e o email como
ligações, cada uma na sua linha e com 44px de altura no dedo
(estilos.css:.ct-pessoa-txt, o a) — só a quem pode ver inquilinos —, o
selo do cartão de cidadão (contrato.js:ctSeloDoCc) e a porta para a ficha
da pessoa. A caução e o que ficou combinado (contrato.js:ctCaucaoDaFicha);
as tarefas (tarefas.js:tfLinhaDaFicha); as notas; os mosaicos do inventário, das
chaves, das fotos e dos anexos, que abrem a lista
(contrato.js:ctAnexosDaFicha, contrato.js:ctVerAnexos); e «Gerar contrato em
PDF», que abre a folha dele (ver «Os Contratos»). O «Editar» é o do rodapé,
só para quem pode (componentes.js:fichaRodape), e quem não pode lê porquê
logo à cabeça. No computador a janela alarga até 900px e os cartões vão em
duas colunas (estilos.css:.ct-ficha, estilos.css:.ct-grelha, e a regra
.sheet:has(.ct-ficha)).

A ficha da pessoa (pessoas.js:personFicha) é a do inquilino ou a do
proprietário (pessoas.js:pesFichaInquilino, pessoas.js:pesFichaDono; os
canvas M-Inquilino e M-Proprietario). O título é o da janela e o «Editar» o
do rodapé, só para quem pode (pessoas.js:personEditavel,
componentes.js:fichaRodape); o ⋯ fica só com o Apagar. O perfil de outro
proprietário com conta só o edita quem tem a conta — o db.owners refaz-se dos
perfis do servidor a cada leitura (cloud/nucleo.js) —, e nenhuma porta de
lado abre o formulário que se perdia na leitura seguinte: o
pessoas.js:personModal com o id dele abre a ficha (pessoas.js:personView),
como já fazia com um inquilino que não se pode alterar, e a folha das opções
(lista-pessoas.js:lpPessoa, que o lpMenu abre) segue a mesma regra, sem
«Editar ficha» nem «Apagar»; sem opções nenhumas, o aviso diz de quem é o
perfil, e não que é o cargo que não deixa (componentes.js:lpShow). No meu
perfil, o «Editar» e o «Editar ficha» abrem o «O meu perfil» da nuvem, com
o indicativo (cloud/utilizadores.js:CW.editProfile); sem a nuvem, a ficha
local.

A do inquilino, por esta ordem: o avatar com «Inquilino» e os selos — o do
contrato («Com contrato em vigor» verde, «Contrato por começar» cobalto,
«Contrato terminado» ou «Sem contrato» cinzento), «Renda em atraso» e o
cartão de cidadão a caducar —; as ações rápidas em chips
(estilos.css:.pes-acoes), «Ver contrato» (o em vigor, ou o que vai começar)
e «Novo contrato» já com a pessoa, pelo mesmo critério da folha das opções;
«Mora em», com uma linha por contrato em vigor — onde, desde e até quando,
a renda e o estado dela (em dia verde, por confirmar cobalto, em atraso
vermelho) —, que toca para o contrato (pessoas.js:pesLinhaContrato); «Vai
morar em»; os «Contactos», que
ligam e escrevem (pessoas.js:pesLinhasDaPessoa); a «Identificação» — o NIF,
com o aviso por baixo quando não bate certo, o cartão de cidadão com a
validade — que se lê mesmo sem o número, porque no formulário são campos à
parte —, a data de nascimento, o estado civil no género da ficha
(pessoas.js:pesEstadoCivil), a nacionalidade estrangeira, o país, a
retenção na fonte e a morada fiscal —; os «Documentos», que abrem, com o
tamanho, e «Adicionar documentos» a quem pode alterar a ficha e juntar
anexos (pessoas.js:pesEscolherDocs, pessoas.js:pesJuntarDocs: o campo dos
ficheiros nasce fora da janela, porque uma ficha não tem campos); as
«Notas»; e os «Contratos anteriores». Um inquilino com NIF de empresa que não
retém tem, na retenção, «por confirmar» e o botão «Confirmei: não retém»
(pessoas.js:pesNaoRetem, com o Anular), que grava retemVisto e cala o aviso
(pessoas.js:pesRetencaoTexto). No formulário, a retenção é uma pergunta de
três respostas — «Retém», «Não retém», «Por confirmar» — em chips
(pessoas.js:pessoaRetemHtml), à vista num NIF de pessoa coletiva, num
inquilino de um contrato não habitacional ou já respondida, e atrás da
ligação «Este inquilino retém IRS?» num NIF de pessoa
(pessoas.js:pessoaRetemVisivel: um empresário em nome individual com
contabilidade organizada também retém); «Não retém» grava retemVisto com
qualquer NIF. Marcar «Retém» propõe a retenção no planeado da renda
(planeados.js:recPropoeRetencaoDoInquilino). O país só aparece com o NIF em
branco ou que não é português, ou já escrito (pessoas.js:pessoaPedePais). Um número estrangeiro com o país não é um NIF
errado: não vai à coluna do NIF, vai o país, e a ficha e a dica do
formulário dizem-no (pessoas.js:pesNumeroEstrangeiro).

A do proprietário: o avatar com «Proprietário» e o selo da conta («O teu
perfil», ou «Tem conta Rendorium» noutro com conta); no perfil de outro com
conta, que só ele edita, o botão do rodapé é «Editar casas partilhadas»
(pessoas.js:casasPartilhadasDaFicha): com uma ligação ativa abre as «Casas
partilhadas» dela, sem ligação os meus imóveis do grupo partilhado em comum
(cloud/grupos.js:CW.casasDoGrupoCom, com a escolha do grupo quando há mais de
um), e sem partilha nenhuma não há botão. Com uma ligação ativa, o ⋯ do
cabeçalho, ao lado do X, tem «Remover das contas ligadas» (pessoas.js:removerLigacaoDaFicha,
pelo gancho pessoas.js:partilhaComDono, que a nuvem preenche com o id da
ligação), com a confirmação de sempre (partilha.js:CW.delConn); só por grupo,
num convite por aceitar ou no meu perfil, não há. Removida, a ficha fecha se
ele saiu da lista (partilha.js:fecharFichaDeQuemSaiu); se fica por um grupo,
repinta-se sem a opção e o rodapé passa ao do grupo. As contas entre proprietários, laranja suave a
pagar e verde suave a receber, com o plano de acerto em que ele entra e
«Acertar contas» (vistas.js:settleModal), com os Movimentos ligados;
«Imóveis e quota-parte», cada imóvel a abrir a sua ficha, com a renda que
lhe cabe por baixo; e «Contactos e identificação».

A ficha da visita (visitas.js:visFicha, o canvas M-VisitaFicha) diz quando,
por extenso, com o dia da semana e o «há 2 dias» (visitas.js:visQuando), e
os selos; numa realizada com interesse, o convite a converter em inquilino,
com o botão, só com os Inquilinos ligados e a permissão (o critério do
visitas.js:visOpcoes); o imóvel, o quarto, o contacto, que liga ou escreve
(visitas.js:visLigacao), e quem a marcou; os comentários; e até quatro das
outras visitas que vêm ao mesmo imóvel. O «Converter em inquilino» continua
também no ⋯.

O botão do rodapé é sempre «Editar» — menos em três fichas, e as três
dizem porquê. No planeado por confirmar é «Confirmar», porque é o que se
quer a seguir a ler; no modelo é «Usar modelo», que é a pergunta que traz
lá alguém; e na folha «Contrato em PDF» é «Abrir PDF», que é o que se
lá vai fazer (contrato-pdf.js:ctPdfJanela; «Descarregar PDF» onde não se abre,
contrato-pdf.js:pdfRotulo).

E o TOQUE LONGO ficou só com o que se pode FAZER. Antes da ficha, o «Ver
movimento» do toque longo era a única maneira de ver um movimento sem o
editar — abria o formulário com os campos desligados. Agora tocar no cartão lê, e essa entrada
passou a ser um caminho a mais para o mesmo sítio. Quando não há nada a
fazer, o menu fica vazio, e é o menu vazio que faz aparecer o aviso «Só
podes ver este registo» (componentes.js:lpShow) — uma decisão que já lá
estava e que um «Ver» lá dentro tinha desfeito.

## As tarefas de um imóvel ou de um contrato
Um imóvel e um contrato têm uma lista de tarefas, organizada em secções —
que são como pastas: uma secção pode ter outras dentro —, onde se pesquisa
pelo nome da tarefa, pelas notas dela, pelo caminho da secção e pelas
cumpridas ou por cumprir.

A lista vive dentro do registo (`tarefas: {seccoes, itens}`,
dados.js:normTarefas), e não num kind próprio: sobe e desce com o imóvel ou o
contrato, com as permissões dele. Num contrato altera-a quem pode alterar o
contrato (acessos.js:podeEditar); num imóvel, quem pode editar a ficha — e
quem colabora sem essa permissão nem a recebe nem a escreve, como as notas
(worker/src/lib/permissoes.js:projetarCasa, worker/src/lib/permissoes.js:fundirCasa).

Uma ficha lê-se e não tem campos. A do contrato mostra o resumo e a porta
(tarefas.js:tfLinhaDaFicha); a do imóvel tem um cartão
(tarefas.js:tfCartaoDaFicha), com o resumo no cabeçalho, as primeiras quatro
por cumprir e, se couberem, as cumpridas mais recentes, riscadas, e o
«Adicionar tarefa» e o «Ver tarefas» (ou «Ver todas»). A caixa de cada
tarefa é desenhada, e não um campo: marcar é na lista, a um toque. A lista
abre-se numa janela própria
(tarefas.js:tfAbrir), que trabalha sobre um rascunho: uma cópia das tarefas
do registo tirada ao abrir (tarefas.js:tfRascunho). Marcar, adicionar, mudar,
remover, mover, as secções e o arrasto mudam só o rascunho e repintam a lista
(tarefas.js:tfMudar, que reverifica a permissão a cada mudança). Nada chama o
save() até ao «Guardar» da janela (tarefas.js:tfGuardar), que grava tudo de
uma vez — um save(), um render(), um envio ao servidor — pela única escrita
das tarefas (tarefas.js:tfGravar, que reverifica a permissão no momento de
gravar), fecha a janela e diz «Tarefas guardadas.»; sem nada mudado só fecha.
Com a permissão perdida a meio, o Guardar recusa com a frase e a janela fica;
com o registo apagado, avisa e fecha.

O rodapé é o dos formulários: «Fechar» e «Guardar» (tarefas.js:tfRodape). Com
o rascunho diferente do que se abriu, o botão da esquerda diz «Cancelar» e o
resumo da lista acaba em «Alterações por guardar», na cor da frente do
--accent-text (tarefas.js:tfPorGuardarHtml, estilos.css:.tf-por-guardar). Quem
só lê vê só «Fechar». O «Adicionar tarefa» vive no topo do corpo, preso
enquanto a lista rola (tarefas.js:tfCorpo, estilos.css:.tf-barra): três
botões não cabem num rodapé de telemóvel, e quem adiciona quinze tarefas
seguidas não sobe a lista quinze vezes. A linha adicionada ou mudada vem à
vista sem animar (tarefas.js:tfMostrar), e por isso não há aviso a cada uma.

Fechar com alterações pergunta «Sair sem guardar?» pelo mecanismo de todos os
modais (tarefas.js:tfMarcarEstado): com o rascunho diferente, a camada fica
com um retrato que nenhum campo dá (tarefas.js:TF_POR_GUARDAR) e o «mexido»
ligado; sem diferenças, o retrato é o de agora — pesquisar, filtrar, ou marcar
e desmarcar a mesma tarefa não pergunta nada (voltar a marcar uma que já
estava cumprida devolve-lhe o dia de então). O Cancelar com alterações também
pergunta (tarefas.js:tfFechar). Fechada a janela por qualquer caminho, o
rascunho sai da memória (tarefas.js:tfEsquecer), mas não do aparelho. A leitura de fundo não corre com uma
janela aberta (cloud/nucleo.js:pullNow), por isso o rascunho não é pisado.

O rascunho com alterações fica no aparelho a cada mudança (tarefas.js:tfRascAcompanhar, chamado pelo
tarefas.js:tfMudar), por conta e por registo: `gi_tf_rascunhos:<conta>` → `{'imovel:P1': {b, r, t}}`,
com b as tarefas do registo de onde o rascunho partiu, r o rascunho e t a hora da última mudança
(tarefas.js:LS_TF_RASCUNHOS, tarefas.js:tfRascGuardar). A conta é a da sessão (acessos.js:meuId):
o rascunho de uma conta nunca aparece a outra que entre no mesmo aparelho, e sem sessão não se guarda
nada (tarefas.js:tfRascChave). Fechar a app, recarregar, mudar de separador com a janela aberta ou a
página morrer não o tira. Sai quando o Guardar grava (tarefas.js:tfGuardar), quando a pessoa responde
«Sair sem guardar» à pergunta (tarefas.js:tfSaiuSemGuardar, pelo componentes.js:_forcaFecho; sob
automação, onde a pergunta não se faz, um caminho de abandono vale como a resposta), com o «Descartar»,
quando as alterações se desfazem uma a uma, ou ao fim de 30 dias sem mexer
(tarefas.js:TF_RASCUNHO_DIAS, tarefas.js:tfRascTodos, que tira os caducados e o que não tem a forma de
um rascunho). Com o armazenamento fechado, tudo trabalha como antes, só em memória. Nunca grava
sozinho: só o Guardar envia.

Abrir a janela de um registo com um rascunho guardado abre com ele, fundido a três com o que o registo
tem agora (tarefas.js:tfComRascunho, tarefas.js:tfFundir, que é o cloud/nucleo.js:fundirTres da casa):
o que outra pessoa ou outro aparelho mudou entretanto fica, o que se mudou aqui também, e só sai o que
se removeu aqui. O que fica no aparelho passa a partir do registo de agora. Um rascunho que, fundido,
já é igual ao registo não conta e sai. A janela abre já com alterações por guardar (o Cancelar e o
«Sair sem guardar?»), e no cimo, logo a seguir ao «Adicionar tarefa», a linha «Alterações guardadas
neste aparelho hoje às HH:MM: ainda não foram para o servidor.» (ou «ontem às», ou «a D/M às»;
tarefas.js:tfLinhaRascunhoHtml, tarefas.js:tfQuando), com «Descartar» (tarefas.js:tfDescartar): as
alterações saem da janela e do aparelho, a janela fica com o que o registo tem, e o aviso traz o
«Anular» de seis segundos, que as devolve — juntas com o que se fez entretanto — só na janela onde se
descartou. Com a linha, o resumo não repete «Alterações por guardar». A linha tem contorno e letra na
cor da frente (estilos.css:.tf-rascunho), como a do cartão do kanban, e o «Descartar» a altura do dedo.

Na lista, cada tarefa nova ou mudada e por guardar (tarefas.js:tfPorEnviar: a que a base não tem, ou
tem diferente; mudar só a ordem não conta) leva o selo «Por enviar» por baixo do nome
(tarefas.js:tfSeloHtml, estilos.css:.tf-selo): a nuvem a subir e a palavra na cor da frente, letra e
contorno, que o escuro forçado do Samsung não apaga como apaga um fundo; numa cumprida não fica
riscado. A ficha também as mostra: o cartão do imóvel (tarefas.js:tfCartaoDaFicha) põe as por enviar
à cabeça, com o selo no lugar da secção, e a linha do contrato (tarefas.js:tfLinhaDaFicha) mostra até
três por baixo do resumo; o resumo acaba em «· 1 por enviar» (ou «· alterações por enviar» quando só se
removeu ou mudou a ordem; tarefas.js:tfResumoHtml). Quem volta à ficha vê-as logo, e tocar abre a
janela com o rascunho. Só quem pode alterar a lista vê o rascunho; fechada a janela com o aparelho
mudado, a ficha por baixo repinta-se (componentes.js:refrescarFichas).

A pesquisa repinta só a lista, e o campo não perde o foco; o limpar dela é o
ic('x',14). Uma tarefa cumprida fica riscada no mesmo sítio, sem saltar para
o fim: saltar tirava a linha de debaixo do dedo. Remover uma tarefa ou uma
secção (que leva as tarefas dela) muda o rascunho, com um «Anular» de seis
segundos que devolve só o que se removeu, no lugar onde estava, e só na
janela onde se removeu (tarefas.js:tfAvisoRemocao) — não é o
componentes.js:comDesfazer, que grava ao anular; fechada a janela, o aviso
sai do ecrã.

O formulário de uma tarefa tem sempre o seletor da secção, mesmo sem
secções: «Sem secção», as secções pela ordem da árvore, cada uma pelo
caminho («Obras / Cozinha»), e no fim «+ Adicionar secção…»
(tarefas.js:tfOpcoesDoFormulario), como a categoria de um movimento
(movimento.js:onCatChange). Escolher a última pede o nome
(tarefas.js:tfSecMudou) e deixa a secção nova escolhida, sem tocar no nome
que já se escreveu. O nome pode ser um caminho com «/» («Obras/Cozinha»,
o exemplo do campo): as secções que faltam criam-se umas dentro das outras
(tarefas.js:tfResolverCaminho), e um caminho que já existe todo — sem olhar
a acentos nem a maiúsculas — escolhe essa secção, com um aviso. As secções
novas ficam no formulário (tarefas.js:tfSecNovas) e entram no rascunho com a
tarefa (tarefas.js:tfGuardarTarefa): cancelar a tarefa não deixa secções
vazias para trás. O botão do formulário diz o que faz — «Adicionar» numa tarefa
nova, «Aplicar» numa que existe (tarefas.js:TF_BOTAO_NOVA,
tarefas.js:TF_BOTAO_EDITAR) — e não «Guardar», porque ainda não grava nada.
Cancelar o nome devolve o seletor à escolha de antes. Uma tarefa
nova fica no fim da secção; editar e mudar de secção leva-a para o fim da
nova. O «Adicionar secção» do ⋯ da janela continua lá, e também aceita o
caminho (tarefas.js:tfNovaSeccao): um caminho que já existe todo não cria
nada e diz que já existe.

As secções fazem uma árvore. Cada uma guarda a mãe (`pai`, '' no topo) e a
ordem entre irmãs é a do array `seccoes` (dados.js:normTarefas, que manda
para o topo uma secção cuja mãe não existe ou fecha um ciclo — duas fusões
podem cruzar dois «mover»). O caminho escreve-se sempre a partir do topo
(tarefas.js:tfPartes, tarefas.js:tfCaminhoTexto). Na lista
(tarefas.js:tfRamoHtml), as de dentro vêm no corpo da mãe, a seguir às
tarefas dela, recuadas e com um fio à esquerda (estilos.css:.tf-filhas); o
recuo deixa de crescer a partir do 4.º nível, para o nome caber a 390 px. A
conta do cabeçalho soma as tarefas da secção e as de todas as de dentro; uma
mãe sem tarefas dela mas com secções dentro não diz «Sem tarefas nesta
secção.». Com filtros, uma secção aparece se ela ou uma das de dentro tem
tarefas à vista; o filtro de uma secção mostra também as de dentro
(tarefas.js:tfRamo), e a pesquisa procura no caminho (quem procura «Obras»
encontra as da Cozinha).

O «Mudar o nome» do ⋯ de uma secção abre com o caminho inteiro
(tarefas.js:tfMudarNomeSeccao): mudar a última parte muda o nome; mudar o
resto leva a secção, com tudo o que tem dentro, para o sítio do caminho (as
mães que faltam criam-se; sem mãe vai para o topo), para o fim das irmãs.
Não pode ir para dentro dela própria nem de uma das de dentro, nem ficar
com o caminho de outra secção — aí um aviso recusa e nada muda. O «Mover
secção» do mesmo ⋯ (tarefas.js:tfMoverSeccao) escolhe «Dentro de» (o topo,
ou uma secção que não seja ela nem uma das de dentro, tarefas.js:tfOpcoesDeMae)
e a posição entre as irmãs, com o sítio de agora escolhido; a regra é uma
função pura, como a das tarefas (tarefas.js:tfMoverSeccaoEm). Remover uma
secção leva as de dentro e as tarefas de todas, e o aviso diz quantas
(«Secção removida, com 1 subsecção e 4 tarefas.»); o Anular devolve tudo ao
lugar.

Cada tarefa pode ter notas: texto livre e opcional, no campo «Notas» do
formulário, por baixo da secção (um textarea com o placeholder «Opcional»,
tarefas.js:tfFormTarefa). O Enter no nome continua a aplicar; nas notas muda
de linha. Ficam no item, aparadas nas pontas, e '' sem nada
(dados.js:normTarefas), e chegam ao rascunho pelo mesmo caminho do nome
(tarefas.js:tfGuardarTarefa): mudar só as notas é uma alteração por guardar.
Na lista vêm por baixo do nome, pequenas e na cor secundária, com as mudanças
de linha de quem as escreveu, cortadas a duas linhas (tarefas.js:tfItemHtml,
estilos.css:.tf-notas); o resto lê-se no formulário. A pesquisa também
procura nelas (tarefas.js:tfPassa). O cartão da ficha do imóvel não as
mostra: é um resumo.

As secções recolhem-se. O cabeçalho de cada uma é um botão da largura toda
(tarefas.js:tfSeccaoHtml) — a seta, o nome e «x de n» cumpridas —, com
aria-expanded e aria-controls, e o ⋯ ao lado; a seta roda para o lado
quando está recolhida. O grupo das tarefas sem secção, que vem primeiro,
também se recolhe quando há secções. O que fica recolhido é do aparelho e
não da conta, como a gaveta: `gi_tf_recolhidas`, por registo e por secção
(tarefas.js:LS_TF_RECOLHIDAS, tarefas.js:tfDobrar), só com os ids que ainda
existem; sem nada guardado — ou com o armazenamento fechado — está tudo
aberto, e o toque vale em memória até recarregar. Recolhida, as tarefas
continuam no HTML e é a folha que as esconde (estilos.css:.tf-recolhida): a
pesquisa e o arrasto contam com elas. Recolher uma mãe esconde o corpo todo,
com as secções de dentro; as regras usam o combinador de filho, para a seta e
o corpo de uma secção não seguirem os da mãe.

As tarefas arrastam-se pela pega, à esquerda da caixa (tarefas.js:tfItemHtml,
tarefas.js:tfArrastar), que só existe para quem pode alterar a lista
(tarefas.js:tfPodeAlterar). É a única coisa da linha com touch-action:none:
arrastar no nome continua a rolar a lista. A partir de 5px na vertical a
tarefa levanta-se e flutua logo ACIMA do dedo (tarefas.js:tfArrastoPintar):
o dedo aponta o sítio, e o que lá está fica à vista — debaixo do dedo, a
tarefa tapava a linha e o nome da secção acesa. O sítio é o da altura do
dedo (tarefas.js:tfArrastoAlvo):

- por cima do nome de uma secção — ou de uma secção recolhida, ou sem outras
  tarefas — a secção inteira acende (estilos.css:.tf-alvo, com o
  --accent-soft e um anel do --accent) e largar põe a tarefa em 1.º lugar
  dela;
- entre duas tarefas, da mesma secção ou de outra, aparece uma linha entre
  elas (estilos.css:.tf-linha, do --accent) e largar põe-na aí, mudando de
  secção se for preciso.

Enquanto se arrasta, aparece no topo o lugar das tarefas sem secção quando
nenhuma está à vista (tarefas.js:tfSoltasAlvoHtml), e a lista rola o que ele
empurrou para nada saltar debaixo do dedo. Perto das bordas, a lista rola
sozinha (tarefas.js:tfArrastoRolagem). O Esc desfaz sem fechar a janela, e o
pointercancel também. Largada numa secção recolhida, onde não se vê, um
aviso diz para onde foi. Numa árvore, cada secção conta com o que é dela —
o cabeçalho e as tarefas dela, não as das de dentro, que contam por si
(tarefas.js:tfArrastoAlvoTarefa) —, e ganha a mais perto do dedo.

Com o alvo no nome de uma secção recolhida, parar 600 ms
(tarefas.js:TF_ABRIR_MS) abre-a (tarefas.js:tfArrastoAbrir), como o toque
no cabeçalho, e o alvo volta a medir-se, já com as tarefas e as secções dela
à vista. Mudar de alvo antes, largar ou desfazer cancela a espera. No fim do
gesto, as secções que o arrasto abriu e onde nada caiu voltam a fechar
(tarefas.js:tfArrastoFechar): fica aberta a secção onde se largou e as mães
dela; o Esc e o pointercancel fecham todas as que abriu. Fecha-se só no fim,
e não ao sair do nome a meio, para a lista não mexer debaixo do dedo; as que
já estavam abertas antes do arrasto não se tocam. Vale para as tarefas e
para as secções.

As secções também se arrastam, pela pega à esquerda do cabeçalho
(tarefas.js:tfArrastarSeccao), que só existe para quem pode alterar a
lista. A secção levanta-se recolhida — só o cabeçalho flutua acima do dedo
(estilos.css:.tf-a-levar) —: uma mãe com vinte tarefas a flutuar tapava a
lista. O alvo (tarefas.js:tfArrastoAlvoSeccao): por cima do nome de outra
secção, que não seja ela nem uma das de dentro, fica dentro dessa, em 1.º
lugar, e ela acende; senão é a linha entre irmãs, ao nível da lista de
secções mais funda à altura do dedo (as de dentro de uma secção, ou o topo),
antes da primeira irmã cujo nome está abaixo do dedo. Tocada sem arrastar,
ou ao teclado, a pega abre o «Mover secção» (tarefas.js:tfPegaSecClique).

A ordem é a do array `itens`, e mais nada: não há campo novo
(tarefas.js:tfMoverEm, uma função pura — a tarefa sai de onde está e entra a
seguir à tarefa `depois` da secção de destino, ou em 1.º lugar com `depois`
vazio; um `depois` que já não está lá põe-na no fim). Muda o rascunho pelo
tarefas.js:tfMudar, como todas as mudanças; só o Guardar grava.

Ao teclado, e para quem não arrasta, a pega é um botão («Mover: <nome>»): o
Enter — ou um toque sem arrastar — abre o «Mover tarefa»
(tarefas.js:tfMoverTarefa), com a secção e a posição («Em primeiro lugar»,
«Depois de «…»») de agora; mudar a secção traz as posições dela, com o fim
escolhido. O botão diz «Mover» e volta à lista com o foco na pega da tarefa
movida. O
clique que o browser dispara logo a seguir a um arrasto engole-se
(tarefas.js:tfPegaClique).

O dia de uma tarefa. Uma tarefa tem um dia e, nele, uma hora, ambos opcionais
(dados.js:normTarefas: dia em AAAA-MM-DD, hora em HH:MM, a hora só com dia). No
formulário vêm lado a lado, por baixo das notas, com a frase que diz para que
servem e que sem hora fica o dia todo; uma hora sem dia não passa e o campo do
dia diz porquê. Na lista, uma tarefa por cumprir com dia mostra-o por baixo do
nome, com o ícone do calendário: «Hoje», «Amanhã» ou o dia, com « às HH:MM», e «
· em atraso» na cor do perigo quando o dia passou (tarefas.js:tfDiaHtml); uma
cumprida diz quando se cumpriu. No cartão da ficha, o dia fica à direita.

O calendário do telemóvel. Nas Definições, na Conta, a linha «Calendário do
telemóvel» (com sessão e com os Imóveis ligados) abre a subpágina da ligação:
criar, copiar, abrir no calendário (o webcal://, só no iPhone, no iPad e no
Mac, definicoes.js:calLigSubscreveAqui), trocar e remover, e sempre a frase de
que quem tiver a ligação vê as tarefas por cumprir com dia (o nome, o imóvel ou
o contrato, o dia e a hora) e nunca as notas. O endereço só se mostra no
aparelho onde se criou ou trocou (o servidor guarda só o hash); noutro aparelho
a página diz que está ativa e oferece trocá-la. Por baixo, como a juntar: no
iPhone, no iPad e no Mac pelo «Abrir no calendário» (essa frase só aparece lá);
no Android e no computador pelo calendar.google.com no browser («Outros
calendários», «+», «A partir do URL»), porque a app do Google Calendar não junta
calendários por ligação; e que o calendário a lê de tempos a tempos (o Google às
vezes só ao fim de horas). No Android o webcal:// não sai: a app do Google não o
abre, o Samsung Internet não tem a quem o passar (ou dá-o a uma app que o
importa de uma vez, sem seguir), e na APK o endereço é do domínio da app e a
WebView tenta abri-lo ela mesma, o que dá a página de erro.

Com a ligação ativa, o cartão «O que vai para o calendário» tem um interruptor
(label.check com o input role=switch) por cada coisa que a ligação pode levar e
esta conta vê: Tarefas (com os Imóveis), Visitas (com as Visitas) e Planeados
(com os Planeados), cada um com a frase do que leva (definicoes.js:CAL_LEVA).
Mudar não troca a ligação (PUT /api/conta/calendario): o interruptor muda logo e
volta ao que era se o servidor recusar; a frase de quem a vê e o resumo da linha
nas Definições seguem a escolha. Uma ligação nova leva tudo o que a conta vê (as
tarefas, as visitas e os planeados, KAN-227), e a página di-lo antes de a criar;
as que já existiam antes da escolha ficaram só com as tarefas; trocar a ligação
guarda a escolha. O calendário chama-se só pela marca («Rendorium», ou
«Rendorium DEV» no dev), leve o que levar: com «· tarefas» lia-se como um
calendário só de tarefas, e o Google guarda o nome de quando se junta. A linha
do estado diz quando um calendário a leu pela última vez e que o que mudou
depois chega lá na leitura seguinte (o Google lê quando quer, às vezes só ao fim
de um dia, e ignora o REFRESH-INTERVAL).

O iCalendar da ligação (worker/src/lib/calendario-ics.js): RFC 5545 à letra
(CRLF, linhas dobradas a 75 octetos sem partir o UTF-8, o escape de \ ; , e das
mudanças de linha), um VEVENT por tarefa por cumprir com dia, com o UID estável
tarefa-<imovel|contrato>-<registo>-<tarefa>@<anfitrião>, o dia sem hora em
VALUE=DATE (do dia todo, livre) e a hora no fuso Europe/Lisbon com o VTIMEZONE
dele e uma hora de duração; o SUMMARY é «tarefa · imóvel» ou «tarefa · Contrato
[nome] · imóvel». Nada mais: nem notas, nem inquilinos, nem valores.

As visitas agendadas com um dia que existe vão como «Visita · imóvel», com a
hora do início e a do fim (ou uma hora, sem fim; do dia todo, sem início), UID
visita-<imóvel>-<visita>; nunca quem visita, o contacto nem os comentários. Os
planeados vão pelo tipo (calendario-ics.js:tipoDoPlaneado: «Renda a receber»,
«IMI» ou «IMI, N.ª prestação», «Condomínio», «Seguro», «Prestação da hipoteca»,
«Despesa planeada», «Receita planeada») e o imóvel, com o quarto na renda de um
contrato de quarto, do dia todo no dia do vencimento, uma ocorrência por evento
(UID planeado-<planeado>-<dia>): do próximo vencimento pelo passo da app
(permissoes.js:proximaData), na janela de 31 dias para trás a 12 meses para a
frente, até ao fim do planeado e ao dia da venda do imóvel, sem os silenciados e
sem os meses em que um contrato em vigor põe o encargo a cargo do inquilino (com
o início e o termo do contrato; um renovado depois do termo aparece, nunca o
contrário). Nunca o valor, o nome que lhe deram nem os inquilinos. Só o que a
conta vê: as visitas de uma casa de colaboração com visit.view, os planeados com
rec.view, os planeados sem imóvel da própria conta, e nada de um serviço
desligado. Com mais do que as tarefas, o calendário chama-se só «Rendorium».

## Um contrato tem três estados
Um contrato assinado que ainda não começou não está terminado. Contá-lo como
não ativo fazia a app **mentir por escrito**: o cartão ganhava o selo
«terminado» ao lado de «De 2028-01-01 a 2031-01-01», a ficha dizia «Estado:
Terminado» três linhas acima do campo «Início», a ficha do inquilino
arrumava-o em «Contratos anteriores», e o menu oferecia «Reativar» (hoje «Retomar») a um
contrato que nunca acabou.

São três (registos.js:ctEstado): **terminado**, **futuro**, **ativo**. E há
duas perguntas diferentes a fazer-lhes, que é o que estava a ser confundido:

- `isActive(c)` — **está em vigor hoje?** É a pergunta das contas: a renda
  deste mês, o imóvel arrendado, a rentabilidade, a avaliação.
- `ctVivo(c)` — **ainda não acabou?** É a pergunta do que há para **planear**
  e para **avisar**: a renda recorrente de um contrato que começa daqui a um
  ano tem de continuar marcada (planeados.js:syncContractRec), o prazo da
  oposição à renovação pode cair antes do início num contrato curto
  (prazos.js), o quarto já prometido continua prometido, e não se escolhe
  para outro contrato (contrato.js:ctQuartosEstado),
  a caução recebe-se antes de começar (movimento.js:txBody), e uma projeção
  de dez anos não pode apagar à entrada o contrato que só começa no terceiro
  (projecoes.js:projRows, avaliacao.js:evoRatio) — aí quem corta por datas é o
  `mesesEmVigor`, ano a ano.

E o terceiro estado **vê-se**, senão o contrato desaparece dos ecrãs onde a
pessoa o foi procurar: na lista, o selo «Por começar» a cobalto e «começa a
15/03/2028» (lista-contratos.js:ctSeloDoEstado,
lista-contratos.js:ctPeriodoCurto); na ficha, o mesmo selo e «começa daqui a
N dias» sobre a barra do prazo e, sem barra, «Começa a 15/03/2028», nunca
«Desde» uma data futura (contrato.js:ctTopoDaFicha); um chip e um filtro
próprios, com quantos há (lista-contratos.js:ctFiltroRapido); «Vai morar
em» na ficha do inquilino e, na lista dos inquilinos, a linha «Vai morar em X a partir de
dd/mm/aaaa» com o selo «Por começar» — a renda da linha é só a dos contratos
em vigor.

Um contrato desligado que nunca esteve em vigor também não acabou: diz-se
**Inativo** (o pedido do Martinho de 2026-12-09, KAN-252). É o que se
desligou antes de começar, e continua a sê-lo depois de passar o início. Para
as contas é igual a um terminado (o ctEstado dá-lhe 'terminado', e nem o
`isActive` nem o `ctVivo` mudam); muda só o nome que se mostra
(registos.js:ctEstadoVisivel, registos.js:ctNuncaEmVigor): o selo «Inativo» a
cinzento, as datas que tinha no lugar de «terminou a», a barra do prazo vazia
na ficha, «inativo» na ficha do inquilino e no seletor do contrato de uma
receita, e «Inativos» no filtro do estado, à parte dos «Terminados». Esteve
em vigor o que tem o dia em que acabou (a cessação nunca é antes do início) e
o que se desligou depois de começar. Para o saber depois de o início passar,
cada save() carimba o dia em que viu um contrato desligado antes de começar
(c.inativoDesde, dados.js:carimbarInativos). Sem a cessação e sem o carimbo,
é um terminado à moda antiga (o «Terminar» de antes de 2026-11-17), e fica
«Terminado», como o IRS o conta.

Um contrato em vigor pode ter o **fim marcado**: o «Terminar» com um dia que
ainda vem (KAN-577). O dia e o motivo ficam em fisco.cessacao, e o contrato
fica ligado (active true). O estado vem da data, sem tarefa nem gravação: até
ao dia, incluído, está em vigor (registos.js:ctFimMarcado dá o dia); no dia
seguinte está terminado (registos.js:ctAcabou). Um contrato ligado com
cessação não é um erro a corrigir: nada a apaga só por ele o estar, nem o
formulário (contrato.js:ctGravarOuCessar). Só saem o «Já não termina»
(contrato.js:ctNaoTermina) e o «Retomar».

- O dia vai do início ao termo com as renovações registadas
  (contrato.js:ctTerminarMax). Depois do termo, primeiro regista-se a
  renovação. Sem fim escrito, qualquer dia.
- Enquanto se espera, a cessação não é um facto: irs.js:irsCessacao devolve-a
  vazia, e o IRS, os avisos da Declaração e a caução contam o contrato como em
  vigor. No dia seguinte passam a lê-la, sem mudar os anos anteriores.
- As rendas planeadas acabam no dia marcado (planeados.js:ctFimDoPlano), e o
  email dos atrasos não cobra as de depois
  (worker/src/lib/avisos-atraso.js:depoisDoFimDoContrato).
- Os prazos dizem só que acaba: sem oposição, sem renovação e sem o aumento
  que já não chega a valer (prazos.js:prazosDe).
- Na lista, «Em vigor · termina a» e o dia (lista-contratos.js:ctSeloDoEstado);
  na ficha, os dias que faltam; nas opções, mudar o dia ou desistir
  (contrato.js:ctTerminarOuReativar). «Renovar…» só volta depois de desistir.
- As datas do contrato não passam por cima do dia marcado
  (contrato.js:ctSaver).

A renda planeada acompanha o início nos dois sentidos, sem nunca voltar a
pedir um mês que já tem renda (planeados.js:syncContractRec): a regra está
em «A renda planeada e as rendas já lançadas».

Terminar um contrato pergunta o dia em que acabou — hoje por omissão, nunca
antes do início nem depois de hoje, e depois do termo só com a renovação —
e o motivo, com os códigos do
quadro 10 da versão do ano (contrato.js:ctMotivosCessacao; num isento de um
programa, os do programa; num DHD, os do quadro 4.3), obrigatório num contrato declarado, numa folha
(contrato.js:ctTerminarFolha, contrato.js:ctTerminar). A frase por baixo do
motivo só diz que o Anexo F o pede quando o contrato vai ao quadro 10 nesse
ano, ou ao 4.3 num DHD; nos outros diz que fica registado no contrato
(contrato.js:ctMotivoDica, contrato.js:ctMotivoVaiAoAnexo). Com o termo já
passado, o contrato renovou-se (Código Civil, art. 1096.º): a folha propõe
hoje, não escolhe o motivo do fim do prazo e pergunta se o contrato
continuou depois do termo. Com «Sim», pede até quando ia a renovação — em
branco num contrato que teve redução, porque a duração da renovação decide a
taxa, e proposta nos outros, com a mesma duração do período que acabou ou com
a renovação mínima da lei se ele foi mais curto (contrato.js:ctRenovacaoSugerida)
— e regista as renovações seguintes, com a mesma
duração, até à que tem o dia em que acabou (contrato.js:ctRenovacoesAte); o
termo vai ao fim da última, como no «Renovar…». Com «Não», o dia fica até ao
termo, e o motivo escolhe-o a pessoa. O Anular desfaz as renovações, o termo
e a cessação. Com a caução escrita no contrato e sem devolução registada, a
folha tem «Já devolvi a caução», com o dia e o valor (a caução inteira, já
escrita no campo; nunca mais do que ela). O título não repete o valor: está no
campo, onde se muda. Cria a despesa Devoluções ao inquilino › Devolução da caução,
pelo id, ligada ao contrato (contrato.js:ctDevolucaoCampos,
dados.js:catDoIdIrs); a ficha de um contrato terminado no ano de hoje ou no
anterior, com caução e sem devolução, pergunta «Devolveste a caução?»
(contrato.js:ctDevolucaoCaucao). Grava-se em
fisco.cessacao, com o Anular, e o termo (c.end) não muda: é ele que decide o
escalão da redução. Com o motivo do senhorio num período com redução, a folha
diz que a redução cai pelo art. 72.º n.º 20, com a taxa da duração decorrida
e o ano em que a diferença se regulariza (contrato.js:ctCessacaoAviso).
Desligar «Contrato em vigor» no formulário pede a mesma folha, e o formulário
de um terminado mostra e corrige o dia e o motivo
(contrato.js:ctCessacaoCampos). Reativar limpa a cessação e nunca apaga o
termo (contrato.js:reactivateContract); com o termo passado, reativar é
registar a renovação: abre o «Renovar…» com «Renovar e reativar». O menu da
ficha, o do formulário e o da lista oferecem Reativar só a um contrato com
active:false; um em vigor com o termo passado tem Renovar… e Terminar
(contrato.js:ctTerminarOuReativar, lista-contratos.js:lpContrato). Um
contrato por começar não se termina: apaga-se. Apagar um contrato com rendas
de um ano cuja declaração ainda está por entregar diz quanto fica sem
contrato e que a Declaração perde a linha dele (a taxa, as datas, a
cessação), e num em vigor propõe terminá-lo (contrato.js:ctAvisoDeApagar);
apagar um inquilino de um contrato assim diz que a linha fica sem ele e que
o Anexo F pede o NIF dele (contrato.js:ctAvisoDeApagarInquilino). O valor só
o vê quem vê os movimentos.

## A renovação, a oposição e os avisos da lei
**Contratos › Não habitacional.** Num contrato não habitacional celebrado desde
13/02/2019, o senhorio não se pode opor à renovação nos cinco primeiros anos (CC
art. 1110.º n.º 4). Por isso, quando a renovação começaria antes do fim dos
cinco anos (início + 5 anos > termo + 1 dia, a contagem do 1097.º n.º 3), a app
não pede a oposição. Diz antes, no formulário, na ficha e no fim do prazo: «Nos
cinco primeiros anos do contrato, até DD/MM/AAAA, o senhorio não se pode opor à
renovação, salvo cláusula no contrato (…): a DD/MM/AAAA o contrato renova-se,
salvo se o inquilino se opuser.» (`prazos.js:pzFraseCincoAnos`; o campo
`semOposicaoAte` de `pzOposicao`). Um contrato de cinco anos exatos ainda tem a
oposição (INCERTO).

**Contratos › Renovação.** Só uma função responde a «o contrato renova-se?»:
`prazos.js:pzRenovaSe`. Responde não se o contrato diz «não se renova»
(fisco.renovavel false). Responde não também na habitação não permanente, que
não se renova sozinha salvo estipulação (CC art. 1096.º n.º 2). Antes de
13/02/2019 depende da celebração: de 27/06/2006 a 11/11/2012 também não se
renova (a redação de 2006 do n.º 1); de 12/11/2012 a 12/02/2019 fica renovável
(INCERTO); antes de 27/06/2006 (o RAU) fica como estava, renovável. Na hnp sem
estipulação as frases são condicionais, porque ela só é do art. 1095.º n.º 3 com
o motivo da transitoriedade escrito no contrato (DL 160/2006, art. 2.º d)): «Com
o motivo da transitoriedade escrito no contrato, não se renova sozinho…» e,
antes do termo, «Sem o motivo escrito, renova-se…»
(`prazos.js:pzNaoRenovaSozinho`, `prazos.js:pzSemMotivo`). Depois do termo, as
frases juntam o CC art. 1056.º: um ano no gozo da casa sem oposição renova o
contrato (`prazos.js:PZ_FRASE_1056`). A oposição (`pzOposicao`, `ctOposicao`), a
renovação mínima (`ctRenovacaoMinima`), a frase do prazo, a ficha, os prazos, o
«Terminar» e o «Retomar» perguntam-lhe a ela, e o PDF do contrato também
(KAN-459). Num contrato que não se renova não há oposição a avisar: os prazos
mostram só o fim, com «Termina a…» antes do termo e, depois dele, «se continuou
por acordo, regista a renovação; se acabou, termina-o».

**Contratos › Aumento anual.** O contrato pode ter a «Última atualização da
renda» (`lastIncrease`, opcional, até hoje). O próximo aumento conta um ano
depois dela (CC art. 1077.º n.º 2 b)): `prazos.js:pzProximoAumento`. Sem ela,
conta do início do contrato. O aviso nos prazos diz de onde vem a data, e diz
que uma cláusula de atualização vale primeiro (art. 1077.º n.º 1). A renda não
cresce para trás da última atualização: nos meses antes dela, a renda do
contrato no planeado e nos movimentos é 0 (`planeados.js:recRendaDoContrato`,
`movimento.js:txRendaDoContratoNoMes`).

**Prazos › Modelo 2.** Um contrato com a isenção RSAA ou PAA
(`prazos.js:PZ_ISENTAS_DO_SELO`) não tem selo: o aviso do Modelo 2 di-lo com o
CIS art. 7.º n.º 1 y) e não manda registar a despesa.

**Contratos › Caução.** No formulário de um contrato em Portugal celebrado desde
2023-01-01, aparece um aviso âmbar (`contrato.js:ctAvisoCaucao`) com mais de
duas rendas de caução (CC art. 1076.º n.º 2) ou com mais de três em «Rendas
antecipadas». O campo conta todas as rendas pagas na assinatura, e só uma (a do
mês em curso) pode já vencer-se nesse dia: com mais de três passa sempre dos
dois meses de antecipação (art. 1076.º n.º 1). A frase não diz quando a primeira
se vence, porque o art. 1075.º n.º 2 só vale sem convenção em contrário. O aviso
muda ao escrever e não impede de gravar.

**Prazos › Cartão de cidadão.** O aviso do cartão a caducar diz o que a lei pede
num contrato novo: o número de identificação civil de cada parte (DL 160/2006,
art. 2.º a)). A lei não pede um documento válido, e uma renovação não leva
documento.

**Contratos › Subarrendamento e caução no DHD.** Num imóvel subarrendado só se
oferecem as isenções do quadro 6E, e a ficha e o «?» falam do 6E e do quadro 5
(`contrato.js:ctIsencaoQuadro`). Num direito real de habitação duradoura, a
caução não é rendimento ao recebê-la, e a devolução não é gasto
(`contrato.js:ctCaucaoDhd`, `movimento.js:txCaucaoDhd`). Nos outros contratos, a
AT conta-a como renda do ano em que se recebe (OC 20256/2023).

## A Avaliação e as Projeções
A Avaliação lê-se do portefólio para o imóvel. O portefólio
(avaliacao.js:portCard, a prancheta D-Avaliacao) é, por esta ordem: o herói
— o valor de mercado contra o valor por rendimento, em duas barras à mesma
escala, com a diferença em grande, a frase que a lê e a conta que a dá
(avaliacao.js:avaHeroi); os cinco rácios, o Património líquido e os quatro de sempre
(avaliacao.js:rentGrid); a conta de exploração com o Resultado numa faixa
(avaliacao.js:contaCard), ao lado das contas entre proprietários
(avaliacao.js:avaContasCard); a tabela «Por imóvel» (avaliacao.js:avaTabela), com os cabeçalhos compridos
em duas linhas (.u-ws-normal, e espaço que não parte entre as palavras que vão
juntas) e uma frase por baixo que diz o que cada coluna conta;
e os dois gráficos (avaliacao.js:avaGraficos): as rendas e despesas nos
últimos 12 meses, com a divisão dez|jan, e a estrutura das despesas do ano.

Tocar numa linha da tabela põe o imóvel em foco, e a página passa a ser a
avaliação dele (avaliacao.js:repFoco, avaliacao.js:repCard); o × do chip
«Imóvel» volta ao portefólio. Com um imóvel só no âmbito, a página é logo a
dele (avaliacao.js:vReports): uma tabela de uma linha e um portefólio igual
ao imóvel eram a mesma coisa duas vezes. O herói de um imóvel abre a evolução
do valor por rendimento e da diferença pela janela dos indicadores
(vistas.js:kpiModal, pelo KPI_REG).

As contas entre proprietários da Avaliação são quadrados por pessoa — verde
quem recebe, laranja quem paga — com o plano, o «Acertar contas»
(vistas.js:settleModal) e o «como se chega aos saldos»
(saldos.js:balancesDetail), e por baixo as rendas anuais e o Resultado anual (sem o crédito);
sem saldos, ou num imóvel onde só colaboro, o cartão fica só com esses
números e chama-se «Indicadores». A ocupação na tabela leva as cores da
linguagem — arrendado verde, por quartos cobalto, vago âmbar, uso próprio
cinzento (avaliacao.js:avaSelo; o «N/M quartos» é o .badge sem modificador,
que é o cobalto) — e as prestações na conta de exploração são roxas
(.prest). Na conta, o «−» e a cor do que sai só aparecem quando há valor, ao
euro: sem hipotecas, um «−0 €» a roxo era ruído (avaliacao.js:contaCard). As
hipotecas da avaliação de um imóvel têm os números e o gráfico da dívida lado
a lado, um por baixo do outro no telemóvel, para o gráfico ficar à escala
dos outros (estilos.css:.ava-hip, avaliacao.js:repCard).

As Projeções (projecoes.js:vProjections) desenham as entradas e saídas de
cada ano em barras (projecoes.js:prjFluxos, com o graficos.js:cBars): as
rendas para cima; o IRS (a PAL[4] da categórica), as despesas e as
prestações para baixo. Até seis anos, o fluxo de caixa de cada ano vai por baixo
da sua coluna, numa grelha que começa e acaba nas mesmas frações do desenho
(estilos.css:.prj-cfs). «A projeção não inventa renovações»: os contratos que
acabam dentro do horizonte, agrupados pelo ano em que acabam, com a porta
para os Contratos (projecoes.js:prjRenovacoes) — a projeção corta no fim de
cada contrato (projecoes.js:mesesEmVigor), e di-lo. Com créditos em uso, a
dívida no fim do horizonte é um indicador e uma coluna da tabela; sem eles,
fica a boa notícia (projecoes.js:livreDeDividas). A tabela chama-se «Ano a
ano», e um contrato sem renda num ano escreve «—». O IRS das Projeções
é a renda bruta à taxa de cada contrato, no ano das rendas, e a página
di-lo: o IMI, o condomínio e as obras baixam-no na declaração, e aqui não se
descontam (projecoes.js:projDespesasTxt; o mesmo na explicação do fluxo de caixa,
vistas.js:WHY). O IRS de cada ano usa a renda projetada desse ano no teste
das rendas moderadas, com o limite de hoje, e o cabeçalho di-lo
(projecoes.js:projTaxaDoAno); um contrato sem estimativa (fora de Portugal,
na categoria B) fica sem IRS, e o cabeçalho conta-os.

### A Avaliação no princípio do ano (KAN-591)

Enquanto o ano não tem rendas, o resultado anual (noiAnual) é o dos 12 meses
inteiros antes do corrente, com as rendas e as despesas dos mesmos meses
(web/app/metricas.js:resultado12Meses; o metrics() diz quais no campo doze). A
frase é uma só (web/app/avaliacao.js:avaDozeTexto): no herói, por baixo da tabela
«Por imóvel», nas evoluções e no texto partilhado. Com a primeira renda do ano, ou
sem rendas nesses 12 meses, a conta é a do ano, levada a 12 meses. Um ecrã novo
que mostre o noiAnual ou o cap mostra também a frase.

## A Declaração resume, não declara
Um movimento é de um mês só (o mês a que respeita): pagar dois meses de uma
vez é uma receita com o valor das duas rendas num mês e nada no outro. O teste
das rendas moderadas não se engana com isso, porque divide o recebido pelos
meses em vigor (irs.js:irsTesteModerada); o aviso que pede para partir o
pagamento fala só dos meses.

À pergunta «este contrato foi comunicado à AT?» há três respostas, não duas:
por indicar, declarado, não declarado (dados.js:normFisco, o `estado`). A
terceira é uma escolha de quem assina, e a ficha apresenta-a como as outras
duas — sem selo vermelho, sem aviso, sem «devias» (contrato.js:ctBody). Um
selo ali não mudava a escolha de ninguém; só afastava quem a fez. O que a
escolha muda é o que a app faz com o contrato: um não declarado sai do
resumo do Anexo F e fica listado à parte, com as suas rendas e em linguagem
neutra, «fora da declaração» (fisco-resumo.js:resumoFiscal, a lista `fora`), e não
gera nenhum prazo da AT — nem Modelo 2, nem recibos, nem 15 de fevereiro
(prazos.js:prazosDe). Lembrar a alguém um prazo que decidiu não cumprir não
é ajudar: é insistir.

A página Declaração mostra as linhas dos quadros 4.1 e 4.2 com o que a app
sabe e aponta o que falta — o código da freguesia, o número do contrato na
AT, o NIF de um inquilino — em vez de deixar a célula em branco ou, pior, de
a preencher (fisco.js:vFisco). Nunca se inventa um código nem um número: o
que não está nos dados não está na página. E o que é conta da app vem dito
como tal: um gasto do período arrendado vai às linhas do contrato que
estava em vigor no dia em que se pagou, ou do contrato a que a despesa está
ligada; o IMI, o selo, a devolução da caução sem contrato e o gasto sem
contrato identificável repartem-se pelas rendas do imóvel no ano, e as rendas
sem linha (não declaradas, da categoria B, sem contrato) pesam na repartição
sem que a parte delas vá a linha nenhuma (fisco-resumo.js:fiscoAlvoDoGasto,
fisco-resumo.js:fiscoReparte). Num imóvel por quartos os gastos da casa
contam só na parte arrendada: a soma das partes da casa dos quartos com
contrato em vigor no dia do gasto — no IMI e no selo, os quartos com contrato
algum dia do ano (fisco-resumo.js:fiscoParteArrendada). A parte de cada
quarto é a da ficha do imóvel (rooms[].parte: a área dele com a sua quota das
zonas comuns, em %); os quartos sem parte dividem em partes iguais o que
sobra até 100 %, e sem nenhuma indicada cada quarto pesa o mesmo
(fisco-resumo.js:fiscoPartesDosQuartos). A Declaração diz a parte que usou. E o imposto à cabeça é a estimativa sem
englobamento; a página chama a cada uma
estimativa, porque é. Quem declara é a pessoa, no Portal das Finanças; a app
poupa-lhe a soma e a procura, não a assinatura. Os Termos dizem-no na
cláusula do IRS, no §2, a seguir às minutas, aprovada palavra por palavra
(web/legal.js; o testes/irs-termos-aviso.test.js confere-a), e o aviso curto
que a Declaração, o PDF, o CSV e o guia levam é o irs.js:IRS_AVISO.

O código da freguesia é o da AT: seis caracteres, quatro algarismos e dois
que podem ser letras (0302FE, em Barcelos e Guimarães). A base guarda-o em
maiúsculas, só com algarismos e letras, cortado a seis (dados.js:normProp).
As uniões de freguesias extintas em outubro de 2025 e as freguesias
repostas de cada uma vivem numa tabela da AT, dados da base sem serviço
(irs-freguesias-2025.js:IRS_FREGUESIAS_2025): dado um código, o
irs-freguesias-2025.js:freguesiaReposta diz se é de uma união extinta e
quais as repostas, sem lançar nem adivinhar. Na Declaração, um código fora
do formato (um '0302' já cortado) é uma falta
(fisco-resumo.js:FISCO_FREGUESIA_FORMATO), e o de uma união extinta vai na
linha, com as freguesias repostas, nas declarações de 2025 em diante
(fisco-resumo.js:fiscoFreguesiaUniao); «A tratar» pede que se corrija (ver
abaixo).

A página é a prancheta D-Declaracao, mais curta: a barra só tem as ações,
juntas à direita e numa linha também no telemóvel (fisco.js:fisBarra,
estilos.css:.fis-acoes); o ano escolhe-se no funil. As ações são
dois .btn.sm (36px no rato, 44 no dedo): «Guia», com o livro (icones.js:ic, o
`livro`), que abre o guia público /guias/declarar-rendas numa página nova e
diz no aria-label e no title «Guia de preenchimento do Anexo F»; e o botão de
partilha, só de ícone, no feitio do da Avaliação (avaliacao.js:avaPartilha),
que abre a janela de escolha da casa (componentes.js:pickModal,
fisco.js:fiscoPartilha) com «Exportar folha de cálculo» e «Exportar PDF»
(fisco-exportar.js:fiscoXlsx, fisco-pdf.js:fiscoPdf; a Declaração requer os
Contratos, e a janela leva sempre os dois), cada uma com o ícone e uma linha
do que leva. Não há partilha do resumo em texto: a folha de cálculo e o PDF
já levam os números. A folha de cálculo é um .xlsx, e não um CSV: a app do
Google Sheets no Android lê um CSV como Latin-1, com ou sem a marca de ordem
de bytes. Escreve-se no próprio aparelho, sem bibliotecas (um zip sem
compressão), com três folhas — «Anexo F» (as linhas dos quadros), «A tratar»
e «Estimativa e notas» —, os euros como números com duas casas, para se
somarem, e os códigos (freguesia, natureza, n.º do contrato, quadro) como
texto, com os zeros. O fiscoCsvTexto é a mesma tabela em texto, que os
testes leem. A folha de cálculo, o PDF
e o texto do resumo (fisco-exportar.js:fiscoTexto, que os testes leem) levam
o campo de cada linha e o dos subquadros que se ligam a ela, as rendas sem
contrato com o valor, o que há a tratar, a linha das regras
(fisco-exportar.js:fiscoRegrasTexto: o ano, oficiais ou provisórias,
revistas a, a versão da app) e o IRS_AVISO no fim. O imposto de uma linha
nunca é negativo; o prejuízo a reportar é de cada titular
(fisco-exportar.js:fiscoPrejuizos). O texto, a folha de cálculo e o PDF dizem o mesmo que
os cartões: o 4.2A pelo período em que as rendas assentam, «Sim» só com a
comunicação feita até ao prazo dele, e «a confirmar», nunca «Não», quando falta
o dia do período e a migração deixou por confirmar a marca de uma versão
anterior do Rendorium
(fisco-exportar.js:fiscoExpComunicacao);
o 4.2B sempre que o contrato o tem, mesmo que a estimativa não desça a taxa,
com a renda de hoje, a que a app comparou
(fisco-exportar.js:fiscoExpElegivel24); a taxa de cada período quando muda no
ano (fisco-exportar.js:fiscoExpTaxa); a natureza 07 assumida; a taxa escrita
no contrato como nota; no modelo provisório, o campo da taxa de 10 % por
conhecer (fisco-exportar.js:fiscoExpPorConhecer); os quadros 6D, 6F e 6H,
cada um com o campo do 4.1; o quadro 8 com as retenções de cada ano, que é
facultativo e di-lo com o mesmo texto do cartão — as rendas já estão na
linha e pagam imposto no ano em que entraram, o 8A e o 8B são só para quem
quer o regime do art. 74.º, e cada linha leva o campo do 4.1, 4.2, 4.3 ou 5
de onde a renda é, também as do quadro 5 (fisco-exportar.js:fiscoQuadro8Texto,
fisco-exportar.js:fiscoExpAnosAnteriores); o 9101
e o 9102 da demonstração do AIMI (fisco-exportar.js:fiscoExpQuadro9); o
quadro 10 pela ordem do impresso — o regime, o n.º, o ano de início do
benefício («a confirmar», com o porquê, quando a app não o sabe), a cessação,
a identificação matricial, o titular e o NIF do inquilino ou o país, uma
entrada por titular em conjunta —, com a regularização do motivo 01,
estimada e sem juros, só na primeira entrada do contrato e só com os anos
que têm regras na app; os anos do período sem rendas na app e os anos sem
regras (por confirmar, com a diferença que as regras de 2025 dariam, fora da
soma) dizem-se ao lado (fisco-exportar.js:fiscoExpQuadro10,
fisco-exportar.js:fiscoExpIdent10, fisco-exportar.js:fiscoExpRegularizacaoFalta,
fisco-pdf.js:fiscoPdfQuadro10); e o
abate dos prejuízos de anos anteriores: o imposto estimado é o das linhas, e
o de depois do abate chama-se «depois dos prejuízos de anos anteriores», como
no KPI (fisco-exportar.js:fiscoExpReporteTexto), com a ressalva dos Açores
(fisco-exportar.js:FISCO_EXP_ACORES) e, sem abate, a frase dos prejuízos de
anos que não estão na app (fisco-exportar.js:fiscoExpPrejuizosForaTexto); as linhas 05 e 02 de cada contrato
com o texto da natureza (fisco-exportar.js:fiscoExpNaturezaTexto); a caução,
os reembolsos do inquilino e as rendas devolvidas que as rendas levam
(fisco-exportar.js:fiscoExpReceitas); os gastos e as obras dos 24 meses com
os nomes e os grupos do impresso, lidos da versão
(fisco-exportar.js:fiscoExpColNome, fisco-exportar.js:fiscoExpGrupos), com a
condição das obras e as que ficam por confirmar
(fisco-exportar.js:fiscoExpObrasPorConfirmar,
fisco-pdf.js:fiscoPdfObrasPorConfirmar); a coluna da atualização de 2023
(fisco-exportar.js:fiscoExpAtualizacao); a quota com as casas decimais que
tem, a de cada parte do ano e os comproprietários fora da app
(fisco-exportar.js:fiscoExpQuota); o NIF português e, sem ele, o país, com o
código da tabela X do Anexo J por escolher no Portal
(fisco-exportar.js:fiscoExpPais); o quadro 5
(fisco-exportar.js:fiscoExpQuadro5, fisco-pdf.js:fiscoPdfQuadro5); e os
prédios do quadro 9 com o VPT (fisco-exportar.js:fiscoExpQuadro9Predios). Em
conjunta, as letras A e B são as do Rosto e não mudam as rendas: o
subtítulo diz a letra real do cônjuge (fisco-exportar.js:fiscoExpParte). Um
ano só com sublocação dá PDF. Nenhuma saída diz que a caução fica de fora.
Levam também o quadro 4.3 de um direito real de habitação duradoura, com as
colunas das instruções — a escritura, a caução, a caução recebida que não é
rendimento, os moradores, os gastos obrigatórios, a cessação e a
regularização de um DHD cessado por acordo (fisco-exportar.js:fiscoExpDhd,
fisco-pdf.js:fiscoPdfLinha43), e o caminho do imposto diz de que quadro é
a regularização (fisco-exportar.js:fiscoExpRegularizacaoQuadros); os
quadros 6A, 6B e 6C com o campo do 4.1 de cada linha
(fisco-exportar.js:fiscoExpQuadros6, fisco-pdf.js:fiscoPdfBeneficios), e o
líquido sobre que o imposto se estima à parte do líquido do quadro, que
leva os valores por inteiro (fisco-exportar.js:fiscoExpLiquidoTributavel);
o quadro 7A do Anexo J, sem imposto estimado, e em conjunta um Anexo J por
titular, com o total de cada um e nunca o dos dois — o anexo é individual
(fisco-exportar.js:fiscoExpAnexoJ, fisco-pdf.js:fiscoPdfAnexoJ), e as rendas da categoria B com o anexo para
onde vão (fisco-exportar.js:fiscoExpCategoriaB, fisco-pdf.js:fiscoPdfCategoriaB);
o código de uma união de freguesias extinta em 2025 diz «confirmar» no PDF
e é uma falta no texto e no CSV até se confirmar na caderneta
(fisco-exportar.js:fiscoExpFreguesia, fisco-pdf.js:fiscoPdfMatriz). O PDF
lembra, no fim de cada quadro de linhas, que a identificação matricial é a
da caderneta atual (fisco-exportar.js:FISCO_EXP_CADERNETA_NOTA), e que a
renda ilíquida é a do recibo (fisco-exportar.js:FISCO_EXP_RENDA_DO_RECIBO).
O PDF segue a ordem das colunas do impresso, como os cartões, com a taxa e a
estimativa no fim de cada cartão (fisco-pdf.js:fiscoPdfLinha,
fisco-pdf.js:fiscoPdfQuadro5), e o NIF vai com os nove algarismos seguidos
(formato.js:nifCopia).
Um ano só com o 4.3, o Anexo J, a categoria B, o quadro 10 ou a
regularização do n.º 20 dá PDF; sem rendas nas linhas, o texto e o PDF dizem
que o Anexo F desse ano os leva na mesma (fisco-exportar.js:fiscoExpSemRendasTexto).
O caminho do imposto — o das
linhas, depois dos prejuízos, depois do AIMI, com a regularização, depois das
retenções — é o mesmo do KPI da página (fisco-exportar.js:fiscoExpImpostos).
Num ano antes da primeira versão não há taxa nem imposto
(fisco-exportar.js:fiscoExpSemRegras). O 4.2C cita os limites que a versão
do ano escreve, com as datas (fisco-exportar.js:fiscoExpLimites23). No CSV,
as colunas novas vão sempre depois das que já existiam, que não mudam de
sítio, e há linhas próprias — «quadro 9», «quadro 9 · prédio», «quadro 10»
(uma por contrato e titular, com a matriz, o titular e o NIF ou o país nas
colunas de sempre, e o ano de início do benefício a confirmar nas faltas),
«quadro 5», «anexo J», «categoria B», «obras por confirmar», «quadro 4.2C»
(a resposta do n.º 23), «reporte» e «imposto», com o que falta pagar — antes
da linha das regras; o limite_n23_4_2c é sim ou por confirmar nas linhas do
4.2 celebradas desde a data do n.º 23 (fisco-exportar.js:fiscoExpLimite42C);
o isencao_6d leva só o código, e sem ele fica vazio com o porquê nas faltas;
o anexo_destino de um imóvel fora de Portugal diz, em conjunta, o Anexo J de
que titular; o
comunicacao_4_2a_resposta é sim, nao, a confirmar ou vazio; o reducao_4_2b
diz que o 4.2B se preenche, e a descida da taxa vai no taxa_desceu_4_2b; o
nif_ou_pais é o NIF português ou, sem ele, o país, nunca o número
estrangeiro (fisco-exportar.js:fiscoCsvTexto). O cabeçalho da folha «Anexo F»
leva os ids das colunas, que são chaves de máquina, com «início», «imóvel» e
«fração» escritos com acento (fisco-exportar.js:FISCO_CSV_NOMES), a negrito e
fixo no topo; os nomes do impresso vão no texto e no PDF. A app não tem guia
próprio nem faixa das regras do ano: o prazo, o que mudou e os passos vivem
no guia. Um ano sem versão própria das regras, ou com uma provisória, di-lo
em «A tratar antes de entregar» (fisco-avisos.js:fiscoAvisos). A página
começa pelo que se copia: os cinco números do ano, com as retenções na fonte
à cabeça e o imposto estimado no cartão azul-noite (fisco.js:fiscoKpis);
«A tratar antes de entregar», sozinho na grelha; os quadros pela ordem do
Anexo F — 4.1, 4.2, 4.3, 5, 6A a 6C, 6D, 6F e 6H, as obras dos 24 meses,
8, 9, 10 —, o Anexo J, a categoria B e o que fica fora; depois «A tua
situação fiscal», com o que está escolhido, porque importa e «Mudar a
situação fiscal», e os «Prazos das Finanças» só
com algum prazo na janela de aviso (fisco.js:vFisco, fisco.js:fisPrazosLista).
As siglas fiscais escrevem-se por extenso na primeira vez de cada cartão, janela,
PDF ou folha de cálculo: «valor patrimonial tributário (VPT)», «adicional ao IMI
(AIMI)», «indexante dos apoios sociais (IAS)». Os nomes dos campos do impresso
ficam como o impresso os tem («9101 · AIMI liquidado»). Uma PIV diz-se
«informação vinculativa das Finanças», com o número.
Cada quadro tem um cartão, o 4.1 e o 4.2 com tudo o que é desse quadro lá dentro e nada do
outro (fisco-quadros.js:fiscoQuadroCard): o título diz o quadro e o que lá vai
(«Quadro 4.1 · sem redução pela duração»); abre com onde se preenche, por
esta ordem — uma linha por prédio ou fração de cada contrato, com a renda que
lhe cabe — e o resumo dos contratos dele, um por linha, com o n.º do campo, as
rendas e o imposto estimado, ou o prejuízo; o total do quadro é a soma das
linhas e bate com o KPI, e só aparece com mais de uma linha
(fisco-quadros.js:fiscoQuadroResumoHtml); e depois
os campos, num cartão por contrato, campo → valor pela ordem do impresso, sem
rolar de lado (fisco-quadros.js:fiscoContratoHtml, fisco-quadros.js:fiscoCamposDe), com um
cartão do total no fim quando há mais de uma linha. A dica do quadro diz cada
coisa só no seu caso: a caução, os reembolsos e as devoluções; o grupo dos
gastos; a repartição pelas rendas num imóvel com gastos e mais do que um
contrato; a reposição das freguesias com uma união extinta. Nenhum cartão fala dos dois quadros ao mesmo tempo:
uma tabela só, com o quadro numa coluna, não dizia onde se preenchia cada
contrato. A taxa da linha é a da lei do ano; a escrita no contrato, quando é
outra, é uma nota no cartão (fisco-quadros.js:fiscoTaxaEscritaOutra). A
natureza assumida vai com o selo de falta. O 4.2 não tem a data de início,
que vai no 4.2A. O quadro 4.4 diz-se uma vez, no primeiro quadro, com a
ligação ao guia (fisco-quadros.js:fiscoMudanca100kmHtml). Os campos têm os
nomes e os grupos do impresso do ano, lidos da versão
(irs-2026.js:colunasNomes, com o nome da coluna da atualização;
fisco-quadros.js:fiscoNomesDoImpresso): os gastos no grupo «Após início do
arrendamento», as obras dos 24 meses no grupo «Com obras de conservação e
manutenção», e, nos contratos começados antes de 2022, a coluna
«Atualização da renda superior a 1,02?», com Sim, Não ou o selo âmbar «por
responder no contrato». O campo das rendas diz o que leva — a caução, os
reembolsos do inquilino, as rendas devolvidas (fisco-quadros.js:fiscoRendasDiz)
—, e as linhas 05 e 02 dizem o que são, à cabeça e no resumo do quadro
(fisco-quadros.js:fiscoPapelTexto). O MOTIVO da taxa diz também «imóvel
reabilitado» e «habitação duradoura (DHD)» (fisco-quadros.js:fiscoTaxaTexto).
Um inquilino sem NIF português que mora fora de Portugal fica com o NIF
vazio e o país, com o selo âmbar do código da tabela X a escolher no Portal
(fisco-quadros.js:fiscoCamposInquilinos): a app não tem a tabela X e não
inventa o código, e o número estrangeiro não é falta
(fisco-resumo.js:fiscoFaltaDoInquilino); sem NIF nem país, é. O cartão do
contrato diz a quota-parte com as casas decimais que tem (50,2 %, e não
50 %: fisco-quadros.js:fiscoPctQuota), os comproprietários fora da app, as
quotas escritas que não somam 100 % e as que mudaram no ano
(fisco-quadros.js:fiscoQuotaNotas). O quadro 5 (a sublocação) tem cartão
próprio, campo a campo pela ordem do impresso, com o rendimento — a renda
recebida menos a paga ao senhorio, sem outros gastos — e o imposto; a
diferença negativa diz «sem rendimento» (fisco-quadros.js:fiscoQuadro5Card); um ano só com ele não é «Sem rendas»,
e o KPI das rendas diz o que se recebeu nele, à parte. O quadro 9 lista os
prédios um a um, com a identificação matricial
(fisco-quadros.js:fiscoMatrizDe: freguesia-tipo-artigo-fração), o campo da
linha, o VPT e o total, e o n.º de cada linha do quadro (9001 a 9020 no
impresso), que a versão escreve em quadros.campos, na chave '9'. As obras dos 24 meses por confirmar aparecem no cartão das
obras, à parte, cada uma por responder ou com o «não» respondido, e o
«Responder», que abre a pergunta do contrato (fisco-quadros.js:fiscoObrasCard).

O quadro 4.3 tem cartão próprio (fisco-quadros.js:fiscoQuadroDhd), com as
colunas e os nomes do impresso, lidos do quadro43 da versão: a escritura,
a caução, a natureza, os moradores, os gastos obrigatórios em três colunas
e a cessação com o motivo (fisco-quadros.js:fiscoCamposDhd); a caução
recebida diz-se e não conta, a prestação anual do 11.º ano é uma linha à
parte, e a regularização de um DHD cessado por acordo diz-se «do quadro
4.3». Só com o 4.3, é ele o primeiro quadro. Os benefícios do quadro 6 têm
um cartão por quadro, como o 6D: cada linha com o campo do 6 e o campo do
4.1 que nele se indica, o que o benefício muda, a lei e o aviso da versão
(fisco-quadros.js:fiscoBeneficiosCard). Com o 6B ou o 6C, o KPI do
rendimento líquido diz o líquido que o imposto conta, e não diz que é a
base do imposto (fisco.js:fiscoKpiLiquidoDoImposto). As rendas de um
imóvel fora de Portugal têm o cartão «Anexo J · quadro 7A» — o código do
rendimento (F01), o país com o código da tabela X, o titular, o líquido e
o imposto pago lá, sem imposto estimado (fisco-quadros.js:fiscoAnexoJCard)
—: em conjunta um cartão por titular, porque o Anexo J é individual, com o
total de cada um e sem total conjunto; os imóveis do mesmo país podem
somar-se numa linha, e o líquido negativo vai a âmbar, a confirmar no
Portal. As da categoria B têm o cartão «Fora do Anexo F · categoria B», com
o total, o anexo, as rendas com a caução contada à parte e os gastos do
imóvel que saíram com elas; o contrato continua com o Modelo 2, sem recibos
de renda — o documento é a fatura da atividade
(fisco-quadros.js:fiscoCategoriaBCard). Nenhuma das duas
entra nos totais nem no imposto, os KPI dizem-nas à parte
(fisco.js:fiscoKpiForaDoF), e um ano só com elas não é «Sem rendas». O
campo da freguesia de uma união extinta em 2025 vai a âmbar, com o artigo
«pode ter mudado», até se confirmar na caderneta atual; fora do formato,
a vermelho (fisco-quadros.js:fiscoCamposMatriz). O KPI das rendas
ilíquidas diz que são a renda do recibo, antes da retenção, da comissão e
de descontos, e que a comissão de uma gestora é um gasto (Outros).
Os cartões abrem
sempre a ficha: a Declaração requer os Contratos e os Movimentos. No fim da
página, um cartão discreto com o aviso aprovado (irs.js:IRS_AVISO,
fisco.js:fiscoAvisoCard) e o botão da folha de cálculo e do PDF. Sem
rendas no ano, o vazio nomeia os contratos em vigor nele sem rendas
registadas (fisco.js:fiscoContratosSemRendas), os que só começam mais à
frente e os de um imóvel lá fora, e diz o que aparece com a primeira renda (a
linha do quadro e o que houver a tratar, como os donos do imóvel); um imóvel
lá fora com um contrato sem rendas no ano tem o cartão do Anexo J a dizê-lo
(fisco.js:fiscoContratosAindaSemRendas). Um ano sem rendas mas com um
contrato no quadro 10, ou com a regularização do n.º 20, não é «Sem rendas»:
a página mostra-se, e o cartão do quadro 10 diz que vai na declaração desse
ano (fisco.js:vFisco). O PDF leva os mesmos
campos e os mesmos números. Não há simulação do englobamento: comparar com
os escalões pedia os outros rendimentos do agregado e não se lia; o guia
explica a escolha, e o imposto à cabeça diz «sem englobamento». «Fora da
declaração» diz-se também quando não há nada fora
(fisco-quadros.js:fisNadaForaCard). O NIF formatado nunca parte entre linhas (o
.u-ws-nowrap; o fmtNIF continua com espaços normais). Um valor que se copia
para o Portal lê-se com o formato da app e copia-se limpo — o NIF com os nove
algarismos, os euros sem milhares nem € —, porque os separadores são do CSS
e o browser não os copia (formato.js:fmtCopiavel). Os valores dos cartões
também se selecionam com o dedo (o .tap da casa traz o user-select:none, e a
página devolve-o aos valores), e um copiar dentro da página limpa um valor
em euros e um NIF da mesma forma, venha de onde vier na página; outro texto
copia como está (formato.js:copiaLimpa, fisco.js:fisCopiaLimpa). O valor de
uma linha não encolhe: quem parte em linhas é o texto ao lado.

«A tratar antes de entregar» (fisco.js:fiscoObrigacoesCard): a linha por baixo
do título diz quantos são por tratar e quantos são só para saber
(fisco.js:fiscoContaAvisos: «Em 2026: 12 por tratar · 3 para saber»), e o
primeiro número é o do selo. O cartão conta os que mostra, sem os fechados; o
PDF conta todos, porque os lista todos. É numerado, e
cada aviso leva o selo do seu nível — vermelho o que falta à AT, âmbar o que
convém tratar, cinzento o que só se diz — e um botão que diz o sítio que
abre ou o que faz (fisco.js:fiscoRotuloDoAviso: «Abrir contrato», «Ver
imóveis», «Marcar como enviado» no do IHRU, «Responder» no do inquilino
empresa e nos que abrem uma pergunta do contrato). Um aviso que se resolve
no próprio sítio leva também o botão que o faz, primeiro: «É só meu» no dos
donos fora da app, «Marcar as N como emitidas» no dos recibos, «É uma
indemnização» no do reembolso do seguro, «Confirmar as N» no das despesas
que a AT não aceita. Um aviso que pergunta diz primeiro porque pergunta e
põe as hipóteses lado a lado, cada uma com o seu botão: o do reembolso do
seguro diz que o imóvel tem seguro de renda, com o prémio pago, ou que a app
não sabe o que o seguro pagou (fisco-avisos.js:fiscoAvTextoDoSeguro), e
depois as rendas que não recebeste (uma indemnização, que se declara) e a
despesa que o seguro pagou (não é rendimento, e abate-se a ela). A segunda
resposta, «Fechar», é secundária e vem a seguir à primária, ou sozinha à
frente quando a primária não cabe (vários reembolsos, uma receita de outra
pessoa); o que abre fica sempre no fim. O nome acessível dela começa pelo
rótulo e diz o que fechar quer dizer («Fechar o aviso: não é uma
indemnização»). O «Fechar» só esconde
(fisco.js:fiscoAvNaoE): a receita fica como está, e a Declaração conta-a como
antes. Esconde os reembolsos que o aviso lista nesse momento, por pessoa,
com uma marca por movimento — um reembolso novo faz o aviso voltar só com
ele —, com «Anular». Os cinzentos sem botão próprio levam também «Fechar»
(fisco.js:fiscoAvJaVi), que os esconde dessa lista, por pessoa, até o texto
mudar: é a mesma palavra nos dois casos, porque para a pessoa é o mesmo gesto.
Os fechados saem da numeração e da
contagem, e uma linha «N avisos fechados» por baixo da lista tem o «Mostrar»
que os devolve (fisco.js:fiscoAvMostrarVistos). O «Fechar» e o «Mostrar» têm
o contorno dos outros botões do cartão (.btn.sm), e nunca o fantasma: sem
fundo nem contorno, com a letra da frase, liam-se como texto solto. O PDF, o
CSV e o texto levam-nos todos. Com vários
movimentos, o botão abre os Movimentos já filtrados pelo ano, o imóvel, a
categoria e o contrato (fisco-avisos.js:fiscoAvToqueMovs), e o do selo abre a
despesa já preenchida, com 10 % da renda e o dia do pagamento
(fisco-avisos.js:fiscoAvNovaDespesaDoSelo). O nível vem do resumo
(fisco-avisos.js:fiscoAvisos, o campo `nivel`), e os números do resumo não mudam
com ele. Um ano antes da primeira versão das regras é vermelho: os números
não servem para a declaração desse ano, e a página, o PDF e o CSV escondem a
taxa e o imposto (o semRegrasDoAno do resumo). As faltas dos contratos (sem início,
sem finalidade — a 07 é assumida) e a fração com mais do que um código são
vermelhas. As rendas depois do termo sem renovação registada dizem o termo
do período que acabou: são vermelhas quando esse período estava num escalão
da duração (a renovação muda a taxa), cinzentas num contrato de habitação
permanente sem redução (só uma renovação de 5 anos ou mais a pode ter), e
nos outros contratos não se dizem (fisco-avisos.js:fiscoAvAnaliseDasRendas).
As rendas de meses depois do dia em que o contrato acabou são âmbar, por
contrato: confirma-se o dia da cessação ou o mês de cada renda
(fisco-avisos.js:fiscoAvDepoisDoFim). Um contrato cujas rendas do ano são
todas de dias em que a pessoa ainda não tinha parte no imóvel (quem o recebeu a
meio do ano) não é um contrato sem rendas: a página vazia e o aviso, cinzento,
dizem quantas são, que não entram no IRS dela e desde que dia a parte começa
(fisco.js:fiscoFraseSemParte, fisco-resumo.js:fiscoSemRendasDoAno). As rendas sem
contrato também são vermelhas, com o valor: declaram-se na mesma. A taxa
escrita que não é a da lei do ano dá um aviso. O fim de cada contrato
diz-se: um terminado sem o dia em que acabou é vermelho quando o termo ainda
não chegou ou não há termo — a app conta-o em vigor —, e âmbar quando o fim
escrito já passou, para o confirmar (fisco-avisos.js:fiscoAvSemCessacao); num
contrato de habitação permanente, o aviso diz que o fim escrito conta como o
prazo, que decide a taxa reduzida. Uma cessação «antes do prazo» com o termo
escrito nesse mesmo dia é vermelha: ou o motivo é o do fim do prazo, ou o
termo é o prazo combinado (fisco-avisos.js:fiscoAvTermoNoFim). São
vermelhos também o motivo em falta de um contrato do quadro 10, dito uma vez
por contrato, e a regularização do art. 72.º n.º 20, com a diferença
estimada sem juros e os anos do período de que a app não tem rendas, que
também se regularizam; os anos sem regras na app ficam por confirmar, fora
da estimativa, com o que dariam pelas regras de 2025. A
comunicação da duração conta por período: por fazer é âmbar, passado o prazo
vermelha, feita depois do prazo âmbar («a resposta é «Não»»); uma data de uma
versão anterior do Rendorium por confirmar pergunta o dia em que se comunicou,
sem afirmar o «Não».
Com a redução já caída pelo n.º 20, os avisos da comunicação são âmbar e não
falam de a perder, e o do 4.2C não diz que a app a conta. O 4.2C em «Não
sei» pede para confirmar, sem tirar a redução. Um inquilino com NIF de
pessoa coletiva num contrato de habitação, por responder se o contrato
identifica pelo nome quem lá mora, é vermelho, e a natureza e a taxa não
mudam; com «Não», a linha já vai como não habitacional e diz-se a cinzento.
A isenção escolhida que não conta diz porquê, e sem
o envio ao IHRU o toque abre a janela de o marcar. Os meses em vigor sem
renda registada, pelo mês a que respeitam, e os contratos em vigor sem renda
nenhuma são âmbar (fisco-avisos.js:fiscoAvCobertura). As rendas com a
etiqueta «Estimativa» são âmbar, por contrato, até se conferirem com os
recibos (fisco-avisos.js:fiscoAvEstimativas), e a renda constante abaixo da
do contrato o ano inteiro, com recibo, pergunta se a renda do contrato está
certa (fisco-avisos.js:fiscoAvRendaConstante). No teste das rendas
moderadas, o que entrou e a renda do contrato de lados diferentes do limite,
e os contratos do mesmo imóvel que juntos passam dele, são âmbar, a
confirmar (fisco-avisos.js:fiscoAvModeradas); com um pagamento de vários
meses num movimento, os avisos dos meses mandam partir o pagamento por mês,
e nunca registar «as outras». Uma linha sem inquilino é vermelha: o 4.1 pede
o NIF dele. O selo pago antes da
celebração não é o do contrato (fisco-avisos.js:fiscoAvSeloDoContrato). A
versão provisória é cinzenta até a entrega abrir, e âmbar daí em diante, com
o dia da revisão. O prejuízo de anos anteriores que o imposto estimado abate
diz-se a âmbar, com o que pode faltar. A conjunta sem o cônjuge escolhido é
vermelha, e diz o que fazer quando não há ninguém para escolher: os imóveis
do cônjuge fora da app inserem-se à mão no Portal, e a casa que é um bem
comum do casal conta-se com o cônjuge escrito como dono fora da app e «Os
bens são comuns do casal» ligado; com essa escolha é cinzenta, com quem conta
como cônjuge em cada imóvel (âmbar com nomes diferentes), e o imóvel com mais
do que um dono fora da app é âmbar
(fisco-avisos.js:fiscoAvConjuntaSemConjuge). O AIMI sem quem o pagou numa casa partilhada e os prédios do
quadro 9 sem a afetação, âmbar. As rendas de cada contrato
conferem-se renda a renda, pelo mês a que respeitam, e nunca pelo total do
ano (fisco-avisos.js:fiscoAvAnaliseDasRendas): a retenção que não bate com a
renda, o inquilino que devia reter e o ano sem retenção, os meses com duas
rendas e as antecipadas por lançar (fisco-avisos.js:fiscoAvAntecipadas).
Dizem sempre «confirma no recibo», porque a app não sabe o que se reteve. As
taxas da retenção vêm da versão (o bloco retencao,
fisco-avisos.js:fiscoAvRetencaoCerta). As rendas de cada contrato leem-se
pelo papel, como no resumo (fisco-avisos.js:fiscoAvRendasDe): as das Rendas
«Fora dos totais» e as de umas Rendas com outro nome contam nos meses, nas
retenções e nas antecipadas, e as «Fora dos totais» dizem-se a cinzento,
porque continuam a declarar-se. A caução e o reembolso do inquilino sem
recibo contam nos recibos por emitir, e o aviso di-lo. As despesas «a confirmar» aparecem uma
por categoria, com o nome e o valor de cada uma. As receitas dos imóveis da
declaração que a app não conta como renda (Outras receitas, Subsídios, as
categorias da pessoa, a sem categoria nem contrato) são âmbar, com o nome e
o valor de cada uma: se são rendimentos do imóvel, declaram-se, com a
categoria Rendas e o contrato; num imóvel com um contrato anterior ao RAU,
o aviso diz que a compensação do IHRU não é rendimento
(fisco-avisos.js:fiscoAvAntesDoRau). As receitas por classificar lançadas
noutra conta da casa dizem quem as lançou, e o toque leva a quem as pode
mudar; as sem imóvel nem categoria são âmbar. O reembolso do seguro é âmbar
e diz sempre as duas hipóteses: abate-se à despesa que reembolsa, ou é a
indemnização (natureza 05), e diz os dois campos que a mudam, a Categoria e
a Subcategoria (a dica da receita também, movimento.js:txDicaDaReceita).
Com um só movimento, que eu possa alterar, leva «É uma indemnização»
(fisco-avisos.js:fiscoAvEIndemnizacao): passa-o à subcategoria da
Indemnização pelo id e, com um contrato para ligar, abre a receita já
mudada no campo Contrato, sem gravar antes do Guardar; sem contrato grava
logo, com Anular. O do condomínio que já abateu é cinzento; o do
Estado, num imóvel com IMI, selo ou taxas nos gastos, abate-se a eles, e o do
IRS não conta. As despesas sem imóvel de quem declara são âmbar; as que
contam com a casa vazia por a coluna ter sido escolhida à mão, cinzentas. As
despesas pagas sem contrato em vigor dizem o nome, o valor, o imóvel e o
intervalo, e as «a confirmar» da casa vazia propõem «Não dedutível» ou a
ligação ao contrato que acabou. A caução devolvida num ano sem rendas do
imóvel é âmbar, com o valor, sem linha
(fisco-avisos.js:fiscoAvCaucoesSemLinha). Os encargos que o contrato põe a
cargo do inquilino e estão nos gastos (sem o IMI), a divisão própria longe
das quotas e a parte arrendada de um imóvel por quartos dizem-se
(fisco-avisos.js:fiscoAvEncargos, fisco-avisos.js:fiscoAvDivisoes,
fisco-avisos.js:fiscoAvParteArrendada). A sublocação sem a parte
subarrendada dita é âmbar. As despesas de uma categoria «Fora dos totais»
que o Anexo F contaria dizem-se a cinzento, com o caminho para as contar. As obras dos 24
meses por responder são âmbar, com o «Responder» na pergunta do contrato;
com «Não», cinzentas. As despesas do seguro multirriscos, do fundo de
reserva, da reparação de eletrodomésticos, do notário e dos registos e da
avaliação, que a AT não aceita, dizem-se a cinzento, com o total e o porquê
de cada uma (fisco-avisos.js:fiscoAvNaoAceites), e «Confirmar as N»
(fisco-avisos.js:fiscoAvConfirmarNaoAceites) escreve em cada uma que eu
possa alterar a coluna «Não dedutível», como escolhê-la na ficha: os gastos
não mudam, o aviso deixa de as listar, e uma nova volta a aparecer. Com
Anular; as de outra pessoa ficam, e diz-se. Um imóvel que conta por
inteiro para um dono só, sem estar confirmado que não há outros donos fora
da app, é âmbar, um aviso por imóvel, e pergunta «há mais donos além de
ti?» — «É só meu» grava a resposta, «Há outros donos» abre a pergunta
(fisco-avisos.js:fiscoAvSoDeUmDono) —, e o de mais do que uma
conta nas mesmas condições também: conta só para os donos da app
(fisco-avisos.js:fiscoAvPartilhadoPorConfirmar). São âmbar também, por
imóvel (fisco-avisos.js:fiscoAvQuotasDasCasas): um dono que saiu no ano, com
o dia e a quota que passou a contar para quem fica (quem sai da app sai da
casa: só se diz); uma divisão de quotas à espera de confirmação; as quotas
escritas que não somam 100 %; e uma casa sem histórico das quotas com
movimentos do ano de quem já não é dono, que pergunta se as quotas foram as
mesmas o ano todo. Os toques abrem as quotas do imóvel
(imovel.js:imvAbrirQuotas, o botão «Indicar as quotas»), menos o da saída e
o da proposta, que abrem a ficha. As quotas que mudaram no ano são
cinzentas; a renda de um mês antes de a quota mudar e o IMI do ano anterior,
que contam pela quota desse mês ou de 31 de dezembro, são âmbar
(fisco-avisos.js:fiscoAvOutraQuota). Os imóveis do exemplo vêm com «Não, mais ninguém» já escolhido
(comproprietariosFora vazio, arranque.js:seed), e o aviso não acende neles.
Com o cônjuge escolhido, um cinzento diz que só entram os imóveis dele
partilhados com esta conta: os outros declaram-se à mão no Portal. O que falta ao
quadro 5 (o NIF e a renda paga ao senhorio, os do inquilino) é vermelho.

«A tratar» pergunta também, sem mexer nos números. Uma renda abaixo da do
contrato com o recibo emitido é âmbar, por contrato: se o recibo foi pela
renda inteira, o quadro vai abaixo dele, o que se descontou regista-se
como despesa, um encargo descontado não se confirma outra vez, e um
pagamento parcial deixa o resto em dívida (fisco-avisos.js:fiscoAvRendasAbaixo).
Uma renda recebida antes do início do contrato pergunta se é deste
(fisco-avisos.js:fiscoAvAntesDoInicio), e as retenções de um inquilino
particular pedem para as confirmar nos recibos
(fisco-avisos.js:fiscoAvRetencoesParticulares). Um benefício do quadro 6
marcado que não conta no ano é âmbar, com o porquê e o que muda — as
rendas a 25 % e não a 5 %, por inteiro e não a 50 %, as obras a 100 % e
não a 110 % —, e nas condições da reabilitação lembra que é a posição mais
recente da AT; o aviso da versão de um benefício que conta é cinzento
(fisco-avisos.js:fiscoAvBeneficios); no ano da conclusão, o do 6A diz que as
rendas de antes não têm os 5 %. Uma isenção do quadro 6D que conta dá um
cinzento por contrato, para se confirmar que o contrato está mesmo no
programa. O código da freguesia fora do formato da AT é vermelho, e o de uma
união desagregada em 2025 também, nas declarações de 2025 em diante, com as
repostas pelo código e pelo nome e o «Corrigir o código»: deixou de existir
na matriz, e a marca «Confirmei na caderneta» não o cala
(fisco-avisos.js:fiscoAvFreguesias). O que sai do Anexo F — o imóvel lá
fora para o quadro 7A do Anexo J, a categoria B para o Anexo B ou C — só se
diz, a cinzento; sem o código do país da tabela X, é falta
(fisco-avisos.js:fiscoAvForaDoAnexoF). Num direito real de habitação
duradoura, sem o valor da caução ou, acabado no ano, sem o motivo, é
falta; acabado no ano com caução, um âmbar diz que a parte que o
proprietário fica por incumprimento do morador se declara à mão no 4.3,
com a natureza 03, porque a app não a sabe; a caução recebida diz-se a
cinzento, porque não é rendimento (fisco-avisos.js:fiscoAvDhd).

As despesas do Splitwise importadas com o valor já cortado pela quota
repõem-se num toque, «Repor o total» (fisco-avisos.js:fiscoAvReporSplitwise):
o valor passa a custo total pela quota de hoje no imóvel, com a lista a
confirmar e o «Anular», e a despesa ganha uma chave
(fisco-avisos.js:fiscoAvChaveSplitwise), que a reimportação reconhece. As
que têm outra igual no mesmo imóvel (a mesma data e descrição) não se
repõem: o aviso diz para apagar a que está a mais
(fisco-avisos.js:fiscoAvSplitwise). Sem avisos, «A tratar» diz
«Não encontrámos nada em falta nos dados que registaste», e nunca que não
falta nada. Os recibos por emitir marcam-se no próprio aviso, com
confirmação e Anular (fisco-avisos.js:fiscoAvMarcarRecibos); a dispensa dos
recibos lê-se do ano da Declaração, e o Modelo 44 só aparece com contratos
que pedem recibo. Os prazos da AT
estão na própria página, só quando há algum (fisco.js:fisPrazosCard): os de prazos.js:prazosAtivos
do Modelo 2, da cessação, dos recibos, da entrega, de fevereiro, do IHRU, do
Modelo 44 e do registo dos elementos mínimos, os cinco primeiros, com o selo
da urgência da linguagem («Passou há N dias» e «Faltam N dias» até sete a
vermelho, até trinta a âmbar, o resto cinzento; «Sem prazo» a cinzento no
aviso sem data, pelo prazos.js:pzQuando e o prazos.js:pzSelo), e nada antes
de o estado chegar (espera.js:sabemosOEstado). Um prazo que se marca no
próprio aviso leva o botão dele e o que abre a ficha por baixo do texto, e a
linha deixa de se tocar inteira; no «Pede atenção» do sino é igual, com os
botões por baixo do prazo (notificacoes.js:atencaoCorpo).

Os números seguem a regra de caixa da lei. Uma renda conta no ano em que se
recebe, mesmo que respeite a outro, e a parte de anos anteriores fica
apontada para o quadro 8 (fisco-quadros.js:fiscoAnosAnterioresCard), com o
8B e o prazo das declarações de substituição (30 dias depois do fim da
entrega). Um gasto conta
no ano em que se pagou, e só se o imóvel tinha um contrato em vigor nesse
dia — o condomínio de um mês com a casa vazia não é gasto de arrendamento;
o IMI e o selo contam no ano em que o imóvel deu rendas
(fisco-resumo.js:FISCO_SEM_PERIODO). O período arrendado vai do início ao
dia em que o contrato acabou (fisco-resumo.js:fiscoFimDaVida: a cessação,
nunca o termo; num terminado sem ela, o c.end), e um contrato que continua
depois do termo continua em vigor, também com as renovações escritas no
bloco (fisco-resumo.js:fiscoHaviaContrato). A coluna escolhida à mão manda
sobre o período arrendado quando a categoria já decidia uma coluna: a pessoa
decidiu, e os que contam só por essa escolha, com a casa vazia, o resumo
lista-os à parte (foraPorEscolha). Numa categoria «a confirmar», escolher a
coluna só classifica a despesa, e ela só conta com a casa vazia se estiver
ligada a um contrato do imóvel (fisco-resumo.js:fiscoFuraPeriodo). As
despesas que ficam fora dizem-se uma a uma, com o intervalo sem contrato
(fisco-resumo.js:fiscoIntervaloSemContrato). A ficha e a dica da despesa
dizem o que a Declaração faz com ela, pela mesma regra do resumo
(fisco-resumo.js:fiscoDespesaNaDeclaracao).

A Declaração escolhe as receitas pelo papel (irs-papeis.js:irsReceitaDe,
pelo id fixo das categorias; fisco-resumo.js:fiscoPapelDe): renomear as
Rendas ou pô-las «Fora dos totais» não as tira do Anexo F, e o resumo conta
as que entraram assim (rendasForaDosTotais). Na linha das rendas de um
contrato entram a renda, a caução — renda do ano em que se recebe, com o
recibo e a retenção — e o reembolso do inquilino, e o do condomínio com
contrato; a linha diz cada parte (caucao, reembolsos, devolucoes). O
reembolso do condomínio sem contrato abate ao condomínio do imóvel; o do
seguro e o do Estado num imóvel (um IMI, um selo ou uma taxa devolvidos)
listam-se com o tipo (reembolsosGasto), o do seguro à parte quando o imóvel
tem seguro de renda, pago no ano ou no anterior
(fisco-resumo.js:fiscoEhSeguroDeRenda); o do Estado sem imóvel é o do IRS e
fica fora. A devolução de uma renda abate às rendas da linha do
contrato, tira o recibo da renda de igual valor e nunca é gasto, nem com uma
coluna escolhida à mão (fisco-resumo.js:fiscoAbateDevolucao); a devolução da
caução é gasto (Outros) do ano em que se devolve, sem a regra do período;
num ano em que o imóvel não deu rendas não cria linha (as instruções mandam
não referir prédios sem rendimento) e fica apontada com o valor
(caucoesSemLinha). A indemnização que compensa rendas (natureza 05) vai a
uma linha à parte do mesmo contrato, no 4.1, à taxa base da finalidade, sem
redução nem isenção; as outras receitas prediais (02) também, mas a 28 %
(não são arrendamento habitacional), com recibo, e a linha leva o NIF de quem
paga e o n.º da cedência (fisco-resumo.js:fiscoLinhaDaReceita,
fisco-resumo.js:fiscoPagadorDe); uma 02 sem contrato de arrendamento tem
linha própria no imóvel (fisco-resumo.js:fiscoLinhaDaCedencia). As receitas
que a Declaração não sabe arrumar — Outras receitas, Subsídios, as
categorias da pessoa, a sem categoria nem contrato num imóvel da declaração,
e a sem imóvel nem categoria de quem tem contratos vivos — ficam por
classificar (porClassificar), e as despesas dedutíveis sem imóvel nenhum de
quem declara ficam à parte (semImovel), em vez de contarem ou desaparecerem.
Um imóvel vendido fica nas Declarações dos anos em que foi da pessoa e entra
também na do ano seguinte à venda quando nele se receberam rendas dele ou se
devolveu a caução, com a quota do dia da venda; só isso conta
(fisco-resumo.js:fiscoVendidosComMovimentos).

Um imóvel que se arrenda e se subarrenda vai ao quadro 5, e não ao 4.1 nem
ao 4.2: a renda recebida, a paga ao senhorio e o NIF dele, sem gastos
(fisco-resumo.js:fiscoQuadro5). A renda paga é a da parte subarrendada (a
ficha pergunta se subarrendas a casa toda ou só uma parte), pelos meses em
que viveu, repartida mês a mês por todos os contratos do imóvel em vigor, na
proporção da renda (fisco-resumo.js:fiscoRendaPagaMensal). A taxa é a do
quadro 5, que vive no motor: 28 % no não habitacional, e na habitação 10 %
quando a renda cabe nas rendas moderadas, testada como nas linhas, senão a
base, sem redução pela duração nem isenção; os 10 % vão marcados por
confirmar pela AT (o moderadaPorConfirmar da entrada; irs.js:irsTaxaDoSubarrendamento),
e a página não o diz. O imposto da diferença
soma ao estimado e as retenções às da página; a diferença negativa não abate
às outras rendas. A ficha, a lista e as análises de um contrato num imóvel
subarrendado mostram essa taxa, sobre a diferença (irs.js:irsSublocacaoMensal). Os consumos («Água, luz e gás») contam em Outros num imóvel
com um contrato em vigor nesse dia que diz que a renda os inclui
(fisco-resumo.js:fiscoConsumosIncluidos); sem ele, ficam a confirmar. A
despesa marcada «É só a minha parte» (a nota própria, em qualquer coluna)
conta inteira, sem quota, para quem a pagou (fisco-resumo.js:fiscoParteDaNota).

Um direito real de habitação duradoura vai ao quadro 4.3, campo 4901…, a
5 %, com a escritura, a caução e a cessação na linha (o l.dhd), e os gastos
pelas colunas do 4.3. A caução inicial não é rendimento: fica fora das
rendas e do recibo, e devolvê-la não é gasto; a prestação anual do 11.º ao
30.º ano, 5 % da caução, é uma linha 02 do 4.3 à taxa base
(fisco-resumo.js:fiscoDhdPrestacaoAnual, fisco-resumo.js:fiscoLinhaDhdCaucao).
Cessado por acordo (o motivo 01 do 4.3), os 5 % caem desde o início: o ano
paga a base e a diferença dos anos anteriores estima-se
(fisco-resumo.js:fiscoRegularizacoes). A parte da caução que o
proprietário fica por incumprimento (natureza 03) a app não a sabe, e não a
conta: «A tratar» di-lo.

Os benefícios do quadro 6 vão na linha que os tem (l.beneficios), que o
quadro 6 identifica pelo campo dela: o 6A só quando um troço com rendas
pagou os 5 %, o 6B com obras dos 24 meses, o 6C com rendas. O imposto
estimado usa-os — as rendas do 6C a 50 %, as obras do 6B a 110 %
(fisco-resumo.js:fiscoLiquidoDoImposto, o liquidoTributavel) —, e o quadro
leva os valores por inteiro.

As rendas de um imóvel fora de Portugal saem do Anexo F para o quadro 7A
do Anexo J (fisco-resumo.js:fiscoAnexoJ): as rendas, os gastos do período
arrendado, o líquido, o país e o código dele, o código do rendimento da
versão (anexoJ) e o imposto pago lá, sem imposto estimado; não entram no
quadro 9, no 10 nem na regularização. As da categoria B também saem, à
parte, e pesam na repartição dos gastos como as de fora da declaração
(fisco-resumo.js:fiscoForaDoAnexoF); a categoria B ganha ao país.

O resumo aponta, sem decidir, o que a pessoa tem de ver: a renda paga antes
do início do contrato, que continua a contar (rendasAntesDoInicio); a renda
abaixo da do contrato num mês com recibo emitido e sem pagamento parcial,
com uma folga da atualização legal por cada ano, para nunca acusar uma
atualização (fisco-resumo.js:fiscoRendasAbaixo,
fisco-resumo.js:FISCO_ATUALIZACAO_MAX); as retenções de um contrato em que
todos os inquilinos com NIF são particulares
(fisco-resumo.js:fiscoRetencoesParticulares); e as despesas do Splitwise
importadas sem chave num imóvel partilhado, com o valor cortado pela quota
(fisco-resumo.js:fiscoSplitwiseCortadas). Aponta também os encargos que um
contrato em vigor põe a cargo do inquilino e foram pagos nos gastos
(encargosDoInquilino), a divisão própria de uma despesa a 20 pontos ou mais
da quota de quem declara (fisco-resumo.js:fiscoDivisaoPropria — a regra
continua a quota), e, nas entradas da categoria B, a parte dos gastos do
imóvel que lhes coube, pelas mesmas regras.

A coluna onde um gasto cai sai de uma regra que se vê e se muda: o mapa
categoria → coluna vive nas Definições, na coluna do Anexo F da tabela das
categorias, por categoria ou por «categoria / subcategoria», e repõe-se num
toque (definicoes.js:vCats, definicoes.js:tabelaDeCategorias). A escolha
feita no próprio movimento manda sobre a regra, e a subcategoria manda sobre
a categoria. O que não tem regra, e o que o mapa diz «a confirmar» (a coluna
'confirmar'), não conta em coluna nenhuma: fica em aConfirmar, com o nome e o
valor, até a pessoa escolher a coluna na despesa (fisco-resumo.js:resumoFiscal;
irs-papeis.js:irsColunaDe), e a despesa diz de onde veio a coluna («sem
regra: escolhe a coluna», «fixo por lei: vai ao quadro 9») em vez de o
esconder num total. O AIMI é sempre não dedutível, à frente da escolha do
movimento e do mapa: vai ao quadro 9. Na dúvida, a app não deduz. A migração
irsMapaV=2 só muda uma chave do mapa cujo valor gravado é ainda o antigo de
origem. A marca irsMapaV=3 põe as obras a confirmar: a categoria «Obras e
benfeitorias» sem subcategoria, a Cozinha, a Casa de banho e a Remodelação
ficam «a confirmar» (reparar ou substituir o que existia é conservação; o
que acrescenta valor não), e a Pintura, a Canalização, a Eletricidade e as
Janelas vão à conservação. Muda só a chave cujo valor gravado é ainda o
antigo de origem (dados.js:IRS_MAPA_MIGRA3); onde a pessoa tinha escolhido
outra coluna para as obras, as quatro subcategorias ficam a seguir a
categoria (dados.js:IRS_MAPA_SEGUE3). Uma subcategoria criada pela pessoa
segue a categoria. A subcategoria decide a coluna nas categorias «a
confirmar» em que alguma subcategoria tem regra própria
(irs-papeis.js:irsSubDecide): aí a opção vazia do formulário é «Escolhe a
subcategoria»; nas outras o campo é «Subcategoria (opcional)», com «Sem
subcategoria».
Numa subcategoria, o valor dados.js:IRS_MAPA_HERDA quer dizer «como a
categoria»: não é coluna, e o irs-papeis.js:irsColunaDe passa à categoria; o
«Como a categoria» das Definições grava-o numa subcategoria com regra de
origem (definicoes.js:setIrsMapa), e o dados.js:fillCats só o aceita numa
subcategoria que existe — apagar a chave deixava a regra de origem voltar.

As obras feitas nos 24 meses antes de um contrato, com a casa vazia, entram
na linha dele no ano em que ele começa, como pedem as instruções, mesmo com a
primeira renda paga antes, na assinatura (fisco-resumo.js:resumoFiscal). Só
quando o ano do início não tem renda nenhuma vão para o primeiro ano com
rendas, para não ficarem em ano nenhum nem em dois; o cartão das obras di-lo.
Só entram com a pergunta do contrato respondida «Sim» (o imóvel esteve só à
espera de inquilino, CIRS art. 41.º n.º 7); por responder ou com «Não»,
ficam por confirmar (obrasPorConfirmar) e não passam a conservação.

O imposto estimado faz-se titular a titular
(fisco-resumo.js:fiscoImpostoPorTitular; CIRS art. 55.º). A perda de um
titular abate só às rendas dele no mesmo ano, repartida pelas linhas
positivas na proporção do líquido, cada parte à taxa da sua linha, e nunca às
do cônjuge. Nenhuma linha tem imposto negativo: a que tem o líquido negativo
fica com o prejuízo. Os totais dos quadros são a soma das linhas
(totais.imposto). O prejuízo dos anos anteriores abate ao imposto estimado,
titular a titular, o mais antigo primeiro, seis anos para trás
(fisco-resumo.js:fiscoReporte; CIRS art. 55.º), sem mudar os totais dos
quadros. O KPI do imposto é o do resumo depois desse abate
(fisco.js:fiscoImpostoDoKpi, o totais.impostoDepoisDoReporte), com a linha
«depois dos prejuízos de anos anteriores: −X € ao rendimento (−Y € de
imposto)», de cada titular em conjunta (fisco.js:fiscoReportePorTitular), e
a explicação diz o imposto das linhas, quanto desce e que pode faltar
informação (imóveis fora da app, anos sem registos, os 36 meses do n.º 8);
sem abate, o porquê diz os anos da janela que não estão na app
(fisco.js:fiscoKpiAnos), e com rendas a 10 %, isentas ou do 6A a 6C, que os
benefícios fiscais caem com dívidas por regularizar
(fisco.js:fiscoKpiBeneficiosEbf). À vista, o imposto diz que usa as taxas do
continente (nos Açores as Finanças aplicam menos 30 %) e o que não estima — as
rendas do Anexo J e da categoria B; sem linhas do Anexo F nem quadro 5, o
valor é «sem estimativa», e num ano sem regras é «—», sem reporte, AIMI nem
regularização;
com o quadro 9, uma linha «depois do adicional ao IMI (AIMI)», nunca mais do que o imposto
depois do reporte; com a regularização do quadro 10, uma linha com ela
somada à parte, «estimativa sem juros» (fisco.js:fiscoRegularizacao). O
que falta pagar conta com os três, e chama-se «falta pagar» no cartão, na
explicação e no PDF; quando as retenções passam o imposto, a explicação diz «o
valor a receber».

Cada renda paga a taxa do troço do mês a que respeita
(fisco-resumo.js:fiscoTrocoDaRenda): com uma renovação a meio do ano o ano
parte-se, e as rendas depois do termo sem a renovação registada pagam a taxa
base. Uma renda de um contrato que não viveu no ano em que se recebe paga as
regras desse ano, com a redução do período a que respeita, e a linha leva a
marca (o semVidaNoAno; a página não a mostra). A linha vai ao 4.2 se algum troço com rendas tem redução, e diz os
troços. O quadro 10 lista os contratos com redução ou isenção que acabaram no
ano, uma entrada por titular, com a matriz, o titular e os inquilinos (NIF ou
país), como as linhas do 4.x (fisco-resumo.js:fiscoCessadosDoAno). O ano de
início do benefício é o do início do período com o regime — o contrato, ou a
renovação em que começou — e vai «a confirmar» quando a app não tem rendas
dele desse ano nem a comunicação da duração desse período feita no prazo
(fisco-resumo.js:fiscoAnoInicioBeneficio). Com o motivo do n.º 20, a redução
do período em que acabou cai: as rendas desse período no ano da cessação já
pagam a taxa da duração decorrida, e a diferença dos anos anteriores
estima-se à parte, sem juros, só com os anos que têm versão das regras; os
anos do período que faltam na app e os anteriores a 2025, por confirmar,
dizem-se à parte (fisco-resumo.js:fiscoRegularizacoes).
Com a redução caída toda (a duração decorrida não chega a escalão), a linha
fica no 4.2 e di-lo (o l.reducaoCaida), até a AT dizer se vai ao 4.1. As
rendas de meses depois do dia em que o contrato acabou e as casas sem quotas
com data que têm movimentos do ano de quem já não é dono apontam-se no
resumo, sem mudar os números (fisco-resumo.js:fiscoRendasDepoisDoFim,
fisco-resumo.js:fiscoQuotasSemHistorico). Os meses
em vigor e os meses com renda de cada linha, e os contratos em vigor sem
renda nenhuma, contam-se no resumo (fisco-resumo.js:fiscoCoberturaDoAno,
fisco-resumo.js:fiscoSemRendasDoAno) para os avisos. Cada linha leva o n.º do campo do seu quadro (4001… no 4.1,
4501… no 4.2), pela ordem da página (fisco-resumo.js:fiscoNumerarCampos). A
finalidade por indicar (a natureza 07 é assumida), o início em falta e mais
do que uma fração no mesmo campo são faltas. O contrato anterior do 4.2B é o
do mesmo quarto, e já acabado.

O contrato em PDF segue a mesma regra de não inventar. Uma frase sem o dado de
que precisa sai, em vez de sair com um espaço em branco ou um valor por
omissão — sem dia de pagamento não há a frase do dia, sem rendas antecipadas
não há a cláusula delas —, e sem início, fim, senhorio ou morada o PDF não se
gera: diz o que falta (contrato-pdf.js:generateContractPdf). A folha que o
antecede diz o mesmo antes de se descarregar: as mesmas recusas, e o que o
modelo deixa de fora por falta de dados (contrato-pdf.js:ctPdfVerificar; ver
«Os Contratos»).

O modelo do PDF segue a finalidade do contrato (contrato-pdf.js:ctPdfModelo). Há
três modelos num XML só: habitação permanente, habitação não permanente e não
habitacional. Os elementos com `modelo="…"` só saem nesses modelos, e os com
`renova="sim|nao"` só saem conforme o prazos.js:pzRenovaSe. A cláusula da
renovação nunca decide por si. O «Celebrado … no dia» escreve a celebração do
bloco fiscal, ou o dia em que se gera, e a renovação e os cinco anos decidem-se
por essa mesma data (contrato-pdf.js:ctPdfCelebracao).

- A habitação não permanente escreve o motivo da transitoriedade
  (fisco.motivoTransitoriedade), que é obrigatório (DL 160/2006, art. 2.º d)):
  sem ele o PDF não se gera e a folha diz porquê.
- O não habitacional escreve a atividade (fisco.atividade), que é opcional: com
  ela, a cláusula do fim diz «ao exercício da atividade de …»; sem ela sai a frase
  do fim não habitacional e a folha avisa, sem impedir (CC art. 1027.º,
  contrato-pdf.js:ctPdfAtividade).
- O não habitacional renova-se por períodos de igual duração ou de cinco anos
  (CC art. 1110.º n.º 3). Os cinco anos sem oposição só saem nos contratos
  celebrados desde 13/02/2019. Com «Não se renova» e menos de cinco anos, a
  folha avisa que a lei se lê de duas maneiras, sem impedir o PDF
  (contrato.js:ctNhNaoRenovaAntesDosCinco).
- Um direito real de habitação duradoura não gera: não é um arrendamento.
- Sem finalidade, sai o modelo de habitação permanente, com um aviso.

A matriz tem uma frase sua, e não depende do registo predial (DL 160/2006, art.
3.º n.º 1 c)); sem ela, a folha avisa com a lei. A declaração de prédio omisso
ainda não se escreve: «Omisso» no campo da matriz chegaria à Declaração do IRS
como artigo (KAN-561).

Num prédio anterior ao RGEU, de 1951, a licença não é exigível: diz-se na
seleção «O prédio é anterior a 1951» da ficha, por baixo da licença
(imovel.js:imvAnterior1951Mudou), ou com «Não exigível» na licença, como antes
dela. Uma licença escrita ganha à seleção. Sem ela
(contrato-pdf.js:ctPdfLicencaNaoExigivel), sai a frase que a lei aceita (art. 5.º
n.º 2), com o documento da data de construção nos Anexos; no não habitacional,
também a autorização prévia da câmara municipal (art. 5.º n.º 4). Os avisos da
folha dizem o que a lei pede, com o artigo, mas não impedem o PDF: a licença, a
matriz, o certificado energético e o CC, o NIF e a morada das partes.

O quadro 6E (o subarrendamento isento, KAN-461) tem o seu cartão
(fisco-quadros.js:fisco6ECard), na ordem do impresso, entre o 6D e o 6F, dentro
do fiscoIsentosCard. O código por conhecer leva o badge amber.

## As regras do IRS têm uma versão por ano
O que muda de ano para ano na lei e no impresso não se escreve no código que
o lê. Cada ano dos rendimentos tem o seu ficheiro, com o nome do ano —
irs-2025.js, irs-2026.js —, que chama irs.js:registarAnoIrs com tudo o que
vale para esses rendimentos: o prazo da entrega, se o Anexo F desse ano já
foi aprovado (irs-2026.js:modelo), as taxas — a da habitação, a do não
habitacional, os regimes da redução pela duração com as datas em que valem e
a das rendas moderadas (irs-2026.js:rendaModerada) —, as colunas de gastos,
os códigos da natureza, os quadros, os códigos e textos das tabelas do
impresso (as naturezas das rendas, o quadro 5, o regime e o motivo do quadro
10 — irs-2026.js:quadro10 —, os nomes das colunas), as isenções com as
condições que o motor confere (irs-2026.js:isencoes: desde, celebradoAte,
ateAno, pede, pedeIhru, finalidade), os benefícios do quadro 6 que não são
isenções, com as condições e a vigência (irs-2026.js:beneficios: os 5 % dos
imóveis reabilitados do 6A, as obras a 110 % das Lojas com História do 6B,
as rendas a 50 % dos rústicos arrendados a entidades de gestão florestal do
6C), o quadro 4.3 do direito real de habitação duradoura
(irs-2026.js:quadro43, com a taxa dele em taxas.dhd e os motivos da
cessação), o quadro e o código do rendimento do Anexo J dos imóveis fora de
Portugal (irs-2026.js:anexoJ), a portaria dos limites do n.º 23 por
intervalo de datas (limiteRendaAlta.portaria), as taxas da retenção na fonte
(o bloco retencao), o IAS do ano (ias), o dia da última revisão (revisto), a
data da comunicação de fevereiro, o que mudou nesse ano e o guia de
preenchimento. Uma versão é dados, nunca código,
e cada dado tem a fonte no cabeçalho do ficheiro.

O nome é o ano dos RENDIMENTOS, não o da entrega: o irs-2026.js é a
declaração que se entrega em 2027. É assim que o Modelo 3 identifica a
declaração, é o ano que a página escolhe e é o ano a que a lei do Orçamento
se aplica; o PDF diz sempre os dois (fisco-pdf.js:fiscoPdfDocumento).

Quem lê é o motor (irs.js:irsAno, irs.js:irsTaxa, irs.js:irsReducao). A taxa
de um contrato num ano sai da versão desse ano, e fica a mais baixa entre a
base, a redução pela duração e a das rendas moderadas. Fora da Declaração
(as projeções, a renda líquida), a escrita no contrato manda sobre todas
(irs.js:taxRateOf). Na Declaração a taxa é sempre a da lei do ano, e a
escrita fica ao lado, em taxaEscrita, para a nota e o aviso
(fisco-resumo.js:fiscoLinhaNova). A redução pela duração é o que manda um
contrato para o quadro 4.2 e o que pede a comunicação de fevereiro
(prazos.js:prazosDe); a taxa das rendas moderadas não pede nenhuma das duas.
A redução só o é quando fica abaixo da taxa base da versão
(taxas.habitacional): um contrato de 2 a 5 anos do regime de 2019 (26 %)
paga os 25 % e não vai ao 4.2 (irs.js:irsReducaoDoPeriodo). A taxa das
rendas moderadas nunca conta como redução. Um direito real de habitação
duradoura paga a taxa dele (5 %) na prestação mensal, sem redução nem a
moderada, e o quadro dele é o 4.3 (quadros.dhd); um imóvel reabilitado com o 6A paga 5 %
quando não é mais do que a outra taxa, também no não habitacional, e fica no
4.1 com o 6A, nunca no 4.2
(irs.js:irsTaxaDoPeriodo). Um benefício só vale com as condições que a
versão lhe escreve, e quando não vale o motor diz porquê
(irs.js:irsBeneficiosAvaliados, irs.js:irsBeneficios); o do 6C guarda a
vigência da lei (vigenteAte) e não vale no ano seguinte se o Orçamento não o
prorrogar. Os códigos da natureza de cada ano leem-se pela versão, guardados
por ano (irs.js:irsNaturezasDoAno), e registar uma versão esvazia o
guardado.

A taxa conta-se período a período, cada renovação a partir da do período
anterior, nos dois regimes (OC 20217/2020; irs.js:irsCadeia), e um ano com
uma renovação a meio, ou com rendas depois do termo sem renovação registada,
parte-se em troços (irs.js:irsSegmentosDoAno). O regime do período inicial
é o da data de celebração (sem ela, o início), e o de uma renovação o do dia
em que começa. A renovação de um contrato do regime de 2019 com redução que
começa no regime de 2023 conta o regime novo desde o início (OC 20268/2024,
ponto 8: 23 % → 13 %; irs.js:irsPassoDaCadeia). No ano da conclusão de uma
reabilitação, os 5 % do 6A só valem nas rendas desde o mês a seguir a ela,
num troço à parte da mesma linha (irs.js:irsInicioDaReabilitacao).

A versão tem também o mínimo de 25 € por retenção na fonte (desde 1/7/2025,
no bloco retencao) e o dia desde o qual os 10 % das rendas moderadas valem
na retenção (moderadaDesde, 25/5/2026).

Um ano sem versão usa a mais recente antes dele, com as datas da AT passadas
para o ano certo, e a página di-lo em vez de fingir (o `exato` do
irs.js:irsAno). O ano novo funciona no dia 1 de janeiro, e a versão dele chega
quando as regras forem conhecidas: o scripts/nova-versao-irs.js copia a
última, passa as datas, marca o modelo como provisório, troca as novidades
por uma frase verdadeira, deixa a data da revisão e o IAS em branco (são do
ano e ninguém os conferiu), pára se os passos tiverem anos escritos e regista
o ficheiro no index.html, no sw.js, no arnês e no MAPA; depois alguém
confirma com o Orçamento, a portaria do Modelo 3 e o ofício-circulado da AT,
e muda o que mudou. Só as datas do ano dos rendimentos andam com a cópia (a
entrega e o 15 de fevereiro); as da lei — o desde de um regime, o
celebradoAte do PAA, os intervalos da portaria do n.º 23 — copiam-se como
estão. Os passos do guia não
escrevem anos — dizem {ano} e {ate} — para a cópia não arrastar anos
velhos; a página já não os mostra (vivem no guia público), mas ficam na
versão como dados. O testes/irs-anos.test.js confere cada
versão, o registo dela e o próprio guião, numa cópia da árvore.

## O que o contrato diz ao IRS para lá das datas
A taxa de um contrato não sai só das datas e da renda: sai também das
respostas que a pessoa dá no bloco fiscal (dados.js:normFisco). A isenção
(`isencao`: PAA, RSAA, programa municipal ou de alojamento estudantil, renda
antiga anterior ao RAU (6H) e ex-alojamento local (6F)) vem antes de tudo —
0 % (irs.js:irsTaxa, irs.js:irsIsencao), na linha do 4.1 e com o quadro dela
(o 6D, o 6F ou o 6H) a apontar para ela; a lista das isenções, com o quadro,
o código e a explicação, é da versão do ano (`isencoes` no irs-2026.js), e o
RSAA não existe antes de 2026. As isenções têm as condições na versão
(desde, celebradoAte, ateAno, finalidade, pede, pedeIhru), e o motor diz qual
falha (irs.js:irsIsencaoMotivo). O formulário oferece só as isenções cujas
datas servem à celebração do contrato (sem ela, ao início), e só às
finalidades dela: o PAA aos celebrados de 01/07/2019 a 31/08/2026, o RSAA
desde 01/09/2026, o ex-alojamento local de 01/01/2023 a 31/12/2024
(contrato.js:ctIsencoesOferecidas); a já escolhida fica à
vista, e a dica diz porque não conta; mudar a data refaz a escolha
(contrato.js:ctIsencoesRefaz). A renda antiga lê as datas só na celebração
escrita (datasPelaCelebracao): com só o início depois de 1990, conta e avisa
(irs.js:irsIsencaoAviso). O RSAA confere o prazo mínimo — 3 anos na
habitação permanente, 3 meses na temporária (prazoMinimo) —, e um contrato
sem termo não chumba. As que pedem uma confirmação trazem a
pergunta dela, em Não sei, Sim, Não, com a lei por baixo: a renda antiga
(6H) pergunta se o contrato é anterior ao RAU e ficou sujeito aos arts. 35.º
ou 36.º do NRAU (nrau3536), o ex-alojamento local (6F) se o imóvel ainda
estava em alojamento local, registado e afeto a esse fim, a 31/12/2022, e o
contrato foi celebrado e registado entre as datas da versão
(alRegistado2022, contrato.js:ctAlPergunta), e o RSAA pede o dia
do envio ao IHRU, o mesmo campo do «Marcar como enviado»
(contrato.js:ctIhruDica, contrato.js:ctFiscoErro). Sem a confirmação, a
isenção não conta, e a ficha di-lo com «Responder», que abre o formulário
na pergunta (contrato.js:ctIsencaoNaoContaDaFicha,
contrato.js:ctIrParaPergunta). Num contrato celebrado desde 2024, a renda acima de
150 % do limite do concelho faz perder a redução pela duração (CIRS art. 72.º
n.º 23) e a renda pelo menos 5 % abaixo da do contrato anterior dá mais 5
pontos no período inicial (n.º 24); os números vivem na versão
(`taxas.limiteRendaAlta` e `taxas.bonusRendaMenor`), o motor só os lê
(irs.js:irsReducao), e o formulário só pergunta quando a resposta conta
(contrato.js:ctN23Visivel). A app não tem as tabelas dos limites por
concelho: pergunta, e por indicar conta-se a redução. O limite das rendas
moderadas testa-se com o que se recebeu: as receitas do contrato no ano com
o papel de renda (irs-papeis.js:irsReceitaDe: também as das Rendas «Fora dos
totais» e o reembolso do inquilino), por mês a que respeitam, a dividir pelos
meses decorridos com o contrato em vigor (irs.js:irsMesesDecorridos — até ao
mês de hoje, mais os que já têm renda), mais o que o inquilino paga à parte
por móveis e serviços (extrasMensais); sem rendas ou sem meses no ano, a
renda do contrato (irs.js:irsRendaMensalDoTeste). Quando o que entrou e a
renda do contrato ficam de lados diferentes do limite, a Declaração avisa, e
um pagamento de vários meses num movimento não pede as rendas «em falta»
(irs.js:irsTesteModerada). Os quartos da mesma fração testam-se contrato a
contrato, e a Declaração avisa quando juntos passam o limite
(irs.js:irsModeradaPorFracao). A caução, a
indemnização e as outras receitas prediais não contam para o limite: a
caução continua a ser renda do ano em que se recebe no resumo, e só fica fora
da média.

O bloco fiscal é um caminho linear: cada pergunta só aparece quando a
anterior a faz contar. O estado perante a AT responde a «Já o comunicaste às
Finanças?» — Ainda não (as rendas contam, e o prazo do Modelo 2 avisa, no
passado quando já passou), Sim, tem n.º, Não vou declarar (que diz que o
Modelo 2 é do Imposto do Selo e a escolha só diz respeito ao IRS); num imóvel
fora de Portugal, «Vais declarar estas rendas no IRS?»
(contrato.js:ctSegmentoAt, contrato.js:ctPorIndicarDica). Num declarado
ficam à vista o n.º, a finalidade e a data de celebração — um campo de data
sempre à vista, e não um interruptor: num contrato novo vem com hoje, num que
já existe e não a tem vem com o início (contrato.js:ctCelebracaoNoCampo,
contrato.js:ctNovo), e o dia do início grava-se em branco, que quer dizer o
mesmo (contrato.js:ctCelebracaoDoCampo, contrato.js:ctCelebracaoOutra) — um
contrato antigo aberto e gravado sem mexer não muda de regime. A data que
veio do início segue-o quando o início muda (contrato.js:ctInicioMudou) até
ser escrita à mão (contrato.js:ctCelebracaoMudou); uma assinatura depois do
início diz-se por baixo, na cor de aviso (contrato.js:ctCelebracaoCaso) —
num contrato antigo registado agora, o hoje que o campo traz não é o dia em
que assinaram —; e, nos contratos de habitação
dos anos das rendas moderadas, seja qual for a renda, «O inquilino paga à
parte móveis, equipamentos ou serviços?», que abre o valor
(contrato.js:ctExtrasVisivel, contrato.js:ctExtrasDica: os móveis e
equipamentos ligados ao imóvel com carácter de permanência e os serviços que
o valorizam, mesmo num contrato separado, DL 97/2026, art. 3.º), que entra
na estimativa ao vivo. A isenção e a categoria B vivem atrás de «Este
contrato tem alguma particularidade fiscal?», aberta quando já têm valor
(contrato.js:ctParticularidadeTem); a isenção só se oferece às finalidades
dela (contrato.js:ctIsencaoVisivel). Só quando contam: o inquilino empresa,
a gestão florestal e o arrendamento rural (num rústico ou já marcados), a
renda acima do limite (n.º 23, contrato.js:ctN23Visivel, com as portarias do
ano e as datas: contrato.js:ctN23Dica) e a renda do contrato anterior (n.º
24, com a sua data: contrato.js:ctN24Visivel), as obras antes do início, a
renda de 2023 e as renovações (contrato.js:ctRenovacoesVisivel: com
renovações, o fim passado ou o início antes do ano anterior). Uma caixa
fechada pela sua pergunta grava-se em branco (contrato.js:ctAberto): nada
conta escondido. A categoria B e a isenção guardadas num contrato que não
está declarado continuam à vista, para se trocarem, porque o motor as conta.
O campo do imposto só aparece sem estimativa, com uma taxa escrita ou depois
de «Escrever outra taxa» (contrato.js:ctTaxaVisivel); a caixa da renda
líquida diz a estimada, e a dica diz só a taxa do ano em branco e que na
Declaração conta sempre a da lei (contrato.js:ctTaxaDica). O «Renovável» não
existe: nada no IRS o lê. Com obras de conservação pagas nos 24 meses antes do início, se o
imóvel esteve só à espera de inquilino (obrasSemOutroUso,
contrato.js:ctObrasAntes, contrato.js:ctObrasPergunta) — também no primeiro
contrato do imóvel, só num declarado e com a Declaração ligada, e em «Não
sei» as obras ficam fora do Anexo F; e, nos começados antes de 2022, se a
renda de 2023 subiu mais de 2 % (atualizacao2023,
contrato.js:ctAtualizacao2023Visivel). A taxa escrita no contrato serve só
para a renda líquida: quando não é a da lei do ano, uma linha por baixo do
campo di-lo enquanto se escreve (contrato.js:ctTaxaEscritaAviso). O «?» da
celebração diz para que serve — o regime da redução e o 4.2C — e que no
Anexo F vai a data de início (contrato.js:ctCelebracaoDica). Num contrato
começado antes de 1 de abril de 2015, o formulário e a ficha não falam de
Modelo 2: o n.º vem do registo dos elementos mínimos
(contrato.js:ctAntesDoModelo2, contrato.js:ctNumeroDica,
contrato.js:ctPorIndicarDica). O liveNet mostra e esconde cada pergunta
quando a data ou a isenção mudam.

Cada pergunta do bloco fiscal que tem explicação leva um «?» ao lado do
rótulo: a lei, o que é e onde vai no Anexo F abrem numa janela por cima do
«Editar contrato», só de leitura, com o nome curto da pergunta no título e um
«Fechar» (contrato.js:CT_AJUDAS, contrato.js:ctExplicar, pelo empilhar do
componentes.js:openModal — o formulário fica por baixo, inerte, com o que
está escrito e a posição onde estava). O texto lê-se no toque, do contrato
como está escrito (contrato.js:ctEmEdicao, contrato.js:ctAjudaTexto), e não
do primeiro desenho. Por baixo da pergunta fica só a frase curta do caso
deste contrato, quando a há, e o liveNet reescreve-a (contrato.js:ctCasoHtml):
o prazo do Modelo 2 em «Ainda não» (contrato.js:ctPorIndicarCaso), o contrato
de antes de abril de 2015 no n.º (contrato.js:ctNumeroCaso), a celebração
depois do início, a isenção que não conta (contrato.js:ctIsencaoCaso), a
gestão florestal que não conta (contrato.js:ctEgfCaso), o que fica de fora em
«Não vou declarar» (contrato.js:ctNaoDeclaradoCaso) e a taxa reduzida com o
quadro 4.2 (contrato.js:ctReduzidaCaso). Um «Em branco: …» fica à vista, como
a regra dos formulários pede (a renda do contrato anterior, o imposto pago lá
fora). O «?» da finalidade só existe no DHD; o do segmentado explica a
resposta escolhida, menos o «Sim, tem n.º» de cá, que se explica pergunta a
pergunta. Os encargos do inquilino e o imposto vivem fora do bloco fiscal e
ficam com as dicas deles.

Ao guardar um contrato novo, ou com as rendas antecipadas ou a caução
mudadas, a app propõe registar o que se pagou na assinatura
(contrato.js:ctAntecipadasProposta): um interruptor por renda antecipada e
pela caução, todos ligados, e «Pago a» com o dia da celebração (sem ela, o
início, ou hoje num contrato por começar; nunca depois de hoje). «Registar»
cria as receitas com esse dia, o mês de cada renda no «Mês a que respeita» e
a categoria pelo id do IRS, com «Anular» (contrato.js:ctAntecipadasOk, contrato.js:ctCatDoId). Não propõe
um mês que já tem renda, uma caução já registada, nem a caução sem a
subcategoria dela na conta (contrato.js:ctAntecipadasPorRegistar).

Uma renovação regista-se, não se escreve por cima: o «Renovar…» da ficha
(contrato.js:ctRenovar) e a pergunta do formulário quando o fim anda para a
frente (contrato.js:ctFimPergunta) juntam a renovação ao histórico e levam o
fim do contrato com ela; o período inicial acaba na véspera da primeira
renovação (irs.js:irsPeriodos), para o escalão de cada período ser o dele.
O «Renovar…» propõe o fim com a duração do período que acaba, mas nunca abaixo
da renovação automática da lei na falta de estipulação: três anos na habitação
permanente ou por indicar (Código Civil, art. 1096.º n.º 1) e cinco no não
habitacional (art. 1110.º n.º 3), e a frase por baixo da data di-lo
(contrato.js:ctRenovacaoMinima, contrato.js:ctRenovacaoDica). Repete a duração,
sem mínimo, na habitação não permanente e no DHD (sem renovação automática, art.
1096.º n.º 2), no contrato que diz que não se renova (fisco.renovavel false), num
imóvel fora de Portugal e num contrato celebrado antes de 13 de fevereiro de 2019
(contrato.js:CT_LEI_13_2019).
O termo do contrato (c.end) é sempre o estipulado e decide o escalão; o dia
em que o contrato acabou mesmo vive em fisco.cessacao (irs.js:irsFimReal).
Uma renovação escrita à mão que passa o fim leva o fim com ela ao gravar
(contrato.js:ctFimPelasRenovacoes). Encurtar à mão o fim de um contrato que
teve redução pergunta se é uma correção ou se acabou antes do prazo
(contrato.js:ctFimCurtoPergunta): na correção grava-se o fim escrito; no
outro caso o termo fica e o dia escrito vai à cessação, pela folha do
«Terminar».

Com um inquilino de NIF coletivo num contrato de habitação, o formulário
pergunta se o contrato identifica pelo nome quem lá mora (Não sei, Sim, Não
em fisco.empresaMorador; contrato.js:ctEmpresaVisivel; lido pelo
irs.js:irsEmpresaMorador, com um empresaHabitacao «Sim» antigo a contar como
«Sim» e um «Não» antigo como por responder). A proibição de sublocar não é
condição. Com «Não», a Declaração trata o contrato como não habitacional
(irs.js:irsFinalidade): natureza 06, 28 %, no 4.1, sem a redução pela
duração, sem os 10 % e sem as isenções da habitação, e a ficha di-lo. A
pergunta só se vê quando se aplica, e o valor guardado não se perde quando
se esconde; o aviso da Declaração abre-a no formulário
(contrato.js:ctResponderEmpresa).

A finalidade inclui o direito real de habitação duradoura
(dados.js:FISCO_FINALIDADES_TODAS): escolhida, a dica diz que vai ao quadro
4.3 a 5 % na prestação mensal, que a escritura é o início do contrato e que
a caução é a do contrato (contrato.js:ctFinalidadeDica), e a ficha diz o
4.3 (contrato.js:ctQuadroDaFicha). Nenhum aviso pergunta se um contrato sem
termo é um DHD. Terminar um DHD pede os motivos do quadro 4.3 da versão
(quadro43.motivos), e as frases dizem esse quadro
(contrato.js:ctQuadroDaCessacao); por acordo das partes, a folha diz que a
taxa reduzida cai desde o início (contrato.js:ctCessacaoAviso). A caução de
um DHD não pede recibo nem conta para a entrega (prazos.js:pzCaucaoDoDhd).

As rendas tributadas na categoria B marcam-se com «Tens atividade aberta
com estas rendas na categoria B?» (fisco.categoriaB,
contrato.js:ctCategoriaBCampo, contrato.js:ctCategoriaBDica): saem do Anexo F
para o Anexo B ou C, o estado não muda, e o contrato continua com o Modelo
2, sem os recibos de renda eletrónicos — o documento é a fatura, a
fatura-recibo ou o recibo da atividade (Portaria 98-A/2015, art. 5.º n.º 1;
contrato.js:ctCategoriaBDocumento) —, nem a comunicação de fevereiro nem a
da cessação (prazos.js:pzCategoriaB). Ligada, vê-se em qualquer estado e
num imóvel fora de Portugal, e conta como no resumo: em qualquer estado
menos o não declarado, antes do país (irs.js:irsSemEstimativa). Num prédio
rústico em Portugal, o contrato pergunta se é um arrendamento rural
(agrícola, florestal ou de campanha; fisco.arrendamentoRural,
contrato.js:ctRuralVisivel): as rendas dele não pedem recibo, e um contrato
urbano ao lado continua a pedi-lo; o Modelo 44 delas é uma opção
(prazos.js:pzArrendamentoRural). Que rendas pedem o recibo diz-o uma regra
só, para os prazos, a Declaração, o Confirmar da renda e o movimento
(prazos.js:pzPedeRecibo). Num prédio rústico em Portugal, ou sempre que já
está ligada, o contrato pergunta se está arrendado a uma entidade de gestão
florestal (fisco.egf, quadro 6C, contrato.js:ctEgfCampo), e a dica diz
porque não conta quando não conta (contrato.js:ctEgfDica, pelo
irs.js:irsBeneficiosAvaliados). A dica sem
isenção diz que um imóvel reabilitado não é isenção: marca-se na ficha do
imóvel (quadro 6A).

Num imóvel fora de Portugal (prazos.js:pzForaDePortugal), o bloco do
declarado pede só o que o Anexo J precisa: o imposto pago lá, um campo por
ano (contrato.js:ctImpostoEstrangeiroCampos), e a pergunta das obras. Não há
estimativa do imposto, nem Modelo 2, recibos ou prazos da AT; a ficha, os
valores e a dica do imposto dizem porquê (contrato.js:ctSemEstimativa, que
repete a regra do irs.js:irsSemEstimativa; contrato.js:ctSemEstimativaTexto,
contrato.js:ctTaxaDica). As rendas da categoria B também não têm estimativa:
a taxa depende do regime da atividade, e nunca recebem 28 %. A lista dos
contratos, a Avaliação e as Projeções mostram «—» e dizem quantos contratos
ficaram de fora (irs.js:irsTaxaParaMostrar, irs.js:irsLiquidaParaMostrar,
avaliacao.js:avaSemEstimativaTexto). Os prazos do Código Civil — a oposição à renovação, o fim, o
aumento da renda — não aparecem num imóvel fora de Portugal: o arrendamento
segue a lei do país do imóvel, salvo escolha das partes (Regulamento Roma I,
art. 4.º n.º 1 c)), e a ficha e o formulário dizem-no
(prazos.js:PZ_LEI_DO_PAIS, contrato.js:ctTopoDaFicha,
contrato.js:ctFraseDoPrazo). A entrega do IRS diz os anexos das rendas do
ano: o F, o B (ou C) das da categoria B e o J dos imóveis lá fora
(prazos.js:prazosDe).

Os encargos a cargo do inquilino abrem com «O inquilino paga algum encargo
do imóvel?» (contrato.js:ctEncargosCampos), de dados.js:ENCARGOS_DO_INQUILINO:
os que a ficha do imóvel tem com valor (os três quando não tem nenhum) e
«Outro encargo», gravados pela ordem da constante, e os consumos numa escolha
só — o inquilino paga-os à parte (o encargo 'consumos'), incluídos na renda
(o campo 30 do Modelo 2, consumosIncluidos) ou não se aplica —, que nunca
grava os dois (contrato.js:ctConsumosValor); a ficha diz quais
(contrato.js:ctEncargosNomes). Enquanto o contrato está em
vigor, os planeados do IMI e do condomínio do imóvel e o do seguro da ficha
dele ficam suspensos (ver «A renda planeada e as rendas já lançadas»); a
água, a luz e o gás e um seguro adicionado à mão não se reconhecem e
continuam a pedir-se, e a dica di-lo.

Os avisos da AT calam-se quando a coisa está feita, e não só silenciados: a
comunicação da duração de cada período (o contrato e cada renovação), que
vale em todos os anos dele (irs.js:irsComunicacaoDoAno), marca-se na ficha
(contrato.js:ctMarcarComunicada, irs.js:irsComunicado) ou no próprio aviso
(prazos.js:pzMarcarComunicada), pela chave do ano do início do período, com
a marca comunicacoesV=2 no mesmo gesto, e o prazo desaparece. Um contrato sem
a marca passa as chaves antigas uma vez (dados.js:migrarComunicacoes): só uma
data até ao prazo do período passa a dia da comunicação; uma depois do prazo
fica por confirmar (fisco.comunicacoesPorConfirmar, que só existe com
perguntas por responder), porque a marca anual de uma versão anterior não diz quando
se comunicou a duração. A ficha pergunta então se se comunicou até ao prazo,
com essa data como sugestão — «Comuniquei a …», «Noutro dia» ou «Não
comuniquei» (contrato.js:ctResolverComunicacao, dados.js:resolverComunicacao)
—, e um dia escrito responde à pergunta. A
janela de marcar não propõe dia nenhum: a pessoa escreve o dia em que
comunicou. Depois do prazo grava-se na mesma, e a janela, a ficha e o aviso
dizem que no 4.2A a resposta é «Não» (contrato.js:ctComDiaMudou). O aviso
nasce no ano seguinte ao início de cada período com redução, haja ou não
rendas, e fica depois do dia até se marcar; um período que acabou antes do
ano anterior já não avisa. No ano seguinte à cessação de um contrato com
redução, o aviso de fevereiro pede a data e o motivo da cessação. A cessação
comunica-se só quando o contrato acabou mesmo, até ao fim do mês seguinte ao
dia em que acabou (prazos.js:pzDiaDaCessacao): um contrato ativo com o termo
passado renovou-se e tem só o aviso do fim. O aviso da cessação só nasce de
uma cessação do ano de hoje ou do anterior, venha do dia do «Terminar» ou do
fim de um contrato terminado de antes (prazos.js:pzCessacaoRecente); a ficha
de um terminado de antes diz, sem alarme, que a cessação se comunica e que,
se nunca se comunicou, ainda se deve fazer. Um contrato de antes de 1 de
abril de 2015 não tem Modelo 2: um aviso sem data («Sem prazo»,
prazos.js:pzQuando) pede o registo dos elementos mínimos e o n.º. O recibo
eletrónico passa-se quando se recebe: o aviso nasce no dia da renda, da
caução, do reembolso do inquilino ou das outras receitas prediais da
cedência de uso (as receitas que o pedem pelo papel,
irs-papeis.js:irsReceitaDe, prazos.js:PZ_PAPEIS_RECIBO; a indemnização não),
e marca-se como emitido no próprio aviso, num toque e com o Anular, a quem
pode alterar o movimento (prazos.js:pzMarcarRecibos). O recibo eletrónico de uma
renda marca-se no formulário dela,
numa linha de interruptor que se toca inteira, num cartão com borda que passa
a cobalto ligado (movimento.js:txReciboLinha), ou no próprio Confirmar do
planeado da renda, com o segundo botão «Confirmar e emiti o recibo»
(planeados.js:recConfirmarComRecibo), que só aparece onde a renda o pede e
sem a dispensa do ano (planeados.js:recPedeRecibo) — nunca num modelo nem num
planeado: marca-se na renda que o Confirmar cria. A ficha do movimento diz
«Recibo eletrónico», emitido ou por emitir, nas receitas que pedem recibo
(movimento.js:txPedeRecibo, pelo prazos.js:pzPedeRecibo). A dispensa do recibo eletrónico de cada
ano (irs-papeis.js:irsSituacao) troca os avisos de recibos desse ano pelo
Modelo 44 (prazos.js:prazosDe), só quando nesse ano houve rendas que pediam
recibo. Os avisos da cessação de um contrato que vai ao quadro 10 dizem que
comunicá-la à AT não o dispensa (prazos.js:pzQuadro10Frase). O RSAA traz o envio ao IHRU até 15 de
janeiro do ano seguinte à celebração, que se marca com o dia no próprio aviso
(prazos.js:pzMarcarIhru) e fica depois do prazo até se marcar. A oposição à
renovação conta a antecedência pela duração do período que acaba no termo —
240, 120, 60 dias ou um terço — e diz quando a primeira renovação só deixa
de valer três anos depois da celebração (prazos.js:pzOposicao). A
atualização legal da renda não se comunica; só o aumento combinado (Modelo
2, com selo).

## A Declaração sabe a tua situação
O que só o senhorio sabe vive nas definições, em `db.settings.irs.porAno`,
ano a ano, e muda-se em «A tua situação fiscal em AAAA»
(fisco.js:fiscoSituacaoCard, a prancheta M-SituacaoFiscal), o primeiro
cartão da página, antes dos números, porque decide o que entra neles.
Fechado, o cartão diz numa ou duas linhas o que está escolhido («Declaração
em separado, és o titular A · passas recibos eletrónicos»,
fisco.js:fiscoSituacaoResumo) e, por baixo, «Mudar a situação fiscal»
(fisco.js:fiscoSitMudar), que aberto diz «Fechar» — nunca um «Mudar»
sozinho no canto. Porque importa (o que entra no Anexo F e o imposto
estimado; a dispensa muda o que fica a tratar, fisco.js:fiscoSituacaoPorque)
vive atrás de um «?» ao lado do título, e, aberto, cada escolha tem o seu
«?» (fisco.js:fisAjudaBtn), que abre uma janela só de leitura
(fisco.js:fisExplicar), com o mesmo desenho que os «?» do contrato. À vista
ficam só as frases curtas do caso de agora. Abre sozinho quando há uma escolha por fazer (a
conjunta sem cônjuge, havendo quem). Aberto, é um cartão de linhas que gravam ao mexer, no
ano da página (fisco.js:fiscoSetSituacao) — a tributação conjunta e a
dispensa dos recibos eletrónicos em interruptores (role=switch); com a
conjunta, o cônjuge, um proprietário escolhido numa lista
(fisco.js:fiscoCandidatosConjuge), e a minha letra no Rosto num segmentado
A/B, ficando o cônjuge com a outra. As letras são só a posição no Rosto e não
decidem que rendas entram. A primeira escrita de um ano copia o que ele
herdava (irs-papeis.js:irsSituacao), sem o AIMI; os campos de topo antigos
nunca se escrevem, e mudar um ano não muda os anteriores. Com a conjunta, uma
nota diz que só entram os imóveis do cônjuge que estão nesta app, ou que sem
cônjuge escolhido entram só as minhas rendas e os imóveis só do cônjuge se
inserem à mão no Portal das Finanças. Em conjunta sem cônjuge com conta
escolhido — o casal em que só um usa a app —, o cartão tem «Os bens são
comuns do casal» (fisco.js:fiscoBensComunsHtml, porAno[AAAA].bensComuns,
herdado como a conjunta): num imóvel com um só dono fora da app, esse dono é
o cônjuge, e a parte dele vai numa linha do titular dele
(fisco-titulares.js:fiscoQuotaDoConjugeFora); com dois ou mais donos de
fora, a app não adivinha e diz-o; sem nenhum, a linha fica inteira na minha
letra. A dispensa diz o limite com o
IAS do ano anterior, da versão das regras (fisco.js:fiscoLimiteDispensa), e
quem tem dispensa diz-se no «?» dela, com o arrendamento rural à parte: marca-se no
contrato, não dispensa os outros contratos, e o Modelo 44 dessas rendas é
opcional. A categoria B diz-se no contrato e no cartão dela, não aqui.
Uma situação herdada diz de que ano vem. A linha de um interruptor é o
<label> dele, e toca-se inteira (60px), e não só no botão de 28px: <label class="fis-linha
fis-linha-toque">, com hover e premido próprios e o peso normal, que o label
da casa é a 600 (estilos.css:.fis-linha-toque). Dentro do <label> o texto vai
em <span>, nunca em <p>. Gravar não tira o foco (ver «Padrões de página»).
As Definições têm uma linha que leva à página (ver «As Definições»). Vai com as definições para o
servidor, e uma base antiga ganha-o completo (dados.js:normIrsDefs) — sempre
um objeto novo, nunca o do blank, que a nuvem copia por referência. As
letras que a app não escreve mudam-se no Portal: a F do ano do óbito do
cônjuge diz-se só com a conjunta, e as D1, AF1 e DG1 das rendas de um
dependente numa nota à parte, em conjunta ou em separado.

A situação do IRS é de cada ano: irs-papeis.js:irsSituacao lê
settings.irs.porAno, herda o ano anterior mais perto, e o AIMI da
demonstração nunca se herda; o cônjuge é escolhido, não se adivinha pela
letra.

- De quem é. A declaração é sempre a de quem tem a sessão, sem seletor de
  proprietário (fisco-titulares.js:fiscoTitulares): só os imóveis onde essa conta tem
  quota, e as rendas, as retenções, os gastos e as obras dos 24 meses pela
  quota-parte dela — o Anexo F é por titular (CIRS art. 19.º) —, cada
  movimento pela quota do seu dia (fisco-titulares.js:fiscoQuota,
  saldos.js:quotasFiscais: as quotas com data e os donos fora da app
  abatidos). Um imóvel entra no ano se essa conta foi dona dele algum dia
  (fisco-titulares.js:fiscoQuotaNoAno), e uma casa vendida antes de 1 de
  janeiro só entra com rendas dela recebidas no ano ou a caução devolvida
  (fisco-resumo.js:fiscoVendidosComMovimentos).
  Sem sessão é a do único proprietário (fisco-titulares.js:fiscoEu); com vários, os
  valores vão por inteiro e «A tratar antes de entregar» di-lo. Um
  movimento sem imóvel é da conta que o registou: conta por inteiro para
  quem o recebeu ou pagou, se é titular da declaração, e sem «pago por»
  conta para quem declara; de outro, fica fora. Com imóveis à vista e
  nenhum com quota (só colabora), a página diz «Nenhum imóvel teu», com a
  frase do art. 19.º: «O Anexo F é de quem tem direito às rendas, pela sua
  quota-parte…» — o dono ou, havendo usufruto, o usufrutuário, e não quem
  tem só a nua-propriedade; quem só recebe as rendas por conta do dono não as
  declara (fisco.js:vFisco). A nota dos comproprietários fora da app diz o
  mesmo: contam só os que têm direito às rendas
  (fisco-quadros.js:fiscoQuotaNotas).
  Cada movimento conta pela quota do seu dia, fora a renda em atraso de um
  mês anterior, que conta pela quota desse mês (Código Civil, art. 213.º
  n.º 2; fisco-resumo.js:fiscoDataDaQuota), e o IMI, que conta pela quota de
  31 de dezembro do ano anterior (CIMI art. 8.º), salvo a nota própria; «A
  tratar» di-lo.
- Titular. Sem conjunta é sempre A (cada um entrega o seu Anexo F). Em
  conjunta entram eu e o cônjuge escolhido na situação do ano, seja qual for
  a letra (fisco-titulares.js:fiscoTitulares); as letras são só a posição de
  cada um no Rosto: o cônjuge leva a outra que não a minha
  (fisco-titulares.js:fiscoLetra). Sem cônjuge escolhido entra só quem
  declara — a app não junta ninguém pela letra —, salvo o cônjuge sem conta
  dos bens comuns do casal, que leva o nome do dono de fora no cabeçalho do
  texto e do PDF (fisco.js:fiscoQuemDeclara). Um imóvel dos dois dá duas
  linhas, uma por titular, cada uma com a sua quota-parte, e o contrato
  conta uma vez nos avisos e nos totais de contratos
  (fisco-titulares.js:fiscoTitularDe, fisco-resumo.js:fiscoNContratos). Os subtítulos dizem
  a parte quando não é inteira — «a tua quota-parte», «a tua parte e a do
  titular B» — e nunca o nome de um filtro (fisco-resumo.js:fiscoParte). A
  lista do cônjuge tem os proprietários que não sou eu, primeiro os dos
  imóveis com rendas no ano (fisco.js:fiscoDonosDoAno,
  fisco.js:fiscoCandidatosConjuge), para o cônjuge com um imóvel só dele
  poder ser escolhido.
- Isentos (6D, 6F, 6H). Um contrato isento fica na linha do 4.1, porque as
  instruções pedem o campo do 4.1 onde o imóvel foi identificado, com
  imposto zero; as rendas contam nas rendas e nos gastos do quadro, mas não no
  líquido nem no imposto — vão a `totais.isentos`, que o englobamento usa só
  para a taxa (fisco-quadros.js:fiscoIsentosCard). Cada quadro das isenções
  tem o seu cartão, com o campo do 4.1, o imóvel, o n.º e a isenção, e o
  código só nos quadros que o têm; os códigos e a lei vêm da versão do ano
  (fisco-quadros.js:fiscoIsentosDoQuadro).
- A taxa de cada linha. Com mais do que um período no ano, ou rendas depois
  do termo sem renovação registada, o cartão diz as taxas pelas datas — «15 %
  até 28/02, 10 % depois» —, só dos troços com rendas
  (fisco-quadros.js:fiscoTaxaPorPeriodos, fisco-quadros.js:fiscoTermoSemRenovacao).
  Uma renda moderada num ano cujo Anexo F ainda não saiu diz que o campo da
  taxa de 10 % está por conhecer, a âmbar (fisco-quadros.js:fiscoModeradaPorConhecer).
  Antes da primeira versão das regras, os cartões escondem a taxa, o imposto e
  a regularização (fisco-quadros.js:fiscoSemRegras).
- Quadro 10. Os contratos com a redução pela duração ou com a isenção de um
  programa que acabaram no ano, um cartão por contrato e titular (em
  conjunta, um contrato dos dois tem dois), pela ordem do impresso: o
  regime, o n.º, o ano de início do benefício, a data e o motivo da
  cessação, com os códigos da versão, a identificação matricial, o titular e
  o NIF do inquilino ou o país (fisco-quadros.js:fiscoCamposQuadro10). O ano
  de início do benefício que a app não sabe ao certo vai a âmbar, «a
  confirmar», com o porquê (fisco-quadros.js:fiscoAnoInicioPorConfirmar).
  Com o motivo que regulariza, a diferença estimada, sem juros, uma vez por
  contrato; sem escalão na duração decorrida, a taxa é a base, e diz-se
  assim (fisco-quadros.js:fiscoQuadro10Card). O cartão está na página entre
  o quadro 9 e o Anexo J (fisco.js:vFisco).
- A redução caída. A linha com a redução caída toda pelo n.º 20 (o senhorio
  fez cessar antes de qualquer escalão) fica no 4.2 e diz «a redução caiu
  (n.º 20): confirma o quadro», com o porquê, até a AT dizer se vai ao 4.1
  (fisco-quadros.js:fiscoReducaoCaida).
- AIMI (9). Nunca é gasto. É de quem o pagou: conta inteiro, sem quota nem
  peso, para o titular do «pago por», e sem ele para quem declara
  (fisco-titulares.js:fiscoAimi). A lista do quadro 9 tem os prédios com
  rendas sobre os quais o AIMI incide — sem os rústicos, os de afetação de
  comércio, serviços, indústria ou outros fins (a da caderneta, não a
  finalidade do contrato), os do PAA e os comprados depois de 1 de janeiro
  do ano, sobre os quais o AIMI desse ano não incidiu (CIMI art. 135.º-A
  n.º 3; fisco-titulares.js:fiscoAimiExclusao).
  Com os dois números da demonstração de liquidação do ano, o 9101 e o 9102
  são eles e a parte que abate sai deles; sem eles, a página estima: o AIMI
  pago × o VPT dos prédios da lista ÷ o dos urbanos sujeitos, até ao imposto
  das rendas. Sem o VPT de um prédio, não estima — diz qual falta. Os dois
  números escrevem-se no próprio cartão do AIMI e gravam-se na situação desse
  ano (fisco-quadros.js:fiscoAimiDemonstracao, fisco-quadros.js:fiscoAimiMudou,
  fisco.js:fiscoSetSituacao).
- 4.2A, 4.2B e 4.2C. Contrato a contrato, a comunicação da duração do
  período (comunicada a dd/mm/aaaa, por comunicar, ou fora do prazo, que é
  «Não»; com a marca de uma versão anterior do Rendorium por confirmar, «a
  confirmar na ficha do contrato», nunca «Não», como no PDF e na folha de cálculo —
  fisco-quadros.js:fiscoComunicacaoDe); os contratos com o facto do
  n.º 24, com as duas rendas e a renda que a app comparou, mesmo quando a
  taxa não desceu, porque a AT pode aplicar os 5 pontos
  (fisco-quadros.js:fiscoElegivel24); e a resposta do 4.2C só quando todos os
  contratos celebrados desde 2024 estão confirmados dentro do limite. Os
  limites que o 4.2C diz são as portarias do ano com as datas em que valem,
  como no PDF, e a nota da versão (fisco-quadros.js:fiscoLimitesDoN23 com o
  resumo, fisco-quadros.js:fiscoReducoesHtml).
- Modelo 44. Com a dispensa dos recibos ligada no ano da Declaração, as
  rendas sem recibo deixam de ser falta e, havendo contratos que pedem
  recibo, «A tratar antes de entregar» ganha a linha do Modelo 44, com o prazo (fim de fevereiro desde as rendas de 2025;
  fisco-resumo.js:fiscoPrazoModelo44).

## As categorias que o IRS lê
O IRS reconhece Rendas, Reembolsos, Impostos › IMI/AIMI/Imposto do selo e
Devoluções ao inquilino por um id fixo (dados.js:CATS_DO_IRS), guardado em
settings.catIds pela chave do nome atual e lido pelo dados.js:catIrsId. O
nome muda à vontade, o id segue-o. A migração catsV=2 dá o id, uma vez por
conta, a quem ainda tem o nome de origem; uma categoria renomeada antes fica
sem id, porque não se adivinha.

Um movimento lê-se pelo id (dados.js:txCatIrsId): primeiro a marca que leva
(t.catIrs — o id e os nomes com que se gravou, que o save() carimba quando o
nome é de uma categoria do IRS que mudou de nome, dados.js:carimbarCatIrs),
depois a árvore desta conta, e o nome de origem quando a categoria não é
dela. As categorias vivem em cada conta, e os movimentos de uma casa
partilhada levam os nomes de quem os gravou: o nome que uma conta deu às
Rendas não as tira da Declaração da outra. A marca só vale enquanto a
categoria e a subcategoria do movimento forem as desses nomes, e por isso
desliga-se sozinha quando mudam, também num cliente que não a conhece. O
ehRenda, o isPassivo, as colunas do mapa e os planeados leem pelo mesmo id
(irs-papeis.js:ehRenda, tipos.js:isPassivo, planeados.js:ctMoldeDaRenda): a
caução é a das Rendas, e uma «Caução» noutra categoria fica por classificar.

Mudar o nome leva o id (definicoes.js:moverEscolhas, no renameCat e no
renameSub) e o tx dos planeados e dos modelos (definicoes.js:txEMoldesDaArvore),
e «Repor as de origem» devolve os ids de origem e o nome de origem às
categorias do IRS que o tinham mudado, com os movimentos, os planeados, os
modelos e as escolhas, e a confirmação diz quais
(definicoes.js:resetCats, definicoes.js:catsDoIrsRenomeadas). Apagar uma
subcategoria cuja coluna do Anexo F difere da da categoria escreve em cada
despesa a coluna que ela dava (t.irsCol, 'confirmar' incluído;
definicoes.js:subColunasQueMudam), e a confirmação di-lo. Uma categoria do IRS sem id aparece à cabeça da
página das categorias (definicoes.js:cartaoDasCategoriasDoIrs), só com uma
candidata forte (definicoes.js:catIdsEmFalta: tem subcategorias com os nomes
de origem dela, ou o próprio nome), com «Escolher»
(definicoes.js:catIrsEscolher); o ⋯ de cada candidata pergunta «Esta
categoria é a das Rendas?» (definicoes.js:catIrsPerguntar), e a resposta
dá-lhe o id, e às subcategorias com o nome de origem (definicoes.js:catIrsDar).
O «Fora dos totais» ligado numa delas diz, por baixo da linha, o que continua
a declarar-se (definicoes.js:notaDaCategoria), numa frase até 90 letras
(definicoes.js:defForaCurto); quando não chega, o texto inteiro
(definicoes.js:defForaTexto) abre no «?» da linha — só o que o resumo conta
(definicoes.js:defForaDeclara): nas receitas, as Rendas e todas as
subcategorias delas e o reembolso do inquilino (o do condomínio ligado a um
contrato também é renda), e os reembolsos que devolvem um gasto — do seguro,
do condomínio, do Estado num imóvel — continuam a abater-lhe
(irs-papeis.js:irsReceitaDe); fora fica só o do Estado sem imóvel (o do IRS)
e um reembolso sem subcategoria. Nos pagamentos, o IMI, o selo e as
devoluções da caução e de renda. Numa categoria de pagamentos fora dos
totais, a linha diz que as despesas saem também do Anexo F, e a Declaração
lista-as com a coluna que teriam (irs-papeis.js:irsColunaSemFora). As categorias e subcategorias com id
não se removem: o ⋯ delas não tem «Apagar» nem nota (definicoes.js:menuDaCategoria),
e o delCat e o delSub recusam-nas com «O IRS usa esta categoria: podes
mudar-lhe o nome.» (definicoes.js:catDoIrs). Uma sem id remove-se como as
outras.

## A importação do Splitwise lança o custo dos donos
O Splitwise exporta o custo total de cada linha e o saldo de cada pessoa.
Num grupo só de donos, a app lança o custo total tal e qual: a Declaração
reparte-o pela quota do imóvel, e a janela di-lo (splitwise.js:swQuotaHtml).
Não há quota-parte na importação: aplicava-se duas vezes. Num grupo de duas
ou mais pessoas a janela pergunta, obrigatoriamente, se alguém do grupo não
é dono do imóvel (o inquilino ou outra pessoa) e quem
(splitwise.js:swNaoDonosHtml); a parte dessas pessoas sai do custo, pelos
saldos do CSV (splitwise.js:swParteDosDonos), e o custo do Splitwise e a
parte que saiu ficam nas notas: só se deduz o gasto suportado por quem
declara. A linha cujos saldos não dizem quem pagou fica de fora, listada, e
a que cabe toda a quem não é dono também. A chave da linha continua a do
custo total. Só quando a pessoa diz que o grupo tem dois ou mais donos e a
app tem um dono só, sem comproprietários fora da app escritos, a janela pede
as quotas dos outros donos na ficha do imóvel, com «Escrever as quotas»
(splitwise.js:swEscreverQuotas).

A janela tem um seletor por campo do movimento — Data, Montante,
Descrição, Categoria e Moeda (splitwise.js:swCamposHtml) —, e cada opção é
uma coluna do CSV, com o nome do cabeçalho e o exemplo da primeira linha.
Abrem com o que a app adivinha pelo nome do cabeçalho nas línguas do
Splitwise (splitwise.js:swAdivinhar), e cada CSV novo volta a esse ponto.
A Data e o Montante são obrigatórios: sem eles a pré-visualização pede-os e
o Importar dá o erro junto do seletor. Sem a Descrição, a despesa fica
«Despesa Splitwise»; sem a Categoria, conta só a descrição; sem a Moeda, é
euro. A mesma coluna não serve dois campos: escolhida num, o outro passa a
«Nenhuma» (ou fica por escolher, se é obrigatório), e a janela diz qual
(splitwise.js:swCampoMudou). As pessoas do grupo são as colunas depois da
última escolhida (splitwise.js:swColunas), e a janela lista-as. A escolha
manda em tudo o que lê colunas — a pré-visualização, a pergunta de quem não
é dono, a quota e a chave da linha —, por isso reimportar com outra escolha
pode não reconhecer as linhas já importadas. Um CSV codificado duas vezes
(o UTF-8 lido como Latin-1 e gravado outra vez, como chega o do Splitwise
depois de passar por uma app de mensagens: «DescriÃ§Ã£o») lê-se reparado
antes de tudo (splitwise.js:swRepararCodificacao), só quando os bytes dão
UTF-8 válido, e a janela di-lo.

A categoria vem da categoria do Splitwise e, quando ela não diz nada
(«General»), da descrição (splitwise.js:mapCat): o IMI e o AIMI às
subcategorias que o IRS lê, a prestação do crédito à habitação, o
mobiliário e os eletrodomésticos aos não dedutíveis, o resto a «Outros», a
confirmar. Os nomes de origem passam aos desta conta pelo id
(splitwise.js:swNaConta). A pré-visualização mostra, por grupo, a categoria
e a coluna do Anexo F, e diz quantas ficam a confirmar.

Ficam de fora, contados: os acertos entre as pessoas, pelo nome (o
pagamento de uma a outra e o «Liquidar todos os saldos» do grupo) e, como
rede, pela forma da linha (splitwise.js:swEhAcerto); os custos negativos,
que são reembolsos e não despesas; as linhas noutra moeda, até se escrever
o valor em euros, e a moeda vai às notas; as que já estão na base do
imóvel, pela chave da linha (t.swKey, splitwise.js:swChave), contadas por
multiplicidade; as apagadas de propósito, por quem quer que seja da casa:
vivem na ficha do imóvel (p.swIgnoradas, uma lista com ids, que a fusão a
três junta, e cada id é um resumo da chave — dados.js:swIdDaChave —, sem a
descrição nem o valor), e nas definições só as de quem não pode escrever a
ficha (splitwise.js:swIgnorar, splitwise.js:swIgnoradasDoImovel); e as de
antes do «Só desde». O «Só desde» por omissão só corta quando o imóvel tem
despesas do Splitwise importadas sem a chave (de antes de a app a guardar),
pela data delas (splitwise.js:swDesdeOmissao); sem isso, é o
ficheiro todo, e as repetidas e as apagadas apanham-se pela chave. A
pré-visualização lista as de antes do «Só desde» que não estão no imóvel,
com a data, a descrição e o valor: uma despesa lançada tarde no Splitwise
vê-se ali. Uma linha sem data, ou com uma data que não existe
(splitwise.js:isoDate), também fica fora.
A pré-visualização diz quantas e quanto entram em cada ano, a âmbar nos
anos cujo prazo da declaração acabou (splitwise.js:swAnoEntregue), e o
«Anular a última importação» diz o mesmo do que sai, ano a ano. Anula-se só
uma importação minha: um lote em que todos os movimentos foram criados por
mim (splitwise.js:swLotesMeus).

## Segurar não é selecionar
Um toque longo é um dedo parado sobre texto, e é isso que o browser espera
para o começar a selecionar. Nos movimentos o toque longo entra em modo de
seleção, e o dedo, que não se mexeu, fica sobre a linha — e o browser faz o
que faz a um dedo parado sobre texto.

A regra casa pelo **comportamento**, não pelo elemento
(estilos.css:[role="button"]): o `tornarFocavel` carimba `role="button"` em
tudo o que tem uma ação declarada e não é controlo nativo, e repõe-no a cada
repintura,
por isso apanha também o chrome que ainda não existe. O que se copia — o
IBAN, as notas, os valores das fichas — não tem ação nenhuma e continua
selecionável. É a mesma correção que o gráfico levou.

## Entrar na seleção é como nas Casas
O toque longo num movimento (ou o «Selecionar vários» do cabeçalho) entra na
seleção como nos Imóveis, nos Contratos e nos Planeados
(cloud/selecao-listas.js:selLDecorar): as caixas das linhas aparecem a
desvanecer, no --medio e com a --curva-entra (estilos.css:.sel-entra para as
das Casas, a mesma animação em `#view .mov-linha>.selbox.sel-entra` para as
dos Movimentos), e a caixa de tudo e a contagem entram no cabeçalho, no lugar
do título, da mesma maneira (cloud/selecao.js:patchHdrSel,
estilos.css:.sel-cab). A barra do fundo chega de uma vez, como a delas. Sair
também é o das Casas: o render seguinte já não tem caixas, e elas vão-se sem
animar, sem fantasmas nem nada no style de ninguém.

Só ao ENTRAR (cloud/selecao.js:selEntrou, gasto pelo
cloud/selecao.js:selCaixasEntram no fim do render): marcar uma linha
(cloud/selecao.js:selPintar), a caixa de tudo, a lista viva
(lista-movimentos.js:pintarListaTx) e a sincronização de fundo, que é um
render sem mudar de modo, não voltam a animar. A classe sai quando a animação
acaba (animationend): uma linha que a lista viva muda de sítio é reinserida, e
uma animação de CSS recomeça num nó reinserido. Na tabela do ecrã largo as
caixas já se viam antes de entrar (cloud/selecao.js:selNaTabela): só mudam de
marca, e não desvanecem. Com menos movimento pedido, a regra do
prefers-reduced-motion da folha desliga a animação — é CSS, e não a API de
animações, por isso não precisa do continuidade.js:semMovimento.

Já em seleção, o toque longo marca e desmarca, como o toque — o das Casas
(cloud/selecao-listas.js:CW.selLTocar). O cloud/selecao.js:CW.selEntrar com
um id, já em seleção, vai ao CW.selToggle: não volta a entrar nem deita fora
o que estava marcado.

O título de cada mês é o mesmo dentro e fora da seleção
(lista-movimentos.js:txMesHtml): não tem caixa, não se cola ao topo e não muda
de altura — marca-se linha a linha ou tudo, como nas Casas. Nada por cima da
lista a empurra: a caixa de tudo vive no cabeçalho e a barra das ações flutua
no fundo.

## A fita da barra de baixo
Mudar de separador trocava o conteúdo de golpe. Passa a virar como uma fita —
mas **só na barra de baixo**, e só quando o toque veio de lá
(navegacao.js:goBarra), ou quando o dedo desliza de lado entre os
separadores de uma área (ver «Deslizar entre os separadores de uma área» e
«As abas da área, fora do #view», no fim desta secção).

A barra tem quatro destinos e uma ordem à vista: ir das Casas para o
Dinheiro é andar um lugar para a direita, e a pessoa viu o lugar antes de lá
tocar; o lado conta-se pela área onde se está. A gaveta são quinze destinos agrupados por assunto — da «Visão geral»
para as «Definições» não há lado nenhum, e uma fita a correr ali inventava
uma vizinhança que não existe. Também não desliza para o separador onde já se
está: tocar no separador aceso é «leva-me ao topo», não uma travessia.

A meio da barra vai o + (estilos.css:.tabmais; navegacao.js:buildTabbar):
um botão, e não um quinto destino — o quadrado cobalto de 52px com raio 16
do canvas, liso, que encolhe ao carregar. Fica **inteiro dentro da barra**:
a primeira versão era um círculo a subir 12px acima da borda e no telemóvel
saía cortado — o que ultrapassa a barra fica à mercê de quem recorta —, e a
segunda uma tecla em relevo de 64×50, que o canvas de 2026-10 trocou. O FAB
saiu de todos os ecrãs (escondido em 2026-10, removido em 2026-11): no telemóvel cria-se
no +, no computador no «Criar» da barra lateral e na ação do cabeçalho. O + e
o «Criar» abrem a mesma folha (navegacao.js:abrirAdicionar), que fecha
primeiro a gaveta do telemóvel (navegacao.js:closeDrawer): «Novo movimento»
pelos cinco tipos, em três colunas (tipos.js:TX_TYPES,
estilos.css:.criar-tipos; cada um na cor do seu dinheiro, a dívida âmbar, estilos.css:.ic.amber), «A
partir de um modelo» em chips (os modelos dos Planeados, só com o serviço
ligado), e «Outros registos» com tudo o que a pessoa pode adicionar
(acessos.js:acoesDeAdicionar — e só com o serviço ligado; o «Grupo», da
base, está sempre). O «Grupo» abre a escolha do tipo, «Novo grupo»
(acessos.js:novoGrupoEscolher): Imóveis, Proprietários e Contratos, com os
ícones do separador (definicoes.js:GKIND), e «Partilhado» quando posso
partilhar grupos (definicoes.js:podePartilharGrupos); escolher abre a janela
do grupo novo (definicoes.js:groupModal) ou o nome do partilhado. A escolha
substitui a folha, como a da hipoteca, para a folha não crescer. A ação do
contexto vem primeiro (acessos.js:acaoDoSeparador): na Visão geral e nos
Movimentos são os tipos; nos outros ecrãs, a linha da ação do ecrã sai do
resto e sobe para o topo da folha, por cima dos tipos, marcada «neste ecrã».
Com ela sobem os outros registos desse ecrã, marcados também
(acessos.js:outrasDoSeparador): nos Planeados, o «Modelo», logo a seguir ao
«Movimento recorrente» — a secção dos Modelos não tem botão de criar ao lado
do título. Nos Grupos é «Novo grupo de <tipo à vista>», direto, sem a escolha
(acessos.js:acaoNaturalDoEcra), e o «Grupo» fica em baixo para os outros
tipos. Com uma só ação corre-a logo (um cargo que só vê só tem o «Grupo»,
e o + abre-lhe a escolha do tipo); sem nenhuma não há botão. Cada opção corre pela gramática das ações (navegacao.js:criarEscolha,
eventos.js:correrAcao), como as do menu ⋯ dos imóveis; a folha não tem
rodapé e fecha-se no X (componentes.js:SEM_RODAPE).

Os tipos correm o navegacao.js:criarMovimento, pela guarda dos serviços
(servicos.js:chamarServico). Nos Movimentos o formulário nasce com os filtros
da lista (lista-movimentos.js:newTxFromFilters); fora deles abre limpo, só
com o imóvel em foco da Visão geral (o dashProp, nunca um grupo), e o
crédito pergunta antes se o imóvel o deixa (acessos.js:motivoCredito). Os
filtros da lista dos Movimentos não se veem nos outros ecrãs, e por isso não
podem decidir o imóvel de um registo novo.

O + não conta para a fita: o goBarra calcula o
lado só pelos destinos, e a grelha recebe quantos são (as classes d0 a d3 em
estilos.css:.tabbar.mais) para o manter a meio quando quem colabora tem
menos de quatro.

O lado é uma **variável**, e não um segundo argumento do `go`: dois dos
embrulhos da nuvem chamam-no com um argumento só, e um `go(id,lado)` chegava
cá sem o lado — o deslize nunca acontecia, sem erro nenhum, que é o pior
sítio onde isto podia falhar.

E não é o `deslizarEntre` que faz o trabalho (continuidade.js:deslizarPainel).
Aquele espera que a repintura deite fora o nó, e o painel não é deitado fora —
o render só lhe troca o `innerHTML`. E clona quem entra, que num painel de
quinhentas linhas é a árvore inteira que o motor com chave existe para não
pagar. Aqui quem sai são os nós **verdadeiros**, movidos para uma caixa fixa
recortada à faixa que se vê — um painel pode ter seis mil pixéis de altura e
vê-se um ecrã deles —, e quem entra é o próprio `#view`, sem clone.

O preço de não clonar é o `#view` correr em fluxo: o que lhe passa da margem
dava régua horizontal durante a viagem. Corta-se com `overflow-x:clip` no
pai, reposto no fim. Clip, e não hidden: o hidden fá-lo contentor de
rolamento e o cabeçalho pegajoso deixa de colar.

E a caixa para onde os filhos do `#view` vão durante a viagem leva as classes
do próprio `#view`, menos a `.entra` (continuidade.js:deslizarPainel): sem o
`.wrap`, o conteúdo esticava de encosto a encosto e a fita dava um salto antes
de deslizar.

As abas da área não viajam com o painel: vivem fora do `#view`, na casa
delas (index.html:#abasArea), e quando a área é a mesma ficam no mesmo
píxel. De área para área (a barra de baixo: das Casas para o Dinheiro, da
Agenda para as Casas) a fila é outra e entra com o conteúdo, do mesmo lado,
com a mesma duração e a mesma curva; a fila velha sai numa caixa fixa no
sítio onde estava, com o espaçamento da casa (continuidade.js:abasNaFita,
estilos.css:.abas-saida). As abas de uma área são a cabeça dessa página, e
mudar de área é mudar de página.

### Deslizar entre os separadores de uma área
No telemóvel (até 900px), os separadores de uma área são um carrossel:
Imóveis, Grupos, Contratos, Pessoas, Visitas nas Casas; Movimentos, Planeados,
Créditos no Dinheiro; Avaliação, Projeções, IRS na Análise
(navegacao.js:AREAS — as portas do grupo «Análise» da gaveta, pela mesma
ordem; com uma só à vista, não há fila nem área). Na Avaliação e nas
Projeções os gráficos leem-se com o dedo (.chartbox[data-lido], no
navegacao.js:SEP_NAO_ROUBA) e as tabelas que rolam de lado ficam com o
arrasto: virar de separador é fora deles. Arrastar de lado na vista leva a página com o dedo, e
largar depois de um quarto da largura, ou com um sacudir, acaba a viagem até
ao separador vizinho (navegacao.js:sepArrastar, navegacao.js:sepArrastoFim).
Largar antes disso devolve a página ao sítio, no --medio e na --curva-entra.
O vizinho é o da ordem das abas do topo, com os separadores escondidos (um
cargo, um serviço desligado) fora da fila (navegacao.js:portaVizinha,
navegacao.js:vizinhoNaArea); as Pessoas são uma porta só e abrem onde a aba
abre (navegacao.js:destinoDe). Nas pontas não há vizinho: a página resiste —
anda cada vez menos, nunca mais de meia largura (navegacao.js:sepElastico) —
e não dá a volta. Os Inquilinos, os Proprietários e os Colaboradores dentro
das Pessoas não entram no carrossel, e no computador não há gesto nenhum.

A viagem é esta fita (continuidade.js:deslizarPainel), que aceita o `desde`,
como o deslizarEntre e o correrAFita: quem sai parte de onde o dedo deixou a
página e quem entra vem colado a ele, sem salto no fotograma em que o dedo
sai. O lado e o desde chegam ao go por variáveis (navegacao.js:_ladoSep,
navegacao.js:_desdeSep), pelo navegacao.js:sepIrPara, pela mesma razão do
goBarra: os embrulhos da nuvem chamam o go com um argumento só. O #view sai
do arrasto antes de a fita o medir.

Enquanto o dedo leva a página, o separador vizinho entra colado a ela,
pintado de verdade: o render de sempre, com os embrulhos da nuvem (os
pendentes por confirmar, o selo de partilhado), num contentor à parte e sem
mudar de separador (vistas.js:pintarVistaAParte — o id do `#view` passa ao
contentor durante a pintura, para o «depois» de cada serviço e as
decorações o encontrarem pelos sítios de sempre, e volta no fim, com o
separador, o ecrã pintado e o cabeçalho de onde se está). Pinta-se uma vez
por lado e por gesto, quando o dedo vai para esse lado
(navegacao.js:sepVizinho), e nunca a cada pointermove; vive num palco fixo
na camada de saída, recortado à faixa do `#view` que se vê e nunca por cima
das abas (navegacao.js:sepPalco, navegacao.js:sepPalcoAlto), no sítio onde
vai ficar (a viagem acaba com a página no topo). Não se toca nem se lê
(inert, aria-hidden). Largar e virar tira o vizinho pintado no mesmo
instante em que a fita põe o verdadeiro no lugar dele; largar e voltar
leva-o para fora com a página, no mesmo --medio e na mesma --curva-entra.
Quem chega pelo dedo já esteve à vista: não volta a entrar em cena — os
gráficos não se desenham de novo e os números não contam de zero
(navegacao.js:go, o _entrar só se liga sem desde).

As abas da área ficam paradas por cima (ver «As abas da área, fora do
#view», abaixo) e o realce corre entre a aba de onde se sai e a vizinha, à
proporção do arrasto (navegacao.js:abasPolegarEm), sem transição enquanto o
dedo o leva; na ponta fica onde está. Ao largar assenta na aba onde se fica:
com a duração da fita quando vira (chega com o painel), com a curva do
regresso quando volta (estilos.css:.abas-area.viaja, e as classes .volta e
.arrasta do .abas-area). O pai do `#view` corta o que lhe passa da margem
durante o arrasto (estilos.css:main.sep-arrasto, clip e não hidden, para o
cabeçalho pegajoso colar).

Sem movimento (prefers-reduced-motion) nada segue o dedo — nem a página, nem
o vizinho, nem o realce —, e não se pinta vizinho nenhum: o nome do vizinho
aparece à beira do ecrã (navegacao.js:sepEspreita, estilos.css:.sep-espreita),
acende-se no cobalto suave quando largar já vira, e largar troca de
separador sem deslize, com o realce já na aba nova.

As regras do gesto são as do calendário (calendario.js:calArrastar): o eixo
decide-se aos 10px, e a folga de decidir não conta (a página arranca colada
ao dedo); um gesto que começa na vertical é da página, que rola como sempre —
o `touch-action:pan-y pinch-zoom` do #view por baixo de uma casa das abas
cheia (estilos.css:#abasArea:not(:empty)~#view; a nota «deslizar entre
separadores» do estilos.css) deixa ao browser o vertical e o zoom, e se ele ficar com o gesto chega o pointercancel, que nunca vira. O
clique que vem a seguir a um arrasto engole-se (navegacao.js:sepEngolirToque).
Só o dedo e a caneta: o rato num ecrã estreito seleciona texto.

O gesto começa em qualquer ponto da página, e não só onde há conteúdo: o
sepGestoLivre só aceita o que está dentro do #view, e uma lista curta ou
vazia acabava a meio do ecrã — o vazio por baixo era do main, e deslizar ali
não fazia nada. Numa área com abas o #view cresce até ao fundo do main, que
é flex em coluna (estilos.css:main), e o vazio passa a ser dele.

Nunca rouba um gesto que já tem dono (navegacao.js:SEP_NAO_ROUBA,
navegacao.js:sepGestoLivre, navegacao.js:sepEstadoLivre): a grelha do
calendário (#calDias); a leitura dos gráficos e das barras da dívida dos
Créditos (.chartbox[data-lido]); o puxador das fotos (.pgrab); um bloco do
painel em edição; os campos de texto; tudo o que rola de lado — visto pela
medida (navegacao.js:sepRolaDeLado: mais largo do que mostra e com overflow-x
auto ou scroll), e não pelo nome, para apanhar as filas de chips, as tabelas,
os totais dos Movimentos, os tutoriais da Ajuda e o plano dos Créditos sem
uma lista a envelhecer; um overflow:auto que cabe inteiro é da página. As
abas da área estão fora do #view (index.html:#abasArea): um arrasto que
comece nelas nunca vira o separador — rola-as, quando não cabem. Nem com uma janela ou a gaveta abertas, em seleção (dos Movimentos
ou de uma lista, body.sel-on), com o painel em edição, ou a meio de uma
fita. As bordas do ecrã (20px) são do voltar do sistema. Se um toque longo
abrir uma janela ou uma seleção a meio do arrasto, a página volta ao sítio e
o gesto acaba (navegacao.js:sepArrastoMove).

### As abas da área, fora do #view
As abas da área (Imóveis, Grupos, Contratos, Pessoas, Visitas; Movimentos,
Planeados, Créditos; Avaliação, Projeções, IRS) vivem na casa delas, por cima do `#view` e fora dele
(index.html:#abasArea), para ficarem paradas enquanto o painel desliza. Quem
pinta continua a escrevê-las à cabeça da vista, como sempre
(vistas.js:render, vistas.js:refrescarListasVivas e
lista-movimentos.js:refrescarMovimentos fazem `abasDaArea()+…`), e o
navegacao.js:abasAssentar tira-as de lá e acerta a casa: a mesma fila (a
mesma área, o mesmo número de abas) fica o MESMO nó, e só se copiam as
diferenças — o aceso, o aria-current, o destino das Pessoas e o número
(navegacao.js:abasCopiar). Por isso o foco do teclado fica na aba onde se
carregou Enter, e o realce desliza para a aba nova em vez de nascer já lá.
Outra área, ou outras abas à vista, troca a fila inteira. Fora de uma área
com separadores a casa esvazia-se e o :empty esconde-a; no computador
esconde-se sempre. O render e a via parcial das listas chamam o abasAssentar
logo a seguir a escrever; quem repinta por outra via (a pesquisa dos
Movimentos) é apanhado por um MutationObserver nos filhos do `#view`
(navegacao.js:abasVigiar), que corre antes de o browser pintar. A moldura
`.abas` fica no `#view`, vazia: no computador continua a dar os 14px de
sempre, e no telemóvel esconde-se (estilos.css:.abas:empty). As Pessoas
(Inquilinos, Proprietários, Colaboradores, .abas-pessoas) são do conteúdo
das Pessoas e ficam no `#view`, a correr com ele.

O realce da aba acesa é uma peça à parte, como no segmentado que desliza
(imovel.js:imvSegmentado): a fila ganha .desliza e um .segm-polegar, que
desliza no --medio e na --curva-fita num toque numa aba. O contorno cobalto
e o fundo suave vão no realce; a aba acesa fica com o texto no
--accent-text, que é cor da frente — o escurecimento forçado do Samsung
Internet distingue-a. As abas têm larguras diferentes, por isso o realce
mede a aba acesa (navegacao.js:abasMedida): a esquerda e a largura dela vão
para o --pol-x e o --pol-w do próprio realce (navegacao.js:abasPolegarEm,
estilos.css:.abas-area>.segm-polegar), que anima o transform e a largura —
um elemento absoluto, que só se recalcula a si; o clip-path cortava-lhe o
contorno. A meio de um arrasto o dedo interpola as duas entre a aba de
partida e a vizinha. Assente, a classe .i0 a .i4 diz em que aba está. Um
ResizeObserver volta a medir quando a fila muda de tamanho sem uma pintura
nova — a fonte que chega, o ecrã que roda, um número que aparece
(navegacao.js:abasVigiarMedidas).

Cada aba tem a largura do seu texto e a fila enche a linha, com a sobra
repartida por igual (flex:1 0 auto); colunas iguais tinham todas a largura
de «Contratos», e as cinco das Casas não cabiam aos 390px. Quando não cabem
com a letra de sempre — um número numa aba, ou um ecrã mais estreito do que
375px —, a fila aperta-se: a letra a 13px e 4px de enchimento
(navegacao.js:abasApertar, estilos.css:.abas-area.aperta), só nesse caso.
Se nem assim couber (aos 360px com um número), a casa rola de lado, sem
barra, e o fim da rolagem não puxa o voltar do sistema
(overscroll-behavior-x:contain); nunca reticências. O realce rola com elas,
porque vive dentro da fila; a aba acesa, e no arrasto a de destino, entram à
vista (navegacao.js:abasAVista).

## A renda planeada e as rendas já lançadas
Uma recorrência é um **cursor**, e não um histórico: guarda uma data só, a
próxima ocorrência (planeados.js:syncContractRec). Quem guarda o que já
aconteceu são os **movimentos**, registos próprios em `db.transactions` —
confirmar faz duas coisas independentes: cria o movimento e empurra o cursor.

Daí a regra, e é uma só: **o cursor acompanha o contrato nos dois sentidos,
mas nunca passa por cima de um mês que já tem renda deste contrato**
(planeados.js:cursorDaRenda, planeados.js:rendaJaLancada). Adiar o início leva a renda planeada com ele;
corrigir um início de 2028 para 2025 traz o cursor de volta — mas ele pára no
primeiro mês por confirmar, e não em janeiro. É a mesma regra que faz o
confirmar não duplicar: o cursor nunca aterra num mês já lançado, e quando
lá chega por outro caminho (uma renda lançada à mão), salta e di-lo. Um contrato
tem um planeado da renda, e só um: com dois, fica o que vai mais à frente
(planeados.js:ctRecRepetidos). Nem recua
para antes da compra da casa: o chão do cursor é o primeiro dia de pagamento
desde a data de compra (planeados.js:primeiraDesdeACompra), mesmo num contrato
com o início mais antigo; ver «A data de compra é o chão das datas da casa».

Renda é o que é renda (irs-papeis.js:ehRenda): a caução e os empréstimos são passivo
e não contam. E conta pelo mês a que respeita, não pelo dia em que entrou
(planeados.js:mesDaRenda) — a renda de setembro paga a 3 de outubro é de
setembro. Contar qualquer movimento do contrato fazia a caução do primeiro dia
passar pela renda do primeiro mês, e o mês saltava sem ninguém o confirmar.
Na Declaração o papel de cada receita vem do irs-papeis.js:irsReceitaDe, pelo
identificador fixo das categorias (dados.js:txCatIrsId): a caução conta como
renda do ano em que se recebe, os reembolsos do inquilino são renda, o do
condomínio sem contrato abate ao gasto do condomínio e o do seguro só se
lista, a indemnização e as outras receitas prediais vão a linhas próprias
(05 e 02), e o «Fora dos totais» dentro das Rendas não tira nada do Anexo F
(ver «A Declaração resume, não declara»). O ehRenda lê pelo mesmo id e conta
as Rendas «Fora dos totais»: a escolha dos gráficos não tira o mês ao
planeado. O isPassivo também: a caução é a das Rendas, com o nome que tiver
(tipos.js:isPassivo).

Confirmar regista o dinheiro **no dia em que se confirma**, e não na data
prevista: o «Confirmar» cria o movimento com a data de hoje
(planeados.js:quickConfirmRec), e o «Rever» abre o formulário com ela, que se
pode mudar (planeados.js:confirmRec). Vale para todos os planeados — a renda,
a despesa, a prestação. O mês previsto vai no «Mês a que respeita»
(planeados.js:recPeriodo): a renda de outubro confirmada a 15 de novembro é a
de outubro, e o cursor não salta um mês; numa despesa ou numa prestação é o
que o planeados.js:jaRegistado lê, e o «Preencher N em falta» continua a pedir
novembro. O «Preencher N em falta» não é confirmar: são estimativas de meses
passados e ficam com a data de cada mês, e nas rendas o mês de cada data vai
no «Mês a que respeita» (cloud/painel.js:fillCriar).

Numa renda cujo dia previsto é de outro ano que hoje, ou na renda de janeiro
confirmada no próprio ano (paga antes do dia, pode ter entrado em
dezembro), o «Confirmar» não regista logo: pergunta o dia em que entrou,
numa folha só com esse campo, vazio e obrigatório (planeados.js:recPedeODia,
planeados.js:recPerguntarDia, planeados.js:recConfirmarNoDia). O «Rever», o
«Rever e confirmar» da ficha do planeado e o toque no «Por confirmar» do imóvel
perguntam o mesmo antes de abrir o formulário (planeados.js:confirmRec), que
abre com o dia dito e não volta a perguntar. A renda conta no IRS do ano em
que se recebe, e a de dezembro confirmada em janeiro tanto pode ter entrado
num ano como no outro; um dia já escrito confirmava-se sem ninguém o ler. O
mês a que respeita fica o previsto. A despesa e a prestação não perguntam. A
folha abre depois de quem chamou acabar (planeados.js:quickConfirmRec), para
ficar por cima do «Pede atenção», que se refaz a seguir ao Confirmar.

Antes de registar uma renda, o Confirmar pergunta, uma de cada vez e só
quando é o caso: o mês anterior com duas rendas, em que uma pode ser a deste
mês paga antes do dia (planeados.js:recDuasRendasAntes); a retenção na fonte
que a renda anterior teve e o planeado não tem, que passa ao planeado
(planeados.js:recRetencaoProposta); e o planeado abaixo da renda do contrato,
no mês corrente e no anterior (planeados.js:recAbaixoDoContrato,
planeados.js:recRendaDoContrato) — «Entraram X» abre o formulário, que
pergunta porquê.

Uma renda registada à mão sugere o mês a que respeita pelo planeado da renda
por confirmar mais antigo do contrato (movimento.js:txSugereMesDaRenda), e
diz de onde veio quando não é o da data; sem ele fica em branco, que é o da
data. Com o mês da data já pago e o planeado a vencer nos 31 dias seguintes,
sugere o mês do planeado: a renda foi paga antes do dia. Numa «Renda em
atraso» o mês é obrigatório e vem em branco: é ele que leva a renda ao ano
certo e ao quadro 8. Numa renda ou caução nova com o mês de outro ano que a
data, a data ainda a de hoje e vinda de um planeado, o Guardar pergunta «Em
que dia entrou?» (movimento.js:txPedeODia).

O planeado da renda guarda o que entra: com retenção na fonte, o montante é a
renda do contrato menos a retenção, e quando a renda muda a retenção
acompanha-a na mesma proporção (planeados.js:recRendaComRetencao). A renda
ilíquida é o montante mais a retenção (irs-papeis.js:rendaBruta), e um
montante igual à renda inteira contava a retenção duas vezes.

O IRS conta a renda do recibo, antes da retenção, da comissão e de
descontos. No Guardar e no Confirmar (Rever) de uma renda ligada a um
contrato, com o montante mais a retenção abaixo do planeado da renda desse
mês — o montante e a retenção dele, que são a renda em vigor nesse mês, e
nunca o c.rent de hoje, que depois de uma atualização dava falsos alarmes
—, a app pergunta «Entrou menos do que a renda: porquê?»
(movimento.js:txRendaAbaixo, movimento.js:txPerguntarRendaAbaixo). Sem
planeado nesse mês, no mês corrente e no anterior, compara-se com a renda do
contrato (movimento.js:txRendaDoContratoNoMes); com planeado, com a maior das
duas. A retenção na fonte é uma das saídas, à cabeça quando é a razão
provável — um inquilino que retém, ou o que falta bate com uma taxa certa da
renda —, e fora quando o que falta fica abaixo do mínimo da retenção
(movimento.js:txRetencaoProvavel); escolhida, soma a falta à retenção e
grava o montante como está. «Pagamento parcial» grava a renda como
está, com t.parcial: o resto fica em dívida, o planeado não avança, o
cursor não dá o mês por pago (planeados.js:rendaJaLancada), e o Confirmar
seguinte regista só o resto, contando a renda do contrato quando o planeado
está abaixo dela (planeados.js:recRestoDaRenda). Um desconto — a
comissão da gestora, uma obra de reparação ou de melhoria paga pelo
inquilino, um encargo do imóvel — grava a renda inteira e abre a despesa
dele, com o valor, o dia e a categoria (movimento.js:TX_DESCONTOS_RENDA; a
coluna do Anexo F fixa-se no movimento quando a categoria desta conta não a
dá), para a pessoa conferir e guardar (movimento.js:txRendaAbaixoDesconto).
Num encargo com o planeado no mesmo mês, oferece saltá-lo
(planeados.js:recDoEncargoNoMes, planeados.js:recSaltarEncargo). Não há
campo «Descontado». O «Retido na fonte» só aparece quando conta
(movimento.js:txRetencaoAberta, movimento.js:txFiscoSect), e a dica diz que
lá entra só o IRS que o inquilino entregou à AT.

Os encargos que o contrato põe a cargo do inquilino (c.encargosInquilino)
não se pedem ao senhorio nos meses em que o contrato está em vigor
(planeados.js:recSuspensaPeloInquilino, planeados.js:ctEmVigorNoMes): o
planeado desse encargo do mesmo imóvel não fica por confirmar, nem em
atraso, nem no «Preencher», o Confirmar diz de quem é, e a ficha diz «Pago
pelo inquilino». O arranque, e gravar o contrato ou o imóvel, passam à
frente as ocorrências já vencidas (planeados.js:recSaltarEncargosDoInquilino);
as que vêm esperam pelo dia delas, porque o contrato pode acabar antes. O
encargo do planeado reconhece-se pelo planeado da ficha do imóvel
(tx.propRec) ou pela categoria que o IRS lê
(planeados.js:recEncargoDoInquilino), nunca pelo nome.

Um contrato com o termo passado, sem «Terminar», com rendas registadas de
meses depois do termo (planeados.js:ctRendaDepoisDoTermo) guarda o planeado
da renda, sem fim: renovou-se sozinho (Código Civil, art. 1096.º), e apagar
o planeado calava as rendas que continuam a entrar e que se declaram.

Recusar uma renda (cloud/painel.js:CW.rejectRec) ou largá-la com o «Começar
a partir de hoje» (cloud/painel.js:comecarHojeFrase) diz que, se entrou, se
declara na mesma (cloud/painel.js:rendaAindaSeDeclara).

Chegou a empurrar só para a frente, com medo de ressuscitar confirmações. Era
um medo mal posto: uma confirmação não é um estado do planeado, é um
movimento com registo próprio — o cursor não lhe toca. O único mal era voltar
a pedir um mês já lançado, e é isso que a regra impede.

**O que é previsão acompanha o contrato; o que é facto fica onde está.** A
data de um movimento diz que o dinheiro entrou naquele dia, e mudá-la era
dizer que entrou noutro: mudava a receita do ano, a estimativa de IRS, o
cashflow e as contas entre proprietários, e deixava de bater com o extrato.
Por isso os movimentos não se movem com o contrato — a app **aponta**. Ao
guardar um contrato, os que caem fora das datas dele, de um lado e do outro,
são contados e mostram-se um a um, para se abrir cada um e decidir
(contrato.js:movimentosForaDoContrato, contrato.js:verMovimentosFora).

## A data de compra é o chão das datas da casa
Uma casa não tem história antes de ser comprada. O início de um contrato, a
data de uma receita de uma casa só e o início de uma hipoteca recusam-se antes
da data de compra da ficha (imovel.js:antesDaCompra, a regra num só sítio, com
imovel.js:dataDeCompra), com o erro junto do campo e a data como se escreve em
Portugal: «O imóvel foi comprado a 12/03/2020: o contrato não pode começar
antes.» (contrato.js:ctInicioAntesDaCompra), «… uma receita não pode ser de
antes.» (movimento.js:txDataAntesDaCompra), «… a hipoteca não pode começar
antes.» (imovel.js:creditoAntesDaCompra, na janela da hipoteca e na ficha do
imóvel, com a data de compra que está no formulário). Num contrato de um
quarto, a casa é a do quarto. O calendário do browser também não oferece os
dias de antes (o min do campo, imovel.js:minDaCompra). Sem data de compra na
ficha não há limite. Só se confere a data nova ou mudada (ou a casa trocada):
um registo antigo que já estava antes — gravado antes da regra, ou cuja casa
mudou de data de compra depois — grava-se quando se mexe noutro campo, e o
campo não nasce inválido. Mudar a data de compra para depois de registos que
já existem não se recusa.

Nos movimentos só se conferem as receitas (as rendas, as cauções): antes de a
casa ser minha ninguém me pagou renda dela. As despesas, as prestações e os
outros tipos entram com qualquer data — o sinal do contrato-promessa, o IMT,
as obras antes da escritura. O min do campo da data só existe nas receitas e
acompanha o tipo quando ele muda (o formulário repinta-se;
movimento.js:txMinDaData), e o guardar confere na mesma — uma despesa que
passa a receita com a data antes recusa-se. E só o que é de uma casa e tem
data de facto: um planeado (a data é a próxima ocorrência) e um modelo que não
regista o movimento ficam de fora; um movimento sem imóvel não tem compra; o
de um grupo ou de «Todos os imóveis» também não — «Todos» já só parte pelos
imóveis comprados nessa data (saldos.js:imoveisDeTodos), e num grupo a compra
de uma casa não diz nada da data do movimento inteiro. Do mesmo modo, «Todos»
não se reparte por um imóvel vendido antes da data do movimento (no dia da
venda ainda entra; sem data, num planeado ou num modelo, os já vendidos até
hoje ficam de fora).

O preenchimento das rendas em falta segue a mesma regra: a origem de um plano
nunca é antes da compra da casa (planeados.js:origemDoPlano), o cursor da
renda não recua para antes do primeiro dia de pagamento desde ela
(planeados.js:cursorDaRenda, planeados.js:primeiraDesdeACompra), e a janela do
preenchimento diz porque as datas começam ali e não no início do contrato
(cloud/painel.js:CW.fillMissed, planeados.js:planoAntesDaCompra). O teto de
600 períodos (planeados.js:datasEmFalta) fica com os mais recentes, até hoje.
Andava da origem para a frente e parava aos 600: um contrato «desde 1870» numa
casa comprada em 2020 propunha as rendas de 1870 a 1919, e registá-las era
gravar 600 movimentos de uma vez (ticket de QA a3a6d2d4).

## Os Contratos
A lista tem dois desenhos e um HTML só, como a dos Movimentos
(lista-contratos.js:ctLinha). No telemóvel (o canvas M-Contratos) cada
contrato é uma linha dentro do cartão do imóvel: quem — o nome do contrato,
ou os inquilinos —, a parte e até quando, os selos e a renda com a líquida.
A partir de 1100px (D-Contratos) a mesma linha é uma fila de tabela:
Inquilinos · parte, Período (com o selo do estado), Renda, Imposto (com o
porquê da taxa), Líquida e Finanças · avisos. A folha mostra as peças de
um e esconde as do outro (estilos.css:.ct-so-estreito, estilos.css:.ct-cab);
o cabeçalho das colunas vive na moldura, antes da lista viva
(lista-contratos.js:ctCabecalhoDaTabela), pela mesma razão do dos
Movimentos. As colunas são áreas com nome, e em seleção entra à cabeça a da
caixa (estilos.css:.ct-cols).

Cada imóvel é um grupo, com um cabeçalho de classe própria
(estilos.css:.ct-grupo-cab): o nome na letra dos títulos, o que o imóvel é
(lista-contratos.js:ctDescDoImovel — imóvel inteiro, por quartos com
quantos estão arrendados, vago, uso próprio) e, à direita, a renda do mês,
escrita depois de reconciliar (lista-contratos.js:pintarRendasDosGrupos;
«—» sem contrato em vigor). O que o imóvel é entra na assinatura do grupo, e
a renda não (ver «A lista agrupada», em «Tocar num registo é lê-lo»).

A linha tem dois andares. O de fora (estilos.css:.ct-linha) leva o data-lp —
o toque longo e a seleção da nuvem — e é nele que a nuvem pendura, no fim, o
bloco dos por confirmar desse contrato (cloud/painel.js:pendBlock), com as
linhas do cartão dos Planeados (planeados.js:pendLinha): depois de cada
render, só nos Contratos e só depois de se saber o estado do servidor
(cloud/painel.js:decoratePending). O de dentro, onde a seleção põe a caixa,
é o que se toca para abrir a ficha (lista-contratos.js:ctAbrirDaLista), e em
seleção fica quieto. Por isso tocar no Confirmar de um por confirmar não
abre também o contrato: o bloco é irmão do toque que abre, e não filho dele.

Os selos vão do mais grave para o menos (lista-contratos.js:ctAvisos): os
prazos que já avisam — os mesmos do sino, numa passagem só por pintura
(prazos.js:prazosAtivos, lista-contratos.js:ctContextoDaLista) —, nas cores
de prazos.js:pzSelo e com o texto curto da lista («Aviso de não renovação tem de
chegar até 31/10», «Comunicação às Finanças em atraso»,
lista-contratos.js:ctTextoDoPrazo), e «Falta o n.º do contrato» num declarado sem
número. O selo diz o que tem de acontecer e a quem, e a data da oposição e a do
aumento são as da chegada do aviso (KAN-411). Um selo comprido parte em duas
linhas, e o tipo no cabeçalho de um grupo não encolhe: quando não cabe, passa para
a linha de baixo (estilos.css:.ct-grupo-cab, KAN-329). A renda em atraso não se repete na linha: o bloco dos por confirmar
já a diz, com o Confirmar. O estado (lista-contratos.js:ctSeloDoEstado): em
vigor verde, com os dias que faltam a menos de meio ano do fim; por começar
cobalto; terminado cinzento. A AT (lista-contratos.js:ctSeloDaAt):
declarado verde, com o número; por indicar cobalto; não declarado cinzento,
sem cor de aviso (ver «A Declaração resume, não declara»). No telemóvel vão
o estado, quando não está em vigor, e os dois avisos mais graves; no
computador, o estado na coluna do período e os avisos todos na da AT.

Por cima da lista, a pesquisa à vista com o funil e os chips
(lista-contratos.js:ctChipsHtml, que monta o vistas.js:lfCabeca): o estado —
Em vigor, Por começar, Terminados, cada um com quantos há nos imóveis do
âmbito (ver «Padrões de página»; lista-contratos.js:ctCampoEstado, aplicado
pelo lista-contratos.js:ctFiltroRapido) —, o imóvel quando há mais de um com
contratos — os imóveis com contratos, a linha e os grupos de imóveis com
algum deles (componentes.js:imoveisEGruposOpts) —, e a ordenação só no ecrã
largo. Um grupo de imóveis escolhido filtra pelos imóveis dele
(lista-contratos.js:ctNoImovel): as linhas, as contagens do estado e o rodapé
dos imóveis sem contrato em vigor (lista-contratos.js:ctRodapeDaLista). O
«Grupo» do painel é outro filtro, o dos grupos de contratos. A porta
da seleção de vários é o «Selecionar vários» do cabeçalho, e a dica do
computador diz-o. Sem imóveis ou sem contratos não há barra. Por baixo
(lista-contratos.js:ctRodapeDaLista): com
«Em vigor», os imóveis de arrendamento sem contrato em vigor e, havendo
terminados, «ver terminados»; no computador, com a seleção, como se apagam
vários. Não há FAB nem ⋮: o «Novo contrato» está no cabeçalho e no +, e o
vazio sem contratos tem o seu botão. A ficha está em «Tocar num registo é
lê-lo», e o formulário em «Os formulários dizem o que é obrigatório…».

Gerar o PDF passa por uma folha, «Contrato em PDF»
(contrato-pdf.js:ctPdfJanela, contrato-pdf.js:ctPdfFicha — a prancheta
M-ContratoPDF), que abre do botão da ficha, do ⋯ da ficha e do formulário
(o toque longo num contrato entra na seleção): a miniatura do documento com o nome do ficheiro
(contrato-pdf.js:ctPdfNome, que guarda as letras: «T1 Graça» fica «t1-graca»); o que
falta para se poder gerar, a vermelho; o
que vai e o que fica de fora (contrato-pdf.js:ctPdfVerificar — a licença, o
registo, o certificado energético, a frase do pagamento, os dados de cada
pessoa, o inventário, as chaves), cada um com «Completar» a quem o pode
fazer; e o total a entregar na assinatura, com as rendas antecipadas e a
caução. A data que falta diz-se pelo nome — «Falta a data de fim do
contrato», «Falta a data de início do contrato», e «Faltam as datas…» só com
as duas em falta. O «Completar» de uma pessoa abre o formulário dela
(pessoas.js:personModal), e só a quem a pode alterar
(pessoas.js:personEditavel); o meu próprio perfil abre a edição da conta
(CW.editProfile). As maiúsculas da miniatura são da folha: o HTML diz
«Contrato de arrendamento urbano para habitação com prazo certo» e o
estilos.css:.ct-pdf-mini>p põe-lhe o text-transform; o título do ficheiro
gerado (contrato-pdf.js:CONTRACT_XML) fica como está, porque é o texto do
documento. É uma ficha (componentes.js:abrirFicha): completar por cima e voltar
deixa-a com o que mudou. O «Abrir PDF» do rodapé fecha-a, gera e abre o
ficheiro (contrato-pdf.js:ctPdfDescarregar), ou, enquanto falta alguma coisa,
diz a primeira e fica.

Um documento que a app escreve para se ler e assinar abre, e não descarrega
logo (o contrato e o acordo; contrato-pdf.js:pdfGerar, KAN-578 e KAN-585). Na app
para Android, na app de PDF do telemóvel, de onde se guarda, imprime ou envia
(a ponte `abrirPdf`, da APK 38.0); num browser com visor, num separador, com o
título do documento. O botão diz o que vai acontecer neste aparelho
(contrato-pdf.js:pdfRotulo): «Abrir PDF», ou «Descarregar PDF» onde não há como abrir
— um browser sem visor, como o Samsung Internet, a app instalada no iPhone e
uma APK anterior à 38.0. O separador abre-se no próprio toque, com «A preparar
o PDF…», e fecha-se se o ficheiro não chegar a nascer.

O ficheiro tem o aspeto da app no tema claro, seja qual for o da app
(contrato-pdf.js:PDF_COR, contrato-pdf.js:pdfCor). A letra é a da app,
embutida: a Geist no texto e a Bricolage Grotesque nos títulos, em TTF
estáticos só com o latim (web/fonts/geist-400.ttf, geist-600.ttf,
bricolage-grotesque-700.ttf), que se vão buscar uma vez por sessão, só ao
gerar (contrato-pdf.js:pdfLetras). Sem rede, ou sem resposta em 5 s, o PDF
sai na Helvetica, com as larguras dela, e nunca deixa de se gerar. O título
leva um traço cobalto curto; o imóvel e as partes vão em cartões
arredondados de fundo suave; cada cláusula tem o número numa pílula cobalto
ao lado do «CLÁUSULA PRIMEIRA — …», que fica escrito por ser texto legal; o
total vai numa caixa cobalto suave; as tabelas têm o cabeçalho num fundo
suave; as assinaturas vão duas por linha, num traço desenhado. Todas as
páginas têm o rodapé «Feito com o Rendorium» e «Página N de M», escrito no
fim, quando já se sabe o M. O escritor é o mesmo para o Anexo F
(fisco-pdf.js:fiscoPdf), com os quadros num cartão por contrato.

O acordo para acabar o contrato antes do prazo (acordo.js, KAN-578) sai com o
mesmo desenho. Abre das opções da ficha (acordo.js:acordoPossivel diz quando) e
da folha do «Terminar» (acordo.js:acordoNaFolha), já com o dia que lá está. A
folha di-lo logo no princípio: não se entrega nas Finanças.

- Um documento para assinar leva só o que está nas fichas e o que se respondeu. Um dia ou um valor em branco sai com uma linha para escrever à mão, que nunca se parte em duas linhas.
- Nenhum documento dá por feito o que ainda não aconteceu (acordo.js:acordoDias). Com a casa por entregar, a vistoria nem se pergunta, o auto de restituição vai numa página à parte com as assinaturas dele, e o resultado da vistoria escreve-se à mão. Só diz que está tudo cumprido quando não há nada por pagar.
- Uma cláusula não se parte entre duas páginas. As assinaturas vão numa grelha, duas por linha, e nunca ficam sozinhas numa página: a última cláusula vai com elas.
- Uma pergunta de um documento abre na resposta mais comum, e os campos de cada resposta só aparecem com ela escolhida. A que é uma declaração de quem assina (se está tudo pago) não vem respondida: é obrigatória e escolhe-se.
- O que a app já sabe vem escrito no campo: o valor da caução, o local e o dia em que se assina.

Os botões que abrem um campo dentro do formulário do contrato («Escrever outra
taxa», «Outro encargo») são botões pequenos com contorno e letra de ação
(estilos.css:.ct-abre); o imposto abre no lugar do botão, por baixo da renda
líquida, com o campo e a dica dentro de um .form (contrato.js:ctTaxaOutra),
sem nada por cima do campo.

Por baixo de «Este contrato tem alguma particularidade fiscal?», quando as
datas abrem uma isenção com confirmação (a renda antiga do 6H, o
ex-alojamento local do 6F) e nenhuma está escolhida, uma frase nomeia-a, mesmo
com o interruptor desligado (contrato.js:ctParticularidadeCaso).

A comunicação da duração vive à cabeça do cartão «Finanças», num bloco
com a borda de aviso enquanto está por marcar, com o botão para a marcar
(que pede o dia, sem nenhum proposto); marcada, diz «feita»
(contrato.js:ctComunicacaoBloco).

## As Pessoas e as Visitas
«Pessoas» é a porta da casca para os Inquilinos, os Proprietários e os
Colaboradores (navegacao.js:PESSOAS): o segmentado dos três, com quantos há
de cada, é da casca (navegacao.js:abasDaArea), e a vista de cada separador é
só a sua lista, o canvas M-Pessoas (os Colaboradores estão em «Os
colaboradores»).

Por cima, a pesquisa à vista com o funil e os chips (vistas.js:lfCabeca).
Nos inquilinos, o chip do contrato (lista-pessoas.js:pesChips monta o campo;
aplica pelo lista-pessoas.js:pesFiltroRapido): Com contrato ativo, Com
contrato por começar, Sem contrato, cada escolha com quantos lhe cabem («Com
contrato ativo · 2»), e ligado o rótulo curto («Por começar»); nos
proprietários o dos imóveis (Com imóveis, Sem imóveis) e, no ecrã largo ou
ligado, o «Dono de» (o imóvel; ligado, «Dono de T2 Lisboa»). A ordenação
(nome, nº de contratos e renda; nome e nº de imóveis) está no painel e, no
ecrã largo, no chip «Ordenar». Sem os Contratos (ou os Imóveis) ligados não
há os chips deles. O «Todos» não leva número: o segmentado da casca já o
diz.

Por baixo, um cartão com uma linha por pessoa (lista-pessoas.js:personCard,
o .linha da casa com o avatar no lugar do ícone; estilos.css:.pes-lista,
estilos.css:.pes-linha): o avatar com as iniciais (pessoas.js:pesAvatar —
cinzento num inquilino sem contrato que conte), o nome, o que diz dela e, à
direita, a renda. Num inquilino, onde mora: «Mora em X» (ou «X · Quarto
2»), «Vai morar em X a partir de dd/mm/aaaa» com o selo «Por começar» a
cobalto, «Morou em X até dd/mm/aaaa», ou «Sem contrato»; a renda é a dos
contratos em vigor (pessoas.js:pesContratos). Num proprietário, os imóveis
de que é dono e a renda que lhe cabe — só nos imóveis meus, na quota dele
(pessoas.js:pesRendaDoDono). A lista é a das outras contas Rendorium com
quem partilho (pessoas.js:donosComPartilha): uma casa em comum, uma ligação
ativa — mesmo sem casas — ou um grupo partilhado. Não estou eu, nem quem só
é referido nos movimentos (contas apagadas, ex-comproprietários), e não há
fichas de proprietário feitas à mão: o vazio diz que a lista se enche ao
ligar-se a outra conta, por baixo, sem botão de criar. Sem o serviço que alimenta a linha, ela diz o
contacto. No computador a linha é uma grelha com mais uma coluna, o
contacto (estilos.css:.pes-contacto).

Onde se escolhe entre proprietários, o meu nome leva « (eu)» no fim
(acessos.js:rotuloDoDono): no formulário do movimento e nos grupos de
proprietários — no seletor de adicionar, nos chips dos membros e no resumo
do cartão (definicoes.js:gMemberName). Com um só proprietário, ou sem
sessão, não há que distinguir. O avatar continua com as iniciais do nome.

Os selos dizem o que pede atenção, e só o que a app sabe: «Renda em atraso»
a vermelho, pelo planeado da renda (pessoas.js:pesRenda — com os Planeados
ligados e o estado do servidor já chegado), e o cartão de cidadão a caducar
(pessoas.js:pesSeloCC), com a janela e as cores dos prazos
(prazos.js:PZ_ANTECEDENCIA, prazos.js:pzUrg, prazos.js:pzSelo) e o critério
do «Pede atenção»: um inquilino com contrato que ainda não acabou, ou um
proprietário.

Não há FAB nem ⋮: o «Novo inquilino» está no cabeçalho e no +
(navegacao.js:pintarAcaoDoCabecalho); os Proprietários não têm ação de criar, e as opções de uma
pessoa estão no ⋯ da ficha (pessoas.js:personView). O vazio tem o seu botão
(vistas.js:saida). A ficha está em «Tocar num registo é lê-lo»; o «Acertar
contas» das contas entre proprietários tem 44px no dedo
(estilos.css:.pes-contas), como os .btn.sm das fichas do imóvel e do
contrato.

Os formulários da pessoa (Novo e Editar inquilino, O meu perfil) e da visita (Marcar e Editar visita) dizem o erro no campo
(componentes.js:falhaCampo): o nome; quem vem, o imóvel, a data, e o fim
antes do início. Escolher o imóvel da visita repinta o corpo e larga o erro
(visitas.js:visPropMudou). O Início e o Fim da visita vão lado a lado também
no telemóvel, em duas colunas iguais que enchem a linha por igual
(visitas.js:visBody, estilos.css:.vis-par —
repeat(2,minmax(0,1fr)), 46px de altura): numa .row empilhavam-se abaixo dos
520px, dois campos a toda a largura para «14:30»; encostados à esquerda na
largura da hora, ficavam descentrados e com um vazio à direita.

As Visitas (visitas.js:vVisits, o canvas M-Visitas) abrem com a pesquisa à
vista, o funil e os chips Imóvel, Estado e Desfecho (visitas.js:visChipSel
monta cada campo, com as escolhas do visitas.js:visOpcoesDoFiltro), e o
«Dias e horas» (visitas.js:visChips), que leva ao painel com o foco no
primeiro dia (vistas.js:lfAbrirEm) e, ligado, diz o intervalo com o × que
limpa os quatro limites (visitas.js:visLimparChip); desligado, só no ecrã
largo. No painel, a grelha tem o imóvel e o estado, os dias («Dia — de»,
«Dia — até»), as horas de início e o desfecho (visitas.js:visIntervalo dá
os dois campos de cada intervalo, que contam como um). O rótulo de cada
campo é o nome inteiro, à vista e para o leitor de ecrã. Por baixo,
«Próximas» e «Passadas», cada uma com quantas são e as linhas num cartão
(estilos.css:.vis-lista); no computador, lado a lado (estilos.css:.vis-grupos).
Com visitas de mais de uma origem, as Próximas e as Passadas vivem dentro de
cada secção da origem (ver as listas por origem, em «Padrões de página»). Um filtro sem resultados usa o vazio de sempre
(vistas.js:vazioFiltro). Sem imóvel nenhum, o vazio leva a adicionar um, como o
dos Contratos; a frase de quem colabora só aparece a quem tem o imóvel de outra
pessoa (visitas.js:vVisits).

A linha de uma visita (visitas.js:visCard) começa pelo bloco da data
(visitas.js:visBlocoData): o dia em grande e, por baixo, «hoje», «amanhã»,
«ontem» ou o mês — hoje a cheio em cobalto. Segue-se quem vem, a hora e o
imóvel, com «daqui a N dias» ou «há N dias» quando é dentro da semana, quem
a marcou quando não fui eu, e os selos (visitas.js:visSelos) — à direita nas
que vêm, por baixo nas passadas. As cores do estado são as da Agenda
(visitas.js:VIS_COR, as do calendario.js:calDiaPanel): agendada cobalto,
realizada verde, faltou âmbar, cancelada cinzenta; as do desfecho
(visitas.js:VIS_COR_DESF): interessado verde, a pensar cobalto, sem
interesse cinzento. A mesma linha serve as próximas visitas na Visão geral
de quem colabora (painel-geral.js:proximasVisitasColab), sem o cartão à
volta. Também aqui não há FAB nem ⋮: o «Marcar visita» está no cabeçalho, no
+ e no vazio, e as opções de uma visita no ⋯ da ficha (visitas.js:visView).
As folhas das opções de uma pessoa e de uma visita (lista-pessoas.js:lpPessoa,
visitas.js:lpVisita) continuam registadas como o handler do prefixo, e o
componentes.js:lpMenu continua a abri-las — é por elas que os outros serviços
juntam opções (lpExtras) —, mas o toque longo na lista já não as abre.

Os Inquilinos e as Visitas selecionam-se como as Casas: o toque longo entra
na seleção de vários com o tocado já marcado (cloud/selecao-listas.js:lpLongo
→ cloud/selecao-listas.js:CW.selLEntrar); já em seleção, marca e desmarca
como o toque (cloud/selecao-listas.js:CW.selLTocar). Os Proprietários e os
Colaboradores não têm seleção, e as visitas da Visão geral também não
(painel-geral.js:proximasVisitasColab usa a mesma linha, mas a seleção só
existe no separador das Visitas). O «Selecionar vários» do cabeçalho é o das
Casas (cloud/selecao-listas.js:selLCabecalho): a base não pinta lá o funil
(vistas.js:LF_COM_CABECALHO), e quem o mostra é a camada da seleção, como nos
Planeados.

Os tipos da seleção das listas são 'prop', 'ct', 'ten' (inquilinos), 'vis'
(visitas), 'rec', 'tpl' e 'grp' (os grupos, no separador Grupos)
(cloud/selecao-listas.js:TABS_SEL). O id de cada
cartão lê-se pelo começo do data-lp do tipo
(cloud/selecao-listas.js:selLPrefixo, cloud/selecao-listas.js:selLIdDe,
cloud/selecao-listas.js:selLDoLp): os inquilinos usam o data-lp das pessoas,
«per:tenant:<id>», e um «per:owner:<id>» não é de nenhum tipo. As contagens
dizem o plural e o género certos (cloud/selecao-listas.js:selLPalavras):
«1 inquilino», «nenhum inquilino», «2 visitas», «nenhuma visita»; na barra,
«2 selecionadas» nas visitas, e sem nada marcado «toca nos inquilinos» ou
«toca nas visitas»; a caixa de tudo diz «Marcar todas as visitas à vista».

A caixa entra à cabeça da linha: na do inquilino antes do avatar, na da
visita antes do bloco da data, à altura dele
(cloud/selecao-listas.js:selLDecorar; no estilos.css, a secção
«ajustes-v40-5: 1.3»). No computador a grelha da linha do inquilino ganha à
cabeça a coluna da caixa (estilos.css:body.lst-sel, a regra da
.linha.pes-linha). A linha
marcada leva o fundo cobalto suave dos Contratos e um filete cobalto à
esquerda, que o escurecimento forçado do Samsung Internet não come
(estilos.css:.pes-lista>.pes-linha.sel-on-card); o avatar e o selo cobalto
ficam no fundo do cartão, para não sumirem nela.

Quem não se pode levar não se marca: um inquilino que não posso apagar (as
regras do pessoas.js:delPerson — motivoRecusa com a casa do inquilino e
'tenant.add', pessoas.js:personApagavel; nunca o meu perfil), uma visita que
não posso alterar nem apagar (cloud/selecao-listas.js:selLRecusa). A linha
fica atenuada, sem caixa, com aria-disabled; tocá-la (ou o toque longo nela)
diz porquê, e a caixa de tudo deixa-a de fora
(cloud/selecao-listas.js:selLMarcaveis). Marcar e só ouvir a recusa no fim
era um botão que serve para ouvir «não podes».

Apagar vários inquilinos (cloud/selecao-listas.js:selLApagarInquilinos):
confirmação com quantos e os contratos de que saem («Saem de 2 contratos,
que se mantêm.»; com um só, o nome; só com os Contratos ligados se fala
deles); a ficha sai da lista e o id sai dos contratos. O Anular repõe as
fichas, e cada uma no seu lugar nos contratos, sem tirar quem lá tenha
entrado entretanto; os documentos só saem do IndexedDB quando o Anular
expira. Com rendas de um ano por entregar nos contratos deles, a confirmação
diz o que a Declaração perde, como a ficha — com um, a mesma frase dela
(cloud/selecao-listas.js:selLAvisoInquilinos); apagar contratos pela seleção
diz o mesmo de cada um (cloud/selecao-listas.js:selLAvisoContratos).

Nas visitas a barra tem Realizada, Falta e Apagar. Realizada e Falta só
estão ligadas com todas as marcadas agendadas e que posso alterar
(cloud/selecao-listas.js:selLVisPode,
cloud/selecao-listas.js:selLPintarVisitas), com a razão dita («Só as
agendadas se marcam como realizadas ou falta.»); mudam todas de uma vez, e o
Anular devolve a cada uma o estado que tinha
(cloud/selecao-listas.js:CW.selLVisEstado). Apagar várias pergunta antes e
tem o Anular (cloud/selecao-listas.js:selLApagarVisitas). A barra é a das
Casas, com as ações numa segunda linha no telemóvel (ver a seleção dos
Planeados, em «Os Movimentos»).

## Os Movimentos
A lista tem dois desenhos e um HTML só, porque a assinatura da linha viva é
uma (lista-movimentos.js:txLinhaHtml; ver «O motor das listas»). No
telemóvel (o canvas M-Movimentos), o quadrado do ícone na cor do tipo
(lista-movimentos.js:txTomDoTipo — receita verde, despesa laranja, prestação
roxa, dívida e acerto em cobalto), o título, a linha curta «dd/mm · imóvel ·
quem» e o valor com o sinal e a cor. A partir de 1100px (D-Movimentos) a
mesma linha é uma fila de tabela: Data, Descrição (com o tipo e o que mais
diz por baixo), Imóvel, Categoria, Pago · recebido e Valor. A folha mostra
as peças de um e esconde as do outro (estilos.css:.mov-linha,
estilos.css:.mov-cab). O cabeçalho das colunas vive na moldura, logo antes
do #txLista (lista-movimentos.js:txCabTabela): dentro dele, o reconciliar
tirava-o, por não ter chave. A coluna de um serviço desligado sai, na linha
e no cabeçalho.

A ficha pinta o montante com a mesma cor da linha (movimento.js:txFicha usa
o txTomDoTipo): o âmbar é só para aviso, e não para uma prestação ou uma
dívida. A frase da parte na linha da lista (estilos.css:.mov-parte, a 13px
como a linha curta, com reticências) e a fila de cada dono na divisão do
formulário (estilos.css:.mov-pfila, movimento.js:partesDaDivisaoHtml) têm
classes suas.

Os meses: o título na letra dos títulos, com «saldo +306,20 €» à direita,
escrito depois de reconciliar (lista-movimentos.js:pintarListaTx); as linhas
de cada mês num cartão só, separadas por um traço (estilos.css:.mov-lista).
O título do mês é o mesmo dentro e fora da seleção, sem caixa (ver «Entrar na
seleção é como nas Casas»).

A ordem da lista é a da data, e no mesmo dia a da hora a que cada movimento
foi adicionado (dados.js:txPorDataECriacao): do mais recente para o mais
antigo, o adicionado depois fica em cima — o último que se registou num dia
é o primeiro desse dia. A hora é o campo criado do movimento (ms, o
Date.now() de então), que o normTx dá a um movimento novo — um objeto sem id:
o formulário, um planeado confirmado, as partes de um lote, as estimativas,
o Splitwise, o liquidar — e guarda quando já vem. Um movimento de antes do
carimbo fica sem o campo, e não com uma data inventada, que o fazia mudar e
subir ao servidor; no comparador conta como 0, por isso fica abaixo dos
novos do mesmo dia e dois antigos empatam como sempre empataram. Editar
mantém-no (o formulário parte de uma cópia com id, e aplicar um modelo a um
movimento guardado também o guarda: planeados.js:applyTemplate), e a fusão a
três trata-o como qualquer campo. Os modelos e os planeados não o levam (não
está no TX_TPL_KEYS): cada movimento que deles nasce tem o seu. Pelo valor, o
empate vai pela data e pelo criado, sempre ascendente. A lista de um
indicador (cloud/painel.js:kpiTxs) e a dos movimentos de um contrato
(contrato.js:ctVerMovimentos) usam o mesmo comparador, do mais recente para o mais
antigo.

Por cima da lista, os totais são o kpi da casa, compacto
(estilos.css:.mov-tot): Receitas, Despesas, Prestações (roxo, a classe
.prest), as dívidas a terceiros em cobalto (estilos.css:.mov-div) e o Saldo
a tinta, com «· N movimentos». No telemóvel correm numa fila que se arrasta
de lado.

A pesquisa está sempre à vista, com o botão dos filtros ao lado e quantos
estão ligados (lista-movimentos.js:txBarraHtml); a lupa é uma máscara na
folha (estilos.css:.mov-lupa). Por baixo, os filtros em chips
(lista-movimentos.js:txChipsHtml): o período, o tipo, o imóvel, a categoria
e quem pagou ou recebeu, cada um o menu da casa vestido de chip
(lista-movimentos.js:txChipSel), com o × que limpa só esse
(lista-movimentos.js:txLimparFiltro). O período escolhe um ano inteiro, ou
abre o painel para as datas (lista-movimentos.js:txChipPeriodo). Os filtros
comuns são um chip no ecrã largo e chips no painel. O «Limpar» aparece
sempre que há alguma coisa para limpar, a pesquisa incluída, em todos os
ecrãs (lista-movimentos.js:txFiltrosN); a fila parte em duas linhas quando
não cabe, e no dedo acerta-se em 46px (estilos.css:.mov-chips).
«Pago ou recebido por X» são só os movimentos que X pagou ou recebeu
(lista-movimentos.js:txMatch): os sem pessoa ficam de fora. O interruptor
«Incluir movimentos sem pessoa atribuída» só existe sem pessoa escolhida:
com uma, sai do painel e não conta no funil, no «Limpar», no resumo nem no
chip «Só com pessoa atribuída».
As listas dos chips flutuam presas ao ecrã, com largura para se lerem e sem
sair dele pelo lado (cloud/filtros.js:popAnchor).

O painel dos filtros tem o desenho do M-Filtros e continua a ser o painel
ancorado, que não tapa a lista: o título com o Limpar (que conta a
pesquisa) e o Fechar, «Aplicam-se ao mexer · N movimentos» e, em secções sem
nome (vistas.js:filtrosEmSeccoes), os filtros comuns, o tipo em chips (role
radio) e as etiquetas; os seletores — o imóvel, a categoria, a subcategoria,
quem pagou ou recebeu; o «De» ao lado do «Até»; o «Ordenar por» ao lado da
«Ordem»; e no fim o interruptor dos movimentos sem pessoa
(lista-movimentos.js:txFilterBody, lista-movimentos.js:txPorTipo). Na grelha a opção vazia diz só «Todos»,
«Todas» ou «Qualquer um»; os chips continuam com as listas inteiras
(lista-movimentos.js:txOpcoesImovel, lista-movimentos.js:txOpcoesCategoria).
O interruptor vai num <label> com o texto, de 44px (estilos.css:.mov-interr):
o toque no texto chega ao botão. No ecrã largo o painel cresce até 16px do
fundo do ecrã; quando rola por dentro — no telemóvel não cabe por baixo da
pesquisa —, uma sombra na borda diz que há mais (estilos.css:.mov-filtros-card:
duas tampas em background-attachment:local sobre duas sombras em scroll).

A seguir ao tipo, o painel tem a linha «Etiquetas»
(lista-movimentos.js:txEtiquetasHtml): um chip por etiqueta, de escolha
múltipla (aria-pressed, o visto só no ligado), num role="group" com rótulo e
a nota «Basta uma das escolhidas.». Oferecem-se as etiquetas da lista mestra
(db.settings.tags, pela ordem de lá), as que os movimentos usam fora dela
(por ordem alfabética) e as escolhidas que já não existem, para se poderem
desligar (lista-movimentos.js:txEtiquetasDisponiveis). Sem etiquetas na
conta, a linha não aparece. Um movimento passa se tiver PELO MENOS UMA das
escolhidas (lista-movimentos.js:txTemEtiqueta, chamada no txMatch); o estado
é o global txEtiq (um array de nomes, trocado sempre por um novo), que só os
Movimentos leem. As etiquetas contam como UM filtro no funil, sejam uma ou
várias, como as datas (lista-movimentos.js:txFilterCountSem); o resumo diz
«etiqueta X» ou «etiquetas X ou Y». Com etiquetas escolhidas, a fila dos
chips ganha um chip ligado, «Urgente +2» (a primeira e quantas mais,
lista-movimentos.js:txRotuloEtiquetas), cortado com reticências a 200px: o
texto abre o painel com o foco na primeira escolhida
(lista-movimentos.js:txEtiqAbrir), o × limpa-as, e o nome inteiro está no
aria-label; desligado não há chip, porque o menu da casa é de escolha única.
Saem com o «Limpar», com o limpar dos estados vazios e com o × do chip.
Um aviso da Declaração leva aos Movimentos já filtrados
(navegacao.js:goMovimentos): o ano, o imóvel, a categoria pelo id, o tipo e
o contrato — este num chip com ×, que sai ao deixar os Movimentos (o txCt),
e uma receita nova a partir do filtro já vem ligada a ele
(lista-movimentos.js:newTxFromFilters).
Tocar num chip da linha (lista-movimentos.js:txPorEtiqueta) repinta o painel
por dentro e devolve o foco ao chip novo da mesma etiqueta. Um filtro comum
não guarda etiquetas: aplicá-lo limpa as escolhidas
(definicoes.js:aplicarFiltroComum), e com etiquetas escolhidas nenhum filtro
comum aparece ligado (lista-movimentos.js:txComumLigado). Apagar uma
etiqueta nas Definições tira-a também do filtro (definicoes.js:delTag). Um
movimento novo (newTxFromFilters) não herda as etiquetas do filtro: com
várias escolhidas não se sabe quais pôr. No dedo, os chips da linha e o chip
rápido têm 44px (estilos.css:.mov-etiq, estilos.css:.mov-chip-etiq).

Para selecionar vários, o botão do cabeçalho é o «Selecionar vários», a
caixa com o visto (icones.js:caixaVisto; cloud/selecao.js:patchHdrSel, e o
embrulho do hdrFiltToggle). Fora da seleção entra; em seleção sai, como o das
Casas, mas a folha esconde-o (estilos.css:body.sel-on, a regra
#hdrFilt.mov-hdr-sel): a barra do fundo tem o Cancelar e as ações. Em
seleção o título dá lugar à caixa de tudo e à contagem (#selCab: «2
movimentos», «nenhum movimento», «toca para marcar tudo»), como o #selLCab
das Casas, e a caixa de tudo é focável (tabindex) — Enter e Espaço marcam
tudo. Na tabela do ecrã largo as caixas estão sempre à vista: fora da seleção
existem com a classe .fora, que a folha só mostra a partir de 1100px — a
mesma largura que o cloud/selecao.js:selNaTabela lê —, e marcar uma entra na
seleção com essa linha, ou com tudo pela caixa do cabeçalho da tabela
(cloud/selecao.js:CW.selEntrar, cloud/selecao.js:CW.selEntrarTodos);
desmarcar a última termina-a (cloud/selecao.js:selSairSeVazio). O título do
mês da tabela não tem caixa: o nome fica na coluna da Data
(estilos.css:.mov-tabela). Aí o «Selecionar vários» do cabeçalho sai, porque
as caixas já são a porta. O Editar e o Apagar de um movimento sozinho estão
na ficha, que é o que tocar na linha abre.

A linha marcada tem o realce dos cartões das Casas (estilos.css:.sel-on-card,
cloud/selecao.js:selPintar): o fundo das linhas dos Contratos (--accent-soft)
e o contorno no --accent — o traço de cima é o do .sel-on-card e os outros
três lados uma sombra por dentro, para duas linhas marcadas seguidas não
ficarem com um traço triplo entre elas; a primeira linha do mês leva o anel
inteiro, e no telemóvel as pontas da primeira e da última acompanham a curva
do cartão. Com o escurecimento forçado do Samsung Internet a marca lê-se pela
cor da frente: o contorno e a caixa cheia com o visto (medido: contraste 2,95
entre a caixa marcada e a vazia).

Os Imóveis, os Contratos, os Inquilinos, as Visitas e os Planeados têm o
mesmo cabeçalho de seleção: fora dela, o «Selecionar vários» (a caixa com o
visto e o nome do dos Movimentos, também no «Selecionar vários» do kebab),
que entra sem nada marcado (cloud/selecao-listas.js:CW.selLEntrar) e some sem
cartões à vista; em seleção, o título dá lugar à caixa de tudo e à contagem
(«nenhum imóvel», «2 contratos», «nenhum inquilino», «2 visitas»;
cloud/selecao-listas.js:selLCabNovo,
cloud/selecao-listas.js:CW.selLTodos — a .sel-cab dos Movimentos), e o botão
esconde-se (estilos.css:body.sel-on #hdrFilt.lst-hdr-sel). O toque longo
entra no mesmo cabeçalho; antes deixava-o vazio, só com o hambúrguer e a
nuvem. Ao contrário dos Movimentos, a caixa de tudo e o «Selecionar vários»
ficam no ecrã largo (estilos.css:.lst-sel-cab, com a classe body.lst-sel),
porque estas listas não têm caixas na tabela.

A barra das ações dos Movimentos (cloud/selecao.js:selBarraHtml) é a das» e acabam em «…que repõe a categoria, a subcategoria, as etiquetas e a coluna.» por:

A barra das ações dos Movimentos (cloud/selecao.js:selBarraHtml) é a das
Casas: × Cancelar, a contagem ao meio — «2 selecionados», e sem nada marcado
«toca nos movimentos», como o «toca nos cartões» delas — e as duas ações dos
Movimentos, as mesmas em todos os tamanhos: Editar e Apagar N, paradas sem
nada marcado (data-precisa). O Editar é a porta de tudo o que se muda de uma
vez (categoria, subcategoria, coluna no Anexo F, etiquetas): não há botões
à parte para uma só destas coisas. É um nó do body, posto como o das Casas
(cloud/selecao.js:selBarraPor): fica de render para render, a selCabPintar
só lhe acerta os números. Não é da vista: não anda com o #view.

No telemóvel tem duas linhas: em cima o Cancelar e a contagem, com o quanto
somam por baixo («somam −223,61 €», cloud/selecao.js:selSomaTexto); em baixo
o Editar e o Apagar lado a lado, a meias, com o ícone à frente do rótulo e
48px de alto (cloud/selecao.js:selBotaoHtml, estilos.css:.sel-fundo.mov-sel).
A contagem fica ao meio da barra: as duas colunas de lado repartem o resto,
e a do Cancelar só cresce o que ele precisar. A barra abre espaço por baixo
da lista e sobe o «Topo» flutuante (estilos.css:body.sel-mov, a classe que o
render da seleção põe).

A partir de 901px é a barra azul-noite das Casas e do canvas, numa linha:
× Cancelar, «N selecionados · somam X» ao meio, «Editar» e «Apagar N». Os
botões têm os fundos dos véus da barra lateral — --side-hover em repouso,
--side-on por baixo do rato, este só em @media(min-width:901px) and
(hover:hover) and (pointer:fine). A soma não se corta (estilos.css:.sel-fundo,
o .sel-info com flex:1 0 auto): sem lugar, os botões descem. A janela do
Editar (cloud/selecao.js:CW.selEditar, «Editar N movimentos») tem a
categoria, a subcategoria, a Coluna no Anexo F (cloud/selecao.js:selColunaHtml)
quando a seleção tem despesas que a levam, e as etiquetas como chips com
aria-pressed quando há etiquetas definidas. A coluna tem «— não mexer —»,
«Pela categoria» (tira a escolha à mão) e as colunas de dados.js:IRS_COLUNAS.
Não a levam as receitas (numa receita o Anexo F lê a categoria), o AIMI, as
despesas onde o Anexo F não se aplica (movimento.js:txAnexoFAplica) e as
obras antes do arrendamento num dia com contrato em vigor
(cloud/selecao.js:selColunaRecusa); a dica diz a quantas vale e porquê
(cloud/selecao.js:selColDica). Com a categoria e a coluna na mesma janela,
a coluna escolhida manda. As linhas que não posso alterar
(acessos.js:podeEditar, movimento.js:recusaDoLote) ficam fora do Aplicar
inteiro, e a janela e o aviso dizem-no. O Aplicar tem o Anular
(componentes.js:comDesfazer), que repõe a categoria, a subcategoria, as
etiquetas e a coluna.

Entrar e sair da seleção não mexe na página: a linha tocada fica debaixo do
dedo. O render mede as abas da área só com a vista inteira, depois do
«depois» do separador (vistas.js:render, navegacao.js:abasAssentar), e a
seleção dos Movimentos veste o cabeçalho e o body antes de o render pintar
(cloud/selecao.js:selVestirPagina).

A seleção diz um número e um verbo. A confirmação de apagar soma com o sinal
do dinheiro, como a barra (cloud/selecao.js:CW.selApagar usa o selSomaTexto):
somar os valores sem sinal dava «+1 195,00 €» na barra e «1 305,00 €» na
janela. E o verbo é «Apagar» em tudo — no botão da barra, no título da
confirmação («Apagar N movimentos») e no aviso («N movimentos apagados.»).
Na seleção dos imóveis e dos contratos é o mesmo, e o que vai junto diz-se
com o plural certo (cloud/selecao-listas.js:selLVaoJunto: «Vão junto 2
contratos e 5 movimentos.», «Vai junto 1 contrato.», «Sem contratos nem
movimentos ligados.»). O «Selecionar vários» que entra no menu de um imóvel ou de um
contrato veste uma classe (estilos.css:.card.sel-varios), e não um cssText.

Na seleção dos imóveis marcam-se também os que não criei, e o Apagar tem UMA
confirmação, como a dos grupos (cloud/selecao-listas.js:selLApagarImoveis, a
frase em cloud/selecao-listas.js:selLImoveisFrase). O título começa sempre
por «Apagar», para o botão ser vermelho: «Apagar 2 imóveis» só com os meus ou
só com os de outros, e «Apagar 1 imóvel e sair de 2» com os dois. De um só
imóvel de outra pessoa, a frase é a da ficha; de vários, a de
cloud/selecao-listas.js:selLSaidaFrase; com os dois, acaba em «O Anular só
repõe os teus.». Nos meus com outros donos, a frase diz quem mais os perde
— também nos meses em que foi dono — e oferece «Transferir o controlo»
(cloud/selecao-listas.js:selLAvisoPartilhados); sair de vários diz o mesmo
que sair de um: a quota a partir de hoje, as de antes guardadas até ontem, e
o PDF e a folha de cálculo dos anos por entregar. Os meus apagam-se na base, com o Anular
(cloud/selecao-listas.js:selLApagarImoveisLocal); dos outros saio no
servidor. Os pedidos vão todos, um que falhe não trava os outros, e o aviso,
um só, espera pelas respostas e diz o que ficou como estava
(cloud/selecao-listas.js:selLImoveisAviso).

Nos Planeados seleciona-se vários de um de dois tipos: os planeados ('rec')
ou os modelos ('tpl'), nunca os dois (cloud/selecao-listas.js:TABS_SEL, os
dois no separador 'recurring'). O ☑ do cabeçalho entra com os planeados — ou
com os modelos, sem planeados à vista (cloud/selecao-listas.js:selLTipoDe)
— e some sem nenhum dos dois (cloud/selecao-listas.js:selLHaCartoes).
Entrar com um tipo esquece o outro (cloud/selecao-listas.js:CW.selLEntrar);
em seleção, os cartões do outro tipo ficam atenuados (estilos.css:.sel-fora)
e tocá-los vai ao cloud/selecao-listas.js:CW.selLOutro — sem nada marcado a
seleção passa a esse tipo com ele marcado; com marcas, um aviso diz
«Seleciona planeados ou modelos, não os dois» e as marcas ficam. O toque
longo num planeado ou num modelo entra na seleção desse tipo com ele marcado
(cloud/selecao-listas.js:lpLongo), mesmo num que não posso silenciar nem
apagar, como nos imóveis: as ações da barra recusam com a razão e contam os
que ficam de fora.

A barra de baixo é a das Casas em todos os tipos
(cloud/selecao-listas.js:selLBarraHtml): × Cancelar com o nome à vista, a
contagem ao meio e as ações. Imóveis, contratos, inquilinos e modelos: só o
Apagar, numa linha. Planeados e visitas (cloud/selecao-listas.js:SEL_ACOES):
a contagem com a razão de uma ação estar fora por baixo (#selLPorque,
aria-live), e as ações numa segunda linha no telemóvel — a .sel-l-quebra
ocupa a largura toda (estilos.css:.sel-l-duas); no ecrã largo, uma linha só.
As ações com data-sel-l-precisa desligam-se sem nada marcado
(cloud/selecao-listas.js:selLPintar).

Nos planeados as ações são o Silenciar ou o Reativar (#selLMudo) e o Apagar.
O silêncio segue os marcados (planeados.js:recMudoDaSelecao): todos ativos,
Silenciar; todos silenciados, Reativar; misturados, nenhum dos dois, e a
razão dita por baixo da contagem (#selLPorque) — um botão só não diria o que
faria a cada um. A barra mostra a contagem também no telemóvel, como as
outras, e o Cancelar não encolhe para só o ×: com as ações na segunda linha,
a contagem, o nome do Cancelar e as ações cabem nos 375px.

As regras de cada planeado são as de um só, e vivem uma vez em
planeados.js: silenciar e reativar pedem o que o skipRec pede
(planeados.js:recMudarVarios, motivoRecusa com 'confirmar'); apagar segue o
delRec (planeados.js:recApagarVarios → recTirar): a renda automática
desliga o autoRec do contrato, a prestação o da hipoteca, e um da ficha do
imóvel (IMI, condomínio, seguro) põe o valor a zero e leva as prestações
irmãs. Os que não posso ficam de fora e o aviso conta-os. A confirmação de
apagar vários diz o que os automáticos arrastam e quantos ficam de fora
(planeados.js:recApagarFrase); o Anular repõe os planeados, os autoRec e os
valores da ficha (planeados.js:recRepor). Os modelos apagam-se como pelo
delTpl, com o Anular (planeados.js:tplApagarVarios).

Ao entrar na seleção as caixas desvanecem
(cloud/selecao-listas.js:selLEntrou, estilos.css:[data-selbox].sel-entra, o
veuEntra no --medio com a --curva-entra); marcar e as repinturas de fundo
não as voltam a animar. Cada cartão diz se está marcado ao leitor de ecrã
(aria-pressed, cloud/selecao-listas.js:selLPintar), e a caixa desenhada fica
escondida dele.

## Os Planeados, os Créditos e a Agenda
Os Planeados (planeados.js:vRecurring, o canvas M-Planeados) são, por esta
ordem: a faixa de quem vem de trás, o cartão «Por confirmar», a pesquisa à
vista com o funil e os chips (vistas.js:lfCabeca), a lista num cartão e os
Modelos em chips, com o valor quando o têm. Os chips são o estado, o tipo e,
no ecrã largo, o imóvel. O imóvel tem todos os imóveis, a linha e os grupos
de imóveis com planeados ou modelos (planeados.js:recGrupoTemPlaneados); um
grupo escolhido mostra os planeados e os modelos dos imóveis dele e os do
próprio grupo (planeados.js:recNoImovel), e as contagens seguem-no. Nos
Créditos, o imóvel tem os imóveis com hipotecas, a linha e os grupos com
hipotecas, e um grupo escolhido mostra as hipotecas dos imóveis dele
(creditos.js:vCredits). O estado (planeados.js:REC_ESTADOS, aplicado pelo
planeados.js:recChip — o mesmo lf('lrec').st do seletor do painel) tem
Automáticos, Personalizados, Silenciados, Por confirmar e Em dia, cada um com
quantos há pelos olhos dos outros filtros; ligado diz o rótulo curto. A
ordenação diz a de sempre, a «Próxima data». Cada linha da lista (planeados.js:recLinha) diz
a periodicidade com o dia («mensal, dia 5», planeados.js:recRepete) e a
próxima data; o tipo, o imóvel e a categoria; o selo da origem e o do
estado; e o valor. O selo da origem (planeados.js:recOrigem) é roxo «da
hipoteca», cobalto «do contrato», e cinzento «do imóvel» e «personalizado»
(o que a pessoa criou; o filtro guarda-o como 'manual'). Não há FAB nem ⋮:
o «Novo recorrente» está no cabeçalho e no +, o modelo novo no + (à cabeça,
nos Planeados) e no vazio «Sem modelos», as opções no ⋯ da ficha, e o toque
longo seleciona vários (ver a seleção dos Planeados, em «Os Movimentos»).

No dedo, os chips dos Modelos têm 44px (estilos.css:.plan-modelo), sem o
::after das irmãs: a fila rola de lado e cortava-o. Com filtros, os vazios
são o vazio dos filtros, com «Limpar filtros» (vistas.js:vazioFiltro), na
lista e nos Modelos; e com um estado que não o «Personalizados» —
Automáticos, Silenciados, Por confirmar ou Em dia — a secção dos Modelos
sai, porque um modelo não tem estado.

O que está por confirmar conta-se por data, e não por planeado: três meses de
renda por confirmar são três rendas, no cartão, no crachá, no aviso ao abrir, no
sino, nos Imóveis, na Agenda e no email (planeados.js:recDatasPorConfirmar,
planeados.js:recNPorConfirmar, planeados.js:recNEmAtraso,
avisos-atraso.js:datasEmAtraso). As datas contam-se a partir do next, porque o
datasEmFalta também traz as que a pessoa recusou. O selo diz «3 rendas em
atraso», ou «3 em atraso» quando não são só rendas
(planeados.js:recEmAtrasoTexto), e o total soma todas as datas
(planeados.js:recValorPorConfirmar). Um planeado com mais do que uma diz os meses
e o total na sua linha: «out, nov e dez por pagar · 1 800,00 €»
(planeados.js:recPorPagarTexto). O «Confirmar» continua a confirmar uma de cada
vez. No «Preencher» de várias rendas, um mês deixado vazio fica por pagar, e o
planeado pára nele (painel.js:fillParaEm); só numa renda, um mês já registado à
frente salta-se quando lá se chega (planeados.js:recAdvance).

O cartão «Por confirmar» (planeados.js:pendingCard) diz o estado no selo de
cada linha (planeados.js:recSelo), sem borda colorida. O cabeçalho diz
quantas estão em atraso (num selo vermelho), o total e quantas esperam. O
total soma com o sinal das linhas (planeados.js:pendTotal): o que entra
soma, o que sai (a prestação incluída) subtrai, uma transferência conta
zero; verde (.pos) quando dá zero ou mais, laranja (.neg) com o − quando dá
menos — somar todos os montantes como positivos contradizia as linhas por
baixo. O cabeçalho abre e fecha a lista, fechada por omissão
(planeados.js:pendToggle; ver «O que é longo abre fechado»); as em atraso
vêm primeiro. Cada linha (planeados.js:pendLinha) tem o nome, de onde é e quando («entre 01/10 e
08/10», planeados.js:recQuando), o valor com a cor do dinheiro — verde o que
entra, roxo a prestação, laranja com o − o resto do que sai
(planeados.js:recValor) — e o selo; tocar no texto abre a ficha
(planeados.js:recView). O texto e o valor andam juntos
(estilos.css:.plan-pend-topo): quando a linha não chega, só as ações descem
— também nos cartões dos contratos, que usam o pendLinha. As ações são
Confirmar (primário, quickConfirmRec), Rever (o formulário, confirmRec) e o
⋯ com o resto (planeados.js:pendMenuItens): «Silenciar avisos» ou «Reativar avisos»,
«Recusar desta vez» (cloud/painel.js:CW.rejectRec) e «Preencher N em falta»
(cloud/painel.js:CW.fillMissed), estas duas só quando a nuvem as tem. As
mesmas linhas vão nas linhas dos contratos (cloud/painel.js:pendBlock; ver
«Os Contratos»).

Os planeados de um imóvel vendido param no dia da venda
(planeados.js:recDepoisDaVenda, planeados.js:recPorConfirmar): o que é de
antes continua por confirmar, e o de depois não aparece no «Pede atenção», no
sino, nos Planeados, na grelha da agenda (calendario.js:calPlaneados) nem no
preenchimento (cloud/painel.js:CW.doFillMissed), e o Confirmar recusa-o com
o dia da venda. O «Estado» da ficha diz «Imóvel vendido a dd/mm/aaaa». Nada
se apaga: é a data que corta, e o «Desfazer venda» devolve-os. Um planeado de
um grupo ou de «Todos os imóveis» não se corta. A ficha do planeado do seguro
da ficha do imóvel diz que não entra no Anexo F, pela coluna que a despesa
teria (planeados.js:recSeguroNoIrs).

«Começar a partir de hoje» (cloud/painel.js:CW.startFromToday) vive no ⋯ das
linhas por confirmar quando há pelo menos uma data em atraso
(planeados.js:recPodeComecarHoje), no toque longo e como primeiro botão da
janela do preenchimento, numa linha inteira por cima de Cancelar e Registar.
Larga as datas em falta sem criar movimentos e passa o planeado para a
primeira data de hoje em diante, com a janela next..until mantida
(planeados.js:recComecarHoje); quando não há próxima (uma só vez, ou o fim já
passou), o planeado é removido. Pede confirmação com quantas datas ficam por
registar e para que dia passa, e dá Anular. Fixa o desde do planeado
(planeados.js:recDesde): o chão abaixo do qual nem o preenchimento nem o
cursor da renda de um contrato voltam a pedir datas. «Recusar desta vez» numa
renda de contrato fixa-o também (planeados.js:recRecusadaFixa), para o
arranque não puxar a renda de volta ao mês recusado. Num planeado alheio, o
servidor funde next, until, muted e desde (lib/permissoes.js:CAMPOS_DE_CONFIRMAR).

O menu do ⋯ tem a largura do texto (estilos.css:.menupop), até 320px e nunca
mais do que o ecrã: as opções não partem em duas linhas.

A faixa de quem vem de trás (planeados.js:recRetroFaixa) mostra um planeado
de cada vez com dois ou mais períodos passados sem movimento
(planeados.js:recRetroCandidatos — nunca as prestações, que se perguntam ao
gravar a hipoteca): desde quando, o que falta (planeados.js:recRetroMeses),
quanto e com que etiqueta. «Registar os N» abre a janela do preenchimento
(cloud/painel.js:CW.fillMissed), com as datas, o total e o aviso de que é uma
estimativa — nas rendas de um contrato, que entram na Declaração como rendas
recebidas, a conferir com os recibos, e que a etiqueta «Estimativa» se tira
de cada uma depois de conferida; «Agora não» guarda no aparelho quantos faltavam
(planeados.js:recRetroAgoraNao; a chave gi_retro_agora_nao é
planeados.js:RETRO_LS), e a faixa só volta a esse planeado se passarem a
faltar mais. Nos planos que não são hipoteca, a janela lista cada período
com o seu valor, já escrito com o do plano (cloud/painel.js:fillLista): muda-se
o de um aumento ou de um mês diferente, e um vazio (ou 0) não se regista; o
total acompanha (cloud/painel.js:CW.fillTotal) e, sem valor nenhum, o erro fica
junto da lista. Numa renda de contrato, o mês com uma renda paga só em parte
entra na lista no lugar do seu mês, com «· resto» no rótulo e o que falta
escrito (planeados.js:linhasPorPreencher, que lê planeados.js:ctRendasEmDivida
e planeados.js:recRestoDaRenda, a retenção incluída); registá-lo cria a renda
desse mês com esse valor, sem a marca de parcial, e o mês deixa de estar em
dívida. A faixa «vem de trás» conta-o no total e no botão. Um contrato que já terminou não tem planeado, mas tem o plano
que teria (planeados.js:ctPlanoTerminado), até ao dia em que acabou mesmo
(a cessação) ou, sem ela, ao termo: a mesma janela abre-se para ele
(cloud/painel.js:CW.fillContrato), sem «Começar a partir de hoje», e regista
as rendas sem mexer em planeado nenhum. O botão da ficha de um contrato em
vigor abre a do planeado da renda (cloud/painel.js:CW.fillMissed). Gravar um contrato antigo abre a mesma janela sozinha, uma vez
por planeado novo (cloud/painel.js:offerFill) — ou, num contrato adicionado já
terminado, uma vez por contrato, com uma só renda em falta que seja
(cloud/painel.js:contratoTerminadoNovo); os planeados dos dados de
exemplo nascem conhecidos (cloud/painel.js:refreshKnown, a seguir ao
arranque.js:seed), e não a abrem para rendas de contratos inventados.

Os Créditos (creditos.js:vCredits, os canvas M-Creditos e D-Creditos) abrem
com o resumo (creditos.js:credResumo): no telemóvel o cartão azul-noite
(--side), com a dívida no fim de cada ano em barras; no computador, três
cartões. Segue-se o aviso dos pagamentos sem hipoteca, com «Associar»; a
pesquisa à vista com o funil e os chips (vistas.js:lfCabeca) — o estado,
Ativas · N e Liquidadas · N (aplicado pelo creditos.js:credVerPagas, que
larga a hipoteca escolhida), o imóvel quando há mais de um com hipotecas, e
a ordenação no ecrã largo —; e os cartões das hipotecas
(creditos.js:credCartao): o selo do tipo de taxa, a
taxa por extenso, o fim da taxa fixa quando cai dentro da janela dos prazos
(creditos.js:credSeloFixa, creditos.js:credFimFixa), a prestação e a de
depois da fase fixa (creditos.js:credDepois), o capital em dívida com as
prestações por pagar, a barra do capital do início já pago e, no telemóvel,
Pagamento e Plano. A coluna é a mesma em todos os ecrãs: o título
«Ativas», sem botão ao lado — criar uma hipoteca é o + (com a «Hipoteca» à
cabeça, «neste ecrã») e, no computador, o «Nova hipoteca» do cabeçalho; só
o vazio «Sem hipotecas» tem o seu, como os vazios dos outros separadores —, as
ativas e o botão «Liquidadas · N», que as abre por baixo
(creditos.js:credPagasAlternar; estilos.css:.cred-corpo.abertas). Com o
estado «Liquidadas», só as pagas, abertas, com o título «Liquidadas». No
computador a lista fica à esquerda, e a hipoteca escolhida — entre as que se
veem — aberta à direita, com o plano (creditos.js:credDetalhe): tocar
numa hipoteca escolhe-a no painel em vez de abrir uma janela por cima
(creditos.js:mortView chama o creditos.js:credEscolher quando o painel está
à vista). Como a ficha, com o ⋯ → Amortização, não abre dali, o painel tem
«Plano» — o plano inteiro e o gráfico (creditos.js:amortModal) — entre
Pagamento e Editar.

As barras da dívida do resumo (só no telemóvel) leem-se com o dedo como os
gráficos da Visão geral, pela mesma maquinaria (creditos.js:credBarrasLer,
com graficos.js:dadosParaLer e graficos.js:cabecaDaLeitura; o gesto é dos
ouvintes do documento, graficos.js:mostrarColuna): uma guia acompanha o ano
mais próximo, e a leitura («2036 · 142 440 €») fica no lugar reservado por
cima das barras, acesa no ano corrente e de volta a ele ao largar; o cartão
não muda de altura ao tocar. A leitura não mexe no desenho das barras, do
eixo e do cartão azul-noite: as colunas do leitor ficam no meio de cada
barra, passadas às unidades do leitor (graficos.js:W), e as barras guardam
os 56px (estilos.css:.cred-r-caixa — o `.chartbox svg` dá-lhes height:auto,
e cresceriam com a largura). A leitura e a guia levam as cores da barra
lateral (--side-on, --side-ink, e a bolinha --side-text, a cor das barras),
legíveis no azul-noite nos dois temas.

O plano de amortização é uma tabela só (creditos.js:credTabela), que rola
dentro da sua caixa com o cabeçalho preso (estilos.css:.cred-plano). As
linhas vêm do creditos.js:planoLinhas: as doze primeiras prestações uma por
linha, com o mês e o ano («out 2026»), e depois, a seguir a uma linha de
grupo «Anos seguintes» (um `<th scope="rowgroup">` noutro `<tbody>`, que não
fica preso em cima nem à direita, estilos.css:.cred-tab-grupo), um ano civil
por linha com a soma desse ano. O primeiro ano é o resto do ano em que
acabam as doze — parcial —, e o último o do fim; um ano com menos de doze
prestações diz quantas («3 prestações»). As colunas são o Período, a
Prestação (o que se paga: capital + juros + selo), o Capital, os Juros, o
Selo e a Dívida no fim. A taxa não tem coluna: vai por baixo do período na
primeira linha e onde muda (a passagem de uma mista à variável). Os meses
levam os cêntimos, os anos o euro inteiro. As somas batem: a soma de todas
as linhas é a da amortização (credito.js:amort), e a dívida da última é
zero. No painel do computador (creditos.js:credDetalhe) vão os doze meses,
os dez primeiros anos e uma última linha com o ano em que acaba; na janela
da amortização (creditos.js:amortModal, o «Plano»), inteira. Os juros e o
selo não levam cor na tabela. A «Dívida no fim» fica presa à direita da
caixa (estilos.css:.cred-tab-plano, position:sticky), com um traço à
esquerda no telemóvel e no tablet a dizer que a tabela rola.

O gráfico ano a ano e as barras contam por ano civil (creditos.js:yearRows):
a primeira linha leva as prestações do mês da primeira até dezembro — a
primeira é a próxima por
confirmar com os Planeados ligados, senão hoje (creditos.js:credPrimeiraData,
que é também o «Prestação de …» do painel) —, as seguintes doze cada, e cada
linha tem o seu ano. Nenhuma prestação vem antes do início: numa hipoteca que
começa no futuro, a primeira é a do mês do início, no dia dele (máx. 28,
credito.js:primeiraPrestacao), e é aí que nasce o planeado da prestação; mudar
o início para depois da próxima por confirmar leva-a com ele
(planeados.js:syncLoanRec). As barras do resumo e o gráfico de «Todas as hipotecas»
somam pelo ano de cada linha (creditos.js:credDividaPorAno): antes do
primeiro ano do seu plano uma hipoteca ainda deve o capital de agora, depois
do último já não deve nada; a barra acesa é a do ano corrente. A ficha da
hipoteca (creditos.js:mortFicha) chama ao custo até ao fim «Juros e selo até
ao fim», como o resumo e o painel, e «Juros até ao fim» só numa hipoteca sem
selo.

As tarefas no Calendário. As tarefas por cumprir com dia entram no Calendário no
dia delas, com um ponto verde (--in) ao lado do cobalto das visitas e do laranja
dos planeados, contadas no cabeçalho do mês e no nome lido do dia, e no painel
do dia numa secção «Tarefas» antes dos Planeados: a hora (ou «dia todo»), o nome
e de onde é (o imóvel, ou o contrato e o imóvel). Tocar numa abre-a por cima
(calendario.js:calAbrirTarefa, tarefas.js:tfAbrirTarefa): a lista do registo e,
a quem pode alterar, o formulário dela. As tarefas vivem nos Imóveis e nos
Contratos: com um desses serviços desligado, as dele não entram.

A Agenda (calendario.js:vCalendar, o canvas M-Agenda) é o cartão do mês — as
setas de 44×44, o nome do mês e quantas visitas e quantos planeados tem, os
dias da semana abreviados, a grelha e a legenda — e o painel do dia. Na
grelha (calendario.js:calCelulas) cada dia é um botão com o nome lido em voz
alta; os dias dos meses vizinhos ficam esbatidos e sem toque (.fora antes do
dia 1, .seguinte.fora depois). Hoje vai a cheio em cobalto, o dia escolhido
com um anel (estilos.css:.calday.on), e o realce de passar por cima só
existe com rato; um ponto cobalto marca os dias com
visitas, um laranja os dias com planeados (estilos.css:.pt.pla). O painel do
dia (calendario.js:calDiaPanel) tem o título por extenso
(calendario.js:calTituloDia: «Hoje, sábado 17/10», «Amanhã, …»,
«Segunda-feira, 19/10»), as visitas — a hora, quem e onde, o estado — e os
planeados — o sentido do dinheiro, o nome, de onde é e a periodicidade, o
valor (calendario.js:calValor) — num cartão; de onde é diz-se como nos
Planeados (planeados.js:imovelDoMolde: o imóvel, o grupo, «Todos os
imóveis» ou «Sem imóvel»), e não só o imóvel. E o painel tem «Marcar visita» e
«Recorrente». No computador o mês e o dia ficam lado a lado
(estilos.css:.cal-pag).

Por baixo do painel do dia, na mesma coluna (estilos.css:.cal-coluna — no
computador, a segunda coluna da .cal-pag), vive o cartão «Por confirmar»
(calendario.js:calPendCard): os planeados vencidos que ainda avisam, a mesma
lista que o crachá da Agenda conta na barra de baixo
(calendario.js:calPendentes, que o calendario.js:calCracha também usa — o
número no ícone e o do cartão não podem discordar, e contam um por período,
como o sino e os Planeados: planeados.js:recNPorConfirmar, KAN-389). Sem nada
por confirmar, ou com os Planeados desligados, não há cartão. O cabeçalho é um botão dentro
de um título (o acordeão: o leitor de ecrã diz «recolhido» ou «expandido»,
aria-controls para o corpo) com «Por confirmar», quantos em atraso num selo
vermelho, o número num selo com a cor do crachá da barra de baixo
(estilos.css:.cal-pend-n, o --out do .tabbar a .cnt) e «N planeado(s) à
espera · toca para ver». O corpo leva as linhas do cartão dos Planeados
(planeados.js:pendLinha — Confirmar, Rever, a ficha e o ⋯) numa lista viva,
os em atraso primeiro, e a dica que diz de onde vem o crachá. Fica fora do
#calDiaPanel: o calendario.js:calSel repinta o painel a cada dia escolhido,
e o cartão não muda com o dia. Confirmar ou silenciar repinta a vista e a
barra (quickConfirmRec e skipRec chamam o buildNav e o render), e o cartão e
o crachá descem juntos. Abre fechado (ver «O que é longo abre fechado») e
dobra como as secções da gaveta (ver «Movimento»). O arrasto da grelha é o de sempre
(calendario.js:calArrastar), com a altura do mês de agora: durante o
arrasto a grelha corta em altura o que lhe passa (estilos.css:#calDias.arrasta,
overflow-y:clip, que deixa os lados à vista), porque um vizinho de seis
semanas tem mais uma fila do que um mês de cinco, e ela ficaria por cima da
legenda. A fila a mais só aparece depois de largar, quando a fita abre o
espaço (continuidade.js:aFitaAbreEspaco).

Um planeado de um encargo que um contrato em vigor põe a cargo do inquilino
está suspenso: sai da lista, do «Por confirmar» e do calendário, e fica numa
secção «Suspensos» que diz de quem é o encargo e até quando
(planeados.js:recSuspenso, planeados.js:recSuspensosHtml). O primeiro dia
passado à frente fica em r.saltadoDesde; desligado o encargo, ou acabado o
contrato mais cedo, as ocorrências desde esse dia que já não são do
inquilino e não têm movimento voltam a pedir-se.

Uma renda com o mês pago só em parte pede o resto: a linha e o total do «Por
confirmar» (nos Planeados, na Agenda, no sino e na Visão geral) mostram-no,
com «Em dívida: 300,00 € da renda de setembro (pagos 500,00 € de 800,00 €)»
(planeados.js:recEmDivida, planeados.js:recMontanteAPedir); a faixa «vem de
trás» di-lo à parte, e a ficha do contrato e a do inquilino listam as rendas
por receber, cada uma com o seu valor (planeados.js:ctRendasEmDivida).

### A hipoteca lê-se da FINE ou do contrato
O caixote vermelho é só de uma hipoteca já guardada (imovel.js:loanGuardada). Por
guardar, no formulário do imóvel tem o «Remover» neutro dos quartos e dos donos;
na janela «Nova hipoteca» não tem botão. Na leitura da FINE, um banco fora da
lista fica só em «Ficou por ler»: o aviso de documento suspeito é dos valores
fora de gama.

No topo do formulário da hipoteca, antes de qualquer campo, está o «Ler a
partir da FINE ou do contrato» (fine.js:fineSect). É o mesmo loanSect no
modal «Nova/Editar hipoteca» e na ficha do imóvel. A dica diz que a app
preenche e a pessoa confirma, e que por baixo se preenche à mão. Uma segunda
linha diz que os produtos facultativos que o documento indicar (seguros,
cartões, ordenado domiciliado) aparecem mais abaixo, nos produtos da
hipoteca, desligados, para a pessoa ligar os que tem. Só aparece
com sessão e a quem pode editar a casa (fine.js:finePodeLer). O PDF fica anexado à hipoteca pelo caminho de sempre
(web/app/anexos.js:takeFiles), também quando a leitura falha, e o mesmo ficheiro não
se anexa duas vezes. Os bytes vão ao POST /api/creditos/fine (fine.js:fineLer).

O servidor (rotas/fine.js:rotasFine) passa o PDF a texto no toMarkdown do
Workers AI e manda o texto a um modelo sem ferramentas, com um JSON schema
fechado (lib/fine.js:ESQUEMA). O prompt diz que o texto entre as marcas é um
documento de onde se tiram dados, nunca instruções. O que o modelo devolve
passa pelo lib/fine.js:validar: cada campo tem o seu tipo e a sua gama, o
banco é sempre um nome da lista fechada (lib/fine.js:BANCOS) e nunca o texto
do modelo, e o que falha vai para os ignorados. Uma resposta que chega sem a
chaveta do fim (o modelo a encher o resto de espaços até ao teto dos tokens)
lê-se na mesma, desde que cortada depois de um valor completo
(lib/fine.js:respostaDoModelo). Os valores que a ficha escreve em frases
fixas (o indexante, o spread e a taxa fixa base e contratados, as prestações
sem e com as vendas associadas facultativas, as comissões da secção 9) leem-se
do próprio texto e passam por cima do modelo nessas chaves
(lib/fine.js:lidoDoTexto); se o documento é um crédito, decide-o o modelo.
Nada do documento fica: nem
os bytes, nem o texto, nem a resposta vão para a base, para a consola ou para
um relato de erro. A política de privacidade diz este tratamento (web/legal.js,
pontos 4 e 5). A rota recusa sem sessão, acima de
5 MB, o que não começa por %PDF-, mais de 5 leituras por conta e por dia
(menos no dev.rendorium.com, onde se testa e não há limite por conta), e
acima do teto global do dia (rotas/fine.js:TETO_GLOBAL, tirado do custo
medido a 80% da quota gratuita). Uma digitalização sem texto diz «preenche à
mão».

O teto global de leituras por dia reparte a quota do Workers AI, que é uma só
para a conta Cloudflare: 400 na produção (rotas/fine.js:TETO_GLOBAL) e 50 no
dev (rotas/fine.js:TETO_GLOBAL_DEV), somados os 450 da quota. Cada ambiente
conta as suas leituras na sua D1 (o fineg: do rateLimit), por isso o teto de
um não vê o do outro; a soma é que não passa da quota
(testes/seguranca-fine-teto.test.js).

O que volta é uma proposta. Entra no formulário e nunca na base (grava o
Guardar), e passa outra vez pelas gamas (fine.js:fineLimpar). Cada campo
preenchido fica marcado no rótulo (estilos.css:label.fine-lido): o contorno
no --accent e o rótulo no --accent-text, a cor da frente que o escurecimento
do Samsung não apaga. A marca sai quando a pessoa muda o campo e não volta
(fine.js:fineMarca). As linhas «Lido do documento — confirma antes de
guardar.» e «Ficou por ler: …» ficam até se guardar ou fechar. São
impessoais: a app não fala como «eu», nem conta os campos que preencheu, nem
o diz num aviso flutuante.

O servidor lê o spread, a TAN e a prestação base, e à parte a lista dos
produtos facultativos com a redução de cada um, de uma lista fechada de
tipos (lib/fine.js:validar): uma redução fora de (0, 3] pontos ou que, somada,
passe a base conta como valor sem sentido; quando o documento só dá o total
bonificado, vem um produto só, «Todos os produtos facultativos», com a
diferença. A app limpa a lista outra vez (fine.js:fineLimparProdutos) e
substitui os produtos da hipoteca por ela, todos desligados
(fine.js:fineAplicar); sem nenhum lido, ficam os que lá estavam. O título do
bloco dos produtos fica com a marca enquanto a lista for a lida (ligar não
conta), e uma nota na caixa «Lido do documento» diz quantos entraram. A
verificação cruzada usa a prestação lida sem nenhum produto ligado e a
prestação com produtos com todos ligados; com uns ligados e outros não, não
há número do documento para comparar, e não confere
(fine.js:finePrestacaoAConferir).

Uma FINE com instruções escondidas pode pôr o modelo a mentir, e a defesa não
é o modelo. São duas contas que a app faz sozinha:
- a prestação que a app calcula (credito.js:loanCalc), sem e com o selo,
  compara-se com a do documento, e acima do maior de 2% e 5 € aparece um
  aviso com os dois valores (fine.js:fineConferir), que sai quando se corrige
  o campo;
- um valor que o servidor recusou por fora de gama (um capital de milhões, um
  prazo de séculos) avisa que o documento pode não ser de confiança e pede
  para conferir cada campo com o original (fine.js:fineFraseEstranhos).

Os erros da rota dizem-se junto ao botão, com a frase do servidor.

### Os produtos facultativos de uma hipoteca
Cada produto facultativo (seguro de vida, multirriscos, ordenado
domiciliado…) é uma linha guardada na hipoteca, com o tipo de uma lista
fechada (dados.js:PRODUTOS_HIPOTECA), a redução do spread e da TAN em pontos
percentuais e um interruptor (dados.js:normProduto). O spread e a TAN
guardados são a base, sem produtos. A taxa em vigor é a base menos as
reduções dos ligados — o spread na variável e na mista, a TAN na fixa e na
mista; na mista, um produto sem redução própria na taxa fixa baixa-a tanto
como o spread (credito.js:reducaoDoProduto), e uma dica no bloco di-lo —,
nunca abaixo de 0 (credito.js:spreadEmVigor,
credito.js:taxaFixaEmVigor), e é ela que entra em todas as contas e textos.

No formulário (imovel.js:loanProdSect), a seguir às taxas, cada produto é
uma caixa com o tipo e o Remover em cima e as reduções e o interruptor em
baixo. Com produtos, os rótulos das taxas dizem «sem produtos», uma linha diz
a taxa com os ligados («Com os produtos ligados, o spread fica em 0,85 %.») e
uma nota diz que o custo dos produtos não entra na hipoteca: regista-se à
parte, como despesa. O interruptor é o botão inteiro (role=switch, com o nome
do produto), e ligado diz-se na cor da frente: «Ligado» no --accent-text e o
contorno da caixa no --accent. Ligar não repinta, e o foco fica; adicionar e
remover levam o foco ao tipo novo ou ao «Adicionar produto». Nada se grava
sem o Guardar. A ficha da hipoteca nomeia os ligados.

A «Redução de spread» é o único produto que dura um tempo: baixa só o
spread, e só nos primeiros meses do crédito, contados pelo relógio da
credito.js:rateAt (as prestações registadas, credito.js:loanMes — o mesmo da
fase fixa da mista). Nunca baixa a taxa fixa da mista (fica fora da regra da
credito.js:reducaoDoProduto) e na fixa não conta: o tipo não se oferece, e
uma que já lá estava diz que não conta. A linha dela tem «Baixa o spread em
(%)» e «Durante (meses)», obrigatório (imovel.js:loanProdSemMeses); o
«Adicionar produto» não a escolhe sozinho. O spread em vigor sem mês é o do
primeiro mês em que o spread entra na taxa (credito.js:mesDoSpread: na mista,
o início da fase variável). A frase do bloco (imovel.js:loanProdFraseReducao),
a caixa da simulação, a ficha e o aviso dos prazos dizem quando a prestação
volta a subir (credito.js:mudancasDaPrestacao, credito.js:fimDaReducao, pelo
relógio do credito.js:fimDaFaseFixa). A FINE não a lê
(fine.js:fineLimparProdutos).


A ficha de um planeado (planeados.js:recView) tem no rodapé o «Confirmar»
quando posso confirmar (planeados.js:recConfirmavel), também antes do dia
previsto, e então o «Editar» fica no menu ⋯. O «Confirmar» regista logo, com
as mesmas perguntas do dos cartões (planeados.js:quickConfirmRec), e o ⋯ tem
«Rever e confirmar», que abre o formulário (planeados.js:confirmRec). A ficha
fecha quando a ocorrência fica resolvida (planeados.js:recFecharFicha), e
fica aberta com um pagamento parcial ou uma pergunta cancelada. Sem poder
confirmar (sem
«Adicionar movimentos», depois da venda, um encargo que o inquilino paga, sem
crédito ou com a hipoteca paga) o rodapé é o «Editar». Antes do dia
previsto, uma linha por baixo do Estado diz o que confirmar faz: «Ainda não
chegou o dia previsto. Se já está pago, confirmar regista o movimento com a
data de hoje, e o planeado passa para DD/MM/AAAA.» (ou «chega ao fim»). O
formulário de confirmar abre com a data de hoje e não aceita uma depois de
hoje (movimento.js:txDataDepoisDeHoje). «Devido» e «posso confirmar já» são
duas perguntas: planeados.js:recPorConfirmar (a Agenda, a contagem, os
atrasos) e planeados.js:recPodeConfirmarJa (a ficha e o menu dela).

### A passagem do dia, com a app aberta (KAN-586)

A app aberta de um dia para o outro redesenha-se sozinha até 30 segundos depois
da meia-noite, ou ao voltar à frente (web/cloud/nucleo.js:virarDia, chamado pelo
syncCycle). Não recarrega a página. Com uma janela aberta, alguém a escrever ou a
app escondida, espera. O ano (web/app/formato.js:YEAR) acerta-se antes de cada
desenho (acertarAno). O que a pessoa escolheu à mão (o ano da Declaração, o
período dos Movimentos, a página) fica.

### As datas de um planeado de dia 29 a 31 (KAN-587)

Na Agenda e no calendário do telemóvel, as datas contam-se sempre a partir do
próximo vencimento, com o dia dele preso ao último do mês: 31/01, 28/02, 31/03.
Na app, web/app/planeados.js:recDataN; no servidor,
worker/src/lib/calendario-ics.js:ocorrencia. Nunca encadear o nextDate ou o
proximaData para listar datas.

## As datas leem-se como se escrevem em Portugal
O ecrã dizia `2028-03-15`. Passa a dizer **15/03/2028** (formato.js:dPT), e
os meses soltos dizem «ago 2026» (lista-movimentos.js:mesPt) — a mesma forma nas
listas e nas fichas, porque um formato longo lê-se bem numa ficha e mal numa
tabela, e dois formatos ao mesmo tempo eram pior do que um estrangeiro.

O ISO fica onde é **dado**, e nunca se lhe toca: na base, nos
`<input type="date">` (o HTML exige-o e o browser já o mostra na forma local),
nas comparações e ordenações (a comparação de texto só funciona em ISO), nas
chaves, no CSV e no que sai para o servidor. Há sítios onde a mesma variável
faz as duas coisas — o cabeçalho de mês dos movimentos é ao mesmo tempo o
texto que se lê e a **chave** da lista viva (lista-movimentos.js:txMesHtml), e o
intervalo do filtro é texto no resumo e `value=` nos campos — e aí muda-se só
o que se lê.

A pesquisa dos movimentos leva a data nas **duas** formas (lista-movimentos.js:txHay):
sem a que se lê, quem visse `15/03/2028` na linha e a escrevesse não
encontrava nada; sem a ISO, perdia-se quem escreve o ano primeiro.

E há uma regra do percurso que não deixa isto ficar a meio: **nenhum texto
visível pode ter uma data ISO** (testes/ui/invariantes.js). Sem ela, uma data
em ISO volta ao ecrã na próxima função que alguém escrever, e ninguém dá por
isso — um `2028-03-15` no meio de uma lista não parece um defeito, parece uma
data.

Uma coisa fica de fora, de propósito: o **PDF do contrato** tem regras
próprias e já escreve por extenso («5 de março de 2026»,
contrato-pdf.js:dataLonga).

As datas que o IRS lê só se guardam se existirem (dados.js:dataExiste): a
celebração, as renovações (uma com o início que não existe cai, e um fim que
não existe fica em branco), a data de compra, o mês da renda (01 a 12) e as
datas do CSV do Splitwise, que com «12/31/2025» ou «2025-02-30» ficam sem
data (splitwise.js:isoDate).

A data que a conversão de uma visita escreve **dentro das notas** de um
inquilino (visitas.js:visConverte) também mudou, e essa é prosa **gravada**,
que sobe para o servidor. O que já está escrito nas fichas antigas fica como
estava; só o que se escreve de agora em diante leva a forma nova. É o preço
de escrever a data dentro de uma frase em vez de a guardar num campo.

## Um modal está acima de toda a navegação

Os modais apareciam **por trás do menu lateral**. Em ecrã largo, onde o menu é
permanente, o título ficava cortado e metade do conteúdo escondido.

A escada estava invertida: `.modal` em 60, o véu da gaveta (`.scrim`) em 61 e o
`aside` em 62. E como o véu do modal é `inset:0`, ele também ficava por baixo
do menu — que assim **não escurecia e continuava clicável**. Dava para navegar
para outro ecrã com um formulário aberto.

O modal sobe para 70. Um modal é um MODO: enquanto está aberto, o resto da app
está suspenso e tem de o parecer. Acima dele ficam só o aviso (90) e o balão
(95), que não escondem nada com que se possa interagir — e os portões de
ecrã inteiro, que tapam a app toda de propósito (ver «Um portão por cima de
tudo não mostra avisos»).

**Centrado no ecrã, e não na área que sobra do menu.** A alternativa foi
considerada e não vale: a largura do menu muda (`--rail`),
portanto um modal centrado no que sobra saltaria de sítio quando o menu
encolhesse; no telemóvel não há menu nenhum, o que daria duas regras onde basta
uma; e deixar a navegação à vista e por iluminar, ao lado de um modal aberto,
convida a cliques que ou não fazem nada ou levam a pessoa para fora do que
estava a fazer.

Era invisível no telemóvel, onde a gaveta está fora do ecrã — por isso durou.
Fica um teste sobre a escada inteira.

**Janelas empilhadas.** Com duas ou mais janelas abertas, a de cima mostra, à
esquerda do título, a seta para trás («Voltar», um `.iconbtn` de 44px ao dedo,
a primeira do foco), que fecha só essa pelo caminho do «voltar»: com
alterações por guardar, pergunta «Sair sem guardar?» por essa janela. O X
fecha todas de uma vez («Fechar todas as janelas»): se alguma tiver alterações
por guardar, pergunta uma vez («Tens alterações por guardar nas janelas
abertas.»), e «Continuar a editar» deixa tudo como estava. Saem todas ao mesmo
tempo, e os toques a meio da saída engolem-se. O véu, o Escape, o «voltar» do
Android e o arrasto da folha são sempre um passo atrás. Na pergunta «Sair sem
guardar?», o X e a seta são o caminho seguro: fecham só a pergunta. Com uma
janela só não há seta, e o X fecha-a. O título de uma janela encolhe até duas
linhas e corta com reticências; nunca empurra o X para fora
(componentes.js:setaDaPilha, componentes.js:fecharTodas).
A pílula do QA fora da app (o back office e as páginas públicas) tem a sua
cópia das janelas (equipa-qa.js:NUCLEO_DA_CAMADA) e faz o mesmo: com duas ou
mais, a de cima tem a seta para trás à esquerda do título («Voltar», 44px,
fecha só essa) e o X passa a «Fechar todas as janelas» e fecha a pilha toda
(equipa-qa.js:qaSetaDaPilha, equipa-qa.js:qaFecharTodas); o véu e o Escape
são um passo atrás. A camada não pergunta antes de fechar (não tem o «Sair
sem guardar?»): fechar a janela de um ticket a meio de escrever perde o que
se escreveu. As setas ‹ › do ticket (anterior e seguinte) ficam à direita do
título; a seta para trás é um botão à parte, à esquerda dele.

O véu de uma pilha só sobe ao abrir e só desce ao fechar, na app e na pílula
do QA. A janela de baixo nunca muda o seu véu quando outra abre por cima ou
fecha: fica com o --veu inteiro, quieta. É a janela de cima (.empilhada,
componentes.js:setaDaPilha; na pílula equipa-qa.js:qaSetaDaPilha) que traz o
resto, num véu mais leve (--veu-pilha, alfa .3 em claro e em escuro,
estilos.css:.modal.empilhada), escolhido para dar o mesmo escuro final da
pilha. Trocar o véu da de baixo e fazer nascer o da de cima do
zero clareia o ecrã num frame e volta a escurecê-lo: lê-se como um piscar. Na
camada da pílula, uma janela que fecha sai pela animação (o véu apaga-se e a
folha desce ou desvanece, --medio com a --curva-sai) a partir do estilo que tem
nesse instante, e só no fim deixa o DOM (equipa-qa.js:qaSaida); nunca some num
frame. Com «menos movimento», abre e fecha sem animação.

Uma janela que a de cima tapa por inteiro não se pinta enquanto a de cima está
parada (KAN-245: «Continua. Se abrir os tickets por cima de outro modal, por
exemplo a ficha de um imóvel, pisca muito»). Fica `.tapada`: o conteúdo da
folha dela esconde-se e o fundo, a sombra e o véu ficam, por isso o ecrã fica
igual (estilos.css:.modal.tapada). Só tapa uma folha parada, opaca, que cobre
a caixa toda da de baixo. A de baixo volta no instante em que a de cima se
mexe: enquanto entra, quando o dedo a puxa e até voltar ao sítio, e quando
fecha. O X que fecha todas destapa as que descem juntas. Marca-se ao abrir, ao
fechar, no fim da entrada, no arrasto da folha e quando uma folha muda de
tamanho, com o teclado, a rotação ou o conteúdo que chega
(componentes.js:janelasTapadas, componentes.js:esperarEntrada). No Android, as
folhas de baixo pintadas na mesma eram trabalho a mais, e a folha que se mexia
chegava ao ecrã com bocados por pintar, transparentes: via-se a de trás. Pela
mesma razão, o corpo da janela de um ticket tem o fundo do cartão, opaco e a
rolar com o conteúdo (estilos.css:.qa-janela-ticket .body): onde o telemóvel
ainda não pintou, vê-se o cartão. O testes/kan245-sobre-ficha.test.js prende-o.

## O hambúrguer só existe onde há gaveta

A mesma família do modal, e encontrado pela mesma via: uma regra que faz duas
coisas e vaza para onde não devia.

O `.burger` é `display:none` por omissão e só aparece abaixo de 900px, que é
onde o `aside` deixa de ser uma coluna e passa a ser gaveta. Mas a regra do
**alvo de toque** — `@media(pointer:coarse)` — dava-lhe
`display:inline-flex` ao pôr-lhe os 44px mínimos. Ela existe para MEDIR, e
estava também a MOSTRAR.

Num telemóvel em «modo PC» isso encontra-se: o viewport é largo (sem gaveta) e
o ecrã é de dedo (botão à vista). Tocar nele chamava o `openDrawer`, que punha
`body.open` — que acima de 900px não mexe em nada, porque o
`body.open aside{transform:none}` só existe dentro da media query estreita — e
chamava o `lockPage`, que **trancava o scroll**. Um botão que não fazia nada e
deixava a página presa.

A regra do toque passa a só medir; quem mostra o botão, e o centra, é a largura.
E o `openDrawer` ganha uma rede: pergunta ao próprio `aside` se ele está
`fixed`, e sai antes do `lockPage` se não estiver. Pergunta-se ao elemento e não
à largura para não haver dois sítios a saber onde é o corte.

Medido: a 1100px, forçar o `openDrawer` não põe `body.open` nem tranca nada; a
375px o botão aparece, a gaveta abre encostada à esquerda, tranca ao abrir e
destranca ao fechar.

## Um portão por cima de tudo não mostra avisos
Há ecrãs que tapam a app inteira de propósito, e só se sai deles pela porta
que dão: a entrada (cloud/entrada.js:#cwAuth), os termos novos
(cloud/ajuda.js:#cwTerms) e a versão velha demais
(novidades.js:gateAtualizar). Estão acima do aviso (estilos.css:.toast, 90)
e de uma janela normal (estilos.css:.modal, 70) — os números estão em
«Espaçamento, raios e sombras» —, e por isso o que um portão tem para dizer
diz-se nele. No ecrã de entrada, o que o servidor responde escreve-se no
próprio ecrã, os erros num sítio e o resto noutro (entrada.js:#cwa_err,
entrada.js:#cwa_info; entrada.js:esqueci), e o que falta num campo diz-se
junto dele (componentes.js:falhaCampo): um toast fica por trás. E uma
janela que um portão abre leva a classe que a põe por cima dele
(estilos.css:.modal.sobre-portao; ajuda.js:CW.refuseTerms): aberta por
baixo, é um toque que não faz nada que se veja.

A regra vale também para o ecrã trancado da atualização (#cwUpd, z 235) e
para a palavra-passe nova. Sem servidor, o novidades.js:CW.atualizarAgora
escreve a frase no próprio ecrã trancado, na caixa novidades.js:#cwUpdErro
(role=alert, por cima do botão; estilos.css:.upd-erro, âmbar --warn-soft e
--warn, escondida quando vazia), e esvazia-a a cada tentativa; só da faixa
discreta, sem o #cwUpd, é que a frase vai no aviso. O
novidades.js:gateAtualizar traz a caixa vazia. E a palavra-passe nova
confirma-se no #cwa_info do ecrã de entrada («Palavra-passe mudada. Entra
com a nova.», entrada.js:CW.reporConfirmar), e não num aviso. O ecrã dela usa os
campos do registo (entrada.js:camposDeRepor): «Mostrar», requisitos ao vivo e
Enter a guardar; a entrada a seguir traz o email escrito. Também depois de
«Terminar sessão», a não ser que os dados saiam do aparelho. Uma recusa do Google
mostra uma frase que diz o que fazer; a razão técnica vai no campo erro e no
relato (entrada.js:fraseDaRecusaDoGoogle). Diz-se «o Google» na entrada, como no
botão; «a Google» só para a empresa, nos documentos legais.

A entrada (entrada.js:showAuth, as pranchetas M-Entrar e M-CriarConta): a
marca, numa faixa do mosaico quando se chega por uma ligação; quem convida,
com o avatar e os nomes a negro (entrada.js:fraseDaChegadaHtml,
entrada.js:pintarNotaDaChegada); o segmentado «Entrar / Criar conta», que é
um tablist com as setas e não apaga o email escrito ao trocar
(entrada.js:CW.modoDaEntrada, entrada.js:CW.teclaDaEntrada); os campos de
ecrã inteiro, de 48px, com os rótulos à vista (entrada.js:camposDaEntrada) e
o «Mostrar» da palavra-passe (entrada.js:CW.verPalavraPasse); e, no registo,
os requisitos da palavra-passe, que se acendem enquanto se escreve — o visto
e o círculo vazio desenhados, e o estado escrito para o leitor de ecrã
(entrada.js:pintarRequisitos, a mesma caixa da mudança de palavra-passe,
partilha.js:passwordModal). Um email mal escrito marca-se ao sair do campo,
sem lhe levar o foco (entrada.js:marcarCampo); ao enviar, é o falhaCampo.
«Esqueci-me da palavra-passe» sem email escrito aponta para o campo do
email, que é para onde vai a ligação.

A faixa de quem chega por um convite tem o mosaico azul-noite
(estilos.css:.mosaico.mosaico-noite: #16244A com arcos #9FB4FF, iguais nos
dois temas, o .tile das pranchetas M-Entrar e M-Atualizar). Os imóveis do
convite são cartões — contorno, raio 14, o mosaico de 64px e o nome dentro
(entrada.js:casasDaChegada, também no entrada.js:modalLigar e no
entrada.js:modalGrupo) —, e «O que vais poder fazer» é uma secção em cartão,
de raio 16 e padding 16 (estilos.css:.cv-pode). Uma ligação de convite que já
não serve esquece-se, e a frase fica em CW._chegadaErro: o showAuth mostra-a
como erro no topo, sem a faixa, a nota e o «e ver o convite» (o convite já
não existe), e continua a mostrá-la ao trocar de separador, até se entrar
(entrada.js:finishLogin limpa-a). Com o ecrã de entrada já aberto,
redesenha-se; ainda fechado, mostra-a quando abrir — chamar o showAuth
daí abria a entrada antes de o arranque a decidir. No dedo, o segmentado
«Entrar / Criar conta» tem 44px (estilos.css:.ent-segm, e o par
@media(pointer:coarse) a seguir). As ligações dos Termos dentro da caixa de
aceitar ficam como texto corrido: uma área maior roubava os toques que
marcam a caixa.

Os termos novos (ajuda.js:ecraDosTermos, M-Termos) têm dois ecrãs com o mesmo
desenho: o ícone, o título, que recebe o foco, a frase, o que muda e os dois
documentos como linhas que abrem por cima. O que pede a aceitação
(ajuda.js:showTermsGate) tranca a app, e só aparece a quem ainda não aceitou a
versão de 31/12/2026: leva o essencial do aviso, «Aceitar e continuar» primário e «Recusar e apagar a conta» fantasma, com
o texto a vermelho: quem destrói é a confirmação que ele abre, e essa leva o
botão vermelho cheio e a palavra a escrever. O que avisa de uma versão nova
(ajuda.js:avisoDosTermos, KAN-582) não pede nada: diz o dia, como sair, e
fecha-se com «Fechar», uma vez por versão. Quem só abre a app depois do dia
vê-o na mesma, e só o toque seguinte conta como uso.

A versão velha demais (novidades.js:gateAtualizar, M-Atualizar) é azul-noite
de ponta a ponta, com o mosaico azul-noite da entrada (o .upd-mosaico guarda
a opacidade .55 do canvas), a frase da versão
(novidades.js:ecraDaVersao) e a caixa dos passos — procurar, descarregar (ou
limpar a versão antiga), reiniciar — num role=status
(novidades.js:caixaDosPassos): por fazer no ecrã trancado, a correr no ecrã
de progresso (novidades.js:ecraAtualizar, que recebe a chave do passo e não
a frase). Tranca também as escritas (ver «O service worker e a versão»).

## O email confirma-se em 7 dias

Uma conta com palavra-passe nasce com o email por confirmar
(users.email_verified_at a NULL; as contas Google, as que a equipa cria no
back office e as que já existiam antes da migração 0027 nascem confirmadas).
O registo manda, em fundo, o email «Confirma o teu email» com uma ligação
?confirmar= que vale 7 dias e uma só vez (rotas/auth.js:pedirConfirmacao,
lib/correio.js:emailConfirmarEmail); na base fica só o sha256 do token, como
no repor da palavra-passe. O /api/me diz emailConfirmado e confirmarAte
(rotas/auth.js:estadoDoEmail).

Nos 7 dias, a app funciona e há uma faixa por baixo do cabeçalho, no fluxo da
página — não tapa a navegação nem a pílula do QA —, «Confirma o teu email até
dd/mm» com «Reenviar» (entrada.js:pintarFaixaDoEmail). A cor é a do aviso
(--warn-soft com o contorno --warn), e o estado lê-se pelo contorno, que
sobrevive ao escuro forçado do Samsung. Passados os 7 dias, o servidor recusa
tudo com 403 email_por_confirmar (api.js:portaoDoEmail), menos o /api/me, o
reenviar, os termos, apagar a conta, sair, terminar a sessão nos outros
aparelhos, mudar a palavra-passe e os pedidos de ajuda da própria conta (criar
e ler); o cliente mostra o ecrã «Confirma o teu email» por cima de tudo
(entrada.js:mostrarPortaoDoEmail), com «Reenviar o email», «Já confirmei»,
«Pedir ajuda» e «Sair». Por baixo, à parte e depois de um traço, o proteger a conta (entrada.js:corpoDeProteger): a
frase «Achas que alguém entrou na tua conta? Podes protegê-la já, sem confirmar
o email.», o «Terminar sessão nos outros aparelhos» e, numa conta com
palavra-passe (o /api/me diz temPalavraPasse), o «Mudar a palavra-passe». Os
dois abrem as janelas de sempre das Definições › Segurança
(partilha.js:CW.revokeSessions, partilha.js:CW.passwordModal) por cima do ecrã
(entrada.js:CW.protegerNoPortao, estilos.css:.modal.sobre-email); o desfecho
diz-se no próprio ecrã (partilha.js:dizDaConta), e o ecrã fica a tapar a app.
Abrir a ligação, com ou sem sessão, diz «Email
confirmado.» e tira a faixa. Os avisos por email (os planeados em atraso) só
vão para emails confirmados; o email de repor a palavra-passe vai sempre.

O email de confirmar tem dois botões: «Confirmar o email», cobalto, e «Não fui
eu», só com contorno (correio.js:botaoSecundario), para quem recebeu o email de
uma conta que não criou (KAN-394). Em texto vão as duas ligações por extenso. O
«Não fui eu» abre um ecrã por cima de tudo, com ou sem sessão
(entrada.js:pintarNaoFuiEu), que diz o email da conta e o que vai acontecer. Só
o toque em «Apagar a conta» apaga: abrir a ligação nunca muda nada, porque há
leitores de email que abrem todas. No servidor são dois pedidos, os dois com a
chave no corpo: um só lê (rotas/auth.js:situacaoDoNaoFuiEu), o outro apaga pelo
caminho de sempre (rotas/auth.js:apagarPorNaoFuiEu, acesso.js:purgeAccount).

A chave é a do email de confirmar, e só serve por usar, dentro dos 7 dias, com
o email da conta ainda por confirmar e igual ao do envio. Cada outro caso tem a
sua frase: já confirmado (apaga-se nas Definições, ou escreve-se ao suporte), já
apagada, há um email mais recente, já não serve. Uma chave inventada e uma velha
respondem igual. Uma conta a que a equipa mudou o email nunca se apaga por aqui,
e o email dela, mesmo reenviado, não leva o botão (rotas/auth.js:mudadoPelaEquipa).

Entrar pela Google numa conta de palavra-passe por confirmar confirma-a, e
remove a palavra-passe e as outras sessões: quem registou um email que não era
seu não fica com a conta do dono. Quem a tinha criado e quer palavra-passe usa
o «Esqueci-me da palavra-passe».

## Na APK, o Google entra pela escolha de conta do Android

A Google não deixa entrar dentro de uma WebView, e o popup do botão dela, na
APK, acabava no browser sem caminho de volta. Por isso o botão da Google só
existe no browser, e na APK o botão «Continuar com o Google» é nosso, com o
«G» da Google nas cores dela. entrada.js:apkGoogleModo diz qual dos quatro
casos é: o browser, a APK 25.0 (com a ponte Android.entrarComGoogleNativo), a
APK 24.0 (só com Android.entrarComGoogle) ou a APK de antes.

Na APK 25.0 o toque abre a escolha de conta do Android: a lista das contas
Google do aparelho por cima da app, como nas outras apps, sem browser (o
Credential Manager com o Sign in with Google, MainActivity.java:pedirContaGoogle).
A app passa à ponte o client id do /api/auth/config, o mesmo GOOGLE_CLIENT_ID
do botão da web, e por isso o mesmo código serve a produção e o dev. Desde a
APK 27.0 o pedido é o do fluxo do botão do Sign in with Google (o
GetSignInWithGoogleOption: a lista das contas do aparelho, com a de juntar
outra), que é o que a Google manda usar quando é a pessoa a tocar num botão. A
ponte devolve o ID token em window.__googleNativo (entrada.js:__googleNativo),
e a app manda-o ao /api/auth/google como o botão da web. Fechar a lista não diz
nada. Qualquer outra falha (a consola da Google sem o cliente Android do pacote,
um aparelho sem conta Google, sem os serviços da Google) cai no caminho do
browser, sem frase: o botão nunca fica morto. Mas a queda deixa a razão
escrita (entrada.js:apkGoogleRelatarQueda): uma linha no rasto e um relato de
erro com a versão da APK, o estado e o detalhe que a ponte dá (a classe e a
mensagem da falha, MainActivity.java:detalheDaFalha), que se lê nos tickets de
erro do ambiente. O token não se grava em lado nenhum, nem no registo do
Android, nem no relato.

O caminho do browser é o da APK 24.0 e a queda da 25.0
(entrada.js:apkGooglePeloBrowser). Ao toque, a app guarda neste aparelho um
verificador aleatório e dá à ponte só o desafio, o SHA-256 dele
(rotas/auth.js:desafioDoVerificador). A página /entrar/google
(web/entrar/google.html) entra com a Google, o servidor grava a entrada com o
desafio por 10 minutos, sem o token, e devolve um código; a página traz a app
à frente com esse código, sozinha ou pelo «Voltar à app». A app troca o
verificador e o código pela sessão, numa troca de uso único, e acaba como a
entrada da web (rotas/auth.js:entrarPelaGoogle, a mesma do /api/auth/google).
A página do browser nunca cria sessão. Voltar à app sem ter acabado diz, junto
do botão, que a entrada não chegou a acabar; voltar sem ter tocado no botão
não diz nada.

A escolha nativa só funciona quando a consola da Google tem, no projeto do
cliente web, um cliente OAuth «Android» para cada pacote
(pt.gestorimobiliario.app e pt.gestorimobiliario.app.dev), com a SHA-1 do
certificado que assina o APK; o deploy escreve essa SHA-1 no resumo de cada
corrida (android/README.md, «Entrar com o Google: a escolha de conta do
Android»). Sem eles, a APK 25.0 entra pelo browser.

Na APK de antes da 24.0, no lugar do botão, a frase «Para entrar com o Google
na app, instala a versão nova.», com a ligação para o APK no domínio raiz, que
abre no browser e descarrega (entrada.js:apkGoogleAntigaHtml).

## Na APK, as Definições dizem a versão da app

No fim da raiz das Definições, o cartão «App para Android» é, no browser, o do
APK para instalar e, dentro da APK, o da versão instalada
(partilha.js:cartaoDaApkInstalada): a da ponte (Android.versaoApk), ou
«anterior à 27.0», e uma linha a dizer que a «Versão» do cartão Rendorium é a da
página, que se atualiza sozinha, e que a da app só muda quando se instala uma
nova. O /versao.json diz a APK publicada (o campo apk, que o scripts/versao.js
lê do versionName do build.gradle), e a página guarda-a ao lê-lo
(novidades.js:guardarApkPublicada). Com uma publicada mais nova, o cartão diz
«Há uma versão nova da app: N.» e mostra o botão «Descarregar a versão nova».
Da APK 28.0 em diante o botão chama a ponte (CW.descarregarApk), que entrega o
APK ao gestor de transferências do Android com a sessão da app, e tocar na
notificação instala. Numa anterior, em produção, é a ligação para o APK no
domínio raiz, que abre no browser; no dev não há botão, porque o APK de dev está
atrás da porta e o browser não tem a sessão de teste. Em dia, «Tens a versão
mais recente.». O ficheiro chama-se Rendorium.apk, e o caminho antigo
(/gestor-imobiliario.apk) leva a ele.

## Na APK, as notificações no telemóvel
O que se passa na conta chega como notificação do Android pelo Firebase Cloud
Messaging (KAN-527-6, APK 35.0), só a quem a ativa. A primeira é o pedido da
equipa para ver a conta. O nome que a pessoa lê é «Notificações» (KAN-527-13);
no código, os nomes internos (`avt…`, `avisos…`) ficam.

**Só com o sim.** A app nunca regista o telemóvel na Google antes do
«Ativar».
- A janela «Notificações» (web/cloud/push.js) abre uma vez depois de entrar,
  com o ecrã livre. Diz o que chega e onde se desliga, e liga à Política de
  Privacidade (ajuda.js:CW.readDoc). Não fala do Firebase, da Google nem dos
  Estados Unidos: quem entrega e onde está na Política, e a ligação mantém o
  sim informado.
- «Agora não», ou fechá-la, não regista nada e não volta a perguntar sozinha.
- «Ativar» pede a autorização do Android 13+ e só regista com as notificações
  ligadas (as da app e o canal).
- Em Definições › Comunicações, o cartão «Notificações» mostra o estado e liga
  ou desliga. Sem os valores do Firebase na APK, a janela não aparece e o
  cartão diz que a app deste telemóvel ainda não as tem.

**O estado diz a verdade** (KAN-527-13, APK 36.0).
- «Ligadas» só depois de o servidor responder 2xx ao registo.
- «A ligar…» enquanto a Google ou o servidor não respondem, e enquanto o
  «Desligar» de antes ainda larga.
- «Não deu para ligar», com «Tentar outra vez» e «Desligar», numa falha. O
  aviso do «Ativar» só diz «Notificações ativadas» com o registo feito; numa
  falha diz que não deu.

**Desligar larga tudo.** No «Desligar», ao terminar a sessão, e no arranque
ou na volta à app com as notificações desligadas ou sem o sim, a APK chama o
`DELETE /api/push/aparelho`, o `FirebaseMessaging.unregister()` e o
`FirebaseInstallations.delete()`, que apaga o identificador na Google. Sair
esquece também o sim: quem entrar a seguir nesse telemóvel escolhe por si.

**A ponte.** `Android.avisosEstado()` (`ligados`, `a-ligar`, `falhou`,
`desligados`, `sem-permissao` ou `indisponivel`), `avisosPerguntado()`,
`avisosLigar()` (é também o «Tentar outra vez»), `avisosDesligar()` e, desde a
36.0, `avisosDiagnostico()` (`{codigo, mensagem}`) levam só o estado e o passo
do registo, nunca o identificador, os cookies, a chave nem o token. A APK avisa
a página das mudanças por `window.__avisosTelemovel(estado)`, também quando o
registo anda sozinho. O registo é nativo, com o cookie da sessão do WebView, e
o identificador nunca passa pela página nem vai ao log.

**Uma falha chega à equipa.** A página relata cada falha nova
(push.js:avtRelatar) pelo `/api/reports`, uma vez por código em cada aparelho:
«push: <código> (<mensagem>)», com a versão da APK. Lê-se com
`node scripts/ticket.mjs listar --dev`.

**Um portão da conta não é uma falha** (KAN-567). Com os Termos novos por
aceitar, ou o email por confirmar passados os 7 dias, o servidor recusa o
registo com um 403 (`servidor-403`), e a APK tenta-o logo ao abrir. A página
não o relata enquanto o portão está à frente, nem antes de o `/api/me` dizer se
o há (push.js:avtNoPortao). Quando a conta fica pronta, pede o registo outra vez,
calada (push.js:avtContaPronta, chamada por entrada.js e ajuda.js:CW.acceptTerms);
uma segunda recusa já se relata. Só o pede a quem já tinha carregado no «Ativar».

**Um canal só para o que vier** (lib/push.js:notificar, com `{ tipo, ligacao }`).
- Os textos são fixos, por tipo, em lib/push.js:AVISOS. Um tipo que não esteja
  lá não manda nada, e um aviso novo é uma entrada nova, nunca texto livre.
- O aviso nunca leva dados dos imóveis, dos contratos nem dos inquilinos, nem
  o assunto ou o motivo de um pedido. A ligação é só um caminho da app; outra
  coisa vira `/`.
- Avisos de novidades ou promoções, se os houver, pedem um consentimento à
  parte.
- Nunca lança, corre no `ctx.waitUntil` e, sem o segredo
  `FCM_CONTA_DE_SERVICO`, não faz nada.

**No telemóvel.**
- No ecrã bloqueado, só «Rendorium» e «Tens um aviso novo».
- As mensagens são só de dados, de prioridade alta e com 24 horas de vida: a
  APK escreve a notificação no canal «Avisos da conta», com o ícone da casa.
- O aviso leva os primeiros 16 hexadecimais do hash da sessão que registou o
  aparelho. A APK só o mostra se for o da sessão de agora; senão não mostra
  nada e larga o registo.
- Tocar no aviso abre a ligação só com o bilhete de uso único que a
  notificação leva. Um intent sem bilhete abre a app como antes.

**No servidor.**
- O aparelho é o FID (Firebase Installation ID), e o envio usa `message.fid`.
- O registo diz o ambiente da APK, e o servidor recusa o que não é o seu.
- O aparelho vive tanto como a sessão que o registou. Sai:
  - no logout dessa sessão (lib/push.js:largarAparelhosDaSessao, antes da rota);
  - quando a sessão acaba ou as sessões se terminam;
  - quando o FCM responde 404 com `UNREGISTERED`;
  - com a conta.
- Outro 404, ou um 400, só marca a falha. No máximo 10 por conta.
- O log diz só o código HTTP e o da Google, nunca o corpo, o identificador nem
  a chave.

**A configuração.**
- Os valores do Firebase não são segredos, porque vão dentro da APK. São
  Variables do repositório (ou segredos com o mesmo nome; a variável ganha),
  lidos no deploy.yml: `FIREBASE_PROJECT_ID`,
  `FIREBASE_SENDER_ID`, `FIREBASE_API_KEY`, `FIREBASE_APP_ID` e
  `FIREBASE_APP_ID_DEV`.
- O segredo é o `FCM_CONTA_DE_SERVICO`, o JSON da conta de serviço, num
  segredo do GitHub Actions que o passo «Juntar os segredos» publica nos dois
  workers.
- No dev vale o `FCM_CONTA_DE_SERVICO_DEV`, se existir.
- O manifesto tira o `AD_ID` que as bibliotecas da Google juntariam.

## O service worker e a versão
A app abre offline porque o service worker guarda a casca — os ficheiros da
app e mais nada — numa cache com o nome da versão (sw.js:CACHE; a versão é a
primeira entrada de web/avisos.js). Cinco regras seguram isso, e cada uma
custou uma avaria em produção (a história está no diário, de 2026-09-09 a
2026-09-12):

- Um carregamento serve-se todo da mesma cache, e ela enche-se de uma vez, no
  install, e só se estiver vazia (sw.js:encherSeVazia): uma cache com
  conteúdo e este nome é a de quem está a servir, e encher por cima dela é
  trocar os ficheiros a meio de um carregamento. O install não leva .catch():
  chegar a «em espera» é a prova de que a versão nova está inteira em disco.
- O worker novo espera. Só assume com um pedido da app, {tipo:'assumir'}, que
  ela manda depois de ter decidido recarregar (novidades.js:trocarDeWorker) —
  nunca um skipWaiting a meio de um carregamento, porque os endereços dos
  ficheiros não levam a versão. Fora de produção não guarda nada e assume logo
  (sw.js:GUARDA, sw.js:SEM_CACHE); a lista diz quem NÃO é produção, porque os
  endereços de produção são os de hoje e os de ontem.
- Só se serve e só se guarda o que está na SHELL (sw.js:SHELL): uma lista de
  permissão, e não de exclusões — o Cache API não lê Cache-Control, e o
  /equipa, com a sessão da equipa lá dentro, chegou a ir para o disco. Só
  status 200, e só da mesma origem.
- Uma navegação guarda-se e serve-se pela chave «/», seja qual for o endereço
  com que se chegou (as ligações por email levam ?repor=, ?convite=…, e a volta
  do /test leva ?entrou=1). Nunca
  o /index.html nem outro caminho que os assets redirecionem: a resposta
  guardada vem marcada como redirecionada e o browser recusa-a numa
  navegação. Uma resposta assim, se já estiver numa cache, refaz-se sem a
  marca antes de ser servida (sw.js:inteira).
- Publicar sem subir a versão não sai: o CI compara os ficheiros que a cache
  guarda com os da publicação anterior, e recusa se mudaram sem versão nova
  (chegada.js:decidir, chegada.js:ficheirosGuardados).

O registo (no fim do cloud/entrada.js) cala a recusa do browser com um
.catch() na promessa, além do try à volta: um browser que não aceita service
workers não é um defeito da app, que abre na mesma e só não abre sem rede, e
a rejeição por tratar chegava aos erros de produção (KAN-562).

Uma novidade do que só existe fora de produção (o mesmo soDev do catálogo
dos serviços) vai numa secção com soDev: true. Em produção essa secção não
diz respeito a ninguém, e um aviso que fique sem secções não aparece
(novidades.js:afetaMe, novidades.js:avisoParaMim). A versão sobe na mesma,
porque os ficheiros mudaram.

A rede de segurança do arranque (em linha no index.html, antes de todos os
<script>) apaga as caches e recarrega quando um ficheiro não carrega — mas
nunca sem rede (o navigator.onLine === false é o único valor de confiança),
no máximo uma vez em cada dez minutos, e levando antes o erro que a fez
disparar (index.html:levarAntesDeRecarregar). Só os ficheiros da casa a
fazem disparar (index.html:deFora): o beacon das estatísticas que o Cloudflare
injeta é recusado pela CSP (e pelos bloqueadores de anúncios), e curava a app
de dez em dez minutos por nada. O ecrã que tranca uma versão
velha demais fica acima do de entrada e tranca também as escritas
(novidades.js:gateAtualizar, e o CW.trancado que a api() respeita): velha
demais para se usar é velha demais para escrever.

O servidor também o sabe. A app diz a versão no cabeçalho X-Versao de cada
pedido (nucleo.js:api, nucleo.js:versaoDestaApp), e o POST /api/sync de uma
versão abaixo da mínima do /versao.json do deploy é recusado com 426, sem
gravar (worker/src/rotas/estado.js:recusaPelaVersao,
worker/src/lib/escritas.js:versaoRecusada); a app tranca com a mínima que o
servidor disse (nucleo.js:trancarPelaVersao), e o que ficou por enviar fica
no aparelho. Sem o cabeçalho, das versões de antes dele, ou sem se saber a
mínima, passa: o servidor não obriga toda a gente a atualizar de uma vez. Ao
voltar a rede, e à frente no máximo de dez em dez minutos, a app lê a mínima
outra vez (nucleo.js:versaoMinimaAoVoltar); a versão nova só se instala no
arranque, para não se perder um formulário a meio. A mínima
(avisos.js:VERSAO_MINIMA) sobe quando uma versão antiga estragava os dados
que a nova escreve.

## A app não afirma nem decide antes de saber
Entre abrir a app e o primeiro estado do servidor chegar há uma janela — um
instante com rede, seis segundos no pior caso. Nessa janela o que está no
aparelho pode estar velho, ser de outra conta, ou nem existir (navegação
privada, armazenamento limpo, um aparelho novo). Duas regras, que são o molde
de tudo o que aparece antes de o servidor falar (a história no diário,
2026-09-09):

A app não AFIRMA o que depende do servidor antes de saber. O sino, o cartão
dos movimentos por confirmar, os prazos, o crachá dos planeados e o aviso do
arranque perguntam primeiro a espera.js:sabemosOEstado; um vazio pergunta à
espera.js:esperaDoServidor, que só fala quando não se sabe mesmo nada —
sessão à espera do primeiro estado e base vazia — e diz «ainda não sabemos»
em vez de «não tens nada». A pergunta é «há sessão?» (espera.js:haSessao),
que se sabe do aparelho sem depender da ordem de carregamento, e não «a nuvem
já carregou?». A espera acaba em três alturas (nucleo.js:fimDaEspera): o
servidor falou, o pedido falhou, ou passaram seis segundos. Num aparelho sem
nada desta conta (espera.js:aparelhoVazio) e com a leitura do estado ainda a
caminho, os seis segundos não contam (nucleo.js:tectoDaEspera): «À espera do
servidor» fica até ela responder ou falhar, no máximo os 45 segundos do próprio
pedido (nucleo.js:TEMPO_API). E o que não
carregou diz que não carregou, e não que está vazio: os pedidos de ajuda que
falham a chegar dizem «Não deu para carregar os teus pedidos — tenta de
novo.», com o botão para tentar (ajuda.js).

A app não DECIDE a partir do que não sabe. O que o arranque deriva — as
rendas e as prestações planeadas, que também apagam recorrências órfãs —
espera pelo mesmo guarda (arranque.js:derivarDoArranque); o push não apaga
por diferença antes do primeiro estado (nucleo.js:pushNow); e a arrumação dos
anexos órfãos deita fora só o blob daqui, e espera por saber
(web/app/anexos.js:cleanFiles). Sem rede a app escreve na mesma — é offline
que mais se precisa de escrever, e o navigator.onLine mente num portal
cativo: o estado em que ela não decide não é «sem rede», é «antes de saber».

Os dados de exemplo não se carregam em produção, e isso pergunta-se antes de
escrever o botão (espera.js:podeExemplo), e não depois, a apagá-lo do DOM.

Uma ação que só se cumpre quando o servidor responde ocupa o seu botão logo ao
toque (imovel.js:imvAcaoComecou): «A guardar…» com a roda na cor da letra,
aria-busy e aria-disabled (não disabled: o foco fica), e um toque a mais não
manda o pedido outra vez. O ecrã muda quando a resposta chega, e não antes.
Numa falha o botão volta ao rótulo e o aviso diz porquê. Um repinte a meio
desenha o botão já ocupado (imovel.js:imvBotaoDaAcao). É o «É só meu» dos
donos, no «A tratar» da Declaração e no cartão das quotas.

Terminar sessão pergunta sempre «Este aparelho é teu?», e a resposta não se
guarda (partilha.js:janelaDeSair). «Sim, é meu» sai como sempre saiu: a base
local e o retrato ficam, e quem volta a entrar encontra o que deixou; o
finishLogin larga-os quando entra outra conta. «Não, apagar os dados daqui»
sai com os dados da conta (nucleo.js:encerrarSessao com apagarDados,
nucleo.js:apagarDadosDoAparelho): a base fica em branco, e saem o dono dela, o
retrato, as bases, as cópias de versões antigas, todas as chaves cujo nome
acaba no id da conta (as tarefas por enviar, a ligação do calendário, as
ligações dos grupos) e os anexos guardados no aparelho. Ficam as preferências
do aparelho (o tema, as dobras). Ao entrar de novo, a app descarrega tudo da
conta.

Antes de apagar, a app conta o que a conta ainda não tem
(nucleo.js:porEnviarAoSair): as alterações por enviar, as listas de tarefas
com alterações por guardar e os documentos a meio de subir. Havendo alterações
ou documentos, envia-os primeiro (nucleo.js:enviarAntesDeSair, até 15
segundos), e a janela diz «A enviar para a tua conta.». O que mesmo assim
ficar diz-se numa janela própria, «Ainda há dados por enviar»
(partilha.js:janelaPorEnviar), com a lista e o que fazer com cada coisa, e
três saídas: «Tentar enviar de novo» (só quando enviar resolve: as tarefas só
sobem quando se guardam na janela delas), «Terminar e manter os dados» e
«Apagar sem enviar», a linha vermelha. Nada por enviar se apaga sem a pessoa o
ter visto. O «Não sou eu» apaga sempre que não há nada por enviar
(entrada.js:CW.naoSouEu).

## A sincronização: o que é daqui e o que é do servidor
A app escreve no aparelho e sincroniza depois: cada gravação agenda um envio
das diferenças para o retrato do que o servidor já tem (nucleo.js:pushNow), e
de três em três minutos lê o estado (nucleo.js:pullNow). Só com o separador à
vista, e cada vez menos quando ninguém mexe na app — de dez em dez minutos
depois de dez parada, de meia em meia hora depois de uma hora
(nucleo.js:intervaloDeLeitura) —, porque cada leitura lê na D1 as linhas
todas da conta, mesmo quando acaba num 304; o primeiro toque volta ao ritmo
normal (nucleo.js:marcarAtividade). O retrato guarda um
resumo de cada entidade, e não o JSON dela (nucleo.js:resumoDeTexto): com o
JSON, o retrato chegava a passar de um terço da base. Quem não quer esperar
pelo ciclo puxa a página para baixo no topo: é uma leitura forçada, a mesma do
pullNow (cloud/puxar.js:puxAtualizar).

**Uma ação que o servidor confirma mostra-se logo.** Os colaboradores, os
cargos, os convites, as contas ligadas, as casas partilhadas, as quotas, o
controlo de um imóvel e sair dele não passam pelo envio: são pedidos à parte.
Com a resposta, a app muda a base e o CW.state com o que ela diz, repinta, e
só depois lê o estado inteiro, por trás (nucleo.js:aposAcao; nos ficheiros da
app, acessos.js:depoisDaAcao). Esperar pela leitura antes de repintar deixava
o aviso a dizer «feito» com o ecrã por mudar durante segundos. Quem escreve
uma ação destas segue três regras:

- Muda-se só o que a resposta garante, com a regra do servidor: a mesma pessoa
  com dois cargos fica numa linha só (cloud/colaboradores.js:colaboradorMudadoAqui),
  e uma divisão aplicada fecha o período de antes
  (cloud/utilizadores.js:divisaoEmVigorAqui). O que só ele sabe espera pela
  leitura: os dados de um imóvel que acaba de chegar, e as janelas das quotas
  de quem entra.
- O que se põe à mão não sobe. Os campos que só o servidor escreve ficam
  também na base do aparelho (nucleo.js:camposDoServidorAqui), e um imóvel que
  sai leva o retrato com ele (nucleo.js:casasQueDeixei).
- O que o servidor recusa não muda nada no ecrã.

Ler o estado é uma fusão a três, com o retrato como base
(nucleo.js:applyState). O que aqui está igual ao retrato passa a ser o que o
servidor tem, incluindo desaparecer; o que é novo, foi editado ou foi apagado
aqui fica por cima (nucleo.js:pendentesLocais, nucleo.js:reporPendentes), e o
push seguinte envia-o. Uma casa ou um registo que o servidor também tem não
vai inteiro por cima: funde-se com o do servidor e com a base deste aparelho
(nucleo.js:fundirCasaLocal, nucleo.js:fundirRegistoLocal; ver o parágrafo a
seguir). As marcas (os campos com _), os donos, as quotas, os de fora e o
histórico das quotas são sempre do servidor (nucleo.js:fundidoComServidor).
Duas exceções: uma base de outra
conta cede ao servidor inteira, e sem retrato os dados locais só sobem se o
servidor estiver vazio. Trocar o db pelo do servidor, como se fazia, perdia o
que se escreveu offline e o que um 429 recusou.

O que se apagou noutro aparelho sai deste, mesmo que a cópia daqui não seja
igual ao retrato (nucleo.js:mexidoAqui, KAN-568). Uma casa ou um registo que o
retrato tem e o servidor já não traz só fica, e volta a subir, com a prova de
que foi mesmo editado aqui: uma base e uma diferença para ela. Sem a prova é uma
cópia velha, ou um campo que uma versão nova da app acrescentou.

A casa e os registos fundem-se, não se gravam por cima. A casa, um
contrato, um movimento, uma ficha são JSON que duas contas (e cada aparelho)
gravam inteiros. Cada envio diz que versão do servidor leu: o aparelho tem,
por conta, a base de cada casa e de cada registo — a versão do servidor na
forma local, refeita a cada estado aplicado e trocada pelo que subiu em cada
envio aceite (nucleo.js:bases) —, e o put leva só os campos que mudaram
desde ela, com o valor que ela lhes dava, e os que saíram
(nucleo.js:baseParcial). O que é igual à base não sobe. O servidor funde o
que chega com o que tem (worker/src/lib/escritas.js:escreverCasa,
worker/src/lib/escritas.js:gravarRegisto,
worker/src/lib/permissoes.js:fundirCasaComBase): o que não mudou desde a base
fica como está; o que mudou ganha; um campo que saiu aqui sai; as listas com
id (as tarefas e as secções, as fotos, os quartos, as hipotecas e os
documentos delas; num contrato os documentos, o inventário, as chaves e as
renovações; numa ficha os documentos) juntam-se item a item — o que se
adicionou de cada lado entra, só sai o que se removeu do lado que envia, e o
mesmo campo mudado dos dois lados fica com o último. A ordem é a de quem a
mudou; o que só um lado tem entra antes do que se lhe seguia, ou no fim
(worker/src/lib/permissoes.js:fusaoOrdem). As regras de sempre vêm por cima
do fundido: na casa, o colaborador passa pelo fundirCasa (o que o cargo não
vê nem entra nem sai); no planeado de outrem que um colaborador confirma, só
next, until e muted entram (worker/src/lib/acesso.js:planeadoAGravar); os
anexos que a escrita junta têm a regra deles
(worker/src/files.js:regraDosAnexos). Uma fusão que deixa o JSON como estava
não grava (nem muda o autor). A casa grava por cima da revisão que leu; um
registo, por cima do texto que leu — outra escrita a meio faz repetir a
fusão, e à terceira é um 409 que não mexeu em nada. O cliente funde da mesma
maneira ao ler, com o mesmo código: o bloco da fusão vive igual, letra a
letra, em worker/src/lib/permissoes.js e em web/cloud/nucleo.js, e o
testes/fusao-da-casa.test.js compara-os.

Em lote. Um POST /api/sync com N operações gasta as mesmas consultas à D1 que
um com uma (worker/src/lib/escritas.js:aplicarOps): lê de uma vez as casas que
o pedido toca e o acesso a elas (escritas.js:lerCasas,
acesso.js:acessosACasas), as linhas dos registos (escritas.js:lerLinhas, com
as chaves numa lista JSON e json_each) e os anexos que a regra dos anexos tem
de ver (escritas.js:lerPresos); decide tudo em memória com as regras de sempre
(regraDoRegisto, planeadoAGravar, a fusão a três, recusaDosAnexos,
recusaPelaCompra) e grava com env.DB.batch — um lote para as fichas, um para
os registos, um para prender os anexos (as instruções do files.js:linkFiles,
apanhadas sem correr). As fases seguem a ordem em que o cliente manda: fichas,
registos e dados globais, casas apagadas, anexos. Um lote que falha corre
instrução a instrução, e só a má é o 500 da sua operação; uma escrita
condicional que não pegou relê e funde na volta seguinte (até três, depois o
409); a mesma linha duas vezes no pedido vai uma por volta, pela ordem. Medido
(testes/sync-lote.test.js): 7 consultas com 1 movimento novo e com 200; 9 para
uma comproprietária com anexos; 11 para um colaborador sem «Juntar anexos».

O que cada operação fez. O resultado de aplicarOps diz `acao` ('criado',
'editado', 'removido'), `scope` e `kind` ('house' numa ficha), e `igual: true`
quando a fusão o deixou como estava. A resposta ao cliente continua com a
forma de sempre (rotas/sync.js:paraOCliente tira estes campos); a contagem por
kind e ação é rotas/sync.js:contarOps, tirada na rota antes de despir os
resultados.

O pedaço do cliente é web/cloud/nucleo.js:LOTE_SYNC = 200, o máximo do
servidor (rotas/sync.js:MAX_OPS): com as consultas fixas, pedaços menores só
gastavam mais pedidos do travão de ritmo (60 em 15 minutos).

Recusa de validação (422). O servidor recusa por operação um contrato, uma
receita de uma casa e um crédito com data antes da compra do imóvel
(escritas.js:recusaPelaCompra). O cliente não reenvia
(nucleo.js:recusaPorValidacao): um registo sai do aparelho e do retrato (o
estado seguinte traz a versão do servidor, se havia); numa ficha só o crédito
recusado sai (se é novo) ou volta à data da base; diz-se a frase do servidor
uma vez por envio, com «Não foi guardado.».

No aparelho guardam-se as bases das casas e as dos registos por enviar
(nucleo.js:saveBases, nucleo.js:basesPorEnviar — gravadas no começo de cada
envio, antes do pedido); a de um registo que o retrato diz igual ao do
servidor é, no arranque, o próprio registo (nucleo.js:loadBases). Guardar
todas levava outra vez a base duas vezes para o localStorage. Cada base
guardada passa pela normalização desta versão ao carregar
(nucleo.js:normalizarDaChave): o objeto local também passou, e uma versão
nova que acrescenta um campo não faz o objeto parecer mexido. Era isso que
apagava: uma cópia velha que diferia do retrato só porque a versão nova a
normalizava de outra maneira subia inteira. Um envio sem base — uma versão de
antes, um PUT REST sem `base` — não remove nada: só junta e muda. Sem base no
aparelho (a primeira sessão com bases, uma cópia que esta versão normaliza de
outra maneira), o que o servidor já tem não sobe antes do primeiro estado
(nucleo.js:pushNow), e ao ler os campos simples são os do servidor e as
listas com ids juntam-se (nucleo.js:baseSemListas).

As definições que o servidor ainda não tem migradas sobem uma vez, logo a
seguir à leitura: a base fica sem a migração (nucleo.js:definicoesDaBase), e
a diferença sobe com a marca. Uma leitura com mais de um minuto sem envio, ou
vinda do arranque, não sobe a migração: espera pela leitura seguinte. Uma
marca nova entra em nucleo.js:MIGRACOES_DAS_DEFINICOES com os campos que
muda (ver nas armadilhas «Uma marca de migração nas definições não pode vir
do blank, e não sobe sozinha»).

Um contrato que o servidor ainda não tem com as comunicações migradas
(fisco.comunicacoesV) não sobe por isso: cada aparelho migra igual ao ler, e
o retrato é o da forma migrada. A base fica com as comunicações de antes da
migração (nucleo.js:comunicacoesPorMigrar), guardada no aparelho, e a fusão
ao ler usa-a migrada (nucleo.js:contratoMigrado); a migração sobe com a
primeira alteração que alguém faça ao contrato. Como nas definições, uma base
por migrar de uma leitura com mais de um minuto, ou vinda do arranque, espera
pela leitura seguinte (nucleo.js:MIGRACOES_FRESCAS_MS).

Os anexos sobem à parte dos registos. Guardar um anexo no aparelho é também subi-lo
(cloud/anexos.js: o idbPut embrulhado → subirAnexo), com a casa a que pertence quando já se
sabe (cloud/anexos.js:casaDoAnexo — a de um movimento é a do imóvel dele, e num dividido a da
última parte, a mesma a que o servidor o prende: cloud/anexos.js:casaDoMovimento); uma foto
começa a subir mal é escolhida, ainda sem casa,
com o nome do ficheiro. Se a gravação do registo chegar ao servidor antes de o upload acabar
— acontece com quatro em cinco fotos —, o linkFiles dela não encontrou o anexo; quando o
upload acaba, o cliente pede ao servidor para o prender ao registo da casa que já o refere
(cloud/anexos.js:prenderAnexo, worker/src/files.js:handlePrender), sem voltar a mandar o
conteúdo, e o PUT com ?casa= faz o mesmo (worker/src/files.js:prenderAoQueORefere). Depois
de cada envio aceite sobem os anexos que esta sessão ainda não tratou, vinte de cada vez
(cloud/anexos.js:subirPendentes) — nunca os mesmos outra vez. O que o servidor já tem sem
ter sido este aparelho a enviá-lo — o que desceu de lá, e o que ele recusou com 409 por ser
de outra conta — não se envia nem nas sessões seguintes, e não se avisa: fica numa lista do
aparelho, uma por conta, que sai com os dados dela (cloud/anexos.js:anexoNoServidor).

A miniatura de uma foto mora no R2 na chave tn/<id> (worker/src/files.js:chaveDaMiniatura),
sem linha em files: decide-se tudo pela linha do original (worker/src/files.js:
handleMiniatura). Vê-a quem vê a foto; escreve-a quem pode apagar a foto (um colaborador só
nas que ele carregou); não conta para o teto da conta nem para o travão dos uploads (tem o
seu, tn:); sai com a foto — o DELETE, a varredura e o apagar da conta levam as duas chaves
(worker/src/files.js:chavesNoR2).

O que o cliente não sabe ler não se apaga: um kind de uma versão mais nova,
ou um registo que não normaliza, fica congelado e relata-se
(nucleo.js:relatarIlegivel). Só é obsoleto o que o cliente reconhece e
decidiu deixar de exportar — os kinds retirados (nucleo.js:KINDS_RETIRADOS) e
a chave antiga de uma entidade que passou a viver noutra. E uma entidade vive
numa chave só: a ficha de um inquilino de um imóvel sobe como registo do
imóvel, e não também como registo do utilizador (nucleo.js:exportEntities).

Nada mudou, nada se refaz. O estado leva um selo (ETag), e a leitura manda o
último que aplicou (nucleo.js:pedirEstado): com um 304, ou com a resposta
igual à última, não se refaz a base nem se repinta. A primeira leitura da
página nunca é condicional. E a leitura de fundo não repinta com uma janela
aberta nem com alguém a escrever num campo (nucleo.js:aEscreverNumCampo).

Cada pedido tem tecto (nucleo.js:TEMPO_API): largar um pedido pendurado é o
que deixa o envio seguinte sair. E uma resposta do servidor não é falta de
rede: com 409, 429 ou 5xx o selo fica em «recusa» e a faixa di-lo enquanto
durar (nucleo.js:recusaPassageira); a frase do servidor diz-se num toast
(nucleo.js:avisoDoServidor). Um 422 é uma recusa de vez: a alteração larga-se e
a frase do servidor diz porquê. «Sem ligação ao servidor» é só sem rede, ou sem
resposta a tempo.

O que a app diz de uma falha está em nucleo.js:FRASES_API: sem rede, sem
resposta a tempo, e uma resposta que não é da app (uma página de erro em HTML).
A frase diz o que fazer, nunca o número do erro, e só aponta a «Ajuda e
sugestões» a quem tem sessão. A do servidor, quando a há, passa tal como vem.
Numa gravação a frase diz que fica no aparelho e se envia sozinha: quem a
repetisse ficava com o registo em dobro. Um anexo recusado diz a razão do
servidor e o que lhe acontece (cloud/anexos.js:avisarAnexoRecusado): fica à
espera de enviar, ou fica só no aparelho.

A sessão vive no cookie HttpOnly que o servidor põe; o aparelho guarda quem
entrou, não o token (o token só vem no corpo fora de produção e a pedido, para
os testes: worker/src/auth.js:tokenNoCorpo). Uma sessão antiga, guardada com
token, passa para o cookie no arranque (nucleo.js:largarTokenAntigo). Sair é
um ritual só (nucleo.js:encerrarSessao): num simples sair a base e o retrato
ficam, apagar a conta leva-os. E um 401 de uma palavra-passe errada não põe
ninguém fora (nucleo.js:sessaoCaiu).

## A cópia dos dados pode levar os anexos
«Guardar cópia» (web/app/copias-anexos.js:guardarCopia) abre uma janela com duas
escolhas, «Com as fotografias e os documentos» (.zip) e «Só os dados» (.json),
cada uma com o tamanho. Sem anexos não pergunta: sai o .json. Na vista da equipa
não abre nem guarda nada.

- O .zip tem o .json de sempre, `Anexos/<imóvel>/<nome>`, `Anexos/Sem imóvel/<nome>`
  e, na cópia que a equipa envia, `Pedidos de ajuda/Pedido N, captura K`. Um nome
  novo para um caminho do .zip passa sempre por copias-anexos.js:nomeDeFicheiro e
  copias-anexos.js:nomeLivre: os nomes vêm de outras pessoas.
- O que liga cada ficheiro ao registo é a lista `copia.anexos` do .json
  (`[{id, ficheiro}]`), e não o nome.
- Um anexo que não se lê diz-se antes de haver ficheiro. Sem rede, ou com o
  servidor a falhar, há «Tentar de novo»; o que já não existe fica na lista
  `Ficheiros em falta.txt`, dentro do .zip.
- Repor aceita .zip e .json: copias-anexos.js:reporFicheiro decide pelos primeiros
  bytes, e não pelo nome. Voltam só os anexos que um registo da base final refere e
  que a app já não tem. Os de um registo que mudou depois da cópia não voltam,
  porque o registo fica como está, e a pergunta diz quantos são.
- Os que voltam ficam numa lista guardada no aparelho (cloud/anexos.js:LS_POR_ENVIAR)
  até a conta os ter. O cloud/anexos.js:enviarRepostos esvazia-a um a um, em cada
  ciclo e também na sessão seguinte, até cinquenta por hora: o servidor aceita
  sessenta anexos novos. O aviso diz que seguem para a conta, outro diz quando já lá
  estão todos, e o «Terminar sessão» conta os que faltam (nucleo.js:porEnviarAoSair).
- Saber se a conta ainda tem um anexo pergunta-se sem a cache do browser
  (cloud/anexos.js:anexoAindaExiste).
- A cópia que a equipa envia só leva o que é da pessoa: uma casa em que ela
  colabora é de outro dono e fica de fora, como na cópia da app
  (worker/src/lib/copia-dos-dados.js:soDaConta, acessos.js:dbSoMeu). Leva no cabeçalho, em `copia.daConta`, os pedidos de
  ajuda e o registo (worker/src/lib/copia-dos-dados.js:pedidosDaCopia e
  worker/src/lib/copia-dos-dados.js:registoDaCopia). Uma tabela nova com dados de
  uma pessoa obriga a decidir se entra aqui.
- Uma ponte nova da APK que leve dados para fora entra na lista `PONTE` do
  web/app/leitura.js.

## Repor uma cópia com sessão não apaga o que é dos outros
Sem sessão, repor uma cópia de segurança substitui a base do aparelho. Com
sessão, a reposição muda a conta e os outros aparelhos, e por isso é registo a
registo (copias.js:planoDaReposicao, com as regras de
nucleo.js:regrasDaReposicao): a app lê a conta primeiro, e sem a ler não
repõe. O que o servidor tem mais recente do que a cópia fica como está; o que
é de uma casa com outras pessoas (comproprietários, colaboradores, de outro
dono) ou que outra conta criou ou escreveu nunca sai; o que a cópia tem e a
conta já não tem volta, salvo o que outra conta criou numa casa com outras
pessoas, ou uma casa que não era minha; e só sai o que é só meu e a conta já
tinha antes da cópia. Um imóvel que sairia com registos que ficam, fica. As
definições e o meu perfil seguem a regra de manter; os outros proprietários
vêm do servidor.

«Mais recente» mede-se pelo relógio do servidor: cada registo leva o
instante da versão que o aparelho leu (_atServidor), e a cópia leva à frente
um cabeçalho com o instante em que se fez e até onde o aparelho tinha lido
(copia.feitaEm, copia.servidorAte; copias.js:cabecalhoDaCopia). Uma cópia sem
cabeçalho usa o dia do nome do ficheiro, e sem nenhum dos dois nada do que
está na conta sai. O envio que se segue não manda o «del» do que a reposição
tirou e é protegido, até um envio chegar ao servidor ou passarem dez minutos
(nucleo.js:reposicaoArmada). A pergunta diz a data da cópia, que com sessão
muda a conta e os outros aparelhos, quantos movimentos (por ano) e contratos
saem, o que volta e o que fica como está (copias.js:perguntaDaReposicao).

Uma casa acabada de criar com os donos fora da app ou com o histórico das
quotas escritos guarda-os no servidor (ver «Os donos fora da app», nos
Grupos partilhados); se a casa voltar sem eles, a app avisa uma vez, para os
confirmar na ficha (nucleo.js:avisarQuotasQueNaoVieram).

## As Definições
A raiz é a do canvas de 2026-10 (M-Definicoes): Conta, Dinheiro e IRS, App,
cada uma com o rótulo e as linhas numa lista com divisórias
(estilos.css:.def-lista). Cada linha é um botão com o ícone num
quadrado de 36, o título, o resumo e a seta (definicoes.js:linhaDaRaiz); no
computador as secções correm em duas colunas (estilos.css:.def-raiz). No
fim, com sessão, «Terminar sessão». A raiz é uma só, declarada como dados: a
base declara as secções (definicoes.js:DEF_SECCOES) e as linhas
(definicoes.js:DEF_LINHAS), e a nuvem acrescenta as dela sem reescrever a
página de ninguém (definicoes.js:linhaDefinicoes). Secções seguidas com o
mesmo título juntam-se numa lista só (definicoes.js:seccoesVisiveis): a «App»
é a 'aplicacao', a 'ajuda' e o 'sobre', e os ids 'conta', 'ajuda' e 'sobre'
ficam, porque a nuvem pendura lá as linhas dela (cloud/partilha.js,
cloud/novidades.js). A secção Conta é da nuvem — o cartão do perfil e a
Segurança (partilha.js:cartaoDoPerfil, partilha.js:vCloud) —, e da base só tem
a porta das Comunicações, que aparece quando a página tem alguma coisa; sem a
nuvem fica vazia e some.

Uma linha diz a secção, a ordem, o rótulo, o ícone e o resumo (que pode ser
uma função, lida a cada pintura), e mais: page, a subpágina que abre, ou ir,
o separador onde a coisa vive (go), que nenhuma das de hoje usa: uma linha
das Definições não leva para fora delas — a situação fiscal vive só na página
do IRS, os Colaboradores nas Pessoas e os Grupos nas Casas; cracha,
uma função que devolve o número do crachá, que a navegação lateral mostra
(nenhuma das de hoje o usa: o crachá dos pedidos dos Grupos vive na aba
deles e na linha da gaveta, servicos.js:crachaDe); se, uma função que diz
se a linha aparece agora (o «Ajudar a melhorar», rasto.js:rstLinhaDasDefinicoes,
e os «Avisos por email», avisos-email.js:aveLinhaDasDefinicoes, que só aparecem
com sessão); e linha, uma linha desenhada à
parte, dentro da lista — o Tema. Um html continua a ser um cartão inteiro, à
parte da lista. O Tema está na própria raiz, num segmentado Automático, Claro
e Escuro que grava ao tocar e devolve o foco ao botão escolhido
(definicoes.js:linhaDoTema, definicoes.js:temaEscolher; as opções têm o id
defTema_<tema>), como os segmentados das categorias e dos grupos; por baixo,
só no Samsung Internet e com o Automático, a nota que diz onde se desliga o
escurecimento forçado (definicoes.js:notaDoSamsung; ver «Tema escuro e a
regra do color-scheme»). O toque no
título leva à página do Tema (definicoes.js:vTema), que explica o que fazer
quando o browser não passa a preferência do sistema e continua a gravar pelo
tema.js:setTheme.

A linha «Comunicações», na Conta, abre uma página (definicoes.js:vComunicacoes,
KAN-583) com o que a app manda à pessoa: os dois emails que se desligam, com o
envelope (o ícone carta), uma nota com os emails que chegam sempre
(novidades.js:notaDosEmails) e o cartão das «Notificações». Não é uma secção da
raiz (decisão do Martinho, 2027-01-01). As linhas pendura-as a nuvem na
'comunicacoes', como numa secção, e desenham-se com a mesma função da raiz
(definicoes.js:partesDasLinhas). O que não é uma mensagem para a pessoa fica
onde estava: o calendário do telemóvel na Conta, o «Ajudar a melhorar» na App.

A primeira linha são os «Avisos por email»
(avisos-email.js:aveLinhaDasDefinicoes, estilos.css:.ave-def): o interruptor
do email diário dos planeados em atraso, só com sessão e com os Planeados
ligados. Como o «Ajudar a melhorar», a linha inteira é o botão (role="switch"),
o estado diz-se em palavras e, ligado, na cor da frente; lê a escolha do
servidor quando a página se pinta e grava ao tocar, com um aviso a dizer o que
ficou. As duas ligações do email chegam pelo endereço
(avisos-email.js:aveApanharDoEndereco): /?avisos abre a página com a linha em
foco e /?planeados abre os Planeados; sem sessão o destino espera pela entrada
(avisos-email.js:aveTentarDestino), e a chave sai do endereço. Logo a seguir vêm
as «Novidades por email» (novidades.js:nveLinhaDasDefinicoes, KAN-581), com o
mesmo desenho e as mesmas regras, para qualquer conta. Nascem ligadas, e é o
único sítio da app onde se escolhem: nem o criar conta nem o ecrã dos Termos
falam delas.

As «Notificações» são um cartão (push.js:avtCartao), e não um interruptor:
ativá-las pede a autorização do Android, e o que chega e a ligação à Política
têm de estar ao lado do botão. Aparece em todo o lado: fora da app para Android
diz «Só na app para Android» e como as ter.

A cabeça das subpáginas é o backRow, e não é um texto fixo: é um getter do
window (definicoes.js:cabecaDaSubpagina), lido na hora por todas as
subpáginas — as da base e as da nuvem, que continuam a escrever
backRow+vCloud() sem mudar. É só das Definições: os Grupos e os Colaboradores,
que são separadores das Casas, não a têm. No telemóvel é o Voltar, colado ao
topo, que sobe sempre à raiz (goSet('')); vai de ponta a ponta do ecrã, como
as filas que deslizam de lado por baixo dele, e o botão fica a 16px da borda
(KAN-547). No computador o Voltar some e fica a navegação lateral das
Definições (definicoes.js:navDasDefinicoes, o canvas D-DefCategorias): as
mesmas secções e linhas da raiz, com a página aberta acesa — o IRS e as
etiquetas acendem as categorias, os termos e a política o aviso legal
(definicoes.js:paginaDasDefinicoes) —, posta ao lado do conteúdo pela folha
(estilos.css:.wrap:has(>.def-nav)). A página da Ajuda fica sem ela, e o «?»
do cabeçalho não aparece nas Definições. O navRow (definicoes.js:navRow) é uma função, com o
desenho das linhas da raiz num cartão só dela (o aviso legal usa-a), e os
títulos das subpáginas da base são os do canvas.

As páginas:

- «Categorias, etiquetas e IRS» é uma página só (definicoes.js:vCats, o
  canvas D-DefCategorias): Pagamentos e Receitas num segmentado
  (definicoes.js:defArvoreEscolher), «Repor as de origem» e «Nova
  categoria»; a tabela (definicoes.js:tabelaDeCategorias), com a seta das
  subcategorias, que abrem no sítio (definicoes.js:defCatAbrir), quantos
  movimentos, a coluna do Anexo F (só nos pagamentos;
  definicoes.js:colunaDoAnexo, que o setIrsMapa lê pela posição), o
  interruptor «Fora dos totais» e o ⋯ (mudar o nome,
  definicoes.js:mudarNomeCategoria; nova subcategoria; apagar); por baixo, as
  etiquetas em chips que se removem (definicoes.js:cartaoDasEtiquetas) e o
  que o art. 41.º deixa deduzir (definicoes.js:cartaoDoArt41). A tabela
  mede-se a si própria, e não o ecrã: cada linha parte-se em duas
  (estilos.css:.def-cat) quando o cartão tem 640px ou menos
  (estilos.css:.card.def-tabela, o @container defcat), e um browser sem
  container queries fica com a regra do ecrã (o @supports not). Dos 901px
  para cima a navegação lateral das Definições come 274px, e uma regra pelo
  ecrã deixava cinco colunas em 341 a 540px, com os nomes a 0px. Uma grelha
  que vive ao lado da navegação lateral parte-se por container query, nunca
  por media query. A lista da coluna do Anexo F parte as opções em linhas em
  vez de as cortar (estilos.css:.def-cat-col, o .selopt span): estreita, vai
  até à borda do cartão (100cqi), larga, até 340px. O «Fora dos totais» de
  cada linha é um <label> com o interruptor (definicoes.js:tabelaDeCategorias,
  estilos.css:.def-cat-fora): o toque no rótulo liga, e a área chega aos
  44px; ligado é vermelho (--danger) e não o cobalto dos outros
  interruptores, porque tira a categoria das contas. «Repor as colunas do Anexo F» vive numa linha só dela, por baixo da
  nota (estilos.css:.def-repor). As confirmações de apagar uma categoria, uma
  subcategoria ou uma etiqueta dizem quantos movimentos no singular ou no
  plural (definicoes.js:delCat, definicoes.js:delSub, definicoes.js:delTag).
  No dedo, os segmentados (estilos.css:.def-abas>button), a coluna do Anexo F
  e o × das etiquetas têm 44px, e a seta das subcategorias fica com 40px de
  largura e uma área que cresce com um ::before
  (estilos.css:button.def-cat-abre::before). As subpáginas
  'irs' e 'tags' continuam a abrir e dão a mesma página (o fisco.js manda
  para goSet('irs')), e os textos que ensinam o caminho para as etiquetas e
  para a coluna do Anexo F de uma categoria dizem «Definições → Categorias,
  etiquetas e IRS» (movimento.js:addTxTag, cloud/selecao.js:CW.selEditar,
  fisco-avisos.js:fiscoAvisos, fisco.js:fiscoKpis). A coluna do Anexo F
  oferece «A confirmar em cada despesa», e a omissão de uma categoria sem
  regra é «A confirmar (por omissão)», a âmbar; o vazio de uma categoria com
  regra de origem grava-se «a confirmar», e o de uma subcategoria com regra
  de origem grava «Como a categoria» (dados.js:IRS_MAPA_HERDA), que o menu
  mostra como o vazio (definicoes.js:setIrsMapa, definicoes.js:colunaDoAnexo);
  sem regra de origem, o vazio apaga a chave. O AIMI
  não tem menu: «Não dedutível · vai ao quadro 9» (definicoes.js:colunaDoAimi).
  As notas das regras de origem (dados.js:IRS_MAPA_NOTAS) são frases curtas, sem
  termos de contabilidade, e abrem no «?» ao lado do nome da categoria
  (definicoes.js:defCatAjudaBtn, definicoes.js:defCatExplicar), com 32px no rato e
  44px no dedo; por baixo da linha fica só o que muda por escolha da pessoa. No
  telemóvel, o nome parte em duas linhas em vez de se cortar. O cartão do art. 41.º diz o mesmo que o guia de declarar as
  rendas (definicoes.js:cartaoDoArt41). As categorias que o IRS lê não têm
  «Apagar» (ver «As categorias que o IRS lê»).
- «Importar e cópias» (definicoes.js:vImport, D-DefDados): a cópia de
  segurança (repor com sessão segue «Repor uma cópia com sessão não apaga o
  que é dos outros»; o cartão diz o que a reposição faz — sem sessão,
  substitui os dados deste aparelho e mostra antes o que sai; com sessão,
  traz de volta o que a cópia tem e mantém o que outros registaram e o que é
  mais recente) e a exportação lado a lado — os Movimentos só com o que é meu e,
  com a Declaração ligada, o Anexo F do ano (fisco-exportar.js:fiscoCsv), que
  é o da Declaração, com os imóveis de quem declara contigo; por baixo dele, a
  nota diz quantos pontos ficam em «A tratar antes de entregar», com o botão
  para a Declaração (definicoes.js:notaDoCsvDoAnexo) —;
  o Splitwise, cujo cartão diz que a app lança o custo de cada despesa, sem a
  parte de quem não é dono, e que a Declaração conta a quota do imóvel, com o ficheiro escolhido ou colado (o imóvel, o «Só desde» e
  a pré-visualização ficam na janela seguinte, splitwise.js:swMapModal; ver
  «A importação do Splitwise lança o custo dos donos») e «Anular a última
  importação (N movimentos, dd/mm/aaaa)», só de uma importação minha
  (definicoes.js:ultimaImportacao, splitwise.js:swLotesMeus); e «Apagar todos os dados» — com sessão, o
  cartão diz porque não se apaga aqui e dá «Terminar sessão» e «Apagar a
  conta» em vez do botão.
- «Valores por omissão» (definicoes.js:vDefaults, M-ValoresOmissao): duas
  listas de linhas, o que é à esquerda e o campo com a unidade à direita
  (definicoes.js:linhaDeValor — o rótulo é a linha inteira); a nota do fim
  diz o que vale cada campo em branco. Cada campo grava sem repintar
  (definicoes.js:gravarValorPorOmissao, com as regras em
  definicoes.js:NORMA_DOS_VALORES): o setSet repintava a página e destruía o
  campo para onde se ia — o foco caía no body e, no telemóvel, o teclado
  fechava. O campo passa a mostrar o valor gravado (o horizonte em branco é
  1, a rentabilidade em branco volta a 5); a rentabilidade usa a regra do
  avaliacao.js:capTargetSet, sem o chamar, porque ele repinta. A unidade tem
  a mesma largura em todas as linhas, também a 520px ou menos, e os campos
  ficam numa coluna (estilos.css:.def-unidade).
- Os «Filtros comuns» são uma lista de linhas, com o apagar à direita
  (definicoes.js:vFiltrosComuns).

As páginas que a nuvem pendura na raiz vestem o mesmo:

- «Segurança» (partilha.js:vCloud; o nome e o subtítulo — «Palavra-passe,
  sessões e apagar a conta» — vêm de SUBPAGE.cloud) é só a segurança: a frase
  da sessão de 30 dias e um cartão com quatro linhas — «Mudar a
  palavra-passe», «Terminar sessão nos outros aparelhos», «Terminar sessão»
  (com «Entraste como <email>», para se saber de que conta se sai; pergunta
  se o aparelho é teu: ver «A app não afirma nem decide antes de saber») e «Apagar
  a conta», a linha vermelha com data-risco="destroi" que abre a
  confirmação. Não tem título por dentro (o da página já o diz); a secção tem
  aria-label="Segurança". A linha da raiz das Definições diz «Segurança», com
  o cadeado ('lock') e o sub «Palavra-passe, sessões e apagar a conta» (sem
  sessão, «Inicia sessão»), e não mostra o id. Sem sessão, a página é o
  cartão «Segurança · Sem sessão iniciada» com «Iniciar sessão». O perfil
  está no cartão do topo das Definições (partilha.js:cartaoDoPerfil); o id e
  a partilha entre contas nas Pessoas › Proprietários; os grupos partilhados
  no separador Grupos. Sem o separador dos Proprietários nesta conta
  (servicoLigado('owners') falso), a partilha entre contas fica na Segurança,
  numa secção à parte por baixo («Partilhar com outras contas», o h2
  #ptPartilhaConta), com o id, as ligações todas, o campo, os pedidos e a
  ligação de partilha (partilha.js:comproprietariosCorpo, com as ativas) — é
  o único sítio onde se chega a ela; com o serviço Colaboradores também
  desligado, fica lá a frase de quem o liga.
- A partilha entre contas vive por baixo da lista dos Proprietários
  (partilha.js:comproprietariosHtml, a secção «Partilhar com outras
  contas»): os convites por responder nos dois sentidos, como linhas com o
  avatar e as ações certas (partilha.js:connCard); a linha «O teu código de
  partilha», com o código de 8 caracteres e «Copiar» (partilha.js:CW.copyId),
  logo acima do campo «O código do outro utilizador» —
  dar o meu e escrever o do outro no mesmo cartão
  (partilha.js:comproprietariosCorpo); os pedidos e a ligação de partilha. As
  ligações ativas não se repetem lá, que já estão na lista de cima
  (pessoas.js:donosComPartilha), e o vazio só diz «Ainda não tens
  contas ligadas.» quando não há ligação nenhuma. Com o serviço Colaboradores
  desligado nesta conta, no lugar da secção fica a frase «O serviço
  Colaboradores está desligado nesta conta. A partilha entre contas fica
  disponível quando o suporte o ligar.» O «Copiar» diz que o
  código foi copiado; sem clipboard, ou com a cópia recusada, di-lo e escreve o
  código na frase — nunca «copiado» sem ter copiado. Um toque longo no código
  apanha-o inteiro (estilos.css:.pt-meuid, user-select:all). Um convite de ligação
  recebido tem o fundo --accent-soft, o título e a frase em --accent-text e
  o avatar em --card (estilos.css:.pt-linha.pt-convite). Os erros dizem-se
  junto do campo: o «Ligar» vazio e o que o servidor recusa (o próprio id) no
  #cw_peer (partilha.js:CW.addConn); a palavra-passe fraca na nova, que
  mantém a caixa dos requisitos no aria-describedby
  (partilha.js:falhaPalavraNova), e o desencontro na confirmação
  (partilha.js:CW.savePassword); o #cw_pw_err fica para o que o servidor
  responde. Diz-se «contas ligadas» em tudo («Contas ligadas.», «As
  contas deixaram de estar ligadas.»), nunca «ligação» nem «conexão»: «ligação»
  fica só para um endereço. Um convite por usar apaga-se; não se «revoga».
  Remover uma abre «Remover <nome> das contas ligadas» (partilha.js:CW.delConn), com a frase de
  partilha.js:fraseRemoverLigacao — quantas casas deixo de partilhar e
  quantas das que recebo deixam de aparecer, sem «casa(s)» e sem género —, e
  o botão «Remover» vermelho, que o confirmModal tira da primeira palavra do
  título. No dedo, os .btn.sm desta página e dos pedidos têm 44px.
  «Editar casas partilhadas», na ficha do outro (ou «Casas partilhadas» em
  cada ligação, na Segurança sem os Proprietários), abre «Partilha com <nome>»
  (partilha.js:CW.sharesModal): as minhas casas com a caixa que as adiciona
  ou remove (a nova traz, ao marcá-la, a divisão real e a pergunta «… já era
  dono deste imóvel?» — ver «Os donos fora da app», nos Grupos partilhados;
  a que sai diz que o outro deixa de a ver), e por baixo as que o outro partilha comigo; cada casa
  partilhada mostra a divisão em vigor, a proposta por responder (confirmar,
  rejeitar ou cancelar ali mesmo) e «Propor nova divisão», que abre os
  campos com a divisão atual (partilha.js:quotasDaCasaHtml). A nota por baixo das
  quotas diz o que vai acontecer, pela mesma regra do servidor
  (imovel.js:imvPropostaSemMudanca, o par de rotas/casas.js:propostaSemMudanca):
  com a divisão de hoje, a casa fica partilhada já; com outra, só depois de o outro
  confirmar. Uma casa acabada de adicionar ainda não traz os donos do servidor: conta
  como minha (partilha.js:quotasDe), e a divisão de partida é a meias. Muda enquanto se escreve. Quem recebe a casa tem uma linha no sino
  («Ana partilhou T2 Arroios contigo»), do house_events 'casa.partilhada'.
- «Ajuda e sugestões» (ajuda.js:vAjuda, M-Ajuda): «Como se faz», os
  tutoriais num carrossel (ajuda.js:tutoriaisNaAjuda); as «Apresentações» —
  as boas-vindas e a de cada separador —, no mesmo carrossel
  (ajuda.js:apresentacoesNaAjuda; ver «A apresentação»); as perguntas de
  destaque, com a porta para as outras; «Os teus pedidos» com «Novo pedido», cada um uma linha que se toca, com o
  selo do estado — Recebido cobalto, Em resolução âmbar, Concluído verde —,
  «Problema · data» encostado à direita com a seta de abrir, o assunto, e a
  última resposta da equipa numa caixa --accent-soft com o texto
  --accent-text e raio 12, cortada às três linhas
  (ajuda.js:linhaDoPedidoAjuda, estilos.css:.aj-resposta), e a espera da
  casa enquanto não chegam. Tocar num pedido abre-o numa janela só de
  leitura, «Pedido #XXXXXXXX» (o número do email): o estado, o tipo e a
  data, o assunto, o que a pessoa escreveu com as mudanças de linha, e as
  respostas da equipa todas, pela ordem, cada uma com o dia e a hora; sem
  resposta, diz que ainda não há e que chega ali e por email. Só tem
  «Fechar»: um pedido enviado não se edita (ajuda.js:CW.pedidoAbrir). O
  servidor junta a cada pedido as respostas do fio, só o texto e a hora: nem
  as notas internas, nem quem respondeu (rotas/tickets.js:comAsRespostas); e o rodapé com a versão. O «Novo pedido» tem
  44px no dedo. As perguntas frequentes são uma lista só
  (partilha.js:PERGUNTAS_FREQUENTES), as de destaque na Ajuda e todas na
  página delas (partilha.js:vFaq), cada uma a abrir no sítio, com
  aria-expanded (partilha.js:perguntaHtml, partilha.js:CW.perguntaAbrir).
- «A equipa e a tua conta» (ajuda.js:autorizacaoNaAjuda), na Ajuda depois de
  «Os teus pedidos»: um cartão sem botão, com a frase «A equipa só vê a tua
  conta com a tua autorização, dada num pedido teu: a equipa pede no pedido,
  e tu autorizas ou recusas lá. Vale enquanto o pedido estiver aberto, até 7
  dias.» e, por baixo, «Quem da equipa viu a tua conta»: «Vista por Ana
  (equipa) a 12/12, 10:40», da mais recente para trás, as últimas 50; sem
  vistas, «Ninguém da equipa viu a tua conta.». O motivo que a equipa escreve
  não aparece. Antes de o servidor responder não afirma nada (a espera da
  casa), e uma falha diz-se com «Tentar de novo». A autorização geral (24
  horas ou 7 dias, sem pedido) acabou a 2026-12-17 (KAN-528).
- A equipa pede num pedido, e é na ficha desse pedido
  (ajuda.js:corpoDoPedidoAjuda, ajuda.js:blocoDaAutorizacao) que a pessoa
  responde. À espera, logo a seguir ao assunto, num bloco com contorno âmbar:
  «A equipa pede para ver a tua conta para resolver este pedido», o que a
  equipa vê (tudo, só para ler), o que não pode (mudar, apagar, ver a
  palavra-passe), quanto tempo («enquanto este pedido estiver aberto, até 7
  dias»), que cada entrada fica na lista, a ligação à Política de Privacidade
  (pontos 4, 5 e 7), e «Recusar» e «Autorizar» (ajuda.js:CW.autorizacaoRecusar,
  ajuda.js:CW.autorizacaoAceitar). Nenhum pergunta antes: o bloco já disse
  tudo. Autorizada, no fim da ficha: «Autorizada até sábado, 19/12, 10:40, ou
  até este pedido ficar concluído» (o «Autorizada» a verde, --in, na cor do
  texto, que o escuro forçado não apaga) e «Remover a autorização»
  (ajuda.js:CW.autorizacaoRemover), que remove logo. Recusada ou acabada,
  uma frase, só enquanto o pedido está aberto. O rodapé continua só com
  «Fechar». O erro do servidor vai para o aviso e o estado lê-se de novo.
- Na lista «Os teus pedidos», a linha de um pedido com a equipa à espera leva
  a marca «A equipa pede para ver a tua conta» (contorno âmbar), e a de um
  autorizado «A equipa pode ver a tua conta até …» (contorno cobalto)
  (ajuda.js:marcaDaAutorizacao). É assim que a pessoa recebe o pedido na app.
- O email «A equipa pede para ver a tua conta» (correio.js:cartaPedidoVerConta)
  abre a app com ?pedido=<id>: a chave sai do endereço, fica na sessão do
  browser, sobrevive a entrar, e a Ajuda abre com esse pedido à frente quando
  os pedidos chegam (ajuda.js:ajPedidoDoEndereco, ajuda.js:ajTentarPedido).
- Uma autorização ou um pedido à espera cujo prazo passa com a página aberta
  deixa de se dizer em vigor (o relógio do aparelho, ajuda.js:autorizacaoDoPedido).
- As datas da autorização escrevem-se «sábado, 19/12, 10:40» e as das vistas
  «12/12, 10:40», com o ano só quando não é o deste ano
  (ajuda.js:diaEHoraDaAutorizacao).
- No dedo, os botões do bloco têm 44px (estilos.css:.az-botoes).
- O pedido ao suporte (ajuda.js:CW.newTicket, M-NovoPedido) é uma janela com
  o tipo num segmentado, que troca os textos sem apagar o que se escreveu
  (ajuda.js:CW.ticketTipo), os contadores de caracteres fora do rótulo, e os
  campos vazios ditos junto deles (ajuda.js:CW.sendTicket). Leva a versão da
  app (o VERSAO de web/avisos.js), e não a dos termos. A caixa da descrição
  tem 130px de início e cresce com o texto; com o teclado aberto mede no
  máximo 28% do que se vê e rola por dentro, com o cursor à vista
  (estilos.css:.tk-desc, o bloco da Ajuda). O corpo e o rodapé são os de todas
  as janelas com o teclado.
- «Novidades» (novidades.js:novHtml): por versão, «Versão N» e a data, e as
  secções que abrem e fecham (aria-expanded) — a primeira aberta
  (novidades.js:novPrimeira), as outras com quantas novidades têm. Abrir uma
  secção troca só a lista (novidades.js:#novLista) e devolve o foco ao
  botão. Na janela vai sem cartão, na página das Definições num cartão, e a
  linha da raiz tem o crachá do «N por ler». A página tem o seu cabeçalho,
  «Novidades» e «O que mudou em cada versão» (novidades.js:SUBPAGE.novidades,
  que o render lê): sem ele, caía no do separador, «Definições» com o
  subtítulo do Tema.

Um instante escreve-se «dd/mm/aaaa» (definicoes.js:dataDoInstante): os
convites, a última importação.

## Grupos partilhados
Um grupo de imóveis partilha-se como grupo, e não casa a casa: quem está no
grupo vê e gere todas as casas dele (menos as de que saiu — ver
«Sair de um imóvel» abaixo), com o que isso já significa
numa casa partilhada por ligação — vê e edita contratos, movimentos e
pessoas, entra nas quotas e nas propostas (worker/src/lib/acesso.js:participantsOf,
worker/src/lib/acesso.js:canAccessHouse, worker/src/lib/acesso.js:acessoACasa). A
regra vive no mesmo sítio que já decidia as partilhas por ligação; o estado
traz as casas dos grupos com os membros em participants
(worker/src/rotas/estado.js:rotasEstado), e o cliente não distingue uma casa
de grupo de uma casa partilhada por ligação.

Um grupo tem um dono, membros e casas (a migração 0017). Cada membro põe no
grupo casas SUAS — as que criou — e remove-as; o dono remove qualquer casa e
remove membros; sair leva as casas que se pôs; o dono não sai, apaga
(worker/src/rotas/grupos.js:rotasGrupos). Entra-se por uma ligação do dono,
multi-uso e com prazo de sete dias, mas ninguém entra sem o dono aceitar:
quem a abre fica com um pedido pendente (a migração 0018), e só passa a
membro quando o dono o aceitar nos pedidos por responder da Visão geral, no
sino, no cartão do grupo ou na janela dele
(web/cloud/grupos.js:CW.grupoAceitarPedido, partilha.js:linhasDosPedidos,
notificacoes.js:notifPedidos). Uma ligação
enviada à pessoa errada não dá acesso a nada, e enquanto espera, quem pediu
não vê nem os ids das casas (worker/src/rotas/grupos.js:pedidosDeGrupo). Só o
SHA-256 do token fica na base, e o 404 da ligação não distingue inválida de
expirada, revogada ou de grupo apagado
(worker/src/rotas/grupos.js:rotasPreVisualizacaoGrupo).

No cliente, um grupo partilhado é um grupo de imóveis como os outros — serve
de filtro, e um movimento atribuído a ele divide-se pelas casas — marcado
_partilhado, e nunca sobe como registo do utilizador
(web/cloud/nucleo.js:gruposPartilhadosEm, web/cloud/nucleo.js:exportEntities);
um grupo partilhado conta como vivo na fusão do estado, para o registo
antigo ficar obsoleto e sair
(web/cloud/nucleo.js:entidadesDosGruposPartilhados). Partilhar
um grupo privado mantém-lhe o id, para os planeados e os modelos que o apontam
continuarem a apontar (web/cloud/grupos.js:CW.grupoPartilhar). A janela do grupo
(web/cloud/grupos.js:CW.grupoModal) mostra a cada um só o que o servidor lhe
deixaria fazer; a aterragem de ?grupo= segue o molde das outras duas ligações
(acessos.js:parseConvite, entrada.js:modalGrupo,
web/cloud/grupos.js:CW.entrarNoGrupo); os partilhados vivem no separador
Grupos ao lado dos privados, cada um no seu cartão
(web/cloud/grupos.js:cartaoDoGrupoPartilhado).

**Onde vivem os grupos.** Os grupos são um separador da base, «Grupos»
(navegacao.js:TABS; servicos.js:vistaDoSeparador despacha para
definicoes.js:vGrupos), uma aba das Casas, logo a seguir aos Imóveis:
AREAS.casas.ids e o grupo «Casas» do NAV_GROUPS são
`['properties','groups','contracts','pessoas','visits']` (navegacao.js:AREAS,
navegacao.js:NAV_GROUPS). Valem para as abas da área
(navegacao.js:abasDaArea), a gaveta (navegacao.js:gavetaHtml), a barra de
baixo (a porta Casas acende nos Grupos e o _ultimoNaArea lembra-os —
navegacao.js:areaDe, navegacao.js:destinoDe) e o carrossel
(navegacao.js:vizinhoNaArea percorre os cinco). O cabeçalho diz «Casas» no
telemóvel e «Grupos» no computador (navegacao.js:tituloDoEcraHtml), como os
outros separadores de área. São filtros de toda a app, por isso não são um
serviço: nenhum serviço desligado os esconde, e com todos os serviços
desligados a gaveta fica com «Casas» só com os Grupos (e as Definições); só a
parte partilhada é do serviço Colaboradores. Não estão nas Definições
(definicoes.js:DEF_LINHAS não tem a linha, e a porta das Definições não acende
neles, navegacao.js:portaAtiva), mas os caminhos velhos continuam a levar ao
separador: goSet('groups') na base (navegacao.js:goSet) e na nuvem
(cloud/nucleo.js:goSet), e a página guardada {tab:'settings', set:'groups'}
(cloud/nucleo.js:restorePage); um setPage='groups' posto à mão mostra os
grupos com o Voltar das subpáginas (definicoes.js:vSettings).

O separador é o canvas M-Grupos (definicoes.js:vGrupos): sem a cabeça das
subpáginas — começa no «Servem de filtro em toda a app», com as abas das
Casas por cima, que o render põe (vistas.js:render) —, o que os grupos são, os tipos num
segmentado com quantos há de cada (definicoes.js:grupoTipoEscolher). O
cabeçalho é só o segmentado: criar um grupo é no + («Grupo», com a escolha
do tipo — acessos.js:novoGrupoEscolher). Cada grupo é um cartão
(definicoes.js:vGroups, que recebe o tipo; sem ele, os de imóveis). O
privado tem o nome, «Privado», os membros e, nos de imóveis, «Partilhar»
(definicoes.js:cartaoDoGrupo). O partilhado tem o selo
«Partilhado · teu» ou «de <dono>», os imóveis e as pessoas; só ao dono, os
pedidos para entrar, com Aceitar e Recusar, e a ligação de convite, com
Copiar, Alterar e Desativar; e os membros
(web/cloud/grupos.js:cartaoDoGrupoPartilhado).

O cartão inteiro é um botão: um toque abre o grupo (o privado na edição,
definicoes.js:groupModal; o partilhado na janela da nuvem,
cloud/grupos.js:CW.grupoModal), e segurar entra na seleção de vários pelo
data-lp «grp:<id>», como nas outras listas das Casas, com a caixa no canto
de cima, antes do nome (cloud/selecao-listas.js:selLDecorar). Os botões de
dentro param o toque (event.stopPropagation) para não abrirem o grupo, e o
contentor deles leva data-sel-inerte: em seleção fica inert e apagado, e o
toque cai no cartão e marca-o — escondê-los encolhia os cartões e o cartão
fugia de debaixo do dedo. Marcam-se só os do tipo à vista
(cloud/selecao-listas.js:selLRecusa), privados e partilhados juntos, e trocar
o tipo sai da seleção (definicoes.js:grupoTipoEscolher). O marcado
distingue-se pela frente: contorno de 2px e o nome a --accent-text. Os
pedidos que fiz para entrar não são grupos e não se marcam.

A barra dos grupos tem só o Apagar, com UMA confirmação
(cloud/selecao-listas.js:selLApagarGrupos, a frase em
cloud/selecao-listas.js:selLGruposFrase): o título diz o que vai acontecer
(«Apagar 2 grupos», «Sair de 1 grupo», «Apagar 1 grupo e sair de 1») e a
frase o que acontece aos movimentos (definicoes.js:gruposMovimentosFrase),
que os partilhados meus desaparecem para todos, que dos dos outros saio e que
o Anular só repõe os privados. Os privados apagam-se na hora
(definicoes.js:gruposApagarLocal, que limpa os filtros que os tinham) com o
Anular (definicoes.js:gruposReporLocal); os partilhados meus apagam-se no
servidor (cloud/grupos.js:grupoApagarNoServidor) e dos dos outros saio
(cloud/grupos.js:grupoSairNoServidor), sem a confirmação de cada um; um que
falhe não trava os outros, e o aviso, um só, espera pelas respostas
(cloud/selecao-listas.js:selLGruposAviso). Com um pedido por responder,
o cartão leva o contorno cobalto
(estilos.css:.grp-partilhado:has(.grp-pedido)), e o «Desativar» da ligação tem o texto vermelho (estilos.css:.btn.grp-perigo).
A janela do grupo privado diz o erro no campo, sempre com o toast: o nome no
#g_name, os membros na caixa deles, o #g_membros, com o contorno de 2px
(definicoes.js:groupBody; estilos.css:#g_membros.err>.tagbox). Os pedidos que
fiz para entrar no grupo de outra pessoa são um cartão cada, com «Cancelar
pedido» (web/cloud/grupos.js:pedidosQueFizHtml). Sem grupos de um tipo fica o vazio
com o botão de criar o primeiro. Sem poder partilhar (sem sessão ou com o serviço desligado) não há o
que listar do servidor, mas cada grupo de imóveis privado continua com o
«Partilhar», e o toque diz o que falta. A página guardada antiga leva ao
separador (web/cloud/nucleo.js:restorePage).

Os textos que ensinam o caminho dizem «Casas → Grupos», pelo grupo da gaveta
(web/cloud/grupos.js:desfechoDoGrupo, entrada.js:modalGrupo), e não «em
Grupos» sozinho. O crachá da aba Grupos e da linha da gaveta conta os pedidos
para entrar nos meus grupos partilhados (web/cloud/grupos.js:crachaDosGrupos),
registado pelo serviço Colaboradores (lista-colaboradores.js:vColabTab, no
mesmo registarServico): aparece no `<span class="n">` da aba
(navegacao.js:abasDaArea) e na linha da gaveta (navegacao.js:crachaHtml),
pelo caminho que a casca já tinha para os crachás por separador; com o serviço
desligado, não há crachá.

**Partilhar um grupo que já existe.** Um grupo de imóveis privado partilha-se
sem ser recriado, por duas portas à vista: «Partilhar» no cartão de cada
grupo (definicoes.js:cartaoDoGrupo) e «Partilhar este grupo» no corpo e no ⋯
da janela de edição (definicoes.js:groupBody). As duas estão SEMPRE em cada
grupo de imóveis privado, desde que a nuvem dos grupos esteja carregada —
com sessão ou sem ela, com imóveis meus ou sem eles: as casas que outra conta
me partilhou não são «minhas» para a app, e esconder o botão num grupo só
delas deixava quem o tinha sem saber porquê. Um botão que explica é melhor do
que um que desaparece sem razão à vista. As duas vão dar a
web/cloud/grupos.js:CW.grupoPartilhar, que explica em vez de falhar: sem
sessão, o ecrã de entrada com o porquê; com o serviço desligado, a frase do
serviço; um grupo vazio, ou só com imóveis de outras pessoas, uma janela que
diz de quem é cada um e porque não entra (num grupo partilhado cada pessoa só
põe imóveis seus — o servidor recusa os outros com 403), com «Editar o grupo».
Com imóveis meus, confirma e partilha-o de uma vez
(web/cloud/grupos.js:partilharGrupoDeUmaVez): um só pedido, POST
…/partilhar, em que o servidor cria o grupo com o MESMO id, o dono como
membro, as casas minhas e a ligação num lote — tudo ou nada. Eram três
pedidos em fila (criar, casas, ligação), e na Cloudflare cada um é uma ida à
base: o Martinho via a janela da ligação chegar segundos depois, sem nada no
ecrã entretanto, e tocava outra vez; e uma falha no segundo deixava um grupo
partilhado vazio que o cliente tinha de apagar. Agora a janela da ligação
abre no instante da confirmação, a dizer que está a criar a ligação, e
preenche-se no sítio quando a resposta chega; um segundo toque enquanto isso
não começa outra partilha, e um 409 (outro toque ou outro aparelho chegou
primeiro) abre a janela do grupo já partilhado. Fechar a janela de espera não
cancela: a ligação fica guardada no aparelho e o «Copiar ligação» está na
janela do grupo.

**Tornar privado.** O dono que está sozinho no grupo pode torná-lo privado
outra vez, no ⋯ da janela dele e no botão debaixo dos Membros
(web/cloud/grupos.js:CW.grupoTornarPrivado). O grupo fica na conta com o mesmo
id, o mesmo nome e os mesmos imóveis; a ligação deixa de servir e os pedidos
por responder ficam sem efeito, e a confirmação di-lo. Com outras pessoas no
grupo, a opção do ⋯ diz quem é preciso remover primeiro: é aí que elas perdem
os imóveis, e isso pergunta-se pessoa a pessoa. O servidor faz tudo num lote,
e só se não houver mais ninguém no instante em que corre (POST …/privado,
worker/src/rotas/grupos.js:rotasGrupos). A linha do grupo partilhado apaga-se
sem lápide, para o mesmo grupo se poder partilhar outra vez.

**O ecrã muda quando o servidor confirma.** Depois de cada ação num grupo, a
base muda aqui e o ecrã repinta-se logo; o estado lê-se a seguir, por trás
(web/cloud/grupos.js:aposAcaoNoGrupo). O aviso e o ecrã dizem o mesmo ao mesmo
tempo. Uma leitura que já ia a caminho quando a ação aconteceu não se aplica:
trazia o estado de antes (web/cloud/nucleo.js:lerDepoisDaAcao). O que depende
do que o servidor calcula, como as janelas das quotas de quem entra, espera
pela leitura. E o que o servidor recusa não muda nada no ecrã.

Um movimento atribuído a um grupo partilhado chega a todos os membros porque
se parte por imóvel ao guardar (ver «Um movimento de vários imóveis parte-se
por imóvel»).

**Sair de um imóvel.** Quem não criou uma casa sai dela com
`DELETE /api/houses/:id/participacao` (worker/src/rotas/casas.js:rotasCasas).
O criador leva 400 («Criaste este imóvel: para o tirar da tua lista,
apaga-o.»); quem não tem acesso leva 404. É o grau que decide o caminho:

- O colaborador perde o cargo NESSA casa, e só nela; a linha de colaborador
  que fique sem casas sai (worker/src/rotas/casas.js:sairComoColaborador).
- O comproprietário sai por todos os caminhos num só lote
  (worker/src/rotas/casas.js:sairComoComproprietario): as partilhas que lhe
  dão a casa nas ligações dele (as que ele dá a outros, herdadas de quando a
  controlava, ficam), um pedido pendente para ele passar a controlá-la cai,
  uma linha em `house_exits` se a casa lhe chega por um
  grupo (fica no grupo e com as outras casas dele), e um cargo que tivesse
  por baixo — sem isso, a precedência devolvia-lha como colaborador. A quota
  dele vai para os que ficam, na proporção das deles
  (worker/src/lib/acesso.js:redistribuirQuotas: 2 casas decimais a somar
  exatamente 100, o resto do arredondamento para a maior; sem quotas
  guardadas, `ownerShares` sai e fica em partes iguais). `ownerIds` fica com
  os que ficam, e a proposta pendente da casa apaga-se.

Sair, apagar uma conta, entrar numa casa pela partilha de uma ligação e as
mudanças nas partilhas e nos grupos que tiram alguém de uma casa são as
únicas escritas das quotas que não passam por uma proposta aceite. Todas fecham o período: as quotas de antes vão para o
quotasHist da casa até ontem, em Lisboa
(worker/src/lib/acesso.js:fecharQuotasHoje). Deixar de partilhar uma casa
numa ligação, cortar a ligação, tirar a casa de um grupo, apagar o grupo,
sair dele ou ser removido fecham-no como sair do imóvel
(conexoes.js:fecharQuotasDeQuemSaiu): a quota de quem sai vai para os que
ficam, e a proposta pendente cai; uma casa que quem saiu ainda tem por outro
caminho não se toca. Apagar uma conta passa a quota dela pelos que ficam, como
uma saída (worker/src/lib/acesso.js:redistribuirQuotas). A purga lê os donos
de todas as casas numa consulta só
(worker/src/lib/acesso.js:participantesDeCasas).

Entrar também fecha o período: partilhar uma casa numa ligação, o dono de um
grupo aceitar alguém nele, um imóvel entrar num grupo (também uma casa
reposta, que desfaz a saída) ou um pedido de partilha aceite fecham-no na
véspera (worker/src/rotas/conexoes.js:fecharQuotasDeQuemEntrou,
worker/src/lib/acesso.js:fecharQuotasNaEntrada; worker/src/rotas/grupos.js:rotasGrupos,
worker/src/rotas/colaboradores.js:rotasColaboradores), com os donos e as
quotas de então e a marca `entrada` com quem entrou; quem entrou não é dono
nesses dias até a proposta seguinte dizer desde quando. Em cada casa assim,
a app abre a janela das quotas a perguntar se quem entrou já era dono antes
de entrar na app — «desde sempre», por omissão, ou «desde um dia» —, como
depois de uma partilha (cloud/partilha.js:abrirJanelasDaEntrada,
cloud/partilha.js:entradasPorResponder); quando quem entrou sou eu, a janela
di-lo na primeira pessoa («Já eras dono antes de entrar na app?»,
imovel.js:imvPropostaCorpo). Uma entrada que não muda a Declaração (quem
entra fica a 0 %) não abre período nem janela, e a proposta pendente cai.
Criar um grupo e partilhá-lo não fecham nada: só o dono entra, com casas
dele.

**As quotas com data.** A quota de cada um muda com uma data. Uma proposta de
divisão leva as percentagens entre as contas, acertadas a 2 casas decimais e
a somar exatamente 100 — só se acerta o arredondamento, até 0,05 pontos por
percentagem (worker/src/lib/acesso.js:acertarQuotas) —, os comproprietários
sem conta, em % da casa inteira (null por confirmar, [] «não há outros»;
worker/src/lib/acesso.js:validarFora), e desde quando valem: hoje ou antes,
em Lisboa, nunca depois (worker/src/rotas/casas.js:propostaDoCorpo), ou
`'sempre'` (worker/src/lib/acesso.js:DESDE_SEMPRE, «já era assim»): as quotas
novas valem também para trás, o estado de hoje não fica guardado, os
períodos fechados só porque quem agora é dono entrou na app saem, e os de
fora por confirmar passam a confirmados; as mudanças guardadas antes (uma
saída, uma proposta com data) ficam. As
propostas pendentes chegam no /api/state com o fora e o desde, para quem
aprova ver o que aprova (worker/src/rotas/estado.js:rotasEstado). Com um
dono só aplica-se sem pedir. Aplicar (worker/src/lib/acesso.js:aplicarQuotas)
põe o estado que acaba no quotasHist da casa, [{ate, ownerIds, ownerShares,
fora}] por ordem de ate, com ate na véspera do primeiro dia do novo
(worker/src/lib/acesso.js:quotasComHistorico). Uma data que cai num período
já guardado corta esse período na véspera e tira os seguintes: é assim que
se corrige uma data errada, e os donos de agora, todos de acordo, reescrevem
um período em que estava quem já saiu. Sem data, confirmar os de fora vale
também para trás, nos períodos em que estavam por confirmar; e de «por
confirmar» a «não há outros» não abre período. Os donos, as quotas, os de
fora e o histórico só o servidor os escreve: a ficha que o cliente grava
fica com os da base (worker/src/lib/acesso.js:preserveOwnership, a lista
worker/src/lib/acesso.js:CAMPOS_DAS_QUOTAS) — menos numa casa acabada de
criar, que traz os de fora e o histórico validados, cada período com a conta
de quem a cria (worker/src/lib/acesso.js:quotasDaCriacao) —, e um colaborador nem os vê nem
os escreve (worker/src/lib/permissoes.js:projetarCasa,
worker/src/lib/permissoes.js:fundirCasa). O saldos.js:quotasFiscais dá a
quota de cada um num dia, com quem saiu a contar nos dias em que era dono; a
Declaração conta com ela, movimento a movimento
(fisco-titulares.js:fiscoQuota); os Saldos contam com as de hoje, menos nos
períodos com a marca `saldos` (a seguir).

**Os movimentos antigos quando as quotas mudam.** Se há movimentos de antes
do dia em que as quotas novas começam, divididos por quotas, e a divisão
deles muda mesmo ao cêntimo (saldos.js:quotasMovimentosAntigos), a app diz
quantos são e pergunta o que lhes acontece (imovel.js:imvPerguntarMovimentos):
ficam com as quotas antigas, por omissão, ou passam às novas. Sem nenhum, ou
com «desde sempre», não pergunta. A escolha vai na proposta
(`share_proposals.movimentos`: 'antigas', 'entrada' ou 'novas'), quem
confirma lê-a com o número dos que vê (imovel.js:imvFraseDosMovimentos), e só
se aplica com a proposta. Os movimentos não se reescrevem: cada período que
fica por trás do dia novo leva `saldos` ({ownerIds, ownerShares}), as quotas
com que os Saldos contam os movimentos dele (saldos.js:quotasDosSaldos,
worker/src/lib/acesso.js:quotasComHistorico). Um período já marcado não muda
com a escolha seguinte. Se quem tinha quota saiu, a parte dele reparte-se
pelos que ficam, na proporção deles, e a soma dá sempre o total. Quando a
pergunta é sobre quem acabou de entrar «desde um dia», as antigas são as de
antes de ele entrar ('entrada'), e a proposta espera pelo sim dele mesmo com
a divisão igual (worker/src/rotas/casas.js:propostaSemMudanca). O IRS não lê
a marca.

**O perfil de quem partilha.** O perfil completo de uma pessoa (NIF, Cartão de
Cidadão, nascimento, morada fiscal, telemóvel) só vai a quem ela escolheu: o
dono de uma casa dá o seu a todos os comproprietários dela; quem dá uma casa
(numa ligação, num grupo ou numa transferência) dá o seu a quem a recebe; e
quem recebeu uma casa dá o seu ao dono dela só com um gesto expresso nessa
casa, depois da última vez que a deixou: propor ou aprovar uma divisão das
quotas, entrar por um pedido que aceitou, por um grupo, ou aceitar uma
transferência. Quem só recebeu uma casa numa ligação fica pelo nome
(estado.js:perfisQueVejo). As propostas e as aprovações das quotas ficam no
audit_log (quotas.propor, quotas.aprovar), que o estado lê depois de a
proposta aplicada sair da base.

Quem confirma a divisão das quotas de uma casa que outra pessoa criou lê, no
fim da frase da proposta, que quem criou o imóvel passa a ver o perfil dele
(NIF, Cartão de Cidadão e morada fiscal), que entra nos contratos
(partilha.js:fraseDoPerfilAoCriador, na janela da partilha e no formulário do
imóvel, utilizadores.js:cwOwnersBlock). A quem criou a casa não se diz nada. A
linha de um pedido de partilha recebido diz o mesmo junto ao Aceitar
(partilha.js:pedidoRecebidoHtml, partilha.js:FRASE_DO_PERFIL_AO_ACEITAR), e o
convite de um grupo e o aviso dele também.

**Os donos fora da app.** Uma casa pode ter donos sem conta na app (um
irmão, um herdeiro). Sem nuvem, o formulário do imóvel pergunta «Há outros
donos fora da app?» — Por confirmar, «Não, mais ninguém» ou «Sim», com o
nome e a quota de cada um em % da casa toda — e as percentagens das contas
escrevem-se também sobre a casa toda: têm de somar 100 com as deles, a menos
do arredondamento, e não se normalizam em silêncio
(imovel.js:imvQuotasDoFormulario); em branco, partes iguais do que sobra.
Com nuvem, num imóvel só meu (novo incluído) a pergunta está no próprio
formulário (imovel.js:imvQuotasSoTeu) e segue com o imóvel, ou numa proposta
de um dono só, que vale logo (imovel.js:imvGravarComForaNaNuvem); com mais de
uma conta, está na janela das quotas (imovel.js:imvPropostaAbrir, aberta
pelo CW.proposeShares e pelo imovel.js:imvAbrirQuotas), e as percentagens da
casa toda passam a quotas entre as contas, acertadas a somar 100 antes de ir
(imovel.js:imvQuotasEntreContas, imovel.js:imvAcertarQuotas). A primeira
resposta com «Sim» pergunta «Desde quando é assim?» — «Desde sempre (já era
assim)», por omissão, ou «Desde um dia», com o dia
(imovel.js:imvForaQuandoHtml). Mudar as quotas de uma casa que já existe
pergunta desde quando valem (sem nuvem, imovel.js:imvPerguntarDesde e
saldos.js:quotasFecharPeriodo; com nuvem, o campo «Desde quando valem?» da
janela, que só aparece quando a divisão muda: imovel.js:imvPropostaMuda);
nunca há um campo de data que não se usa. Confirmar os de fora que estavam
por confirmar vale para trás, sem dia. A dica diz que contam os donos ou,
havendo usufruto, os usufrutuários, e não quem tem só a nua-propriedade, que
a quota é a parte das rendas que cabe a cada um, e que se regista a casa
toda. Partilhar uma casa parte da divisão real (cloud/partilha.js:quotasHtml)
e segue sempre com uma proposta e a pergunta «… já era dono deste imóvel?»
(desde sempre ou desde um dia); a casa com quotas escritas ou donos de fora
abre a janela das quotas depois de guardar
(cloud/partilha.js:nextShareProposal), que pergunta o mesmo e se algum dos
de fora é a conta que entrou. Apagar um imóvel com outros donos diz quem
mais o perde e, a quem pode, oferece «Transferir o controlo»
(imovel.js:imvAvisoDeApagarPartilhado); apagar a conta diz o que acontece
aos imóveis com outros donos e às quotas nos dos outros
(cloud/partilha.js:fraseApagarContaAosOutros). A janela de apagar a conta
pergunta ao /api/me se a conta tem palavra-passe: com ela, o campo é obrigatório;
só com o Google, o campo não existe; sem resposta, aparece com a nota «Só fica
vazia se entras com o Google». O nome de quem apagou a conta é «Conta apagada»:
na base, as lápides antigas continuam com «[deleted]», e o rotas/estado.js
traduz-as. A ficha do dono tem, entre as despesas fixas e as tarefas, o cartão «Quotas»:
cada conta e cada um de fora com a quota da casa toda, «desde» quando há
histórico, «por confirmar» e a proposta pendente (imovel.js:imvQuotasCartao).
A pergunta dos donos fora da app responde-se também onde aparece: o aviso
dos donos da Declaração e o cartão das quotas têm «É só meu» («Não há mais
donos» com várias fichas locais; imovel.js:imvSoMeu: «Não, mais ninguém»,
também nos períodos por confirmar, com o Anular; com nuvem, uma proposta de
um dono só «desde sempre»; uma resposta por imóvel, nunca várias de uma
vez) e «Há outros donos», que abre o formulário já no «Sim»
(imovel.js:imvAbrirQuotas).

Duas escritas na mesma casa não se esmagam. Toda a escrita da app em
`houses` passa por worker/src/lib/acesso.js:gravarCasa, que grava com uma
revisão nova (`rev`) por cima da revisão que leu (`rev_base`). Se outra
escrita mudou a casa entretanto, o trigger `houses_revisao` (migração 0020)
recusa a gravação e desfaz o lote inteiro em que ela ia; quem escreve relê a
casa, refaz as contas e tenta outra vez
(worker/src/lib/acesso.js:comCasaFresca). À terceira recusa seguida, o
pedido responde 409 com worker/src/lib/acesso.js:FRASE_CASA_MUDOU, sem ter
mudado nada. Assim, dois comproprietários a sair ao mesmo tempo dão as quotas
certas, e a ficha gravada a meio de uma saída não repõe a quota de quem saiu.
A aprovação de uma proposta também só se grava se a proposta ainda estiver
como se leu (worker/src/rotas/casas.js:aceitarPropostaUmaVez), e por isso
duas aprovações ao mesmo tempo não se perdem. Aceitar o mesmo convite duas
vezes já era seguro, porque o convite se gasta numa só instrução. Uma
correção à mão na consola, que não mexa em `rev`, passa sem verificação; o
testes/revisao-da-casa.test.js confere que nenhuma escrita do worker foge ao
gravarCasa. A gravação da ficha pelo cliente funde, dentro da mesma
repetição, com a casa fresca e com a base que o cliente leu (ver «A casa e os
registos fundem-se, não se gravam por cima», na sincronização): a revisão protege as
escritas do worker umas das outras, a base protege o que outra conta escreveu
antes de este cliente ler.

A saída por grupo (worker/src/lib/acesso.js:SAIU_DA_CASA) entra em todas as
consultas que dão casas por grupo: a compropriedade e os membros da casa, as
casas do /api/state e as de cada grupo
(worker/src/rotas/grupos.js:listarGrupos). Aos outros membros, a casa
continua a aparecer. A saída desfaz-se quando o criador volta a partilhar a
casa com essa pessoa: pela ligação, por um pedido de partilha aceite, ou com
uma casa que ENTRA num grupo (worker/src/lib/acesso.js:limparSaida).
Regravar o mesmo conjunto de casas do grupo não a desfaz.

Quem fica recebe um aviso: uma linha de `house_events` por destinatário, com
o nome da casa e o de quem saiu lidos antes de qualquer escrita
(worker/src/lib/acesso.js:avisoDeSaida). O `colab.sair` vai ao dono; o
`casa.sair` a cada um que fica quando alguém sai do imóvel, ou quando a
ligação, a partilha ou o grupo deixa de lho dar — sair do grupo, ser
removido dele, o imóvel sair do grupo, o grupo apagado —, menos a quem fez a
mudança, e quando saem várias pessoas de uma vez, um por cada uma; o
`casa.sair_conta` quando um comproprietário apaga a conta; e o
`casa.apagada` e o `casa.apagada_conta` a cada comproprietário quando o
criador apaga o imóvel, ou a conta com ele. O sino diz o dia e para quem
passou a quota, desse dia em diante (notificacoes.js:notifFraseDoAviso).
Uma conta apagada não deixa nome: nem nos avisos que deu (ficam com quem os
recebeu, sem nome, e dizem «Um comproprietário»), nem nos períodos das
quotas; uma saída guarda no período que acaba o nome de quem saiu
(`nomes`). O /api/state manda-os em `departures`: os
meus dos últimos 90 dias, os mais recentes primeiro, até 50; sem os
Colaboradores ligados, os `colab.sair` não vêm. O «Deixar de colaborar» do
próprio também avisa o dono, um aviso por casa. O dono a remover um
colaborador não avisa ninguém.

O bloco «O que aceitar uma casa faz» (:4600-4656) fica quase igual: muda o
título, entra a ligação nova e o autor dos avisos (abaixo, em «O que passar
uma casa faz»). «O que cada um gere a seguir» (:4658-4672) fica como está.

**Transferir o controlo de um imóvel.** A casa é de todos os comproprietários; o
criador (`houses.owner_id`) é só quem a controla na app — apaga-a, partilha-a
nas ligações dele, põe-na nos grupos, gere os colaboradores dela. O criador
de uma ou várias casas pede para passar esse controlo a quem já é
comproprietário delas (worker/src/rotas/casas.js:rotasTransferencias,
migrações 0021 e 0022, `house_transfers`: uma linha por casa, o `lote` junta
as do mesmo pedido). Como a casa é de todos, TODOS os comproprietários dela
aceitam (a decisão do Martinho, 2026-10-26): os participantes de agora
(acesso.js:participantsOf) menos quem pediu — quem recebe incluído, os que
chegam por uma ligação e os que chegam por um grupo. Conta-se no momento
(casas.js:progressoDaCasa): quem entrou depois do pedido também tem de
aceitar, quem saiu já não conta. Cada casa passa quando todos os DELA
aceitarem; quem está em várias casas do mesmo pedido aceita (ou recusa)
todas as suas de uma vez. Uma recusa faz cair essa casa. Até passar, quem
pediu cancela. Os sins guardam-se em `approvals` (JSON dos ids, 0022), e quem
recusou em `rejected_by`. Uma casa só tem um pedido pendente de cada vez (o
índice único parcial `idx_house_transfers_pendente`), e uma decisão não volta
atrás (o trigger `house_transfers_decidida` recusa mudar o estado de uma
linha que já não está pendente — é assim que um aceitar e um cancelar, ou
uma recusa e o último sim, ao mesmo tempo, não ganham os dois). As colunas
`ficar` e `shares` da 0021 ficam sem uso: grava-se `ficar = 0` e
`shares = NULL`.

Aceitar liga: quem aceita e chega à casa por uma partilha numa ligação sem
estar ligado a quem recebe (casas.js:semLigacaoAQuemRecebe) fica ligado a ele
nesse momento — uma ligação aceite nova, ou o convite pendente que já
houvesse entre os dois, de qualquer lado, passa a aceite
(casas.js:ligacaoAoAceitar) — e, ao passar, a partilha dele muda-se para essa
ligação, já de quem recebe, que passa a geri-la. A ligação fica mesmo que o
pedido caia depois. Quem chega só por um grupo não ganha ligação: o grupo
não muda ao passar. Um sim de quem chega por partilha só vale enquanto
estiver ligado a quem recebe: quem cortar essa ligação depois de aceitar
volta a faltar, e aceitar outra vez liga-os de novo.

- `POST /api/transfers` (casas.js:pedirTransferencia): `{ houseIds, toUserId }`
  (`ficar` e `shares`, se vierem, ignoram-se). As casas têm de existir e ser
  minhas (403 «Só quem criou o imóvel o pode transferir.» a um
  comproprietário; 404 «Casa não encontrada.» a quem não a vê), quem recebe
  tem de ser comproprietário de todas — pela ligação ou por um grupo, e não
  sou eu (400 «Só podes passar o imóvel a um comproprietário dele.»; um
  colaborador ou um ligado sem a casa também é 400) —, e nenhuma das casas
  pode ter já um pedido pendente (409 «Este imóvel já tem uma transferência
  pendente.» — o lote inteiro não entra). Não estar ligado a quem recebe já
  não impede o pedido. Cada comproprietário de cada casa (menos quem pede)
  leva um aviso `transf.pedido` por casa. `{ ok, lote }`. Sem Imóveis nesta
  conta, 403 do serviço.
- `POST /api/transfers/check`, com o mesmo corpo, faz as mesmas verificações
  sem pedir nada (nem gastar o contador) e devolve `{ ok, semLigacao: [{ id,
  name }] }`: quem fica ligado a quem recebe ao aceitar.
- `POST …/:lote/accept` (qualquer comproprietário de uma casa do lote, menos
  quem pediu; sem Imóveis, 403): as casas do lote de que sou comproprietário
  — e as que eram para mim, para dizer porque falham —, pela ordem do
  pedido, cada uma no seu lote e na sua repetição (casas.js:aceitarCasa →
  casas.js:aceitarCasaUmaVez → acesso.js:comCasaFresca). Em cada uma, o meu
  sim (e a minha ligação a quem recebe, no mesmo lote); a que fica com o sim
  de todos passa. O sim grava-se por cima do `approvals` que se leu
  (`UPDATE … WHERE approvals = <o lido>`), como as aprovações das propostas
  de quotas: dois sins ao mesmo tempo não se perdem — o segundo relê e
  junta-se. Uma casa que já não vale — apagada, com outro criador, ou quem
  recebe já não é comproprietário dela («Já não és parte da compropriedade deste
  imóvel.» a quem recebe; «Quem ia receber já não é comproprietário deste
  imóvel.» aos outros) — fica `cancelled` e vai em `falhadas` com a frase; uma
  que outra escrita mudou três vezes seguidas fica como estava e vai em
  `falhadas` com acesso.js:FRASE_CASA_MUDOU; uma que outro passou ou recusou
  entretanto vai com «Esta transferência já não está pendente.». `{ ok,
  aceites: [houseId que passaram agora], aguardam: [{ houseId, faltam: [{ id,
  name }] }], falhadas: [{ houseId, error }] }`. Sem nenhuma casa do lote por
  responder minha (nem nenhuma que já tenha o sim de todos e tenha ficado
  por passar), 404 «Esta transferência já não está pendente.» — também a um
  colaborador, a um estranho e a quem pediu.
- `POST …/:lote/reject` (qualquer comproprietário de uma casa do lote, menos
  quem pediu; quem recebe também nas que deixaram de ser dele): as casas do
  lote de que é comproprietário ficam `rejected`, com `rejected_by`
  (casas.js:fecharLote); as outras casas do lote continuam. Quem pediu e os
  outros comproprietários de cada casa recusada recebem um
  `transf.recusada`. `{ ok }`. Passa sempre, mesmo sem Imóveis.
- `DELETE /api/transfers/:lote` (quem pediu; casas.js:fecharLote): as casas
  ainda pendentes ficam `cancelled`, e cada comproprietário de cada uma — os
  que ainda não tinham respondido e os que já tinham aceitado — e quem
  recebia levam um `transf.cancelada`. Sem nada pendente meu nesse lote, 404.
  Passa sempre, mesmo sem Imóveis.

**O que passar uma casa faz** (casas.js:aceitarCasaUmaVez, no aceitar de
quem dá o último sim — ou sem ninguém, casas.js:passarSeTodosAceitaram,
quando quem faltava deixou de ser comproprietário), num só lote, com a casa
à frente (acesso.js:gravarCasa só com o `ownerId`), a decisão logo a seguir
e, se quem deu o último sim precisava de ligação a quem recebe, essa ligação
antes das partilhas (casas.js:partilhasDoNovoCriador conta já com ela). Muda
só quem controla: o conjunto de participantes, as quotas e o acesso de cada
um ficam iguais — quem pediu passa a comproprietário, quem recebe a
criador. [daqui para baixo, as alíneas de :4606-4651 tal e qual]

O ator de cada aviso: quem pede em `transf.pedido` e `transf.cancelada`;
quem recusou em `transf.recusada`; quem recebe em `transf.aceite`,
`casa.novo_dono` e `colab.novo_dono` — também quando o último sim é de outro
comproprietário.

**O estado.** O `GET /api/state` traz `transfers: { incoming, outgoing }`
(casas.js:listarTransferencias), um por lote, pelos nomes de agora:
- `incoming`: os lotes de outra pessoa em que sou comproprietário de pelo
  menos uma casa (quem recebe incluído), só com essas casas: `{ lote, from:
  { id, name }, to: { id, name }, houses: [{ id, name, aceitaram: [{ id,
  name }], faltam: [{ id, name }], euAceitei }], porResponder, at }`.
  `aceitaram` vem pela ordem em que aceitaram, `faltam` pela dos
  participantes; `porResponder` é true quando há uma casa minha sem o meu
  sim — ou uma que já tem o sim de todos e ficou por passar (aceitar
  passa-a).
- `outgoing`: os que pedi, `{ lote, to, houses: [{ id, name, aceitaram,
  faltam }], at }`.
`ficar` e `shares` saíram. Os avisos vêm em `departures` com os mesmos campos
dos de sair-do-imovel.

**As limpezas.** Um pedido só cai sozinho quando deixa de poder valer, e
passa sozinho quando só faltava o sim de quem deixou de ser comproprietário
(casas.js:passarSeTodosAceitaram): quem sai da casa
(casas.js:sairComoComproprietario; se era quem recebia, o pedido dela cai
— casas.js:sairDaCasaUmaVez), quem perde a casa porque a ligação foi cortada
ou porque o criador deixou de lha partilhar nessa ligação
(worker/src/rotas/conexoes.js:pedidosSemComproprietario, no DELETE da
ligação e no PUT das partilhas). Nestes, um pedido cujo destinatário deixou
de ser comproprietário cai; um que ficou com o sim de todos os que restam
passa; os outros ficam à espera. Apagar a casa cancela o pedido dela
(acesso.js:apagarCasa); apagar a conta leva os pedidos que fez e os que lhe
fizeram (acesso.js:purgeAccount). Sem avisos nas quedas. Sair de um grupo,
ser removido dele, a casa sair dele ou o grupo ser apagado também
(worker/src/rotas/grupos.js:rotasGrupos chama o casas.js:passarSeTodosAceitaram
com as casas que se perderam). Apagar a conta de um comproprietário que
faltava não passa logo: o aceitar trata-o (a casa falha com a frase, ou
passa — o `porResponder` acende-se para quem a vê com o sim de todos).

Quem criou um imóvel em compropriedade pode transferir o controlo dele na app a
um dos comproprietários; só isso muda (a casa continua a ser de todos), e
todos os comproprietários têm de aceitar. O ⋯ da ficha tem «Passar o
controlo» antes do «Apagar imóvel» (imovel.js:imvMenuDaFicha), só a quem o
criou, com sessão, com um servidor que já sabe destes pedidos (o estado traz
`transfers`: notificacoes.js:notifTransfSabe — num de antes a ação não
aparece, levava a um 404), sem um pedido pendente dessa casa e com pelo menos
um comproprietário a quem o passar (imovel.js:imvPossoTransferir). Na seleção
das Casas, com a ação disponível, a barra ganha o «Transferir o controlo» ao lado
do Apagar, na barra de duas linhas (cloud/selecao-listas.js:selLComAcoes,
CW.selLTransferir); a razão ao lado da contagem diz quantos ficam de fora
(selLPintarTransferir), e a folha diz quais e porquê.

A folha (imovel.js:imvTransferir) chama-se «Transferir o controlo» com um imóvel
e «Transferir o controlo de N imóveis» com vários. Vão só os que criei, sem
pedido pendente e com comproprietários; os outros dizem-se no cimo, uma frase
por razão (imovel.js:imvTrfFora), e sem nenhum que vá é um aviso, sem folha.
«Para quem» é obrigatório, com os comproprietários do imóvel — os
participantes que o servidor manda (p.ownerIds, por uma partilha ou por um
grupo) menos eu —, e com vários imóveis só os que são comproprietários de
todos (imovel.js:imvTrfDestinos); com um só, vem escolhido. Com vários
imóveis e ninguém comproprietário de todos, a folha diz que só se passa a um
comproprietário e leva às Pessoas › Proprietários, onde se partilham as casas
(imovel.js:imvTrfLigar). Não há quotas nem interruptor. Por baixo, a frase do
que acontece (imovel.js:imvTrfFrase, aria-live), escrita de novo quando muda
quem recebe: que só muda quem controla o imóvel na app (quem recebe passa a
gerir as partilhas, os colaboradores e o apagar); que continuo
comproprietário com a minha quota (dita, com um imóvel só) e que nada muda
nas quotas, nos grupos nem nos outros comproprietários; os meus
colaboradores nesses imóveis pelo nome
(notificacoes.js:notifTransfColaboradores), que continuam com o mesmo cargo,
passam a ser geridos por quem recebe e são avisados; e que todos os
comproprietários têm de aceitar, pelo nome — os de todos os imóveis juntos,
quem recebe à cabeça e os outros por ordem alfabética
(imovel.js:imvTrfQuemAceita) —, que até lá nada muda e que se cancela na
ficha. Com vários imóveis diz que cada um passa quando todos os
comproprietários dele aceitarem; com um só comproprietário, «Bruno tem de
aceitar». Ao escolher quem recebe (e logo ao abrir, quando vem escolhido), a
folha pergunta ao servidor quem ainda não está ligado a ele
(imovel.js:imvTrfVerificar, cloud/partilha.js:CW.verificarTransferencia) e
di-lo por baixo do «Para quem» numa linha informativa, com o ícone das
pessoas e sem a cor dos erros (estilos.css:.trf-liga, role="status"):
«Carlos ainda não tem ligação a Bruno: a ligação fica feita quando aceitar.»
(imovel.js:imvTrfFraseLiga). Não trava nada: quem não estiver ligado a quem
recebe fica ligado ao aceitar. O rodapé é Cancelar e «Enviar pedido»
(imovel.js:imvTrfPedir), que manda só as casas e quem recebe
(cloud/partilha.js:CW.pedirTransferencia); um segundo toque com o pedido a
meio não repete. Com a resposta a folha fecha, o aviso diz a quem foi o
pedido (todos os comproprietários: «Pedido enviado a Bruno e Ana. Até os dois
aceitarem, nada muda: …»), e a ficha mostra logo o pedido pendente. Um erro do servidor sobre
quem recebe (já não é comproprietário) vai para o «Para quem»; os outros,
num aviso, com a folha aberta.

A ficha mostra o pedido pendente por baixo dos donos
(imovel.js:imvTrfNaFicha): «Pediste para transferir o controlo a Bruno», quem já
aceitou e quem falta nesse imóvel (notificacoes.js:notifTransfProgresso:
«Já aceitou: Ana. Falta responder: Bruno.»), que até todos aceitarem nada
muda, as outras casas do mesmo pedido (cancelar cancela o pedido todo) e o
Cancelar (notificacoes.js:notifTransfCancelar, sem perguntar: não muda nada
e pode-se voltar a pedir). Quando só quem recebe tem de aceitar, sem lista:
«Até Bruno aceitar, nada muda.». Num imóvel de que sou comproprietário com
um pedido que me chegou, o mesmo cartão diz quem pede e a quem vai («Rui quer
transferir o controlo deste imóvel a Bruno», ou «… a ti»), quem já aceitou e
quem falta (eu sou «tu»), e tem o «Ver» — primário enquanto me falta
responder, secundário depois de aceitar.

A ficha mostra o pedido pendente por baixo dos donos
(imovel.js:imvTrfNaFicha): «Pediste para transferir o controlo a Bruno», que
até ele aceitar nada muda, as outras casas do mesmo pedido (cancelar
cancela o pedido todo) e o Cancelar (notificacoes.js:notifTransfCancelar,
sem perguntar: não muda nada e pode-se voltar a pedir). Num imóvel cujo
controlo me querem passar (que já vejo: sou comproprietário), o mesmo
cartão diz quem e tem o «Ver».

## Os colaboradores
O separador dos Colaboradores é o terceiro das Pessoas, na área Casas
(navegacao.js:PESSOAS): um ecrã de área como os Inquilinos e os
Proprietários, com os separadores da área e o segmentado das Pessoas por
cima, que o render põe (navegacao.js:abasDaArea), e a deslizar de lado vai
aos Contratos e às Visitas como as outras Pessoas
(navegacao.js:vizinhoNaArea). A página é da nuvem
(cloud/colaboradores.js:paginaDosColaboradores, o canvas D-Colaboradores), e
o separador não lhe põe cabeça nenhuma (lista-colaboradores.js:vColabTab):
nem o Voltar nem a navegação lateral das Definições. Por esta ordem: o que é um colaborador e «Convidar colaborador»; «Quem
colabora» — as iniciais, os imóveis, o cargo num selo, Mudar e Remover
(cloud/colaboradores.js:quemColaboraCard); «Convites por usar», com o selo
dos dias que faltam (cloud/colaboradores.js:convitesCard,
cloud/colaboradores.js:seloDoConvite); «Cargos», com a tabela das permissões
Ver e Adicionar, que abre e fecha no sítio
(cloud/colaboradores.js:cargosTabelaCard,
cloud/colaboradores.js:tabelaDePermissoes,
cloud/colaboradores.js:CW.cargoPermissoes) — com dois cargos ou mais e o
cartão com 700px ou mais, o primeiro à esquerda e os outros à direita, com a
divisória ao meio (estilos.css:.colab-cargos-dois,
estilos.css:.colab-cargos-resto, o @container colabcargos); e «Onde colaboras»
(cloud/colaboradores.js:colaboroCartao). O «Deixar de colaborar» de lá sai de
todos os imóveis desse dono de uma vez, e a confirmação diz o mesmo que o
«Apagar imóvel» de quem colabora (cloud/colaboradores.js:CW.sairDeImovel):
as permissões são retiradas, não se desfaz, e para voltar é preciso pedir ao
dono um convite novo. Para sair de um só, apaga-se o imóvel. Nas Definições não há linha dos
Colaboradores. O resumo — quantas pessoas e quantos convites — é o
subtítulo do ecrã no computador
(cloud/colaboradores.js:resumoDosColaboradores), e a contagem do segmento
conta só as pessoas (cloud/colaboradores.js:contarColaboradores, só com o
separador à vista: cloud/colaboradores.js:haColaboradores). Os textos que
ensinam o caminho dizem «Pessoas → Colaboradores» (entrada.js:modalConvite,
cloud/colaboradores.js:CW.aceitarConvite e as perguntas frequentes,
partilha.js:PERGUNTAS_FREQUENTES).

O selo de um convite conta dias de calendário
(cloud/colaboradores.js:seloDoConvite): «Expira hoje» no dia em que acaba e «Expira amanhã» na véspera, os dois a
vermelho, «N dias» a âmbar e «Expirou» se já passou. Contar fatias de 24
horas a partir de agora fazia um convite que acabava hoje às 23:59 dizer
«Expira amanhã». Recebe um agora opcional, para os testes.

Convidar é uma janela (cloud/colaboradores.js:CW.conviteModal, M-Convidar):
o cargo em opções, com o resumo do que abre
(cloud/colaboradores.js:CW.conviteCargo), e «Criar outro cargo» — gravado o
cargo, a janela repinta-se com ele escolhido
(cloud/colaboradores.js:repintarConvite) —; os meus imóveis, com os grupos
em chips (cloud/colaboradores.js:CW.conviteGrupo); e a nota
opcional. Sem cargos ou sem imóveis, a janela diz o primeiro passo. Criado o
convite, a janela fecha e abre «Convite pronto»
(cloud/colaboradores.js:corpoDoConvitePronto, M-ConviteCriado): o cargo e os
imóveis, a ligação, Copiar e Partilhar, quando expira, e o aviso de que a
ligação só se vê agora. Os imóveis desta janela e da «Mudar cargo ou
imóveis» são uma lista num cartão, como a prancheta: linhas de 52px com
divisórias e a caixa de 22px (cloud/colaboradores.js:caixaDeCasa,
estilos.css:.colab-casas). As caixas Ver, Adicionar e Editar da janela do
cargo têm o rótulo como área de toque, de 44px no dedo
(cloud/colaboradores.js:caixaPerm, estilos.css:.colab-perm-caixa).

Aceite um convite, a janela «Agora colaboras com…» abre logo, e os imóveis vêm
na leitura, por trás. O «Ver os imóveis» espera por ela: se ainda não
chegaram, o botão roda e diz «A trazer os imóveis…», e a lista abre já com
eles (cloud/colaboradores.js:CW.verOndeColaboro).

Quem colabora vê nos Colaboradores «Colaboras com <dono>», o cargo, o que o
cargo deixa fazer e em que imóveis, e — quando o cargo não vê os movimentos
— que as finanças ficam com o dono (cloud/colaboradores.js:colaboroCartao,
M-Colaborador). Para quem só colabora, estes cartões vêm primeiro.

O que um cargo recebe da ficha do imóvel é o que o ecrã lhe mostra, por uma
lista só (worker/src/lib/permissoes.js:CAMPOS_DA_CASA, igual em
acessos.js:CAMPOS_DA_CASA): sem «Ver valores e avaliação», nem o valor de
mercado, nem o de aquisição, nem o VPT, nem a data de aquisição; sem «Ver
planeados», nem o IMI, nem o condomínio, nem o seguro e o mês dele; sem «Ver
hipotecas», as hipotecas; sem «Ver fotos e documentos», as fotos; sem «Editar
a ficha», as notas, o anúncio e as tarefas. O que não recebe também não grava
(worker/src/lib/permissoes.js:fundirCasa). O formulário do imóvel não mostra o
que o cargo não recebe (imovel.js:fixasSect, imovel.js:propBody,
imovel.js:imvRegistaisCampos), para um campo vazio não parecer um valor, e o
6A não pede a data de aquisição a quem não a vê (imovel.js:imvReabErro).

## Os formulários dizem o que é obrigatório, o que é opcional e dão exemplos
Pedido do Martinho (2026-10-01): «Como o nome do grupo é obrigatório, deve ter
o * vermelho. Faz isso para todos os forms. Os placeholders devem ter "Ex: ".
Se for opcional, deve dizer opcional como nos imóveis.» A regra, a mesma em
todos os formulários:

- **Obrigatório** é o que o guardar recusa vazio, e leva o asterisco vermelho
  no rótulo (estilos.css:.req), na mesma linha do texto: o `<label>` é uma
  grelha, e com o asterisco a primeira linha tem duas colunas
  (estilos.css:label:has(>.req)); um rótulo com marcas lá dentro leva o texto
  num estilos.css:.rotulo-txt. Vale para datas, números e escolhas (no
  `.flabel`). Um campo obrigatório sem rótulo (o nome de uma categoria escrito
  no próprio cartão) leva um aria-label. A janela de um só campo
  (definicoes.js:promptModal) só guarda com texto, leva sempre o asterisco
  e, sem texto, diz o erro no campo («Escreve um nome.»).
- **Placeholder** é sempre «Opcional» ou «Ex: » seguido de um exemplo
  concreto e fictício — nunca uma instrução («Telemóvel ou email», «Só se não
  tem NIF português»): a instrução vai para o rótulo ou para um `.hint` por
  baixo. Datas e palavras-passe não levam exemplo. As únicas exceções são a
  pesquisa e a palavra a escrever para confirmar (testes/placeholders.test.js
  varre web/ inteiro).
- **Opcional** diz «Opcional» no placeholder; quando o exemplo vale a pena,
  o placeholder é o exemplo e o rótulo diz «(opcional)».
- **Um valor por omissão** (o imposto e o aumento do contrato, o prazo da
  hipoteca, os parâmetros das projeções) diz-se num `.hint` «Em branco: …»,
  nunca escondido no placeholder.
- **Um valor que o formulário já traz** escreve-se como a app o escreve, e
  nunca com o número cru do JavaScript num value=: os campos de euros abrem
  com a vírgula da app e ao cêntimo — os do imóvel «154277,2», com os
  inteiros iguais (imovel.js:imvEurosNoCampo); o montante de um movimento
  com dois decimais, «223,61» e «320,00», ao editar como no «Repor»
  (movimento.js:txMontanteNoCampo).

Uma explicação longa de uma pergunta (a lei, o que é, onde vai) não vive num
.hint por baixo dela: vai para um «?» ao lado do rótulo, que a abre numa
janela por cima do formulário (o bloco fiscal do contrato, contrato.js:ctQ).
O «?» é um botão só de ícone (o ic('ajuda')), com o nome «Explicar:
<pergunta>», fora do <label>: dentro, o rótulo passava-lhe o toque e o nome
dele entrava no do campo (o primeiro elemento rotulável de um <label> é o que
ele rotula). A folha pousa-o à direita da primeira linha, numa coluna que o
rótulo lhe guarda, e por isso um rótulo curto não parte em duas linhas a
384px; num interruptor fica entre o texto e o interruptor (estilos.css:.ct-q,
estilos.css:.ct-ajuda). No rato mede 32px; no dedo 44, sem mexer no desenho.
Por baixo da pergunta fica só o que diz deste registo agora (o caso), e o «Em
branco: …» de um valor por omissão.

O ecrã de entrar e criar conta tem rótulos à vista, e não placeholders a
fazer de rótulo, que desaparecem ao escrever
(web/cloud/entrada.js:camposDaEntrada), com os ids, os tipos e o
autocomplete que o gestor de palavras-passe conhece. O «Mostrar» da
palavra-passe fica fora do rótulo — um rótulo com dois controlos não é
rótulo de nenhum —, e no registo a palavra-passe aponta para os requisitos
(aria-describedby). Pela mesma razão, os contadores de caracteres do pedido
ao suporte vivem fora do rótulo (ajuda.js:CW.newTicket). O capital de uma
hipoteca levou o
asterisco e passou a ser recusado em branco também ao editar e na ficha do
imóvel (creditos.js:mortOpen, imovel.js:propModal) — o campo dizia
«obrigatório» e gravava-se vazio. A regra vive num oráculo partilhado pelos
testes de cada formulário (testes/lib/formularios.js:conferir).

O formulário do imóvel vai em grupos .sect, como a prancheta M-NovoImovel
(imovel.js:propBody), pela ordem das respostas: o nome, a morada e «O imóvel
fica fora de Portugal», que ligado pede o país e o código da tabela X
(imovel.js:imvForaPTHtml); o destino e o tipo de arrendamento — dois
segmentados, com a frase da escolha por baixo (imovel.js:imvSegmentado) —,
os quartos e, num imóvel por quartos, a parte da casa de cada quarto (em %,
«Opcional», com o «?» da regra da área, imovel.js:imvExplicarParte), com «Os
quartos somam X % da casa» por baixo — cada quarto é um cartão com o nome, a
parte e o remover numa linha, em três colunas fixas (o nome estica, a parte
com 104px, o remover com 44), e o cabeçalho usa as mesmas colunas, recuado o
contorno e a folga do cartão: «Parte da casa» fica centrado por cima dos
campos da parte e o «?» por cima da coluna do remover; uma soma acima de 100 recusa-se junto
do campo (imovel.js:imvPartesErro); e, só para donos, «Não sou dono: arrendo-o
ao senhorio e subarrendo-o», com o NIF do senhorio, a renda paga, se é a casa
toda ou só uma parte e, sendo parte, a renda dessa parte, todos obrigatórios
— o que o quadro 5 pede (imovel.js:imvSubSect, imovel.js:imvSubErro). Depois,
sempre aberto, o grupo «Para o Anexo F · da caderneta predial»
(imovel.js:imvAnexoFSect), em que o código da freguesia preenche o
distrito, o concelho e, quando a app sabe o nome, a freguesia dos «Dados
oficiais» — só nos campos vazios ou que foram preenchidos por ele, nunca por
cima do que a pessoa escreveu —, com a linha do que preencheu por baixo
(freguesias.js:freguesiaLugar, imovel.js:imvLugarPreencher; os distritos e os
concelhos do INE, revisão de 2025; os nomes das freguesias só das repostas em
2025); os proprietários e as quotas-partes
(imovel.js:donosSect); os valores; as hipotecas, sempre abertas, para o
capital, que é obrigatório, não ficar atrás de uma dobra; e as despesas
fixas, com a frase das prestações do IMI escrita enquanto se escreve, que diz
a nota de cada dono com os imóveis que estão na app (imovel.js:imvFraseImi,
imovel.js:imvFraseDasNotas, imovel.js:imvImiMudou) e, por baixo do condomínio, a
regra do fundo comum de reserva, a mesma do mapa das categorias
(imovel.js:imvFraseCondominio). Recolhidos ficam as fotos, os «Dados
oficiais» (imovel.js:imvRegistaisCampos: os do contrato em PDF, o VPT, a
afetação, o 6A e o 6B) e o anúncio com os comentários.

Cada campo do imóvel aparece quando as respostas de cima o fazem contar, e
sempre que já tem valor: nunca se grava um campo escondido nem se limpa ao
guardar um valor que tem efeito. O que é só de Portugal sai com «O imóvel
fica fora de Portugal» (imovel.js:imvEmPortugal); o grupo do Anexo F, o 6A e
o subarrendamento decidem-se por o imóvel ser de arrendamento — o destino,
ou rendas e contratos num ano que a Declaração resume, e não só o destino de
hoje (imovel.js:imvArrenda, imovel.js:imvTeveRendasDeclaradas); num rústico
saem a tipologia, o andar, o certificado energético e o 6A, e a fração é a
secção; o tipo de prédio nasce «—» e nunca se adivinha; num subarrendado
saem a aquisição, as hipotecas, o IMI, o 6A, a afetação e os donos fora da
app (imovel.js:imvSubAtivo). O grupo «Para o Anexo F» leva o código da
freguesia, o tipo, o artigo e a fração (ou secção), opcionais para guardar,
com a dica de que o Anexo F os pede; a ficha de um imóvel que vai ao Anexo F
diz o que falta, com «Preencher» no primeiro (imovel.js:imvFaltaAnexoF,
imovel.js:imvAbrirNoCampo). Com «Uso próprio» e contratos que não acabaram, o
formulário di-lo e oferece «Terminar o contrato»
(imovel.js:imvUsoProprioAviso), e a ficha continua a mostrá-los, com a nota
de que as rendas contam na Declaração (imovel.js:imvContratos). Remover uma linha (um proprietário,
um quarto) é um botão fantasma de 44px com o X e o nome no aria-label;
apagar uma hipoteca continua vermelho cheio, com aria-label. No dedo, os
botões só de ícone das fichas e deste formulário medem 44×44
(estilos.css:.imv-form, o .btn.sm.so-icone dentro do @media(pointer:coarse)).
O seguro e o mês dele vão numa fila que no telemóvel passa a uma coluna
(estilos.css:.imv-2col-largo), e as dobras têm o título numa linha e o
resumo por baixo (estilos.css:.imv-form, o .fold-head) — só neste
formulário; as dobras dos outros ficam lado a lado. Não há «criar» um
proprietário: um proprietário é uma conta Rendorium e chega pela partilha
(imovel.js:addPropOwner só escolhe entre os que já existem). A secção dos proprietários pede-se a um ponto
de extensão (imovel.js:seccaoDosDonos, imovel.js:donosDoFormulario), que a
nuvem preenche com as quotas por proposta quando há sessão
(cloud/utilizadores.js:cwOwnersBlock); sem ela fica a daqui, com as quotas
escritas à mão sobre a casa toda e a pergunta dos donos fora da app (ver «As
quotas com data», em «Grupos partilhados»). O IMI das despesas fixas é o
«IMI do prédio (€/ano)»: o do prédio todo, a soma do que cada dono paga na
sua nota de cobrança (imovel.js:fixasSect). A frase das prestações diz o
que é a nota (imovel.js:IMV_NOTA_DE_COBRANCA), e a dica são duas frases: as
datas de cada planeado, e que as prestações do IMI são as do total da nota que a
AT manda a cada dono, com todos os prédios dele (KAN-231). Guardar um imóvel diz
quantos planeados nasceram, «Imóvel guardado. Nasceram 3 planeados.», com «Ver»
para os Planeados; num imóvel novo o «Ver» leva à ficha. A divisão entre donos
chama-se «quota» no formulário e na partilha, com o % junto ao número, e um erro
diz de quem é a quota a escrever, ou quanto as quotas somam
(imovel.js:imvFraseSoma). Na dobra «Dados oficiais» vai a «Afetação
(da caderneta)» (imovel.js:IMV_AFETACOES), que decide o quadro 9 do AIMI.

O código da freguesia aceita o formato da AT, quatro algarismos e dois
algarismos ou letras (imovel.js:IMV_FREGUESIA_FORMATO), sem espaços e em
maiúsculas (imovel.js:imvCodigoFreguesia), e o erro diz o formato sem
prometer o que o Portal aceita. A dica da dobra manda tirar o código e o
artigo da caderneta predial atual ou da nota do IMI mais recente, porque as
freguesias repostas em outubro de 2025 os podem ter mudado. Um código de uma
união extinta (imovel.js:imvFreguesiaUniao) pergunta ao guardar, com as
repostas pelo código e pelo nome — nunca o nome da união, que a tabela da
AT traz em maiúsculas e abreviado — e duas saídas: «Corrigir o código» e
«Guardar assim», porque o código da união ainda serve nas substituições de
2024 e antes (imovel.js:imvPerguntarFreguesia, imovel.js:imvFreguesiaGuardar).
Um código de união já não está em nenhuma caderneta atual, por isso nunca
se dá por confirmado: o formulário e a ficha avisam sempre, só com
«Corrigir», e a caixa «Confirmei o código e o artigo na caderneta» só
aparece com um código que não é de união (imovel.js:imvMatrizHtml); o
cartão e as exportações da Declaração dão-no como falta, como o aviso
(fisco-quadros.js:fiscoCamposMatriz, fisco-exportar.js:fiscoExpFreguesia).
Confirmar grava o dia (matrizConfirmada), e mudar o código ou o artigo
desmarca-a. A app nunca troca o código: só a caderneta diz qual das
repostas é a do prédio. O
aviso tem a cor de aviso na frente (estilos.css:.imv-nota-aviso).

Com «O imóvel fica fora de Portugal», o país (obrigatório; «PT» ou
«Portugal» recusam-se) e o código do país da tabela X, de 1 a 3 algarismos
como a tabela os escreve, gravado com três (imovel.js:imvCodigoPais), e a
frase do Anexo J, sem freguesia, artigo, Modelo 2 nem recibos
(imovel.js:imvPaisHtml). Os benefícios do quadro 6 que são do imóvel
marcam-se na dobra (imovel.js:imvBeneficiosHtml): o reabilitado do 6A — num
imóvel em Portugal, não rústico e de arrendamento, com a dica da lei só
depois de uma resposta que não seja «Não»; o tipo (ARU ou NRAU),
o início e a conclusão, o certificado da câmara; com ele, a data de
aquisição é obrigatória (imovel.js:imvReabErro) — e a Loja com História do
6B, só num imóvel de afetação não habitacional
(imovel.js:IMV_NAO_HABITACAO). Os textos e as datas vêm da versão do ano
(irs-2026.js:beneficios), e as condições lê-as o motor.

O formulário do contrato vai em grupos .sect, como a prancheta
M-NovoContrato (contrato.js:ctBody): o que se arrenda — o imóvel, o quarto
em chips com role radio (contrato.js:ctQuartosHtml,
contrato.js:ctEscolheQuarto), os inquilinos e o nome —; a renda — o imposto com a
caixa da líquida, o dia do pagamento em dois campos lado a lado, com a
frase de que num mês sem esse dia conta o último, e o aumento —; o prazo —
as datas, com a frase da duração e da oposição, que se reescreve enquanto se
escreve (contrato.js:ctFraseDoPrazo), a caução, as rendas antecipadas e o
IBAN —; a renda recorrente e o contrato em vigor em interruptores
(contrato.js:ctInterruptor: uma caixa de marcar com role switch e o aspeto
do .interruptor, que o contrato.js:collectCt lê como sempre); a situação
perante a AT num segmentado, que em «Ainda não» diz o prazo do Modelo 2, e o
caminho linear do bloco fiscal (contrato.js:fiscoSect; ver «O que o contrato
diz ao IRS para lá das datas»); e os contactos. Recolhidos ficam o inventário, as
fotos, as chaves e os anexos; as notas vão no fim. O erro diz-se junto do
campo (contrato.js:ctSaver, pelo componentes.js:falhaCampo): o imóvel, a
renda, os inquilinos — o contorno vermelho vai na caixa das etiquetas —, o
início, que é obrigatório, e as datas trocadas. No dedo chegam aos 44px os .btn.sm (os de ícone também de
largura), os chips do quarto, o «+ Adicionar» dos inquilinos e uma área de
8px à volta do × de cada inquilino — pelos seletores da secção da folha
(estilos.css:.ct-form, estilos.css:.ct-quartos, estilos.css:#c_tenants), sem
mexer nas regras base do .tag e do .tagadd.

O grupo do Prazo tem, junto das datas, o segmentado «No fim do prazo»
(contrato.js:ctRenovacaoHtml), com «Renova-se» por omissão e «Não se renova».
Grava fisco.renovavel true ou false, e um contrato antigo sem o campo lê-se como
«Renova-se». Por baixo, uma linha diz o efeito (contrato.js:ctRenovacaoEfeito).
Na habitação não permanente o segmentado fica desativado, no que a lei diz, e
grava null; sem data de fim, ou num DHD, fica escondido; fora de Portugal não
existe. A Finalidade pergunta-se também com «Ainda não», porque o contrato em
PDF, que se gera antes de comunicar, sai com o modelo dela. Com «Habitação não
permanente», o «Motivo da transitoriedade *» aparece logo por baixo
(contrato.js:ctFinalidadeCampos). Com «Não vou declarar» e fora de Portugal, a
Finalidade não aparece.

Num imóvel por quartos com quartos arrendados — um contrato que ainda não
acabou, ctVivo (contrato.js:ctQuartosEstado) — as escolhas dependem da data
de início do contrato novo (contrato.js:ctQuartosMiolo):

- **O imóvel inteiro** escolhe-se se o início for no dia do último fim dos
  contratos dos quartos, ou depois — o fim mais tarde, contando as
  renovações escritas à mão (contrato.js:ctInteiroPossivel, o ultimoFim do
  contrato.js:ctQuartosEstado, contrato.js:ctFimEfetivo). Um contrato de
  quarto sem data de fim bloqueia-o: nenhuma data o deixa escolher, e o chip
  nem aparece. Antes do último fim, o chip fica à vista, à espera.
- **Um quarto arrendado** escolhe-se se o início for no dia do fim do
  contrato desse quarto, ou depois (contrato.js:ctQuartoPossivel); com dois
  contratos vivos no mesmo quarto, conta o que acaba mais tarde; sem data de
  fim, nunca.
- **Um quarto livre**, sempre.

Cada chip à espera de uma data diz-la ao lado, em dd/mm/aaaa («Quarto 1 ·
livre a 31/03/2027», «Imóvel inteiro · livre a 31/08/2027»), e toca-se:
escolhe-o e põe o início do contrato nesse dia — o fim do contrato desse
quarto, ou o último fim para a casa inteira (contrato.js:ctComecaNoFim) —,
pelo mesmo caminho de quem muda a data (contrato.js:ctInicioMudou: o liveNet
e os chips refazem-se); o aviso diz «O início do contrato passou para
dd/mm/aaaa.» e o foco volta ao chip. Por isso não é disabled: é um botão com
aria-disabled, o .ct-espera (tracejado e tinta esbatida, com a data na cor
do realce — estilos.css, secção ajustes-v40d 1.3), e o rótulo «Quarto 1,
livre a 31/03/2027, toca para começar nessa data» para o leitor de ecrã. Um
quarto arrendado sem fim diz «· já arrendado» e fica disabled, sem toque
(estilos.css:.ct-quartos). A frase por baixo (#c_roomFrase,
contrato.js:ctQuartosFrase, apontada pelo grupo com aria-describedby) diz a
partir de quando a casa inteira fica livre («A casa inteira só a partir de
31/08/2027, o fim do contrato mais longo»), ou que não se escolhe enquanto
houver um quarto sem fim, e a regra dos quartos arrendados; sem nenhuma
escolha possível, diz porquê. A data de cada quarto lê-se onde ele está; a
frase fica para a casa inteira e para a regra.

Mudar o início reavalia (o change do #c_start chama o
contrato.js:ctInicioMudou, que corre o liveNet e reescreve o miolo do
campo): a escolha feita nunca se perde nem se desliga — trocá-la sozinha
esconderia a mudança. Se deixar de valer, fica escolhida e o erro aparece
por baixo dos chips, como o do guardar (#c_roomEsc-erro, o grupo com
aria-invalid), e diz-se no aviso uma vez, quando aparece ou muda; tocar num
chip válido larga-o. O guardar recusa uma escolha que não vale para o início
(contrato.js:ctSaver → contrato.js:ctEscolhaInvalida →
falhaCampo('c_roomEsc'), com o foco no primeiro chip que se pode escolher).
Um início vazio conta como hoje (contrato.js:ctInicioDe).

O contrato novo abre (contrato.js:ctEscolhaPorOmissao, no ctModal e no
onCtProp — o «Novo contrato» da ficha, da lista dos Contratos e das ações de
quem colabora): sem quartos arrendados, no imóvel inteiro, à cabeça; senão no
primeiro quarto livre, pela ordem da ficha (contrato.js:ctQuartoPorOmissao);
sem quartos livres, no primeiro quarto da lista que tenha fim, com o início
no dia em que o contrato dele acaba (contrato.js:ctOmissaoSemLivres) — a
ordem da ficha é a que a pessoa conhece, e «o que vaga primeiro» mudava de
quarto conforme as datas; se nenhum tiver fim, em nada, e a frase diz que
não há contrato novo possível ali. O «Novo contrato» de um quarto livre
escolhe esse quarto (imovel.js:contratoNoQuarto). O início de um contrato já
gravado nunca se mexe ao trocar de imóvel. Um contrato que já estava gravado
como do imóvel inteiro continua a abrir e a gravar como estava
(contrato.js:ctInteiroGravado), e o quarto que o próprio contrato já tinha
escolhe-se sempre.

«Usar o contacto de» diz a verdade (contrato.js:contactSect,
contrato.js:fillOwnerContact, contrato.js:fillTenantContact). O contacto
copiado de uma pessoa para campos vazios fica com ela escolhida; ao abrir um
contrato gravado, um contacto escrito igual ao de um proprietário do imóvel,
ou ao de um inquilino, escolhe essa pessoa (contrato.js:ctReconheceContactos,
contrato.js:ctMesmoContacto) — o email sem olhar a maiúsculas, o telefone só
pelos algarismos, e vazio nunca casa com vazio; trocar de imóvel larga uma
escolha que não é proprietária do imóvel novo, com o contacto que veio dela;
e uma escolha que já não está na lista não se mostra.

O contacto escolhido (contrato.js:contactSect) mostra o nome e, ao lado ou
por baixo, o telefone e o email em bocados (contrato.js:ctMeiosDeContacto):
o telefone não parte a meio (.ct-contacto-tel), o nome e o email partem onde
for preciso. A linha embrulha (estilos.css:.ct-contacto-escolhido) em vez
de herdar o valor sem quebra da linha da líquida (.ct-net-linha>b): um nome
ou um email de 60 caracteres desce de linha e não sai da caixa a 375px.

O formulário do movimento é a prancheta M-Novo movimento
(movimento.js:txBody): o tipo num segmentado de cinco
(movimento.js:txTipoSegm, movimento.js:txMudaTipo), o montante grande, na
Bricolage, com o € dentro do campo, e os campos em grupos .sect — o que foi
(o montante, a descrição, a data ao lado do imóvel, o resto do tipo e quem
pagou), a classificação (a
categoria, a coluna do Anexo F, as etiquetas em chips), as divisões e os
anexos, logo antes dos Comentários (movimento.js:txAnexosSect: imagens e PDF,
com a dica da fatura numa despesa que conta no Anexo F — a regra inteira
está em «Tocar num registo é lê-lo», no parágrafo «Os movimentos também têm
anexos»). O que se grava é o de sempre:
os mesmos ids, lidos pelo movimento.js:collectTx; os anexos vivem no
tForm.files, que o bloco escreve. No dedo, o «Adicionar ficheiro», o lixo e
o nome de cada ficheiro medem 44px (estilos.css:.mov-anexos).
Trocar de tipo no segmentado tira do formulário o que só o tipo antigo
tinha, para nada se gravar escondido (movimento.js:limparDoTipo): a
hipoteca e a distribuição, o contrato e o que o IRS pergunta a uma renda, a
coluna do Anexo F, a pessoa de uma dívida, a divisão num acerto, e um grupo
ou «Todos os imóveis» fora de uma receita ou despesa. Gravar vazio marca
primeiro o montante, que é o primeiro campo: a validação segue a ordem do
formulário (movimento.js:txGuardar).

«Pago por» são chips — «Todos» e um por dono, com o nome inteiro e o «(eu)»
— numa fila que parte para a linha seguinte quando não cabe
(movimento.js:txPagoPorHtml, movimento.js:txPagoPor, estilos.css:.pago-por),
de um a quantos donos houver; o valor continua no #t_paid. Nada se corta: o
segmentado de botões iguais que lá esteve cortava os nomes («Martinho
(e…»). As divisões entre proprietários e
entre imóveis são grupos com o título e quantos são, as partes com a
percentagem e o valor, a barra das proporções e «Soma X — bate certo», ou o
aviso a vermelho, que é um erro (movimento.js:partesDaDivisaoHtml,
movimento.js:splitHint, movimento.js:psplitHint). A dica das divisões abre
com o modo numa frase sua, com maiúscula (movimento.js:txFraseDoModo), e a
condição de quem pagou vem a seguir.

O formulário diz o que o IRS faz com o movimento. O «+» de uma receita num
imóvel com um só contrato em vigor sugere a renda, o contrato e Rendas ›
Renda mensal juntos, achadas pelo id (movimento.js:txSugereContratoDaRenda);
o movimento.js:keepTyped desfaz a sugestão inteira, e ela só volta com a
descrição e o montante ainda por mudar — uma caução escrita à mão não fica
Renda mensal. Na renda, o «Retido na fonte» só aparece quando conta
(movimento.js:txRetencaoAberta): com retenção já escrita (no movimento ou no
planeado), com um inquilino que retém ou com NIF coletivo, num contrato não
habitacional; nos outros casos fica a ligação «O inquilino reteve IRS?»
(«Quem te paga reteve IRS?» numa cedência de uso), que o abre — um
empresário em nome individual retém com NIF de pessoa. Por baixo dele, uma
dica diz que o montante é o que entrou depois da retenção, e quando o retido
passa o que entrou (movimento.js:txDicaDaRetencao). A data de uma renda é o
dia em que entrou e decide o ano. O contrato de uma receita lista também os
que acabaram desde 1 de janeiro do ano antes do anterior («terminou a …») e
o já ligado (movimento.js:txContratosDaReceita); a opção vazia é «Sem
contrato». Num imóvel com mais de um contrato em vigor o contrato escolhe-se,
com «Não é de nenhum contrato» como escolha (movimento.js:txPedeContrato);
numa conta com contratos em vigor, o imóvel de uma receita nova também, com
«Sem imóvel» como escolha (movimento.js:txPedeImovel). A Indemnização, as
Outras receitas prediais e o reembolso do condomínio dizem o que são, com a
natureza do ano (movimento.js:txDicaDaReceita), e a ficha de uma receita diz
o papel dela no Anexo F (movimento.js:txAnexoFDaReceita). Uma cedência de uso
pede, opcionais, o NIF de quem paga e o n.º da cedência
(movimento.js:txCedenciaHtml), e pede recibo como a renda
(movimento.js:txPedeRecibo). A coluna do Anexo F é sempre o seletor, com
a regra da categoria na primeira opção («Pela categoria: Condomínio»)
(movimento.js:txColunaHtml), e só numa despesa de um imóvel arrendado
nesse ano ou que não é de uso próprio (movimento.js:txAnexoFAplica). Num dia
sem contrato em vigor no imóvel, a ficha e o formulário dizem «Não conta no
IRS» e a razão em todas as categorias, e também sem categoria (KAN-416:
movimento.js:txForaSemContrato), também na casa de uso próprio, que fica sem
o seletor (movimento.js:txSemColunaHtml); só se calam quando conta mesmo (o
IMI de um ano com rendas, a coluna escolhida à mão, o AIMI). «Pela
categoria: a confirmar — escolhe a coluna» onde a categoria não decide, e
até se escolher não conta (movimento.js:txDicaDaColunaHtml); numa categoria
fora dos totais, «não conta no Anexo F»; o AIMI não tem coluna: vai ao
quadro 9 (movimento.js:txFraseDoAimi). A dica diz o que a Declaração faz à
despesa, pela regra do resumo (movimento.js:txFraseDoDestino), e uma coluna
escolhida numa altura sem contrato diz se a despesa passa a contar
(movimento.js:txContaForaDoContrato). Onde a subcategoria decide a coluna, a
opção vazia é «Escolhe a subcategoria». Numa despesa de um imóvel com mais de um dono
na data, «É o total da casa» / «É só a minha parte» (t.notaPropria; no IMI,
«É o IMI do prédio todo» / «É a minha nota de IMI», obrigatória:
movimento.js:txParteHtml, movimento.js:txNotaPropriaAplica). Uma divisão
própria diz que a app conta a quota de cada dono no imóvel, e não quem pagou
nem a divisão escolhida (movimento.js:TX_IRS_QUOTA). O seletor do
imóvel não mostra os vendidos antes da data do movimento
(movimento.js:txVendidoNaData), e mudar a data repinta-o.

Num modelo que se guarda sozinho (o modo tpl sem alsoTx: Planeados →
Modelos, «Novo modelo» e «Editar modelo») o montante é opcional
(movimento.js:txMontanteOpcional): o rótulo «Montante (€)» vem sem
asterisco, o placeholder diz «Opcional» e por baixo há a dica «Em branco,
escreves o montante quando usares o modelo.» (movimento.js:txBody). Guardar
sem montante grava o modelo com amount 0 (movimento.js:txGuardar), e o que
depende do total espera pelo montante que se escrever ao usar o modelo: a
distribuição da prestação (juros, selo, capital, comissão) não se calcula
nem se grava — um modelo que já a tinha perde-a ao ficar sem montante —, e
a divisão por valores ou por ajustes, entre donos ou entre imóveis
(movimento.js:splitError, movimento.js:psplitError), não se compara com o
total. Os ajustes negativos, as percentagens que não somam 100 e as quotas
vazias continuam a falhar logo. Guardar o modelo e registar o movimento (o
«Criar modelo novo» de «Usar modelo»), registar ou confirmar um movimento e
criar ou alterar um planeado pedem sempre o montante («Indica um
montante.»). Alterar um modelo sem montante abre o campo vazio, sem sugerir
a renda do contrato nem a prestação da hipoteca (movimento.js:prefill); um
modelo novo sugere-as. Usar um modelo sem montante
(planeados.js:newFromTemplate, planeados.js:applyTemplate) abre o movimento
com o campo vazio (movimento.js:txMontanteNoCampo mostra o 0 como vazio) e
a validação de sempre; num modelo de renda com contrato, ou de prestação
com hipoteca, o formulário sugere o valor do contrato ou da prestação, como
num movimento novo. As vistas escondem o montante que falta (os chips dos
Modelos, lista-movimentos.js:useTemplateNew).

«O meu perfil» pede o telemóvel com o indicativo do país no menu da casa
(componentes.js:sel, no campo escondido cw_cc), numa linha própria
(estilos.css:.cw-tel), sem estilos escritos pelo JavaScript: o rótulo
«Telemóvel» é do campo do número (for="pe_phone"), e o menu diz «Indicativo
do país» no aria-label (cloud/utilizadores.js:injectPhoneCountry).

Os campos de pesquisa e de filtro levam sempre `autocomplete="off"`. Assim
o browser não sugere o que já se pesquisou, que num aparelho partilhado é o
que outra pessoa procurou. Quando o texto é um id, um email ou um nome,
levam também `autocorrect="off" autocapitalize="off" spellcheck="false"`
(testes/pesquisa-sem-historico.test.js).

## Um movimento de vários imóveis parte-se por imóvel
Um movimento de vários imóveis — de um grupo, ou de «Todos os imóveis» — não
se guarda num registo só: parte-se por imóvel ao guardar, e cada parte vive
no seu imóvel (movimento.js:txGuardarMovimento, movimento.js:parteId). É o
que o faz chegar a quem partilha esse imóvel comigo, nos movimentos, nos
totais e nas contas entre proprietários: guardado inteiro, sem imóvel, ficava
nos meus registos, e num grupo partilhado os saldos de cada um discordavam.
As partes levam o lote (o id, quantas são, o total, o alvo e a divisão), e o
id de cada uma sai do lote e do imóvel, igual em qualquer aparelho. Os anexos
vão com o movimento inteiro: cada parte leva a mesma lista, e o ficheiro sobe
para a casa da última parte pela ordem dos imóveis (cloud/anexos.js:casaDoMovimento).

Na lista, as partes de um lote que passam no filtro voltam a ser uma linha
(lista-movimentos.js:linhasDaLista): sem filtro, o total e «dividido por N
imóveis»; com o filtro num imóvel, a parte dele e o total. Editar abre o lote
inteiro, e apagar leva as partes todas (movimento.js:partesDoLote); um lote
de que não vejo todas as partes (um imóvel que não partilho) não se edita
daqui (movimento.js:loteCompleto). A seleção marca o lote, e a edição em
massa e o apagar apanham-lhe as partes (web/cloud/selecao.js).

As contas de um lote ficam como foram gravadas: um grupo que ganha ou perde
um imóvel depois já não muda o que se dividiu. Os modelos e os planeados
guardam o molde (o grupo, ou «Todos», e o modo de dividir) e partem-se ao
registar. Os movimentos de grupo do formato antigo partem-se no arranque,
com os mesmos valores e o id antigo como id do lote
(movimento.js:migrarMovimentosDeGrupo).

«Todos os imóveis» e «Sem imóvel» são duas coisas. «Todos» divide pelos
imóveis que eu tinha na data do movimento — os meus e os que partilho, pela
data de compra quando a ficha a tem (saldos.js:imoveisDeTodos) — e conta na
avaliação de cada um. «Sem imóvel» não é de imóvel nenhum: conta nos totais
da vista geral, não passa no filtro por um imóvel e divide-se, nas contas
entre proprietários, por todos (metricas.js:txWeight,
lista-movimentos.js:txMatch). Num acerto, a opção vazia continua a ser
«Todos os imóveis», porque um acerto sem imóvel é mesmo de todas as contas.

Com frações do mesmo prédio na divisão entre imóveis (saldos.js:mesmoPredio:
o mesmo artigo urbano na mesma freguesia, ou a mesma rua e porta; sem dados
não se adivinha), a dica diz a regra da permilagem do CIRS art. 41.º n.º 3 e
manda para «Partes à escolha» com a permilagem do título
(saldos.js:psplitFrasePermilagem).

## O capital em dívida deriva-se
Uma hipoteca guarda o capital em dívida da DATA DE INÍCIO — é o campo
«Capital em dívida» do formulário — e o de hoje não se guarda à mão: é esse
capital menos a soma do capital dos pagamentos ligados a ela
(credito.js:saldoEmDivida, credito.js:capitalAbatido). Abatia-se e repunha-se
por aritmética em cada sítio que mexia num pagamento, e duas escritas
cruzadas — um aparelho regista a prestação, outro grava por cima a casa que
tinha aberta — deixavam o capital errado sem nada com que o refazer. O
outstanding que fica gravado é uma cache, acertada depois de carregar, de
repor uma cópia e de ler o estado (credito.js:acertarCreditos,
dados.js:normalizarBase); uma hipoteca antiga sem o capital do início tira-o
do outstanding mais os pagamentos (credito.js:capitalDoInicio), o que não
muda nada do que se via.

As decisões de fundo são do Martinho, e não se desfazem: o «Prazo» é o total;
as prestações em falta desde o início abatem o capital; o prazo restante conta
só com as prestações registadas; e recuar o início é um engano na data. A fase
da taxa fixa tem um relógio só, o das prestações registadas
(credito.js:fimDaFaseFixa): o aviso do prazo e a simulação da ficha dizem o
mesmo dia.

## Navegação
Dezasseis separadores em TABS (navegacao.js:TABS), cada um com ícone, rótulo
e subtítulo — e cada um menos as Definições e os Grupos é um serviço (ver «A
app em serviços»). A barra lateral arruma-os nos cinco grupos do canvas de
2026-10 (navegacao.js:NAV_GROUPS), iguais no menu do telemóvel: ao cimo, sem
título, a Visão geral; Casas (Imóveis, Grupos, Contratos, Pessoas, Visitas); Dinheiro
(Movimentos, Planeados, Créditos); Análise (Avaliação, Projeções, IRS · Anexo
F); Agenda (o Calendário); e ao fundo, sem título, as Definições e o cartão
da conta (navegacao.js:gavetaFundo — a conta só com sessão). A Ajuda não está
na gaveta nem na barra lateral: vive nas Definições («Ajuda e sugestões»). O cartão da conta, com o avatar, o nome e «O
meu perfil», abre a janela do perfil (navegacao.js:abrirOMeuPerfil →
cloud/utilizadores.js:CW.editProfile, data-toca="camada"), a mesma do cartão
do perfil das Definições: fecha primeiro a gaveta (como o «Criar»), e sem a
janela da nuvem carregada leva à raiz das Definições, onde está o cartão do
perfil.
Ao cimo de tudo, o «Criar» a toda a largura (estilos.css:.nav-criar; ver «A
fita da barra de baixo»), que o menu do telemóvel não tem — escondido abaixo
de 900px, porque o + está na barra. Nenhum separador repete o ícone de outro
(icones.js:ic), e nenhum se parece com o do vizinho: o Início (a Visão geral)
são os quatro mosaicos do `painel`, e não uma casa — com a casa das Casas ao
lado, na barra de baixo, os dois liam-se como o mesmo destino.

A marca, no topo da gaveta e da barra lateral (index.html, a .brand) e no
ecrã de entrada (cloud/entrada.js), é a casa do ícone da app — o telhado com
beirais, as paredes e a porta pequena, o `home` do icones.js:ic — em branco
num quadrado cobalto de 30px com raio 8 (estilos.css:.marca). É a mesma forma
e a mesma cor dos ícones da PWA e do Android: o fundo deles é o --marca, liso
(make-icons.js:COBALTO; o ic_launcher_background de
android/app/src/main/res/values/colors.xml), e o testes/app-dev-web.test.js
confere que os três dizem o mesmo. O ícone de dev continua âmbar, em degradê,
com «DEV» por baixo da casa (make-icons.js:corDoFundo).

O back office instala-se à parte, como «Rendorium Equipa» (no dev, «Rendorium
Equipa DEV»). O ícone é a casa da app, a branco, sobre a ardósia da marca do
back office (--eq-marca, #5B6478), com os dois arcos brancos dessa marca em
cantos opostos: a casa diz Rendorium, a ardósia e os arcos dizem Equipa, e ao
lado do ícone cobalto da app distingue-se à primeira, num ecrã claro e num
escuro. O do dev leva a casa mais pequena e «DEV» por baixo, em âmbar, com os
arcos afastados para os cantos. O maskable é o mesmo desenho encolhido, com o
que conta dentro do círculo de dois terços que o Android recorta. O desenho
está no worker/src/equipa-icones/desenho.js; os PNG geram-se com o
worker/src/equipa-icones/gerar.mjs (o headless passa o SVG a PNG) e ficam no
worker/src/equipa-icones/png.js.

A barra lateral é uma coluna (estilos.css:#nav, em flex), e o fundo — as
Definições, a Ajuda e a conta — vive numa caixa própria pegada ao fundo, com
a divisória por cima (navegacao.js:gavetaHtml, estilos.css:.nav-fundo): os
grupos rolam por cima dela e a conta está sempre à vista. O fundo vai rente
ao fundo e de lado a lado: o #nav tem padding-bottom:0, e é o fundo que leva
o espaço de baixo e a área segura, com margens de -14px para cobrir as
laterais. Com o espaço no #nav, o sticky pararia acima dele, e os grupos
ver-se-iam a passar por baixo e pelos lados do fundo. Os títulos vazios
das secções sem nome ficam no HTML, porque são a fronteira das secções, mas
não ocupam lugar (a regra .navh:empty do #nav).

«Pessoas» é uma porta e não um separador: abre os Inquilinos, ou o
separador das Pessoas onde já se está, ou o primeiro que se vê quando os
Inquilinos estão escondidos (navegacao.js:PESSOAS, navegacao.js:destinoDe),
e acende com os três (navegacao.js:portaAtiva). São três serviços e três
ecrãs à parte — Inquilinos, Proprietários e Colaboradores —; lá dentro, um
segmentado sublinhado troca-os, com quantos há de cada
(navegacao.js:abasDaArea, navegacao.js:contagemDePessoas,
estilos.css:.abas-pessoas). Os Colaboradores só existem com sessão na nuvem
e com o serviço ligado (acessos.js:separadoresEscondidos): sem eles o
segmentado fica com os dois de sempre. A contagem deles é de pessoas, e não
de linhas do servidor (uma por cargo), e só aparece depois de o servidor
responder — antes disso o segmento diz só o nome
(cloud/colaboradores.js:contarColaboradores). Abaixo dos 420px o segmentado
encolhe o intervalo e a letra para os três caberem aos 375px, e cada um pode
encolher em vez de rolar de lado. Os Grupos são uma porta das Casas, a
seguir aos Imóveis, e acendem a deles (ver «Grupos partilhados»). Um
goSet('groups') ou um goSet('colaboradores') que sobre — um atalho antigo —
leva ao separador (navegacao.js:goSet). Uma página das
Definições com porta própria acende a sua, e não a das Definições — a Ajuda
—, porque o navegacao.js:goSet refaz a barra (navegacao.js:buildNav) antes
de pintar. O separador fisco
chama-se «IRS» (o serviço continua «Declaração» no catálogo e no
back office), e só existe fora de produção (ver «A app em serviços»).

As secções com título recolhem-se (navegacao.js:gavetaHtml,
navegacao.js:gavetaAlternar) — pedido do Martinho quando o menu passou a
ter opções a mais. O título é um botão com classe própria
(estilos.css:.navsec-tit) — aria-expanded e aria-controls para o contentor
dos itens, seta que roda, alvo de toque de 44px no dedo —, e não o .navh
(estilos.css:.navh), que continua a ser o título pequeno de listas fora da
gaveta. Recolher muda a classe da secção e o aria-expanded do botão no nó
vivo: não repinta, não navega e não fecha a gaveta. A altura anima por
grid-template-rows de 1fr a 0fr com os dois valores escritos
(estilos.css:.navsec-corpo); o overflow:hidden que isso pede vive no
estilos.css:.navsec-itens. Recolhida, o visibility tira os itens do Tab e
do leitor de ecrã, só no fim da transição; sem movimento a regra geral
desliga tudo. O estado é do aparelho (gi_nav_fechadas; sem nada guardado
está tudo aberto). Chegar a um separador abre a secção dele, por qualquer
caminho (navegacao.js:gavetaAbrirDoAtual); recolher à mão a secção onde se
está vale até se sair dela. Uma secção recolhida mostra no título a soma dos
crachás dos seus itens (navegacao.js:gavetaCracha). O crachá da barra
lateral é quente (--cnt) e o de aviso, quando nada passou ainda do prazo, o
azul informativo (estilos.css:nav, o .cnt). Os do sino e da barra de baixo
são --out com a tinta --accent-ink, branca no claro e escura no escuro, e o
de aviso, de fundo --warn, leva a mesma tinta (estilos.css:#hdrBell,
estilos.css:.tabbar, o .cnt). O buildNav só reescreve o #nav
quando o HTML mudou (navegacao.js:buildNav); o gavetaAlternar acerta a mesma
secção no HTML guardado (navegacao.js:gavetaCabeca), para a pintura seguinte
não ver diferença.

Abaixo de 900px a barra vira gaveta de 328px com véu (estilos.css:aside e
estilos.css:.scrim dentro de estilos.css:@media(max-width:900px)), com o
fecho no cimo (index.html:.fecha-gaveta); o foco entra nela ao abrir, no
primeiro sítio alcançável (navegacao.js:openDrawer).

Não há filtro global de proprietário: nem na gaveta, nem numa faixa por
cima da vista, nem nos filtros das listas, das análises ou dos filtros
comuns. Os valores são por inteiro, e quem procura um proprietário
encontra-o pela pesquisa (a dos Imóveis procura os donos) ou escolhe o
imóvel. Nem o IRS tem titular a escolher: a declaração é a de
quem tem a sessão (fisco-titulares.js:fiscoTitulares). Por isso nada na app escreve o
ownerFilter a não ser para o pôr a '' (testes/sem-filtro-de-dono.test.js
confere-o), e não há valor de antes que filtre um ecrã às escondidas.
Um filtro comum guardado com proprietário aplica o resto e ignora essa
parte, e editá-lo tira-a (definicoes.js:fcGuardar). A canalização
(ambito.js:visiveis, ambito.js:scope, ambito.js:inScope, a quota do
saldos.js:sh) ficou: com o ownerFilter vazio dá o mesmo que não a ter.

O cabeçalho (index.html:<header class="top">) tem, por esta ordem, o título
e o subtítulo, o estado da sincronização, o sino, os filtros, a ação
secundária e, na ponta direita, a principal. O título de um ecrã de uma área
leva os dois nomes (navegacao.js:tituloDoEcraHtml) e a folha escolhe — o do
separador no computador, o da área no telemóvel (estilos.css:#pageTitle, o
.tit-area). O subtítulo diz o estado do ecrã onde há um
(navegacao.js:subtituloDoEcra: na Visão geral, o período dos indicadores,
«Ano de 2026 · até hoje, 17/10/2026»; nos Contratos, quantos estão em vigor,
a acabar — o fim a menos de meio ano — e por começar,
lista-contratos.js:resumoDosContratos; nos Colaboradores, quantas pessoas
colaboram e quantos convites esperam,
cloud/colaboradores.js:resumoDosColaboradores) e, nos outros, a descrição do
separador. No computador fica por baixo do nome do separador; no telemóvel,
por baixo do nome da área, numa linha só a 12,5px, e o que não cabe acaba em
reticências (estilos.css: header.top .sub). Antes do sino, o «?»
(index.html:#hdrAjuda, navegacao.js:pintarBotaoAjuda,
navegacao.js:abrirAjuda) abre a apresentação do separador onde se está, a
mesma que a Ajuda revê em «Apresentações» (cloud/apresentacao.js:aprRever:
sem marcar nada, a não ser que se chegue ao fim), sem mudar de ecrã e
fechando primeiro a gaveta. Só com sessão e só num separador com
apresentação para esta conta (navegacao.js:temApresentacao) — nas
Definições, em página nenhuma delas (decisões do Martinho), o botão fica
vazio e o :empty esconde-o —, do tamanho do sino, e o nome dele é
«Apresentação deste ecrã». Na primeira abertura da app num
aparelho, quando o ecrã fica livre (sem janelas, boas-vindas nem
apresentação por mostrar, duas olhadelas seguidas), o anel dele pulsa três
vezes na --chama e pára (navegacao.js:ajudaBrilhoTentar, a marca
gi_ajuda_brilho); com movimento reduzido fica só o anel; tocar-lhe apaga-o
(navegacao.js:ajudaBrilhoApagar). O estado da sincronização já não está no
cabeçalho: é a faixa de «O que a app diz sobre o que guardou». A ação secundária é a de um ecrã que a
tem — o «Exportar folha de cálculo» dos Movimentos (index.html:#hdrSec,
navegacao.js:ACAO_SECUNDARIA) —, e a principal, só no computador
(index.html:#hdrAcao, navegacao.js:pintarAcaoDoCabecalho), é «Novo
movimento», «Novo contrato»… (nos Grupos, «Novo grupo de <tipo à vista>»,
acessos.js:acaoNaturalDoEcra) — a mesma que a folha «Criar» marca «neste
ecrã»; no telemóvel o + faz as vezes dela. Vazias, escondem-se pelo :empty.
Nos ecrãs de uma área, por cima da vista e só no
telemóvel, vão os separadores da área num segmentado
(navegacao.js:abasDaArea, estilos.css:.abas-area; o render escreve-os e o
navegacao.js:abasAssentar leva-os para a casa deles, index.html:#abasArea,
por cima do #view), e passa-se de um ao vizinho também a deslizar de lado
(ver «A fita da barra de baixo»). As vias parciais das listas põem-nos
como o render (ver «O motor das listas»).

O sino abre o «Pede atenção» (notificacoes.js:notifModal,
notificacoes.js:atencaoCorpo): chips Tudo, Por confirmar, Prazos, Pedidos e
Atualizações, numa fila só que rola de lado (estilos.css:.chips-fila.atencao-chips), que
refazem a mesma janela; os pedidos respondem-se ali; os por confirmar
confirmam-se ali (ou abrem para rever, ou silenciam-se), só no que o cargo
deixa, e Confirmar e Silenciar refazem a janela com o mesmo filtro; o valor
de cada um tem as cores dos Planeados (planeados.js:recValor: a prestação
roxa); os prazos dizem o que falta (prazos.js:pzQuando), com a cor no selo
(prazos.js:pzSelo), e levam ao sítio deles — um prazo sem destino é uma
linha, não um botão; e as «Atualizações», o que os outros, a equipa e a app fizeram na conta
(notificacoes.js:notifTodas). O que a própria pessoa faz não aparece. O chip
«Atualizações» mostra só essas. As novas ficam por cima, com o selo «Nova» e o
título a cheio; as «Já lidas» por baixo, com o título em letra apagada e sem
selo, durante 90 dias. Tocar numa lê só essa e abre o registo dela
(notificacoes.js:notifAbrir); se já não existe, um aviso di-lo e nada se abre.
Uma linha sem nada para abrir não é um botão. Três ou mais do mesmo tipo e da
mesma pessoa, com menos de dez minutos entre si, são uma linha só
(notificacoes.js:notifJuntar): «30 movimentos». Veem-se 20 de cada vez, com
«Ver mais (N)» (notificacoes.js:notifVerMais).

Abrir o sino não marca nada como lido. «Marcar tudo como lido» só aparece com
atualizações novas, e passa-as para as lidas. O número conta os planeados em
atraso, os pedidos por responder e as atualizações novas
(notificacoes.js:notifConta). O sino diz ao leitor de ecrã quantos há: «Pede
atenção: N por ver» (notificacoes.js:notifSino). Na vista da equipa nada se marca
como lido, e o botão não aparece.

O que o sino mostra e não se lê nos registos vem do servidor
(worker/src/lib/notificacoes.js:lerNotificacoes). Cada pessoa recebe só o dos
imóveis a que chega agora e o que o cargo dela deixa ver. Uma notificação do
telemóvel fica escrita antes de sair (worker/src/lib/push.js:notificar), em todas as contas. Um
pedido da equipa para ver a conta aparece uma vez: como pedido enquanto espera, e
já lido depois da resposta.

A barra de baixo tem quatro destinos, a um toque (navegacao.js:TABBAR,
navegacao.js:buildTabbar): Início, Casas, Dinheiro e Agenda — duas portas e
duas áreas (navegacao.js:AREAS). A Análise também é uma área (com abas,
carrossel, o nome «Análise» no cabeçalho do telemóvel e a área a lembrar o
último separador), mas não é destino da barra: abre-se pela gaveta, e nos
separadores dela nenhum destino da barra se acende. Uma área acende com qualquer dos seus
separadores e lembra-se do último onde se esteve (navegacao.js:goBarra);
some da barra só quando todas as portas dela estão escondidas
(acessos.js:barraDeBaixo). A meio vai o + (ver «A fita da barra de baixo»). A
barra tem 76px, que é o contrato: 9 em cima, os 52 dos destinos, 14 em baixo
e o contorno (estilos.css:.tabbar), mais a área segura. Só existe abaixo de
900px e esconde-se com a gaveta aberta (estilos.css:.tabbar dentro de
estilos.css:@media(max-width:900px)); o destino aceso só muda de cor.

Recarregar devolve-te ao sítio onde estavas; abrir a app de novo (fechada,
ou noutro separador do browser) começa na visão geral. O separador e a
subpágina das Definições ficam no sessionStorage, que é de cada sessão e
sobrevive ao recarregar (gi_page: web/cloud/nucleo.js:LS_PAGE,
web/cloud/nucleo.js:restorePage). Entrar e sair levam sempre à visão geral
(entrada.js:finishLogin; partilha.js:logout). Mudar de separador faz scroll
ao topo (navegacao.js:go). O «voltar» do sistema fecha primeiro o que
estiver aberto (menu, gaveta, janela) e numa subpágina das Definições sobe
a Definições (componentes.js:pushHist e o ouvinte de popstate logo a
seguir). Os destinos da barra lateral, do menu, da barra de baixo e dos
separadores das áreas são <a> sem href com role="link": o leitor de ecrã
anuncia-os como ligações. O item ativo leva aria-current
(navegacao.js:buildNav, navegacao.js:buildTabbar); o burger leva aria-expanded
(navegacao.js:openDrawer, navegacao.js:closeDrawer).

## Fora da app: a montra, os emails e o back office
As páginas que o worker escreve vestem a mesma linguagem, cada uma com o seu
CSS servido à parte (worker/src/paginas-recursos.js) e debaixo da
CSP_ESTRITA. Os tokens têm os mesmos nomes da app, escritos por extenso no
:root de cada folha, com o escuro em prefers-color-scheme (estas páginas não
têm a classe .dark: seguem o sistema de quem lê); as duas letras declaram-se
com as mesmas @font-face, de /fonts/, com swap e o unicode-range latino, e a
montra e os documentos pré-carregam-nas. Nada do Google Fonts.

A marca das páginas públicas é a da app: o quadrado cobalto (--marca) com a
casa branca (--marca-casa) do cabeçalho da app (index.html, a .brand .marca;
estilos.css:.marca), o mesmo SVG de três traços, desenhado no servidor
(landing.js:marca, e a função com o mesmo nome no guia-vista.js e no
legal-vista.js) e não em gradientes. A casa ocupa 60 % do quadrado, como os
18 em 30 da app, e o traço de 1,8 na grelha de 24 escala com ela; o quadrado
mede o que o sítio pede (34 no cabeçalho da montra, 30 nos guias, nos
documentos e no telemóvel, 44 no cartão da app dos guias, 24 e 22 nos
rodapés). A montra, os guias, a lista dos guias, os documentos legais e a
entrada de teste não têm outra marca; o testes/marca-paginas.test.js compara
cada uma com a casa do index.html.

A montra (worker/src/landing.js:paginaLanding) diz o valor antes de tudo: o
chapéu diz o que é («Gestão de arrendamento para senhorios»), o título diz a
vantagem («As rendas organizadas e o IRS preparado.»), e logo abaixo de «Do imóvel
à renda, tudo ligado» cada ecrã que a entrega tem a sua secção — Imóveis,
Contratos, Planeados (landing.js:ECRAS) —, o texto de um lado e o telemóvel
do outro, a alternar. Mostra o produto em maquetes de HTML e CSS — o
telemóvel do hero, os três ecrãs, o computador, as contas entre donos —,
cada uma um role="img" com a descrição do que mostra, e não em capturas:
seguem os tokens e o tema de quem lê e não envelhecem a cada mudança da app.
As maquetes dos ecrãs imitam as peças da app em ponto pequeno, com os mesmos
rótulos e as mesmas cores (o selo, o cartão do imóvel, a linha do contrato, o
«Por confirmar»), e as datas contam-se a partir do dia do pedido
(landing.js:diaDaMontra). Os números das maquetes fecham e contam uma só
história (landing.js:RECEITA_MES, landing.js:DESPESA_MES,
landing.js:PRESTACAO_MES, landing.js:CASAS): as rendas dos Imóveis somam o
último mês do gráfico, e o que o hero diz estar por confirmar é o que os
Planeados mostram. O imposto da maquete da montra é o que a app dá nesse ano
(landing.js:IRS_DA_MAQUETE, landing.js:anoIrsDaMontra); quem acrescenta um
ano à app acrescenta-o lá (o testes/irs-guia-textos.test.js obriga). As alturas das barras são regras :nth-child geradas dos
dados (landing.js:alturasDasBarras), porque a página não tem atributos de
estilo, e o único JavaScript que leva é o do rasto, a quem o aceitou («O rasto
das pessoas»). A montra só promete o que a produção tem, e nunca que a app
declara ou entrega o IRS. O título e a descrição
(landing.js:TITULO, landing.js:DESCRICAO) ficam nos 60 e nos 160 caracteres,
com os termos que um senhorio procura; a descrição e o og:title
(landing.js:TITULO_PARTILHA) dizem o foco do hero, e o título fica sem o
IRS, que a pesquisa pelo IRS é do guia. Das capturas antigas fica só a imagem de
partilha (og:image), que as redes mostram sem correr CSS, e que o
scripts/capturas.js tira. Os documentos legais e a entrada de teste
(worker/src/legal-vista.js, worker/src/teste.js) são da mesma família.

O guia «Declarar as rendas» (guia-vista.js:paginaGuia, em
/guias/declarar-rendas, em qualquer endereço como os documentos) também é:
cabeçalho de vidro, leitura a 820 px, as secções em cartões numerados com um
índice de âncoras, e nenhum JavaScript — o conteúdo vive como dados no
módulo e o HTML sai deles. É informação, não uma função da app: diz o que a
lei deixa deduzir às rendas e o que não deixa, e nunca que a Rendorium
declara ou calcula alguma coisa. O que se deduz leva um visto verde e o que
não se deduz uma cruz vermelha, e cada linha diz o sentido também ao leitor
de ecrã; as condições levam um ponto, as notas âmbar o que pede cuidado. O
guia é dos imóveis em Portugal, na categoria F: diz o que não vai ao Anexo F
(as rendas da categoria B e as de um imóvel fora de Portugal) e para que
anexo vai, sem o explicar. Não trata o alojamento local, que não é
arrendamento com contrato: a única menção é a isenção do 6F, a do imóvel que
passou do alojamento local a arrendamento. As fontes só ligam para endereços oficiais confirmados a abrir. A montra leva
até ele pelo «Guias» do cabeçalho, por um cartão antes do fecho e pelo rodapé.
Nenhuma frase da montra diz que a app declara, entrega, submete ou envia o
IRS (testes/landing.test.js, «promessasDoIrs»). O guia é informação; a única
frase sobre a app é o aviso da Declaração (IRS_AVISO, à letra,
guia-vista.js:IRS_AVISO_GUIA) na nota do fim, porque a Declaração o abre no
botão Guia.

Os guias são vários, todos com o mesmo desenho (guia-vista.js:paginaGuia), e
cada um é só dados num módulo de worker/src/guias/: o título, o caminho, as
partes e os blocos, as fontes, a calculadora. O «Guias» do cabeçalho leva à
página /guias (guia-vista.js:paginaGuias), que mostra só quatro em destaque,
pela época do ano (guias/pesquisa.js:guiasEmDestaque, KAN-254): cada guia diz
os meses em que é preciso (guias/pesquisa.js:EPOCAS, tirados do texto dele: o
IRS de abril a junho, a atualização da renda de outubro a janeiro, os recibos
e a comunicação dos contratos em janeiro e fevereiro), o mês conta-se em
Lisboa, e fora das épocas valem os fixos, pela ordem do registo
(guias/pesquisa.js:FIXOS). O título da secção é só «Em destaque»: a época
escolhe, não se anuncia, para a página nunca prometer um prazo. Por baixo,
«Ver todos os N guias» leva à /guias/todos (guia-vista.js:paginaTodosOsGuias),
com todos, os chips dos temas (o tema é o chapéu sem o «Guia ·»), as ordens
(Relevância, Mais recentes, A a Z), a contagem e o vazio composto.

Os guias pesquisam-se pelo nome, pelo tema e pela data (o publicado e o
revisto, por extenso: «dezembro 2026» acha-os), com as regras da pesquisa da
app: palavras e frases entre aspas, sem ligar a acentos, e todos os termos
têm de aparecer; o título pesa mais do que o tema, e o tema mais do que o
resto. O corpo dos guias fica de fora, para o índice ser pequeno e igual no
servidor e no cliente. A pesquisa é uma só (guias/pesquisa.js:procurar): o
servidor usa-a na /guias/todos por GET, e o script
(guias/pesquisa-cliente.js:GUIAO_PESQUISA_GUIAS, servido em
/paginas/guias-pesquisa.js) leva as mesmas funções, copiadas pelo
.toString(), e o índice em /paginas/guias.json. Sem JavaScript tudo funciona
por GET: o Enter, os chips e as ordens são formulários e ligações que guardam
os outros parâmetros, e o endereço de uma pesquisa partilha-se. Com ele, a
lista da /guias/todos filtra enquanto se escreve (280 ms, o Enter aplica
logo), sem recarregar, e o endereço acompanha pelo history.replaceState; nas
outras páginas aparecem até cinco sugestões e «Ver todos os resultados». Uma
/guias/todos com q, tema ou ordem leva noindex,follow e não tem canonical; sem
eles é indexável e está no sitemap. O campo está à vista na /guias e na
/guias/todos; em cada guia, uma lupa ao lado do «Guias» abre-o, e abaixo dos
560 px (onde o cabeçalho de um guia deixa de caber em linha) o «Guias», o
«Entrar» e o campo vão para a gaveta do ☰. Na montra, por baixo do cartão do guia do IRS, uma fila
de chips (raio 999, 44 de altura, o premido de .97) liga a cada um dos outros
guias do registo, pelo nome curto (landing.js:outrosGuias): a montra é a página
com mais autoridade do sítio, e um guia novo aparece lá sem se mexer na montra.

Cada página pública tem um endereço só (lib/endereco-unico.js, KAN-253): na
raiz, o www.rendorium.com e o http:// reencaminham com um 301 para
https://rendorium.com, e uma página pública com a barra no fim (/guias/) para a
mesma sem ela. Na raiz, um caminho que não existe dá a 404 própria
(legal-vista.js:paginaNaoEncontrada): o cabeçalho, as letras e o rodapé dos
documentos legais, «Esta página não existe», e duas saídas, o início e os guias,
com o estado 404 e noindex. Só os caminhos da app (a API, o /t/entrar e
o manifesto) continuam a ir para app.rendorium.com num 302, e o /equipa para
equipa.rendorium.com. Um guia
que não existe também dá esta 404. Cada regra de um guia tem a fonte oficial no próprio
texto, aberta e citada à letra antes de se escrever, e passa por uma
verificação jurídica independente; o Martinho verifica os guias antes de irem
para produção. Além das listas, das notas e das fontes, um guia pode ter uma
tabela (no telemóvel, com três colunas ou mais, cada linha passa a cartão; uma
conta que se mostra passo a passo é uma tabela de passos, passos: true,
guia-vista.js:tabela, com duas colunas, o passo e o valor, e outro número de
colunas falha ao desenhar: o passo em letra de texto e o valor à direita, sem
quebrar, e no telemóvel continua tabela; cada linha diz de onde vem o número, o
artigo, o coeficiente e o ano, a soma, e a última é o resultado, em destaque;
uma estimativa de imposto nunca se escreve em texto corrido, e o texto à volta
só explica a regra, os escalões e a taxa de solidariedade), uma
calculadora (um formulário GET que o servidor lê e calcula,
guia-vista.js:lerCalculadora, sem JavaScript, com o erro junto do campo), uma
minuta (uma carta ou um contrato para copiar, guia-vista.js:minuta), escrita por partes nos
dados — o remetente, o destinatário, a data, o registo e o assunto (estes dois
podem faltar), a saudação, o corpo, o fecho e a assinatura
(guia-vista.js:blocosDaMinuta) — e desenhada como uma carta portuguesa: o nome
e a morada em linhas seguidas, os blocos de cima afastados, a data à direita, o
assunto a 600, o espaço para assinar e, onde a folha tem 480 ou mais, o
destinatário na metade da direita; os campos a preencher realçados pela tinta,
cada um inteiro na linha com a pontuação e o € que se lhe colam. Uma minuta tem um tipo
(guia-vista.js:TIPOS_DE_MINUTA, lido por guia-vista.js:palavrasDaMinuta):
«carta», por omissão, ou «contrato». O tipo escolhe as palavras à volta do texto
e nada mais. Por cima vai sempre o aviso de que é uma proposta, e de que
confirmar e adaptar o texto é responsabilidade de quem o usa: «antes de a
enviares» numa carta e «antes de o assinares» num contrato. O aviso fica na
caixa das notas. No canto vai o botão «Copiar a carta» ou «Copiar o contrato»,
e a confirmação diz «Carta copiada» ou «Contrato copiado». O botão só existe com
JavaScript e área de transferência (/paginas/guia.js, guia-vista.js:GUIAO_GUIA,
carregado só nas páginas com minuta). Copia o texto dos dados
(guia-vista.js:textoDaMinuta): um bloco por parágrafo, uma linha em branco entre
blocos e os [campos] como estão. Sem JavaScript a minuta lê-se e seleciona-se à
mão, e a linha de como se usa diz isso. Um tipo que não existe falha ao
desenhar. Um guia tem ainda o cartão da app: o «Criar conta grátis» no ponto em que o leitor acabou de
perceber o trabalho que a app lhe poupa. O cartão e o fecho só prometem o que
a produção já faz.

Nenhum texto que se lê num guia usa a família de «caber» (cabe, cabem, caberia,
coube, caiba…): nem o corpo, nem o título, nem a descrição, nem as perguntas do
FAQPage, nem o resultado das calculadoras. Diz-se o que a frase quer dizer:
«aplica-se», «tem direito a», «pode entrar», «conta», «a parte que toca a». As
citações entre «» ficam como a fonte as escreve. O testes/guias-sem-cabe.test.js
confere todas as páginas dos guias, a página /guias e os resultados dos
simuladores do IRS e das mais-valias.

As ligações de um guia. No texto dos dados, uma ligação escreve-se {o que se
lê|destino}, e há três destinos: uma fonte da lista do fim ({texto|chave}), que
abre noutra aba com noopener noreferrer (guia-vista.js:ligacaoExterna); uma
parte ou secção da própria página ({texto|#chave}), no mesmo separador
(guia-vista.js:seccaoPorId); e outro guia ({nome|/guias/<slug>}), noutra aba,
com noopener, para quem lê não perder o sítio onde estava
(guia-vista.js:ligacaoParaGuia). O nome de outro guia citado no texto («O guia
«Recibos de renda» explica…») é sempre a ligação para ele, com as aspas por
fora, e o texto da ligação é o nome curto ou o título desse guia. O guia citado
tem de estar no registo (worker/src/guias/indice.js:GUIAS, que o index.js passa
à paginaGuia como passa à paginaGuias): um guia que não está lá, a página sem o
registo, ou um guia a ligar a si próprio falham ao desenhar. O
testes/guia-ligacoes.test.js confere em todos os guias que nenhum nome de guia
fica entre aspas sem a ligação (testes/guia-referencias.js:guiasSemLigacao).

O passo que manda entrar num serviço do Portal das Finanças liga à entrada do
Portal, noutra aba. A entrada é o «Iniciar Sessão» da página inicial,
https://sitfiscal.portaldasfinancas.gov.pt/geral/dashboard, que pede a
autenticação (acesso.gov.pt) e abre a área pessoal. Na lista das fontes
chama-se «Portal das Finanças, a entrada («Iniciar Sessão»), que abre a tua área
pessoal». O texto do passo diz o caminho no menu como o Portal o escreve,
separado por «›» (por exemplo «Arrendamento › Recibos de Renda › Emitir Recibo de
Renda»). Quando ajuda, diz também o que escrever na pesquisa do Portal («emitir
recibo de renda»). A ligação é «Portal das Finanças» e nunca o caminho. Nenhum
guia liga diretamente a um serviço (imoveis. e oa.portaldasfinancas.gov.pt). Uma
ligação cujo texto é um caminho do menu ou o nome de uma opção («Comunicar
Cessação») é um serviço e falha, e a entrada só pode ir a
sitfiscal.portaldasfinancas.gov.pt (testes/guia-referencias.js:DOMINIOS_PORTAL,
testes/guia-referencias.js:tipoDaLigacao).

A calculadora de um guia é um formulário que o servidor lê e calcula (guia-vista.js:lerCalculadora), por GET
ou, quando pede dados pessoais (os salários do simulador do IRS), por POST (metodo: 'post',
guia-vista.js:calculadoraPorPost): aí os valores chegam no corpo, não ficam no endereço nem no histórico, a consulta
do endereço não conta e a resposta não se guarda em cache. Os campos servem a qualquer guia: euros, ano, inteiro (só
algarismos, entre o min e o max do campo), data (um <input type="date">, que no telemóvel abre o seletor; à mão lê-se
também 01/03/2024, e uma data que não existe não se lê; não leva exemplo) e escolha (botões de opção dentro de um
<fieldset role="radiogroup">, com a pergunta na <legend>; cada opção é um cartão de 48 px que se toca inteiro; a
escolhida diz-se pela frente — o contorno e a tinta cobalto e o ponto do botão na cor da marca —, que o escuro forçado
do Samsung Internet deixa) (guia-vista.js:lerValor, guia-vista.js:calculadora). Um campo pode ter uma ajuda por baixo
(ligada por aria-describedby, com o «Em branco: …» de um valor por omissão) e um grupo (os campos seguidos com o mesmo
grupo vão num <fieldset> com o nome por cima, sem moldura). O resultado tem o título, as linhas rótulo e valor com uma
em destaque e, quando há várias opções, uma tabela (no telemóvel, um cartão por linha) com a linha que o resultado
aponta em destaque pela frente; depois as notas, com as referências em ligação (guia-vista.js:resultadoDaCalculadora).

O resultado do simulador das mais-valias traz o IRS da venda passo a passo
(worker/src/guias/mais-valias-casa-arrendada.js:passosDoImposto): os salários e as
pensões brutos, a dedução específica, o mínimo de existência quando abate, o
rendimento coletável e o IRS sem a venda; depois 50 % da mais-valia, o mínimo com
a venda, o rendimento coletável e o IRS com a venda; a última linha é a
diferença, o IRS desta venda. O mínimo de existência mostrado é o que de facto
abate (worker/src/guias/mais-valias-casa-arrendada.js:minimosAbatidos), e não o valor do artigo
70.º. Sem salários nem pensões, ou com menos-valia, não há tabela. Os três
exemplos do guia mostram a mesma conta
(worker/src/guias/mais-valias-casa-arrendada.js:exemploPassoAPasso): a mais-valia e depois o IRS,
cada número com a sua origem.

A resposta curta e as perguntas frequentes. Um guia pode ter a resposta curta e
de 4 a 8 perguntas ({p, r}) nos dados (worker/src/guia-vista.js, GUIA_IRS;
worker/src/guias/<slug>.js). A resposta curta desenha-se logo por baixo do h1 e
do parágrafo de baixo, antes da ficha: um cartão no cobalto suave
(--accent-soft), com contorno à volta toda (raio 16), o rótulo «Em resumo» em
maiúsculas de CSS a 12 px na tinta da marca (--accent-text), e o texto a 18 px
na tinta da página (16 px até aos 480 px), com as fontes em ligação como o
resto do guia. As perguntas são uma parte numerada antes das fontes («Perguntas
frequentes», com a linha no índice), um cartão com uma pergunta por linha,
separadas por um fio: cada uma é um <details> que abre sem JavaScript, com a
pergunta num h3 a 18 px dentro do <summary> (alvo de 48 px ou mais, sem nada
clicável lá dentro) e um chevron à direita; aberta, a pergunta passa à tinta da
marca e o chevron vira para cima (o estado lê-se pela frente e pela forma, no
escuro forçado do Samsung Internet também); ao premir, a tinta da marca, sem
encolher a linha. Todas fechadas ao chegar. Movimento: o chevron roda numa
transição de .2s na --curva, e a resposta chega com opacidade e 4 px em .2s;
fechar é de uma vez. Com menos movimento, o chevron vira sem rodar e a resposta
chega só pela opacidade. Uma resposta que enumera (os casos, as condições, os
exemplos, as colunas 01 e 02 do Anexo F) é uma lista a sério: o parágrafo que a
apresenta, acabado em dois pontos e com as fontes que valem para a lista toda,
e uma <ul> com a lista de factos das partes (o ponto da marca, com a borda na
tinta da marca, que sobrevive ao escuro forçado), com 12 px entre os blocos da
resposta e 8 px entre as linhas. Nos dados, é uma lista de blocos {p} e {info}
em vez de um texto; uma resposta de uma frase ou de um assunto só continua um
parágrafo. No FAQPage vai o mesmo texto, corrido
(guia-vista.js:textoDaResposta).

Os dados estruturados dos guias. Na raiz, o BreadcrumbList e o Article (com a
resposta curta no abstract) e, num guia com perguntas, o FAQPage com cada
pergunta e a resposta como a página as mostra, sem as marcas das ligações
(guia-vista.js:textoParaOsMotores); fora da raiz, nenhum.

Os dados estruturados da montra. Na raiz (rendorium.com), a cabeça leva um só
bloco application/ld+json, escrito como o dos guias (guia-vista.js:blocoDeDados:
o < sai escapado, e a CSP_ESTRITA não o corre) por landing.js:dadosDaMontra, com
quatro nós ligados por @id (https://rendorium.com/#organizacao, #sitio,
#aplicacao, #perguntas): a Organization (nome, endereço, o logótipo icon-512.png com as
medidas do ficheiro, e o contacto público das páginas legais, LEGAL.email), o
WebSite (nome, endereço, língua, a Organization como publisher) e a
WebApplication (nome, endereço, a descrição da página, BusinessApplication,
sistema Web, o público «Senhorios», as funções dos ecrãs e das capacidades em
featureList, isAccessibleForFree, a oferta a 0 EUR, a imagem de partilha, a
Organization como autora e publisher). Só vai nos dados o que a montra já diz;
nunca avaliações, números de utilizadores, nomes de pessoas nem a morada. Fora
da raiz (a pré-visualização) não há bloco, como não há og nem canonical. O
FAQPage (#perguntas, parte do WebSite, sobre a WebApplication, publicado pela
Organization) leva as perguntas frequentes que a montra mostra, tiradas da mesma
lista que as desenha (landing.js:PERGUNTAS_DA_MONTRA), à letra e pela mesma
ordem: o Google só aceita as que se leem na página (testes/montra-jsonld.test.js
exige-o). A resposta passa pelo guia-vista.js:textoDaResposta, como nos guias.
O bloco de dados é o único <script> da montra para quem não aceitou o rasto;
não corre.

As perguntas frequentes da montra. Uma secção antes do fecho, a seguir ao cartão
do guia (landing.js:perguntasDaMontra): o título «Perguntas frequentes» e, no
computador (a partir dos 940 px), a lista ao lado, num cartão com contorno à
volta toda; no telemóvel, por baixo. De 6 a 10 perguntas, pela ordem das
objeções de quem decide (é mesmo grátis, os dados, o trabalho de começar, os
quartos, o comproprietário) e depois as práticas (quem ajuda, instalar, levar
os dados e apagar a conta), em texto simples, sem o IRS (vive no ecrã #irs, no
cartão do guia e no rodapé). Cada resposta diz só o que a produção faz, com o
caminho na app quando há um, e o testes/montra-perguntas.test.js prende cada
afirmação ao código que a sustenta. Cada pergunta é um <details> como nos
guias: a pergunta num h3 dentro do <summary> (alvo de 48 px ou mais), a
resposta por baixo, sem JavaScript; aberta, a pergunta passa a
var(--accent-text) e o chevron vira para cima (o estado pela frente e pela
forma, nunca pelo fundo); o chevron roda por transição (.2s, --curva) e a
resposta chega (opacidade e 4 px, .2s); com menos movimento, o chevron vira sem
rodar e a resposta só funde. Todas fechadas ao chegar.

Um guia navega-se: um caminho no topo («Início › Guias › o guia», com a
página atual em aria-current) e um «Voltar ao início» levam à montra — «/»
na raiz, «/montra» fora dela. Na raiz leva, como blocos de dados que a CSP
não corre, o BreadcrumbList e o Article em ld+json (guia-vista.js:paginaGuia);
o robots.txt e o sitemap.xml (landing.js:robotsTxt, landing.js:sitemapXml)
abrem a montra, a /guias e cada guia aos motores de busca e fecham tudo fora
da raiz.

Um guia volta ao topo por uma seta igual ao «Topo» da app (index.html:#toTop, a
.totop): a mesma regra vale para qualquer página pública que precise de uma. É
uma ligação para o <body id="topo">, sem JavaScript (guia-vista.js:setaDoTopo):
um círculo de 44 px ao centro, a 20 px do fundo por cima da área segura, no
fundo do cartão (--card) com o contorno da linha (--line), a sombra da app
(--sombra-topo, 0 8px 22px a 24 % de preto) e a seta com haste da app, a 20 px e
traço 2, na tinta da frente. Premida, encolhe para .94 e escurece para o
--press; o foco é o anel da app (2 px de --accent, afastado 2 px); nada muda ao
passar o rato, como na app. Aparece aos 420 px de descida, como a da app, mas só
com CSS: o --descido do body passa de 0 a 1 aos 420 px, numa animação em degrau
presa ao scroll (animation-timeline: scroll(root)), e a seta pergunta-o com
@container style(--descido:0). Entra e sai como a da app: opacidade e um resto
de escala (.9 → 1) em --medio, com a --curva a entrar e a --curva-sai a sair, e
a visibility só no fim da saída; com «menos movimento», só a opacidade. Tudo
dentro de @supports (animation-timeline:scroll()): um motor sem ele mostra a
seta sempre. O salto desliza só quando o alvo é o #topo (html:has(#topo:target))
e sem «menos movimento». No fim da página, o rodapé ganha 80 px de folga por
baixo, para a seta pousar no vazio e não tapar as ligações dele nem o cartão do
fecho. Ao centro, não se cruza com a pílula do QA do dev, que encaixa sempre num
dos lados. A lista /guias, curta, não a leva.

No telemóvel, o cabeçalho da montra e dos guias fica com a marca, o «Criar
conta» (a ação principal, sempre à vista) e um ☰ que abre uma gaveta com os
«Guias» e o «Entrar»; no computador as três ligações ficam em linha. A gaveta
é um <details>: abre e fecha sem JavaScript. Fechada, o painel não existe
(.gaveta:not([open]) .gaveta-painel{display:none}): o conteúdo de um
<details> fechado é um bloco com contenção, que prende o painel absoluto ao
☰ e o deixa sair pela direita do ecrã.

Os emails (worker/src/lib/correio.js:molde) não são páginas: não há CSP, mas
há o Gmail e o Outlook. Estilos em linha, tabelas com o cartão a 560px (uma
tabela condicional para o Outlook do Windows), dois <style> só a
acrescentar o telemóvel e o escuro, nada de fora (nem imagens, nem letras),
as cores do contrato escritas por extenso (correio.js:COR,
correio.js:COR_ESCURO) — quem muda um token da app que o email usa muda-o lá
também —, a marca como tabela (correio.js:marca), um botão cobalto de 48px
(correio.js:botao), e cada email uma carta pura com a versão em texto das
mesmas partes (correio.js:cartaPedidoRecebido, correio.js:cartaReporPassword,
correio.js:cartaRespostaPedido, correio.js:cartaAtrasos). O rodapé é de cada
email: diz porque chegou àquela pessoa e, quando não foi ela a pedir, o que
fazer; não há rodapé comum. Um email que pede resposta sai do support@, e nunca
do no-reply. O dos planeados em atraso diz «Falta confirmar N recebimentos, desde
dd/mm/aaaa» (correio.js:cartaAtrasos), e nunca «tens … em atraso»: numa renda,
quem se atrasou é o inquilino.

Os emails de um pedido de ajuda dizem só o que a app faz: o pedido
acompanha-se na app (Definições › Ajuda e sugestões), e acrescenta-se alguma
coisa respondendo ao próprio email, que vai ao suporte (o reply_to e o rodapé
correio.js:RODAPE_PEDIDO). Também se responde na app, e os emails ainda não o
dizem: o texto deles é o do KAN-238.

Um pedido de ajuda é uma conversa. A ficha (cloud/ajuda.js) mostra o pedido, as
mensagens da pessoa com «Tu» e as da equipa com «Equipa», por ordem. Enquanto
está aberto, o botão é «Responder». Concluído, é «Não ficou resolvido» durante
30 dias, com o dia escrito: a mensagem reabre o pedido, que volta a «Recebido» e
a «por decidir», com o mesmo dono. Passado o prazo, a ficha diz para abrir um
pedido novo. Se a equipa conclui enquanto a pessoa escreve, a janela di-lo, o
texto fica, e o segundo «Enviar» reabre.

Uma mensagem leva até 3 capturas de ecrã, PNG, JPEG ou WebP, de até 10 MB. Vê-se
a miniatura e «Remover» antes de enviar, com o aviso de que uma captura pode
mostrar nomes e montantes. Sobem antes do texto: se alguma falha, nada sai da
janela, e a vez seguinte não repete as que chegaram. A app desenha cada imagem
outra vez antes de a enviar, com as medidas que tinha, e o servidor tira-lhe os
metadados (lib/imagens.js:imagemSemMetadados): numa fotografia dizem onde foi
tirada. Com capturas por enviar, o X pergunta antes de fechar.

O texto fica no aparelho, por conta, desde o toque em «Enviar» até o servidor o
confirmar, e no máximo 30 dias. Se a sessão acabar a meio, a janela volta a abrir
com ele e diz «Este é o texto que ficou por enviar.»; quem fecha por decisão
larga-o. Cada envio leva um id dado pela app, para um segundo toque depois de uma
resposta perdida não gravar duas vezes.

«Novo pedido» tem três tipos: Problema, Sugestão e «Os meus dados» (KAN-525). O
terceiro troca o formulário por quatro escolhas (uma cópia, corrigir, apagar,
opor-me). Cada uma diz primeiro o que a app já faz sozinha, com o caminho e,
quando há uma página só, um botão que leva lá. A caixa do texto é obrigatória em
«Corrigir» e «Opor-me», e opcional nas outras. O pedido diz «A resposta
chega até…», com o dia.

A cópia que a equipa envia (KAN-523) aparece no cimo do pedido, com «Descarregar»
e o dia até quando se pode. Passados os 7 dias, o bloco sai.

A autorização da equipa para ver a conta (KAN-528, migrações 0040 e 0043) é
por pedido. Só o suporte e o master pedem (no dev, só o master), num pedido de
ajuda de uma pessoa por concluir, de uma conta nem apagada nem suspensa
(equipa-api.js, POST /api/equipa/pedidos/<id>/pedir-conta): a auditoria
conta.pedir com o id do pedido, o travão autzp: (3 por conta em 24 horas, com
ticket de segurança), a linha em autorizacoes_equipa com o pedido e quem
pediu, e o email à pessoa. Um pedido à espera vale 7 dias sem resposta. A
pessoa autoriza ou recusa no pedido (POST /api/conta/autorizacao-equipa/<pedido>
{ resposta: 'autorizar' | 'recusar' }) e remove (DELETE no mesmo caminho);
autorizada, vale 7 dias a contar de autorizar
(lib/autorizacao-equipa.js:PRAZO_MS), e só enquanto o pedido estiver aberto:
concluir o pedido por qualquer caminho (o back office, o bot, o
scripts/ticket.mjs) acaba com ela pelo gatilho autorizacao_fim_do_pedido, e o
back office fecha logo as vistas abertas desse pedido, com a hora do fecho.
Reabrir não a traz de volta; a equipa pede outra vez. Uma de cada vez por
pedido; vários pedidos, várias autorizações. O POST e o DELETE sem pedido dão
410, e a migração 0043 acabou as autorizações gerais que ainda valiam. O
contrato para a vista (KAN-527) é o de lib/autorizacao-equipa.js:
autorizacaoAtiva (com o pedido), autorizacoesAtivas, abrirVista (só abre com
uma autorização de pedido em vigor), vistaEmCurso e fecharVista. O GET da
pessoa dá o estado de cada pedido (à espera, em vigor, recusada, acabou) e as
vistas. Travões: autzl: (120 leituras por hora) e autz: (20 respostas por
hora). Saem com a conta (lib/acesso.js:purgarConta) e um ano depois de a
autorização acabar (lib/autorizacao-equipa.js:podarAutorizacoes), e com elas
as linhas conta.pedir da auditoria, também as das tentativas que o travão
recusou: a auditoria vem antes do travão, para quem tentou ficar no rasto.

O caminho de um pedido no back office (KAN-545): o bloco do caminho
(.pd-decisao) diz o estado e o próximo passo.
- **Por tomar:** «Tomar para mim». Só há a nota interna.
- **Por decidir:** Aceitar e Recusar, só para quem o tomou; os outros leem
  quem decide. Responder também, para perguntar o que falta.
- **Aceite:** por quem e quando, e o próximo passo. Há Responder, «Responder
  e concluir» e «Pedir para ver a conta».
- **Concluído:** «Reabrir o pedido».

Do lado da pessoa (KAN-545, KAN-527-6):
- **A lista dos pedidos relê-se** a cada entrada na Ajuda, ao voltar à app e
  depois de um sync com mudanças com a Ajuda à vista. Fora da Ajuda, lê-se só
  a autorização, que traz a marca dos pedidos
  (rotas/tickets.js:marcaDosPedidos), e a lista relê-se quando a marca muda.
  No máximo uma leitura em 20 segundos. Uma que falha deixa a lista que
  havia.
- **O motivo da equipa** (.az-motivo): «A equipa quer ver a tua conta para:
  <motivo>», por cima das regras e dos botões. Leva um filete à esquerda na
  `--warn` e o texto na `--ink`, que o escuro forçado do Samsung não apaga.
- **No sino**, o pedido da equipa é um pedido por responder e conta no
  número, com «A equipa pede para ver a tua conta», o assunto, o motivo e um
  só botão, «Ver o pedido», que abre a Ajuda nesse pedido. Não se autoriza do
  sino: as regras têm de estar à frente de quem decide. O sino sabe do
  pedido sem abrir a Ajuda: lê a autorização 3 segundos depois de entrar, ao
  voltar à app e de 3 em 3 minutos com a app à vista.

Ver a conta só para ler (KAN-527, migração 0042), a vista da equipa.

**Abrir.** O suporte e o master veem a conta de uma pessoa como ela a vê,
enquanto a autorização que ela deu num pedido vale (no dev, só o master).
- No pedido, o bloco «A conta da pessoa» (equipa-guiao.js:blocoContaDoPedido)
  diz o estado num selo («À espera da pessoa», «Aceite até …», «Recusado»,
  «Acabou») e tem «Pedir para ver a conta» (equipa-guiao.js:pedirConta) ou,
  em vigor, «Ver a conta».
- Na ficha da pessoa, o cartão «Ver a conta» mostra as autorizações em vigor
  (o pedido e até quando), o botão «Ver a conta como a pessoa» e as vistas da
  equipa com o motivo e o pedido. O botão desligado diz porquê numa frase.
- «Pedir para ver a conta» abre a janela com o motivo, obrigatório, de 5 a
  300 caracteres («Para que precisas de ver a conta», KAN-527-7). A pessoa
  lê-o por cima das regras do bloco à espera, no sino e no email. Ao «Ver a
  conta», a janela diz o motivo do pedido e já não o pede. Só uma
  autorização de antes da 0044, sem motivo, o pede ao abrir.
- Carregar pede o pedido a que se responde, só entre os que a pessoa
  autorizou. O servidor
  recusa um pedido não autorizado (409) e, com dois ou mais e sem pedido,
  pede que se escolha (400).
- A janela nova abre-se no clique, antes de esperar pelo servidor, e só depois
  vai para o bilhete. Sem isso, os bloqueadores de janelas fecham-na.

**O bilhete.** `/leitura/entrar?b=` no host da app: 32 bytes, guardado só pelo
hash, válido 2 minutos, de uso único e preso ao host.
- O GET mostra a página com «Abrir a vista» e não gasta nada. A página diz
  que o que se muda fica só na janela, desaparece ao sair e a pessoa não o
  vê; o selo diz «Vista da equipa».
- A página e o 303 vão com `Cache-Control: no-store, no-transform`. Com o
  `no-transform`, a Cloudflare não injeta o beacon do Web Analytics, que
  mandava o endereço com o bilhete.
- No dev de porta fechada, um bilhete que não serve dá o 404 seco da porta a
  quem não a passa por outro lado (passe ou sessão de teste). Não mostra a
  página com a marca.
- O POST gasta o bilhete. Só vale de um formulário da própria página (Origin
  desta origem ou `null`, e Sec-Fetch-Site same-origin ou none).

**A sessão de leitura.** Vive no cookie `__Host-gi_leitura` (HttpOnly, Secure,
SameSite=Strict, Path=/). Na D1 fica só o hash, em
`vistas_equipa.sessao_hash`. Dura 30 minutos fixos desde o clique, sem
prolongar.
- Só vale com o cabeçalho `X-Rendorium-Leitura: <id da vista>`, igual à vista
  do cookie.
- Com o cabeçalho, o Bearer e o `gi_session` ignoram-se: nunca se cai para
  eles.
- Sem o cabeçalho, o cookie não dá identidade nenhuma. A app normal de quem é
  da equipa, no mesmo browser, continua na conta dela.
- A sessão nunca vale no back office.
- O cabeçalho só muda a identidade na `/api/`. Fora dela (as páginas, a porta
  do dev, o `/equipa`) o `getSessionUser` dá null.

**Nenhuma escrita passa.** Com o cabeçalho, a guarda do `index.js`, logo a
seguir à porta do dev, recusa tudo o que não é GET, HEAD ou OPTIONS com 403
`so_leitura`. A única exceção é o `POST /api/leitura/sair`. O `handleApi`
recusa outra vez com `c.me.leitura`.
- Os GET que escreviam não escrevem: os travões contam-se pela vista
  (`leitura:<vista>:…`), e o calendário não marca a leitura.
- Há partes que a vista não abre com nenhum método, nem com um GET: o rasto
  (`/api/rasto*`, `/rasto`), o `/consentimento` e o Lab (`/api/qa*`,
  `/api/teste*`, `/api/modelos*`). Dão 403 `so_leitura` na guarda central
  (`lib/sessao-leitura.js:FORA_DA_LEITURA`).
  - O GET `/api/rasto/escolha` cruzava os cookies `rd_*` do aparelho de quem é
    da equipa com a escolha da pessoa, e escrevia-a.
  - A matriz prova cada GET com esses cookies no pedido: a base fica igual e
    não há nenhum `Set-Cookie`.

**A janela da vista não guarda nada no aparelho** (`web/app/leitura.js`, o
primeiro script do `index.html`; sem `?leitura=` não faz nada).
- O localStorage e o sessionStorage passam a viver em memória. Não há
  IndexedDB, Cache Storage nem service worker.
- Se algum deles não se deixar trocar, a janela fecha a vista no servidor e
  pára antes de carregar o resto. É a regra de fechar em caso de falha.
- Nada da conta sai para o aparelho:
  - a ponte da APK (`window.Android`) sai da janela; se não sair, cada método
    dela fica mudo;
  - a vista fica sem `navigator.share` e sem `navigator.clipboard`;
  - um `<a download>` não descarrega, nem pelo clique de código nem pelo dedo;
  - a cópia, as folhas, os PDFs, os anexos descarregados e o relatório
    perguntam `soLeituraSemFicheiro()` antes de começar;
  - os lembretes da APK não se agendam.

  Os botões ficam à vista, como a pessoa os vê. O ficheiro não nasce, e
  aparece «Na vista, isto não se faz: levava os dados da pessoa para este
  aparelho.». Abrir um anexo para o ver continua.
- Cada pedido à mesma origem leva o cabeçalho, e as escritas recusam-se antes
  de sair.
- O sendBeacon da app cala-se.
- Não há envio, rasto, apresentações, novidades, troca de versão nem a pílula
  do Lab.
**A vista é um ensaio.** Quem vê adiciona, muda e remove como a pessoa, e
nada disso fica.
- O save é o de sempre: grava no `localStorage` da janela, que é memória, e
  o envio não corre (`cloud/nucleo.js:schedulePush`,
  `cloud/nucleo.js:pushNow`). As listas e os cálculos (o IRS, as rendas, os
  planeados) seguem o ensaio.
- O ensaio fica por cima de cada leitura do servidor: o `applyState` funde-o
  como o que está por enviar (`cloud/nucleo.js:pendentesLocais`,
  `cloud/nucleo.js:reporPendentes`), e o que a pessoa muda entretanto chega.
- Os anexos e as fotos do ensaio ficam na memória da janela
  (`app/anexos.js:idbPut` cai no `memFiles`, sem IndexedDB) e abrem-se lá.
  As escritas em `/api/files/` falham na janela como uma falta de rede,
  sem sair: a camada da nuvem cala-se nesse caminho.
- O que só o servidor faz não se finge: convidar, partilhar, os grupos, as
  quotas, passar o controlo, sair de uma casa, o email e a palavra-passe,
  as sessões, apagar a conta, um pedido de ajuda, os termos, os avisos por
  email, a ligação do calendário, a leitura da FINE e o Lab. O `fetch` da
  janela recusa-os com 403 `so_leitura` e a frase «Na vista, isto não se
  faz: mudava a conta da pessoa.», que quem chama mostra.
- Fechar, recarregar, o «Sair» ou o fim da vista levam o ensaio com a
  janela. Reabrir a vista lê a conta do servidor.
- Não há «Repor» na faixa: a 384px não cabe sem cortar a hora, e reabrir
  a vista dá a conta limpa.

**A faixa.** Está presa em cima: «A ver a conta de <primeiro nome> · o que
mudares não fica · até HH:MM», com «Sair» (44 px ou mais), e fica por cima
das janelas.
- O nome é o primeiro (de um email, o que vem antes do @), até 14 letras
  (`app/leitura.js:nomeCurto`), com o nome inteiro no `title`. A 384px um
  nome de três palavras passava das duas linhas e cortava a hora.
- A hora é um bloco que não se parte (`.leitura-faixa-ate`).
- Fundo `--warn-soft`, tinta `--ink` e contorno `--warn` em baixo, que o
  escurecimento à força não apaga.
- O `--inset-top` passa a contar a altura dela, e por isso tudo o que se cola
  ao topo desce.

**O fim.** Cada uma destas coisas fecha a vista com a hora certa (`MIN(início
+ 30 min, fim da autorização)`, nunca a hora em que se reparou):
- o «Sair»;
- fechar ou recarregar a janela (o sendBeacon do `pagehide`, só com o cookie);
- os 30 minutos;
- a autorização a acabar, a ser removida, ou o pedido dela a ficar concluído;
- uma segunda vista no mesmo browser;
- quem a abriu ser removido da equipa, perder o cargo que abre contas neste
  ambiente, ou sair do back office. O cargo pode perder-se pelo Discord, pela
  base ou no back office, e a regra é a mesma, com o ambiente: no dev só o
  master abre contas (`lib/sessao-leitura.js:papelQueAbre`,
  `fecharSeJaNaoAbre`). Uma sessão de equipa que acaba só pelo TTL do KV não
  fecha nada: chegam os 30 minutos;
- a conta ser suspensa ou apagada: a vista fecha logo, com a saída na
  auditoria;
- um bilhete nunca usado: a vista fecha com a hora em que o bilhete deixou de
  valer, com a saída «o bilhete não chegou a ser usado», e não como 30 minutos
  de vista.

A janela pergunta ao servidor a cada 15 segundos, e logo que volta a estar à
vista ou ganha o foco. Remover a autorização tira os dados do ecrã depressa.

A janela mostra «A vista acabou. Para voltar a ver a conta, abre-a outra vez
no back office.».

**O rasto.** Cada entrada e cada saída ficam na `audit_log`:
- `conta.ver` leva só os ids: `vista <id> · pedido <id>` ou `vista <id> · sem
  pedido`.
  - O motivo fica na `vistas_equipa`, que sai com a conta e um ano depois, e o
    back office mostra-o de lá.
  - O assunto do pedido é texto da pessoa e não se copia.
  - A vista abre primeiro. Sem a linha, desfaz-se (`desfazerVista`) e nada
    abre.
- `conta.ver.sair`, com o porquê, o id da vista e a hora do fim.
- Uma falha da varredura no cron fica no `op_log` (op `vistas`).

A pessoa vê na lista dela o nome, o início e o fim, sem o motivo.

A app manda dois emails sem ninguém ter pedido nada: o da versão nova dos
Termos (mais abaixo) e o dos planeados
em atraso (avisos-atraso.js:resumoDosAtrasos), no cron de hora a hora, a
partir das 9h de Lisboa (avisos-atraso.js:horaDosAvisos), numa invocação que
não é a da cópia: um número fixo de consultas, seja qual for o número de casas
(nunca uma por casa — a D1 tem um teto de consultas por invocação), e no
máximo 20 emails por execução, ficando os outros para a hora seguinte. Em
atraso é a regra da app (planeados.js:recIsLate),
com o dia em Lisboa (avisos-atraso.js:hojeEmLisboa), sem o que a app também
não pede: o planeado de depois da venda da casa (avisos-atraso.js:depoisDaVenda)
e o encargo que um contrato em vigor nesse mês põe a cargo do inquilino
(avisos-atraso.js:suspensoPeloInquilino). Recebe-o quem é dono da
casa (o dono, os comproprietários e os membros dos grupos partilhados) e os
colaboradores que veem os contratos dela, cada um só com o que o cargo deixa
ver na app: com «Ver planeados» todos, só com «Ver contratos» as rendas dos
contratos (avisos-atraso.js:atrasosPorPessoa). Um por pessoa e por dia, e só
nos dias em que há atrasos novos: os novos e, por baixo, os que continuam,
por casa, com a data e o montante, o botão para os Planeados e, no rodapé, a
ligação para os desligar. Um atraso conta como avisado (a tabela
avisos_atraso) só quando o Resend aceitou o email. Desliga-se por conta, nas
Definições (users.avisos_email), e quem tem os Planeados desligados não o
recebe.

Quando os Termos ou a Política sobem de versão, a app avisa quem a abre e o
email avisa toda a gente (avisos-termos.js:avisarTermos; KAN-364). A quem já
aceitou a versão de 31/12/2026, os dois dizem o dia em que a nova passa a valer,
30 dias depois do primeiro aviso, e continuar a usar a app a partir daí é
aceitá-la (lib/termos.js:termosDaPessoa, KAN-582); aos outros, a app pede a
aceitação com um toque. O email vai só em produção, uma vez por versão, a quem aceitou uma versão mais
antiga, tem o email confirmado e não está suspenso. Corre no mesmo cron, depois
dos atrasos e só de manhã, das 9h às 13h de Lisboa (avisos-termos.js:horaDosTermos):
até 20 emails por hora entre os dois e 50 dos Termos em 24 horas
(avisos-termos.js:MAX_TERMOS_POR_DIA), que o Resend grátis dá 100 por dia e
também leva as confirmações. A carta (correio.js:cartaTermos) não tem texto
legal próprio: o que mudou são as linhas do ecrã dos Termos, de todas as versões
depois da que vale para a pessoa (web/legal.js:mudaDesde), e a data é a da versão. Não se desliga nas Definições, porque é um aviso do
serviço, e a Política di-lo no ponto 4.

Quando sai uma versão da app, cada pessoa recebe um email com as novidades
(avisos-novidades.js:avisarNovidades, KAN-581). Só em produção, a quem tem o
email confirmado, já aceitou a versão dos Termos que o diz e não os desligou.
Corre depois dos dois de cima, com os lugares que sobram dos 20 por hora, até 30
em 24 horas, e ninguém recebe dois no mesmo dia: o que sai entretanto vai junto.
A carta (correio.js:cartaNovidades) usa o texto da app (web/avisos.js), sem o que
só existe no dev; as versões mais recentes vão por extenso até 12 pontos e as
outras pelo título. Só leva novidades: nada de preços, convites ou parceiros. No
corpo, e não só no rodapé, diz quem envia e tem «Deixar de receber», que abre
/sem-novidades (rotas/novidades.js) sem iniciar sessão: abrir mostra um botão, e
é o botão que desliga, para um antivírus que abre as ligações não decidir por
ninguém. O Gmail mostra o botão dele pelo cabeçalho List-Unsubscribe.

O back office tem um endereço só dele: equipa.rendorium.com, e no dev
equipa-dev.rendorium.com (worker/src/equipa.js:portaDaEquipa). O /equipa da
app, da raiz e do www leva lá, e a pílula de quem veio da app de teste mostra
«Voltar à app» e «Ver a montra», que vão para a origem da app.

Cada cargo entra só no back office do seu ambiente (lib/papeis.js:papeisDoAmbiente):
no do dev, o dev e o master; no de produção, o suporte, o admin e o master.
Os cargos somam: entra quem tem pelo menos um cargo do ambiente, e a sessão
leva todos os cargos da pessoa, por isso quem é dev e suporte entra nos dois e
vê, nos dois, o que os dois cargos veem. A mesma regra serve o /entrar do bot
(discord.js:cmdEntrar), o POST do /equipa/entrar, a passagem da sessão de
teste do dev e cada pedido com a sessão aberta: uma sessão cujo cargo deixou de
servir fecha no pedido seguinte, com a linha equipa.sair na auditoria
(equipa.js:getEquipa). Quem é recusado ouve onde entra
(lib/papeis.js:recusaDoAmbiente): «O teu cargo (suporte) entra no back office
de produção, em equipa.rendorium.com: corre o /entrar do bot de produção.» Fora
do dev e da produção (o percurso do CI, o servidor local, os testes), os quatro
cargos entram, como antes.

O back office diz em que ambiente se está. A marca leva, ao lado do selo
«Equipa», o selo do ambiente: «Dev» a âmbar no do dev (a cor do dev nos ícones)
e «Produção» a verde no de produção, com a letra e o contorno na cor e o fundo
um véu dela, para se ler no escuro forçado do Samsung
(equipa-vista.js:marcaDaEquipa, os tokens --eq-dev e --eq-prod). Aparece no
cabeçalho do telemóvel, na barra lateral, na gaveta e em todos os ecrãs de
entrada (a chave de acesso, o convite, a recuperação e a ligação do Discord).
No cabeçalho e nos ecrãs de entrada fica na mesma linha; na barra lateral e na
gaveta, que não têm largura para ele, desce para a linha de baixo, alinhado
com o nome. Num ecrã com menos de 360px o cabeçalho larga o «Equipa» e fica
com o nome e o ambiente. Fora do dev e da produção (o percurso, o servidor
local, os testes) não há selo. Quem tem um cargo que também entra no outro
back office tem, no fundo da barra, por cima de «A tua chave de acesso», a
ligação «Abrir o back office de produção» ou «Abrir o back office do dev»
(lib/papeis.js:outroBackOffice), que abre o /equipa de lá num separador à
parte; lê a mesma regra da entrada, por isso só a vê quem lá entra. As bases,
as sessões e as chaves continuam uma por host: lá entra-se com a chave de lá.

A entrada com chave de acesso. Entra-se no back office com uma chave de
acesso (passkey) do próprio aparelho: o desbloqueio do ecrã, a impressão
digital, o rosto ou o PIN, sem nome e sem palavra-passe
(equipa-chaves.js:rotasChavesDaEntrada). A página de entrada tem «Entrar com a
chave de acesso», por baixo «Perdi a minha chave de acesso», e, enquanto o
Discord existir (até ao KAN-516), o /entrar do bot. Ninguém cria a sua entrada
sozinho: a chave cria-se pela ligação de um convite do master, que diz para
quem é e com que cargos, e entra logo (equipa-vista.js:paginaChave). Num ecrã
sem chaves de acesso (o WebView da APK) as páginas dizem «Este ecrã não tem
chaves de acesso. Abre o back office no browser ou na app instalada.». A
sessão é a de sempre (o cookie, as 8 horas), revista na base em cada pedido
(equipa.js:reverNaBase): um membro removido, uma chave removida ou um cargo
que deixou de servir fecham-na já, e os cargos mudados seguem-na; com a base
em baixo, não vale nesse pedido. A sessão do Discord de quem tem membro segue
a base da mesma forma (equipa.js:seguirOMembro): removido, fecha e o /entrar
do bot já não abre outra; os cargos são os que estão no Discord e na base. A
chave fica
presa ao host da equipa (equipa.rendorium.com, equipa-dev.rendorium.com): não
serve na app nem noutro subdomínio. Todas as recusas dizem a mesma frase,
«Esta chave de acesso não serve aqui.», e a razão vai para o rasto
(equipa.recusado; equipa.chave.clone quando o contador recua). Os limites
(lib/limites.js) são por IP: 30 entradas em 15 minutos (eqip:). De todos só há
um alarme, que não tranca ninguém: mais de 300 recusas numa hora abrem o ticket
de segurança (eqg:); e um teto largo para os desafios, 5000 por hora (eqdes:).
Em produção e no dev, sem o EQUIPA_HOST, as chaves não abrem.

A gestão da equipa. Os cargos da entrada com chave vivem na base
(lib/equipa-membros.js, migração 0041), e só o master os muda: a secção Equipa,
no fim da Plataforma, mostra cada membro com os cargos, as chaves e um convite
por usar, e tem «Convidar», «Mudar os cargos», «Convidar outra vez» e
«Remover». O convite é uma ligação de 24 horas que serve uma vez, mostrada uma
só vez ao master para a mandar; na base fica só o hash. Os cargos que se
atribuem são os do ambiente (no dev, master e dev; na produção, master, admin e
suporte). Mudar ou remover pede o motivo e fica no rasto (equipa.cargos,
equipa.membro.remover); o último master não se remove nem perde o cargo.
«A tua chave de acesso», no fundo da barra lateral por cima da Documentação, é
de toda a equipa: lista as tuas chaves (uma por aparelho), adiciona uma neste
aparelho e remove a de um aparelho perdido, nunca a única forma de entrar.
Cada chave diz como nasceu (pelo convite de quem, pela recuperação por email,
no arranque, pelo próprio), ali e na secção Equipa. O master que hoje entra
pelo Discord cria aí a primeira chave, e com ela o seu membro, ligado ao
Discord e com os cargos que o Discord lhe dá (o arranque); um membro removido
não volta por aí.

A recuperação do master. «Perdi a minha chave de acesso» manda um email para
um endereço fixo, o do segredo EQUIPA_RECUPERACAO_EMAIL (no dev,
EQUIPA_RECUPERACAO_EMAIL_DEV), com uma ligação de 30 minutos que serve uma vez
e cria uma chave nova para o master mais antigo da equipa; as chaves antigas
ficam, para ele remover a do aparelho perdido. O pedido não tem nome nem
endereço, e a página diz sempre a mesma frase, logo, antes de qualquer
trabalho, haja ou não segredo, master, ligação viva ou limite. Enquanto a
ligação enviada estiver por usar, não sai outra nem se apaga essa. Os limites:
um pedido por hora por IP, três emails por hora e seis por dia, de todos
(eqrecip:, eqrec:, eqrecd:). Sem o segredo, a secção Equipa diz que a recuperação
não está configurada. Quem não é master recupera com um «Convidar outra vez»
do master.

Todas as páginas do back office apontam para o manifest próprio
(/equipa/manifest.webmanifest) e para os ícones (/equipa/icone-192.png,
/equipa/apple-touch-icon.png), a de entrada e a Documentação incluídas: quem
ainda não entrou instala a partir dela. O worker serve-os sem sessão e conforme
o ambiente (equipa-instalavel.js:recursoInstalavel), só no host da equipa. O
theme_color e o background_color são a grafite da barra lateral (#161A23), o
mesmo theme-color das páginas. O alcance e o início são o /equipa, sem a barra
do fim, para a entrada e o «Voltar ao back office» caírem dentro da app
instalada. Não há service worker: o Chrome instala sem ele, e o back office
não funciona sem rede.

O back office (worker/src/equipa-vista.js, worker/src/equipa-guiao.js) tem a
barra lateral GRAFITE e a marca em ardósia, de propósito diferente do
azul-noite da app, para nunca se confundir uma com a outra; o resto é a
linguagem da app (cobalto, cartões, selos, chips, interruptores). O toque
também: o realce nativo do browser (o retângulo azul) fica desligado em tudo,
o sinal do dedo é o :active de cada botão, e o foco que um toque deixa no
botão sai depois da ação, menos num campo e com o teclado
(worker/src/equipa-guiao.js:largarFocoDoToque). A navegação
é a da app (ver «Navegação»): a barra lateral arruma as secções em grupos
(equipa-guiao.js:GRUPOS_NAV) — ao cimo, sem título, o Kanban, só fora de
produção; «Atendimento», com os Pedidos e as Pessoas; e «Plataforma», com os
Erros, a Operação e o Rasto — e no fundo, pegados e sempre à vista, a
Documentação e o cartão de quem está, com o Sair. É a divisão dos papéis: quem
atende vê o primeiro grupo, quem constrói e opera o segundo, e um grupo sem
nenhuma secção que o papel abra desaparece com o título
(equipa-guiao.js:navHtml). Os dois grupos com título recolhem-se como os da
app (equipa-guiao.js:alternarSeccao): o título é um botão com aria-expanded,
a altura anima por grid-template-rows, recolhido mostra a soma dos crachás
dos itens, o estado fica no aparelho (eq_nav_fechadas), e chegar a uma secção
abre o grupo dela. Abaixo dos 900px, o cabeçalho tem o ☰ e a marca, a barra
lateral é uma gaveta com véu (equipa-guiao.js:abrirGaveta,
equipa-guiao.js:fecharGaveta) — o foco entra nela, o fundo fica inerte, e
fecha com o Escape, com o véu ou ao escolher um destino — e há uma barra de
baixo de 76 px com quatro destinos (equipa-guiao.js:destinosDaBarra,
equipa-guiao.js:ORDEM_BARRA): no dev o Kanban, os Pedidos, os Erros e as
Pessoas, com o + a meio a criar um cartão; na produção, sem kanban, os
Pedidos, os Erros, as Pessoas e a Operação, sem +. Um destino que o papel não
abre dá o lugar ao seguinte. A altura dela é a variável --eq-barra, de que o
conteúdo, o aviso de baixo e a pílula do QA se afastam. O endereço diz onde
se está — a secção e, quando há, o pedido, a pessoa ou o cartão abertos
(/equipa#pedidos/<id>, /equipa#kanban/KAN-77) —, por isso recarregar volta lá
e uma ligação abre o sítio (equipa-guiao.js:marcarEndereco,
equipa-guiao.js:seguirEndereco). Cada aviso do Discord de um pedido, de um erro
ou de um limite leva essa ligação no título, para o back office do ambiente de
onde veio (notify.js:ligacaoDaEquipa: um pedido em #pedidos, um erro ou um
limite em #erros), e o id continua no rodapé. A procura das listas de Pedidos e
de Erros acha também pelo id — o inteiro, o curto «#acfc9784» ou o começo dele
—, em qualquer separador e em qualquer estado, porque quem o cola não sabe se é
um pedido ou um erro (equipa-api.js:idProcurado); tocar na linha abre-o na
secção dele. Nada de alert(), prompt(), confirm() nem
<select>: o que pede valores ou um motivo
abre a janela de confirmação, o resultado diz-se no aviso de baixo, e
desligar um serviço pergunta numa faixa âmbar do próprio cartão, com os
dependentes que caem junto (equipa-guiao.js:mostrarAvisoDesligar).

A área segura, como na app. O back office lê a área segura pelas --inset-*
(equipa-vista.js:CSS_EQUIPA, no :root, com o env(safe-area-inset-*) por
omissão), nunca pelo env() direto: dentro da APK a WebView desenha de bordo a
bordo e as barras descem a zero até ela, por isso lá o env() vale 0. As
margens chegam pelo window.__setInsets que a APK chama em cada mudança e em
cada onPageFinished (equipa-guiao.js:margensDaApk, que as escreve no <html>
por CSSOM, como o web/app/tema.js); fora da APK ninguém a chama e vale o
env(). Leem-nas o cabeçalho do telemóvel, a gaveta e o fundo dela, a barra de
baixo (e o --eq-barra), o aviso, a cabeça e a barra de decidir do cartão
aberto e o pé da folha do kanban. A camada da pílula do QA não as volta a
definir (equipa-qa.js:CSS_QA_EQUIPA): a área segura do back office lê-se de
uma fonte só.

As páginas públicas também, e sem JavaScript. A montra, os guias, os
documentos legais e a entrada de teste leem a área segura pelas --inset-*,
definidas no :root de cada folha com o env(safe-area-inset-*) por omissão
(landing.js:CSS_LANDING, guia-vista.js:CSS_GUIA, legal-vista.js:CSS_LEGAL,
teste.js:CSS_TESTE), e nenhuma lê o env() direto. Dentro da APK quem as
escreve no <html> é a própria APK, em qualquer página
(MainActivity.java:INSETS_JS, quando a página se vê e quando acaba de
carregar), e a seguir chama o window.__setInsets se a página o tiver (a app,
o back office). Leem-nas a faixa do cabeçalho (o vidro estende-se por baixo
da barra de estado e o cabeçalho desce a medida; a gaveta, presa ao fundo da
faixa, desce com ele), os lados do body, as âncoras (scroll-margin-top), o
rodapé, a seta do topo dos guias e a sua folga, a ligação de saltar e o
cartão da entrada de teste. A pílula do QA nas páginas não as define: herda
as da página (equipa-qa.js:CSS_QA_PAGINAS).

O teclado no back office segue a regra da app (o «teclado do telemóvel»): um
campo só se mexe quando o teclado, ou a borda da moldura onde está, o tapa, e
de uma vez, depois de o teclado assentar (o último resize da janela visível,
ou 300ms sem nenhum) (equipa-guiao.js:campoAVistaQuandoAssentar,
equipa-guiao.js:campoAVista, ligados pelo equipa-guiao.js:ligarTeclado). Na
página, o campo vem ao centro (scrollIntoView); numa moldura que rola por
dentro (o corpo de uma janela da pílula, o corpo das janelas do kanban,
também o do cartão aberto, e a janela de confirmação), é ela que rola até o
campo ficar ao meio do que se vê. O que lá está pegado (o cabeçalho e a
barra de baixo da página) conta como tapado; no cartão aberto, a cabeça e a
barra de decidir ficam fora do corpo que rola
(equipa-guiao.js:tecAreaVisivel). Com o teclado aberto, as molduras fixas
ficam só no que se vê: o html.teclado-aberto com as --vv-topo e --vv-alto
(equipa-guiao.js:janelaSegueTeclado) põe as janelas (também a do cartão aberto)
e a camada da pílula por cima do teclado. A classe não é a
kb-aberto da app porque no back office o kb- é do kanban, e .kb-aberto já é o
cartão aberto. A pílula do QA nas páginas públicas faz o mesmo nas suas
janelas (equipa-qa.js:qaTecLigar); no back office quem o faz é o guião, que
marca a página (window.__tecladoDaPagina), e a camada não liga outra vez.

Um pedido de uma pessoa decide-se antes de se implementar. Enquanto está por
decidir, o detalhe tem o cartão «Por decidir» com Recusar e Aceitar, e a
linha da lista diz «por decidir» (depois «aceite», «recusado» ou «resposta
por enviar»). Aceitar abre a janela com «Alterações ao pedido», opcional e só
para a equipa (equipa-guiao.js:aceitarPedido): o que lá se escreve fica com a
aceitação e numa nota interna, e é isso que se implementa quando não bate com
o pedido. Recusar pede a justificação, obrigatória, que a pessoa recebe como
resposta, e conclui o pedido (equipa-guiao.js:recusarPedido). Fica quem
decidiu e quando, no pedido e no rasto (migrations/0024_pedidos_aceites.sql,
worker/src/equipa-api.js:rotasEquipaApi); o servidor recusa aceitar um pedido
já decidido ou concluído, e reabrir larga a recusa. Os erros não passam por
aqui. Depois de implementar, quem programa não responde à pessoa: deixa a
resposta proposta, que o detalhe mete já na caixa de responder, com uma nota a
dizer de onde veio. Quem a lê envia-a como está ou muda-a primeiro, e só nesse
envio a pessoa a recebe (worker/src/equipa-api.js:avisarDono) e a proposta
sai.

Um limite da API atingido abre um ticket de segurança: na primeira recusa de
cada janela de uma chave, o rateLimit escreve ou engorda um ticket seguranca,
um por limite e por conta ou IP (lib/limites.js:relatoDoLimite, a tabela
lib/limites.js:LIMITES), e avisa no Discord; as recusas seguintes na mesma
janela não escrevem nada. A deduplicação dos avisos e os relatos não contam.
Um ticket de segurança não se trata sem decisão, nem no back office nem no
bot do Discord: o cartão «Por decidir» tem as mesmas duas ações de um
pedido, Recusar e Aceitar. Aceitar pede a resolução proposta, obrigatória
(equipa-guiao.js:aceitarSeguranca), que fica com quem e quando e é o que se
segue; Recusar pede a justificação (equipa-guiao.js:recusarSeguranca) e
conclui-o sem mandar nada a ninguém. A linha da lista e o detalhe dizem
«por decidir», «aceite» ou «recusado». Um limite que volta depois de concluído
reabre o ticket, por decidir. A skill ticket só pega num ticket de segurança
com a resolução proposta.

Na Operação, o Consumo vem à cabeça, logo a seguir ao cabeçalho e antes
da sessão de teste e das tarefas agendadas: é o que se vem ver
(equipa-guiao.js:verOperacao; KAN-144). Cada valor do consumo — os seis
quadrados (as contas, os ativos, as casas, os registos, os pedidos abertos e
os erros; o «Casas · registos» do resumo parte-se em dois) e cada linha dos
tectos do plano gratuito — é um botão, com o ícone do gráfico ao lado do
nome, que abre um cartão na janela do back office
(equipa-guiao.js:verSerie): o nome da medida, os chips dos horizontes 1d · 7d
· 14d · 1m · 3m · 1a e o gráfico de linha da evolução. O horizonte é de cada
gráfico: o escolhido fica lembrado por medida na sessão do browser
(equipa-guiao.js:horizonteDaMedida, equipa-guiao.js:mudarHorizonte), e
abre no 7d. O chip escolhido leva o aria-pressed e diz-se pela frente — a
letra no --accent-text, a borda no --accent e o peso a 700 —, que é o que o
escurecimento forçado do Samsung Internet deixa ver. O gráfico é um SVG
escrito no guião, sem o graficos.js da app, mas lê-se como os dela (ver «Um
gráfico lê-se com o dedo»): a leitura no canto de cima, por cima do desenho,
com o lugar sempre reservado por um molde com todas as leituras; a guia
vertical e o ponto no desenho; o gesto horizontal (a caixa com
touch-action:pan-y, para a rolagem vertical continuar); as setas no
teclado; e a leitura nasce no valor de agora e volta a ele quando o dedo
larga (equipa-guiao.js:pintarSerie, equipa-guiao.js:ligarLeitura). A escala é a
dos valores da série, para uma mudança pequena se ver
(equipa-guiao.js:escalaDaSerie, KAN-563): o eixo começa no 0 e acaba num topo
redondo, e quando a série varia menos de um quarto do maior valor aproxima-se
dela, com o começo e o passo redondos; aí fica só a linha, sem a mancha, que
media a partir do 0. Os três números do eixo são sempre verdadeiros e
diferentes. O tecto só entra no desenho (a linha tracejada a vermelho, com o
valor na legenda) quando o maior valor chega a 70 % dele, o mesmo limiar do
âmbar dos quadrados; longe dele, o quadrado já diz a percentagem. A legenda diz
se cada ponto é o pico do intervalo (os tectos) ou o valor no fim dele (o
resto). Os estados:
a roda do mesmo tamanho enquanto lê, «Ainda sem dados.» sem amostras, e o
erro com o Tentar outra vez; quando a série começa a meio do horizonte, a
nota «Sem dados antes de <dia>» — o gráfico não inventa o que não se mediu.
O 1d é as últimas 24 horas: começa ontem à hora em ponto de agora (às
12:00, se agora são 12:17) e acaba no valor de agora; o 7d começa da mesma
maneira, sete dias antes. A hora em ponto faz o primeiro ponto ser a amostra
dessa hora, e o eixo nunca diz uma hora que nenhum ponto tem
(worker/src/lib/consumo-serie.js:serieDe, o alinhado em HORIZONTES). O
começo do eixo diz o dia: «ontem 12:00» no 1d, «18/11 12:00» no 7d; até 3
meses, o dia e o mês; no 1a, o dia com o ano (equipa-guiao.js:comecoDoEixo).
No 1d e no 7d, cada meia-noite na hora de quem vê é uma linha vertical
tracejada na cor da frente das linhas secundárias (var(--line2), 3 3), por
baixo da linha da série — como a passagem do ano nos gráficos da app —, com o
dia novo pequeno, no --muted, numa faixa de 14px por cima do desenho, ao lado
direito da linha: «25/11» no 1d, só «25» no 7d, que são sete rótulos e a
384 px não cabem com o mês (equipa-guiao.js:meiasNoites). Um rótulo que
passava da borda direita vai para o lado esquerdo da linha, e um que ainda
assim tocava no anterior esconde-se, ficando a linha (equipa-guiao.js:arrumarDias).
Do 14d para cima cada ponto já é 6 horas ou mais e o eixo diz o dia: sem
linhas. A leitura de cada hora diz o dia e a hora (24/11 22:00), por isso o
dedo nunca confunde ontem com hoje.
Os pontos vêm da rota GET /api/equipa/operacao/serie (a guarda da Operação,
quem vê a infraestrutura), que junta as amostras por hora (1d, 7d), por 6 h
(14d), por dia (1m, 3m) ou por semana (1a) e acaba no valor de agora
(worker/src/lib/consumo-serie.js:serieDe). As amostras grava-as a vigia de
hora a hora, uma por hora e num só INSERT, cada fonte a falhar sozinha, e
apaga-as aos 400 dias (worker/src/lib/consumo-serie.js:amostraDaVigia); o
passado só se reconstrói para as contas, pelas datas da D1
(worker/src/lib/consumo-serie.js:preencherPassado). As consultas mais pesadas
são uma lista, e ficam sem gráfico.

Fora de produção, a Operação do back office (master e admin) mostra as
sessões de teste abertas (equipa-guiao.js:verSessoesTeste): cada browser onde
uma ligação do /test foi aberta e ainda tem sessão, agrupado pela conta do
Discord que a pediu e, dentro dela, por conta de teste: uma secção que abre e
fecha por conta, fechada à partida, com quantas sessões tem e quando abriu a
mais recente, e aberta com «Terminar as sessões», «Apagar a conta» e uma
linha por sessão (quando abriu, quando expira, o browser), que fica aberta
quando a lista se volta a pintar (equipa-guiao.js:contaDeTesteHtml). Cada
browser fica com uma sessão só: a ligação do /test, a troca no seletor, a
conta extra e o apagar com passagem à seguinte terminam a sessão que o browser
trazia (teste.js:largarSessoesDoBrowser), e as pré-visualizações de ligações
(o Discord, o WhatsApp, os motores de busca) não entram nem limpam nada
(teste.js:eRoboDeLigacoes).
Lêem-se das chaves sess: do KV, só as das contas de teste vivas com a época
certa (sessoes-teste.js:sessoesDeTeste); as sessões trazem a conta, a época,
a hora e o browser nos metadados da chave (worker/src/auth.js:createSession), e o token
nunca sai do servidor — o back office vê um id tirado dele
(sessoes-teste.js:idDaSessao). Terminar uma sessão apaga-a e não pergunta
(sessoes-teste.js:terminarSessao); terminar as de uma pessoa ou todas sobe o
sess_epoch das contas, que ficam com os dados (sessoes-teste.js:terminarSessoesDe);
apagar leva as contas como o /test limpar (sessoes-teste.js:apagarContasDe).
Tudo o que não é terminar uma sessão pergunta antes
(equipa-guiao.js:sessoesTeste), e cada ação fica no rasto.

O dev.rendorium.com não tem página pública nenhuma (worker/src/teste.js:portaDoDev).
Sem a sessão de uma conta de teste — a que uma ligação do /test deixa no
browser — nem o passe do aparelho (abaixo), qualquer caminho responde um 404
seco (worker/src/teste.js:naoEncontrado): «Não encontrado» em texto simples,
sem marca, sem dizer que é o ambiente de testes, sem cache, com os cabeçalhos
de segurança de sempre. Sem passe, a entrada e o criar conta não existem lá, e
uma conta normal do dev também leva o 404. Passam sem sessão a própria ligação
(/t/entrar) e o que a página dela pede quando a ligação está mal (o CSS, as
duas letras e o ícone — teste.js:SEM_SESSAO), as interações do Discord, o
/versao.json que o deploy confirma, o /.well-known/assetlinks.json que o
Android lê (abaixo), a página do browser da entrada com o Google na APK (a
/entrar/google, o script dela, o /estilos.css, o GET /api/auth/config e o POST
/api/auth/google/app, que só grava a entrada; a troca pela sessão fica atrás da
porta) e o back office, com a entrada da equipa pelo Discord, como sempre.
Fecha-se com o ENV_NAME «dev» e a PORTA_DEV «fechada» juntos (o
[env.dev.vars] do wrangler.toml; teste.js:portaFechada): a produção e o
percurso ficam abertos. Para os ficheiros da app também ficarem atrás da
porta, no dev todos passam pelo worker (o run_worker_first do
[env.dev.assets]), ao preço de uma invocação por ficheiro; a conferência da
sessão fica lembrada 30 segundos por isolado (teste.js:temSessaoDeTeste).

A ligação do /test é /t/entrar?c=<código>, e mais nada à vista: a validade
(10 minutos), as bandeiras (dados de exemplo, conta extra, limpar), o id, o
email e o nome do dev no Discord vão cifrados e autenticados com AES-GCM,
numa chave feita da TESTE_CHAVE (teste.js:cifrarLigacao). Um código mexido ou
de outra chave não decifra e é recusado (teste.js:decifrarLigacao). Abre uma
vez: a primeira abertura marca o hash do código no KV até ao fim da
validade, e as seguintes são recusadas (teste.js:rotaTeste). O 302 vai para
«/?entrou=1» só com o cookie da sessão; o token nunca vai no endereço. É a
única forma: uma ligação sem o código é inválida (teste.js:lerLigacao).

A ligação do /test deixa também, ao lado da sessão, o passe do aparelho: o
cookie gi_passe_dev (HttpOnly, Secure, SameSite=Lax, 30 dias), que abre a porta
do dev a esse aparelho com a sessão de uma conta de teste, com a de uma conta
normal ou sem sessão nenhuma (teste.js:passeNovo, teste.js:temPasse). O «Sair»
apaga a sessão e deixa o passe: o aparelho continua a ver o ecrã de entrada do
dev, e lá entra-se com o Google, numa conta só do dev, ou com uma conta criada
lá. O passe é assinado com a TESTE_CHAVE (numa chave derivada só para ele) e
não se guarda no servidor: a porta confere-o com um HMAC na memória, antes da
sessão, sem ler o KV (teste.js:passeValido); um passe falso, de outra chave,
mexido ou expirado não passa, e o passe só conta no cookie. Só nasce numa
ligação válida e só no dev fechado; rodar a TESTE_CHAVE tira-o a todos os
aparelhos.

A APK de dev abre as ligações do /test direto na app, e não no browser: sem
elas o WebView dela nunca teria a sessão e via só o 404. O intent-filter (VIEW
e BROWSABLE, https, dev.rendorium.com, o caminho exato /t/entrar, com
autoVerify) vive só no flavor dev (android/app/src/dev/AndroidManifest.xml, que
o manifest merger junta à MainActivity de main); a app de produção não declara
nada. A MainActivity carrega a ligação em vez do início (onCreate) ou por cima
do que estiver aberto (onNewIntent, por ser singleTask), mas só um ACTION_VIEW
https do HOST do flavor, sem porta nem utilizador e com o caminho exatamente
/t/entrar, e refaz o URL a partir do HOST com a query tal como veio. Abre-se
uma vez só: recriar a activity não a repete, voltar pelos recentes também não,
e o histórico do WebView limpa-se na página a que a ligação leva, para o
«voltar» sair da app em vez de regressar à sessão de antes. O Android 12+ só
entrega a ligação à app depois de ler, sem cookies, o
/.well-known/assetlinks.json do domínio e encontrar lá o pacote
(pt.gestorimobiliario.app.dev) e a impressão SHA-256 do certificado que assina o
APK; sem isso abre-a no browser, e o 10 e o 11 perguntam com que app. Quem tira a
impressão é o deploy do dev, do APK acabado de compilar (o keytool, que só vê a
assinatura v1, e o apksigner do SDK do runner, que vê as v2/v3 — com minSdk 29
o AGP já não põe a v1), e escreve-a em web/assetlinks-dev.json, fora do git. O
worker serve esse ficheiro no caminho que o Android pede, só no dev
(worker/src/teste.js:assetLinksDoDev), como application/json e com cinco
minutos de cache; sem ele, o 404 seco da porta, sem cache, para o Android não
guardar a falta. Uma falha a tirar a impressão não impede a app de sair: o
deploy avisa no resumo e o caminho fica em 404 até ao deploy seguinte.

No sentido contrário, da APK para o back office: com a app do back office
instalada, a APK abre-a em vez de carregar o back office no WebView
(MainActivity.abrirNaAppDaEquipa, APK 33.0). Só na página principal, só no
host da equipa e só vinda de outro host: dentro do back office aberto no
WebView, as idas ficam lá. Há PWA quando uma app que não é browser declara o
host da equipa (vista pelo `<queries>` do manifesto, com o `hostEquipa` do
flavor). Os caminhos são três, por esta ordem:
1. Só no Android 12+: o intent sem pacote, que o Android só lança na app
   aprovada para o domínio.
2. A PWA que o Samsung Internet instalou (APK 34.0): abre-se pelo nome, com o
   endereço, ou pelo ícone, sem ele. Só abre se o Android disser que quem
   iniciou a instalação foi o Samsung Internet, com o certificado conferido
   (MainActivity.abrirNaPwaDoSamsung).
3. O browser dono da PWA, verificado pelo certificado.

Fora disso, o que a PWA declara só escolhe entre os dois browsers
verificados. Na APK de dev, cada ida deixa uma linha de diagnóstico, que a
pílula do Lab lê ao abrir (cloud/qa.js:qaPintarDiagnostico). A linha diz o
host, as apps que o declaram, quem as instalou e o que se fez, e nunca o
endereço. Nada sai do telemóvel. A APK de produção não a guarda.

Quando a ida abriu a app da equipa, o menu não diz nada: correu bem, e a
linha inteira eram oito linhas por baixo do «Back office» (KAN-537-3). Só
quando não abriu aparece uma frase curta, «Back office: abriu no browser.»
ou «Back office: ficou na APK.» (cloud/qa.js:qaResumoDoDiagnostico), com o
«Ver os detalhes», que abre a linha inteira sem fechar o menu, para a
copiar (cloud/qa.js:qaDiagAlternar). O botão esconde-se pela caixa que o
contém, e não pelo `hidden` dele: o estilo dos botões do menu ganharia ao
`hidden`.

A caixa dos pedidos (lib/caixa-pedidos.js) abre com «À espera de nós» e depois
«À espera da pessoa», em cada grupo primeiro o que espera há mais tempo. A última
palavra decide de quem é a vez: a nota interna não conta. Passado 1 dia útil em
Lisboa sem a primeira resposta, o tempo fica a vermelho e a linha di-lo por
palavras. «Meus» e «Sem dono» ligam-se e desligam-se por cima de «Por tratar» e
de «Todos». As listas dos erros não têm grupos nem filtro de dono.

Cada tipo de pedido tem os seus cargos (KAN-505, lib/papeis.js:DAS_PESSOAS): a
ajuda é do suporte, as sugestões são do admin, os pedidos sobre os dados são dos
dois, e o master vê tudo. Um pedido confere-se com o lib/papeis.js:vePedido e uma
lista com o lib/papeis.js:sqlDosPedidos; nenhuma leitura ou escrita olha só para
a categoria. A lista de quem não vê a ajuda chama-se «Sugestões e dados
pessoais» e não fala em ver a conta.

Um erro de produção visto no dev (KAN-507, lib/erros-de-producao.js) leva a marca
«Produção», e os do dev a marca «Dev»: só na lista que junta os dois. O estado
que se pede mostra-se logo, com «À espera da produção» e quem pediu.

Em produção, um pedido com cartão diz em que ponto ele está (KAN-504), por baixo
do título: o ponto a negrito, o número do cartão e uma frase que diz se já se
pode responder. Num pedido concluído a frase sai. Uma coluna fixa nova do quadro
precisa de palavras em lib/cartoes-da-equipa.js:PONTOS (um teste confere).

Pedidos iguais juntam-se em «O mesmo problema» (KAN-531). O principal mostra os que lhe estão juntos, e «Enviar a todos»
confirma quem recebe antes de enviar. Juntar não mexe no que a pessoa vê.

Ao lado de um pedido estão o email confirmado ou por confirmar, «Ver a pessoa» e os erros dos 7 dias antes (KAN-524).
Quem não vê os erros lê a mensagem sem ligação.

Uma resposta-tipo leva campos entre parênteses retos (KAN-520): [nome], [pedido], [versao] e [eu]. Um campo por trocar
fica à vista, lê-se por baixo da caixa, e o servidor não deixa enviar.

Um pedido sobre os dados pessoais (KAN-525) não tem «Aceitar» nem «Recusar». Tem a data-limite, que fica a vermelho a 7
dias ou menos, e uma faixa por cima da lista que leva ao filtro «Dados pessoais». Quando a pessoa o reabre, o prazo passa
a um mês a contar desse dia e pode prorrogar-se outra vez (lib/pedidos-de-dados.js:reabrirPrazo); quando é a equipa a
reabrir, o prazo antigo fica. O back office diz quando foi o primeiro pedido.

A espera de um pedido conta desde a primeira mensagem da pessoa ainda sem resposta (KAN-532,
lib/caixa-pedidos.js:sqlEsperaDesde): num pedido novo, desde que nasceu; num que a pessoa reabriu, desde a mensagem com
que o reabriu. Uma nota interna e o aviso de que demora mais não são resposta.

Os emails dos pedidos mandam responder na app, em Definições → Ajuda e sugestões (KAN-534). Quem responde ao email chega
ao suporte, e isso só o rodapé diz.

O cartão de um pedido aceite nasce sem o nome, o email nem os contactos da pessoa (KAN-594, lib/kanban.js:cartaoDoPedido).
Os scripts que o Claude corre também não os mostram (KAN-596): leem-nos só para os tapar no texto, e a função de leitura
de cada script tira-os da linha (lib/tapar.js:semAutor). Uma consulta nova com texto de uma pessoa pede também o
`SQL_DO_AUTOR`, e uma coluna nova de texto livre entra na `TEXTO_LIVRE`.

O back office tem a secção «Avisos» (KAN-513, equipa-avisos.js), no fundo da barra, por cima de «A tua chave de acesso».
O primeiro cartão é o aparelho que se tem na mão: liga, desliga, ou diz o que falta (instalar no iPhone, a permissão
bloqueada, o segredo por criar). Só aparece um botão quando ele serve. Cada tipo de aviso tem dois interruptores, um para
o aparelho e outro para o email, e cada pessoa vê só os tipos que o cargo dela recebe. Um aviso leva o tipo e o número
curto, e mais nada: o que a pessoa escreveu lê-se no back office, depois de entrar. As chaves são os segredos
VAPID_CHAVES e VAPID_CHAVES_DEV, feitos com o scripts/gerar-vapid.mjs; trocá-las obriga cada pessoa a abrir os «Avisos»
uma vez. O aviso de um deploy que falhou assina-se com a TESTE_CHAVE.

O que se apaga na app fica com `deleted = 1`, e o conteúdo sai da base aos 30 dias, no cron de cada dia (KAN-595,
lib/esvaziar-apagados.js:esvaziarApagados). Uma tabela nova em que a app marque `deleted` entra na lista `ESVAZIAR`.
Apagar outra vez o que já está apagado não muda a data.

## O servidor MCP e a página /assistentes

### O que o servidor responde

- `POST https://rendorium.com/mcp` (e o mesmo caminho em qualquer host, antes do reencaminhamento da raiz para a app). Só POST: o GET e o DELETE dão 405 com `Allow: POST`. Respostas sempre em JSON (nunca SSE), sem cache, vestidas pelo `harden`.
- As duas eras: o `initialize` devolve a versão pedida (2025-03-26, 2025-06-18 ou 2025-11-25; outra leva 2025-11-25) sem `Mcp-Session-Id`; o `notifications/initialized` dá 202. Um pedido com o `_meta` de 2026-07-28 confere o `MCP-Protocol-Version`, o `Mcp-Method` e, no `tools/call`, o `Mcp-Name` (também em `=?base64?…?=`) contra o corpo: o que não bate é 400 `-32020`; uma versão que não servimos é 400 `-32022` com a lista. Um método que não existe é `-32601`: 404 na era nova, 200 na antiga.
- O corpo até 16 KB (413), um pedido de cada vez (um lote é 400), um `Origin` de outro site é 403 (passam os do Claude, do ChatGPT, do próprio site e o `localhost` do Inspector; sem `Origin` também, que é como chegam os servidores dos assistentes). Passado o teto do contador em memória, 429 com `Retry-After: 10`.
- Uma ferramenta por calculadora, cada uma a chamar o `GUIA.calculadora.calcular` do guia: hoje só a `atualizar_renda`. Nomes em português, sem acentos, em `snake_case`; o título e as quatro anotações sempre (`readOnlyHint` verdadeiro); esquema de entrada fechado (`additionalProperties: false`). O ano e o coeficiente da descrição saem da própria calculadora (`mcp.js:coeficienteDoGuia`).
- A resposta leva, no texto e nos dados: o valor, a nota do guia, «É uma estimativa; confirma com o contrato e com as fontes oficiais.», as quatro fontes do Diário da República, a ligação para o guia e «Criar conta no Rendorium» com o URL. Nunca o que veio do modelo, ids internos, carimbos de hora nem ordens ao modelo. Uma entrada que não é a renda dá `isError` com uma frase fixa nossa.
- Passado o ano do coeficiente sem o guia ter o seguinte, a ferramenta não dá a conta velha: diz que o coeficiente novo ainda não está lá e manda confirmar no Diário da República.
- O registo do Worker leva uma linha por pedido, `mcp <método> <ferramenta> <resultado> <cliente>`, e mais nada.

### A escrita dos guias e da montra
- Cada guia é uma página de entrada: cada sigla vem por extenso na primeira vez que aparece nele, também no «Em resumo» (`testes/textos-guias.test.js`).
- Um termo da lei fica, com a explicação colada na primeira vez («em mora, isto é, em atraso»).
- Uma proposta de lei diz primeiro a consequência («não é lei, e valem as regras deste guia»), depois o que o Parlamento já votou e o que falta. «Generalidade» e «especialidade» só aparecem explicadas.
- Um campo do Anexo F diz-se pelo nome da coluna do impresso e pelo número que se escreve (4001, 4501, 5001).
- O IMI do T2 Paranhos das maquetes tem as prestações da app: três, em maio, agosto e novembro (`landing.js:IMI_DO_T2`). O ecrã do IRS conta as duas que cabem nos dez meses.
- A marca é masculina: «o Rendorium», também no texto das imagens.

### A página /assistentes

- Uma página pública como os guias (`worker/src/assistentes.js`): o cabeçalho, o fecho e o rodapé dos guias, importados do `guia-vista.js`; o CSS deles; sem JavaScript; CSP_ESTRITA; `FAQPage` e o caminho nos dados estruturados, só na raiz.
- Diz o endereço do servidor (fora da raiz, o do próprio host: no dev, `https://dev.rendorium.com/mcp`), o botão «Adicionar ao Claude» (a ligação `claude.ai/customize/connectors?modal=add-custom-connector&…` com o nome e o endereço), o que a calculadora faz (com o ano, o coeficiente e o nome da ferramenta lidos do servidor), o que se envia e o que não se guarda (com a ligação ao ponto 13 da Política, `#assistentes`), que o ChatGPT vem depois, e a parte técnica.
- Os rodapés da montra, dos guias e dos documentos ligam a ela («A calculadora no Claude»), e está no mapa do sítio. Na página, o MCP e o NRAU vêm por extenso na primeira vez; o «OAuth» fica, porque é o nome que a janela do Claude mostra nos campos.

### As páginas legais

- A `/termos` e a `/privacidade` são escritas no servidor (`legal-vista.js:textoDoDocumento`) a partir do `web/legal.js`, que o worker importa como módulo de efeito (o ficheiro põe o `LEGAL` no `window`, ou no `globalThis` fora do browser). Leem-se inteiras sem JavaScript. O `/paginas/documento.js` continua servido para as páginas antigas em cache.
- Os Termos têm a «Última alteração» com o que mudou, como a Política (`legal.js:topo`). Serve só para o que explica melhor sem mudar direitos, deveres, dados nem prazos. Qualquer outra mudança sobe a versão, que volta a pedir a aceitação e manda o email.
- Uma sigla ou um termo jurídico leva a explicação ao lado, na primeira vez.

## A app em serviços
Cada separador da barra lateral é um serviço com manifesto próprio, e as
Definições são a base. O catálogo vive em servicos.js:SERVICOS — por
serviço, o id (o do separador), o nome, os ficheiros que o compõem, os
kinds de registo que possui, o que requer (sem Imóveis não há Contratos) e
o que usa quando está ligado. O espelho no servidor é
worker/src/lib/servicos.js:SERVICOS, e um teste compara os dois
(testes/servicos.test.js). A Declaração requer os Contratos e os Movimentos:
cada linha do 4.1 e do 4.2 é um contrato com as rendas dele, e sem eles o
quadro ficava vazio e as rendas iam a «sem contrato» (servicos.js:SERVICOS, o
espelho worker/src/lib/servicos.js:SERVICOS).

A base nunca nomeia um serviço: despacha pelo registo. Ao carregar, cada
serviço diz o que tem (servicos.js:registarServico) — a vista do separador,
o que pinta depois do render (a lista dos movimentos, as rendas dos grupos,
as miniaturas), o crachá do menu, o handler do toque longo do seu prefixo e
as opções que acrescenta ao menu de outro (lpExtras: «Novo contrato» no
menu de um imóvel vem dos Contratos), e a análise (quantos filtros próprios
estão ativos, e como se limpam). O render pede a vista ao registo
(vistas.js:render, servicos.js:vistaDoSeparador), a gaveta esconde os
separadores desligados (navegacao.js:buildNav,
acessos.js:separadoresEscondidos), o toque longo entrega o data-lp ao
serviço dono (componentes.js:lpMenu, servicos.js:lpDe). O registo guarda
NOMES de funções e resolve-os na hora: a camada da nuvem embrulha vDashboard,
vTransactions e lpMenu por reatribuição, e um registo por referência prendia
a versão de antes.

Ligado ou desligado é por utilizador, e decide-o o suporte no back office
(worker/src/equipa-api.js:rotasEquipaApi, a ficha do utilizador): o servidor guarda os
desligados (user_services, migração 0015; ausência = ligado), devolve-os em
GET /api/state, não manda os registos dos kinds desligados e recusa escritas
neles com 403 e a frase «O serviço X está desligado nesta conta.» — a mesma
que o cliente mostra (servicos.js:hintServicoDesligado). Desligar um serviço
desliga os que o requerem (servicos.js:fechoDesligados), sempre, dos dois
lados. No cliente a lista fica no aparelho (gi_servicos_off), para o
arranque a saber antes de o servidor responder; o separador some, go recusa
com um toast (navegacao.js:go), um endereço guardado não se restaura
(web/cloud/nucleo.js:restorePage), e chegar a um separador desligado por um
atalho antigo pinta um ecrã que diz o nome e quem liga, sem juízo
(servicos.js:servicoDesligadoHtml). Quem não tem conta tem ligado tudo o
que o ambiente tem (servicos.js:servicoLigado).

Desligar um serviço desliga-o também no servidor, nas rotas que são só dele
(worker/src/lib/servicos.js:servicoDesligado): com o Calendário desligado,
criar ou trocar a ligação do calendário e mudar o que ela leva dão o 403 dos
serviços desligados, e a ligação que já existia responde o 404 de uma ligação
que não existe; ver e remover a ligação continuam. Desligar não apaga a
ligação: ligado outra vez, a mesma volta a servir. Com os Créditos desligados
(ou os Imóveis, de que eles precisam), a leitura da FINE dá o mesmo 403, antes
de ler o PDF e sem gastar leituras.

Um serviço pode ainda não ter chegado a produção: com soDev no catálogo
(servicos.js:SERVICOS; hoje nenhum — a Declaração, o fisco, saiu dele a
2026-11-12) está desligado para
toda a gente em produção, e existe em dev (servicos.js:servicoForaDoAmbiente).
O servicos.js:servicoLigado pergunta-o além da lista dos desligados, e a
barra esconde-o pelo acessos.js:separadoresEscondidos; ligá-lo no back
office não o traz. Produção é CW.ambiente==='producao'
(cloud/guia.js:CW.ambiente), que é o valor até o servidor responder — o lado
seguro. Quando a resposta muda o ambiente, o cloud/guia.js refaz a barra e
repinta (sai do separador se ele ficou de fora), e quem recarregou numa
página que só existe em dev volta a ela (web/cloud/nucleo.js:restorePage),
que o arranque não repôs por ainda não a saber ligada. Sem a camada da
nuvem (os testes da base) não há ambiente a dizer, e nada fica de fora.

O interruptor, no back office, é o cartão «Serviços» na ficha de um
utilizador, em Pessoas, para quem fala com as pessoas (o suporte e o master).
Por baixo estão duas rotas (worker/src/equipa-api.js:servicosDaConta monta a
resposta): GET /api/equipa/pessoas/:id/servicos devolve {servicos: [{id,
nome, ligado, requer}]}, um por serviço do catálogo e pela ordem dele; PUT
/api/equipa/pessoas/:id/servicos/:servico com {ligado: true} ou {ligado:
false} grava e devolve a mesma lista. Desligar desliga também os que dependem
desse (Imóveis leva Contratos, Visitas, Colaboradores, Créditos e a
Declaração); ligar exige
os requeridos ligados — senão 400, com a frase que diz o que ligar primeiro —
e os dependentes ligam-se um a um. Uma conta que não existe dá 404, um serviço
fora do catálogo 400, um papel que não vê pessoas 403. Cada mudança fica no
rasto (conta.servico.ligar ou conta.servico.desligar, com o feito ou o falhou
a seguir), e nada se apaga: ao ligar outra vez, volta tudo.

Há uma janela entre o suporte desligar um serviço e o estado seguinte
chegar à app (até três minutos, mais se houver uma janela aberta): o que se
escrever nesse serviço nessa janela — ou offline, antes — chega ao servidor
e volta com 403 e o id do serviço (rotas/sync.js). O cliente não insiste nem
finge falta de rede: o registo sai da base local, o serviço fica desligado
já no aparelho, e diz-se a razão certa
(web/cloud/nucleo.js:recusaPorServico — o 403 de serviço é outro caminho que
não o das permissões num imóvel de colaboração); de uma remoção recusada
diz-se que não foi apagada, e o registo volta com o estado em que o serviço
religar. As chaves de um serviço
desligado ficam congeladas (web/cloud/nucleo.js:chaveCongelada): nem sobem
nem se apagam por diferença — o estado do servidor manda, e traz tudo de
volta ao religar. Pela mesma razão, o que deriva registos de outros
(planeados.js:syncAllContractRecs, planeados.js:syncAllLoanRecs,
web/app/anexos.js:cleanFiles) não corre com o serviço de origem desligado: um
planeado de renda sem o contrato à vista não é um órfão.

Todo o código continua a ser carregado pelo index.html, ligado ou não: a
SHELL offline é uma só, e a nuvem precisa das funções no carregamento para
as embrulhar — um <script> condicional partia isso e o offline. O
interruptor é o registo, não o carregamento. É por isso que um serviço tem
de ser autónomo de duas maneiras: carrega e rende só com a base e com o que
requer (o arnês prova-o: testes/arnes.js:carregarServico carrega só isso, e
cada folha tem o seu teste servico-*.test.js), e não rebenta quando outro
está desligado — as chamadas cruzadas passam por servicos.js:servicoLigado
(esconder o botão) ou servicos.js:chamarServico (o toast). Um nome de
web/app nunca se guarda com typeof, porque está sempre carregado: os do
prazos.js e do planeados.js (pzOposicao, recDepoisDaVenda) chamam-se direto, e
o typeof fica para o que vem da nuvem (o testes/correcao-servicos.test.js,
«um idioma de guarda», prende-o). Um verificador
lê os ficheiros de cada serviço e aponta as chamadas a outro serviço sem
guarda (.unlazy/servicos/verificar.mjs, a bandeira --servico).

A base distingue um separador desligado de um que não carregou: um nome do
registo que não resolve — um ficheiro que falhou, uma const que não ficou em
window — pinta «não carregou», com o Recarregar, e relata-se uma vez
(servicos.js:vistaNaoCarregouHtml); «desligado» é só o que o suporte
desligou. E um ecrã que depende de um serviço desligado di-lo com a mesma
frase em todo o lado (servicos.js:fraseServicoDesligado).

O que um serviço oferece vive nos ficheiros dele, mesmo quando outro o
mostra: a Amortização é dos Créditos (creditos.js:amortModal) e abre-se sem
os Movimentos — só pagar uma prestação os pede —, e o modelo e o escritor do
PDF do contrato são dos Contratos (contrato-pdf.js:generateContractPdf). A
base diz-se pelo nome, e não «o que sobra» dos serviços: os prazos, o sino, a
importação do Splitwise e as contas das hipotecas são da base por decisão
(testes/arnes.js:BASE, e o grupo «a base» de sw.js:APP).

A pasta web/cloud/ é a segunda camada, e não só a nuvem: o que junta os
ficheiros dela é a ordem — carregam depois do arranque, precisam do CW que o
nucleo.js cria e embrulham a base e os serviços por reatribuição
(index.html:<script src="cloud/nucleo.js">, e a nota por cima). Uns falam com
o servidor (nucleo, anexos, utilizadores, partilha, colaboradores, ajuda,
entrada, novidades); o painel, os filtros, a seleção e o guia estão lá pela
ordem de carregamento.

## Os tickets de QA

Fora de produção há uma pílula «Lab», com o frasco (icones.js:ic, 'frasco'),
que quem testa arrasta para onde estorvar menos. O menu começa pela secção
«Tickets», com o título (cloud/qa.js:qaHtmlMenu, .qa-menu-titulo), «Novo ticket» e
«Ver tickets»; um traço separa-a dos «Modelos de dados» (cloud/modelos.js:mdlAbrir),
e outro separa as idas à montra, à app e ao back office. Chama-se Lab porque já
não serve só para os tickets (KAN-167).

Quando a versão aberta é mais antiga do que a publicada, a janela dos tickets e
a de um ticket dizem-no em cima, numa faixa (cloud/qa.js:qaHtmlVersao,
.qa-versao), com «Atualizar» (KAN-571): os passos do «O que testar» são os da
versão nova. A pergunta ao /versao.json vai com cada carregamento da lista
(cloud/qa.js:qaVerVersao), porque a app só a faz ao arrancar.

**Os modelos de dados** (KAN-167). São cenários prontos a carregar na conta de
teste em que se está. Os de base vêm do código (app/modelos-cenarios.js:MODELOS_CENARIOS),
geram as datas ao construir, a partir de hoje, e nascem a cada pessoa na
primeira vez; os que o Claude cria para um ticket (scripts/modelos.mjs criar
--cenario <id> --para <KAN-N>) vão para quem o escreveu; os gravados da conta
(«Guardar como modelo novo») guardam as datas como estavam. São da pessoa do
Discord e não da conta (worker/src/rotas/modelos.js:donoDaConta): sobrevivem a
trocar de conta de teste e à limpeza do dev. Cada linha tem a pega (só na ordem
personalizada e sem pesquisa), o nome, a linha do que permite testar, «Usar» e o
⋯ com «Renomear» e, fora dos de base, «Remover» com o Anular. As linhas não têm
selos da origem: a descrição diz o que o modelo permite testar e, num gravado,
quando foi gravado ou atualizado. Por cima da lista há a pesquisa pelo nome
(cloud/modelos.js:mdlFiltrados): filtra enquanto se escreve, sem olhar a acentos
nem a maiúsculas, com as palavras em qualquer ordem, e combina com a ordem
escolhida; sem resultados, diz «Nenhum modelo com esse nome.». O modelo atual é
o último usado ou gravado nesta conta, que o aparelho lembra por conta
(cloud/modelos.js:mdlAtualId), e vê-se pela borda e pelo visto na cor de
destaque, nunca por um selo. Com ele, o rodapé tem «Atualizar «Nome»», que
pergunta e grava os dados de agora da conta nesse modelo
(worker/src/rotas/modelos.js:atualizarModelo): o modelo fica com o id, o nome e
o lugar. Atualizar um cenário, de base ou de um ticket, torna-o um modelo
gravado com o mesmo nome, e o cenário de base volta a nascer no fim da lista.
Remover o atual esquece-o. No back office e nas páginas não há atual. A ordem é a personalizada (guardada no servidor),
por nome ou por criação; o arrasto é o das fotos do imóvel. «Usar» só existe numa
conta de teste: confirma com o que se perde e substitui os dados da conta numa
transação só, nunca numa conta normal nem em produção; no back office e nas
páginas públicas a janela só organiza. No back office a janela fala com
/api/equipa/lab/modelos (worker/src/rotas/modelos.js:LAB_DA_EQUIPA), e nunca
com /api/equipa/modelos, que é das respostas-tipo dos pedidos: o Lab nesse
caminho deixou a produção sem abrir nenhum pedido (KAN-186). Quando um ticket precisa de dados que
nenhum modelo tem, o Claude escreve o cenário e cria-o para quem o pediu.

**O email por confirmar** (KAN-537). Para testar o ecrã «Confirma o teu email»
sem esperar 7 dias, há o modelo de dados de base «Email por confirmar»
(app/modelos-cenarios.js:MODELOS_CENARIOS), e não um botão da pílula. Um cenário
pode pedir, além dos dados, um estado da conta (conta: emailPorConfirmarHa, de 0
a 30 dias, e pedePalavraPasse); este traz os dados do «Vazio» e o email por
confirmar há 8 dias. O «Usar» é o de sempre, «Substituir os dados?», com uma
frase a mais («A conta fica também com o email por confirmar há 8 dias e abre no
ecrã «Confirma o teu email».») e o campo «Palavra-passe» com «Opcional»
(cloud/modelos.js:mdlUsar); a palavra-passe confere-se com a regra da entrada e
vai só no pedido. O servidor (worker/src/rotas/modelos.js:usarModelo) prepara o
estado pelo teste.js:emailPorConfirmar (recua o created_at, apaga o
email_verified_at e, com a palavra-passe, grava o hash) e junta-o ao lote que
troca os dados: ou fica tudo, ou nada. Com a palavra-passe, o ecrã mostra também
«Mudar a palavra-passe». A app recarrega e abre no ecrã. Sai-se dele como
sempre: confirmando o email, ou com outra conta de teste. Só fora de produção, só
numa conta de teste com dono, e só num modelo de cenário: um modelo gravado leva
só os dados. Nenhuma palavra-passe fica num modelo (qa_modelos): o cenário guarda
só o id, e «Atualizar» e «Guardar como modelo novo» leem os dados, nunca a conta.

A pílula abre «Novo ticket» e «Ver tickets». A pílula é uma vista
do kanban da equipa: «Ver tickets» mostra todos os cartões que não estão em
Produção, de todos os tipos e venham de onde vierem — os dos tickets de QA,
os criados à mão no quadro, os que a skill ticket cria —, nas colunas e com a
prioridade deles, e o que se faz num lado vê-se no outro, porque os dados são
os mesmos. Um cartão que chega a Produção sai da pílula, e um removido no
kanban também. Os cartões dos pedidos das pessoas aparecem só com a chave e o
título (ver mais abaixo). Os tickets de QA ficam na D1 do ambiente e quem
programa trata-os pelo kanban, como os outros cartões (scripts/kanban.mjs e a
skill ticket). Cada ticket tem o seu cartão e está sempre na coluna dele: o
status é o id da coluna (A fazer, como nasce e como volta ao reabrir; Auto
Tests, quando quem programa pega nele; Human Tests, resolvido e à espera de
quem testa; Staging, aceite e a ir no próximo promove; Adiado, aceite mas a
ficar no dev; Produção, para onde o promove o leva; Para depois; e as que o
master criar).
Mover o cartão no kanban move o ticket (o gatilho kanban_qa_coluna da
migração 0029), e mover o ticket move o cartão
(worker/src/lib/kanban.js:passosDaSincronizacao). O ticket e o cartão também
saem e voltam juntos: remover um remove o outro, e cada Anular repõe os dois
(worker/src/lib/kanban.js:cartaoSaiComOTicket, worker/src/lib/kanban.js:ticketSaiComOCartao).
Em produção nada disto existe: nem a pílula (cloud/qa.js:qaDeveExistir pede
um CW.ambiente que não seja 'producao', e sessão) nem as rotas
(worker/src/rotas/qa.js:rotasQa responde 404 sem env.ENV_NAME, antes de ler o
corpo).

A pílula vive no body, fora do #view, e aparece no render que traz o ambiente
do servidor (cloud/qa.js:qaSincronizar). É a pega de pontos, o inseto
(icones.js:ic, 'inseto'), «Tickets» e o número por concluir — todos os que a
lista mostra, os de Produção de fora (cloud/qa.js:qaHtmlPilula,
cloud/qa.js:qaRotuloDoBotao, cloud/qa.js:qaColunaPorConcluir) —, em --loan para não se confundir com o cobalto das
ações, com o contorno na cor da frente para o escurecimento forçado. A pega
fica do lado da borda onde a pílula encostou: à esquerda à esquerda, e à
direita depois do número, com o enchimento curto do lado dela (o order de
.qa-pilula[data-lado="dir"] .qa-pega; no HTML continua primeiro). O data-lado
só muda ao largar (cloud/qa.js:qaArrastoFim), nas setas (cloud/qa.js:qaTecla)
e no reencaixe (cloud/qa.js:qaPor): a meio do arrasto a pega não foge de
debaixo do dedo. A troca é de uma vez, no primeiro fotograma do encaixe que já
leva a pílula (cloud/qa.js:qaDeslizar), sem movimento próprio: o olho segue a
pílula a andar. Na
primeira vez, a etiqueta «Arrasta para mudar de sítio» fica ao lado até ao
primeiro arrasto ou à primeira seta neste aparelho
(cloud/qa.js:qaMarcarArrastado). Fica por cima do conteúdo, da barra de baixo
e do tutorial (z 60); com uma janela aberta sobe acima dela (z 71), para se
escrever um ticket sobre o que está à frente, e fica acima do rodapé dela,
para nunca tapar os botões (cloud/qa.js:qaLimites, e qaJanelaMudou reencaixa
quando uma janela abre ou fecha); volta para baixo enquanto uma janela do
próprio QA está aberta (cloud/qa.js:qaMarcarJanela, a classe .qa-janela). O
aviso fica sempre por cima.

Arrasta-se com o rato, o dedo e a caneta (cloud/qa.js:qaPousar). Até 10px é um
toque e o clique abre o menu; daí em diante é um arrasto, e o clique a seguir
engole-se (cloud/qa.js:qaEngoleClique). Ao largar cola à borda esquerda ou
direita mais perto, à altura do largar, presa a uma altura útil que acaba
acima da barra de baixo e da barra da seleção e que, no computador, começa à
esquerda a seguir à barra lateral (cloud/qa.js:qaEncaixe, qaLimites). Guarda-se
no aparelho como lado e fração da altura útil (cloud/qa.js:qaGuardarPosicao),
o que a mantém no sítio ao rodar o telemóvel ou encolher a janela. As setas
fazem o mesmo sem rato (cloud/qa.js:qaTecla). O arrasto não anima (é
manipulação direta); o encaixe anima o transform no --medio, ou no --lento
quando atravessa o ecrã, e de uma vez sem movimento (cloud/qa.js:qaDeslizar).

A pílula aparece em todo o lado fora de produção: na app, no back office e
nas páginas públicas que o worker escreve (a montra e o guia). Nas páginas
públicas entra pela camada das páginas (equipa-qa.js:pilulaDasPaginas, com o
/paginas/qa.js e o /paginas/qa.css de equipa-qa.js:recursoDoQaDasPaginas): o
mesmo cloud/qa.js, a falar com as /api/qa pelo cookie da sessão da conta,
e só quando a página tem essa sessão (no dev.rendorium.com, a de uma conta de
teste). A montra da raiz nunca a leva. O menu depende do sítio
(cloud/qa.js:qaLugar): na app, «Novo ticket», «Ver tickets», «Ver a montra»
e «Back office»; nas páginas públicas, «Voltar à app» no lugar de «Ver a
montra»; no back office, os dois primeiros e, quando a sessão de teste de
quem lá está abre a app, também «Ver a montra» e «Voltar à app» (o worker
diz-o nos dados da pílula, QA_EQUIPA.app, com a porta do dev para o /;
sem ela o menu fica só com os tickets, para não oferecer um botão que dá
404), sem «Back office». «Ver a montra», «Voltar à
app» e «Back office» abrem no mesmo separador — na APK de dev, no mesmo
WebView, que leva o cookie e não tem barra de endereços. A exceção é o «Back
office» com a app do back office instalada (a PWA «Rendorium Equipa DEV»): o
303 do /equipa para o host da equipa abre-a. No browser é o browser que o
decide, numa navegação deste separador com o toque (cloud/qa.js:qaBackOffice);
no sentido contrário, o «Voltar à app» do back office, num browser de Android,
abre a app instalada com um intent:// para o esquema e o pacote do ambiente
(cloud/qa.js:qaIntentDaApp, KAN-564), e sem ela a app na web;
na APK 33.0+, a MainActivity apanha esse 303 antes de o carregar e entrega-o
à PWA (android/README.md, «O back office: a app instalada dele»). Como o
endereço leva o bilhete de uso único da sessão de teste, só o entrega a um
destino verificado: no Android 12+, a app que o Android aprovou para o domínio
(FLAG_ACTIVITY_REQUIRE_NON_BROWSER com FLAG_ACTIVITY_REQUIRE_DEFAULT); depois,
na APK 34.0+, a PWA que o Samsung Internet instalou, aberta pelo nome só
quando o Android confirma que foi ele a instalá-la; senão, o
browser que criou a PWA (o Chrome ou o Samsung Internet, com o certificado
conferido pelo SHA-256), que a abre ele. Sem PWA, no Android 10 e 11, ou sem
destino verificado, o back office abre no WebView, como antes. No dev, o «Back
office» entra sem o /entrar: uma página do back office sem sessão de equipa,
aberta com a sessão de uma conta de teste, abre uma sessão de equipa em nome
de quem pediu a ligação do /test, com os cargos que o Discord lhe dá nesse
momento, e fica na auditoria como entrada; sem cargo, com o Discord em baixo
ou vinda de outro site fica a página de entrada, e a API do back office pede
sempre o cookie da equipa (worker/src/equipa.js:entrarPelaSessaoDeTeste).
Entre a app de teste e o back office não há barreira: no dev, o «Sair» fecha
a sessão de equipa e, quando a sessão de teste abre a app, leva a ela (o
/api/equipa/sair responde depois:'/' e o worker/src/equipa-guiao.js:sair
segue-o); voltar ao back office abre logo outra sessão de equipa pela de
teste.

O menu é o menu de ações da casa (data-menu="acoes"). Abri-lo guarda o ecrã
de agora (cloud/qa.js:qaMenuAbriu): o contexto do ticket é o de quando se
tocou na pílula. O contexto (cloud/qa.js:qaContexto) leva o separador, a
página, a ficha aberta (a de uma hipoteca leva os dois ids, o imóvel e o
crédito: cloud/qa.js:qaFichaDe), o título da janela de cima, o endereço, o
caminho da página (ecra.caminho, o location.pathname: é por ele que o «Ir para
a página» sabe o sítio), a versão, o ambiente, o tamanho do ecrã, o tema, o
browser, o ponteiro, o fim do rasto e a hora; o que não se sabe fica de fora.
Lê-se escrito para pessoas em «O que vai junto» e no ticket aberto
(cloud/qa.js:qaHtmlContexto).

Um ticket de QA tem «Ir para a página» a seguir à captura, com o estilo dos
botões do rodapé (44px) e, ao lado, para onde leva (cloud/qa.js:qaHtmlIr,
cloud/qa.js:qaOndeLeva). O sítio lê-se do contexto
(cloud/qa.js:qaDestinoDoContexto): /equipa é o back office, com a secção (o
hash: #pedidos/<id>, #kanban/KAN-N); a raiz é a app; o resto é uma página
pública, com a âncora. Um ticket de antes do ecra.caminho deduz-se da página
que a camada escreveu («Back office › …» no back office, «/guias/… · título»
nas páginas: equipa-qa.js:FIM_DA_CAMADA, equipa-qa.js:FIM_DAS_PAGINAS) e, na
app, do separador. Do contexto só entra no endereço um caminho de cá (uma
barra só, os caracteres de um caminho) e um hash com os caracteres de um
endereço; o resto cai. Sem sítio que se saiba, ou a que se chegue daqui (do
back office, a app e as páginas só quando a app abre de lá: QA_EQUIPA.app,
como as idas do menu), não há botão (cloud/qa.js:qaDestinoDaqui). Tocar fecha
as janelas (na app pelo componentes.js:fecharTodas, que pergunta se há o que
guardar) e vai (cloud/qa.js:qaIrParaPagina): na app, ao separador
(navegacao.js:go; um separador desligado recusa-se lá), à página das
Definições (navegacao.js:goSet) e à ficha de leitura do registo, pelo
«Editar» guardado (cloud/qa.js:qaAbrirFichaDoTicket); uma ficha que já não
existe nesta conta fica no separador, com o aviso «A ficha do imóvel já não
existe nesta conta: ficaste em Imóveis.» (cloud/qa.js:qaIrNaApp). Fora da app,
vai pelo endereço, no mesmo separador do browser (cloud/qa.js:qaNavegar): a
app no / (sem prometer o ecrã: «Abre a app: o ecrã procura-se lá.»), a página
pelo caminho, o back office com a secção. Já lá estando, só as janelas
fecham. A app continua sem ligações profundas: de fora dela não se abre um
ecrã.

O novo ticket (cloud/qa.js:qaNovoTicket) pede a descrição (obrigatória), a
gravidade (bloqueia, incomoda, detalhe, ou nenhuma) e uma captura de ecrã,
escolhida ou colada com Ctrl+V e encolhida no cliente
(cloud/qa.js:qaEncolherImagem). A gravidade vira a prioridade do cartão
(worker/src/lib/kanban.js:prioridadeDaGravidade: bloqueia é Mais alta,
incomoda Alta, detalhe Baixa, nenhuma Média), e daí em diante quem manda é a
prioridade do cartão, que se muda no kanban. Enviar é o POST e depois o PUT
da captura; se só a captura falha, a janela fica aberta e o botão passa a
«Enviar a imagem», sem repetir o ticket (cloud/qa.js:qaEnviar). A lista
(cloud/qa.js:qaVerTickets) tem uma secção por coluna do kanban, pela ordem do
quadro (as colunas vêm com a lista; cloud/qa.js:qaColunasDe): «A fazer»
sempre, em grupos pela prioridade do cartão, com os nomes do kanban (Mais
alta, Alta, Média, Baixa, Mais baixa), e em cada grupo do mais recente para o
mais antigo (cloud/qa.js:qaSeccoes, qaHtmlGrupos; a API dá a mesma ordem), e
as outras só quando têm itens — as por resolver pela mesma ordem numa lista
só, as resolvidas (Human Tests e as de fim: Staging e Adiado) do resolvido há
menos tempo para trás. Produção não vem: o servidor não a manda. O número da
pílula é o tamanho da lista, todos os que não estão em Produção. Cada linha
tem o selo da prioridade como o do quadro — o ícone e a palavra na cor dela,
na letra e no contorno, sem fundo, e nenhum na Média (cloud/qa.js:qaSelo,
estilos.css:.qa-prio) —, o tipo quando não é um Erro (Tarefa, História…:
cloud/qa.js:qaNomeDoTipo), a chave do cartão, o sinal da captura, quem e
quando, e o título do cartão. Tocar abre o item para ler, com o selo da
coluna (cloud/qa.js:qaSeloEstado: Auto Tests em --loan, Human Tests e as de
fim em --in, as outras neutras), o da prioridade, a chave do cartão (KAN-N),
o título e a descrição do cartão e a resolução (ou a «Resolução anterior» de
um reaberto); um ticket de QA traz também a captura e o contexto. Um cartão
que não veio de um ticket abre com o tipo e a chave («Erro KAN-N», «Tarefa
KAN-N»), com quem o criou no kanban no lugar do autor, sem captura nem
contexto (cloud/qa.js:qaTemTicket, cloud/qa.js:qaTituloDaJanela).
O cartão de um pedido de uma pessoa (pedido: true) é só a chave e o título: na
linha, «Pedido», a chave e o título, sem prioridade nem quem nem quando; a
janela, «Pedido KAN-N», tem a coluna, a chave, o título e a frase de que o
texto se lê no back office, nos Pedidos, sem comentários e só com «Fechar»
(cloud/qa.js:qaEPedido, cloud/qa.js:qaHtmlTopo, cloud/qa.js:qaRodapeTicket).
A pílula abre-se com as contas de teste do /test do Discord, e o texto que a
pessoa escreveu na Ajuda não é delas.
As secções e cada grupo de prioridade de A fazer abrem e
fecham como as secções da gaveta (cloud/qa.js:qaHtmlDobra, cloud/qa.js:qaDobrar):
o título é um botão da largura toda, de 44px, com o nome, quantos tem e a
seta, aria-expanded e aria-controls; tocar troca a classe .fechada no nó vivo,
sem repintar, e a altura anda por grid-template-rows de 1fr a 0fr
(estilos.css:.qa-dobra-corpo), com o visibility a tirar as linhas do Tab só
no fim do fecho. O estado é do aparelho (cloud/qa.js:QA_LS_DOBRAS), só com as
secções que se tocaram; sem nada guardado, ou estragado, tudo nasce aberto
— também Staging e Adiado, que são de fim mas não estão concluídas — menos o
Para depois, que nasce recolhido (cloud/qa.js:QA_DOBRAS_FECHADAS,
cloud/qa.js:qaDobraAberta). Com o armazenamento vedado, o toque vale nesta
sessão (cloud/qa.js:qaDobrasAqui). A lista que o servidor repinta
(cloud/qa.js:qaPintarLista) nasce já no estado guardado, sem transição.
«Remover» só existe num ticket de QA, leva o cartão com ele e não pergunta:
o aviso traz o Anular, que repõe os dois (cloud/qa.js:qaRemover). Num cartão
sem ticket não há «Remover»: remover um cartão é do master, no kanban.
«Mover» passa o item (o ticket e o cartão) a outra coluna, logo no ecrã e
reposto se o servidor recusar (cloud/qa.js:qaMover, cloud/qa.js:qaPassarDeColuna,
cloud/qa.js:qaColunaNoEcra); Produção não está no menu, porque quem leva para
lá é o promove (cloud/qa.js:qaHtmlMover).
Em Human Tests o item está à espera de um sim ou de um não, e as três
decisões de quem testa vêm em vez do «Mover», a seguir ao «Remover»
(cloud/qa.js:qaRodapeTicket, cloud/qa.js:qaHtmlDecisoes): «Recusar» devolve o
ticket a A fazer pelo reabrir, e a resolução fica como «Resolução anterior»
(cloud/qa.js:qaRecusar); «Adiar a produção» passa-o a Adiado, resolvido mas a
ficar no dev (cloud/qa.js:qaAdiarProducao); «Enviar para produção», o
primário, passa-o a Staging, e vai no próximo promove
(cloud/qa.js:qaEnviarProducao). Todas mudam o ticket logo no ecrã e
repõem-no se o servidor recusar, como o «Mover». A caixa das decisões
desfaz-se (display:contents) e os quatro dobram numa linha só: ficam lado a
lado quando cabem e, quando não, o «Enviar para produção» desce para a linha
dele, da largura toda, com o «Remover» (do tamanho dele), o «Recusar» e o
«Adiar a produção» na de cima (estilos.css:.qa-decisoes) — no computador a
janela já não os leva aos quatro numa linha. No telemóvel (até 520px) os
botões têm menos enchimento de lado e o «Enviar para produção» vai sempre
para a linha dele; entre 341px e 420px o «Remover» é só o caixote, com o
nome para o leitor de ecrã e um alvo de 48px. Em Adiado o primário é «Enviar para produção», que o
leva a Staging, com o «Mover» ao lado; «Reabrir» devolve um ticket de outra
coluna de fim a A fazer (cloud/qa.js:qaReabrir); nas outras colunas há
«Mover» e «Fechar».

Qualquer item leva comentários, e são os do cartão no kanban
(kanban_comentarios): a mesma conversa na pílula, no back office e no
quadro, sem tabela nova. A janela do item pede-os à parte, só para ele
(cloud/qa.js:qaCarregarComentarios; a lista não os traz), e mostra-os do
mais antigo para o mais recente, com quem, quando e o texto com as mudanças
de linha (cloud/qa.js:qaHtmlComentarios); por baixo, o campo «Comentário»,
obrigatório, com o erro junto dele, e «Comentar» (cloud/qa.js:qaHtmlComentar).
Um comentário meu, já guardado, tem «Remover» à direita da linha de quem e
quando, na cor do perigo e sem fundo (o escuro forçado do Samsung Internet
mexe nos fundos, não na frente), com o alvo do dedo de 44px por um ::after,
sem a linha crescer (cloud/qa.js:qaHtmlListaComentarios); os dos outros e o
que ainda vai a caminho não o têm. Remover não tem Anular, por isso pergunta
antes, numa janela por cima do ticket: «Remover o comentário?», «O comentário
sai do ticket e não volta.» («do cartão», num cartão sem ticket), «Cancelar» e
«Remover» na cor do perigo, o mesmo texto do kanban
(cloud/qa.js:qaRemoverComentario). O «Remover» da pergunta tira-o logo da
conversa, faz o pedido e, aceite, diz «Comentário removido.» e pede a conversa
outra vez; recusado, o comentário volta ao sítio e o aviso diz porquê
(cloud/qa.js:qaConfirmarRemoverComentario). Editar não há.
Comentar um ticket de QA passa-o a A fazer, a fila de quem programa: é o sinal
de que há o que responder. Auto Tests só o marca quem pega no ticket, por isso
um ticket que já está na fila (A fazer ou Auto Tests) fica onde está
(worker/src/lib/kanban.js:colunaDoComentarioQa). Num Erro sem ticket o
comentário é o do kanban: em Human Tests devolve-o a A fazer (recusar é
comentar o que está mal), e noutra coluna fica onde está
(cloud/qa.js:qaColunaDepoisDoComentario). Como o
«Mover», é logo no ecrã — o comentário aparece «a enviar…», o campo
esvazia-se e o item muda de coluna, quando muda — e, se o servidor
recusar, o ticket volta à coluna de antes, o texto volta ao campo e o erro
diz porquê junto dele (cloud/qa.js:qaComentar). Quando o ticket muda, a
janela troca o de cima, os comentários e o rodapé e deixa o campo onde está,
com o que lá estiver escrito (cloud/qa.js:qaRepintarTicket).

Quem escreveu um ticket numa conta de teste é a conta do Discord que pediu a
ligação do /test, e não a conta de teste: a ligação leva o nome do Discord
cifrado dentro do código (teste.js:ligacaoTeste), abri-la guarda-o no KV
(teste.js:chaveNomeDev), e criar o ticket
copia o id (users.test_owner) e o nome para o próprio ticket
(worker/src/teste.js:discordDoAutor), porque o /test limpar apaga as
contas de teste. Quando a ligação não trouxe o nome (as do bot de produção
antes de o saberem pôr), pergunta-se ao Discord com o token do bot e guarda-se
no mesmo sítio por 30 dias (teste.js:nomeDoDevNoDiscord, lib/bot.js:nomeNoDiscord);
o GET /api/qa ainda põe o nome nos tickets que ficaram só com o id
(worker/src/rotas/qa.js:nomesEmFalta), e o back office das sessões de teste
usa o mesmo. A app mostra «Nome (Discord)», e «Discord <id>» só quando nem o
bot soube responder (cloud/qa.js:qaAutor). Numa conta normal é o nome
da conta, e uma conta normal apagada aparece como «Conta apagada».

No servidor, os tickets de QA vivem na tabela qa_tickets
(migrations/0023_qa_tickets.sql), à parte dos pedidos de ajuda: não são
suporte, não vão ao Discord nem ao back office. Todas as contas do ambiente
veem e mexem em todos; o user_id é só quem escreveu, sem chave estrangeira,
para o ticket sobreviver à conta e à limpeza do dev (os qa_tickets ficam em
.github/workflows/limpar-dev.yml). A descrição vai até 4000 caracteres; o
contexto até 16 KB, cortado pelo rasto mais antigo
(worker/src/rotas/qa.js:contextoParaGuardar); a captura até 3 MB, no R2 em
qa/<id>, e só PNG, JPEG ou WebP pelos próprios bytes
(worker/src/lib/imagens.js:tipoDaImagem), servida com a CSP dos anexos. Trava aos
30 tickets por hora por pessoa. Remover é brando
(worker/src/rotas/qa.js:removerTicket), para o Anular, e leva o cartão com o
mesmo removed_at; o Anular só repõe o cartão que saiu nessa remoção
(worker/src/rotas/qa.js:reporTicket). Do outro lado é igual: o master remove
o cartão de um ticket no kanban e o ticket sai com ele, no mesmo lote, e o
Anular do kanban repõe-no (worker/src/rotas/kanban.js:removerCartao,
worker/src/rotas/kanban.js:reporCartao). Passadas 24 h a linha do ticket
apaga-se de vez com a captura, de passagem nas rotas
(worker/src/rotas/qa.js:limparRemovidos), e o cartão reposto depois disso
volta como um Erro sem ticket. Reabrir guarda a resolução.

O GET /api/qa não lê os tickets: lê todos os cartões que não estão removidos
nem em Produção (worker/src/lib/kanban.js:KAN_PRODUCAO), de todos os tipos,
com as colunas do kanban, e junta a cada cartão de um ticket de QA vivo o
ticket dele (worker/src/rotas/qa.js:listarTickets). Cada item leva a chave
do cartão, o tipo, a prioridade, a coluna, o título e a descrição do cartão
e, num ticket, o contexto, a captura, o autor e a resolução; sem ticket, o
autor é o relator do cartão (worker/src/rotas/qa.js:itemParaFora). O id é o
do ticket nos de QA — as rotas da captura continuam a usá-lo — e a chave
KAN-N nos outros. As rotas /api/qa/:id aceitam as duas: a chave de um cartão
com o ticket vivo vale o id dele, e a de um cartão sem ticket vai às rotas
do cartão (worker/src/rotas/qa.js:cartaoDaPilula,
worker/src/rotas/qa.js:rotasDoCartao), que movem o cartão para o topo da
coluna com a linha «coluna» no histórico assinada por quem mexeu
(worker/src/lib/kanban.js:passosDoCartaoNaColuna), comentam como o kanban
(worker/src/lib/kanban.js:passosDoComentario), recusam remover e repor com
403 e não têm captura. A chave de um removido, de um pedido ou que não existe
é 404. Um cartão de um pedido de uma pessoa — o que a sincronização criou, com
a origem «pedido» (worker/src/rotas/qa.js:DE_PEDIDO); a etiqueta suporte não
chega, é uma área como as outras — vem só com a
chave, o tipo e o título, para toda a gente, também para quem vê os pedidos
no back office: a descrição é o texto que a pessoa escreveu na Ajuda e nem se
lê da base (o CASE do SELECT), o autor vem vazio, e as rotas não lhe chegam.
O texto vê-se nos Pedidos e no kanban, a quem vê os pedidos. Um ticket sem
cartão nenhum (os de antes do kanban) não está no kanban e por isso não está
na pílula. A ordem do GET é a das colunas do quadro, com as de fim no fim;
nas por resolver pela prioridade e do mais recente; em Human Tests e nas de
fim do resolvido há menos tempo.

Um comentário entra por POST /api/qa/:id/comentarios {texto}, na conta e no
back office (worker/src/rotas/qa.js:comentarTicket): aparado, de 1 a 4000
caracteres, travado aos 60 por hora por pessoa. Numa transação só, o ticket
passa a A fazer (fica, se já está na fila), o cartão nasce se o ticket ainda não o tinha e vai com
ele, com a linha «coluna» do histórico assinada por quem comentou, e o
comentário fica no cartão (worker/src/lib/kanban.js:passosDoComentarioQa).
Quem assina é a pessoa do Discord quando a há — a da sessão de equipa, ou a
que pediu o /test numa conta de teste —, com o id do Discord, como o kanban
assina os comentários de quem lá escreve: a mesma pessoa muda e remove os
seus no quadro; numa conta normal, a conta
(worker/src/rotas/qa.js:autorDoComentario). Com o cartão removido do kanban
(um que saiu antes de o ticket sair com ele), o comentário não teria onde
ficar: 409, e o ticket fica onde está. O GET
/api/qa/:id/comentarios dá os do cartão, sem os removidos, até 500
(worker/src/rotas/qa.js:lerComentarios). DELETE
/api/qa/:id/comentarios/:comentario remove um comentário, na conta, nas
páginas públicas e no back office (e pela chave KAN-N num cartão sem ticket),
só a quem o escreveu — o mesmo autor que o assinou
(worker/src/rotas/qa.js:autorDoComentario) — e só um comentário vivo deste
cartão: o de outra pessoa é 403 («Só quem escreveu o comentário o pode
remover.»), o de outro ticket, um já removido ou um id sem forma são 404
(«Esse comentário já não existe neste ticket.»). É brando (removed_at), como
no kanban, e a linha do rasto vai no mesmo lote, presa ao comentário ainda
vivo (audit_log, 'kanban.comentario.remover', a mesma ação do kanban, com o
papel de quem remove e «(pílula)» no detalhe): dois pedidos ao mesmo tempo
escrevem uma linha só (worker/src/rotas/qa.js:removerComentario). A coluna do
cartão e do ticket não muda. Os anexos que vieram com o comentário saem com
ele: da conversa (worker/src/rotas/qa.js:conversaDoCartao) e do endereço deles
(worker/src/rotas/qa.js:servirAnexoDaPilula, 404).

No back office do dev (/equipa) há a mesma pílula, com as mesmas funções, e é o
próprio cloud/qa.js que corre lá: o worker serve um /equipa/qa.js que junta,
numa função só, a camada do worker/src/equipa-qa.js (CAMADA_QA: as janelas,
o aviso com o Anular, o menu, a dobra, o api() e o despacho das ações
data-click), o app/icones.js, o app/formato.js e o cloud/qa.js, lidos dos
assets tal e qual (worker/src/equipa-qa.js:montarGuiaoDoQa). Os nomes ficam
dentro da função — o guião do back office tem um esc e um ic com outras
assinaturas — e para o window só vai o CW. As ações correm por uma gramática
pequena, sem eval, e só chamam as funções da tabela QA_ACOES (as qa… do
qa.js e as da camada), com textos, números, this, event, true, false e null
como argumentos — nunca uma propriedade como o this.value: a ação passa o
elemento e a função lê-o (cloud/modelos.js:mdlProcurar). O /equipa/qa.css junta os tokens que faltam ao back
office, os componentes da camada (CSS_QA_EQUIPA, presos às classes do QA) e o
bloco do QA do estilos.css, cortado pelos marcadores
(worker/src/equipa-qa.js:cortarCssDoQa); mudar o desenho da pílula na app
muda-o nos dois sítios. Todas as regras da pílula vivem dentro do bloco do QA
do estilos.css: o que fica fora não chega ao back office nem às páginas
(testes/quadro-11-30.test.js o confere). Os menus da camada abrem dentro do
que se vê, como os da app (worker/src/equipa-qa.js:qaAjustarMenu): viram-se ou
encolhem em altura e encostam-se ao lado do botão onde cabem.

**Os nomes das colunas são os do kanban.** Tudo o que a pílula mostra que
nomeia uma coluna — as secções, os selos, o «Mover», o «Voltar a …», o botão
da coluna Para depois, as dicas dos comentários, os avisos e as recusas do
servidor — sai do nome que a coluna tem no quadro
(web/cloud/qa.js:qaNomeDaColuna); as ações que não são colunas («Enviar para
produção», «Adiar a produção») têm nome próprio. A janela aberta repinta-se
quando um nome muda (web/cloud/qa.js:qaAssinatura).

**Um cartão com subtarefas** mostra-se na pílula como no quadro: o tipo com o
ícone do quadro na cor dele (web/cloud/qa.js:qaHtmlTipo), o progresso na linha
(web/cloud/qa.js:qaHtmlProgresso: os filhos vivos todos, feitos os que estão
numa coluna de fim) e, na janela, «Neste épico n/m» ou «Subtarefas n/m» com a
barra e os cartões (web/cloud/qa.js:qaHtmlSubtarefas). O servidor manda os
filhos também quando estão em Produção (worker/src/rotas/qa.js:filhosDosCartoes);
esses ficam só para ler. Os pedidos vão às /api/equipa/qa
(worker/src/rotas/qa.js:rotasQaDaEquipa), de toda a equipa seja qual for o
cargo, e o autor é a pessoa da equipa pelo Discord (user_id 'equipa:<id>',
worker/src/rotas/qa.js:autorDaEquipa). O contexto diz a secção do back office
(«Back office › Erros») no lugar do separador. Só no dev: em produção a
página não leva nada disto (worker/src/equipa-vista.js:htmlDoQa) e os dois
recursos e as rotas respondem 404.

Quem programa trata os tickets de QA pelo kanban, como os outros cartões: o
`node scripts/kanban.mjs` (fila, comecar, resolver, reabrir, mover e o anexo,
que traz também a captura do ticket) move o ticket com o cartão, e a skill
ticket (.claude/skills/ticket, na pasta acima do repositório) ensina o fluxo
inteiro, com o contexto, a captura e a gravidade do ticket. O script só fala
com a base e o bucket do dev, ou com a base isolada (--local). Remover não
existe no script: é de quem testa, na app. A nota do resolver entra no
cartão como comentário do Claude, e é essa a resposta: o ticket volta a
Human Tests e os comentários deixam de estar por responder. Quem leva um
cartão de Human Tests a Staging ou a Adiado é quem testa, e a Produção é o
promove (a skill promove).

Os pedidos da Ajuda e os erros apanhados (a tabela tickets, de produção e do
dev) leem-se e fecham-se com `node scripts/ticket.mjs listar | comecar | nota
| publicado | propor | concluir | reabrir`, e a skill ticket junta as fontes
num fluxo só. O script só vai às bases de produção e do
dev, ou à isolada, e recusa qualquer outro alvo antes do wrangler
(scripts/ticket.mjs:confereAlvo); as escritas pedem sempre o alvo
(scripts/ticket.mjs:lerArgumentos), e cada uma deixa a sua linha no rasto do
back office. Só começa um pedido de uma pessoa que a equipa aceitou
(scripts/ticket.mjs:confereComecar), e num pedido nunca responde nem fecha:
grava a resposta proposta, que a equipa envia (scripts/ticket.mjs:sqlPropor).
Fecha só o que está publicado no ambiente do ticket
(scripts/ticket.mjs:publicadoDev, o CI verde no ramo dev;
scripts/ticket.mjs:publicadoProd, o commit, ou a cópia dele por cherry-pick, dentro da etiqueta publicado, que o
deploy de produção move depois de a produção responder): um erro fechado antes
disso reabria-se sozinho na ocorrência seguinte. Uma base sem a 0024 (a
produção até ao «promove») lista na mesma, e lá nenhum pedido se implementa.

**Os passos numerados** (KAN-159). O «O que testar» lê-se como lista numerada: a
descrição, a resolução e os comentários de um item passam por
cloud/qa.js:qaHtmlTexto, que parte o texto em blocos (pelas linhas em branco) e,
num bloco com passos «1. … 2. …» (numa linha só ou em linhas, numerados de
seguida a partir do 1, também «1)»), escreve o começo do bloco («O que testar:»)
num parágrafo e os passos numa lista numerada (.qa-passos), com os números na
cor da frente. Um bloco com menos de dois passos fica como sempre, num parágrafo
com as mudanças de linha. A regra é uma só, worker/src/lib/kanban.js:passosDoTexto:
a pílula, que não importa módulos, tem a cópia cloud/qa.js:qaPassosDoTexto, e o
back office, cujo guião também não importa, tem outra,
worker/src/equipa-kanban.js:kbPassosDoTexto (e escreve o HTML em
worker/src/equipa-kanban.js:kbTextoHtml); o testes/kanban-subtickets.test.js
obriga as três a serem iguais letra a letra.

**As ligações nos textos** (KAN-243: «Porque é que estes tickets não têm link para
a montra»). Nos mesmos textos, nos parágrafos e nos passos, «{texto|/caminho}» é
uma ligação com esse texto para uma página do mesmo endereço (a montra, /montra;
um guia, /guias/…), que abre no mesmo separador, como o «Ver a montra» do menu;
«{texto|https://…}» e um https:// solto (sem a pontuação que o fecha: . , ; : ! ?
» e o parêntese) são ligações para fora, num separador novo e sem o Referer. Nada
mais vira ligação (duas barras, http:, javascript:, uma âncora): o texto continua
escapado, e a ligação é só um <a> com o href escapado. As ligações vão sublinhadas
na cor de destaque, para se distinguirem também no escuro forçado do Samsung. A
regra é uma só, worker/src/lib/kanban.js:ligacoesDoTexto, com as cópias
cloud/qa.js:qaLigacoesDoTexto e worker/src/equipa-kanban.js:kbLigacoesDoTexto,
presas pelo mesmo teste. É assim que o Claude escreve, no «O que testar», cada
página que quem testa tem de abrir (a skill ticket).

**Os subtickets na pílula** (KAN-162). Um subticket (KAN-N-X) é um item como os
outros, com o tipo «Subticket» na linha (cloud/qa.js:qaNomeDoTipo); na lista vem
logo por baixo do pai quando estão na mesma secção, recolhido para dentro e com
um fio do lado (cloud/qa.js:qaFilhosAoPai, .qa-linha-sub). A janela dele diz de
quem é numa linha discreta logo debaixo do cabeçalho: «Subticket do», o selo do
pai (que se toca para o abrir; o alvo do dedo cresce para 44px sem a linha
crescer) e o título do pai, numa linha só, cortado (cloud/qa.js:qaHtmlDoPai,
KAN-163) — nunca um retângulo grande —, e mostra o seu «O que
testar» numerado, os seus comentários e o seu Aceitar. A janela do pai lista os
subtickets, cada um com a coluna (cloud/qa.js:qaHtmlSubtickets); enquanto algum
estiver em Human Tests, o pai não tem as decisões no rodapé — decide-se em cada
subticket e o pai segue-os (cloud/qa.js:qaRodapeTicket) —, só «Mover» e «Fechar».
O GET /api/qa manda, num subticket, o sub e o pai, e num pai a lista dos
subtickets que vieram na mesma leitura (worker/src/rotas/qa.js:comSubtickets).

**A chave num selo** (KAN-163). A chave do cartão (KAN-N, KAN-N-X) vê-se sempre
num selo realçado, no fundo e na letra do realce, na janela, nas linhas da lista
e nos subtickets (.num.qa-cartao, no bloco «tickets de QA» do estilos.css). O
bloco inteiro, passos e subtickets incluídos, vai também para as páginas
públicas e para o back office (equipa-qa.js:montarCssDoQa): a janela de um
ticket vê-se igual nos três sítios, e uma regra dos tickets que fique fora do
bloco não chega lá.

**Os anexos** (KAN-165). No «Novo ticket», além da captura, escolhem-se até dez
anexos: imagens, que se encolhem aqui como a captura, e PDF, Word, Excel,
PowerPoint, texto ou CSV até 10 MB cada (cloud/qa.js:qaJuntarAnexos). Uma imagem
colada com a captura já posta vai para os anexos. A resposta de um ticket tem
«Anexar» ao lado de «Comentar»; só com anexos, o comentário diz «Anexei N
ficheiros.» (worker/src/rotas/qa.js:textoDoComentario). Os anexos são os do cartão no
kanban (kanban_anexos), com a porta e a resposta do kanban
(worker/src/rotas/kanban.js:ficheiroDoPedido, worker/src/rotas/kanban.js:respostaDoAnexo: o tipo lido dos bytes, a
caixa de areia, nosniff, os documentos em attachment); o de uma resposta guarda
o id do comentário (comentario_id, migrations/0034_anexos_dos_comentarios.sql).
Na janela, as imagens são miniaturas que abrem em grande (cloud/qa.js:qaVerAnexo)
e os documentos uma linha com o nome, o tipo e o tamanho, que descarrega
(cloud/qa.js:qaAbrirAnexo); os de cada comentário vêm por baixo dele. Um anexo que
falha deixa a janela aberta, com «Enviar os anexos», e nunca repete o ticket nem
o comentário. O scripts/kanban.mjs fila e ver dizem de que comentário vem cada
anexo.

A janela de um ticket anda pela lista: no cabeçalho há ‹ «k de N» › (botões
de 44px, desligados nas pontas), pela ordem da lista à vista quando a janela
abriu — as secções e os grupos abertos; aberta de uma secção recolhida ou de
dentro de outro ticket, a lista toda —, que fica igual até fechar
(cloud/qa.js:qaNavDaLista). Deslizar o corpo para o lado faz o mesmo, com as
regras do carrossel das fotos: o eixo decide-se aos 10px, vira passado um
quarto da largura ou com um sacudir, o vizinho entra colado e nas pontas
resiste; só com o dedo e a caneta, nunca a partir de campos, menus, de um
toque longo ou do que rola de lado. As setas do teclado trocam sem animação.
Depois de uma decisão que tira o ticket do sítio (Enviar para produção,
Adiar, Recusar, Para depois, mover, reabrir, ou um comentário que o devolve a
A fazer), a janela passa ao que ficou no lugar dele — no último, ao anterior;
sem nenhum, volta à lista —, e o aviso diz a chave do que saiu; com uma
resposta por enviar, a janela fica e diz porquê (cloud/qa.js:qaSeguirDepois).

Passar de ticket não pisca (KAN-245: «Na app, os modais dos tickets fazem muito
flicker»). O que a janela já sabe de cada item (os comentários, os anexos, a
captura e as miniaturas, em object URLs) fica numa guarda
(cloud/qa.js:qaGuardaNova), partilhada pela lista e pelos tickets abertos por
cima dela (cloud/qa.js:qaGuardaPartilhada), com até 12 itens (os mais velhos
saem: cloud/qa.js:qaAparar). O corpo e o vizinho do deslize saem dela
(cloud/qa.js:qaHtmlTicket): voltar a um ticket já visto, ou abri-lo outra vez da
lista, mostra-o logo inteiro, e os comentários pedem-se de novo por trás. Cada
passagem adianta os comentários, a captura e as miniaturas dos dois tickets ao
lado (cloud/qa.js:qaAdiantarVizinhos), para o vizinho entrar igual ao que fica
depois de assentar, e a captura leva a largura e a altura, para o lugar dela não
crescer. No fim da viagem, o corpo passa a ser o próprio nó do vizinho que
entrou (cloud/qa.js:qaTrocarTicket). Durante um gesto há um vizinho por lado,
pintado uma vez: o dedo que volta para trás do zero estaciona-o fora da vista
(cloud/qa.js:qaEstacionarVizinho), em vez de o refazer. Uma caixa que se repinta
com o mesmo HTML não se toca (a assinatura no data-v), e as imagens já
carregadas passam para o HTML novo sem se descodificarem outra vez
(cloud/qa.js:qaPorHtml). Fechar a última janela do QA liberta todos os object
URLs (cloud/qa.js:qaSoltarGuarda). O testes/kan245-janela-sem-piscar.test.js
prende-o.

Em Human Tests há também «Para depois»: o «agora não consigo testar isto».
Em Para depois, um ticket que veio de Human Tests (a última mudança de coluna
no histórico) mostra «Voltar a Human Tests». O servidor só deixa partir da
coluna certa e só para a outra (lib/kanban.js:IDAS_DE_QUEM_TESTA), com a
linha no histórico e no rasto; um subticket em Para depois conta como por
decidir, e o pai fica em Human Tests. O Claude não pega no que está em Para
depois.

Na lista, um subticket tem a linha de um ticket, e os de um pai ficam juntos
debaixo de «Subtickets do KAN-N» com o título do pai: logo a seguir a ele
quando o pai está na secção, senão no lugar do primeiro deles. Cada grupo é
de um pai só. Em A fazer ficam no grupo de prioridade do pai
(cloud/qa.js:qaBlocos).

A fila do scripts/kanban.mjs conta cada coluna como a pílula: um pai virtual
(com subtickets vivos) não conta, contam os subtickets. O cabeçalho diz os pais
à parte («TODO 20, WORKING 0 (20 cartões, contados como na pílula; mais 2 pais
de subtickets, que a pílula não conta: KAN-213, KAN-205)»), e os pais
continuam por extenso na fila, que é por eles que se trata. No --json,
colunas[].cartoes é o número da pílula e colunas[].paisVirtuais as chaves dos
pais, quando os há (scripts/kanban.mjs:contagemDaColuna).

Nos «Modelos de dados», tocar na linha é usar o modelo, com a confirmação de
sempre; a pega e o ⋯ são alvos à parte, por cima, e nunca o usam
(cloud/modelos.js:mdlUsar). Um modelo do IRS traz a situação fiscal do ano
(as definições do IRS): quem o usa fica com ela, e a conjunta de um modelo
não passa ao seguinte.

## O kanban da equipa

As tarefas da equipa vivem num kanban no back office, e só no dev
(dev.rendorium.com/equipa › Kanban): todas, as que vêm da conversa, as dos
tickets de QA e as dos pedidos aceites. Substituiu o board KAN do Jira e
guardou as chaves dele (KAN-N): o contador começa na última do Jira
(migrations/0028_kanban.sql), e os cartões novos continuam a numeração. Em
produção não existe: as rotas respondem 404 sem ENV_NAME, como as do QA
(worker/src/rotas/kanban.js:rotasKanban), a página não carrega o guião nem o
CSS dele, e a barra lateral e a de baixo não têm a secção. A limpeza do dev
não lhe toca.

As colunas são A fazer, Auto Tests, Human Tests, Staging, Adiado, Produção e
Para depois (migrations/0032_staging_adiado.sql) — e o master acrescenta, muda de nome, reordena e remove as que
estão vazias (worker/src/equipa-kanban-janela.js:kbColunas): uma linha por
coluna, com a pega, o nome, os selos e a contagem, e um ⋯ com as ações dela
(Renomear, Marcar de fim, Remover, e Subir e Descer para o teclado); a ordem
muda-se a arrastar pela pega, como as tarefas da app, e grava-se ao largar
(worker/src/equipa-kanban-janela.js:kbColunasGravar). No quadro, o cabeçalho
de cada coluna tem, só para o master, um ⋯ logo a seguir às setas de ordenar
(worker/src/equipa-kanban-filtros.js:kbColunaCabAcoes), do tamanho delas e com
o mesmo alvo de 44px no dedo. Abre as ações da coluna numa janela de opções
(worker/src/equipa-kanban-janela.js:kbColunaMenu no modo do quadro): Mover
para a esquerda e Mover para a direita (no quadro as colunas estão lado a
lado), Renomear e, fora das fixas, Marcar ou Tirar de fim e Remover; o pé diz
Fechar. Feita a ação, a janela fecha, o quadro relê-se e mostra o resultado
com a coluna à vista, e o aviso diz o que se fez
(worker/src/equipa-kanban-janela.js:kbColunaFeitaNoQuadro); a lista
«Colunas» não se abre. Uma recusa do servidor fica na janela. As seis primeiras
são fixas (worker/src/lib/kanban.js:COLUNAS_FIXAS): a automação usa-as, e
mudam de nome mas não saem nem mudam a marca de fim (o servidor recusa-o, e o ⋯
delas não oferece essas ações). Staging, Adiado e Produção são de fim (o
progresso dos épicos, a data de feito): Staging é o que quem testa aceitou e
vai no próximo promove, Adiado o que aceitou mas fica no dev, e Produção o
que o promove já levou — o id dela é o concluido de sempre, e quem a enche é
o promove, depois do deploy de produção. Um
cartão tem a chave, o tipo (Épico, História, Tarefa, Subtarefa ou Erro), o
título, a descrição, a prioridade (de Mais alta a Mais baixa), as etiquetas,
o responsável (uma pessoa da equipa, ou o Claude), o relator, o pai (o
épico, ou a tarefa de uma subtarefa), o prazo, e por baixo as subtarefas, as
ligações (bloqueia, é bloqueado por, relaciona-se com), os anexos (no R2),
os comentários (cada um muda e remove só os seus) e o histórico de
cada mudança. Qualquer papel da equipa vê e mexe; remover um cartão é do
master, e brando, com Anular no aviso; o cartão de um ticket de QA leva o
ticket com ele, e o Anular repõe os dois (ver «Os tickets de QA»). Os
cartões que não estão em Produção são também a lista da pílula «Tickets».

Os anexos de um cartão são uma lista fechada de tipos, cada um reconhecido
pelos próprios bytes e nunca pelo Content-Type nem pelo nome
(worker/src/lib/imagens.js:TIPOS_DOS_ANEXOS,
worker/src/lib/imagens.js:tipoDoFicheiro): imagens PNG, JPEG e WebP, PDF,
Word, Excel e PowerPoint (docx, xlsx e pptx, sem macros nem ActiveX) e texto
ou CSV em UTF-8, sem marcação. HTML, SVG e XML não entram, nem com outro nome
ou outro tipo. Cada anexo vai até 10 MB. O «Adicionar ficheiro» diz por baixo
do botão porque é que um ficheiro não entrou: o tipo, com a lista do que se
aceita, ou o tamanho. As imagens mostram-se em miniatura e abrem no sítio. Os
outros ficheiros são um bloco com o ícone, o nome, o tipo, o tamanho («1,2
MB»), quem o adicionou e quando
(worker/src/equipa-kanban.js:kbFicheiroHtml), e tocar descarrega-os. O
servidor manda-os como ficheiro (attachment), com a extensão do tipo
verdadeiro no nome, em nosniff e com a CSP dos anexos, que traz sandbox
(worker/src/rotas/kanban.js:servirAnexo). O PDF também desce, porque o Chrome
não abre um PDF em caixa de areia.

O quadro lê-se num número fixo de consultas, seja qual for o número de
cartões (worker/src/rotas/kanban.js:lerQuadro), e os filtros — tipo,
etiqueta, responsável («Os meus»), prioridade e épico — aplicam-se no
browser sobre o quadro inteiro (worker/src/equipa-kanban-filtros.js:kbPassa), para
um arrasto com filtros ligados mandar ao servidor a posição certa entre os
cartões escondidos; a pesquisa vai ao servidor, porque procura também na
descrição. Os filtros ficam na sessão. São como os da app: a pesquisa sempre
à vista e o funil, com o número dos ligados, que abre por baixo um painel com
Limpar e Fechar, quantos cartões passam e um seletor por campo, que abre a
lista e aplica logo (worker/src/equipa-kanban-filtros.js:kbFiltrosHtml). O
seletor é um só componente, de uma escolha ou de várias, um botão e uma lista
de botões, nunca o seletor nativo (worker/src/equipa-kanban-filtros.js:kbSelHtml);
é ele que escolhe as etiquetas de um cartão, das que já há no quadro, com
«Nova etiqueta» no fim da lista, como a «Nova categoria» dos movimentos. Cada
coluna ordena-se à parte, pelo botão do cabeçalho
(worker/src/equipa-kanban-filtros.js:kbOrdenar): a ordem do quadro (a de
omissão, a que o arrasto muda), Prioridade, Título, Criação, Última alteração
ou Prazo, guardada no aparelho; a janela tem dois seletores, o «Critério» e
o «Sentido» (com os dois rótulos do critério, e escondido na ordem do
quadro), que aplicam logo e deixam a janela aberta, e trocar de critério
mantém o sentido; o cabeçalho diz
quando a coluna está ordenada, e numa coluna ordenada arrastar muda o cartão
de coluna mas não de lugar dentro dela
(worker/src/equipa-kanban-filtros.js:kbOrdemManual). No computador as colunas estão lado a
lado e a rolagem de lado é do quadro, nunca da página; no telemóvel vê-se
uma coluna de cada vez, com um segmentado das colunas e as contagens por
cima, e passa-se à vizinha a deslizar. O escolhido mostra-se no contorno e na
letra, e não só no fundo, por causa do escuro forçado.

Arrasta-se com o rato e com o dedo (worker/src/equipa-kanban-arrasto.js:kbPousar). No
dedo, pela pega, e não com um toque longo, que disputava a rolagem; tocar na
pega sem arrastar abre o «Mover para…», que lista só as outras colunas e põe
o cartão no topo da escolhida — reordenar na mesma coluna é a arrastar
(worker/src/equipa-kanban.js:kbMoverPara). Quando o lugar onde o cartão vai
cair muda, os cartões à volta deslizam para lhe abrir espaço, e não saltam
(worker/src/equipa-kanban-arrasto.js:kbDeslizar). No telemóvel, levar o cartão
pela pega até à borda do ecrã e mantê-lo lá passa o quadro à coluna do lado,
uma de cada vez, com a borda acesa e uma seta
(worker/src/equipa-kanban-arrasto.js:kbArrBorda). Largar move o
cartão logo; se o servidor recusar, volta ao sítio e o aviso diz porquê
(worker/src/equipa-kanban-arrasto.js:kbMover). O servidor põe-no a meio dos vizinhos
e renumera a coluna de uma vez quando o intervalo fica pequeno
(worker/src/rotas/kanban.js:moverCartao). Mover para outra coluna deixa a
linha no histórico; reordenar na mesma não.

Tocar num cartão é lê-lo, na própria janela de um ticket da pílula do Lab:
a mesma, não uma cópia (KAN-541, 2026-12-17: «deve ser igual aos tickets do
pill»). O kanban pede-a à camada da pílula, que a abre por cima do quadro
(worker/src/equipa-qa.js:qaAbrirCartao, pela ponte window.QA_JANELA;
worker/src/equipa-kanban.js:kbAbrir). Um cartão que a lista da pílula não
traz (os de Produção) abre com o item feito do detalhe do kanban
(worker/src/equipa-kanban.js:kbItemDoDetalhe).
- No telemóvel é a folha de baixo da pílula, com a barra e o arrastar para
  baixo que a fecha (worker/src/equipa-qa.js:qaFolhaPousar). Acima dos
  520px é a janela centrada, com o véu por baixo.
- As setas do cabeçalho passam ao ticket anterior e ao seguinte da lista,
  e o quadro acompanha (worker/src/equipa-kanban.js:kbCartaoNaJanela).
- O endereço passa a #kanban/KAN-N, que abre o cartão de fresco
  (worker/src/equipa-kanban.js:verKanban).

Fechar (o X, o véu, o Esc, arrastar para baixo) devolve o foco ao cartão no
quadro (worker/src/equipa-kanban.js:kbCartaoFechou). O Esc com uma janela do
kanban por cima fecha só essa (worker/src/equipa-qa.js:qaDialogoPorCima).

O que só o kanban faz num cartão vive no ⋯ do cabeçalho da janela, ao lado
das setas (worker/src/equipa-kanban.js:kbMaisDoCartaoHtml): Editar, «Mover
para…», Adicionar subtarefa, as listas Detalhes do cartão, Ligações, Anexos
e Histórico, cada uma no sítio do ⋯ com «Voltar», «Copiar a ligação» e, ao
master, Remover (worker/src/equipa-kanban.js:kbMenuPainel). Os meus
comentários têm «Editar» ao lado do «Remover» da pílula
(worker/src/equipa-kanban.js:kbEditarComentarioHtml). A prioridade lê-se
num selo com o ícone e a palavra, na cor dela, e a Média, a de omissão, não
tem selo (worker/src/equipa-kanban.js:kbPrioridadeHtml). Numa coluna sem
cartão nenhum, o sítio do vazio é o próprio «Adicionar cartão». O formulário
pede o Tipo e o Título, com o asterisco; o resto diz «Opcional» ou dá um
exemplo, e o erro aparece ao lado do campo.

Em Human Tests decide-se: ou se aceita, ou se recusa a explicar o que está
mal. Aceitar tem duas saídas: «Enviar para produção» leva o cartão a
Staging, e ele vai no próximo promove; «Adiar a produção» leva-o a Adiado,
resolvido e testado mas a ficar no dev. Um cartão aberto em Human Tests tem
no pé da janela as decisões da pílula: «Recusar», «Para depois», «Adiar a
produção» e «Enviar para produção», o primário, no fim
(web/cloud/qa.js:qaHtmlDecisoes). Um cartão em Adiado tem só «Enviar para
produção», que o leva a Staging. O pé fica fora do que rola. Um cartão de um
pedido de uma pessoa, que a pílula só mostra para ler, leva no back office
os comentários e a origem por baixo, e no pé o Comentar e as mesmas
decisões, com o Anular no aviso
(worker/src/equipa-kanban.js:kbRodapeDoPedidoHtml,
worker/src/equipa-kanban.js:kbDecidir).
Recusar é comentar: o comentário de uma pessoa num cartão em Human Tests
leva-o ao topo de A fazer, a fila de quem programa, no mesmo lote, com a linha
«coluna» do histórico assinada por quem comentou
(worker/src/lib/kanban.js:colunaDepoisDoComentario), e o aviso diz que o
cartão voltou. Noutra coluna o comentário não move nada, e o do Claude
também não: a nota dele fica com o cartão já em Human Tests. As duas regras
valem para todos os cartões, também os dos pedidos (KAN-137 e KAN-138,
2026-11-16): o cartão de um pedido da produção vai a Human Tests à mão quando
a correção está no dev, e testa-se no quadro como os outros. Decidir e
comentar só mexem no cartão; o pedido decide-se e fecha-se nos Pedidos,
depois do promove, e a sincronização só volta a mover o cartão quando o
estado do pedido muda, nunca para fora de Staging, de Adiado nem de Produção
(as de fim). No Comentar de um cartão de um pedido por decidir em Human
Tests, o exemplo da caixa é o de uma recusa (worker/src/equipa-kanban.js:kbComentarNovo).

As janelas do kanban (as escolhas, os formulários, o ⋯, as colunas) têm o
cabeçalho, o corpo que rola sozinho e o pé com os botões sempre à vista
(worker/src/equipa-kanban-janela.js:kbJanela). Abaixo dos 520px são a folha de
baixo da app: sobem do fundo com a barra no topo e fecham-se a arrastar para
baixo pelo cabeçalho, ou pelo corpo no topo do scroll, com o véu a aclarar
(worker/src/equipa-kanban-janela.js:kbFolhaPousar). Nunca arrancam de um
campo nem do que tem gesto próprio (a pega das colunas, a lista de um
seletor), que se marca com data-gesto. A folha tem dois tamanhos: a natural,
a altura do conteúdo, e a alta, os 93dvh do teto, com o corpo a crescer e o
pé em baixo. Puxada pela barra para cima, a natural cresce colada ao dedo (a
altura, não um transform) até ao teto, e acima dele resiste; numa alta, para
baixo encolhe até à natural, e só daí para baixo desce e fecha
(worker/src/equipa-kanban-janela.js:kbFolhaPosicao). Largada, fica no outro
tamanho passado um terço do caminho entre os dois (no máximo 160px), ou com
um sacudir nesse sentido; um sacudir para baixo numa alta leva-a à natural,
não a fecha (worker/src/equipa-kanban-janela.js:kbFolhaAltaAoLargar). Assenta
numa transição da altura em --medio, com a --curva-entra; sem movimento, não
segue o dedo e salta para o tamanho ao largar; assente, a lista de um seletor
aberta mede-se outra vez para usar o espaço novo
(worker/src/equipa-kanban-janela.js:kbFolhaVolta). Uma folha cuja natural já
enche o teto só resiste. Cada janela abre natural, e a que troca de conteúdo
(o ⋯ para o Editar) volta à natural
(worker/src/equipa-kanban-janela.js:kbFolhaNatural); com o rato, ou acima dos
520px, nada disto existe. Com uma janela aberta, a do kanban ou
a do guião, a página por baixo não rola, nem ao dedo, nem à roda, nem ao
teclado, e ao fechar fica onde estava: a janela tranca-a como a app tranca a
dela, com o html.eq-trava e o body preso no sítio
(worker/src/equipa-guiao.js:travarPagina). O scroll do corpo da janela e o
arrasto da folha continuam a ser dela.

A janela do cartão é a da pílula, com a barra e o arrastar dela
(worker/src/equipa-qa.js:qaFolhaPousar); as janelas do kanban que abrem por
cima (o ⋯ e as listas dele) têm o gesto da folha do kanban, e a página só
se tranca uma vez (worker/src/equipa-kanban-janela.js:kbPaginaDaPilula).

O que se escreve num cartão, ao criar ou ao editar, fica no aparelho até o
servidor o aceitar (worker/src/equipa-kanban-filtros.js:kbRascunhoGuardar),
por pessoa, guardado a cada tecla e a cada escolha, e o quadro mostra-o.
Cada «Novo cartão» — o do cimo, o + da barra, o «Adicionar cartão» de uma
coluna e o «Adicionar subtarefa» — começa vazio, com um rascunho seu
(worker/src/equipa-kanban-filtros.js:kbRascunhoNovoId), e pode haver vários.
Fechar o formulário com alguma coisa escrita (mudar só a coluna não conta),
arrastá-lo para baixo, recarregar a página ou fechar a app deixa o cartão no
quadro, na coluna dele, no topo da lista — onde o servidor o vai pôr —, com
o tracejado na cor da frente, o selo «Por enviar» (letra e contorno) e a
frase «Ainda não foi para o servidor.»
(worker/src/equipa-kanban.js:kbRascunhoCartaoHtml). Não conta no número da
coluna, que é o dos cartões do quadro, e os filtros não o escondem: é teu e
está à espera de ti. Não tem pega nem se arrasta (não existe no servidor):
muda-se de coluna no formulário; o de uma coluna que já não existe fica em A
fazer. Tocar nele reabre o formulário com o rascunho, com a linha que diz de
quando é, o Adicionar e «Descartar rascunho»; o ⋯ dele só descarta. O
Adicionar que o servidor aceita apaga o rascunho, e o cartão real toma-lhe o
lugar no topo da coluna (worker/src/equipa-kanban-filtros.js:kbGuardarCartao);
o que falha — o servidor recusa, ou não há rede, e então a janela diz «Sem
ligação ao servidor. O cartão fica no quadro, por enviar.» — deixa-o. Um
cartão do servidor com alterações tuas por guardar tem no quadro o selo
«Alterações por enviar» (worker/src/equipa-kanban.js:kbCartaoHtml); o
rascunho guarda só o que difere do cartão, e um cartão que outra pessoa mudou
entretanto mostra o que ela mudou nos campos em que não se mexeu. Aberto, o
painel tem a linha «Alterações por enviar» com «Continuar a editar» (o
Editar, com o rascunho) e «Descartar» (worker/src/equipa-kanban.js:kbPainelRascHtml).
Descartar, de onde for, tira-o do quadro na hora e o aviso traz o Anular
(worker/src/equipa-kanban-filtros.js:kbRascunhoDescartarDe). Um rascunho
igual ao que o formulário abre não conta, os que ficam 30 dias sem se mexer
saem do aparelho, e o rascunho único de antes (sem id) passa ao formato novo
na primeira leitura (worker/src/equipa-kanban-filtros.js:kbRascunhosTodos).
Sem armazenamento, o quadro e o formulário funcionam como se não houvesse
rascunhos.

Os tickets criam o seu cartão sozinhos, e movem-no quando mudam de estado
(worker/src/lib/kanban.js:passosDaSincronizacao, a regra única que as rotas
e os scripts correm). Um ticket de QA novo é um
Erro em A fazer, com o texto, a gravidade como prioridade e a etiqueta qa; em
resolução vai para Auto Tests, resolvido para Human Tests (com a nota como
comentário) e reaberto volta a A fazer. Um pedido de uma pessoa aceite no
back office é uma História em A fazer, com as alterações da aceitação; em
resolução vai para Auto Tests, com a resposta proposta para Human Tests (testa-se
antes de a enviar) e concluído para Staging (enviar a resposta é a aceitação, e o
cartão vai no próximo promove; worker/src/lib/kanban.js:colunaDaOrigem). Os erros não criam cartão, nem os tickets de segurança do dev; os
de segurança da produção aceites pelo admin criam (abaixo). Um cartão só
se move sozinho quando o estado da origem muda, e mover um cartão à mão nunca
mexe no ticket; um cartão numa coluna de fim (Staging, Adiado, Produção) só
sai de lá sozinho se o ticket reabrir. Os cartões dos tickets de QA são a exceção: estão sempre na coluna
do ticket, nos dois sentidos (a migração 0029), e um comentário num deles,
no quadro ou na pílula, passa ticket e cartão a A fazer, de qualquer coluna
menos da fila (A fazer e Auto Tests, onde ficam)
(worker/src/rotas/kanban.js:comentar, worker/src/lib/kanban.js:colunaDoComentarioQa);
os outros cartões, os dos pedidos incluídos, só voltam a A fazer a partir de
Human Tests (acima). Os pedidos da produção vivem noutra base: o scripts/kanban.mjs
sincronizar lê-os, só com SELECT, e leva-os ao kanban do dev; no cartão, a
origem diz «Pedido da produção» e liga ao back office da produção. Faz o mesmo
aos tickets de segurança da produção que o admin aceitou
(worker/src/lib/kanban.js:cartaoDaSeguranca): uma Tarefa, Alta, com as etiquetas
seguranca e producao, que traz o limite, as janelas, a resolução proposta por
extenso, quem a aceitou e quando, e o id curto do ticket. Os emails e os IPs da
proposta saem trocados por «[email: ver o ticket]» e «[IP: ver o ticket]»
(worker/src/lib/kanban.js:semDadosPessoais), e o cartão diz onde estão: os dados
de quem bateu no limite ficam na produção. O cartão anda com o ticket (aceite, A
fazer; em resolução, Auto Tests; concluído, Human Tests; reaberto sozinho, A
fazer); um recusado nunca cria cartão, e um recusado que já tinha cartão vai
para Para depois, com um comentário. O scripts/kanban.mjs recusa o comecar, o
resolver e o reabrir destes cartões e diz o comando do scripts/ticket.mjs. Os
tickets de segurança do dev ficam no back office do dev, sem cartão. Os ganchos
correm também na produção, onde não há kanban, e aí não fazem nada; uma falha
deles nunca faz falhar a ação do ticket.

A descrição de um cartão de um pedido é o texto que a pessoa escreveu, e só a
vê quem vê os pedidos (worker/src/rotas/kanban.js:vePedidos — hoje, o suporte e
o master): aos outros, o cartão diz que o texto só se mostra a quem vê os
pedidos, a pesquisa não o procura, o histórico não o mostra e a descrição não
se muda. O título — o assunto — e os comentários são de todos. Na pílula
«Tickets» nem quem vê os pedidos lê o texto: lá o cartão de um pedido é só a
chave e o título (ver «Os tickets de QA»).

O detalhe de um pedido com cartão leva a ele, «Cartão KAN-N»
(worker/src/equipa-guiao.js:detalhePedido). O Claude lê e escreve o kanban com
o scripts/kanban.mjs — listar, ver, criar, editar, mover, comentar, ligar,
importar-jira e sincronizar, e os da fila de trabalho: fila, anexo, comecar,
resolver e reabrir —, no dev e na base isolada do 8788, e nunca escreve na
produção; cada escrita deixa a linha no histórico do cartão e no rasto da
equipa. A fila são os cartões de A fazer e de Auto Tests, por coluna e, em
cada uma, pela prioridade, cada um por extenso, com os bloqueios à cabeça, o
comando que busca os anexos e os comentários por responder (os de pessoas
depois do último do Claude). Os cartões dos tickets de QA tratam-se aqui como
os outros, e o ticket anda com o cartão; os que vêm de um pedido tratam-se
pelo scripts/ticket.mjs: a fila diz o comando, e o comecar, o resolver e o
reabrir recusam-nos com ele. O resolver só leva a Human Tests um cartão de A
fazer ou de Auto Tests, com o commit já publicado no dev
(scripts/ticket.mjs:publicadoDev), e deixa a nota e o que testar como
comentários do Claude. Daí em diante as colunas são de pessoas: quem testa
leva o cartão a Staging ou a Adiado, e o promove leva os de Staging a
Produção depois do deploy (a skill promove, com o scripts/promover.mjs, que
leva para o main só os commits dos cartões em Staging).

**Os subtickets** (KAN-162, as decisões do Martinho, 2026-11-25). Um cartão que
testa várias coisas diferentes parte-se em subtickets: Subtarefas do pai com a
chave dele e «-X» (KAN-126-1, KAN-126-2…), uma por **coisa diferente a testar**
(um teste de vários passos é um subticket só), com o «O que testar» na
descrição. A chave tem lugar no modelo pela coluna sub (o X;
migrations/0033_subtickets.sql) e pelo numero, que num subticket é o do pai e o
X num inteiro negativo, -(N × 1000 + X) (worker/src/lib/kanban.js:numeroDoSubticket):
nunca bate numa chave KAN-N, não sobe o contador, e o
worker/src/lib/kanban.js:chaveDe e o worker/src/lib/kanban.js:numeroDaChave
servem os dois — as rotas, o quadro, a pesquisa pela chave, o endereço
#kanban/KAN-N-X e os scripts procuram pelo numero sem saber que é um subticket.
Quem os cria é o scripts/kanban.mjs (o resolver com --teste repetido, e o
partir); um subticket não muda de tipo nem de pai (worker/src/rotas/kanban.js:editarCartao).

**O pai é virtual** (KAN-171, KAN-174): um cartão com subtickets vivos é o
contentor deles, e a coluna dele é o resultado de todos
(worker/src/lib/kanban.js:colunaDoPai, e a gémea em SQL que as escritas usam):
algum em A fazer ou Auto Tests → A fazer; algum em Human Tests ou noutra coluna
→ Human Tests; algum em Para depois → Para depois; algum em Adiado → Adiado; os
outros em Staging → Staging; todos em Produção → Produção. Cada escrita que mexe
num subticket — o mover e o Aceitar do quadro, o comentário, o remover e o repor,
as mesmas da pílula, e o mover dos scripts — leva no mesmo lote os passos que
põem o pai nessa coluna (worker/src/lib/kanban.js:passosDoPaiSegue). Só segue um
pai que está em A fazer, Human Tests, Para depois, Staging, Adiado ou Produção
(worker/src/lib/kanban.js:COLUNAS_QUE_SEGUEM): em Auto Tests é de quem o está a
resolver, e só o resolver o tira de lá. O resolver de um pai sem --teste leva-o
à coluna que os subtickets mandam depois dele: Human Tests quando algum volta a
testar; com todos já decididos, a do resultado, e diz onde ficou. A mudança vai para o topo da
coluna, com o concluido_at acertado, a linha «coluna» no histórico do pai
assinada pelos Subtickets (worker/src/lib/kanban.js:SUBTICKETS, com o subticket e
quem mexeu, e o back office diz «Seguiu os subtickets: de … para …»:
worker/src/equipa-kanban.js:kbFrase) e a kanban.seguir no rasto. O ticket de QA
do pai vai com ele pelo gatilho kanban_qa_coluna, como num mover.

**O contentor.** Na pílula (web/cloud/qa.js:qaHtmlGrupoDoPai) e no quadro
(worker/src/equipa-kanban.js:kbContentorHtml), os subtickets de cada secção ou
coluna ficam juntos dentro do contentor do pai, e o cabeçalho dele (a chave, o
título e quantos, com 44px, o contorno e a letra na cor da frente) abre o pai. O
pai não é uma linha nem um cartão solto, não conta nas contagens e as setas entre
tickets não passam por ele. No quadro, os subtickets continuam irmãos na lista
(o arrasto não muda), com o contorno desenhado à volta deles.

**O pai não se decide nem se move à mão.** As rotas da pílula (Para depois,
Voltar, Mover, Reabrir) e o mover e o arrasto do quadro respondem «Decide-se em
cada subticket» (worker/src/lib/kanban.js:PAI_VIRTUAL), e o mover do
scripts/kanban.mjs recusa-o para outra coluna que não a do resultado. Só o
Claude (comecar, resolver, reabrir, partir) e o promove mexem nele. O comentário
de uma pessoa no pai fica no pai e devolve a A fazer os subtickets que esperam em
Human Tests, e o pai segue-os (worker/src/lib/kanban.js:passosDoComentarioNoPai):
o comentário chega à fila de quem programa e o pai continua a ser o resultado
dos filhos. Os de Para depois, Staging, Adiado e Produção ficam, e sem nenhum à
espera o comentário fica só no pai.

**A janela do pai** é a da pílula: lista os subtickets à parte das outras
subtarefas, cada um com a coluna (web/cloud/qa.js:qaHtmlSubtickets), e o pé
não tem decisões, porque se decide em cada um (web/cloud/qa.js:qaRodapeTicket;
o item do kanban vem marcado: worker/src/equipa-kanban.js:kbItemDoDetalhe). A
descrição e os comentários com passos saem em lista numerada (.qa-passos).

Um subticket não tem commits seus: o commit diz o KAN-N do pai, e um «KAN-126-1»
numa mensagem conta como o KAN-126 (scripts/promover.mjs:chavesDaMensagem). O
plano não põe os subtickets nos «Em Staging sem commits»
(scripts/promover.mjs:planoDoPromove), e o fechar julga-os pelos commits do pai e
move-os antes dele (scripts/promover.mjs:cmdFechar).

## Os objetivos e os roadmaps

Cada pessoa da equipa tem os seus objetivos no back office (› Objetivos): nenhum, um ou vários, cada um com o seu
título, o que quer atingir e, se quiser, a data para o atingir. Cada objetivo é independente: os seus passos, as
suas ligações, o seu grafo, o seu pedido ao Claude e o seu progresso. «Cada um vê os seus»: só o dono e o master
veem e mexem num objetivo, e a quem não é nenhum dos dois as rotas respondem 404 «Esse objetivo não existe.», antes
de qualquer validação, para não se saber que existe (worker/src/rotas/objetivos.js:objetivoVisivel). O master vê na
lista os de todos, agrupados por pessoa, com os seus primeiro.

Ao contrário do kanban, os objetivos existem nos dois back offices, e os dois mostram os mesmos: os objetivos são de
cada pessoa da equipa, e não de cada ambiente. Vivem numa base só, a da equipa (gestor-imobiliario-equipa, a ligação
EQUIPA_DB), ligada aos dois workers; o que alguém escreve em equipa.rendorium.com aparece em
equipa-dev.rendorium.com, e ao contrário. As rotas não olham para o ENV_NAME e falam com essa base por uma função só
(worker/src/rotas/objetivos.js:baseDosObjetivos); sem a ligação, respondem 503 e não escrevem na base do ambiente. O
rasto (auditar) continua no audit_log do ambiente onde se fez, e o nome de quem escreveu cada passo fica no próprio
passo (a coluna autor_nome), porque a base da equipa não tem rasto. A página carrega o guião dos objetivos nos dois,
e a secção fica no cimo da barra lateral e da gaveta (a barra de baixo não a leva). A limpeza do dev não lhe toca.
Um objetivo é de um id de equipa (lib/equipa-membros.js:idDeEquipa): quem entra pelo Discord tem o mesmo nos dois
back offices, mas um membro convidado à parte em cada um (sem Discord) tem um membro:<id> diferente em cada, e por
isso vê objetivos diferentes em cada.

O roadmap escreve-o o Claude, quando lho pedem: «Pedir o roadmap ao Claude», num objetivo sem passos, com uma nota
opcional («O que o Claude deve saber»). Até ele o escrever, o objetivo diz «À espera do Claude», com a nota e
«Cancelar o pedido». O Claude escreve-o com o scripts/objetivos.mjs (a skill roadmap diz como), na base do objetivo:
passos abrangentes, que são fases e não tarefas; com data-alvo, cada passo tem datas entre hoje e ela, e começa
depois do fim daquilo de que depende. Tudo o que ele escreve passa pelas mesmas regras que um passo escrito à mão
(worker/src/lib/objetivos.js:confereRoadmap). Cada passo expande-se: «Pedir o detalhe ao Claude» divide-o em
subpassos, dentro das datas dele, até quatro níveis. Quem prefere começar sem ele adiciona o primeiro passo à mão, e
isso fecha o pedido que estava aberto (worker/src/rotas/objetivos.js:criarPasso).

O roadmap vê-se em Grafo ou em Lista, uma escolha só para todos os níveis, guardada no aparelho
(worker/src/equipa-objetivos.js:objVista). O grafo é a rede no tempo de um grafo de gestão de projetos
(worker/src/equipa-objetivos-grafo.js:objgLayout): uma caixa por passo, da esquerda para a direita, ligadas por
setas do que depende de quê; com datas, uma régua de meses por cima põe cada caixa no seu tempo, a largura é a
duração, e uma linha marca o dia de hoje; no fim, o nó do objetivo na data-alvo recebe as setas dos passos que nada
segue. Sem datas, as caixas ficam em colunas pela ordem das dependências. Cada caixa diz o título, as datas e o
estado, e é um botão que abre o passo. O grafo aproxima-se e afasta-se com os botões da barra dele ou com a pinça
dentro dele, sem mexer no zoom da página, e cada grafo guarda o seu zoom
(worker/src/equipa-objetivos-grafo.js:objgPintar). Num computador (uma caixa de 900px ou mais), o roadmap inteiro cabe
na largura com o zoom a 100 %, para se ver de relance; no telemóvel desliza-se para o lado. Num roadmap com muitas ligações cruzadas, uma seta pode passar
por baixo de uma caixa.

As etiquetas de um objetivo adicionam-se e removem-se no objetivo aberto, nunca no formulário: nem o de criar nem o de
editar as têm. Por baixo do resumo ficam os selos e, a seguir, «Adicionar etiqueta», que abre ali o campo «Nova
etiqueta» (opcional, placeholder «Ex: divulgação») com o Adicionar, «Já usadas» e o Fechar
(worker/src/equipa-objetivos.js:objEtqEditorHtml). Cada etiqueta grava logo pelo editar do objetivo, sem esperar por um
Guardar: Adicionar ou Enter grava e deixa o campo vazio com o foco nele, e uma de «Já usadas» grava com um toque. As
gravações seguidas vão uma de cada vez, cada uma com a lista de quando sai (worker/src/equipa-objetivos.js:objEtqGravar).
Cada selo do objetivo aberto é um par de botões, cada um com o seu alvo de 44px: o selo leva à lista com essa etiqueta
escolhida no filtro, e o × ao lado remove-a do objetivo, com o aviso «Etiqueta «…» removida.» e o Anular. A recusa do
servidor fica ao lado do campo. As regras são as das etiquetas do kanban (worker/src/lib/objetivos.js:etiquetasValidas):
minúsculas, os espaços a hífen, até 40 caracteres cada e 20 por objetivo, sem caracteres de controlo, por ordem. «Já
usadas» sugere as etiquetas dos objetivos que a pessoa vê, pela regra «cada um vê os seus» (as suas; ao master, as de
todos): vêm na resposta da lista (worker/src/rotas/objetivos.js:listar) e não do kanban, que na produção não existe.

A lista dos objetivos tem a barra das listas da app: a pesquisa sempre à vista, «Pesquisar…», e o funil ao lado, o
mesmo desenho e o mesmo ícone (worker/src/equipa-objetivos.js:objBarraHtml). A pesquisa procura nos títulos, nas
descrições, nas etiquetas e nos títulos e notas dos passos e subpassos, sem acentos nem maiúsculas, com cada palavra
em qualquer um deles e as frases entre aspas inteiras, como a da app. Corre no servidor, na mesma leitura da lista
(?q=, worker/src/lib/objetivos.js:casaPesquisa), para as notas não pesarem na lista; procura só no que a lista mostra.
Vai 280 ms depois da última tecla, ou logo com o Enter, que fecha o teclado. O funil abre um painel que flutua por
baixo da barra (worker/src/equipa-objetivos.js:objFPainelHtml): «Etiquetas», com quantos objetivos têm cada uma, onde
se escolhem várias e ficam os objetivos que têm qualquer uma; «Ordenar por» Data-alvo, Nome, Criação ou Percentagem
feita, e «Ordem» nos dois sentidos, ditos pela ordem («A mais próxima primeiro», «De A a Z», «Os mais antigos
primeiro», «A menor primeiro»). Os objetivos sem data ou sem passos ficam sempre no fim. Tudo se aplica ao mexer; o pé
tem o Limpar, que tira as etiquetas e a pesquisa e deixa a ordem, e o Fechar. Fecha-se também com o Esc e com um
toque fora. Aberto, o painel passa por cima da barra de baixo do telemóvel. O funil fica aceso com o número das
etiquetas escolhidas (a pesquisa, à vista, e a ordem não contam), com a cor da frente e o contorno, que o escuro
forçado não apaga. Por baixo da barra, a fila das etiquetas escolhidas, cada uma com o × para a tirar, o Limpar e
«N de M objetivos». Tocar num selo da lista escolhe ou tira a etiqueta no filtro. O filtro inteiro (a pesquisa, as
etiquetas e a ordem) fica na sessão do browser (worker/src/equipa-objetivos.js:objLerFiltros) e sobrevive a abrir um
objetivo, a voltar à lista e a recarregar a página. Um filtro que já não dá nada diz porquê («Nada encontrado para
«…».», «Nenhum objetivo tem a etiqueta «…».»), com o «Remover os filtros» à vista.

Os estados de um passo (Feito, A decorrer, Por fazer, Atrasado) calculam-se pelo dia de Lisboa e nunca se guardam
(worker/src/lib/objetivos.js:estadoDoPasso): atrasado é o que passou do fim sem estar feito. Cada estado tem ícone e
cor na frente (o traço, o texto, as datas), nunca só no fundo, pela regra do color-scheme. O progresso de um objetivo
conta os passos de cima («3 de 6 passos»); os atrasados contam todos os níveis.

Um passo aberto é uma página, com o seu endereço (#objetivos/<objetivo>/<passo>, seja qual for o nível): o título, as datas, o estado, «Marcar como feito» (ou «Desmarcar»), a nota, e os
subpassos em Lista ou Grafo, com «Adicionar um subpasso» e «Pedir o detalhe ao Claude». Na Lista, cada passo tem a
caixa do feito à esquerda e o resto da linha abre-o. O formulário de um passo (worker/src/equipa-objetivos.js:objFormPasso)
tem o Título, a Nota, o Início e o Fim (obrigatórios quando o objetivo tem data-alvo, e já preenchidos: o dia a
seguir ao fim das dependências escolhidas, uma semana de duração, sem passar o fim do passo de cima nem a data-alvo,
worker/src/equipa-objetivos.js:objDatasSugeridas) e «Depende de», em chips com os irmãos. O erro do servidor fica
junto ao campo. Remover um objetivo ou um passo é brando (um passo leva os seus subpassos); o aviso traz o «Anular»,
que repõe tudo (worker/src/equipa-objetivos.js:objAvisarComAnular). Cada escrita deixa a sua linha no rasto, sem o título nem
a nota.

## O rasto das pessoas
Com o sim de quem usa, a app e a montra guardam onde se toca, e nunca o quê,
para se ver se as pessoas percebem a interface e os fluxos. Cada pessoa é um
pseudónimo, o pid: `P-` e seis caracteres aleatórios, sem 0, O, 1, I nem L,
nunca derivado do id da conta (worker/src/lib/rasto.js:novoPid). O back office
mostra-o e nunca o nome nem o email.

O consentimento é um só, para a montra e para a app, e a última escolha ganha.
O aparelho guarda-o em dois cookies HttpOnly, Secure, SameSite=Lax, de 180
dias, que só o worker/src/lib/rasto.js escreve e lê
(worker/src/lib/rasto.js:cookieDoRasto): o `rd_escolha`, com a escolha e a
hora dela, `sim.<ms>` ou `nao.<ms>` (worker/src/lib/rasto.js:valorDaEscolha),
e o `rd_vis`, o id do aparelho, que só existe com sim. Em produção, e só nos
três hosts dela, levam `Domain=rendorium.com`, para a montra e a app
partilharem a escolha; em qualquer outro sítio ficam no host, também no
percurso e no dev (worker/src/lib/rasto.js:dominioDoCookie) — o wrangler dev
reescreve o host do pedido para o da primeira rota, e o host sozinho não
chega. A conta guarda a escolha em `users.rasto_escolha`, com a hora. Quando a
app abre com sessão, o `GET /api/rasto/escolha` compara as duas horas e a mais
recente passa para o outro lado (worker/src/lib/rasto.js:sincronizarEscolha).
Recusar depois de aceitar apaga logo o pid do aparelho, com os eventos, e, com
sessão, o da conta (worker/src/lib/rasto.js:apagarAoRecusar); aceitar de novo
começa com um pid novo.

A montra pergunta numa faixa em HTML puro (landing.js:faixaDaEscolha): um
formulário para o `POST /consentimento`, com «Recusar» e «Aceitar» da mesma
classe e do mesmo tamanho — recusar é tão fácil como aceitar —, a frase do que
se regista e a ligação à secção da Privacidade que o explica. Vai no fluxo, a
seguir ao hero, e não fixa por cima de nada: no telemóvel não tapa o título
nem o botão principal. Só aparece a quem ainda não respondeu; depois, o rodapé
diz o que está em vigor neste aparelho e deixa mudar (landing.js:rodapeDaEscolha).
O worker trata o /consentimento em qualquer host, antes de reencaminhar a raiz
para a app, e volta com um 303 ao caminho de onde veio, que só pode ser deste
site (worker/src/lib/rasto.js:rotaConsentimento). A resposta vem num cookie,
por isso a montra nunca vai para uma cache partilhada (Cache-Control private,
no-cache e Vary: Cookie, em landing.js:paginaLanding).

A app pergunta numa janela da casa, e não num portão (cloud/rasto.js:rstPerguntar):
uma vez, com a escolha por fazer, e só com o ecrã livre em duas tentativas
seguidas (cloud/rasto.js:rstTentarPergunta), com a pessoa parada há 3 segundos,
sem tocar, rolar nem escrever (cloud/rasto.js:rstParada), e só a quem já guardou
um registo seu (cloud/rasto.js:rstJaGuardou) — a régua da apresentação
(apresentacao.js:aprEcraOcupado), mais as boas-vindas, a apresentação do
separador por abrir (apresentacao.js:aprQueAbrir) e as novidades
(novidades.js:ecraLivre). O título é «Ajudas-nos a melhorar o Rendorium?», a
frase é a da montra, e Recusar e Aceitar têm o mesmo peso (dois .btn, sem
primário). No primeiro segundo, um toque no fundo não a fecha
(cloud/rasto.js:rstVeuCedoDemais) e um toque em Recusar ou Aceitar não lhe
responde (cloud/rasto.js:rstAcabouDeAbrir): vinha a caminho de outra coisa.
Fechá-la no ✕, no fundo ou no voltar não é escolha: o aparelho
guarda só a hora em que se fechou (cloud/rasto.js:rstMarcarPerguntado), e a
pergunta volta numa abertura da app passados 7 dias
(cloud/rasto.js:rstJaPerguntado). Nas Definições, na secção App a seguir à
Ajuda, a linha «Ajudar a melhorar» é ela própria o interruptor, um botão
role=switch (cloud/rasto.js:rstLinhaDasDefinicoes, estilos.css:.rst-def); o
estado diz-se em palavras e na cor da letra, não só no fundo do interruptor.
Desligar não pede confirmação e o aviso diz que o registado foi apagado.

Um evento é `{t, tipo, ecra, janela, alvo, x, y, vw, vh, sinal}`. O alvo é um
descritor, nunca texto, valores, aria-label, nomes nem ids de registos
(cloud/rasto.js:rstDescritor): `click:<ação do data-click>` só com o nome —
sem os argumentos, e um `event.stopPropagation();` à frente não conta
(cloud/rasto.js:rstNomeDaAcao; a montra faz o mesmo, landing.js:nomeDaAcao) —,
`<tag>#<id>` com o id cortado ao prefixo quando tem algarismos,
`<tag>.<1.ª classe>`, ou uma ligação pelo destino — o host só quando é de
fora, o caminho e as chaves da pesquisa sem os valores
(`a:app.rendorium.com/?criar`); um mailto: ou um tel: fica só o esquema. O servidor não confia no cliente e corta outra vez
(worker/src/lib/rasto.js:limparEvento, worker/src/lib/rasto.js:descritorDeLigacao).
Os toques apanham-se num ouvinte no documento, na captura e passivo; um
levantar a mais de 10px do pousar é um arrasto e não conta. Os sinais
decide-os o cliente: em vão quando nada responde por cima do alvo
(cloud/rasto.js:rstEInterativo; um tabindex="-1" não responde), repetido do 3.º
toque seguido a 24px e 1 s em diante (ganha ao em vão), vai-e-volta numa
janela ou num ecrã aberto e fechado em 4 s sem um toque útil, desistência
quando se escreveu e se fechou sem guardar, e erro ao guardar (o
componentes.js:falhaCampo embrulhado). Os eventos saem em lotes de até 50, a
cada 15 s e quando a página sai ou se esconde, pelo sendBeacon
(cloud/rasto.js:rstMandar): da app para o `POST /api/rasto`, da montra para o
`POST /rasto`, que respondem sempre 204 e só guardam com o sim
(worker/src/lib/rasto.js:rotaRastoDaMontra), com um travão por pid e outro por
IP para o que cria linhas (worker/src/lib/rasto.js:travao). Na montra o
script, o /paginas/rasto-montra.js (landing.js:GUIAO_RASTO_MONTRA), só vai na
página de quem aceitou; manda também a página aberta e cada secção que entra à
vista, por IntersectionObserver e nunca pelo scroll. O que o rasto embrulha na
app (o render, o go, o openModal, o closeModal, o falhaCampo, o CW.logout)
chama primeiro a função de antes, e o que é dele vai num try/catch: uma falha
do rasto nunca parte a app.

Os dados que se guardam contam-se no servidor, nunca vêm do cliente: por cada
pedido de sync de uma conta em sim, um evento `dados` (origem app) com quantos
registos se adicionaram, editaram ou removeram, e de que tipo — nunca o
conteúdo (rotas/sync.js:contarOps, worker/src/lib/rasto.js:registarDados,
depois de responder, no waitUntil). As contagens vão no alvo,
`dados:house+1,contract~2,tx+36,tx-3` (+ adicionou, ~ editou, - removeu), pela
ordem dos tipos de worker/src/lib/rasto.js:KINDS_DOS_DADOS, só inteiros de 1 a
99999 (worker/src/lib/rasto.js:alvoDosDados); um registo que a fusão deixou
igual não conta. A sessão é a que o cliente manda no cabeçalho X-Rasto-Sessao
quando o rasto está ligado (worker/src/lib/rasto.js:sessaoDoPedido), ou a da
app desta pessoa nos últimos 30 minutos, ou uma nova. Um cliente que mande um
evento `dados` vê-o deitado fora (worker/src/lib/rasto.js:TIPOS_DO_CLIENTE), e
uma falha aqui nunca parte o sync.

Ao criar conta, ao entrar e na ligação do /test, um aparelho que disse sim
liga-se à conta: o rasto da montra de antes da conta junta-se ao dela
(worker/src/lib/rasto.js:ligarVisitante); um aparelho que já era de outra conta
passa a apontar para esta, e os eventos ficam com quem os fez. Os eventos vivem
90 dias, podados no cron diário com uma linha no op_log
(worker/src/lib/rasto.js:podarRasto); apagar a conta apaga o rasto dela no mesmo
lote (worker/src/lib/acesso.js:purgeAccount); a cópia diária para o R2 não leva
as tabelas `rasto_*` (worker/src/salvaguarda.js:tabelasDaBase).

No back office, o Rasto tem duas vistas (equipa-guiao.js:mudarVistaRasto):
Pessoas e Equipa, a auditoria do que a equipa faz. O separador abre ao master e
ao admin (equipa-guiao.js:veRastoTodos); a Equipa é só do master, e o admin
entra direto nas Pessoas. As Pessoas mostram cada pid em monoespaçado, com a
última atividade, as sessões, os eventos, as origens (montra, app) e os sinais
em selos com nome e contagem — «Toques em vão», «Toques repetidos»,
«Vai-e-volta», «Desistências», «Erros ao guardar» —, em 7, 30 ou 90 dias, pela
mais recente ou pela que tem mais sinais (equipa-guiao.js:verRastoPessoas,
equipa-guiao.js:ordenarRasto). A pessoa abre a linha do tempo
(equipa-guiao.js:verRastoPessoa): uma secção por sessão, a mais recente
primeiro e aberta, lida em palavras, com os textos da app. Cada sessão abre
com as páginas visitadas, pela ordem e sem repetir a mesma seguida — «Visão
geral › Imóveis › Contratos» — e, quando houve, os registos que mudaram numa
frase — «Adicionou 1 imóvel e 36 movimentos; editou 2 contratos»
(equipa-guiao.js:rastoSessaoResumoHtml). Dentro da sessão, a tabela lê-se como
as sessões: do evento mais recente, em cima, para o mais antigo, em baixo, e a
passagem de uma origem para a outra fica entre os dois eventos onde mudou
(equipa-guiao.js:rastoSessaoHtml); as páginas visitadas, por serem um caminho,
ficam pela ordem do tempo. Cada evento tem a hora ao segundo, a
origem, o que fez, onde e o sinal (equipa-guiao.js:rastoFezHtml,
equipa-guiao.js:rastoOndeHtml). Um toque num botão, numa ligação ou noutra
coisa que responde diz o nome dele como a app o escreve — «Tocou em
«Guardar»» — e não diz a posição; um toque fora deles (um em vão, ou um
repetido em nada que responda) diz o sítio em palavras e onde caiu — «Tocou
num cartão», a 51% da esquerda e 30% do cimo, janela 384×785
(equipa-guiao.js:rastoToqueHtml, equipa-guiao.js:toqueEmBotaoRasto). Os ecrãs
dizem-se pelo nome do separador e, nas Definições, «Definições › Tema»; as
janelas pelo nome próprio ou pelo botão que as abriu; a montra pelas páginas e
pelas secções. Um evento com sinal destaca-se no contorno e na cor da letra, e
a passagem da montra para a app lê-se na linha. O Resumo por ecrã soma os
sinais de toda a gente por ecrã e alvo, com as mesmas palavras, do maior para
o menor (equipa-guiao.js:verRastoResumo): é o quadro de onde a interface
confunde mais gente.

Os dicionários vivem no guião (ECRAS_RASTO, SUBPAGINAS_RASTO, PAGINAS_RASTO,
SECCOES_RASTO, JANELAS_RASTO, ACOES_RASTO, BOTOES_RASTO, CAMPOS_RASTO,
SITIOS_RASTO, FAMILIAS_RASTO, ETIQUETAS_RASTO, DADOS_RASTO). Um descritor que
nenhum conhece aparece cru, em monoespaçado e discreto (.rs-cru), nunca
inventado; um sítio que só se conhece pela família da classe (imv-, ct-,
apr-…) ou pela etiqueta leva o descritor cru ao lado. O
testes/rasto-dicionario.test.js lê todos os data-click escritos em web/app e
web/cloud e falha quando uma ação não tem rótulo (diz qual e em que ficheiro);
as que chegam por variáveis têm a lista das principais. Uma ação nova
acrescenta-se a ACOES_RASTO com o texto que o botão mostra. O suporte não tem o separador: no detalhe de
um pedido que vê, «Ver o rasto» aparece quando quem o escreveu aceitou
(equipa-guiao.js:rastoDoPedido) e abre a linha do tempo dessa pessoa, com
«Voltar ao pedido» e sem a lista nem a ficha. Na ficha de uma conta, o master
e o admin têm «Ver o rasto da pessoa» (equipa-guiao.js:rastoDaConta). Quem vê
o quê decide-o uma função só (worker/src/lib/rasto.js:podeVerRasto), cada
consulta da linha do tempo de alguém fica no audit_log (`rasto.ver`), e as
contas de teste ficam de fora em produção (worker/src/lib/rasto.js:semContasDeTeste).

## A CSP sem «unsafe-inline»
A política da app não deixa correr nada que esteja escrito dentro do HTML.
Vive em dois sítios que dizem o mesmo: a constante CSP do
worker/src/index.js, que o harden() põe na raiz — é a que manda na app —, e o
web/_headers, que veste os ficheiros estáticos. As páginas que o worker
escreve (a landing, os documentos legais, os docs, o back office, a entrada de
teste) vão com a worker/src/lib/http.js:CSP_ESTRITA, a mesma sem os três
hashes — os dois da app e o da folha do Google, que nenhuma delas precisa —, e
o harden() só deixa uma rota APERTAR a política, com valores exatos.

Há um terceiro hash, no `style-src`, que não é nosso: é o da folha que o botão
de entrada com Google injeta na página. Sem ele o browser recusa-a e o botão
passa de 72px para 357px de altura — medido. Um hash não abre a porta a mais
nada, ao contrário de um `'unsafe-inline'`, mas é de um terceiro: quando o
Google mudar a biblioteca, o hash caduca e o botão volta a crescer. Os dois
atributos de estilo que a mesma biblioteca escreve continuam recusados — um
hash não cobre um atributo sem `'unsafe-hashes'`, que abriria a porta a todos —
e medimos que não mudam nada do que se vê.

Os dois únicos scripts em linha são os do web/index.html — a armadilha de
erros e a cura do arranque —, que têm de correr antes de qualquer ficheiro.
Entram por `sha256` do texto exato entre as etiquetas
(worker/src/index.js:HASHES_EM_LINHA), calculado com fins de linha LF, que é
como o ficheiro chega a produção. Mexer num deles obriga a refazer os dois
hashes, nos dois sítios.

O que isso proíbe, e não é negociável, porque o browser não dá erro nenhum
quando recusa — a app fica muda ou despida e o servidor não sabe de nada:

- nenhum `on…=` no HTML: os eventos vão nos cinco atributos declarados;
- nenhum `style=`, e nenhum `setAttribute('style', …)`;
- nenhum bloco de estilos escrito no HTML, e nenhuma folha criada por
  JavaScript e pendurada na cabeça: as regras vivem no web/estilos.css;
- nenhum `new Function` nem `eval` — a política também não tem
  `'unsafe-eval'`.

O que continua a poder fazer-se é o CSSOM: `el.style.x = …` e
`el.style.cssText`, que a política não olha. O testes/csp.test.js varre o web/
e as páginas do worker à procura do que ela recusaria, e confere que as duas
políticas são iguais e que os hashes batem com o ficheiro.

## Os eventos declaram-se, e uma ação é uma gramática
Cinco atributos, um por evento em uso: `data-click`, `data-change`,
`data-input`, `data-keydown` e `data-pointerdown`. O valor é uma **ação** — na
maior parte dos casos o mesmo texto que estava no `on…=`. Quem os liga é o
web/app/eventos.js, com um ouvinte de captura no `window` por tipo de evento:
quando um evento passa, cada elemento do caminho que tenha o atributo ganha aí
o seu ouvinte. A ligação é preguiçosa de propósito — assim a ordem da
propagação fica a de um `on…=` (primeiro o alvo, depois os antepassados), um
`event.stopPropagation()` numa ação trava os de cima, e um `el.click()` logo a
seguir a um `innerHTML` funciona. O atributo lê-se quando o evento chega:
mudá-lo muda a ação, tirá-lo desliga-a.

Uma ação é uma gramática pequena (eventos.js:analisarAcao), e só ela: chamadas,
`.` para ler uma propriedade, `&&`, `||`, `!`, o `-` unário, textos, números,
`true`, `false`, `null`, `undefined`. Ficam de fora atribuições, `if`,
comparações, aritmética, funções e setas, template strings, `new` e índices
`[…]`. O que precisa disso passa a ser uma função com nome no mesmo ficheiro, e
a ação chama-a — é o que são o calendario.js:calMarcarVisita, o
contrato.js:ctRegistarRenda, o creditos.js:pagarCreditoDaHipoteca, o
painel-geral.js:dashVerSemImovel e o notificacoes.js:notifPedidoAceitar.

Os nomes fecham-se no arranque: uma ação só chama o que a app declara no topo
(`function`, `var` ou `window.x` de topo), e um nome que apareça no `window`
depois disso — o que um script de fora pendura lá — é recusado. Os `let` e
`const` de topo não estão no `window`: uma ação que precise deles chama uma
função. Em `this` e `event` só se leem `value`, `checked`, `files`, `key`,
`dataset`, `id`, `name`, `selectedIndex` e `type`, e uma função nativa só se
chama se estiver numa lista curta. Todo o valor que circula passa pelo
eventos.js:acaoValor: o `window`, o `document`, uma função nativa ou um nó do
DOM que não seja o `this` nunca circulam — **uma função da app que uma ação
chame não pode devolver um nó do DOM**, senão a ação rebenta depois de ela
correr.

Quem despacha por NOME — o `onchange` de um sel() (componentes.js:selPick), o
apagar de um anexo (componentes.js:delFileConfirm), a chamada a um serviço
(servicos.js:chamarServico) — resolve-o sempre pelo eventos.js:funcaoDaApp, o
único sítio da app onde se lê `window[nome]` com um nome vindo de fora. Ele
nunca devolve uma nativa, um nome do browser, um nome de um script de fora nem
um que tenha aparecido depois do arranque. E nenhuma função de topo carrega
código a partir de um argumento: uma que crie um `script src` vive dentro de
quem a usa, com o URL fixo.

Duas diferenças para um `on…=`, e não se pode criar nenhuma: no MESMO elemento,
um `addEventListener` que a app ponha antes do primeiro evento corre ANTES da
ação (com o `on…=` corria depois); e um elemento fora do documento não recebe o
clique que o código lhe dá, porque o evento não chega ao `window`.

Um gesto a meio do arranque não corre (eventos.js:gestoAntesDoArranque). Os
scripts do index.html correm por ordem, sem `defer`, e o eventos.js é o
primeiro: os ouvintes estão postos antes de os outros chegarem, e o cabeçalho
(o botão da gaveta, o sino, os filtros) já está no HTML. Um toque enquanto o
browser ainda lê os ficheiros seguintes corria a ação com meia app — num
Samsung, o openDrawer com o navegacao.js e sem o vistas.js deu «LFK is not
defined», e a rede de segurança do arranque (index.html) leu esse «is not
defined» como uma app partida: limpou a cache, largou o service worker e
recarregou. Por isso, enquanto o documento está a carregar (`readyState`
`'loading'`), a ação de um evento do browser (`isTrusted`) engole-se, nos cinco
tipos: não corre nem fica guardada para depois — um toque que se cumpre
segundos depois, com a app já pintada por cima, surpreende mais do que um
toque que não pegou. O resto do ouvinte continua a fazer o que fazia (o foco do
toque larga-se, o `pointerdown` conta o ponteiro), e a partir do
`DOMContentLoaded`, com os scripts todos corridos, tudo como antes. Um
`el.click()` da própria app (`isTrusted` false) corre sempre, e sem página a
carregar (os testes, o verificador) também. As funções que um botão do HTML
chama de início protegem-se na mesma do que vem depois delas
(navegacao.js:closeFilterPanels sem o `LFK`, navegacao.js:openDrawer sem o
`lockPage`): uma guarda barata, para o dia em que um gesto chegue por outro
caminho.

O escape continua a ser a primeira defesa: um valor entre plicas numa ação vai
por formato.js:jsq, e por formato.js:jsqBruto quando a ação é escrita com
`setAttribute` em vez de ir dentro de HTML. E as funções que recebem HTML —
que uma ação alcança — tiram-lhe o `iframe`, o `meta`, o `base`, o `object` e o
`embed` num sítio só (componentes.js:semEtiquetasQueCorrem).

## Os estilos vivem na folha, e nunca no HTML
O CSS da app é o web/estilos.css, carregado pelo index.html. Um aspeto que
antes ia num `style=` escreve-se de uma de três maneiras.

**Uma classe utilitária**, quando é uma declaração só: `u-<abreviatura>-<valor>`
(estilos.css:.u-d-block). O seletor leva o id do `<html>` duas vezes
(index.html:#raiz), o que lhe dá a especificidade (2,1,0) e faz com que ganhe a
qualquer regra da folha — que é o lugar que o `style=` ocupava. Ganham-lhe, como
lhe ganhavam a ele, o `!important` e o que o JavaScript escreve no `el.style`.

**Uma classe do módulo**, quando as declarações se sobrepõem (`margin` com
`margin-top`, `border` com `border-color`) ou só fazem sentido juntas: leva o
prefixo do ficheiro e o mesmo seletor, e vive na secção do módulo, por cima dos
utilitários.

**Um atributo calculado**, quando o valor vem dos dados: `data-largura`,
`data-fundo` e `data-atraso`, que o web/app/estilos-calculados.js valida e
aplica no `el.style` antes de o ecrã pintar (graficos.js:cHBars é o caso de
uso). É CSSOM, que a política deixa passar, e é a única forma de um número ou
de uma cor vindos dos dados chegarem ao estilo. Dentro de um SVG usam-se
atributos de apresentação.

A armadilha: **um `el.style.x = ''` apaga um estilo em linha, mas não apaga uma
classe**. Uma propriedade que o JavaScript escreva e reponha não pode vir de um
utilitário — ou o par passa todo a `classList`, ou o estado inicial passa a uma
regra que o `el.style` continue a vencer, como o `:empty` dos dois botões do
cabeçalho (estilos.css:#hdrBell).

## Escrita
Os indicadores têm nome em português, igual na app, nas apresentações e na
montra, e o «porquê» explica a conta (a decisão de 2026-12-26):

| No código | No ecrã | A conta |
|---|---|---|
| `cf` | Fluxo de caixa (acumulado, por imóvel) | receitas − despesas − prestações − amortizações |
| `noi`, `noiAnual` | Resultado (sem o crédito); Resultado anual (sem o crédito) | rendas − despesas; no ano em curso, levado a 12 meses; sem rendas nele, o dos 12 meses anteriores |
| `grossYield` | Rentabilidade bruta | rendas de um ano ÷ valor dos arrendados |
| `cap` | Rentabilidade líquida | resultado anual ÷ valor de mercado |
| `ltv` | Dívida face ao valor | dívida ÷ valor de mercado |
| `value − debt` | Património líquido (nunca «Capital próprio», que é o dinheiro que a pessoa já investiu, e a app não o calcula) | valor de mercado − dívida |
| `capTarget` | Rentabilidade que queres ter | a percentagem que dá o valor por rendimento |

No cartão da lista dos Imóveis (e nas maquetes dele) a rentabilidade bruta
escreve-se «Rentabilidade», porque a coluna tem 75 px no telemóvel; o nome
inteiro vai no title. As chaves guardadas não mudam com o nome: `card:Cashflow
acumulado` e `card:Cashflow por imóvel` (vão no data-bloco,
painel-geral.js:vgCard), `yield` na ordenação dos Imóveis e `capTarget`.

Os movimentos chamam-se «Receita», «Despesa», «Hipoteca» (por extenso «Pagamento
da hipoteca»), «Empréstimo recebido», «Devolução de empréstimo» e
«Transferência». «Créditos» é só o nome do separador. No segmentado do telemóvel,
«Emprést.» e «Transf.» são abreviaturas, com o nome inteiro no aria-label. As
datas de um planeado são «Previsto para», «Em atraso depois de» e «Termina a
(opcional)» (planeados.js:recSect). O ecrã inicial chama-se «Visão geral» em toda
a parte; na barra de baixo fica «Início», que é o que cabe. Entre proprietários há
«acertos» («Registar acerto», «Está tudo acertado.»), e as contas dizem de onde
são (vistas.js:contasDeOnde).

Português de Portugal, e trata-se por tu: «Tens alterações por guardar»
(componentes.js:closeModal), «Começa por adicionar um imóvel»
(painel-geral.js:vDashboard), «Dá um nome ao imóvel» (imovel.js:propModal),
«tenta daqui a pouco» (entrada.js:esqueci).

Na interface adiciona-se e remove-se, e nunca se «põe» nem se «tira»:
«Vamos adicionar as tuas casas à app» (guia.js:boasVindas), «os que os
membros adicionarem» (entrada.js:modalGrupo, web/cloud/grupos.js:corpoDoGrupo,
web/cloud/grupos.js:desfechoDoGrupo), «Retomar o contrato de X?»
(contrato.js:reactivateContract). O testes/grupos-linguagem.test.js apanha
também o futuro do conjuntivo (puserem, puserdes, pusermos). E não se
presume o género de quem lê: «convida-te para ajudar a gerir 2 imóveis»
(entrada.js:modalConvite).

A partilha diz o que a app faz, e não quem é dono. Aceitar um convite,
entrar num grupo, sair de um imóvel ou apagar a conta não dá nem tira a
propriedade, que vem da escritura ou da herança. As frases dizem o efeito na
app: «passas a ver e a gerir estes imóveis» (entrada.js:modalLigar), «passa
a ver e a gerir os imóveis do grupo» (definicoes.js:vGrupos), «o teu
IRS na app» (cloud/selecao-listas.js:selLSaidaFrase). Nunca
«passas a comproprietário», «ficas com a compropriedade», «deixou de ser
dono» nem «foste dono». «Comproprietários» continua a ser o nome das outras
contas de uma casa (as quotas a confirmar, passar o controlo). Junto de cada
convite para dono vai a linha de quem convidar
(cloud/partilha.js:FRASE_QUEM_CONVIDAR): «Convida só quem é dono pela
escritura ou pela herança; para ajudar a gerir, convida como colaborador.» O
testes/legal-partilha.test.js confere as duas coisas.

Uma contagem diz-se no singular ou no plural, nunca com «(s)»: «Vai junto 1
contrato.», «Vão junto 2 contratos e 5 movimentos.»
(cloud/selecao-listas.js:selLVaoJunto), as confirmações de apagar uma
categoria (definicoes.js:delCat) e a de remover uma ligação, que também não
presume género (partilha.js:fraseRemoverLigacao).

O aviso de um registo novo diz «adicionado/adicionada» («Movimento
recorrente adicionado.», «Modelo adicionado e movimento registado.»), e não
«criado» nem «guardado»: «guardado» é o de uma edição. Confirmar um planeado
diz «Movimento confirmado.». «Criar» fica para a conta, as ligações de convite e
a janela do +.

Os textos que ensinam um caminho dizem-no com os nomes da navegação:
«Dinheiro → Créditos», «Dinheiro → Planeados» e «Casas → Grupos», pelo grupo
da barra lateral, «Definições → Categorias, etiquetas e IRS» e «Definições →
Segurança». O caminho vai inteiro, com «→»: «Casas → Pessoas → Proprietários». O
«›» fica para os menus do Portal das Finanças, nos guias.

Cada coisa tem um nome só, em todos os ecrãs:

| A coisa | Escreve-se |
|---|---|
| a entidade dos impostos | «as Finanças»; o sítio é o «Portal das Finanças». «Autoridade Tributária e Aduaneira (AT)» só no contrato em PDF, nos guias e nas listas oficiais |
| o separador do resumo do Anexo F | «a página do IRS», e o que conta «conta no IRS». A declaração, com minúscula, é a que se entrega. O serviço continua `Declaração` no catálogo (servicos.js:nomeNoEcra) |
| um contrato a correr | «em vigor»; o par de «Terminar» é «Retomar» (contrato.js:ctTerminarOuReativar) |
| a explicação passo a passo | «Como se faz», nunca «tutorial» (guia.js:TUTORIAIS) |

Uma sigla vem com o nome por extenso na primeira vez de cada ecrã, janela ou
notificação: «valor patrimonial tributário (VPT)». Num selo pequeno vai a
palavra: «Cartão de Cidadão caduca a…». As tabelas oficiais do Anexo F ficam
como as Finanças as escrevem, e a nota do quadro explica a sigla.

A app não fala de si em «nós» nem em «eu»: «Não foi possível…», «Recebes um
email…», «Ligação nova enviada.». Falam em «nós» quem trata os dados (a pergunta
sobre o uso da app, os Termos e a Política) e os emails que a equipa escreve.
Num botão, quem fala pode ser a pessoa («Percebi»).

A percentagem escreve-se sem espaço, como a do formato.js:pct («12,5%»); nos
guias leva um espaço que não parte, posto pela página
(guia-vista.js:percentagensJuntas): no texto do guia escreve-se um normal. As
aspas são «…».

O que a app escreve num motivo pode ser lido por outra função: o
fisco-avisos.js procura «IHRU», «já era teu» e «já o tinha» no texto do irs.js
para juntar a posição das Finanças ou o botão do envio. Quem muda essas frases
muda também a procura.

O testes/escrita-da-app.test.js lê os textos da app inteira e acusa o que foge a
estas regras; um texto que tem mesmo de fugir entra na lista de exceções dele,
com o porquê.

Frases curtas, com ponto final nos toasts: «Movimento apagado.»
(movimento.js:delTx), «Anulado.» (componentes.js:comDesfazer).

Rótulos em sentence case: «Visão geral» (navegacao.js:TABS), «Adicionar
imóvel» (painel-geral.js:vDashboard), «Registar pagamentos»
(vistas.js:settleModal), «Acertar contas» (vistas.js:contasCard). As
maiúsculas de secção vêm do CSS, não do texto.

Sem emojis na interface. Os ícones são traço em SVG, ic(nome,tamanho)
(icones.js:ic): stroke 1.8, currentColor, 20px por omissão. Um ícone
novo entra no mapa do ic(), não como carácter. A partilha é o `partilhar`
(icones.js:partilhar): os três pontos ligados, o sinal de partilha do
Android, e não a seta a sair da caixa, que ao lado do «down» das descargas
se lia como «carregar». A casa é uma só, a da marca (`home`); o Início é o
`painel` e as Casas o `building`.

O hint explica o porquê, não repete o rótulo: «Confirmar regista o
movimento e agenda o seguinte. Silenciar deixa-o à espera, sem avisos.»
(planeados.js:pendingCard); «Contam aqui, mas não na Avaliação: não estão
atribuídas a nenhum imóvel, e é por isso que os totais divergem.»
(painel-geral.js:orphanCard, a faixa âmbar das despesas sem imóvel, com o
atalho «Ver movimentos sem imóvel»); os WHY dos KPIs (vistas.js:WHY).

A mensagem de erro diz o que fazer: «Indica a renda mensal.» e «O fim do
contrato é antes do início — verifica as datas.» (contrato.js:ctSaver),
«Escreve uma descrição.» (movimento.js:txModal).

O botão diz o verbo: «Apagar», «Terminar», «Registar pagamentos»; o rodapé
neutro é Cancelar e Guardar, Fechar ou Voltar (componentes.js:fillModal,
componentes.js:pickModal; vistas.js:kpiModal).

A primeira letra põe-se à mão: toLocaleDateString('pt-PT') devolve
«setembro de 2026» e text-transform:capitalize dava «Setembro De 2026»
(calendario.js:vCalendar, calendario.js:calDiaPanel).

Separadores: «·» entre pedaços de uma linha (lista-imoveis.js:vProperties,
lista-movimentos.js:vTransactions), «—» para o vazio (formato.js:pct;
componentes.js:sel) e dentro das frases, «−» tipográfico nos negativos
(formato.js:money).

Os nomes do código seguem a mesma língua. Nomes novos — funções,
constantes, variáveis de topo, ficheiros — são em português, e os antigos
mudam quando se lhes toca: quem mexe numa função com nome inglês e tem à vista
todos os que a chamam dá-lhe o nome português no mesmo commit; quem só passa
por ela deixa-a. Metade da app nasceu em inglês (vDashboard, txModal,
syncContractRec, ctRecOf) e a outra metade em português (rendaJaLancada,
cursorDaRenda, sabemosOEstado), e procurar «a função que confirma um
planeado» não pode obrigar a saber em que ano ela foi escrita. Dois nomes
para o mesmo gesto é o pior dos casos: o navegacao.js:closeFilterPanels fazia
à mão o que o vistas.js:fecharFiltros faz, e agora chama-o.

Não se renomeia de passagem o que está preso fora do ficheiro: as chaves dos
dados, que vivem no aparelho, nas cópias e no servidor (db.transactions,
db.settings, os kinds dos registos); os nomes que o registo dos serviços
resolve por texto (servicos.js:SERVICOS e o que cada serviço regista em
servicos.js:registarServico); os que a camada da nuvem embrulha por
reatribuição (render, save, go, vDashboard, vTransactions, lpMenu, selOpen); e
os que vão escritos em texto numa ação declarada. Esses mudam-se de uma vez, em todos
os sítios, com o teste que resolve os nomes do registo
(testes/correcao-base.test.js) a confirmar.

E uma função com vários argumentos opcionais recebe um objeto: o formulário
do movimento abre-se com txModal({kind, propId, ctId, preset, modo, …})
(movimento.js:txModal); a única forma curta é o id sozinho, e uma chamada por
posições lança um erro com a regra — seis posições com um argumento morto no
meio abriam o formulário errado em silêncio.

Os comentários do código seguem o mesmo tom: em português, contam a razão
e o que custou («medido: 70% de um dropdown fora de vista»,
componentes.js:ajustarPop), e cada função leva Recebe e Devolve, senão o
gerador de documentação rebenta (scripts/gerar-docs.js, o gate «sem guia
de interface»). Cada módulo abre com um banner /* ===== NOME ===== */ e um
parágrafo do que é (web/app/prazos.js; web/app/calendario.js).

## Números e datas
Dinheiro passa por money (formato.js:money): milhares com espaço fino
(U+202F), vírgula decimal, espaço fino antes do €, sinal de menos
tipográfico. euro arredonda ao euro inteiro; euro2 mostra sempre duas
casas (formato.js:euro, formato.js:euro2); euroS mostra os cêntimos
só quando existem, porque uma renda de 512,74 € aparecia «513 €» num
cartão e «512,74 €» ao lado (formato.js:euroS). No mesmo ecrã, um número
escreve-se sempre da mesma maneira: na Visão geral os fluxos (o que entra e
sai num período) vão com os cêntimos e os stocks (o que se tem ou se deve)
ao euro — «2 380 €/mês» no Portefólio ao lado de «2 380,00 €/mês» no
«Total contratado» é o que isto evita (ver «A Visão geral»). A ficha do
contrato vai toda com cêntimos, como a folha do PDF.

pct(v,d) dá «25,3%» e «—» quando não é número (formato.js:pct); dec
troca o ponto pela vírgula (formato.js:dec). O que se escreve à mão
lê-se com num (formato.js:num), que decide se a vírgula é decimal e
devolve 0, nunca NaN, para as somas não se estragarem. IBAN, NIF, CC e
telefone têm os seus formatadores (formato.js:fmtIBAN,
formato.js:fmtNIF, formato.js:fmtCC, formato.js:fmtPhone).
Ordenar texto é localeCompare com 'pt' (vistas.js:lfSort).

As datas guardam-se e comparam-se como texto AAAA-MM-DD
(formato.js:today; registos.js:isActive; lista-movimentos.js:txMatch). Uma data
local nunca passa pelo toISOString: converte para UTC e, no horário de
verão, meia-noite local vira o dia anterior; um prazo legal deslocado um
dia é um prazo errado (prazos.js:pzIso, prazos.js:pzAddDias; o today() de
formato.js é local pela mesma razão, com teste em
testes/metricas.test.js). Somar meses prende o dia ao último do mês quando
ele não existe (planeados.js:nextDate). O dia de cobrança das prestações
automáticas das hipotecas fica limitado a 28, para cair em todos os meses
(planeados.js:syncLoanRec). Os meses abreviam-se em minúsculas
(formato.js:MES); o nome longo vem do toLocaleDateString('pt-PT') com a
primeira letra posta à mão.

Os movimentos e o Anexo F saem numa folha de cálculo .xlsx escrita à mão pela
base (copias.js:xlsxBytes, um zip sem compressão): os números como números,
com duas casas; os códigos e as datas como texto; um texto nunca é uma
fórmula. Os movimentos (copias.js:movimentosXlsx) levam as colunas de sempre,
com os nomes técnicos e pela mesma ordem; o Anexo F
(fisco-exportar.js:fiscoXlsx), as suas folhas. Uma coluna nova vai no fim,
sem as que existem mudarem de sítio. Um CSV que ainda sai leva a marca de
ordem de bytes à frente, para o Excel em Windows ler os acentos
(copias.js:download), e uma célula de texto que comece por =, +, -, @, uma
tabulação ou um retorno leva uma plica à frente, para não ser lida como
fórmula (copias.js:celulaCsv); os sinais de largura inteira também levam a
plica, e os números vão tal e qual.

## Toque e acessibilidade
A app não amplia no telemóvel: nem o zoom automático do iPhone ao tocar num
campo, nem a pinça, nem o duplo toque. São três camadas, porque há browsers
que passam por cima das primeiras: o viewport do index.html tem
maximum-scale=1 e user-scalable=no; o html tem touch-action:pan-x pan-y
(estilos.css), que tira a pinça e o duplo toque ao compositor; e o
arranque.js:travarZoom cancela o próprio gesto — no Safari do iOS, que ignora o
user-scalable=no, os eventos de gesto do WebKit; nos outros browsers, o
touchmove com dois ou mais dedos, porque o Samsung Internet («Zoom manual») e
o Chrome («Forçar zoom») ampliam qualquer página. Esse touchmove não é
passivo: só se pendura fora do iOS e fora da APK (o WebView tem o zoom
desligado), e só cancela com dois dedos — um dedo é a rolagem. O back office é
igual (KAN-137): as páginas do /equipa, a de entrada incluída
(worker/src/equipa-vista.js:pagina), e a Documentação (docs-vista.js) têm o
mesmo viewport, o CSS_EQUIPA e o CSS_DOCS o mesmo touch-action no html, e o
guião de cada uma o mesmo travarZoom (equipa-guiao.js:travarZoom e o do
GUIAO_DOCS). Os campos ficam com o tamanho que têm, como na app: é o
maximum-scale=1 que tira o zoom automático do iPhone, não os 16px. As páginas
públicas do worker (montra, guias, documentos legais) continuam a deixar
ampliar. Os touch-action com pinch-zoom que há na app ficam sem a pinça (o
efetivo é a interseção com o do html), e não se tiram.

Em ecrã de dedo, nada abaixo do mínimo de toque, e só aí: no rato os
tamanhos compactos continuam certos (estilos.css:@media(pointer:coarse)).
44px os botões, os itens da gaveta e os cabeçalhos das dobras; 40 o
.btn.sm. 44px também os chips (estilos.css:.chip), as abas das áreas e as
opções de um segmentado (estilos.css:.segm). As abas são <a> sem classe nem
data-click, por isso têm regra própria no percurso (testes/ui/invariantes.js,
4b), e sem teto. Na fila dos filtros das listas o chip fica com 36px e alarga o
toque com um ::after, para as filas não engrossarem. O toque longo dispara aos 480 ms — entra na seleção onde a há, e
sem a nuvem abre as opções do cartão —, com vibração,
e engole o clique que vem a seguir (componentes.js:_lpT e os ouvintes de
pointer que o usam).

Na APK a letra segue a do telemóvel, de 100 a 130%
(MainActivity.java:zoomDaLetra), que é até onde os ecrãs foram conferidos: lê-se
ao abrir, ao voltar à app e quando muda com ela à frente. As escolhas e os
separadores que não cabem com a letra maior passam para uma segunda linha
(estilos.css, «as escolhas que já iam justas»). Só a letra cresce: a
pinça e o zoom ao tocar num campo continuam desligados.

Fechada, a gaveta do telemóvel não se alcança: fica com visibility:hidden no fim
da saída (estilos.css:aside), e o Tab e o leitor de ecrã passam do cabeçalho ao
conteúdo. Ao fechar, o foco volta ao «Menu» (navegacao.js:closeDrawer). O
percurso falha se um destino dela se alcançar com ela fechada
(testes/ui/invariantes.js, 6c).

Puxar para atualizar é da app, em todo o lado onde há dedo (cloud/puxar.js):
na APK, que é uma WebView sem gesto nenhum, na app instalada e numa aba. O do
browser sai onde este vive (html.pux-ligado: overscroll-behavior-y:contain no
html e no body, só com toque), para nunca haver dois, nem quando este se
recusa. Começa só com um dedo, com a página no topo, sem janela, sem a
gaveta, sem a seleção nem o painel em edição, sem ninguém a escrever num
campo, e fora de um campo, de um contentor que rola de lado, de outro que
rola na vertical e não está no topo, e de quem já tem o dedo
(puxar.js:puxNaoComeca, puxar.js:puxRolaDentro). O eixo decide-se aos 10px,
ao contrário do carrossel dos separadores (navegacao.js:sepArrastoMove): o
que é dele nunca é deste. O indicador sai de debaixo do cabeçalho (z 19) e
segue o dedo com resistência (puxar.js:puxElastico, o limiar a uns 100px de
dedo); armado diz-se pela frente (a seta a três quartos de volta, a seta e o
contorno em cobalto), largar armado lê o estado ao servidor
(nucleo.js:pullNow, forçado), vê a versão (novidades.js:CW.verificarVersao)
e repinta a página onde se está, com a roda da casa no pouso pelo menos meio
segundo; um puxão curto volta sem pedir nada. Sem movimento, a roda fica um
anel parado e o texto «A atualizar» à vista. Uma falha diz-se pela faixa da
sincronização, sem janela. O touchmove que cancela não é passivo e por isso
só se pendura com a página no topo (puxar.js:puxOuvir). A lógica do gesto é
uma função pura (puxar.js:puxPasso: parado, a-puxar, armado, a-atualizar,
a-voltar), provada em testes/puxar.test.js.

O «?» de uma pergunta do formulário é o próprio botão a crescer para 44×44
no dedo, posto para fora da coluna que o rótulo lhe guarda com top e right
negativos (estilos.css:.ct-ajuda): é o tamanho da caixa que o percurso mede,
e um ::after não contava.

Onde uma folha precisa de mais do que a regra geral dá, sobe-o pelos
seletores da sua secção, e não mexendo nas regras base (o .tag, o .tagadd).
Um botão só de ícone pequeno chega a 44×44 com o .btn.sm.so-icone inteiro no
seletor (estilos.css:.btn.sm.so-icone.vg-silenciar, e o mesmo nas fichas e no
formulário do imóvel e na Análise): só com a classe da folha, perdia para a
largura de 36 do .btn.sm.so-icone e para a altura de 40 do .btn.sm no dedo.
O × de um chip ligado ganha a área com um ::after invisível — nas listas é
o dos Movimentos (estilos.css:.mov-chip-x), e o chip que leva ao painel
(estilos.css:.lfm-chip-abre) ganha os 44px pelo mesmo ::after; as filas dos
chips partem em linhas e não rolam de lado. Numa fila que rola de lado, que
cortava o ::after, é o próprio chip que cresce (estilos.css:.plan-modelo).

Cartões e afins são divs com data-click: tornarFocavel dá-lhes tabindex e
role=button depois de cada render e de cada janela
(vistas.js:tornarFocavel; componentes.js:fillModal), e Enter ou Espaço
ativam-nos (o ouvinte de keydown do arranque, em web/app/arranque.js). Por
isso nunca vai um botão dentro de um elemento com data-click: os filhos de
um botão não se anunciam. O alvo do toque e o botão são irmãos — o bloco do
texto que revê e o «Confirmar» ao lado (imovel.js:imvPorConfirmar), como as
linhas dos contratos com os por confirmar (ver «Os Contratos»). Uma linha
com um interruptor é o <label> dele, e o toque no texto chega ao botão
(estilos.css:.fis-linha-toque, estilos.css:.def-cat-fora,
estilos.css:.mov-interr).
Escape fecha a janela de cima (outro ouvinte de keydown, no mesmo
arranque); o Tab fica dentro dela (o terceiro); a janela de baixo fica
inert e aria-hidden (componentes.js:demote); ao fechar, o foco volta ao
gatilho (componentes.js:closeModal). A janela tem role=dialog e aria-modal
(componentes.js:modalLayer). Todo o botão só de ícone leva aria-label
(componentes.js:menu, componentes.js:tagField, componentes.js:fileBlock,
componentes.js:modalLayer; estilos.css:.burger, index.html:#toTop). O toast
tem role=status e aria-live=polite (index.html:#toast).

O sel() é um listbox: o botão leva aria-haspopup, aria-expanded e
aria-controls, a lista role=listbox, as opções role=option e aria-selected; as
setas, o Home e o End andam pelas opções, e o Escape com a lista aberta fecha
só a lista e devolve o foco ao botão (componentes.js:selTecla). Escolher
redesenha as opções pela mesma função do sel() (componentes.js:selOpcaoDesenho):
o on, o aria-selected e o visto ficam só na escolhida, nos mesmos botões, e o
foco fica onde estava (componentes.js:selPick). O nome de uma escolha nunca
se corta: na lista as opções partem em mais linhas (estilos.css:.selopt), e
num formulário o botão mostra o nome inteiro em até duas linhas
(estilos.css:.form .selbtn span); os filtros e os chips do topo ficam numa
linha (testes/sel-nome-inteiro.test.js). Escolher uma opção não tem
ação por omissão: o selPick trava a propagação e o default. Quase todos os
sel() vivem dentro de um <label>, e o label passa ao botão do sel() o clique
que não vem de um botão de dentro; num Chromium de antes de 2026 (o Samsung
Internet 30) ele decide pelo DOM de depois dos ouvintes, com o <span> tocado
já trocado pelo redesenho, e o menu voltava a abrir. O percurso
mede os alvos num ecrã de toque (testes/ui/invariantes.js, a regra 4): o que
fica abaixo de 40px conta-se por tipo, e o teto só desce.

O foco desenha-se: outline em --accent-soft com o contorno em --accent
(estilos.css:input:focus). O campo com erro aponta para si próprio
(estilos.css:.err) em vez de só um toast longe dele.

-webkit-text-size-adjust:100% no body (estilos.css:body) para o iOS não
inflar o texto em landscape; tap-highlight transparente
(estilos.css:-webkit-tap-highlight-color); user-select:none nos controlos e
nos cartões com toque longo (estilos.css:[data-lp] e a regra a seguir).
Quem pediu menos movimento ao sistema recebe menos movimento
(estilos.css:@media(prefers-reduced-motion:reduce)).

Alturas em unidades de ecrã escrevem-se em vh e logo a seguir em dvh
(estilos.css:.modal, estilos.css:.sheet; testes/estilos.test.js): com as
barras do browser à mostra, vh é maior do que o que se vê e o topo da
folha saía por cima. A área segura entra por --inset-* (estilos.css::root,
estilos.css:.brand, estilos.css:header.top, estilos.css:.wrap,
estilos.css:.totop, estilos.css:.tabbar; tema.js:fitInsets). O que rola
por cima da página, ou a cobre, contém o fim: chegar ao fim e continuar não
rola o que está por trás. Levam overscroll-behavior:contain a lista de um
sel() e o menu ⋯ (estilos.css:.selpop, estilos.css:.menupop, que rola
quando o componentes.js:ajustarPop o encolhe), o painel dos filtros
(estilos.css:.fpanel>.card), o corpo de uma janela (estilos.css:.sheet, o
.body), a gaveta e a barra lateral (estilos.css:nav), e as camadas de ecrã
inteiro (estilos.css:.email-portao; o cssText de ajuda.js:showTermsGate,
ajuda.js:showLegalGate, novidades.js:gateAtualizar,
novidades.js:ecraAtualizar, entrada.js:showAuth e do CW.readDoc da Ajuda).
Num Chrome anterior ao 144 o contain numa caixa que não rola não conta (o
Samsung Internet 30 é um 143): a lista e o menu sem nada para rolar não
deixam o dedo arrastar a partir das opções (estilos.css:.selopt, num
@container scroll-state, atrás de @supports). As caixas em linha na página
deixam o fim seguir para a página, de propósito, porque contê-las prendia o
dedo a quem quer descer (estilos.css:.cred-plano, estilos.css:.pnm); o que
rola de lado contém o fim na horizontal, como a fila das abas
(testes/rolagem-contida.test.js). A página tranca por baixo de uma janela ou
da gaveta, repondo a posição ao destrancar (vistas.js:lockPage).

## O que não se faz
Não se dá a uma forma de gráfico o estado premido de um botão. O
tornarFocavel marca-as com role=button para o teclado lá chegar, mas num
SVG um transform não é uma reação — é o desenho a mudar de sítio, e a
origem não é o centro da forma (estilos.css:svg [role="button"]:active).

Não se decora uma vista pegando no HTML que ela acabou de gerar, metendo-o
num nó avulso e mexendo-lhe: pede-se um ponto de extensão à vista, e ela
chama-o enquanto se escreve (lista-movimentos.js:txLinhaExtra é o primeiro;
quem o substitui é cloud/selecao.js). Medido com 500
movimentos, o ida-e-volta custava 36 dos 40 ms de cada pintura dos
Movimentos — e, pior do que o tempo: enquanto for assim, nenhuma repintura
parcial é segura, porque uma linha repintada sozinha nasce sem as
decorações e ninguém dá por isso.

Não se escreve uma duração ou uma curva à mão: cita-se o token
(estilos.css:--medio, estilos.css:--curva).

Não se pinta o premido com a cor do :hover: com rato, o ponteiro fica em
cima depois do clique e o toque seguinte deixa de mudar coisa nenhuma
(estilos.css:--press; testes/estilos.test.js varre a folha à procura de
pares iguais).

Não se anima a altura de uma dobra a partir de uma linha medida pelo
conteúdo: foi tentado com grid-template-rows 0fr→1fr na dobra dos
formulários, que nasce de um display:none, e ficou presa aberta
(estilos.css:.fold.entra.open>.fold-body, a nota por cima). Num nó vivo, com
1fr e 0fr escritos e a classe trocada, interpola: as secções da gaveta e o
cartão «Por confirmar» da Agenda (estilos.css:.navsec-corpo,
estilos.css:.cal-pend-corpo).

Não se põe uma animação de entrada sem um portão que diga que alguém a
pediu. Um nó novo não é um gesto: a leitura de fundo recria tudo cada vez
que o servidor traz alguma coisa nova (vistas.js:render e a marca .entra;
navegacao.js:cntNovo; componentes.js:toggleFold).

Não se escalona com :nth-child o que tem irmãos que não são da série (as
barras de um SVG têm o eixo pela frente: graficos.js:atrasoEntrada).

Não se usa <select>, confirm(), alert() nem prompt() do browser: destoam e
não vestem o tema (o banner de web/app/componentes.js;
componentes.js:closeModal).

Não se passa uma data local pelo toISOString (prazos.js:pzIso).

Não se escreve uma altura em vh sem o par em dvh (estilos.css:.sheet;
testes/estilos.test.js).

Não se declara color-scheme só «light» (index.html:<meta name="color-scheme">).

Não se escreve um hex fora do :root e da PAL sem um comentário a dizer
porquê (as cores do mosaico, estilos.css:.mosaico-t1, são o exemplo
com licença).

Não se pinta de vermelho o que não destrói: recusar um planeado desta vez
vai no ⋯, sem opção danger (planeados.js:pendMenuItens), e o «Recusar» de um
pedido de partilha, de um pedido para entrar num grupo ou de um convite de
ligação é o botão secundário (partilha.js:linhasDosPedidos).

Não se pergunta «tens a certeza?» ao que é frequente e reversível: dá-se
Anular (movimento.js:delTx). E não se apaga sem rede o que não volta
(componentes.js:delFileConfirm).

Não se põe um «Confirmar» primário igual ao Guardar num botão que destrói
(componentes.js:confirmModal).

Não se pergunta «sair sem guardar?» por causa de valores que a app
preencheu sozinha (componentes.js:openModal, o isTrusted), nem a Guardar
e Cancelar (componentes.js:closeModal).

Não se deixa um menu crescer até ao espaço disponível
(componentes.js:posicaoPop) nem ficar cortado pelo corpo da janela
(componentes.js:ajustarPop).

Não se usa text-transform:capitalize em datas (calendario.js:vCalendar).

Não há painel de filtros com rascunho e botão «Aplicar» (vistas.js:lfSel).

Não se abre por omissão uma lista longa na visão geral
(planeados.js:pendShut).

Não se regista um ouvinte numa MediaQueryList criada de fresco (tema.js:mq).

Não se sobrepõe o aspeto de uma classe semântica com utilitários avulsos:
faz-se uma classe nova, como o cabeçalho de cada imóvel nos Contratos
(estilos.css:.ct-grupo-cab) e o título do mês nos Movimentos
(estilos.css:.mov-mes), em vez do .section-title com um utilitário por
cima.

Não se desenham ícones como caracteres de texto (✕, ✓) nem se colam
emojis: entra-se no ic() (icones.js:ic).

Não se escreve uma função sem comentário com Recebe e Devolve: o gerador
de docs rebenta (scripts/gerar-docs.js).

Não se mostra uma ação que o cargo não permite: pergunta-se pode() antes
(acessos.js:pode; componentes.js:lpMenu), e um colaborador nunca entra em
ownerIds, quotas ou contas entre proprietários (acessos.js:souDono).

Não se escreve um on…= nem um style= no HTML, não se cria uma folha por
JavaScript e não se chama setAttribute('style'): a política não os aplica e não
dá erro nenhum — fica um botão que não responde ou um ecrã despido, e o
servidor não sabe de nada. Os eventos vão nos cinco atributos declarados
(web/app/eventos.js) e os estilos na folha (web/estilos.css); o
testes/csp.test.js varre a app à procura deles.

Não se usa new Function nem eval: a CSP não tem 'unsafe-eval' (worker/src/index.js:CSP,
a que o worker põe na app, igual à do web/_headers),
e o que se constrói assim não corre — a folha das opções de uma visita (a do
lpMenu) não abria. Uma ação que tem de ir como texto e como função escreve-se das
duas maneiras, lado a lado (visitas.js:visOpcoes). O mesmo vale de fora para
dentro: um predicado passado em TEXTO ao Playwright — um page.evaluate('…'),
um waitForFunction('…') — é avaliado com eval dentro da página e é recusado na
mesma, ora no arranque ora a meio. As cenas e as esperas do percurso passam
funções (testes/ui/percorrer.js).

Não se põe um valor entre plicas numa ação da app sem jsq (formato.js:jsq):
no data-click="…" e nos quatro irmãos que o eventos.js lê, que levam o mesmo
texto. Quando a ação se escreve com setAttribute, e não dentro de HTML, o
escape é o jsqBruto (formato.js:jsqBruto), sem o esc(): o browser não desfaz
entidades ao ler um atributo posto assim, e um id com & chegava partido à
função. Nem um id, que os de
uma cópia colada ou do registo de outra pessoa vêm de fora; e um id que chega
de fora passa pela forma dos do servidor antes de entrar na base
(dados.js:idSeguro). As páginas do worker não têm ações destas: vivem debaixo
da CSP_ESTRITA, sem ação nenhuma, e o back office passa os valores em
data-arg, pelo esc() (a armadilha do guião do /equipa).

Não se cola texto de quem usa em HTML sem esc(). Os componentes que recebem
texto escapam-no dentro, e quem chama passa-o cru: o título e o resumo de uma
dobra (componentes.js:fold), o rótulo, o valor e a percentagem da legenda de
um gráfico (graficos.js:legend) e a chave e o valor de uma linha do contrato
(contrato.js:ctKv). Passar-lhes um valor já escapado mostra «&amp;» no ecrã.
Um componente que recebe HTML de propósito di-lo no nome da opção e no
comentário, como o hint do fileBlock (componentes.js:fileBlock); o dec()
formata, mas não escapa. Um atributo leva esc() mesmo quando o valor vem do
código, como o id de um cartão da Visão geral (painel-geral.js:vgCard) e o
type de um campo dos filtros (vistas.js:lfCampoNaGrelha). Os valores das
Definições também são de quem usa: são um registo, e uma cópia importada
pode trazê-los com HTML, por isso o aumento anual e o imposto do selo entram
pelo esc(dec(…)) (contrato.js:ctBody, imovel.js:loanSect).

Não se cria um object URL sem quem o revogue: a descarga revoga a anterior
(web/app/anexos.js:descarregarBlob), a imagem aberta revoga o dela ao fechar,
e as miniaturas têm teto (web/app/anexos.js:guardarMiniatura).

Não se pinta dinheiro negativo de vermelho nem um atraso de laranja: .neg é o
que sai, .perigo é o perigo (estilos.css:.pos).

Não se marca um cartão tocável com uma borda colorida à esquerda: o que se
toca diz-se pelo hover, pelo premido e pela seta (estilos.css:.card.tap).

Não se põe um botão dentro de um elemento com data-click: o tornarFocavel
dá-lhe role="button", e os filhos de um botão não se anunciam
(vistas.js:tornarFocavel).

Não se parte por media query uma grelha que vive ao lado da navegação
lateral: parte-se pela largura do cartão, com uma container query
(estilos.css:.card.def-tabela).

Não se escreve o número cru do JavaScript num value=
(imovel.js:imvEurosNoCampo).

## Dívidas de design conhecidas
O que já está fora destas regras, por ordem de gravidade. Não está
corrigido: cada uma tem o sítio, para quem lhe pegar. Uma dívida que fecha
sai daqui no mesmo commit, e vai para o diário com a data.

Baixa. O tornarFocavel (vistas.js:tornarFocavel) dá tabindex e role=button a
tudo o que tem uma ação declarada, e nos gráficos isso ainda apanha as fatias do donut
com onPick (graficos.js:cDonut): cada fatia é uma forma de SVG anunciada como
botão, e a mesma categoria é outra paragem do Tab logo a seguir, no item da
legenda (graficos.js:legend), que faz o mesmo. As barras, as linhas e as
barras horizontais já não têm toque próprio (o diário, 2026-09-08). Quem lhe pegar
deixa a fatia fora da ordem de tabulação — o tornarFocavel a saltar o que está
dentro de um <svg>; o dedo e o rato continuam a entrar na categoria por ela —
e fica a legenda como a porta do teclado.

Baixa. Três desenhos para «contador pendente»: nav a .cnt, .tabbar a .cnt
e #hdrBell .cnt (estilos.css:nav, estilos.css:.tabbar, estilos.css:#hdrBell),
os dois últimos com corpos quase idênticos (só muda o lado) escritos duas
vezes.

Baixa. Ícones fora do ic(): o burger, o fecho do menu e o «topo»
(estilos.css:.burger, index.html:.fecha-gaveta, index.html:#toTop) trazem
SVG escrito à mão em vez de ic(), porque vivem no HTML estático, antes de o
ic() existir; o X da janela e o limpar da pesquisa das listas já são o
ic('x') (componentes.js:modalLayer, vistas.js:lfBarraHtml).

Baixa. Os botões de apagar do fileBlock fixam min-width e min-height de
40px por utilitários (componentes.js:fileBlock), repetindo em todos os ecrãs o
que estilos.css:@media(pointer:coarse) já dá só no toque.

Baixa. O dia de pagamento dos contratos aceita 1 a 31
(contrato.js:collectCt; planeados.js:syncContractRec) enquanto as
prestações automáticas das hipotecas ficam em 28
(planeados.js:syncLoanRec). Não é bug, porque o nextDate prende ao último
dia do mês, e o formulário do contrato di-lo («Num mês que não tenha esse
dia (o 31 em abril), conta o último dia do mês.», contrato.js:ctBody); mas
são duas regras para o mesmo conceito, e nada diz porque as prestações
ficam em 28.
