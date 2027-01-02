# Armadilhas conhecidas

Coisas que já morderam alguém neste projeto. Cada uma custou uma tarde;
ler isto custa cinco minutos.

## O guião do /equipa é um String.raw
Todo o JavaScript do back office vive em worker/src/equipa-guiao.js, num
String.raw, e o worker serve-o tal e qual em `/equipa/guiao.js` (só a quem
tem sessão de equipa): o que se escreve é o que o browser recebe, e uma
quebra ou uma plica escapada escrevem-se como em qualquer JavaScript. Viveu
num template literal normal, em que o servidor cozia o texto antes de o
servir — uma quebra escrita com uma barra só virava uma quebra verdadeira a
meio de uma string, SyntaxError no browser e a página inteira morta em «A
carregar…». Ficam três regras. Nem crases nem `${` lá dentro, que é o que um
String.raw ainda interpreta. Nenhum `on…=` nem `style=` no HTML que o guião
monta: a página vive debaixo da CSP_ESTRITA, sem `'unsafe-inline'`, e o
browser não os corre nem os aplica, sem erro nenhum no servidor. Um clique
escreve-se com `comAcao('nome', [valores])` (o Enter num campo com
`ligarA('enter', …)`, o change com `ligarA('mudar', …)`), que dá
`data-acao="nome"` e os valores em `data-arg`, `data-arg2` e `data-arg3`,
cada um pelo `esc()`; o nome tem de estar na tabela `ACOES`, que é a única
coisa que os três ouvintes das ações chamam (há mais ouvintes no document:
ver a armadilha a seguir); e a aparência vai por classes
do CSS_EQUIPA. O equipa-guiao.test.js confere as crases e faz parse do guião
gerado por papel — se rebentar aí, foi isto —, e o csp-paginas.test.js
confere que nem a página nem o guião trazem nada que a CSP recuse. E os
dados da sessão entram no `<script type="application/json">` pelo
`paraScript` da vista, nunca por um JSON.stringify cru: um nome com
`</script>` fechava o bloco.

## O back office tem um quarto ouvinte no document, e não chama ações
Os três ouvintes das ações (o click, o keydown do Enter e o change) passam
pelo worker/src/equipa-guiao.js:despachar, que só corre o que está na tabela
`ACOES`. O quarto, o do `input`, não passa: a cada tecla num campo acerta o
contador de caracteres do campo que tem `data-contar`
(worker/src/equipa-guiao.js:contarCaracteres) e tira o erro de qualquer campo
com `aria-invalid="true"` (worker/src/equipa-guiao.js:marcarErro, com o id
do campo e o texto vazio). Morde de três maneiras. Não há `ligarA('input',
…)`: uma ação em `ACOES` nunca corre enquanto se escreve, e quem precisa de
reagir à escrita põe um atributo que este ouvinte leia ou tem o seu próprio
ouvinte — como a pesquisa do kanban, no campo #kbQ, com a espera de 300 ms
(worker/src/equipa-kanban-filtros.js:kbPesquisar). Um campo marcado com erro
perde-o à primeira tecla, mesmo que o que se escreveu continue errado: a
validação que o quer manter volta a marcá-lo no Enter ou no change. E o erro
encontra-se pelo id (o campo e o `<id>Erro`): um campo com `aria-invalid`
sem id fica vermelho depois de corrigido. Não são os únicos ouvintes que não
chamam ações: o do Escape fecha a gaveta do telemóvel
(worker/src/equipa-guiao.js:fecharGaveta), e os pedaços do kanban juntam os
seus — o dos filtros escuta o keydown e o click na captura e, com uma lista
ou o painel abertos, o Escape fica por ali (stopPropagation), e a gaveta não
o vê (worker/src/equipa-kanban-filtros.js:kbSelFechar,
worker/src/equipa-kanban-filtros.js:kbFiltrosFechar). Quem conta os ouvintes
do document para saber o que uma tecla faz tem de contar todos.

## node:sqlite não aceita ?1 repetido
A D1 aceita parâmetros numerados (`?1` usado duas vezes); o node:sqlite
dos testes não — dá «column index out of range». O duplo de teste
(testes/lib/bd.js) traduz automaticamente, mas se vires esse erro num
teste novo, é quase de certeza SQL com parâmetros numerados a passar por
um caminho que não traduz.

## Os assets respondem antes do worker
Por omissão, um pedido que bata num ficheiro estático (ex.: `/` →
index.html) é servido SEM o worker correr. O host-branching (landing no
apex, app no resto) só funciona porque `run_worker_first = ["/"]` está no
wrangler.toml. Se adicionares outra rota que colida com um ficheiro
estático, tens de a acrescentar lá.

## Definir routes desliga o workers.dev
`custom_domain = true` no wrangler.toml desativa o endereço workers.dev
por omissão — e as instalações antigas vivem lá. O `workers_dev = true`
explícito é obrigatório e não pode sair.

## Os secrets só chegam ao worker num deploy
Mudar um secret no GitHub não muda nada no worker: são os passos «Juntar os segredos» e «Publicar o worker e os segredos» do deploy que os gravam,
junto com o código, numa versão só do worker. Depois de corrigir um secret,
corre o deploy do ambiente certo — senão o worker continua com o valor antigo
(foi assim que a validação do endpoint do Discord «falhou» com a chave
certa no GitHub e a errada no worker). E o contrário não acontece sozinho:
o deploy junta os segredos aos que o worker já tem, e um que saia do GitHub
continua no worker até alguém o apagar lá, à mão.

## Cada token do Cloudflare no seu sítio
O token de deploy (conta inteira: workers, D1, KV, R2, DNS) vive só no
GitHub Actions e NUNCA entra no runtime de um worker. O worker recebe
tokens dedicados e mínimos (CF_EMAIL_TOKEN para o Email Routing,
CF_ANALYTICS_TOKEN só de leitura). Já houve um fallback que publicava o
token de deploy no worker — não voltar a isso. Nos workflows, o token de
deploy vai só no `env:` dos passos que falam com a Cloudflare (trazer e
guardar o estado do terraform, o terraform, as migrações, a publicação, o
recuo e o limpar-dev), nunca no `env:` do workflow nem no de um job: aí
todos os passos o leem, incluindo as ações de terceiros e o build do Gradle
(testes/seguranca-entrega.test.js).

## Bots separados, chave partilhada
Produção e dev têm aplicações Discord distintas (o endpoint das
interações é da aplicação, não do servidor), logo tokens de bot
diferentes. As ligações do /test são cifradas com a TESTE_CHAVE — a
mesma nos dois ambientes — precisamente porque o token do bot deixou de ser partilhado.
Sem a TESTE_CHAVE (nem o token do bot) num worker, o
ambiente de teste recusa em vez de assinar: o /t/entrar responde 503 com
uma página a dizer o que falta, o /test responde com o aviso, e a rota do
back office também dá 503 — chegou a assinar com uma chave escrita no
código, que qualquer um podia usar. No ambiente de dev, qualquer secret `<NOME>_DEV` tem
precedência sobre o partilhado — e para os webhooks e canais do Discord
o `_DEV` é obrigatório quando o servidor de dev é outro: o deploy resolve
cada destino no Discord e recusa sair com um que aponte para o servidor
errado (passo «Conferir o destino dos avisos»). Os nomes enganam:
`DISCORD_DEV_WEBHOOK` é o canal de quem programa; `DISCORD_DEV_WEBHOOK_DEV`
é esse canal no servidor de dev.

## Objetos indexados por input do utilizador
`ACOES[acao]` com `acao = 'constructor'` devolve uma função herdada — e
chamada com `(env, …)` já devolveu o env inteiro, segredos incluídos.
Usa sempre `Object.prototype.hasOwnProperty.call(mapa, chave)` antes de
indexar com o que vem de fora.

## O correio tem regras próprias
`enviarEmail` é um no-op sem RESEND_API_KEY (a app funciona na mesma);
fora de produção o assunto leva o prefixo do ambiente; e um destinatário
`@teste.rendorium.com` é redirecionado — para o email do dev que criou a
conta (registado via /test email:…) ou para test@rendorium.com. Nunca
assumas que o destinatário final é o que passaste.

## Mudar o legal.js implica subir a versão
Qualquer alteração de substância aos termos ou à privacidade exige subir
`VERSION` no web/legal.js E `TERMS_VERSION` no worker/src/lib/http.js
(iguais). É isso que avisa toda a gente e faz a versão nova valer 30 dias
depois: ver «Uma versão nova dos Termos».

### Uma versão nova dos Termos (worker/src/lib/termos.js, KAN-582)
Desde a versão de 01/01/2027 (`TERMOS_PASSAGEM`), a aceitação não se volta a
pedir: quem continua a usar a app 30 dias depois do aviso aceita a versão nova.
Antes de publicar uma:
- **Precisa de um sim?** Cobrar, mudar as condições do ponto 9 da Política ou
  tratar dados para um fim que pede consentimento não vão pelo uso. Para as duas
  primeiras, sobe também a `TERMOS_PASSAGEM`, e a app volta a pedir a aceitação.
- **A razão cabe no ponto 11 dos Termos?** Se não cabe, a mudança não se pode
  impor pelo uso.
- **O texto anterior continua à mão.** Ainda vale 30 dias para quem já tem conta,
  e o que se publica é o novo. No web/legal.js, junta a versão que estava ao
  princípio da lista TROCAS, com os pares [texto novo, texto antigo] do que
  mudou, e a ANTERIOR passa a ser ela: lê-se em /termos/AAAA-MM-DD e
  /privacidade/AAAA-MM-DD sem mais código. O testes/legal-privacidade-datas.test.js
  confere pelo REGISTO que o texto guardado é o que se publicou.
- **Nunca se escreve `terms_version` pelo uso.** Essa coluna é o toque em
  «Aceitar»; o uso vai em `termos_usados`, e a hora em `termos_usados_em`. Por
  isso um portão novo do género `terms_version >= X`, com X depois da
  `TERMOS_PASSAGEM`, nunca abre a quem aceitou pelo uso.
- **Uma mudança que tem de valer já** (a lei, a segurança, ou só a favor da
  pessoa) não tem caminho no código: uma versão nova dá sempre os 30 dias, e
  subir só a ALTERADA não avisa ninguém. Decide-se caso a caso, com o aviso.
- **A `VERSAO_MINIMA` tem de ser 152 ou mais.** Uma app mais antiga compara a
  versão aceite com a de agora e pede a aceitação em vez de avisar.
- **A data é a do dia do promove**, em todo o lado: `VERSION`, `TERMS_VERSION`, a
  última entrada da `MUDA` e o REGISTO do testes/legal-privacidade-datas.test.js.
  A `TERMOS_PASSAGEM` já não anda com ela: ficou no dia em que a regra chegou à
  produção.

## Um colaborador nunca entra em participants
`canAccessHouse`/`participantsOf` (worker/src/lib/acesso.js) significam
SÓ dono + comproprietários, e é isso que conta nas quotas, nas propostas
e nas «contas entre proprietários». Um colaborador (cargo) entra por
`acessoACasa`, que devolve o grau — e é o que as escritas e os anexos
consultam. Se um dia alguém «simplificar» e meter os colaboradores em
participants, passam a ter quota, a aparecer no splitwise e a poder
propor divisões. A regra é: o servidor decide, o cliente esconde — o
`/api/state` já manda a casa despida (`projetarCasa`), os registos
filtrados por kind (`projetarRegisto`) e o perfil dos outros a `null`
para quem não é comproprietário de casa comum; esconder no cliente é só
cortesia, nunca a barreira. Ao acrescentar um campo sensível à casa ou a
um kind novo, a pergunta é «que permissão o abre?» — e a resposta escreve-se
em worker/src/lib/permissoes.js antes de escrever no cliente.

## Uma consulta nova que dá casas por grupo tem de saber de house_exits
Quem saiu de uma casa que lhe chegava por um grupo continua membro do
grupo: a saída é uma linha em `house_exits`, não a remoção do membro. Uma
consulta nova que junte `shared_group_houses` com `shared_group_members` e
se esqueça de `SAIU_DA_CASA` (worker/src/lib/acesso.js) devolve a casa a quem
saiu dela, com as permissões de comproprietário. Copiar a condição para lá,
e acrescentar o caso ao testes/sair-do-imovel-servidor.test.js.

## Um anexo sem kind é só de donos
A migração 0014 acrescentou `files.record_kind`/`record_id` sem os
preencher: todos os anexos anteriores ficaram com kind NULL, e o mesmo
acontece a qualquer id de kind que o servidor não conheça. `acessoAoAnexo`
(worker/src/files.js) trata isso como «não classificado»: sai para o dono e
os comproprietários, e para nenhum cargo — nem com file.view — porque não
se sabe que permissão o abre (o CC de um inquilino pede tenant.view, o PDF
de um contrato contract.view). O kind só aparece quando o registo volta a
ser gravado (`linkFiles`), e aí o anexo passa a seguir a regra dele. Não
«corrigir» o ramo `rk === ''` para cair em file.view: era assim, e mostrava
os CC digitalizados a quem só marca visitas. Pela mesma razão, o filtro do
`linkFiles` depende de quem grava (o `estrito` que os chamadores passam
como `!!acesso.collab`): dono e comproprietário movem os anexos que eles
próprios carregaram e qualquer anexo já nesta casa — é assim que os anexos
antigos sem kind ganham kind ao regravar o registo, incluindo os que o OUTRO
comproprietário carregou; um colaborador só move os dele e os já presos a
ESTE registo pelo tuplo completo (casa, kind, id), o mesmo que
`regraDosAnexos` compara. Comparar só (casa, id) não chega: os ids de
registo são do cliente e repetem-se entre kinds — um tx com o id da ficha
do inquilino (ou o da casa, que qualquer colaborador conhece) re-etiquetava
o CC (ou o documento da hipoteca) para um kind que o cargo lê. Um anexo
solto só se prende pela mão de quem o carregou (files.js:linkFiles), e um
anexo de outra casa só sai de lá pela mão de quem o carregou e ainda chega a
ela (acesso.js:chegaACasaSQL). E juntar anexos a um registo, ou fotos e
documentos de hipoteca à ficha de um imóvel, exige file.add
(`regraDosAnexos`, escritas.js:recusaDosAnexosDaFicha), mesmo quando o anexo
foi carregado solto, sem `?casa=`.

