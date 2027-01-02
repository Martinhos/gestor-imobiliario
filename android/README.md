# Rendorium — app Android

Concha nativa (WebView) que carrega a **versão web** publicada em
`https://app.rendorium.com` (o `HOST` do flavor `producao` em `app/build.gradle`,
que a `MainActivity.java` lê de `BuildConfig.HOST`; a app de dev carrega
`https://dev.rendorium.com`, onde só se entra por uma ligação do /test — ver
[Ligações do /test](#ligações-do-test-só-no-dev)) — multi-utilizador, com
sincronização e partilha de casas. A app atualiza-se sem reinstalar: ao
abrir, pergunta ao `/versao.json` que versão está publicada e, havendo uma mais
nova, recarrega-se com ela. Por isso uma publicação da web só chega ao telemóvel
quando sobe a versão (a primeira entrada de `web/avisos.js`) — a cache offline
tem o nome da versão.

O que a concha nativa acrescenta ao site:

| Detalhe | Porquê |
|---|---|
| Ponte `Android.saveAs()` / `Android.openFile()` | Guardar/abrir cópias e o PDF do Anexo F pelo seletor do sistema (o Google Drive aparece como destino). |
| Ponte `Android.abrirPdf(nome, base64)` | Abre um PDF na app de PDF do telemóvel, sem o guardar primeiro (APK 38.0). O ficheiro fica na cache da app e dá-se a ler pelo `FicheirosProvider`, só esse e só para leitura; sem app de PDF, cai no «guardar em». Apaga-se ao abrir o seguinte e no arranque. |
| Ponte `Android.copiaAbrir(nome)`, `copiaEscrever(base64)` e `copiaFechar(inteira)` + `window.__copiaDestino(aberto)` | Guarda a cópia com as fotografias e os documentos, escrita aos pedaços de 768 KB no ficheiro que a pessoa escolheu (`CopiaEmPedacos.java`, APK 39.0). Parar ou falhar a meio apaga o ficheiro incompleto. |
| Ponte `Android.shareText()` | O botão Partilhar da Avaliação abre o menu de partilha do sistema. |
| `Android.scheduleReminders()` | Notificações locais dos movimentos por confirmar/em atraso (AlarmManager), mesmo com a app fechada. |
| Ponte `Android.entrarComGoogleNativo(clientId)` + `window.__googleNativo(estado, token, detalhe)` | Entrar com o Google pela escolha de conta do Android, sem browser (APK 25.0; o fluxo do botão e o detalhe das falhas na 27.0, ver [Entrar com o Google](#entrar-com-o-google-a-escolha-de-conta-do-android)). |
| Ponte `Android.entrarComGoogle(desafio)` + `window.__appVoltou(codigo)` | Entrar com o Google pelo browser: a queda da escolha nativa, e o caminho da APK 24.0 (ver [Pelo browser](#pelo-browser-a-queda)). |
| Ponte `Android.versaoApk()` | A versão da APK (o `versionName`), que a página junta ao relato de uma queda da escolha de conta e mostra no cartão da app nas Definições (APK 27.0). |
| Ponte `Android.descarregarApk()` | Descarrega a APK publicada pelo gestor de transferências do Android, com a sessão da app (APK 28.0, ver [Compilar](#compilar)). |
| Interceção de downloads `blob:` | O WebView não sabe descarregar blobs (CSV, cópias, PDFs). |
| Cookie persistente + `setDomStorageEnabled` | A sessão e a cache local sobrevivem a fechar a app; o service worker mantém a app a abrir offline. |
| Insets da barra de estado e do teclado | Desenho bordo a bordo sem tapar o cabeçalho; a WebView vive numa raiz que ouve os insets, para o teclado (o inset ime) lhe chegar e a caixa de texto tapada subir (APK 26.0, KAN-192). |

## Dois flavors: produção e dev

A app de dev instala-se **ao lado** da de produção, no mesmo telemóvel, e cada
uma carrega o seu domínio. O que as distingue é o *product flavor* (dimensão
`ambiente` em `app/build.gradle`):

| | `producao` | `dev` |
|---|---|---|
| `applicationId` | `pt.gestorimobiliario.app` | `pt.gestorimobiliario.app.dev` (`applicationIdSuffix`) |
| Nome | Rendorium | Rendorium DEV |
| Ícone | casa a branco sobre cobalto liso (`#2952D9`, a cor da marca) | casa a branco sobre âmbar, com «DEV» por baixo |
| `HOST` (`BuildConfig.HOST`) | `app.rendorium.com` | `dev.rendorium.com` |
| `HOST_EQUIPA` (`BuildConfig.HOST_EQUIPA`, desde a 32.0, e `hostEquipa` do manifesto, desde a 33.0) — o back office: abre a app instalada dele, e sem ela fica dentro da WebView (ver [O back office](#o-back-office-a-app-instalada-dele)) | `equipa.rendorium.com` | `equipa-dev.rendorium.com` |
| `ESQUEMA_GOOGLE` (`BuildConfig` e `esquemaGoogle` do manifesto) | `rendorium` | `rendorium-dev` |
| `versionName` | `34.0` | `34.0-dev` (`versionNameSuffix`) |
| Inspeção da WebView (`BuildConfig.INSPECIONAVEL`) | desligada | ligada: o `chrome://inspect` pelo adb (ver [Inspecionar a app de dev](#inspecionar-a-app-de-dev-só-no-dev)) e, desde a 34.0, o diagnóstico da ida ao back office na pílula |
| Recursos | `app/src/main/res` | `app/src/dev/res` sobrepõe-se a main pelo nome (`app_name`, `ic_launcher_background`, `ic_launcher_foreground`) |

O Android distingue apps pelo `applicationId`, e é só por isso que as duas
coexistem — não pela chave de assinatura.

O ícone é adaptativo (`mipmap-anydpi-v26`): o fundo é a cor
`ic_launcher_background` de `values/colors.xml` (o `--marca` do
`web/estilos.css`), o primeiro plano e o monocromático são a casa de
`drawable/ic_launcher_foreground.xml`. Os ícones da PWA saem do mesmo desenho
em `scripts/make-icons.js` (`npm run icons`): mudar um é mudar o outro.

## Ligações do /test (só no dev)

O `dev.rendorium.com` só abre a quem traz a sessão de uma conta de teste, e
essa sessão nasce ao abrir uma ligação do /test do Discord,
`https://dev.rendorium.com/t/entrar?…` (vale 10 minutos; a resposta deixa o
cookie e leva a «/»). A app de dev abre essas ligações: tocar numa no Discord
ou no browser abre a Rendorium DEV, que a carrega no WebView — e o cookie fica
lá, como o de um login.

- **Quem as declara:** só o flavor dev, em `app/src/dev/AndroidManifest.xml`
  (um intent-filter `VIEW` + `BROWSABLE` para `https`, `dev.rendorium.com`,
  caminho `/t/entrar`), que o *manifest merger* junta à `MainActivity` de main.
  A app de produção não declara nada disto.
- **O que a `MainActivity` faz:** se o intent for uma destas ligações (`https`,
  o host igual ao `HOST` do flavor, sem porta nem utilizador, o caminho
  exatamente `/t/entrar`), carrega-a em vez do início; com a app já aberta
  (é `singleTask`) a ligação chega ao `onNewIntent` e carrega-se por cima.
  Abre-se uma vez só: recriar a activity ou voltar pelos recentes não a repete,
  e o «voltar» depois dela sai da app em vez de regressar à sessão de antes.
  Qualquer outro URI é ignorado e a app abre como sempre.
- **A verificação:** o intent-filter tem `android:autoVerify="true"`, e o
  Android confirma-o ao instalar contra
  `https://dev.rendorium.com/.well-known/assetlinks.json`, que o deploy do dev
  escreve com o pacote `pt.gestorimobiliario.app.dev` e a impressão SHA-256 do
  certificado do APK de dev. Verificada, a ligação abre a app sem perguntar.
  Sem a verificação (o ficheiro em falta ou com outra impressão — por exemplo
  um APK assinado com outra chave): no **Android 12+** a ligação abre no
  browser, e só abre a app se se ligar à mão em *Definições › Apps › Rendorium
  DEV › Abrir por predefinição › Adicionar ligação*; no **Android 10 e 11** o
  sistema pergunta com que app abrir.

### O passe do aparelho (só no dev)

A ligação do /test deixa também um **passe do aparelho**: um cookie
(`gi_passe_dev`, HttpOnly, 30 dias, assinado com a `TESTE_CHAVE`) que abre a
porta do dev a esse aparelho, com ou sem sessão. Depois de «Sair», a Rendorium
DEV continua a mostrar o ecrã de entrada, e lá entra-se com o Google ou com uma
conta só do dev (`worker/src/teste.js:passeNovo` e `worker/src/teste.js:portaDoDev`).
O «Sair» apaga a sessão e deixa o passe; uma ligação nova do /test renova-o.
Para o tirar a todos os aparelhos, roda-se a `TESTE_CHAVE`.

## Entrar com o Google: a escolha de conta do Android

A Google não deixa entrar dentro de uma WebView, e o botão dela abria um popup
que, na APK, acabava no browser sem caminho de volta: o ecrã ficava branco
(KAN-189). A APK 25.0 entra pela **escolha de conta do Android**: a lista das
contas Google do aparelho aparece por cima da app, como nas outras apps, sem
browser (o *Credential Manager* com o *Sign in with Google*:
`androidx.credentials` e `com.google.android.libraries.identity.googleid`).

1. No ecrã de entrada, a app vê `window.Android.entrarComGoogleNativo` e desenha
   o seu botão «Continuar com o Google» (`web/cloud/entrada.js`). Ao tocar,
   passa à ponte o client id deste ambiente (o `GOOGLE_CLIENT_ID` que vem do
   `/api/auth/config`: o mesmo código serve produção e dev).
2. A ponte pede uma credencial pelo fluxo do botão do Sign in with Google
   (`GetSignInWithGoogleOption`, desde a APK 27.0) com esse client id como
   `serverClientId`: a lista das contas do aparelho, com a de juntar outra. A
   folha de baixo (`GetGoogleIdOption`, até à 26.0) falha onde esta não falha:
   com os pedidos de início de sessão desligados na conta Google, e no Android
   14+ com várias contas no aparelho. A Google devolve um ID token cuja
   audiência é o cliente web.
3. A ponte chama `window.__googleNativo('token', idToken)`, e a página manda o
   token ao `POST /api/auth/google`, como o botão da web, e entra.
4. Fechar a lista dá `window.__googleNativo('cancelado')`, e a página não diz
   nada. Qualquer outra falha (`'configuracao'`, `'sem-contas'`, `'falha'`)
   faz a página cair no caminho do browser, abaixo: o botão nunca fica morto.
   A queda é calada para a pessoa, mas deixa um relato de erro («Entrada com o
   Google na app: a escolha de conta do Android falhou (<estado>)») com a versão
   da APK, o estado e o detalhe da ponte (a classe e a mensagem da falha, desde a
   27.0), que se lê com `node scripts/ticket.mjs listar --dev` (ou `--prod`).

**O que a consola da Google precisa:** a Google só dá o token a uma app cujo
pacote e certificado estejam num cliente OAuth do tipo **Android**, no mesmo
projeto do cliente web (o do `GOOGLE_CLIENT_ID`). São dois, um por pacote:

| Pacote | SHA-1 do certificado que assina o APK |
|---|---|
| `pt.gestorimobiliario.app` | `9F:06:52:98:4B:F8:33:D5:8F:C0:15:A7:C5:7F:83:E9:94:1F:90:69` |
| `pt.gestorimobiliario.app.dev` | a mesma, enquanto o dev assinar com a chave de produção |

A SHA-1 sai do `apksigner verify --print-certs` do APK; o deploy escreve-a no
resumo de cada corrida (passo «Escrever a SHA-1 do certificado do APK»). Se o
dev passar a ter chave própria (os segredos `ANDROID_KEYSTORE_DEV_*`), a SHA-1
do dev muda, e o cliente Android do `.dev` tem de mudar com ela. Sem os
clientes Android (ou com outra SHA-1), a escolha nativa falha e a app cai no
browser.

Criar os dois, passo a passo (os nomes da consola em português e, entre
parênteses, em inglês, que a consola pode estar em qualquer um):

1. Abrir <https://console.cloud.google.com/auth/clients> com a conta Google
   dona do projeto do login com o Google (é a página «Clientes» da Google Auth
   Platform; o caminho antigo, APIs e serviços › Credenciais › Criar
   credenciais › ID do cliente OAuth, dá no mesmo formulário).
2. No seletor de projeto, no topo, escolher o projeto do Rendorium. É o certo
   quando a lista de clientes tem um do tipo «Aplicação Web» (Web application)
   cujo ID começa por `34372660209-our5uh` — o `GOOGLE_CLIENT_ID` do
   `wrangler.toml`, o mesmo no dev e na produção; 34372660209 é o número do
   projeto.
3. «Criar cliente» (Create client).
4. «Tipo de aplicação» (Application type): **Android**.
5. «Nome» (Name): `Rendorium Android` — só se vê na consola.
6. «Nome do pacote» (Package name): `pt.gestorimobiliario.app`.
7. «Impressão digital do certificado SHA-1» (SHA-1 certificate fingerprint):
   `9F:06:52:98:4B:F8:33:D5:8F:C0:15:A7:C5:7F:83:E9:94:1F:90:69`.
8. O resto fica como está (as definições avançadas, com o esquema de URI
   personalizado, desligadas) › «Criar» (Create). A janela que mostra o ID do
   cliente fecha-se: a app não o usa, só a Google o confere.
9. Repetir do 3 ao 8 com o nome `Rendorium Android (dev)` e o pacote
   `pt.gestorimobiliario.app.dev`, com a mesma SHA-1.
10. A lista fica com três clientes: o Web de sempre (não se mexe nele) e os
    dois Android.

A Google pode levar de uns minutos a algumas horas a aceitar um cliente novo;
até lá a escolha falha e a app cai no browser. Se a consola recusar um par
pacote + SHA-1 por já estar em uso, ele está registado noutro projeto (só
pode estar num): apaga-se lá antes de o criar aqui.

## Pelo browser (a queda)

A APK 24.0 entra sempre por aqui, e a 25.0 só quando a escolha nativa falha.
A entrada vai pelo browser, com um desafio do tipo PKCE (RFC 7636):

1. No ecrã de entrada, a app vê `window.Android.entrarComGoogle` e desenha o
   seu botão «Continuar com o Google» em vez do da Google
   (`web/cloud/entrada.js`). Ao tocar, gera um verificador aleatório, guarda-o
   no `localStorage` (10 minutos) e chama `Android.entrarComGoogle(desafio)`
   só com o desafio, o SHA-256 dele em base64url (43 caracteres).
2. A ponte confere o desafio e abre `https://<HOST>/entrar/google?desafio=…`
   num **Custom Tab** (`androidx.browser`), por cima da app; sem browser que os
   tenha, no browser inteiro; sem browser nenhum, diz-o numa mensagem.
3. A página (`web/entrar/google.html`) entra com a Google e grava a entrada no
   servidor com o desafio (`POST /api/auth/google/app`), que devolve um código.
   Depois devolve a app à frente com `intent://google?codigo=…` para o esquema
   e o pacote do flavor (o botão «Voltar à app», e uma tentativa sozinha).
4. O intent-filter `VIEW` + `BROWSABLE` de `<esquema>://google` (em
   `app/src/main/AndroidManifest.xml`, com o esquema do flavor pelo
   `manifestPlaceholders`) traz a `MainActivity` à frente — o `singleTask`
   fecha o separador que estava por cima. O código vai para `codigoGoogle`
   (`onNewIntent`, ou o `onCreate` se a app tinha morrido entretanto).
5. No `onResume` (e no `onPageFinished`, se a página ainda carregava) a app
   chama `window.__appVoltou(codigo)`; sem código, `window.__appVoltou()`. A
   página troca o verificador e o código pela sessão
   (`POST /api/auth/google/app/trocar`, uso único). Sem código e com um pedido
   pendente, diz junto do botão que a entrada não chegou a acabar.

O esquema é `rendorium` na produção e `rendorium-dev` no dev: as duas apps
instalam-se lado a lado e não podem disputar o mesmo endereço. O endereço de
regresso não leva nada que sirva sozinho — a troca pede também o verificador,
que nunca sai da página da app.

Uma APK de antes da 24.0 (sem `entrarComGoogle`) não mostra o botão da Google:
mostra a frase para instalar a versão nova, com a ligação
`https://rendorium.com/Rendorium.apk` (outro domínio, por isso abre
no browser do sistema, que a descarrega).

No dev entra-se com o Google no aparelho que tem o [passe](#o-passe-do-aparelho-só-no-dev):
depois de «Sair» da conta de teste, «Continuar com o Google» cria (ou retoma)
uma conta só do dev, com o Gmail de quem testa, separada da produção. O
separador do browser da queda não leva os cookies da WebView, por isso a porta
do dev deixa passar sem sessão a página `/entrar/google`, o script dela, o
`/estilos.css`, o `GET /api/auth/config` e o `POST /api/auth/google/app` (que
só grava a entrada); a troca pela sessão fica atrás da porta, feita pela app.

## O back office: a app instalada dele

Desde a APK 33.0 (KAN-512), quem vai da app para o back office (o «Back office»
da pílula Lab, que abre o `/equipa` da app e recebe um 303 para o
`HOST_EQUIPA`) abre a app instalada do back office, a PWA «Rendorium Equipa»
(«Rendorium Equipa DEV» no dev), em vez de o carregar na WebView. A PWA usa os
cookies do browser que a instalou, não os da WebView, por isso o que lhe chega
é o endereço inteiro do 303, com o bilhete de uso único da sessão de teste
(`worker/src/equipa.js:entrarPelaSessaoDeTeste`). O bilhete é uma credencial:
só segue para um destino verificado. A `MainActivity`
(`shouldOverrideUrlLoading` → `abrirNaAppDaEquipa`), só para a página
principal, só no host da equipa e só vinda de outro host (dentro do back
office aberto na WebView, as idas ficam lá):

1. **Há PWA?** As apps cujo filtro declara o host da equipa (um browser
   declara todos, sem host), sem esta APK, vistas pelo `<queries>` do
   manifesto (o `hostEquipa` do flavor). Sem nenhuma, fica na WebView.
2. **No Android 12+, a app aprovada para o domínio.** O intent sem pacote,
   com `FLAG_ACTIVITY_REQUIRE_NON_BROWSER` e `FLAG_ACTIVITY_REQUIRE_DEFAULT`:
   o Android só o lança numa app que não seja um browser e seja a aprovada
   para o domínio — verificada pelo `assetlinks.json` (que é nosso) ou
   escolhida à mão em *Definições › Apps › Rendorium Equipa › Abrir por
   predefinição › Abrir ligações suportadas*. Sem ela, não lança nada.
3. **Senão, a PWA que o Samsung Internet instalou** (desde a APK 34.0,
   KAN-512-2). Ela aparece em *Definições › Aplicações*, mas sem «Abrir por
   predefinição», e o Samsung Internet não lha passa: o endereço ficava num
   separador dele. A APK abre-a pelo nome, com `setClassName` (o pacote e a
   atividade que declara o endereço), mas só depois de o Android confirmar que
   foi o Samsung Internet a instalá-la:
   `PackageManager.getInstallSourceInfo(pacote).getInitiatingPackageName()`
   tem de ser `com.sec.android.app.sbrowser`, e esse Samsung Internet tem de
   ter o certificado conferido. O Android guarda quem iniciou cada instalação,
   e nenhuma app o muda; uma app descarregada pelo browser e instalada pelo
   instalador do Android tem o instalador como iniciador, e não passa. Se a
   atividade do endereço não se deixar abrir, abre-se a PWA pelo ícone
   (`getLaunchIntentForPackage`), sem o endereço.
4. **Senão, o browser dono da PWA.** O pacote que a WebAPK declara na chave
   `org.chromium.webapk.shell_apk.runtimeHost` (ou, sem ela, o browser que o
   Android usa para o endereço), só se for o Chrome ou o Samsung Internet com
   o certificado conferido (`PackageManager.hasSigningCertificate`, SHA-256
   da lista de browsers privilegiados da Google). O intent vai com o pacote
   fixo desse browser. O Chrome verifica a assinatura da WebAPK dele e, no
   Android 12+, abre-a para o intent que lhe chega. O Samsung Internet não o
   documenta: ou abre a PWA, ou abre o endereço num separador dele.
5. **No Android 10 e 11, ou sem destino verificado:** fica na WebView, como na
   APK 32.0. No 10 e no 11 não há aprovação de domínio, e uma app qualquer
   que declarasse o host recebia o bilhete.

O que a PWA declara (a chave `runtimeHost`, o filtro) não é de confiança:
decide só **para que browser** vai o endereço, e esse é verificado pelo
certificado. Uma app que finja ser a PWA leva, no pior caso, o endereço a um
separador do Chrome ou do Samsung Internet do próprio telemóvel. O endereço
nunca vai para o registo, para a consola nem para um aviso. As APK anteriores
à 33.0 abrem o back office na WebView, como sempre.

**O diagnóstico (só na APK de dev, desde a 34.0).** Cada ida deixa uma linha
(`MainActivity.linhaDoDiagnostico`): o host, as apps que o declaram (no
máximo três, e só essas), com quem iniciou a instalação de cada uma, se ficou
confirmada, se o filtro do endereço tem `DEFAULT`, se a atividade se deixa
abrir e os primeiros 8 carateres do SHA-256 do certificado, e o que se fez.
Nunca o endereço. A pílula do Lab mostra-a ao abrir
(`Android.diagnosticoBackOffice()`, `web/cloud/qa.js:qaPintarDiagnostico`). A
APK de produção devolve sempre vazio, e nada sai do telemóvel.

## Notificações no telemóvel (Firebase Cloud Messaging)

Desde a APK 35.0 (KAN-527-6) o servidor manda avisos para o telemóvel pelo
Firebase Cloud Messaging (FCM): o primeiro é o pedido da equipa para ver a
conta, e os que vierem usam o mesmo canal
(`worker/src/lib/push.js:notificar`).

- **Um projeto Firebase só**, com as duas apps Android
  (`pt.gestorimobiliario.app` e `pt.gestorimobiliario.app.dev`), sem o
  Google Analytics. Sem o plugin `google-services` nem o
  `google-services.json`: o `FirebaseApp` inicializa-se à mão
  (`Push.java:iniciar`, no arranque do processo pela `RendoriumApp`) com os
  quatro valores que o `app/build.gradle` põe no `BuildConfig`.
- **Os valores** vêm das variáveis do repositório no GitHub (Actions ›
  Variables: não são segredos, vão dentro da APK; um segredo com o mesmo nome
  também serve, e a variável ganha), que o passo «Compilar APK» do
  `deploy.yml` passa ao Gradle: `FIREBASE_PROJECT_ID`, `FIREBASE_SENDER_ID` (o
  número do projeto), `FIREBASE_API_KEY`, `FIREBASE_APP_ID` (a app de
  produção) e `FIREBASE_APP_ID_DEV` (a de dev). Nesta máquina, com
  `-PFIREBASE_...` ou no `~/.gradle/gradle.properties`. Um valor sem a forma
  certa conta como em falta. **Sem eles, a APK compila na mesma, com as
  notificações desligadas**, e o Gradle di-lo na corrida («Notificações: …»).
- **O registo** é pelo FID (Firebase Installation ID; o `getToken` e o
  `onNewToken` estão descontinuados desde a 25.1.0), e só quando há sessão na
  WebView: o registo automático do FCM está desligado no manifesto. O FID
  chega ao `PushServico.onRegistered` e vai para o servidor
  (`POST /api/push/aparelho`) **pelo nativo, com os cookies da WebView**:
  nunca passa pela página, nem pelo registo, pela consola ou por um Toast.
  Repete-se quando a sessão ou o FID mudam (outra conta no mesmo telemóvel
  fica com o aparelho) e uma vez por dia. Sair da sessão larga-o no servidor.
- **O estado e o diagnóstico** (KAN-527-13, APK 36.0). O cartão
  «Notificações» só diz «Ligadas» depois de o servidor responder 2xx ao
  registo; antes, «A ligar…»; numa falha, «Não deu para ligar», com «Tentar
  outra vez». O `register()` e o `getId()` da Google devolvem um `Task`: a
  falha chega no ouvinte, nunca numa exceção. Cada passo fica guardado na app
  (`Push.java:guardarDiag`), com um código fixo e a mensagem da exceção limpa
  (`Push.java:limparMensagem`): `sem-firebase`, `sem-sessao`, `a-largar`,
  `a-pedir-id`, `instalacao-falhou`, `registo-falhou`, `a-espera-do-servidor`,
  `servidor-<HTTP>`, `sem-rede` e `registado`. A página lê-o
  (`Android.avisosDiagnostico()`) e relata cada falha nova ao servidor
  (`/api/reports`, «push: <código> (<mensagem>)»), que se lê com
  `node scripts/ticket.mjs listar --dev`. Uma `instalacao-falhou` com «API key
  not valid» ou «… are blocked» é da chave da API na consola da Google
  (tem de deixar a Firebase Installations API e a FCM Registration API, e as
  duas apps Android).
- **O «Desligar» e o «Ativar» seguinte** não se atropelam: o largar espera
  pelo `unregister()` e pelo `delete()` da Google, um depois do outro, e só
  depois o registo volta a pedir-se.
- **As mensagens** são só de dados; é a `PushServico` que as mostra
  (`Push.mostrar`), no canal «Avisos da conta» (`avisos`), com a casa do
  ícone da app (`ic_aviso`). Tocar abre a app na ligação, só se for do host
  do flavor (`Push.enderecoDaLigacao`); senão, a página inicial.
- **A autorização** das notificações (Android 13+) pede-se como a dos
  lembretes, e de novo quando há sessão, uma vez por abertura.
- **O servidor** precisa do segredo `FCM_CONTA_DE_SERVICO` (o JSON da conta
  de serviço) nos dois workers; sem ele não manda nada e não falha.

## Compilar

O APK é compilado e assinado automaticamente pelo GitHub Actions a cada deploy,
nos dois ambientes: o `main` compila o flavor `producao` e o `dev` o flavor
`dev`. O deploy copia-o para `web/Rendorium.apk` (até à 27.0 chamava-se
`gestor-imobiliario.apk`; o worker leva o caminho antigo ao novo, com um 301),
e fica disponível para download nas **Definições** da própria app web de cada
ambiente (em `dev.rendorium.com` é o APK de dev, atrás da porta).

Dentro da APK, as Definições mostram o cartão «App para Android» com a versão
instalada (`Android.versaoApk()`) e, quando o `/versao.json` diz uma publicada
mais nova (o campo `apk`, que o `scripts/versao.js` lê do `versionName` do
`app/build.gradle`), o botão «Descarregar a versão nova». Da APK 28.0 em diante
o botão chama `Android.descarregarApk()`, que entrega o APK ao gestor de
transferências do Android com os cookies da WebView (a sessão e, no dev, o
passe, que a porta pede): fica em Transferências/Rendorium.apk, e tocar na
notificação instala. Nas anteriores, em produção, o botão é a ligação para
`https://rendorium.com/Rendorium.apk`, que abre no browser; no dev não há botão.

Localmente (JDK 17 + Android SDK):

```bash
./gradlew assembleProducaoRelease
./gradlew assembleDevRelease
```

O APK fica em `app/build/outputs/apk/<flavor>/release/app-<flavor>-release.apk`
(`app-producao-release.apk`, `app-dev-release.apk`). O `assembleRelease` a secas
compila os dois.

## Inspecionar a app de dev (só no dev)

Há defeitos que só o telemóvel mostra (o piscar do KAN-245 nunca apareceu no
PC). Da APK 30.0 em diante, a app de dev liga a depuração da WebView
(`WebView.setWebContentsDebuggingEnabled`, com o `BuildConfig.INSPECIONAVEL`
do flavor, antes de criar a WebView, na `MainActivity`): com o adb ligado ao
telemóvel, a página dela abre-se nas DevTools do Chrome (o `chrome://inspect`)
ou por CDP, para medir no próprio aparelho (traços, camadas, fotogramas). A de
produção nunca se deixa inspecionar.

Uma vez por telemóvel (Samsung, com o Android 11 ou mais recente):

1. No telemóvel: Definições › Acerca do telemóvel › Informações do software,
   sete toques em «Número de compilação» (ficam as Opções de programador);
   depois Opções de programador › Depuração sem fios, ligada, com o telemóvel
   e o computador na mesma rede.
2. Em «Emparelhar dispositivo com código», o telemóvel mostra o endereço, a
   porta e o código: `node testes/ui/telemovel.mjs --emparelhar
   <endereço>:<porta> <código>`.

### O percurso no telemóvel

Com a app de dev aberta numa conta do `/test`, e o ecrã aceso:

```
node testes/ui/telemovel.mjs
```

Acha o adb (`~/Android/platform-tools`, o Android SDK, o PATH ou a variável
`ADB`), o telemóvel e a página da app, corre nela as vistas e as cenas do
percurso, e deixa as capturas e o `resumo.json` em
`testes/ui/relatorio/telemovel/`, com o tamanho, a densidade e o tema do
aparelho. No fim desfaz o `adb forward` e pára o servidor do adb, se foi ele que
o arrancou. Sai com 0 se está tudo bem, 1 se achou defeitos e 2 se não chegou a
correr (e diz o que falta fazer).

- `--ligar <endereço>:<porta>`, com os do ecrã principal da Depuração sem fios,
  quando o adb não acha o telemóvel sozinho.
- `--samsung`: a mesma página no Samsung Internet, com esse separador e mais
  nenhum aberto.
- `--sem-fotos`: só as medidas.

Só toca no `dev.rendorium.com` com uma conta do `/test` aberta, e é o servidor
que o confirma; a produção e a conta de uma pessoa recusam-se antes de qualquer
toque. A página corre em ensaio (`testes/ui/aparelho.js`): os dados de exemplo
ficam em memória, nada se grava no telemóvel nem chega ao servidor, e no fim a
app recarrega-se como estava. Se o computador se desligar a meio, recarrega-se
sozinha ao fim de um minuto.

### À mão, nas DevTools

O emparelhamento é o mesmo (`adb pair <endereço>:<porta> <código>`, e `adb
connect <endereço>:<porta>` com a porta do ecrã principal, que é outra). Com a
app de dev aberta: `adb shell cat /proc/net/unix | grep devtools` dá o
`webview_devtools_remote_<pid>`, e `adb forward tcp:9222
localabstract:webview_devtools_remote_<pid>` abre-o em
`http://127.0.0.1:9222/json` (o Chrome do computador vê-o sozinho no
`chrome://inspect`).

## Assinatura

A chave é fixa — sem isso cada compilação usaria uma chave diferente e o Android
recusaria instalar a atualização por cima da anterior —, mas **não vive no
repositório**. Vive em dois sítios:

- **No CI**, nos segredos `ANDROID_KEYSTORE_B64` (a chave em base64) e
  `ANDROID_KEYSTORE_PASS`. O deploy escreve-a no disco do runner antes de
  compilar, e o runner morre com o trabalho.
- **Nesta máquina**, em `android/keystore.properties`, que o `.gitignore` cobre:

```properties
storeFile=app/release.keystore
storePassword=…
keyAlias=gestor
keyPassword=…
```

Sem chave, o `assembleDebug` compila com a chave automática do Android e o
`assembleRelease` para com uma mensagem a dizer o que falta.

### Chave de dev

O flavor `dev` assina com uma **chave de dev** quando ela existe; sem ela, cai
na chave fixa de produção, e o Gradle diz qual usou (uma linha «Assinatura:
producao -> …; dev -> …» ao configurar; o deploy escreve-o também no resumo da
corrida). A chave de dev é opcional porque a coexistência das duas apps vem do
`applicationId`, não da chave. Vale a pena tê-la para não andar a usar a chave
de produção em cada push ao `dev` — e, ao contrário da de produção, pode
tratar-se como descartável: se se perder, faz-se outra e reinstala-se a app de
dev, que ninguém tem senão quem programa.

Criar uma (o `.gitignore` cobre `app/*.keystore`):

```bash
keytool -genkeypair -v -keystore app/dev.keystore -alias dev -keyalg RSA -keysize 2048 -validity 10000
```

Onde o Gradle a vai buscar:

- **No CI**, nos segredos `ANDROID_KEYSTORE_DEV_B64` (a chave em base64) e
  `ANDROID_KEYSTORE_DEV_PASS`. Fora de produção, o deploy escreve-a no disco do
  runner como `ANDROID_KEYSTORE_DEV_FILE` e nem toca na de produção; se faltar
  um dos dois segredos, escreve a de produção e deixa no resumo da corrida que
  o APK de dev foi assinado com ela.
- **Nesta máquina**, nas linhas `dev*` do mesmo `android/keystore.properties`
  (ou nas variáveis `ANDROID_KEYSTORE_DEV_FILE`, `ANDROID_KEYSTORE_DEV_PASS`,
  `ANDROID_KEYSTORE_DEV_ALIAS`, `ANDROID_KEY_DEV_PASS`):

```properties
devStoreFile=app/dev.keystore
devStorePassword=…
devKeyAlias=dev
devKeyPassword=…
```

### A chave anterior está comprometida

Até setembro de 2026 a chave e a palavra-passe estavam neste repositório. Quando
ele passou a público, qualquer pessoa ficou a poder assinar um APK com a
identidade da app — e o Android aceitaria esse APK como atualização por cima do
que as pessoas têm instalado. Por isso a chave foi substituída.

Reescrever o histórico não resolveria nada: a chave antiga já esteve exposta e
conta-se como perdida para sempre. O que muda é que a nova nunca lá entra.

**Consequência para quem já tem a app:** o próximo APK não instala por cima. É
preciso desinstalar e voltar a instalar. Quem tiver conta na nuvem recupera tudo
ao entrar; quem usa a app só neste aparelho deve guardar uma cópia antes, em
**Definições → Importar e cópias**. O aviso está no botão de descarregar, dentro
da app.

## Especificações

- `applicationId`: `pt.gestorimobiliario.app` (produção) · `pt.gestorimobiliario.app.dev` (dev)
- Mínimo: Android 10 (API 29) · Alvo: Android 15 (API 35)
- AGP 8.7.3 · Gradle 8.9 · JDK 17
- Dependências: `androidx.webkit`, `androidx.core`, `androidx.browser` (Custom Tabs),
  `androidx.credentials` + `credentials-play-services-auth` 1.3.0,
  `com.google.android.libraries.identity.googleid` 1.1.1 (a escolha de conta Google)
  e `com.google.firebase:firebase-messaging` 26.0.3 (as notificações no telemóvel)
