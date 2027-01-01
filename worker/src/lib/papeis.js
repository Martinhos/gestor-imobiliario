/* Papéis
   ------
   master     dono: pode tudo, hoje e o que vier a existir
   admin      opera o serviço: consumo, cópias, e tudo o que os outros veem
   dev        constrói: erros da app e do servidor, infraestrutura, segurança
   suporte    fala com quem usa: só os pedidos contados por pessoas

   admin, dev e suporte são irmãos: nenhum manda nos outros e nenhum contém
   os outros. Cada um tem o seu canto — quem opera vê o consumo e as cópias,
   quem programa vê os erros, quem atende vê as pessoas. Só o master está
   acima dos três, e é o único que decide quem pode o quê.

   Cada lista aceita ids de pessoa ou ids de cargo do Discord: com cargos,
   entra e sai gente sem mexer nos segredos.

   Estar em duas listas soma em vez de escolher: quem for admin e dev corre
   os comandos dos dois. Enquanto o admin podia tudo isto não se notava; com
   irmãos, escolher uma só tirava acessos a quem ganhasse um segundo cargo.

   Vive aqui, e não no discord.js, porque é lido de mais do que um lado: o
   bot, o back office (equipa-vista.js, equipa-api.js) e o gerador de docs.
   Com o bloco dentro do discord.js, o back office importava o bot para ler
   uma tabela, e o bot importava o back office para abrir a entrada — um
   ciclo, que em módulos ES pode dar zona morta temporal em runtime e num
   Worker aparece como um 500 sem explicação. */
export const PAPEIS = ['master', 'admin', 'dev', 'suporte'];

// Papéis que podem tudo, incluindo comandos que ainda não existem.
export const PODEM_TUDO = ['master'];

/* Comandos que nem o admin herda e que não se dão por exceção. Quem decide
   quem pode o quê tem de ser um só — senão o controlo de acessos passa a
   poder dar-se a si próprio. */
export const SO_MASTER = ['access'];

// O que cada papel pode correr. Os de cima não aparecem nas listas.
export const PERMISSOES = {
  pedidos: ['admin', 'dev', 'suporte'],
  pedido: ['admin', 'dev', 'suporte'],
  responder: ['admin', 'dev', 'suporte'],
  fechar: ['admin', 'dev', 'suporte'],
  erros: ['dev'],
  uso: ['admin'],
  resumo: ['admin'],
  copias: ['admin'],
  comandos: ['admin', 'dev', 'suporte'],
  entrar: ['admin', 'dev', 'suporte'],
  test: ['dev', 'suporte'],
  docs: ['admin', 'dev', 'suporte'],
  access: [],
};

/* As categorias de pedido que cada papel vê. Os pedidos são dos três, mas
   cada um só vê os do seu canto: o suporte não precisa de ver rastreios de
   erro para responder a quem escreveu — e não deve.

   'seguranca' está no dev e no admin, mas desde a regra dos ambientes
   (KAN-509, PAPEIS_DO_AMBIENTE) cada um vê a do seu: o admin a de produção,
   no back office de produção, e o dev a do dev, no do dev. Um ticket de
   segurança de produção que o admin aceita chega ao dev como cartão no
   kanban do dev (KAN-506, lib/kanban.js:cartaoDaSeguranca, pelo
   scripts/kanban.mjs sincronizar), sem os dados de quem bateu no limite.

   'user' é quem fala com as pessoas e lhes abre a ficha. Qual dos pedidos
   delas cada papel vê depende do tipo, e está em DAS_PESSOAS. */
export const CATS_DO_PAPEL = {
  master: ['user', 'client', 'server', 'infra', 'seguranca'],
  admin: ['infra', 'seguranca'],
  dev: ['client', 'server', 'seguranca'],
  suporte: ['user'],
};

/* Os pedidos sobre os dados pessoais (KAN-525, lib/pedidos-de-dados.js) são
   pedidos de pessoas, mas também os vê quem opera o serviço, que não vê os
   outros (decisão do Martinho): ver é lê-los e responder-lhes; tratar é
   enviar a cópia dos dados e apagar a conta. */