## Confirmar um planeado alheio não é reescrevê-lo
rec.add é «Adicionar e confirmar planeados», e confirmar o planeado do dono
é um put desse planeado (o cliente manda-o inteiro com o next avançado;
silenciar mexe em muted). A exceção em `regraDoRegisto` deixa o put passar,
mas o que se grava passa por `planeadoAGravar`/`fundirPlaneado`
(worker/src/lib/acesso.js e permissoes.js): só `next`, `until`, `muted` e
`desde` (o chão do «Começar a partir de hoje») entram do que veio; nome, cadência, montante, imóvel, contrato e fim ficam
como o dono os deixou. Uma reescrita com amount/propertyId/tx trocados não
dá erro — não tem efeito nesses campos —, e um put atrasado sobre um
planeado que o dono já apagou leva 403 em vez de o ressuscitar. Não
«simplificar» para aceitar o put inteiro: a renda do dono passava a 5 €
noutro imóvel e a confirmação seguinte gerava o movimento errado.
O contrário também morde: confirmar um planeado que termina («uma só vez»,
ou o next seguinte passa o `end` — a renda automática do último mês de um
contrato com fim) é apagá-lo no cliente (`recAdvance`), e um del recusado
com 403 era engolido, o pull trazia o planeado de volta «por confirmar» e a
segunda confirmação duplicava o movimento. Por isso o del de um rec alheio
passa com rec.add SÓ quando `planeadoTermina` diz que sim, com a aritmética
de `nextDate` portada em texto (`proximaData`, sem Date nem toISOString: o
worker não sabe o fuso de quem escreveu a data). Sem fim, ou com o fim
ainda longe, continua 403 «Só podes alterar ou apagar o que tu criaste…».


## Confirmar antes do dia não é estar por confirmar
O avanço de um planeado conta a partir do next (planeados.js:recPassarUma),
e não de hoje: é o que deixa confirmar antes do dia previsto sem saltar uma
ocorrência nem repetir a mesma. Não troques o nextDate(r.next,…) por hoje. E
não alargues o planeados.js:recPorConfirmar aos de antes do dia: a Agenda, o
número da barra, o «Pede atenção» e os atrasos leem-no. Para «posso
confirmar já», usa o planeados.js:recPodeConfirmarJa (KAN-557).

Por isso, um botão que confirma sem formulário não pode ficar no ecrã com a
ocorrência seguinte: um segundo toque no mesmo sítio registava o mês a
seguir. A ficha do planeado fecha ao confirmar (planeados.js:recFecharFicha).

## Patches em ficheiros com UTF-8 no Windows
Aplicar edições por heredoc bash corrompe acentos e emoji. Os patches
escrevem-se num ficheiro .py (UTF-8) e corre-se esse ficheiro — nunca
código com texto acentuado por stdin. E um escape de barra-u para as
quebras U+2028 e U+2029, escrito por uma ferramenta de edição, pode chegar
ao ficheiro como o próprio carácter — invisível, e um fim de linha para
quem o ler. Escreve-se `String.fromCharCode(0x2028, 0x2029)`, como faz o
`paraScript` (equipa-vista.js).

## O pepper das palavras-passe não se muda nem se apaga
Com `PASS_PEPPER` no worker, cada palavra-passe nova entra no PBKDF2 como
HMAC(pepper, palavra-passe) e fica com `pass_v = 2`
(worker/src/auth.js:palavraNova); uma entrada certa com um hash antigo
refaz-se nessa versão. Depois de publicado, o pepper faz parte de todas
essas palavras-passe: mudá-lo ou apagá-lo tranca fora todas as contas com
`pass_v = 2`, sem outro erro que «palavra-passe errada». O do dev é outro
(`PASS_PEPPER_DEV`), e o dev nunca recebe o de produção. E as iterações do
PBKDF2 não sobem: os Workers recusam acima de 100 mil (o comentário do
worker/src/auth.js diz onde isso está escrito).

## A sessão vive no cookie
A app entra e fica entrada pelo cookie HttpOnly que o servidor põe
(worker/src/auth.js:sessionCookie); o token já não vem no corpo das
respostas nem se guarda no aparelho — só fora de produção, e a pedido do
cabeçalho `X-Rendorium-Token: 1`, para os fluxos de teste
(worker/src/auth.js:tokenNoCorpo). Duas consequências. Um browser que
bloqueie os cookies do próprio site deixa de manter a sessão, e não há
alternativa: é o preço de o token não estar ao alcance de um script. E os
aparelhos com a versão anterior ainda mandam Bearer: o servidor tenta o
Bearer e, se já não servir, o cookie, e sair fecha as duas sessões. Não
«simplificar» para só um dos dois enquanto houver aparelhos antigos.

Desde 2027-01-01 (KAN-590) a sessão renova-se com o uso, uma vez por dia no
máximo e só no `GET /api/state` (worker/src/auth.js:renovarSessao). Um pedido que
já ia a caminho pode por isso voltar a escrever no KV uma sessão que o sair acabou
de apagar, e o próprio KV demora até um minuto a saber noutra região. Quem diz se
uma sessão fechada vale é a tabela `sessoes_fechadas`, que o destroySession escreve
e o sessaoDe confere: fechar uma sessão é sempre pelo destroySession, nunca com um
`SESSIONS.delete` à parte. A resposta que renova
leva o cookie: um pedido novo que mude a sessão entra no nucleo.js:mudaASessao, que
cancela o estado a caminho, senão o cookie antigo pode ficar por cima do novo. E quem guardar à parte quando a sessão acaba
(como o `push_aparelhos.sessao_ate`) tem de a acompanhar na renovação.

## O selo do estado não pode ser barato
O `GET /api/state` leva um ETag e responde 304 sem corpo a um
`If-None-Match` igual (worker/src/rotas/estado.js). Duas coisas mordem. A
Cloudflare põe `W/` à frente do ETag quando comprime a resposta, e o
`If-None-Match` que volta traz esse `W/` (e pode ser uma lista): compara-se
sem ele. E um selo barato — a data da última escrita, um contador — dava 304
com a resposta diferente, porque o estado depende de nomes e perfis de
outras contas, de serviços que o back office liga e desliga, de cargos e de
convites que expiram com o tempo. Enquanto não houver uma versão por
utilizador subida em todas essas escritas, o selo é o hash da própria
resposta.

## As escritas passam por um sítio só
O REST (rotas/casas.js) e o sync (rotas/sync.js) tinham as mesmas regras de
escrita copiadas linha a linha, e já tinham divergido: o REST não gastava o
travão que o sync gasta. Agora os dois passam por
worker/src/lib/escritas.js:aplicarOp. Uma regra nova de escrita — uma
permissão, um campo que o servidor protege — escreve-se lá, e só lá.

## Num script clássico, só function e var ficam em window
O registo dos serviços guarda NOMES de funções e resolve-os por
`window[nome]` (servicos.js:funcaoDeTopo). Num script clássico só `function`
e `var` de topo ficam em `window`: uma `const` ou uma `let` de topo existe no
âmbito global, mas `window.nome` dá `undefined`. Uma vista registada que
passe a `const x = () =>` deixa de carregar — o separador pinta «não
carregou» (servicos.js:vistaNaoCarregouHtml), e um teste resolve todos os
nomes do registo (testes/correcao-base.test.js).

## Um anexo só abre no browser se for imagem ou PDF
O servidor decide à saída, pelo tipo gravado: só JPEG, PNG, WebP, GIF e PDF
abrem no sítio (worker/src/files.js:TIPOS_NO_SITIO); tudo o resto sai como
`application/octet-stream`, para descarregar, e toda a resposta de um anexo
leva a sua própria CSP, com sandbox (worker/src/lib/http.js:CSP_ANEXO). Não
alargar a lista a `text/html`, `image/svg+xml` nem a outro tipo que corra
código: um anexo é escrito por quem usa e aberto por outros na mesma casa.

## A conta SISTEMA não é uma conta
Os relatos que chegam sem utilizador ficam na conta `SISTEMA`
(worker/src/lib/relatos.js:CONTA_SISTEMA), que nasce apagada: não entra, não
conta no `MAX_USERS` e não recebe correio. Não a «limpar», nem a tratar como
uma conta a sério — os pedidos antigos sem pessoa vivem nela.

## O hash de um script em linha conta os fins de linha
Os dois scripts em linha do web/index.html entram na CSP por `sha256` do texto
exato entre as etiquetas (worker/src/index.js:HASHES_EM_LINHA, e o mesmo no
web/_headers). O texto inclui os fins de linha: o mesmo ficheiro em CRLF dá
outro hash, e com o hash errado o browser recusa o script sem um único erro do
lado do servidor — a armadilha de erros e a cura do arranque deixavam de
correr, que é precisamente quem havia de contar que alguma coisa correu mal.
Calcula-se sempre sobre o texto normalizado a LF, que é como o `.gitattributes`
o guarda e como ele chega a produção; o testes/csp.test.js confere isso e que
os dois sítios têm os mesmos hashes. Mexer num desses scripts — mesmo só um
espaço — obriga a refazer os dois.

E há hashes que não são nossos: os da folha que o botão de entrada com Google
injeta na página (<style id="googleidentityservice_button_styles">). O Google
serve o gsi/client em três variantes conforme o browser — uma para o Chrome e o
Safari, outra para o Samsung Internet, o Edge e o Opera, outra para o Firefox —
e cada uma tem a sua folha: a CSP leva os três hashes (worker/src/index.js:CSP
diz qual é de quem). Sem o da variante dele, o browser recusa a folha e o «G»
do botão estica à largura do ecrã. Estes caducam sozinhos, no dia em que o
Google mudar a biblioteca, e o sintoma não é um erro, é o botão a crescer — num
browser e não noutro (KAN-194). Quem o apanha é o percurso da interface: a
recusa da folha na consola (testes/ui/percorrer.js:RUIDO_DE_FORA só desculpa a
de um atributo) e o tamanho do botão (testes/ui/percorrer.js:botaoGoogle). O
remédio é o hash novo, que a mensagem da consola traz escrito; antes de o
trocar, pede-se o gsi/client com o user agent de cada família (Chrome, Samsung
Internet, Firefox) e calcula-se o sha256 do texto da folha de cada um — trocar
só o que a consola de um browser pede parte os outros.