export const DADOS_PESSOAIS = { ver: ['master', 'admin', 'suporte'], tratar: ['master', 'admin'] };

/* Os pedidos das pessoas (category 'user'), por tipo, e quem vê cada um
   (KAN-505): a ajuda é do suporte; as sugestões são do admin, que as aceita ou
   recusa, e só as aceites chegam a quem programa (Martinho, 2026-12-11). O
   master vê tudo. Quem vê um pedido responde-lhe e decide-o.
   É a regra só: o back office e o bot passam por vePedido (um pedido já lido)
   e por sqlDosPedidos (uma lista), e mais nada compara papéis com tipos. */
export const DAS_PESSOAS = { ajuda: ['master', 'suporte'], sugestao: ['master', 'admin'], dados: DADOS_PESSOAIS.ver };

// A condição SQL de cada tipo, sobre a linha de tickets: a mesma leitura do tipoDoPedido.
const SQL_DO_TIPO = {
  ajuda: "(category = 'user' AND kind NOT IN ('sugestao', 'dados'))",
  sugestao: "(category = 'user' AND kind = 'sugestao')",
  dados: "(category = 'user' AND kind = 'dados')",
};

// O tipo de um pedido de uma pessoa; um kind que não se conhece conta como ajuda.
// Recebe: t — o pedido (usa category e kind).
// Devolve: 'ajuda', 'sugestao' ou 'dados', ou null num erro, num limite ou na infraestrutura.
function tipoDoPedido(t) {
  if ((t.category || 'user') !== 'user') return null;
  return t.kind === 'sugestao' || t.kind === 'dados' ? t.kind : 'ajuda';
}

// Os tipos de pedido das pessoas que estes papéis veem.
// Recebe: pap — um papel (string) ou lista de papéis.
// Devolve: lista com 'ajuda', 'sugestao' e 'dados', os que forem.
export const tiposDe = (pap) => Object.keys(DAS_PESSOAS).filter((t) => comoLista(pap).some((p) => DAS_PESSOAS[t].indexOf(p) > -1));

/* Se algum destes papéis vê este pedido, de uma pessoa ou técnico.
   Recebe: pap — um papel (string) ou lista de papéis; t — o pedido (usa
   category e kind).
   Devolve: true ou false. */
export function vePedido(pap, t) {
  const tipo = tipoDoPedido(t);
  return tipo ? tiposDe(pap).indexOf(tipo) > -1 : catsDe(pap).indexOf(t.category) > -1;
}

/* A condição SQL dos pedidos que estes papéis veem: o vePedido, para uma
   consulta. É SQL fixo, feito das constantes daqui, e serve sobre tickets em
   qualquer consulta em que mais nenhuma tabela tenha category ou kind.
   Recebe: pap — um papel (string) ou lista de papéis.
   Devolve: '(<condição>)'; '(0)' para quem não vê nenhum. */
export function sqlDosPedidos(pap) {
  const tecnicas = catsDe(pap).filter((c) => c !== 'user');
  const partes = tiposDe(pap).map((t) => SQL_DO_TIPO[t])
    .concat(tecnicas.length ? "category IN ('" + tecnicas.join("', '") + "')" : []);
  return '(' + (partes.join(' OR ') || '0') + ')';
}

// Se algum dos papéis faz isto aos pedidos sobre os dados pessoais.
// Recebe: pap — um papel (string) ou lista de papéis; o — 'ver' ou 'tratar'.
// Devolve: true ou false.
export const podeNosDados = (pap, o) => comoLista(pap).some((p) => DADOS_PESSOAIS[o].indexOf(p) > -1);