## O `el.style.x = ''` já não desfaz o que agora é uma classe
O que era `style="display:none"` no HTML passou a uma classe utilitária
(estilos.css:.u-d-none e as vizinhas). A diferença que morde: `el.style.display
= ''` apaga um estilo em linha, mas NÃO apaga uma classe — o elemento fica
escondido para sempre, sem erro nenhum. Sempre que o JavaScript escreve e
repõe uma propriedade num elemento, essa propriedade não pode vir de um
utilitário: ou o par passa todo a `classList` (movimento.js:amtResetSync é o
exemplo), ou o estado inicial passa a uma regra que o `el.style` continue a
vencer — foi o que se fez aos dois botões do cabeçalho, que nascem vazios e se
escondem por `:empty` (estilos.css:#hdrBell, index.html:#hdrBell). Antes de pôr
um utilitário num elemento, procura-se quem lhe escreve no `.style`.

## Um predicado em texto no Playwright é um eval
`page.evaluate('…')` e `page.waitForFunction('…')` com TEXTO são avaliados
dentro da página, e a CSP nunca teve `'unsafe-eval'`: dá um `EvalError` e o
percurso morre onde calhar — ora no arranque, ora a meio, o que parecia
intermitência. Passa-se sempre uma FUNÇÃO, que o Playwright entrega pelo
protocolo e corre sem eval nenhum, com os valores a ir por argumento e não
interpolados no texto (testes/ui/percorrer.js, o `fazer` de cada cena e o
testes/ui/invariantes.js:dentroDaPagina). O preço é que os nomes da app que essas funções
chamam passam a ser código de verdade para o ESLint: entram na lista do
eslint.config.mjs:NA_PAGINA, senão o `no-undef` acusa-os.

## Um elemento fora do documento não responde a um clique por código
Os eventos declarados ligam-se preguiçosamente, por um ouvinte de captura no
`window` (web/app/eventos.js): quando o evento passa, cada elemento do caminho
que tenha o atributo ganha o seu ouvinte. Um elemento que ainda não está no
documento — acabado de criar com `innerHTML`, antes de ser inserido — não tem
caminho até ao `window`, e um `el.click()` feito por código não corre a ação.
Com um `on…=` corria. Insere-se o elemento primeiro, ou chama-se a função
diretamente. O mesmo vale para a outra diferença: no MESMO elemento, um
`addEventListener` que a app ponha antes do primeiro evento corre ANTES da
ação, e não depois.

## O wrangler dev e as migrações na mesma pasta
Com o `wrangler dev` de pé, um `wrangler d1 migrations apply … --persist-to`
sobre a mesma pasta de estado mata o servidor (SQLITE_IOERR_TRUNCATE); o
`d1 execute` não. Pára-se o servidor, migra-se, e volta-se a levantar. E um
`wrangler dev` em fundo com a saída num pipe (`| head`) morre calado quando
o pipe fecha.

## Uma normalização nova faz uma cópia velha parecer mexida
O cliente sobe o que difere do retrato, e o retrato é o resumo do JSON que a
versão ANTERIOR exportou. Um campo novo no normProp (ou em qualquer norm…)
faz todas as entidades diferirem do retrato no primeiro arranque da versão
nova. Foi assim que uma conta apagou as fotos e as tarefas que outra tinha
acabado de pôr numa casa partilhada (a v40 juntou as tarefas ao normProp).
Hoje cada base guardada passa pela mesma normalização ao carregar
(nucleo.js:loadBases, nucleo.js:normalizarDaChave), o que é igual à base não
sobe, e o que não tem base espera pelo primeiro estado. Um norm… novo tem de
estar no normalizarDaChave (um kind novo também), senão o registo fica sem
base e lê-se com os campos simples do servidor.

## Diferente do retrato não quer dizer editado aqui
Um campo novo que a normalização acrescenta (o notaPropria da v77) faz todos os
registos de um aparelho parado ficarem diferentes do retrato dele. O
pendentesLocais tomava essa diferença por uma edição, e um aparelho que abriu a
app semanas depois voltou a enviar um planeado e uma renda que o outro dono
tinha apagado: um put por cima de um apagado ressuscita-o de propósito, porque
o «Anular» precisa disso (KAN-568, 2026-12-25). A prova de uma edição é a base e
uma diferença para ela (nucleo.js:mexidoAqui), nunca o retrato. Quem
acrescentar um campo a um norm… corre o testes/sync-copia-velha.test.js.

## Um interruptor novo na ficha desliga-se com false, não apagando a chave
Um campo novo do imóvel não leva valor por omissão no normProp: ausente fica
ausente, e as casas de antes não diferem do retrato (o anterior1951). Mas quem o
desliga grava false. O servidor funde a ficha de um colaborador só com as chaves
que chegam (permissoes.js:fundirCasa), e uma chave apagada voltava ligada.

## O no-store do index.js ganha ao Cache-Control da rota
O worker/src/index.js escreve «Cache-Control: no-store» em todas as respostas de
/api/*, por cima do que a rota disser. Um <img src="/api/…"> voltava a descarregar
a imagem a cada pintura. A foto de perfil pede-se uma vez por versão, com o fetch,
e fica em memória como blob: (utilizadores.js:CW.fotoDaConta). Quando a conta sai
de CW.state.fotos, a imagem sai da memória e do ecrã (utilizadores.js:CW.arrumarFotos).

## Um campo removido só sai com base
A fusão tira um campo que a base tinha e que não chega (nucleo.js:baseParcial
manda-o com o valor antigo). Um envio sem base nunca remove. E quem
construir um registo de raiz num formulário, em vez de partir de uma cópia
do que está guardado, remove sem querer os campos que não conhece — os
formulários partem de normX(cópia) por isso.

## Uma marca de migração nas definições não pode vir do blank, e não sobe sozinha
A nuvem junta o blank.settings por baixo das definições do servidor
(nucleo.js:normalizarDaChave, nucleo.js:rebuildDb). Uma marca (catsV,
irsMapaV) posta no blank fazia uma conta antiga saltar a migração. E a
migração corre em cada leitura sobre a forma local: a base da fusão saía já
migrada, e o envio nunca levava a marca; a leitura seguinte voltava a migrar
e desfazia o que a pessoa escolheu depois. Uma marca nova entra em
nucleo.js:MIGRACOES_DAS_DEFINICOES com os campos que muda: a base fica sem a
migração (nucleo.js:definicoesDaBase), a fusão ao ler usa-a migrada, e uma
base por migrar que já não é fresca espera pela leitura seguinte. O mesmo
vale para uma migração com marca dentro de um registo: a das comunicações de
um contrato (c.fisco.comunicacoesV) deixa a base do contrato com as
comunicações de antes da migração (nucleo.js:comunicacoesPorMigrar),
guardada no aparelho, e a fusão ao ler usa-a migrada
(nucleo.js:contratoMigrado). Essa não sobe logo: vai com a primeira
alteração do contrato.

## O bloco da fusão vive em dois ficheiros
O `// <fusao>` … `// </fusao>` de worker/src/lib/permissoes.js e o de
web/cloud/nucleo.js são o mesmo texto (o do worker com `export`). Muda-se um,
copia-se para o outro: o testes/fusao-da-casa.test.js compara-os letra a
letra e chumba se divergirem.

## Uma miniatura nunca é o original
Pôr o object URL de uma foto de câmara numa caixa de 64×52 faz o browser
descodificá-la inteira (uns 48 MB numa de 12 MP), e dez fotos punham o
formulário do imóvel a arrastar-se. As miniaturas em memória são as de 220px
(componentes.js:fazerMiniatura).

## O criador de uma casa pode mudar
Antes da 0021, `houses.owner_id` era
para sempre; agora um pedido aceite para transferir o controlo muda-o. Os
participantes não mudam com ele: uma partilha dá a casa à ponta da ligação
que não é o `owner_id` DELA, e por isso uma partilha pode ser de quem já não é
o criador (herdada) e tem de continuar a valer. Código que apague ou regrave
partilhas «minhas» numa casa (o PUT das partilhas, sair da casa) não pode
levar as herdadas; código que leia `shared_group_houses.added_by` ou
`collaborators.owner_id` como dono tem de ser acertado em
casas.js:aceitarCasaUmaVez. `files.owner_id` é de quem carregou e não muda.

## Um pedido para transferir o controlo pode ficar com o sim de todos e por passar
Quem tem de aceitar conta-se no momento (os participantes menos
quem pediu), e só passa quando alguém aceita. Se o último que faltava deixa
de ser comproprietário por um caminho que não chama
casas.js:passarSeTodosAceitaram (hoje: os grupos e o apagar a conta), o
pedido fica pendente sem ninguém por responder — o /api/state acende o
`porResponder` desses e o aceitar passa-o, mas um caminho novo que tire
alguém de uma casa deve chamar passarSeTodosAceitaram com as casas dela. E um
sim de quem chega por partilha só vale com a ligação a quem recebe
(casas.js:progressoDaCasa): não contes os `approvals` à mão.

## Dois hífens num comentário de XML partem o APK
Num recurso do Android, `--` dentro de `<!-- … -->` não é XML válido e o
aapt recusa o ficheiro — mas só no CI, porque nesta máquina não há SDK. Por
isso um token do estilos.css não se cita com os hífens num colors.xml
(android/app/src/main/res/values/colors.xml diz «a variavel marca»). O
testes/app-dev-android.test.js lê os XML como o aapt e apanha-o aqui.

## Um ícone instalado não muda com a publicação
Os ficheiros mudam (o sw.js guarda-os na SHELL e só os renova com a versão
nova), mas o ícone que já está no ecrã inicial é outra coisa: no iPhone o
apple-touch-icon fica o do dia em que se adicionou a app, e só muda
removendo-a do ecrã principal e adicionando-a de novo; no Android, o Chrome
atualiza a app instalada quando volta a ler o manifesto, ao seu ritmo, e o
APK só muda reinstalando o das Definições. Mudar o ícone pede uma linha nas
novidades a dizer como o ver.

## O wrangler r2 object get deixa um ficheiro vazio quando falha
Com uma chave que não existe escreve «The specified key does not exist.»,
sai com 1, e o --file fica criado com 0 bytes (wrangler 4.148, local e
remoto). Quem só confirma que o ficheiro existe dá por boa uma imagem vazia:
o scripts/qa.mjs olha para o código de saída e para o tamanho.

## O npx no Windows passa pelo cmd, e o cmd come o texto
O Node não lança um .cmd sem shell, e com shell os argumentos passam pelo cmd
(aspas, %, ^, quebras de linha). Para texto livre, como as notas do
scripts/qa.mjs, lança-se o node_modules/wrangler/bin/wrangler.js com o
process.execPath e os argumentos em lista, sem shell.

## A D1 tem um teto de consultas por invocação
Um passo do cron que faz uma consulta por casa (o participantsOf num ciclo)
passa nos testes, que usam o SQL sem tetos, e rebenta no worker: na base
isolada, com 1576 casas, deu «D1_ERROR: Failed to get session commit token»
(medido a 2026-10-29). O plano gratuito limita as consultas D1 e os
subpedidos por invocação. Um passo que percorre todas as casas ou pessoas faz
um número fixo de consultas (JOIN, subconsultas, listas num só parâmetro com
json_each) e um teto do que envia por execução; o testes/avisos-atraso.test.js
conta-as com 1 e com 60 casas.

O /api/sync caiu no mesmo teto (ticket QA a3a6d2d4, 2026-10-29): cada operação
gastava três consultas sequenciais, e um pedido de 200 (o «Preencher 600
períodos» de um contrato de 1870) passava à ~15.ª; o resto era 500, o cliente
reenviava de 30 em 30 segundos e as rendas entravam «1 a 1», a gastar o travão
de ritmo e o plafond diário. Um `db.batch()` conta como UMA consulta nesse
teto, seja qual for o número de instruções: «a db.batch() call counts as a
single query against it, not one query per statement»
(https://developers.cloudflare.com/d1/platform/limits/, «Queries per Worker
invocation»: 50 no plano gratuito, 1000 no pago). Os limites de cada instrução
valem lá dentro: 100 parâmetros e 100 KB de SQL por instrução — por isso as
listas vão num só parâmetro JSON (json_each), não em `IN (?, ?, …)`. E um lote
é tudo ou nada: uma instrução que falhe desfaz as outras — quem o usa para
operações independentes tem de correr uma a uma quando ele falha
(escritas.js:correrLote). O testes/sync-lote.test.js conta as consultas como a
D1 as conta (um batch = 1) com 1 e com 200 operações.

## O wrangler dev com o [ai] precisa de sessão

O binding do Workers AI no wrangler.toml é remoto mesmo no wrangler dev: ao
arrancar abre uma sessão na Cloudflare e, sem sessão do wrangler nem
CLOUDFLARE_API_TOKEN, sai com «Failed to start the remote proxy session». No
CI (o Interface) e em qualquer máquina sem login, arranca-se com --local: o
env.AI fica de fora e a leitura da FINE dá 503 (rotas/fine.js:rotasFine). Com
sessão, o wrangler dev local gasta da mesma quota diária que a produção.

E o TaskStop de uma tarefa em fundo mata a shell mas deixa vivos o node e o
workerd do wrangler dev: um servidor esquecido continua a responder na porta,
com a base de antes.

## Trocar o nó tocado a meio de um clique dentro de um label

Um <label> passa o clique ao controlo dele quando o clique não vem de um
botão ou de um campo de dentro. O Chromium de antes da correção de janeiro de
2026 (bug 452084024; o Samsung Internet 30 é um Chrome 143) decide isso pelo
DOM de DEPOIS de os ouvintes correrem: se a ação troca o nó tocado
(innerHTML), o alvo já não está dentro de botão nenhum e o label clica no
controlo. Foi o menu de escolha que piscava e voltava a abrir
(componentes.js:selPick, ticket de QA b0c85090). Uma ação que trata o clique
por inteiro faz preventDefault. O Chromium do percurso já não o mostra: para
o ver, lança-se com `--disable-blink-features=LabelInteractiveContentCheckBeforeHandler`.

## Um campo que sai do documento perde a composição do teclado

No telemóvel, o teclado compõe a palavra (as sugestões) numa região do campo.
Se o campo sai do documento, nem que seja por um instante — a vista posta
por innerHTML, ou o nó levado para um molde e reposto —, a composição
parte-se: o campo novo herda a palavra, o teclado volta a metê-la, e cada
pesquisa refaz o ecrã outra vez. O texto salta e duplica-se, e no Samsung a
app congelava (ticket de QA ebd1bce7). Numa repintura com alguém a escrever,
o campo fica onde está e o resto troca-se à volta dele
(vistas.js:trocarAVoltaDaBarra). Num browser sem cabeça vê-se escrevendo por
composição pelo CDP (Input.imeSetComposition), devagar: o valor acaba com a
palavra repetida («rrerenrend…»).

## O wrangler d1 execute mexe no texto do SQL
O `wrangler d1 execute` (com `--command` e com `--file`) passa o SQL por um
corte próprio antes de o mandar: tira o primeiro `BEGIN TRANSACTION;` e o
primeiro `COMMIT;` que encontrar, mesmo dentro de plicas, e recusa um segundo
`BEGIN TRANSACTION`. Um texto livre que leve essas palavras — uma nota, a
descrição de um cartão, um comentário — fica cortado ou parte a instrução. O
scripts/kanban.mjs e os passos do cartão no scripts/qa.mjs partem a frase em
`'BEGIN TRANS' || 'ACTION'` (o valor guardado é o mesmo). O UPDATE da nota no
`qa.mjs resolver` e o scripts/ticket.mjs ainda não o fazem: uma nota com essas
palavras não se escreve inteira.

## Um menu encostado à direita de um botão do lado esquerdo sai do ecrã
O .menupop tem right:0 (encosta-se à direita do botão) e cresce para a
esquerda, com 200px no mínimo. Num botão que fica do lado esquerdo — o
«Mover» da janela de um Erro sem ticket (cloud/qa.js:qaHtmlMover), sozinho à
esquerda do rodapé porque não há «Remover» — o menu começava em -30px a 384 e
em -42px a 360 (KAN-121). O ajustarPop só olhava para cima e para baixo.
Agora mede também a esquerda (pelo offsetLeft, que o scale da entrada não
toca) e o componentes.js:encostoPop decide. Um menu novo não precisa de CSS
próprio para isto; um que o CSS já encoste à esquerda (a pílula com
data-lado="esq") continua igual enquanto couber.

## Um sítio novo para anexos tem de entrar em duas listas
A arrumação do arranque (web/app/anexos.js:cleanFiles) apaga do IndexedDB
tudo o que não está na lista do que deve existir
(web/app/anexos.js:allFileMetas). Um registo que passe a guardar anexos e
fique fora dessa lista perde os ficheiros deste aparelho no arranque
seguinte, sem erro nenhum. A nuvem tem a sua lista: a casa a que o anexo
sobe (cloud/anexos.js:casaDoAnexo), sem a qual ele fica solto e só quem o
carregou o vê. Os movimentos entraram nas duas a 2026-11-13 (KAN-122). E
quem troca o objeto de um formulário inteiro (planeados.js:applyTemplate,
aplicar um modelo) guarda os anexos do que lá estava, ou eles saem do
registo ao gravar.

## O pronome depois do verbo leva o verbo sem o -s
Com o pronome a seguir ao verbo, o -s do verbo cai e o pronome ganha o l:
«declara-las», «paga-lo», e nunca «declaras-las». O guia tinha «declaras-las
no quadro 4.4», e o teste que o guardava (testes/irs-guia-textos.test.js)
fixava a forma errada. O testes/irs-guia-ronda2.test.js recusa agora, em
todo o texto do guia, uma letra seguida de «s-lo», «s-la», «s-los» ou
«s-las». Um texto novo da app com o verbo na 2.ª pessoa e o pronome depois
segue a mesma regra.

## O .badge é de uma linha só
O estilos.css:.badge tem white-space:nowrap: serve para «arrendado» ou «Por
começar», e não para uma frase. Um selo com uma frase («por comunicar · até
15/02/2027», «campo do modelo novo por conhecer») ficava numa linha e, a
375 px, empurrava a página da Declaração para 399 px, sem erro nenhum até o
percurso do Interface medir a largura. Um selo que pode levar uma frase
parte em linhas no sítio onde vive, como o .fis-campo dd .badge
(white-space:normal, max-width:100%, fisco-quadros.js:fiscoContratoHtml); ou
a frase vai num texto, e não num selo.

## Uma linha de um contrato no resumo não é a linha das rendas dele
Um contrato pode dar mais do que uma linha em r.linhas: a das rendas
(papel 'renda') e as da indemnização (05) e das outras receitas prediais
(02), por titular (fisco-resumo.js:fiscoLinhaDaReceita). Quando a das rendas
vai ao 4.2 e há uma 05/02 no 4.1, a 05/02 vem primeiro no array. Quem
deduplica por contrato (os avisos, um `visto` por contratoId) e fica com a
primeira que encontra apanha a linha errada: prefere l.papel === 'renda'.

## Embrulhar o startSync no DOMContentLoaded chega tarde
Com a sessão guardada, o arranque (entrada.js) chama o `startSync` assim que o
`/api/state` responde. Numa rede lenta isso acontece antes de os últimos
ficheiros da app chegarem, e o `DOMContentLoaded` só vem depois deles. Quem
embrulha o `startSync` nesse evento perde a única chamada que conta: o sino
ficava sem saber que a equipa pediu para ver a conta (KAN-381). Um embrulho do
que o `nucleo.js` define faz-se logo que o ficheiro carrega. Só o que vem num
ficheiro posterior (o `finishLogin`) espera pelo evento. Prova-se atrasando o
`cloud/puxar.js` uns segundos com o `route` do Playwright.

## Um caminho novo que apaga movimentos tem de chamar o swIgnorar
A importação do Splitwise salta as linhas que a pessoa apagou de propósito
pela chave delas (t.swKey), guardada na ficha do imóvel do movimento
(p.swIgnoradas, por um resumo da chave), ou nas definições
(settings.swIgnoradas) quando quem apaga não pode escrever a ficha. Quem a escreve
é quem apaga: o movimento.js:delTx e o movimento.js:apagarLote chamam o
splitwise.js:swIgnorar antes de tirar o movimento, e o Anular deles o
splitwise.js:swDesignorar. Um sítio novo que apague movimentos escolhidos e
não o chame deixa a despesa apagada voltar na importação seguinte, se a
pessoa limpar o «Só desde». Os hooks não gravam: grava quem apaga. O
«Anular a última importação» não os chama, de propósito: anular deixa
reimportar.

## Uma chave do Splitwise escrita fora da importação não tem a categoria do CSV
A chave de uma despesa importada (t.swKey, splitwise.js:swChave) junta a
data, a descrição, o custo total e a categoria do CSV. O «Repor o total» da
Declaração dá a chave a despesas importadas antes de ela existir, e a app
não guardou a categoria do CSV: a chave sai com ela em branco
(fisco-avisos.js:fiscoAvChaveSplitwise). Uma reimportação do mesmo grupo
calcula a chave com a categoria e não a achava; e a despesa, já com chave,
deixou de estar nas antigas sem chave — entrava repetida. O
splitwise.js:swPrepare procura também a chave sem a categoria. Quem
escrever outra chave fora da importação usa a mesma forma, ou acrescenta a
procura dela ao swPrepare.

## O gerar-docs não vê um comentário com mais de 39 linhas
O scripts/gerar-docs.js:funcoesDe procura o `/*` do comentário de uma função
até 39 linhas acima dela. Um bloco mais comprido não é visto, e a função
conta como sem comentário: o gerador falha com «sem comentário», o
testes/docs.test.js também, e a culpa parece ser de quem não escreveu nada.
Morde quando se acrescenta um parágrafo a um comentário que já era grande
(o do fisco-avisos.js:fiscoAvisos, o do fisco-exportar.js:fiscoCsvTexto).
Encurta-se o comentário, ou leva-se o pormenor para dentro da função; não se
sobe o limite, que é o que impede o gerador de agarrar o comentário da
função de cima.

## O atributo hidden não esconde um .btn nem um label
A folha de estilos não tem uma regra `[hidden]` geral, e as regras que dão
`display` a um .btn ou a um label ganham ao estilo do browser: um
`<button class="btn" hidden>` continua à vista. O que abre e fecha pela
resposta de uma pergunta vai embrulhado numa `<div hidden>` simples (as
caixas do contrato.js:ctCaixaSegue), ou leva uma regra própria
`.x[hidden]{display:none}`, como o .colab-perms.

## O normQuotasHist tira a marca entrada
A casa normalizada no cliente (dados.js:normQuotasHist) guarda os períodos
das quotas sem a marca `entrada` que o servidor escreve quando alguém entra
numa casa. Quem precisa de saber quem entrou lê o JSON que o servidor
mandou, `CW.state.houses[].data`, depois do pullNow, e não a casa da base
(cloud/partilha.js:entradasPorResponder): lida da base, a entrada nunca
abria a janela das quotas.

## Um CSV com o começo só em ASCII estraga-se no Google Sheets
O Google Sheets adivinha a codificação pelo começo do ficheiro e não lhe
chega a marca de ordem de bytes: um CSV em UTF-8 cujos primeiros milhares de
bytes são só ASCII (o cabeçalho de máquina e linhas de "";) é lido como
Latin-1, e «não» sai «nÃ£o» (KAN-126-5, 2026-11-26). O Excel lê a marca e não
sofre disto. Um CSV que vai para fora leva um acento logo no cabeçalho
(fisco-exportar.js:FISCO_CSV_NOMES); o testes/irs-csv-seccoes.test.js obriga o primeiro
carácter fora do ASCII a vir antes do byte 64.

## Uma ação da pílula não lê propriedades
O cloud/qa.js e o cloud/modelos.js correm em dois sítios: na app, pelo
app/eventos.js, cuja gramática deixa ler `this.value`, e no back office e nas
páginas públicas, pela camada da pílula, cujas ações só levam textos,
números, `this`, `event`, `true`, `false` e `null`
(worker/src/equipa-qa.js:qaArgumentos). Um `data-input="f(this.value)"`
funciona na app e rebenta a cada tecla no back office, sem fazer nada: foi a
pesquisa dos Modelos de dados (KAN-179). A ação passa o elemento (`f(this)`)
e a função lê o value dele (cloud/modelos.js:mdlProcurar). O
testes/qa-equipa.test.js corre todas as ações dos dois ficheiros pela camada
de verdade, com os argumentos.

## A janela da pílula no back office e o Esc de uma janela do kanban por cima
A janela de um cartão é uma `.qa-camada` (não está no top layer); as janelas
do kanban que abrem por cima dela (o ⋯, o Editar, as listas) são
`dialog#dialogo` com `showModal()` (top layer). O Esc chega primeiro ao
ouvinte da camada, que fechava a janela do cartão em vez do dialog: a camada
não trata o Esc quando há um `dialog:modal` aberto
(equipa-qa.js:qaDialogoPorCima). E a página trancava-se duas vezes (o
`html.qa-trava` da camada e o `eq-trava` do kbJanela, cada um a guardar o
scroll do outro): o kbJanela não tranca quando a camada já trancou
(equipa-kanban-janela.js:kbPaginaDaPilula), e fecha-se já, sem animar, antes
de a janela do cartão abrir (kbJanelaJaFechada).

## Medir dentro do render prende o scroll
Ler uma medida (getBoundingClientRect, offsetWidth, o abasAssentar das abas da área) obriga o browser a fazer o layout
naquele instante. Nos Movimentos, o render põe a moldura com o #txLista vazio e só o «depois» o enche: medido antes
disso, a página fica mais curta do que o ecrã, o browser prende o scrollY a 0, e a lista volta cheia com a página no
topo. Mede-se só com a vista inteira (vistas.js:render, depois do «depois»). E um cabeçalho num estado intermédio
mexe a ancoragem da rolagem, que uma mudança de padding a seguir já não desfaz: o body veste o modo antes de pintar
(cloud/selecao.js:selVestirPagina).

## O Google não entra numa WebView, e a escolha nativa precisa da consola
A Google recusa a entrada dentro de uma WebView (disallowed_useragent), e o popup do botão dela, na APK, acaba no
browser do sistema sem window.opener: ecrã branco. Na APK 25.0 entra-se pela escolha de conta do Android
(MainActivity.java:pedirContaGoogle), e só funciona com um cliente OAuth «Android» por pacote, com a SHA-1 do
certificado que assina o APK, no projeto do cliente web. Sem ele, a Google responde com um erro («[28444] Developer
console is not set up correctly») ou com um cancelamento que ninguém fez («[16] Account reauth failed», depois de se
escolher a conta): os dois caem no browser (MainActivity.java:estadoDaFalha), e um cancelamento a sério não. Se a
chave que assina um dos APK mudar (a chave de dev, quando os segredos dela existirem), a SHA-1 muda, e o cliente
Android desse pacote tem de mudar com ela; o deploy escreve a SHA-1 no resumo de cada corrida. A folha de baixo do Sign in with Google (GetGoogleIdOption) falha onde o fluxo do botão
(GetSignInWithGoogleOption) não falha: com os pedidos de início de sessão desligados na conta Google dá
NoCredentialException, e no Android 14+ com várias contas no aparelho não abre (o guia de erros do Credential Manager).
O botão pede pelo fluxo do botão desde a APK 27.0. E uma queda para o browser é calada para a pessoa: a razão está no
relato de erro que a página deixa (entrada.js:apkGoogleRelatarQueda), com a versão da APK e o detalhe da ponte.
No dev, a entrada com o Google só se usa no aparelho que tem o passe da ligação do /test (as contas de teste são
@rendorium.com, que a Google recusa). O separador do browser da queda não leva os cookies da WebView, nem o passe.
Prova-se no servidor local com uma ponte Android falsa, injetada antes de a página carregar; a Google e o telemóvel,
no dev com a APK de dev e em produção depois do promove.

## Um ouvinte de insets na própria WebView tira-lhe o teclado
Com a janela de bordo a bordo (setDecorFitsSystemWindows a false, e de qualquer forma no Android 15 com o targetSdk
35), o adjustResize já não encolhe nada: o teclado só chega como inset ime, e é a WebView M139+ que, com ele, encolhe a
janela visível. Um ViewCompat.setOnApplyWindowInsetsListener posto na própria WebView toma o lugar do tratamento dela:
ela nunca vê o ime, e uma caixa de texto no fundo fica por baixo do teclado, sem a página dar por nada (KAN-192). O
ouvinte vive numa raiz à volta da WebView (MainActivity.java:webViewTrataOTeclado), e os tipos que a app trata descem a
zero com o WindowInsetsCompat.Builder, nunca com CONSUMED, que corta a WebView das mudanças seguintes. Não há
emulador nesta máquina: o Java só compila no Deploy, e o teclado só se prova num telemóvel.

## Uma lei do IRS pode valer para o ano inteiro só pelo preâmbulo
Uma lei que muda as taxas do IRS a meio do ano pode aplicar-se ao ano inteiro sem o dizer no articulado: o Decreto-Lei
212/2026 só tem a entrada em vigor no artigo 3.º (5 de novembro de 2026), e os efeitos desde 1 de janeiro estão no
preâmbulo (KAN-208). Ao rever as regras de um ano (web/app/irs-2026.js e os seguintes) lê-se o preâmbulo e a nota de alterações do artigo no Código
consolidado do Diário da República, e não só o «em vigor a partir de». O DR só mostra o articulado num browser a
sério (o WebFetch não o vê).

## Um campo realçado como bloco em linha parte a linha à volta dele
Um display:inline-block conta como um objeto para quebrar linhas: o Chromium parte entre ele e um «&nbsp;€» ou uma
vírgula a seguir, e o € ou a vírgula começam a linha seguinte. Na carta dos guias, o campo e o que se lhe cola vão
juntos num .junto, que é o bloco em linha (guia-vista.js:minuta); o realce fica no <mark> de dentro, em linha, para
seguir o texto quando o campo é mais largo do que a folha.

## A área de transferência no Windows devolve CR LF
Numa prova com o Chromium no Windows, o navigator.clipboard.readText() devolve as quebras de linha como CR LF, mesmo que se tenha escrito só LF; o Android não. Normaliza antes de comparar.

## O scroll-behavior:smooth no html desliza também ao abrir a página
No Chromium, uma página aberta com #âncora (um formulário GET que volta com #calculadora, uma ligação partilhada para
#perguntas) desliza desde o topo até ao alvo, em vez de saltar. Prende-se o suave a um alvo concreto
(html:has(#topo:target), guia-vista.js:CSS_GUIA); html:has(.x:focus) não serve, porque o salto para um alvo que não
se foca tira o foco antes de o salto começar. Ainda assim, recarregar com o #topo no endereço desliza do sítio onde se
estava até ao topo.

## Uma margem da área segura lida pelo env() some dentro da APK
Dentro da APK, o env(safe-area-inset-*) vale 0 em todas as páginas: as barras do sistema e o recorte descem a zero até
à WebView (MainActivity.java), para ela não os somar outra vez às --inset-* que a página recebe pelo
window.__setInsets. Uma página que leia o env() direto fica com o cabeçalho debaixo da barra de estado e a barra de
baixo em cima da pega dos gestos, e no browser parece bem. Foi o back office (KAN-218). Toda a página que a APK abre
lê --inset-*, com o env() só como valor por omissão no :root; a APK escreve-as no <html> de qualquer página
(MainActivity.java:INSETS_JS), e chama o window.__setInsets onde existe (a app, o back office). Foi também a montra, os
guias e os documentos legais (KAN-223), que não têm JavaScript para receber as margens. Ainda lê o env() direto a
Documentação do back office (/equipa/docs, docs-vista.js).

## Um nome de variável que começa por «on» parte o teste da CSP
O testes/csp-paginas.test.js procura on…= no JavaScript servido (o que escreveria um manipulador num atributo), com
/\son[a-z]+\s*=/: uma variável chamada onde (var onde = …) chega para falhar. No guião e na camada, os nomes não
começam por «on» seguido de letras.

## O IP de um pedido ao /mcp é o da plataforma, não o da pessoa

Os pedidos do Claude e do ChatGPT chegam dos servidores da Anthropic e da OpenAI: o `CF-Connecting-IP` é o deles. Um limite por IP é, na prática, um teto por plataforma (por isso o do `mcp.js` é largo, 60 em 10 s), e um ticket de segurança «IP x.x.x.x» do `/mcp` apontava para a Anthropic. O cliente também não vem em cada pedido: na era antiga o `clientInfo` só vem no `initialize`, e os pedidos seguintes contam como «outro» a não ser que o User-Agent o diga.

## Um caminho novo na raiz tem de responder antes do `if (naRaiz)`

No fim, o `index.js` reencaminha (302) para a app os caminhos da app no rendorium.com (`lib/endereco-unico.js:caminhoDaApp`: a API, o `/equipa`, o `/t/entrar` e o manifesto) e dá a 404 própria a todos os outros (desde 2026-12-09, KAN-253; antes iam todos para a app). Um caminho novo da montra que responda depois disso fica uma 404; um caminho novo da app que não esteja no `caminhoDaApp` também. Um `POST /mcp` num 302 passava a GET, e o Claude perdia o `Authorization` num redirecionamento para outro host. O `/mcp` e a `/assistentes` respondem antes, como os guias e os documentos; o `testes/mcp.test.js` confere que o `/mcp` na raiz não dá 302.

## A CSP não protege o /mcp, e não precisa de CORS

A CSP só manda em documentos que o browser mostra; o `/mcp` responde JSON a servidores (o `harden` veste-o na mesma, sem efeito). A proteção que conta é o `Origin` (403 a outro site), que o protocolo manda contra o DNS rebinding. Não se acrescenta CORS: os assistentes chamam do servidor deles, e o Inspector no browser tem o seu proxy. A Anthropic avisa que um `Origin` estrito de mais dá «Couldn't reach the MCP server»: a lista prova-se com os clientes reais.

## Um véu por janela empilhada: mudar o de baixo pisca
Com janelas empilhadas cada uma tem o seu véu. Se, ao abrir a de cima, a de baixo passar logo a meio véu (.under .bg)
e o véu da de cima entrar do zero com o @keyframes de entrada, o escuro total cai de uma vez (medido na pílula: de
.66 para .30 em escuro, no primeiro frame) e só depois volta a subir (.76). No telemóvel vê-se como um piscar. A de
baixo fica com o véu que tem; a de cima acrescenta o resto (--veu-pilha), na app e
na pílula. O escuro de uma pilha mede-se frame a frame como 1 − Π(1 − alfa·opacidade) dos véus no ecrã; a abrir
só pode subir, a fechar só descer (testes/veu-pilha.test.js).

## Trocar o conteúdo de uma janela que se mexe: esvaziar e encher pisca
Numa janela que troca de item com um gesto (o deslize entre tickets da pílula), deitar fora o que se sabia do item e
pedi-lo outra vez faz o corpo nascer vazio e crescer aos saltos depois de assentar (medido a 384×832: 949 px com a
captura vazia e a roda dos comentários, 1413 com a captura, 2213 com os comentários e as miniaturas), e o vizinho do
gesto entra com «A carregar», diferente do que fica. Uma imagem num nó novo, mesmo com o mesmo object URL, é
descodificada outra vez: no telemóvel é um fotograma vazio. O que se mostrou guarda-se enquanto a janela vive, o
vizinho pinta-se do mesmo sítio e o nó que entrou é o que fica; repintar com o mesmo HTML não toca no DOM. Mede-se
fotograma a fotograma: a altura do corpo depois de assentar tem uma forma só (testes/kan245-janela-sem-piscar.test.js;
KAN-245).

## As janelas tapadas pintam-se na mesma: a folha que se mexe mostra a de trás no Android
Uma folha com os cantos redondos não é opaca para o browser, e ele não descarta o que fica por baixo dela: com três
janelas de 93dvh (a ficha de um imóvel com as fotos, a lista dos tickets, o ticket), as três pintam-se e guardam-se na
memória da placa. No Android, a folha que se mexia (a subir, a rolar, a deslizar de lado) chegava ao ecrã com bocados
por pintar, que são transparentes, e via-se a janela de trás; no painel, sem a ficha por baixo, não piscava. No PC não
se reproduz, nem com a GPU e pouca memória (--enable-low-end-device-mode, --force-gpu-mem-available-mb), nem com o CPU
4× mais lento: o render, o refrescarFichas e as janelas de baixo estavam quietos. Uma janela que a de cima tapa por
inteiro, parada, fica .tapada e não se pinta (componentes.js:janelasTapadas); o corpo que rola tem fundo opaco, para o
que falta pintar ser da cor do cartão. Prova-se no telemóvel; no PC mede-se que a de logo abaixo nunca está escondida
com a de cima fora do sítio, e que o ecrã parado fica igual (testes/kan245-sobre-ficha.test.js; KAN-245).

## Um bloco de dados ld+json também é um <script>
Um teste que diz «a página não tem JavaScript» tem de tirar os blocos application/ld+json antes de procurar <script
(landing.test.js:semDados), e um que procura o IRS «fora dos sítios certos» também (a descrição dos dados diz IRS, como
a meta). Os dados de uma página pública escrevem-se só na raiz, com o < escapado (guia-vista.js:blocoDeDados), e só
dizem o que a página diz. O Google exige aggregateRating ou review para mostrar uma app com estrelas: sem elas, os
dados valem para a compreensão, não para o aspeto nos resultados.

## A porta do dev e quem lê sem cookies
A porta do dev (teste.js:portaDoDev) dá o 404 seco a qualquer pedido sem sessão de teste nem passe. Quem lê sem
cookies (uma app de calendário, o browser de fora para onde a APK manda os endereços, os servidores do Google
Calendar) leva esse 404 antes de chegar à rota. Uma rota pública nova que tem de funcionar no dev precisa de uma
exceção na porta, a mais estreita que serve: um padrão ancorado (não um prefixo) e só os métodos dela, como a ligação
do calendário (teste.js:passaSemSessao com rotas/calendario.js:CAMINHO_RE, GET e HEAD), com o teste na
testes/porta-dev.test.js dos dois lados (passa o caminho certo; não passam outro método, outro sufixo, outro tamanho,
maiúsculas, «..»).

## O run_worker_first casa com o caminho por descodificar
As regras do run_worker_first comparam-se com o caminho como chega, ainda codificado, e só depois os assets o
descodificam. No dev, o /index.htm%6c não casava com o "/*.html", os assets serviam-no como /index.html e o tratamento
de HTML respondia 307 para «/», à frente da porta. A lista do dev tem por isso o "/*%*": qualquer caminho da raiz com
um carácter codificado passa pelo worker. Uma regra nova que conte com a extensão tem de contar também com ela escrita
em %xx.

## Um touchmove que cancela faz o browser esperar
Um ouvinte de touchmove com passive:false no documento faz o browser esperar pela linha principal antes de cada
rolagem que começa debaixo dele. O puxar para atualizar só o pendura com a página no topo (cloud/puxar.js:puxOuvir), e
tira-o quando ela rola; e só cancela o touchmove quando o gesto já é dele e o browser ainda o deixa (cancelable).

## Uma secção nova da montra precisa do nome no dicionário do rasto
Uma secção nova da montra com id precisa do nome dela no dicionário do rasto (equipa-guiao.js:SECCOES_RASTO); o
testes/rasto-dicionario.test.js lê os <section id> do landing.js e falha sem ele. O texto de uma pergunta frequente
da montra é texto simples (sem <, &, aspas nem marcas de ligação): vai igual para a página e para o FAQPage, e o
testes/montra-perguntas.test.js recusa marcas.

## Uma função copiada pelo .toString() não é o código que se escreveu

O script da pesquisa dos guias (guias/pesquisa-cliente.js:GUIAO_PESQUISA_GUIAS) leva as funções do núcleo pelo
`.toString()`, para dar no browser o mesmo que o servidor. Nos testes, em Node, o texto é o do ficheiro; no worker
não: o wrangler empacota-o com o esbuild em keepNames, que mete `__name(f, "nome")` dentro das funções, e muda o nome a
uma função que colide com outra do worker (`normalizar` passa a `normalizar2`, e o `.name` continua a dizer
`normalizar`). O browser recebia chamadas a um `__name` que não existe e a um `normalizar` que já não se chamava
assim, e a pesquisa rebentava com um ReferenceError, com todos os testes verdes (KAN-254, apanhado na prova do 8788).
O script tem um `__name` que só devolve a função e dá às renomeadas o nome com que o resto as chama; o
`testes/guias-pesquisa-cliente.test.js` dá-lhe as funções como o esbuild as deixa e corre-o (a reprodução é à mão: a
bateria do CI corre sem dependências, e um `import 'esbuild'` num teste parte o CI). Um código novo que se sirva pelo
`.toString()` faz o mesmo, e prova-se no wrangler dev, não só no Node.

## O dec() não escapa, e o ctKv já escapa
`dec(x)` só troca o ponto pela vírgula: um texto com `"` ou `<` sai igual. Num `value="…"` ou num texto, é
`esc(dec(x))`. O testes/seguranca-xss.test.js falha se um `value="${…}"` de web/app ou web/cloud não passar pelo
`esc()`.

O `ctKv` já escapa: passar-lhe `esc(x)` escapa duas vezes (o `&amp;` aparece no ecrã), e o teste falha. HTML de
propósito vai pelo `ctKvHtml`, e a chamada nova entra na lista revista do teste, com a razão.

## O anexo solto é de quem o carregou, o preso segue a casa
Um anexo (a linha em `files`) tem duas vidas. Solto (`house_id` NULL: subiu antes de o registo que o refere chegar ao
servidor), só quem o carregou o lê, troca, apaga e prende (files.js:acessoAoAnexo). Preso a uma casa, decide a casa,
para toda a gente — quem o carregou incluído: sem acesso a ela (acesso.js:acessoACasa) não o lê, não o troca, não o
apaga, não o renomeia nem o leva para uma casa sua. Numa casa apagada fica só com o criador dela, para o «Anular» a
trazer inteira.

Por isso, cada caminho que tira a alguém o acesso a uma casa passa ao dono os anexos que essa pessoa lá carregou
(acesso.js:anexosAoDono): o colaborador removido ou que sai, a casa que sai da lista dele, a ligação cortada, a
partilha tirada e as saídas de um grupo (todas acabam em conexoes.js:fecharQuotasDeQuemSaiu), as duas saídas pela
ficha do imóvel (casas.js:sairComoColaborador, casas.js:sairDaCasaUmaVez) e a casa que volta do «Anular» sem as
partilhas nem os cargos (escritas.js:casaGravada). Um caminho novo que tire o acesso chama o `anexosAoDono` no fim do
lote, depois das linhas que o tiram: a instrução só passa os de quem já não chega à casa, e decide-o pela mesma
pergunta do `acessoACasa` escrita em SQL (acesso.js:chegaACasaSQL). Uma porta nova no `acessoACasa` entra também no
`chegaACasaSQL` — o testes/seguranca-anexos-acesso.test.js compara os dois em todas as portas. O que passa conta no
espaço do dono (500 MB); se o passar, nada se apaga e tudo continua a abrir, mas os envios novos do dono são recusados
até ele libertar espaço.

## O teto de espaço confere-se na instrução que grava
O teto de cada conta (files.js:TETO_POR_CONTA) não se confere com uma soma lida antes do INSERT: envios em paralelo da
mesma conta liam todos a mesma soma e passavam todos. O INSERT da linha do anexo é a reserva do espaço — `INSERT …
SELECT … WHERE (soma dos outros) + tamanho <= teto` —, a D1 corre as escritas uma a uma, e `meta.changes` diz se
entrou. Só depois se escreve no R2; se o R2 falhar, a reserva larga-se (a linha nova sai, a de um anexo que já existia
volta a ser a de antes). O mesmo INSERT não pisa a linha de outra conta com o mesmo id (`ON CONFLICT … WHERE
files.owner_id = excluded.owner_id`), e a recusa relê para distinguir o 409 do 413.

## As ações vão presas por SHA, e o wrangler é o do lock
Cada `uses:` dos workflows leva o SHA de 40 hex do commit e a versão num comentário (`uses: actions/checkout@<sha> #
v7.0.1`): uma etiqueta move-se, um SHA não, e o repositório é público. O Dependabot sabe subir esta forma (muda o SHA
e o comentário juntos). Para mudar de versão à mão: `gh api repos/<dono>/<repo>/git/ref/tags/<etiqueta>` dá o objeto
da etiqueta; se for do tipo `tag` (anotada), `gh api repos/<dono>/<repo>/git/tags/<sha>` dá o commit. O wrangler dos
workflows é o do `package-lock.json`: um passo `npm ci` antes do primeiro `npx wrangler`, e nunca `npx
wrangler@<versão>`, que vai buscar ao registo a versão do dia e as dependências dela sem lock
(testes/seguranca-entrega.test.js).

## O estado do terraform não vem do repositório
O `terraform/terraform.tfstate` vive no R2 (`gestor-imobiliario-infra`): o deploy trá-lo de lá e é o único sítio de
onde se lê. Nenhum workflow o lê do checkout (testes/seguranca-entrega.test.js): quem precisar de um id de um recurso
pergunta à API da Cloudflare pelo nome (como o limpar-dev) ou corre o `terraform output` depois do passo que traz o
estado.

## O back office só aceita escritas do próprio back office
A API da equipa (`/api/equipa/*`) vive de um cookie (SameSite=Lax), e o Lax deixa passar pedidos de outro subdomínio
do mesmo site e formulários da própria origem. Por isso, antes de qualquer rota (equipa.js:pedidoDeFora e
equipa.js:escritaSemCliente, chamadas no index.js):

- um `Origin` que não seja o do worker dá 403, em qualquer método;
- numa escrita, um `Sec-Fetch-Site` que não seja `same-origin` nem `none` dá 403;
- uma escrita sem o cabeçalho `X-Rendorium-Equipa: 1` dá 403 («Este pedido não veio do back office.»). Um formulário
  não o consegue mandar, e um fetch de fora precisaria de um preflight que o worker nunca autoriza;
- uma escrita com corpo tem de ser `application/json`, menos os três envios de ficheiro (PUT dos anexos de um cartão,
  da imagem e dos anexos de um ticket de QA).

Quem escreve um cliente novo do back office passa pelo `pedir` do guião (equipa-guiao.js), que junta o cabeçalho, ou
pelo `qaOpcoes` da pílula (equipa-qa.js). Um `fetch` solto numa escrita dá 403. Foi o que aconteceu aos Objetivos
(KAN-552, KAN-554): o `objApi` (equipa-objetivos.js), que não pode usar o `pedir` porque a recusa traz o campo, nasceu
antes desta regra e ficou sem o cabeçalho, e adicionar um objetivo ou marcar um passo dava 403 nos dois ambientes.
Agora o testes/equipa-origem.test.js lê todos os guiões `/equipa/*.js` que o paginas-recursos.js serve, e cada `fetch(`
tem de estar num dos clientes que levam o cabeçalho (o `pedir`, o `objApi` e o `enviarJson` da entrada). O fetch de
exemplo do testes/objetivos-cliente.test.js recusa, como o servidor, uma escrita sem ele. O `/api/equipa/sair` não pede o
cabeçalho (só apaga a sessão de quem o chama), mas o `Origin` vale lá também.

O POST de /equipa/entrar chega com `Origin: null`: a página é servida com `Referrer-Policy: no-referrer`, e com essa
política o browser manda `Origin: null` no POST do formulário. Esta rota aceita o `null` e decide pelo
`Sec-Fetch-Site` (só `same-origin` ou sem cabeçalho). Continua a ser um formulário sem JavaScript (a página tem a CSP
estrita), e o segredo é o bilhete de uso único: um pedido de fora nunca chega a gastá-lo.

## Texto de fora nos avisos do Discord
O Discord lê markdown na descrição, nos campos e no título de um embed. O texto que vem de quem usa a app (a mensagem
de um relato, o «Onde», o assunto e o corpo de um pedido, o nome) passa por `textoSemMarkdown` (notify.js), que escapa
cada carácter de markdown com uma barra, o «://» incluído, para um endereço solto não virar ligação. As mensagens de
erro vão em `blocoDeCodigo`, que troca as crases do texto por «ˋ» (U+02CB) para o bloco não fechar a meio. Os rodapés
(`footer.text`) não leem markdown e ficam como estão.

## Um travão é um passo só
Contar e decidir num travão é uma instrução só na D1 (worker/src/lib/limites.js:rateLimit, um `INSERT … ON CONFLICT DO
UPDATE … WHERE … RETURNING`). Ler o contador e escrevê-lo em dois passos deixa uma rajada ler o mesmo número em todos
os pedidos e passar toda. O contador para no limite mais um: a escrita que lá chega é a primeira recusa da janela, e
só ela abre o ticket de segurança.

## O que diz se um email tem conta
Uma rota sem sessão que recebe um email faz o mesmo trabalho com conta e sem ela até à resposta: as mesmas escritas e
o mesmo cálculo antes de responder, e o que só se faz com conta (gravar, mandar emails, relatar) depois da resposta,
num ctx.waitUntil (worker/src/rotas/auth.js:reporEmFundo).

## O wrangler dev só vê um host
O wrangler dev reescreve o host de cada pedido para a primeira route do wrangler.toml (app.rendorium.com, sem porta,
em http): o Host que o browser manda não chega ao request.url. Por isso o servidor local não distingue o host da app
do da equipa, e o EQUIPA_HOST do [vars] mandava o /equipa local para o equipa.rendorium.com a sério. O servidor local
(ENV_NAME percurso) ignora a variável (worker/src/lib/endereco-unico.js:hostDaEquipa) e serve o back office no host
único, como antes. Para provar os dois hosts, serve-se o worker em processo, num servidor https de Node, com o Host no
URL; o browser precisa do --host-resolver-rules e do --ignore-certificate-errors, e só em https o Chromium guarda um
cookie __Host-/Secure (o --unsafely-treat-insecure-origin-as-secure não chega).

## Os ficheiros estáticos respondem em todos os hosts
Em produção os ficheiros de web/ respondem antes do worker (o run_worker_first só tem o «/» e o manifesto), também no
equipa.rendorium.com. Lá não fazem nada: a API da app dá 404 nesse host (worker/src/equipa.js:portaDaEquipa), por isso
uma página da app aberta no host da equipa não lê dados nem sessões. Uma página HTML nova em web/ que mostre conteúdo
vindo de fora sem a API é a exceção a rever: correria na origem do back office.

## Uma rota nova chumba sem entrada na matriz
Cada condição que decide uma rota da API da app (o `path === …`, o `seg[N] === …`, o `method === …` em
worker/src/rotas/, nas rotas de teste.js:rotasContasDeTeste, nos handlers do files.js e nas /api/ do index.js) tem de
ter uma entrada em testes/lib/matriz-rotas.js (MATRIZ), ou uma linha em GUARDAS quando não é uma rota (um prefixo, um
travão, um serviço desligado). Sem ela, o testes/seguranca-matriz.test.js chumba e diz a chave a pôr no `onde`. A
entrada diz como se cria o objeto da conta A, o que recebe uma conta B sem relação (e o retrato da base e do R2 tem de
ficar igual), o que recebe um colaborador de A por cargo e, nas rotas do dev, o 404 em produção. Mudar o texto de uma
condição, nem que seja um espaço, também obriga a corrigir o `onde`: a entrada que aponta para uma condição que já não
existe chumba. Um ficheiro novo em worker/src/rotas/ é lido sozinho; se for só do back office (/api/equipa/…), vai para
ROTAS_SO_DO_BACK_OFFICE, com o porquê.

## O fs.cpSync mata o node nesta máquina
Num script de prova, copiar uma pasta do repositório (web/, worker/, testes/) com o fs.cpSync({recursive:true}) mata o
node com 0xC0000409 (o código 127 no Git Bash), sem mensagem nenhuma: o «á» do caminho. Copia-se ficheiro a ficheiro
(readdirSync e copyFileSync).

## O headless shell não sabe instalar
O headless shell do Playwright (chromium_headless_shell-1234) não tem o gestor de instalação: o
Page.getInstallabilityErrors dá a lista vazia para qualquer página, mesmo sem manifest. A instalabilidade prova-se no
Chromium inteiro (chromium-1234/chrome-win64/chrome.exe) em --headless=new, num contexto persistente (num contexto normal
do Playwright acusa in-incognito).

## O Semgrep CE não segue um valor de uma função para outra
A versão grátis do Semgrep só olha para dentro de cada função: um registo passado a uma função que o escreve cru (a forma
do ctKv no KAN-462, `<b>${v}</b>`) não se vê. As regras da casa (.semgrep/casa/) apanham as formas locais (value="…", um id
ou um data-click, o dec(), o innerHTML); o resto continua a ser dos testes de XSS (testes/seguranca-xss.test.js) e da
revisão.

## O Semgrep só corre no CI
Nesta máquina não há Semgrep, por isso um aviso dele só aparece depois do push. As duas regras da casa em que se cai mais:
- **SQL aos pedaços** (d1-prepare.yaml): dentro de um `prepare()`, um pedaço que não é um `?` tem de ser uma constante
  EM_MAIÚSCULAS ou sair de uma função `sql…()`. Um nome como `lista` é acusado, mesmo que o texto seja fixo.
- **O campo de um objeto no `innerHTML`** (html-sem-esc.yaml): `o.titulo` cru é acusado, mesmo que quem chama já o tenha
  escapado. O texto escapa-se no sítio onde entra no HTML; o que já é HTML entra num parâmetro à parte.

## O Semgrep lê «?.5» como encadeamento opcional
O analisador de JavaScript do Semgrep tropeça num número sem o zero depois de um «?» (`a<2?.5:b`): lê o «?.» como
encadeamento opcional e deixa o ficheiro «lido em parte», sem acusar o resto. Escreve-se `0.5` (o web/app/graficos.js
tinha um, corrigido no KAN-477).

## Uma exceção numa regra do Semgrep vai com um caso
Calar um falso alarme do Semgrep faz-se na regra (.semgrep/casa/), pela forma ou pelo nome da função com a razão no
cabeçalho, nunca com um nosemgrep no código: o testes/seguranca-semgrep.test.js chumba um nosemgrep. A exceção leva um
caso `ok:` no .js ao lado da regra, e o semgrep --test do CI chumba se ela calar um caso `ruleid:` que lá esteja.

## Uma PWA instalada não recebe as ligações de outra app no Android 12+

Instalada pelo Chrome ou pelo Samsung Internet, uma PWA é uma WebAPK, com intent filters para o scope dela. As WebAPK não são apps verificadas (o assetlinks.json não as pode listar: a chave é do servidor que as cria), e no Android 12+ um web intent genérico só vai para uma app aprovada para o domínio. Por isso um `startActivity` com o URL vai para o browser predefinido, e não para a PWA. Só a abre quem a pessoa aprovou à mão (*Definições › Apps › <PWA> › Abrir por predefinição › Abrir ligações suportadas*), ou o próprio browser: o Chrome abre a WebAPK dele quando o intent lhe chega. O `setPackage` para a WebAPK salta a aprovação, e não se usa com um endereço que leva uma credencial: a APK não consegue verificar a assinatura da WebAPK (a do Samsung nem é pública), e qualquer app pode declarar o host. Foi o KAN-512 (APK 33.0, MainActivity.abrirNaAppDaEquipa).

A PWA do Samsung Internet nem com a aprovação à mão: aparece em *Aplicações*, mas sem «Abrir por predefinição», e o Samsung Internet não lhe passa o endereço (abre-o num separador). Abre-se pelo nome (setClassName), e só depois de o `getInstallSourceInfo(pacote).getInitiatingPackageName()` dizer que foi o Samsung Internet a instalá-la, com o certificado conferido. O iniciador é o único sinal que nenhuma app muda: o instalador de registo muda-se, e o de origem é declarado. Uma APK descarregada pelo browser não passa, porque quem inicia a instalação é o instalador do Android. Foi o KAN-512-2 (APK 34.0, MainActivity.instaladaPeloSamsungInternet).

## O wrangler dev reescreve o host, e a chave de acesso assina com o verdadeiro

O servidor local muda o host de cada pedido para a primeira route
(app.rendorium.com), e o browser assina a chave de acesso com a origem que vê
(http://localhost:8792). Sem nada, o RP ID saía app.rendorium.com e o browser
recusava com SecurityError («Este endereço não pode usar chaves de acesso.»). No
percurso, o RP ID e a origem vêm da variável EQUIPA_ORIGEM_LOCAL (--var
EQUIPA_ORIGEM_LOCAL:http://localhost:<porta>), aceite só se for um localhost em
http (equipa-chaves.js:rpDe). Em produção e no dev a variável não conta.

## A @simplewebauthn/server codifica um desafio em texto como UTF-8

Dar ao generateRegistrationOptions (ou ao de entrada) o desafio já em base64url
como texto faz a biblioteca codificá-lo outra vez, e o challenge do clientDataJSON
deixa de bater com o que se guardou. Passa-se o Uint8Array dos bytes
(equipa-chaves.js:bytesDeB64), e a biblioteca devolve-o em base64url. O contador
que recua lança um erro com «counter» na mensagem: é por aí que se escreve o
equipa.chave.clone no rasto.

## A vista só de leitura e o servidor local

- O `wrangler dev` reescreve o host de cada pedido para a primeira route
  (`app.rendorium.com`), e com ele a Origin.
- O bilhete fica preso a esse host. A ligação que o back office devolve vai
  para o `EQUIPA_ORIGEM_LOCAL` quando o ENV_NAME é `percurso`, a mesma
  variável das chaves de acesso.
- A prova precisa de `--var EQUIPA_ORIGEM_LOCAL:http://localhost:<porta>` e de
  abrir o browser em `localhost`, não em `127.0.0.1`.

## Os anexos na vista da equipa e o 403

A camada da nuvem dos anexos (`cloud/anexos.js:subirAnexo`) lê um 403 como
«não subiu» e diz «Fica neste aparelho; tentamos de novo.». Na vista, isso
é falso nas duas metades. Por isso o `fetch` da vista
(`web/app/leitura.js`) rejeita as escritas em `/api/files/` como uma falta
de rede, sem as mandar: a nuvem cala-se nesse caminho e o anexo fica na
memória da janela. Uma rota nova de escrita de anexos, fora de
`/api/files/`, precisa da mesma regra.

## Um separador aberto depois de esperar é travado

O browser só deixa abrir uma janela enquanto o toque está fresco. Um PDF demora
a gerar-se (as letras, as fotografias), por isso o separador abre-se vazio no
toque e recebe o endereço no fim (`web/app/contrato-pdf.js:pdfGerar`). Entre o toque
e o `pdfGerar` não pode haver um `await`. O endereço é um `blob:`: a app
instalada no iPhone não o lê noutro separador, e o visor volta a lê-lo ao
guardar, por isso não se revoga logo.

O Chromium das provas (o headless shell) não tem visor: `pdfViewerEnabled` dá
`false` e o botão diz «Descarregar PDF». Para ver o separador, usar o Edge
instalado (`channel: 'msedge'`); para a APK, uma ponte a fingir.

## A ponte da APK pode não se deixar tirar

O WebView injeta a `window.Android`.

- O `leitura.js` tenta tirá-la. Se ela ficar, cala cada método.
- Cada função da app que descarrega, partilha ou grava pela APK pergunta
  também `soLeituraSemFicheiro()`.
- Uma função nova que leve dados para o aparelho tem de perguntar o mesmo.

## Os testes que fingem o Discord e o cache das verificações

O `equipa.js` lembra, por isolate (`verificadas`), o token de uma sessão já
revista. Um teste que reutiliza o mesmo token não volta a perguntar ao
Discord: cada teste usa um token novo.

## Uma app antiga numa janela da vista

O service worker de quem é da equipa ainda tem a versão anterior, sem o
`leitura.js`. A app:

- não manda o cabeçalho, e por isso abre a conta própria de quem é da equipa,
  nunca a da pessoa;
- não há fuga, só uma vista que não funciona até a app atualizar.

## Um cabeçalho preso numa caixa que rola com enchimento em cima

Um `position: sticky; top: 0` dentro de uma caixa que rola prende-se abaixo
do enchimento de cima da caixa, e o que rola vê-se nessa faixa, por cima do
cabeçalho (a Política e os Termos, KAN-544). O espaço de cima, e o
`--inset-top`, vão no próprio cabeçalho, com fundo, e a caixa fica sem
enchimento em cima (estilos.css:.cw-doc-topo). Também serve o cabeçalho
cobrir o enchimento com `top` negativo, como o `.tf-barra`
(testes/documento-cabecalho.test.js).

## Uma barra presa mais estreita do que a fila que desliza por baixo
Uma fila que desliza de lado e encosta às bordas do ecrã com margem negativa
(`.aj-tutoriais`, `.mov-tot`) passa também por baixo das barras presas da
página. Uma barra presa que só ocupa a largura do conteúdo deixa os cartões à
vista nos 16px de cada lado dela (KAN-547). A barra leva a mesma margem
negativa da fila, e o enchimento devolve o conteúdo ao sítio
(estilos.css:.def-voltar, testes/ajuda-voltar-preso.test.js). Os utilitários
`u-m-…` e `u-p-…` pesam (2,1,0): a regra que os corrige leva `#raiz#raiz` e
mais uma classe.

## O token do FCM é coisa do passado
Desde o firebase-messaging 25.1.0, o `getToken()`, o `deleteToken()` e o
`onNewToken()` estão obsoletos, e o `message.token` da API v1 também. Usa-se
o FID: `FirebaseMessaging.getInstance().register()` e `unregister()`, o
`onRegistered(fid)` e o `message.fid`, com
`firebase_messaging_installation_id_enabled` no manifesto. Apagar o FID na
Google é o `FirebaseInstallations.getInstance().delete()`, que vem com o
messaging.

## O register() do FCM falha calado
O `FirebaseMessaging.getInstance().register()` devolve um `Task<Void>`: uma
recusa da Google (a chave da API restrita ou errada, a app que não é do
projeto, a Firebase Installations API desligada, sem rede) chega como Task
falhada, nunca como exceção, e o `onRegistered` nunca é chamado. Um
`try/catch` à volta não apanha nada. Ouve-se o Task até ao fim
(`addOnFailureListener`), e o `FirebaseInstallations.getInstance().getId()`
também, porque é ele que diz porque a Installations recusou
(Push.java:pedirRegisto). O mesmo para o `unregister()` e o `delete()`: são
assíncronos, e um `register()` pedido logo a seguir a um `delete()` que ainda
corre fica com um FID que a Google apaga (Push.java:largar espera pelos dois,
com `Tasks.await`, fora da thread principal).

## O Firebase não arranca sozinho, e não pode arrancar antes do sim
Sem `google-services.json` nem o plugin, o `FirebaseApp` inicia-se à mão, só
com os quatro valores do flavor. Iniciar antes do sim já cria o FID na
Google, por isso a APK só o inicia com o sim, ou com um registo por largar.

## O SDK junta permissões ao manifesto
O firebase-messaging junta `INTERNET`, `ACCESS_NETWORK_STATE`, `WAKE_LOCK`,
`com.google.android.c2dm.permission.RECEIVE`, `POST_NOTIFICATIONS` e o
`AD_ID`. O nosso manifesto tira o `AD_ID` com `tools:node="remove"`
(testes/apk-push.test.js). As do SDK só se veem no manifesto final do Gradle.

## O logout tem de largar o aparelho antes de a sessão sair
O api.js larga os aparelhos da sessão (lib/push.js:largarAparelhosDaSessao)
antes do rotasAuth, pelo hash dos tokens do pedido. Mexer na ordem deixa o
telemóvel a receber os avisos da conta anterior. Por isso a APK também
confere a sessão de cada aviso antes de o mostrar.

## Um 404 do FCM nem sempre é um aparelho morto
Só o `UNREGISTERED`, no topo ou nos `details`, apaga o aparelho. Um projeto
mal configurado também dá 404, e não pode apagar os aparelhos todos.

## A base da equipa no wrangler dev local
Os objetivos vivem na EQUIPA_DB (gestor-imobiliario-equipa), com as
migrações em migrations-equipa/. Uma pasta de estado antiga (a
.wrangler/state-revisao, por exemplo) não tem as tabelas dela, e os
Objetivos dão erro até se aplicarem as migrações:
`npx wrangler d1 migrations apply gestor-imobiliario-equipa --local --persist-to <pasta>`.
O interface.yml já o faz no CI.

## Ler os objetivos remotos com um wrangler.toml temporário
O wrangler.toml tem dois PLACEHOLDER de bases (PLACEHOLDER_D1_ID e
PLACEHOLDER_D1_EQUIPA_ID). Uma config temporária que só troca o primeiro
serve para ler a base de um ambiente; os objetivos estão na
gestor-imobiliario-equipa, que o scripts/objetivos.mjs já acha sozinho.

## As migrações da base da equipa só acrescentam
O deploy do dev aplica as migrations-equipa/ à mesma base que a produção
usa, antes de o código chegar à produção. Uma migração que apague, mude o
nome ou o tipo de uma coluna parte a produção no dia em que entra no dev.
Só tabelas novas, colunas novas com valor de omissão e índices
(testes/objetivos-partilhados.test.js).

## O espaço antes de «%» e «€» no guia de declarar é o fino que não quebra
Num texto de guia com «10 %» ou «2 300 €», o espaço antes de «%» e «€» no guia de declarar (guia-vista.js) é o fino
que não quebra (U+202F); os testes do guia.test.js contam-no. Os guias em `worker/src/guias/` usam o espaço normal, e
o simulador põe o fino sozinho (semQuebrasNosNumeros).

## Um código de lei citado fora da ligação faz falhar o guia-ligacoes
Um código de lei citado fora da ligação («o Código do Imposto do Selo isenta…») faz falhar o guia-ligacoes.test.js
(referência sem ligação): o nome do código vai dentro da `{…|id}`.
## Um vm devolve arrays de outro reino
Um teste que corre as funções da nuvem num `vm` recebe arrays de outro reino:
`assert.deepEqual(app.f(), [1, 2])` falha mesmo com os mesmos valores.
Espalha primeiro: `assert.deepEqual([...app.f()], [1, 2])`.

### Mudar o texto da Política ou dos Termos
O testes/legal-privacidade-datas.test.js falha quando o texto muda: sobe a
ALTERADA (a Política) ou a ALTERADA_TERMOS (os Termos), com a frase do que
mudou, se nada mudou nos direitos, deveres, dados ou prazos; senão, a VERSION dos
dois lados (web/legal.js e worker/src/lib/http.js). Junta a linha ao REGISTO com
o resumo que o teste mostra. Subir a VERSION junta uma entrada no fim da lista
MUDA (web/legal.js): as das versões anteriores ficam, para quem saltou uma. A
data da entrada é a da VERSION: se o promove acerta uma, acerta a outra.
### O portão dos Termos (api.js:portaoDosTermos)
Uma rota nova que alguém sem os Termos aceites tem de poder usar (apagar,
exportar, retirar um consentimento) vai para PASSA_SEM_TERMOS; senão fica
atrás do 403 «termos_por_aceitar». As leituras (GET/HEAD) passam sempre.
Um teste que escreva um utilizador direto na base sem terms_version leva
o 403 nas escritas: use testes/lib/api.js:conta, que já põe a versão.

## Um check exigido e um workflow com filtro de caminhos
Um workflow que não dispara não dá check nenhum, e a ruleset fica à espera dele
para sempre (uma corrida à mão no mesmo commit não conta para o PR). Um check que
o main exija não leva `paths` no pull_request: o job corre sempre e um passo
decide se há trabalho, como no interface.yml.

## Uma linha do audit_log acaba ao fim de 2 anos

O cron diário apaga-as (lib/auditoria.js:podarRegisto, KAN-542). Uma leitura nova
que decida alguma coisa por uma linha antiga tem de guardar o efeito no lote dessa
poda, como o house_gestos e o users.email_da_equipa, ou de aceitar que ele acaba.
E uma ação nova cujo detalhe só leve ids entra em DETALHE_SEM_TEXTO: sem isso, o
detalhe sai quando a conta se apaga.

## O ano não se guarda ao carregar

O YEAR (web/app/formato.js) é um let que o acertarAno muda. Não o copies para uma
variável de topo nem para um valor por omissão calculado ao carregar: fica no ano
velho numa app aberta na passagem do ano.

## O UID de um planeado no calendário do telemóvel não é o dia dele

Nos de dia 29 a 31 leva a data encadeada que tinha antes do KAN-587, para o evento
que já está no telemóvel mudar de dia em vez de se duplicar. Trocá-lo pelo dia
certo duplica os eventos de quem já subscreve.

## O process.env.TZ muda o fuso a meio do processo

Também no Windows: um teste corre vários fusos sem subprocessos
(testes/dias-criticos.test.js). Nos Açores, a 28 de março de 2027 as 00:30 não
existem.

## O que se junta a um «O que testar» depois dos passos vai num bloco à parte

Com uma linha em branco antes: sem ela entra no último passo
(worker/src/lib/kanban.js:passosDoTexto).

## O meta.changes da D1 conta as linhas dos gatilhos

Um UPDATE que dispara um gatilho devolve mais do que 1 em `meta.changes` (a tabela
`tickets` tem um, migração 0052). Mede-se com `>= 1`, nunca com `=== 1`.

## Uma linha presa num batch precisa da mesma condição do texto

Na D1 o batch é atómico, mas uma instrução que não muda nada não o faz falhar. As
capturas só se prendem com a condição de a mensagem ter entrado
(lib/anexos-pedidos.js:opsDePrender): sem ela, um pedido concluído a meio ficava
com capturas sem mensagem.

## O Git Bash deita fora o TZ ao lançar um programa do Windows

`TZ=Atlantic/Azores node …` no Git Bash corre no fuso da máquina, calado (só
`TZ=UTC` passa). Para provar um fuso, lançar o node de dentro de um node, com
`env: { TZ }`, e conferir `Intl.DateTimeFormat().resolvedOptions().timeZone`.

## Um console.* no worker leva texto fixo, ou é o registarErro

Os registos do servidor ficam 7 dias na Cloudflare: um erro inteiro levava o que a pessoa escreveu. O `testes/registos-servidor.test.js` recusa o resto. O que a limpeza não alcança é o endereço do pedido, que a Cloudflare junta por sua conta a cada linha: o `redact_query_string` tira o que vem depois do «?», mas um token no caminho (`/api/calendario/<token>`, `/api/convite/<token>`) fica lá se esse pedido falhar. Um token novo vai no corpo ou num cabeçalho, e nunca no caminho.

## O deploy em duas versões: o que não se vê

- `wrangler versions upload` e `versions deploy` não mudam as rotinas (cron) nem os domínios: é o `wrangler triggers deploy`, que o deploy corre depois da vigia. Num recuo não há nada a repor.
- O cabeçalho `Cloudflare-Workers-Version-Overrides` é ignorado em silêncio quando a versão ainda não chegou ao sítio. Confirma-se sempre pelo campo `publicacao` do `/versao.json`, que o deploy lá põe.
- As migrações correm antes de a versão nova entrar: durante alguns minutos é a versão anterior que serve com a base nova, e num recuo fica assim. Por isso só acrescentam (`testes/deploy-gradual.test.js`).

O que fica se o runner morrer a meio:

| Onde | O que fica |
|---|---|
| Antes de «Publicar», com as migrações feitas | A versão anterior, com a base nova. Como hoje. |
| Em «Publicar», «Provar» ou «Ler» | A versão anterior a 100 %. A nova pode ficar a 0 %: ninguém a recebe, e o deploy seguinte tira-a. |
| Em «Passar a 100 %» | Uma das duas a 100 %, nunca uma mistura por decidir. |
| Em «Confirmar» ou «Vigiar» | A nova a 100 %, sem ninguém a vigiar. Como qualquer deploy até hoje. |
| Em «Recuar» | Uma das duas a 100 %. O painel mostra qual. |
| Em «Aplicar as rotinas» | A nova a 100 %, com as rotinas de antes ou de agora. Repetir o deploy acerta-as. |
| Em «Marcar» | A nova a servir e a etiqueta na anterior. Repetir o deploy move-a. |

## Um ecrã que muda de propósito diz-se no commit

O Interface compara 66 ecrãs com o último commit que passou (`testes/ui/referencia.mjs`), sempre a 15 de outubro de
2026, às 10:30 de Lisboa (`testes/ui/relogio.js`). Um ecrã diferente chumba, a não ser que um commit desde esse o
diga no corpo: `Ecras: vista-dashboard, modal-*`, ou `Ecras: todos`. `node testes/ui/referencia.mjs` compara a
árvore com o HEAD e imprime a linha pronta a colar. Uma linha esquecida aceita-se com
`gh workflow run interface.yml --ref dev -f aceitar_ecras=true`.

Uma captura que muda sozinha costuma ser um temporizador, e não o acaso. O anel do «?» parecia o foco do teclado e era
o brilho da primeira visita (`web/app/navegacao.js:ajudaBrilhoTentar`).

## As medidas do Interface: um limite sai do runner, nunca de um PC

Ao lado do `percurso`, e sem entrarem nele, correm três medidas: `acessibilidade`, `desempenho` e `lighthouse`. Uma
passa a obrigatória depois de uma semana verde: o nome do job entra no `needs` do `percurso`, e o resultado dele no
passo «Juntar as partes».

- `gh workflow run interface.yml --ref <ramo> -f medir=true` faz cinco voltas, não chumba e acaba com a proposta de
  limites. Um limite a `null` só avisa; uma medida sem limite, ou um limite sem medida, chumba.
- Uma exceção de acessibilidade (`testes/ui/acessibilidade-excecoes.js`) leva a razão e o cartão. O registo avisa das que
  já não apanham nada.
- Uma versão nova do axe-core ou do Lighthouse traz regras e pesos novos: mede-se antes de entrar.
- Numa máquina local a raiz é a app, e fora de produção as páginas públicas levam a pílula do QA e o `noindex`. Para as
  medir como o Google as vê, o servidor levanta-se por `testes/ui/servidor-da-montra.mjs`.
- O `target-size` do axe acusa um botão meio tapado por outra camada como se fosse pequeno. A medida salta esses: os
  alvos tapados têm a regra deles no `testes/ui/invariantes.js`.
- O campo da pesquisa guarda o texto quando a vista se pinta outra vez (`web/app/vistas.js:barraDaPesquisaViva`), mesmo
  com o `txSearch` vazio. Um script que escreve lá duas vezes soma os textos.
- O Dependabot só lê os workflows com `directory: "/"`: uma action da casa em `.github/actions/` entra nas `directories`.

## O job que junta os outros corre sempre

Um check obrigatório que salta conta como cumprido. O `percurso` do `interface.yml` e o `testes` do `testes.yml`
têm `if: always()` e decidem pelo resultado dos outros jobs: sem isso, um motor vermelho saltava-os e o PR passava.
Um job novo entra na lista deles.

## O service worker não se regista em 127.0.0.1

Nem em `localhost`. Para o ver a trabalhar nesta máquina, o endereço é `http://app.localhost:<porta>`: o Chromium
resolve-o sozinho e trata-o como seguro. E o `wrangler dev` recarrega os ficheiros aos bocados: um
`registration.update()` logo a seguir a mudar o `sw.js` pode receber o de antes. Pede-se até haver um em espera.

## O que o Firefox e o WebKit fazem de outra maneira no percurso

- O WebKit não aceita um cookie `Secure` em http, nem na própria máquina: o servidor vai por `--local-protocol https`.
- O Firefox dá a um elemento em linha o `scrollWidth` do texto, com o `clientWidth` a 0. O Chromium e o WebKit dão 0
  nos dois.
- No WebKit, o Playwright põe uma `<style>` vazia antes de cada fotografia, e a CSP recusa-a. Está no
  `RUIDO_DO_MOTOR` do `testes/ui/percorrer.js`, que leva o ruído de cada motor com a razão e o endereço.
- Uma cena que abre um menu dentro de uma janela espera que a janela pare. No WebKit o corpo ainda rolava depois de o
  menu se medir.

## Um planeado automático depois do fim

Um planeado de renda ou de prestação com o `next` depois do `end` já acabou (`web/app/planeados.js:recJaAcabou`).
Fica assim até a app de quem o refaz o tirar. Quem lê o `next` tem de o saltar.

Quem refaz os planeados automáticos é quem recebe tudo o que a conta deles pede (`web/app/planeados.js:recRefaco`).
Um campo novo de que essa conta passe a precisar entra lá, ou um cargo que não o recebe volta a estragar a renda do dono.

## Um «del» recusado com 422 repete-se para sempre

O `/api/sync` responde 422 ou 403. Um «del» recusado com 422 volta em cada envio, sem fim; com 403 ou 404 o cliente
larga-o (`web/cloud/nucleo.js:pushNow`). Uma recusa definitiva de um «del» responde 403.

## O cargo por saber parece o do dono

Sem os cargos lidos (a app a abrir sem rede), `cargoDe` responde «dono». Antes de decidir por ele num imóvel de outra
pessoa, ver `web/app/planeados.js:recCargoPorSaber`.

## Uma prova com dados à sorte diz a semente

Os testes de propriedades (`testes/lib/geradores.js`) imprimem a semente do caso que falhou:
`SEMENTE=2:1 node --test testes/propriedades-fusao.test.js` corre só esse. `SEMENTE_BASE=nova` dá casos novos e
`CASOS=3000` corre mais.

## Um módulo do lib/acesso.js que precisa do rotas/estado.js

O `rotas/estado.js` importa o `lib/acesso.js`. Um módulo que o `acesso.js` use e que importe o `estado.js` fecha o
círculo, e rebenta com «Cannot access … before initialization» só em alguns pontos de entrada. Um `import()` dentro da
função também não serve: `testes/correcao-estrutura.test.js` proíbe ciclos, mesmo dinâmicos. Quem chama passa a função
(`lib/copia-dos-dados.js:copiaDaConta`, o `lerEstado`).

## O Stryker não alcança sozinho o código carregado em vm

Liga o estrago pelo `process.env`, que não existe dentro do contexto do `testes/arnes.js`: tudo o que é do `web/` sobrevivia, calado. O `scripts/mutacao-do-diff.mjs:PONTE_URL` partilha o objeto dele com cada contexto novo. No Windows, o tap-runner também não pára um ficheiro de testes ao primeiro que falha, e cada estrago apanhado custava o ficheiro inteiro: a mesma ponte acaba o processo ali.

## O GitHub só lê o schedule e o botão de correr à mão do ramo principal

Um workflow novo que só tenha esses dois não corre nenhuma vez enquanto não for promovido.

## O ON CONFLICT depois de um INSERT … SELECT … FROM json_each(?)

Precisa de um `WHERE 1` antes: sem ele, o SQLite lê o `ON` como o de um JOIN e recusa a instrução (`worker/src/lib/cartoes-da-equipa.js:passarCartoes`).

## Esvaziar uma casa apagada não muda o updated_at dela

O `varrerAnexos` conta os 30 dias dos anexos pelo `updated_at` da casa, e mudá-lo adiava-os. O `rev` também fica (`worker/src/lib/esvaziar-apagados.js:esvaziarApagados`).

## O nome de uma pessoa não se tapa em SQL

O `REPLACE` do SQLite distingue maiúsculas, e o SQL vai na linha de comandos, que no Windows tem um teto de 32 KB. Tapa-se em JS, no processo que lê (`worker/src/lib/tapar.js:semAutor`).

## O service worker da equipa não controla a página /equipa

O alcance dele é `/equipa/`, e a página é `/equipa`, sem barra. O `navigator.serviceWorker.ready` nunca resolve lá: espera-se pelo `activated` do registo, e ao tocar num aviso procura-se a janela com `includeUncontrolled`.

## O endereço de uma subscrição de push vem do browser

É um endereço para onde o servidor escreve. Aceita-se só dos serviços conhecidos (`worker/src/lib/web-push.js:enderecoDePush`), por https e sem seguir redirecionamentos.

## O `openFile` da ponte Android estraga um ficheiro binário

Lê tudo como texto UTF-8, e um .zip chega estragado. Para ficheiros binários usa-se o `<input type=file>`, que funciona em todas as APK.

## O `saveAs` da ponte Android leva o ficheiro inteiro na memória

Recebe-o em base64 e volta a passá-lo a bytes. Acima de uns 25 MB pode faltar memória, e até à APK 38.0 isso fechava a app: só se apanhava `Exception`, e a falta de memória é um `OutOfMemoryError`. Um ficheiro grande vai aos pedaços, pelo `copiaAbrir`.

## Um array criado dentro do `vm` não é igual a um de fora

Nos testes que correm a app no `vm`, o `deepEqual` estrito diz que dois arrays com o mesmo dentro são diferentes: os protótipos não são os mesmos. Copia-se primeiro cá fora, com `Array.from`.

## O disco cheio aborta a transação do IndexedDB sem dar erro

No Chromium, o `put` dá `success` e a transação dá só `abort`, com o `QuotaExceededError` lá dentro. Quem ouvia só o `complete` e o `error` ficava à espera para sempre. Uma promessa sobre uma transação ouve também o `onabort`.

## Um anexo apagado continua na cache do browser

O `GET /api/files/:id` leva `max-age=86400`. Durante um dia, perguntar ao servidor se um anexo existe pode ser respondido pela cache, sem o pedido sair do aparelho. Uma pergunta dessas leva `cache: 'no-store'`.

## Um servidor de faz-de-conta esconde o que não chega lá

Os testes da reposição tinham o `pushNow`, o `fetch` e o IndexedDB a fingir, e passavam todos com a app a enviar vinte ficheiros de cinquenta. O que promete chegar à conta prova-se com o `handleApi` e a D1 de teste (`testes/copia-repor-conta.test.js`).