// Um papel ou vários: daqui para baixo aceita-se qualquer um dos dois.
// Recebe: p — um papel (string), uma lista de papéis, ou nada.
// Devolve: sempre uma lista de papéis, sem entradas vazias.
export const comoLista = (p) => (Array.isArray(p) ? p.filter(Boolean) : p ? [p] : []);
// Os papéis por extenso, para as mensagens: "admin + dev", ou "nenhum".
// Recebe: p — um papel (string) ou lista de papéis.
// Devolve: string com os papéis unidos por " + ", ou "nenhum" se não houver.
export const nomeDoPapel = (p) => comoLista(p).join(' + ') || 'nenhum';

const COR_PAPEL = { master: 0xb94a48, admin: 0x8a7bb8, dev: 0xd6a34a, suporte: 0x2f7d5b };
// A cor dos embeds segue o papel mais alto que a pessoa tem.
// Recebe: p — um papel (string) ou lista de papéis, do mais alto para o mais baixo.
// Devolve: número — a cor (inteiro RGB) do primeiro papel; verde se não houver.
export const cor = (p) => COR_PAPEL[comoLista(p)[0]] || 0x2f7d5b;

// As categorias que esta pessoa vê, somando os papéis que tiver.
// Recebe: pap — um papel (string) ou lista de papéis.
// Devolve: lista de categorias ('user', 'client', …) sem repetidos.
export function catsDe(pap) {
  const vistas = [];
  comoLista(pap).forEach((p) => (CATS_DO_PAPEL[p] || []).forEach((c) => {
    if (vistas.indexOf(c) < 0) vistas.push(c);
  }));
  return vistas;
}

// Parte uma variável de ambiente numa lista de ids (aceita vírgulas e espaços).
// Recebe: v — o valor da variável (string com ids separados por vírgulas ou espaços, ou nada).
// Devolve: lista de ids (strings), sem entradas vazias.
const lista = (v) => String(v || '').split(/[,\s]+/).filter(Boolean);

// Diz se quem fala está na lista da variável de ambiente `chave`: pelo id de
// pessoa ou por qualquer um dos cargos de Discord que tem.
// Recebe: env — variáveis de ambiente; i — a interação do Discord (usa o id de
// quem fala e os cargos em member.roles); chave — o nome da variável com a lista.
// Devolve: booleano — true se o id da pessoa ou um dos cargos está na lista.
function pertence(env, i, chave) {
  const l = lista(env[chave]);
  if (!l.length) return false;
  const uid = (i.member && i.member.user && i.member.user.id) || (i.user && i.user.id);
  const cargos = (i.member && i.member.roles) || [];
  return l.indexOf(uid) > -1 || cargos.some((r) => l.indexOf(r) > -1);
}

// A variável de ambiente com a lista de cada papel.
const CHAVE_DO_PAPEL = {
  master: 'DISCORD_MASTER', admin: 'DISCORD_ADMINS',
  dev: 'DISCORD_DEVS', suporte: 'DISCORD_SUPORTE',
};

/* A variável que, fora de produção (com ENV_NAME) e sem nenhuma lista, dá
   master a quem chega ao bot: só com o valor 'master', escrito de propósito
   (wrangler dev --var EQUIPA_SEM_LISTAS:master), para as provas no servidor
   local, onde não há listas nem servidor de Discord. Em produção não vale. */
export const SEM_LISTAS = 'EQUIPA_SEM_LISTAS';

// Se este isolate já avisou no log de que não há listas (um aviso por isolate, não um por pedido).
let avisouSemListas = false;

/* Todos os papéis de quem está a falar, do mais alto para o mais baixo.
   Sem nenhuma lista configurada, ninguém tem papel (KAN-377): o bot recusa
   e o /entrar não abre o back office, e o log diz porquê uma vez. Dar
   master a quem chegasse ao bot (como era) abria o back office inteiro a
   todo o servidor de Discord num ambiente que nascesse sem as listas;
   falhar fechado não custa nada, porque quem instala configura as listas
   antes de usar o bot. A exceção é a SEM_LISTAS, só fora de produção.
   Recebe: env — variáveis de ambiente (as listas DISCORD_MASTER/ADMINS/DEVS/SUPORTE,
   o ENV_NAME e a SEM_LISTAS); i — a interação do Discord.
   Devolve: lista de papéis do mais alto para o mais baixo; vazia se a pessoa
   não está em nenhuma lista, ou se não há listas (['master'] só com a
   SEM_LISTAS fora de produção). */
export function papeisDe(env, i) {
  const configurado = PAPEIS.some((p) => lista(env[CHAVE_DO_PAPEL[p]]).length);
  if (!configurado) {
    if (env.ENV_NAME && env[SEM_LISTAS] === 'master') return ['master'];
    if (!avisouSemListas) {
      avisouSemListas = true;
      console.warn('papéis: nenhuma lista DISCORD_MASTER/ADMINS/DEVS/SUPORTE configurada; ninguém tem papel na equipa');
    }
    return [];
  }
  return PAPEIS.filter((p) => pertence(env, i, CHAVE_DO_PAPEL[p]));
}

/* --------------------- cada cargo no seu back office (KAN-509) ---------------------

   O modelo do Martinho (2026-12-11, épico KAN-500): o dev só entra no back
   office do dev; o suporte e o admin só no de produção; o master nos dois; e
   quem tem o cargo de dev e outro entra nos dois, porque os cargos somam.
   Os erros vão aos devs (no dev); os pedidos de ajuda ao suporte e as
   sugestões ao admin (na produção), que os passam ao dev se autorizarem.

   É a regra só, para toda a porta do back office: o /entrar do bot
   (discord.js:cmdEntrar), o POST do /equipa/entrar e a passagem da sessão de
   teste (equipa.js:rotasEquipa, equipa.js:entrarPelaSessaoDeTeste) e cada
   pedido com uma sessão já aberta (equipa.js:getEquipa), que cai quando o
   cargo deixou de servir aqui. Recebe a lista de papéis e o env, e não uma
   interação do Discord: serve igual à entrada própria que vier no lugar do
   bot (KAN-511, KAN-514) e aos outros comandos do bot (KAN-508).

   Entra quem tem pelo menos um papel que sirva no ambiente, e a sessão leva
   todos os papéis da pessoa (decisão do Martinho, 2026-12-15): um dev +
   suporte entra nos dois e, nos dois, vê o que os dois cargos veem (no dev
   os pedidos das contas de teste, na produção os erros).

   O ambiente lê-se do ENV_NAME: 'dev' é o dev, sem ENV_NAME é a produção.
   Outro valor (o 'percurso' do CI e do servidor local, o 'teste' dos testes)
   aceita os quatro papéis, como antes desta regra: o percurso entra com o
   EQUIPA_SEM_LISTAS master e as provas locais com qualquer papel. */

// Os papéis que entram no back office de cada ambiente.
export const PAPEIS_DO_AMBIENTE = {
  dev: ['master', 'dev'],
  producao: ['master', 'admin', 'suporte'],
};

// O host do back office de cada ambiente, para dizer a quem é recusado onde pode entrar
// e para a ligação ao outro (outroBackOffice); o EQUIPA_HOST de cada um no
// wrangler.toml, porque o env só traz o do próprio.
const HOST_DO_AMBIENTE = { dev: 'equipa-dev.rendorium.com', producao: 'equipa.rendorium.com' };
// O nome de cada ambiente nas mensagens: «o back office do dev», «o bot de produção».
const NOME_DO_AMBIENTE = { dev: 'do dev', producao: 'de produção' };

/* O ambiente deste worker, para a regra dos cargos.
   Recebe: env — as variáveis de ambiente (usa ENV_NAME).
   Devolve: 'dev', 'producao' (sem ENV_NAME), ou 'outro' (o percurso, o
   servidor local, os testes). */
export function ambienteDaEquipa(env) {
  const nome = env && env.ENV_NAME;
  if (!nome) return 'producao';
  return nome === 'dev' ? 'dev' : 'outro';
}

/* Os papéis com que se fica no back office deste ambiente: todos os da
   pessoa, se pelo menos um deles entra aqui; nenhum, se nenhum entra.
   Recebe: env — as variáveis de ambiente (usa ENV_NAME); pap — um papel
   (string) ou lista de papéis, do mais alto para o mais baixo.
   Devolve: a lista tal como veio (sem vazios), ou [] quando nenhum papel
   entra aqui; fora do dev e da produção, sempre a lista tal como veio. */
export function papeisDoAmbiente(env, pap) {
  const papeis = comoLista(pap);
  const aceites = PAPEIS_DO_AMBIENTE[ambienteDaEquipa(env)];
  if (!aceites) return papeis;
  return papeis.some((p) => aceites.indexOf(p) > -1) ? papeis : [];
}

/* Se quem tem estes papéis entra no back office deste ambiente. Fora do dev
   e da produção entra como antes desta regra, sem a olhar.
   Recebe: env — as variáveis de ambiente (usa ENV_NAME); pap — um papel
   (string) ou lista de papéis.
   Devolve: booleano. */
export function entraNoAmbiente(env, pap) {
  return ambienteDaEquipa(env) === 'outro' || papeisDoAmbiente(env, pap).length > 0;
}

/* O que se diz a quem não entra neste back office: onde entra.
   Recebe: env — as variáveis de ambiente (usa ENV_NAME); pap — um papel
   (string) ou lista de papéis da pessoa.
   Devolve: a frase, sempre (com papéis que não entram em lado nenhum, diz
   que nenhum cargo entra). */
export function recusaDoAmbiente(env, pap) {
  const papeis = comoLista(pap).filter((p) => PAPEIS.indexOf(p) > -1);
  const aqui = ambienteDaEquipa(env);
  const outro = ['dev', 'producao'].filter((a) => a !== aqui &&
    papeis.some((p) => PAPEIS_DO_AMBIENTE[a].indexOf(p) > -1))[0];
  if (!outro) return 'Não tens um cargo que entre no back office.';
  const varios = papeis.length > 1;
  return (varios ? 'Os teus cargos (' : 'O teu cargo (') + nomeDoPapel(papeis) + ') ' +
    (varios ? 'entram' : 'entra') + ' no back office ' + NOME_DO_AMBIENTE[outro] + ', em ' +
    HOST_DO_AMBIENTE[outro] + ': corre o /entrar do bot ' + NOME_DO_AMBIENTE[outro] + '.';
}

/* O outro back office, para quem também entra nele (KAN-553): o do dev visto
   da produção, e o de produção visto do dev. As duas bases, as sessões e as
   chaves de acesso continuam à parte (o cookie e o rpId são do host); isto é
   só a ligação, e quem a segue entra lá com a chave de lá. Lê a mesma regra
   da entrada (PAPEIS_DO_AMBIENTE), por isso quem a vê é quem lá entra: o
   master nos dois, quem tem o dev e um cargo de produção nos dois, e mais
   ninguém. Fora do dev e da produção (o percurso, o servidor local, os
   testes) não há outro.
   Recebe: env — as variáveis de ambiente (usa ENV_NAME); pap — um papel
   (string) ou lista de papéis, os da sessão.
   Devolve: {ambiente, nome, url} — o ambiente do outro ('dev' ou 'producao'),
   o texto da entrada do menu e o endereço do /equipa de lá —, ou null. */
export function outroBackOffice(env, pap) {
  const aqui = ambienteDaEquipa(env);
  if (aqui === 'outro') return null;
  const outro = aqui === 'dev' ? 'producao' : 'dev';
  if (!comoLista(pap).some((p) => PAPEIS_DO_AMBIENTE[outro].indexOf(p) > -1)) return null;
  return {
    ambiente: outro,
    nome: 'Abrir o back office ' + NOME_DO_AMBIENTE[outro],
    url: 'https://' + HOST_DO_AMBIENTE[outro] + '/equipa',
  };
}

// O papel principal, para mostrar e para dar cor: o mais alto que a pessoa tem.
// Recebe: env — variáveis de ambiente; i — a interação do Discord.
// Devolve: string com o papel mais alto, ou null se não tiver nenhum.
export function papel(env, i) {
  return papeisDe(env, i)[0] || null;
}
