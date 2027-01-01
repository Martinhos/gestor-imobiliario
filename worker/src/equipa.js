/* Sessões de quem trabalha no serviço.
   ------------------------------------
   Entra-se a partir do Discord e mais lado nenhum. Quem faz suporte corre
   /entrar no servidor, o bot responde com uma ligação de uso único, e essa
   ligação cria a sessão. Não há botão de "entrar com Discord" no ecrã de
   quem usa a app, nem sequer uma página onde tentar.

   Porquê assim e não por OAuth: a interação do Discord já traz quem é
   (i.member.user.id) e que cargos tem (i.member.roles), assinada com a
   chave do Discord. Um OAuth pediria à pessoa uma autorização para saber o
   que o bot já sabe, e obrigaria a expor um endereço de entrada.

   A sessão de equipa é deliberadamente separada da de quem usa a app: outro
   cookie, outro espaço no KV, outra função de leitura. Nenhuma das duas se
   pode fazer passar pela outra.

   A exceção é só do dev, e só numa direção (entrarPelaSessaoDeTeste): lá, a
   sessão de uma conta de teste dá um bilhete NOVO, em nome de quem pediu a
   ligação do /test e com os cargos que o Discord lhe dá nesse momento, e o
   bilhete abre a sessão de equipa no host da equipa, como os do /entrar. A
   sessão de teste não serve de sessão de equipa — a API do back office
   continua a pedir o cookie da equipa.

   O back office vive num host só dele (KAN-467, lib/endereco-unico.js:
   hostDaEquipa): equipa.rendorium.com em produção, equipa-dev.rendorium.com
   no dev. O host da app não serve nada dele (portaDaEquipa).

   Desde o KAN-514 entra-se também com uma chave de acesso (passkey), por
   convite do master e com os cargos na base (equipa-chaves.js, onde está o
   desenho de segurança, e lib/equipa-membros.js). A sessão é a mesma (o
   cookie, as 8 horas, o KV), com a origem dita: 'discord' (o /entrar e a
   passagem do dev, revista no Discord) ou 'chave' (revista na base em cada
   pedido, getEquipa). O que é novo não pergunta nada ao Discord, e o caminho
   do Discord fica igual até ao KAN-516. */

import { json, err } from './lib/http.js';
import { auditar } from './lib/auditoria.js';
import { registarErro } from './lib/relatos.js';
import { papeisDe, papeisDoAmbiente, entraNoAmbiente, recusaDoAmbiente, nomeDoPapel } from './lib/papeis.js';
import { cargosDoMembro } from './lib/bot.js';
import { caminhoDaEquipa, hostDaEquipa, origemDaApp, origemDaEquipa } from './lib/endereco-unico.js';
import { estadoDaSessao, cargosDaLinha, idDeEquipa, seguirABase } from './lib/equipa-membros.js';
import { largarAparelhosDaSessao } from './lib/avisos-equipa.js';

const BILHETE_TTL = 300;          // 5 minutos para usar a ligação
const SESSAO_TTL = 8 * 3600;      // 8 horas de sessão, um dia de trabalho
const INTERVALO_PAPEIS = 15 * 60 * 1000;    // de quanto em quanto se voltam a perguntar os cargos
const GRAVAR_VERIFICACAO = 60 * 60 * 1000;  // e de quanto em quanto isso se escreve no KV, se nada mudou
// As verificações que este isolate já fez, token → quando: poupam o KV (ver reverPapeis).
const verificadas = new Map();
/* O nome do cookie da sessão de equipa. O prefixo __Host- obriga o browser a
   só o aceitar com Secure, Path=/ e sem Domain, vindo do próprio host da
   equipa: um subdomínio vizinho (a app, com HTML ou um script injetado) não
   consegue pôr um cookie com este nome que chegue ao back office, nem trocar
   a sessão de quem lá está por outra (KAN-467). */
export const COOKIE = '__Host-gi_equipa';
// As páginas do back office que a sessão de teste do dev abre, e para onde se volta depois
// de entrar: o próprio endereço, sempre um destes (entrarPelaSessaoDeTeste).
const PAGINAS_DO_TESTE = ['/equipa', '/equipa/', '/equipa/docs'];
// Quantos servidores do bot se perguntam, no máximo, pelos cargos de quem vem do /test.
const TETO_SERVIDORES = 5;

// 32 bytes de aleatório criptográfico em hexadecimal (64 caracteres):
// serve de bilhete e de token de sessão.
// Devolve: o token (string de 64 caracteres hexadecimais).
function novoToken() {
  const a = new Uint8Array(32);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* Um bilhete de uso único, criado a pedido do bot. Guarda quem é, que papéis
   tinha no momento e em que servidor de Discord correu o comando: os papéis
   voltam a ser perguntados a esse servidor enquanto a sessão dura (ver
   getEquipa), e isto deixa o registo do que se passou.

   Vive na base e não no KV, ao contrário da sessão que dele nasce. É a
   única coisa aqui que se escreve num sítio e se lê noutro: o bot é
   atendido perto do Discord e o clique perto de quem clica. O KV leva algum
   tempo a concordar consigo próprio entre regiões, e nesse intervalo uma
   ligação acabada de criar não existe para quem a abre.
   Recebe: env — o ambiente do worker (usa env.DB); quem — {discordId, nome,
   papel, papeis?, guildId?, passagem?, conta?}, vindo do bot (guildId é o
   servidor onde o comando foi corrido) ou da passagem do dev
   (entrarPelaSessaoDeTeste: passagem true e a conta de teste de onde veio).
   Devolve: {token, expiraEm} — o token do bilhete e a validade em segundos. */
export async function criarBilhete(env, quem) {
  const t = novoToken();
  const agora = Date.now();
  const dados = {
    discordId: quem.discordId,
    nome: quem.nome,
    papel: quem.papel,
    papeis: quem.papeis || [quem.papel],   // dois cargos somam, como no bot
    guildId: quem.guildId || null,
  };
  if (quem.passagem === true) { dados.passagem = true; dados.conta = quem.conta || null; }
  await env.DB.prepare(
    'INSERT INTO team_links (token, payload, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).bind(t, JSON.stringify(dados), agora, agora + BILHETE_TTL * 1000).run();

  // as que já não servem a ninguém não têm de ficar cá para sempre
  await env.DB.prepare('DELETE FROM team_links WHERE expires_at < ?')
    .bind(agora - 24 * 3600 * 1000).run();

  return { token: t, expiraEm: BILHETE_TTL };
}

/* O que uma ligação é, sem lhe mexer. Mostrar não é usar: a página de
   entrada precisa de saber a quem pertence, e não pode gastá-la só por
   alguém — ou alguma coisa — a ter aberto.
   Recebe: env — o ambiente do worker (usa env.DB); t — o token do bilhete (64 hex).
   Devolve: {estado: 'nao-existe' | 'usada' | 'expirou'}, ou {estado: 'boa', quem} com o payload do bilhete. */
export async function verBilhete(env, t) {
  const r = await env.DB.prepare('SELECT * FROM team_links WHERE token = ?').bind(t).first();
  if (!r) return { estado: 'nao-existe' };
  if (r.used_at) return { estado: 'usada' };
  if (r.expires_at < Date.now()) return { estado: 'expirou' };
  return { estado: 'boa', quem: JSON.parse(r.payload) };
}

/* Gastar a ligação. Numa só instrução de propósito: com ler-e-depois-apagar,
   dois pedidos ao mesmo tempo liam ambos a mesma ligação por usar e entravam
   os dois. Assim, quem marcar a linha primeiro é o único que entra.
   Recebe: env — o ambiente do worker (usa env.DB); t — o token do bilhete (64 hex).
   Devolve: o payload do bilhete ({discordId, nome, papel, papeis, guildId, passagem?, conta?}) para quem o gastou;
   null se já estava usada, expirou ou não existe. */
async function usarBilhete(env, t) {
  const agora = Date.now();
  const r = await env.DB.prepare(
    'UPDATE team_links SET used_at = ? WHERE token = ? AND used_at IS NULL AND expires_at >= ?'
  ).bind(agora, t, agora).run();
  if (!r.meta || r.meta.changes !== 1) return null;
  const linha = await env.DB.prepare('SELECT payload FROM team_links WHERE token = ?').bind(t).first();
  return linha ? JSON.parse(linha.payload) : null;
}

// A linha Set-Cookie da sessão de equipa. Com expirar=true sai com
// Max-Age=0, que é como se apaga um cookie HttpOnly. Sem Domain (fica no
// host que o põe, o da equipa) e com o prefixo __Host- (COOKIE). O SameSite
// fica Lax: a app e o back office são o mesmo site (rendorium.com), e entre
// eles o Strict não trava mais do que o Lax; o Strict só tirava a sessão a
// quem abre uma ligação do Discord para o back office.
// Recebe: token — o token da sessão de equipa (ou '' para apagar); expirar (opcional) — true para o apagar.
// Devolve: a linha Set-Cookie completa (string).
export function cookieDaEquipa(token, expirar = false) {
  const maxAge = expirar ? 0 : SESSAO_TTL;
  return COOKIE + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge;
}

// O valor do cookie `nome`, mas só se tiver a forma de um token nosso
// (64 hex) — qualquer outra coisa vale null e nem chega a tocar no KV.
// Recebe: request — o pedido (Request); nome — o nome do cookie a procurar.
// Devolve: o valor do cookie (string de 64 hex) ou null.
function lerCookie(request, nome) {
  const c = request.headers.get('Cookie') || '';
  const m = new RegExp('(?:^|;\\s*)' + nome + '=([a-f0-9]{64})(?:;|$)').exec(c);
  return m ? m[1] : null;
}

/* --------------------- de onde vem um pedido à equipa ---------------------

   A API do back office é a mais poderosa do Rendorium (apagar contas, mudar
   emails, descarregar cópias) e só a sessão de equipa a protegia: o cookie
   é SameSite=Lax, que trava um site de fora mas não uma página noutro
   subdomínio de rendorium.com, nem um formulário dentro da própria app (a
   mesma origem: uma ficha com HTML injetado, KAN-467). Por isso cada pedido
   passa por duas conferências (KAN-447):
   · pedidoDeFora, antes de tudo: a Origin, se vier, é a deste endereço (o
     host da equipa: a app é outra origem), nenhum pedido chega de um
     subdomínio vizinho (Sec-Fetch-Site same-site), e uma escrita não chega
     com um Sec-Fetch-Site de outro sítio;
   · escritaSemCliente, depois da sessão: uma escrita traz o cabeçalho
     CABECALHO_DA_EQUIPA, que só o cliente do back office manda (o pedir do
     equipa-guiao.js e o fetch da pílula do QA, equipa-qa.js), e um corpo em
     JSON. Um formulário HTML não manda cabeçalhos, e um fetch de outra
     origem com um cabeçalho próprio pede licença antes (preflight), que o
     worker nunca dá. */

// O cabeçalho que o cliente do back office põe em cada pedido (valor '1').
export const CABECALHO_DA_EQUIPA = 'X-Rendorium-Equipa';
// Os métodos que só leem: tudo o resto conta como escrita.
const SO_LEITURA = ['GET', 'HEAD'];
// As escritas cujo corpo é um ficheiro e não JSON: os anexos do quadro e as capturas e anexos da pílula.
const CORPO_DE_FICHEIRO = /^\/api\/equipa\/(?:kanban\/cartoes\/[^/]+\/anexos|qa\/[^/]+\/(?:imagem|anexos))$/;

/* A primeira conferência: o pedido vem do próprio back office? A Origin,
   quando vem, tem de ser a deste endereço, em qualquer método (como na API
   da app, index.js). Um Sec-Fetch-Site same-site é recusado em qualquer
   método: a app e o back office são o mesmo site (rendorium.com), e o
   SameSite=Lax do cookie deixa-o ir em pedidos de lá — uma página da app não
   tem nada a pedir à API da equipa (KAN-467). Numa escrita, o
   Sec-Fetch-Site, quando vem, tem de ser same-origin ou none; numa leitura,
   um cross-site passa (uma ligação de fora para um anexo; o cookie Lax só
   vai na navegação de topo, e a resposta é de quem a abre). Os browsers
   antigos não mandam estes cabeçalhos, e um pedido sem eles passa daqui:
   quem trava a escrita é a escritaSemCliente.
   O formulário do /equipa/entrar sai de uma página com Referrer-Policy
   no-referrer, e aí o browser manda a Origin 'null': nulaServe deixa-a passar,
   e quem decide é o Sec-Fetch-Site (cross-site e same-site recusam).
   Recebe: request — o pedido; url — o URL dele; nulaServe (opcional) — true
   para aceitar a Origin 'null'.
   Devolve: a Response 403, ou null quando o pedido pode seguir. */
export function pedidoDeFora(request, url, nulaServe) {
  const origem = request.headers.get('Origin');
  if (origem && origem !== url.origin && !(nulaServe && origem === 'null')) return err(403, 'Origem não autorizada.');
  const site = request.headers.get('Sec-Fetch-Site');
  if (site === 'same-site') return err(403, 'Origem não autorizada.');
  if (SO_LEITURA.indexOf(request.method) > -1) return null;
  if (site && site !== 'same-origin' && site !== 'none') return err(403, 'Origem não autorizada.');
  return null;
}

/* A segunda conferência, só nas escritas da API (/api/equipa/*): o cabeçalho
   do cliente do back office, e o corpo em JSON quando há corpo (menos nas
   rotas de ficheiros, CORPO_DE_FICHEIRO, que levam o tipo do ficheiro). Corre
   depois da sessão: sem ela, o 401 diz o que falta. O sair (equipa.js:
   rotasEquipa) fica de fora: só apaga a sessão de quem o pede, e a
   pedidoDeFora já o trava vindo de outro sítio.
   Recebe: request — o pedido; caminho — o caminho, sem a barra do fim.
   Devolve: a Response 403, ou null quando o pedido pode seguir. */
export function escritaSemCliente(request, caminho) {
  if (SO_LEITURA.indexOf(request.method) > -1) return null;
  if (request.headers.get(CABECALHO_DA_EQUIPA) !== '1') return err(403, 'Este pedido não veio do back office.');
  if (request.method === 'PUT' && CORPO_DE_FICHEIRO.test(caminho)) return null;
  const tipo = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  const tamanho = request.headers.get('Content-Length');
  const temCorpo = tipo !== '' || (tamanho !== null && tamanho !== '0') || request.headers.has('Transfer-Encoding');
  if (temCorpo && tipo !== 'application/json') return err(403, 'O back office só aceita JSON.');
  return null;
}

/* Quem está a usar a ferramenta de equipa, ou null.
   Só lê o cookie da equipa: uma sessão de cliente nunca dá acesso a isto.

   Os papéis não ficam os da entrada durante as oito horas. Passado
   INTERVALO_PAPEIS desde a última verificação, voltam a ser perguntados ao
   Discord, com o token do bot, no servidor onde o /entrar foi corrido: tirar
   o cargo a alguém — que é como se gerem os acessos — tira-lhe o back office
   no pedido seguinte a esse intervalo, e quem saiu do servidor também sai
   daqui. Um Discord que não responde não tranca a equipa fora: vale o que se
   sabia, e volta-se a perguntar um minuto depois. Uma sessão sem servidor
   guardado (das de antes disto) ou um worker sem token do bot não têm a quem
   perguntar, e valem até expirar.

   Antes disso, em cada pedido, a regra dos ambientes (KAN-509,
   lib/papeis.js:papeisDoAmbiente): a sessão vale só com os papéis deste
   ambiente, e uma sem nenhum (aberta antes da regra, ou com um cargo que
   deixou de servir aqui) cai já, com a linha na auditoria (largarSessao).
   Uma sessão aberta com a chave de acesso (origem 'chave', KAN-514) não vai ao
   Discord: é revista na base em cada pedido (reverNaBase). Uma do Discord de
   quem tem membro na base também a segue em cada pedido (seguirOMembro): a
   secção Equipa manda nas duas entradas.
   Recebe: env — o ambiente do worker (usa env.SESSIONS; para a verificação,
   DISCORD_BOT_TOKEN, as listas DISCORD_* e env.DB para o rasto); request — o
   pedido, de onde sai o cookie.
   Devolve: promessa da sessão {token, discordId, nome, papel, papeis, desde,
   guildId, verificadoEm, origem} (as de chave levam também membroId e
   chaveId), ou de null. */
export async function getEquipa(env, request) {
  const t = lerCookie(request, COOKIE);
  if (!t) return null;
  let s;
  try {
    const raw = await env.SESSIONS.get('equipa:' + t);
    if (!raw) return null;
    s = JSON.parse(raw);
  } catch (e) {
    return null;
  }
  if (s.origem === 'chave') {
    s = await reverNaBase(env, t, s);
    return s ? { token: t, ...s } : null;
  }
  const guardados = s.papeis || [s.papel];
  if (!entraNoAmbiente(env, guardados)) {
    await largarSessao(env, t, s, guardados, 'o cargo (' + nomeDoPapel(guardados) +
      ') não entra no back office deste ambiente: sessão terminada');
    return null;
  }
  const visto = Math.max(s.verificadoEm || s.desde || 0, verificadas.get(t) || 0);
  if (Date.now() - visto >= INTERVALO_PAPEIS) {
    s = await reverPapeis(env, t, s);
    if (!s) return null;
  }
  s = await seguirOMembro(env, t, s);
  return s ? { token: t, ...s } : null;
}

/* Uma sessão do Discord de quem tem (ou teve) membro na equipa da base
   (KAN-514): removido, a sessão fecha; os cargos são os que estão nos dois
   lados (lib/equipa-membros.js:seguirABase), e sem nenhum deste ambiente
   fecha. Não regrava o KV: é uma leitura por pedido, e o reverPapeis continua
   a guardar o que o Discord diz. Quem não tem membro fica como está, e uma
   base que não responde também (aí manda o Discord, que já foi revisto).
   Recebe: env; token — o da sessão; s — a sessão do KV (origem do Discord).
   Devolve: promessa da sessão com os cargos de agora, ou de null (fechada). */
async function seguirOMembro(env, token, s) {
  const guardados = s.papeis || [s.papel];
  let b = null;
  try {
    b = await seguirABase(env, s.discordId, guardados);
  } catch (e) {
    return s;
  }
  if (!b) return s;
  if (b.removido) {
    await largarSessao(env, token, s, guardados, 'o membro foi removido da equipa: sessão do Discord terminada');
    return null;
  }
  const papeis = papeisDoAmbiente(env, b.papeis);
  if (!papeis.length) {
    await largarSessao(env, token, s, guardados, 'sem cargo deste ambiente na equipa da base: sessão do Discord terminada');
    return null;
  }
  if (papeis.join(',') === guardados.join(',')) return s;
  // os cargos mudaram na base: sem um que abra contas aqui, as vistas só de leitura dele fecham (KAN-527)
  await fecharVistasSemCargo(env, s.discordId, papeis);
  return Object.assign({}, s, { papeis, papel: papeis[0] });
}

/* Os cargos de alguém da equipa mudaram (o Discord, a base): sem um que abra
   contas neste ambiente, as vistas só de leitura que abriu fecham, com a
   saída na auditoria (lib/sessao-leitura.js:fecharSeJaNaoAbre, KAN-527).
   Recebe: env; quem — o discordId da sessão; papeis — os de agora.
   Devolve: promessa de nada. */
async function fecharVistasSemCargo(env, quem, papeis) {
  const { fecharSeJaNaoAbre } = await import('./lib/sessao-leitura.js');
  await fecharSeJaNaoAbre(env, quem, papeis, 'quem a abriu perdeu o cargo que abre contas (' + nomeDoPapel(papeis) + ')');
}

/* Fecha uma sessão de equipa que deixou de valer: apaga-a do KV e escreve a
   saída na auditoria, com a razão (o padrão do reverPapeis).
   Recebe: env — o ambiente do worker; token — o token da sessão; s — a
   sessão, tal como está no KV; papeis — os papéis que ela tinha (para o
   rasto); razao — o texto da auditoria.
   Devolve: promessa de nada. */
async function largarSessao(env, token, s, papeis, razao) {
  verificadas.delete(token);
  await env.SESSIONS.delete('equipa:' + token);
  await auditar(env, { discordId: s.discordId, nome: s.nome, papeis }, 'equipa.sair', null, razao);
  // o aparelho que esta sessão ligou deixa de receber os avisos da equipa (KAN-513)
  await largarAparelhosDaSessao(env, token);
  // as vistas só de leitura que esta pessoa tinha abertas fecham com a sessão (leitura.js, KAN-527)
  const { fecharVistasDeQuem } = await import('./lib/sessao-leitura.js');
  await fecharVistasDeQuem(env, s.discordId, 'a sessão de equipa de quem a abriu terminou: ' + razao);
}

/* Pergunta ao Discord os cargos de quem tem esta sessão, e decide o que ela
   vale agora (a razão está no getEquipa).

   O custo conta, porque o KV dá mil escritas por dia e é o tecto mais
   apertado do plano: a verificação fica lembrada neste isolate (verificadas)
   e só se escreve no KV quando os papéis mudam ou uma vez por hora — uma
   equipa de cinco num dia inteiro são umas quarenta escritas. Ao Discord
   vai uma pergunta por sessão a cada INTERVALO_PAPEIS.
   Recebe: env — o ambiente do worker; token — o token da sessão; s — a
   sessão, tal como está no KV.
   Devolve: promessa da sessão com os papéis de agora (a mesma, se não houve
   a quem perguntar ou o Discord não respondeu), ou de null quando a pessoa
   ficou sem papel — e aí a sessão já foi apagada e o rasto escrito. */
async function reverPapeis(env, token, s) {
  const agora = Date.now();
  if (verificadas.size > 500) verificadas.clear();   // um teto, para o mapa não crescer sem fim
  const c = await cargosDoMembro(env, s.guildId, s.discordId);
  if (!c) {
    // sem a quem perguntar, ou sem resposta: vale o que se sabia, e tenta-se daqui a um minuto
    verificadas.set(token, agora - INTERVALO_PAPEIS + 60000);
    return s;
  }
  const antes = s.papeis || [s.papel];
  const todos = c.saiu ? [] : papeisDe(env, { member: { user: { id: s.discordId }, roles: c.cargos } });
  // com um papel deste ambiente (KAN-509): cargos que só servem no outro back office também fecham a sessão
  const papeis = papeisDoAmbiente(env, todos);
  if (!papeis.length) {
    await largarSessao(env, token, s, antes,
      c.saiu ? 'saiu do servidor de Discord: sessão terminada'
        : todos.length ? 'o cargo (' + nomeDoPapel(todos) + ') não entra no back office deste ambiente: sessão terminada'
          : 'ficou sem cargo no Discord: sessão terminada');
    return null;
  }
  verificadas.set(token, agora);
  const nova = Object.assign({}, s, { papeis, papel: papeis[0] });
  const mudou = antes.join(',') !== papeis.join(',');
  if (mudou || agora - (s.verificadoEm || s.desde || 0) >= GRAVAR_VERIFICACAO) {
    nova.verificadoEm = agora;
    const resta = Math.floor(((s.desde || agora) + SESSAO_TTL * 1000 - agora) / 1000);
    if (resta >= 60) await env.SESSIONS.put('equipa:' + token, JSON.stringify(nova), { expirationTtl: resta });
  }
  if (mudou) {
    await auditar(env, { discordId: s.discordId, nome: s.nome, papeis }, 'equipa.papeis', null,
      antes.join(' + ') + ' → ' + papeis.join(' + '));
    await fecharVistasSemCargo(env, s.discordId, papeis);
  }
  return nova;
}

/* O que uma sessão aberta com a chave de acesso vale agora, lido na base em
   cada pedido (uma leitura por chave primária, sem escrita quando nada
   mudou): o membro removido, a chave com que se entrou removida, ou sem
   cargo deste ambiente fecham a sessão já (largarSessao, com a razão no
   rasto); cargos mudados pelo master seguem a sessão no mesmo pedido, com a
   linha equipa.papeis e a sessão regravada no KV. É o reverPapeis sem o
   Discord: a base é nossa, e não se espera pelo intervalo.
   Recebe: env — o ambiente do worker; token — o token da sessão; s — a sessão do KV.
   Devolve: promessa da sessão com os cargos de agora, ou de null (já fechada). */
async function reverNaBase(env, token, s) {
  const antes = s.papeis || [s.papel];
  let e;
  try {
    e = await estadoDaSessao(env, s.membroId, s.chaveId);
  } catch (x) {
    // sem a base não se sabe se o membro ainda existe: sem acesso neste pedido,
    // e a sessão fica no KV para voltar a valer quando a base responder
    return null;
  }
  if (!e) { await largarSessao(env, token, s, antes, 'o membro foi removido da equipa: sessão terminada'); return null; }
  if (!e.chave) { await largarSessao(env, token, s, antes, 'a chave de acesso com que entrou foi removida: sessão terminada'); return null; }
  const todos = cargosDaLinha(e.membro.papeis);
  const papeis = papeisDoAmbiente(env, todos);
  if (!papeis.length) {
    await largarSessao(env, token, s, antes, todos.length
      ? 'o cargo (' + nomeDoPapel(todos) + ') não entra no back office deste ambiente: sessão terminada'
      : 'ficou sem cargo na equipa: sessão terminada');
    return null;
  }
  if (antes.join(',') === papeis.join(',') && s.nome === e.membro.nome) return s;
  const nova = Object.assign({}, s, { papeis, papel: papeis[0], nome: e.membro.nome, verificadoEm: Date.now() });
  const resta = Math.floor(((s.desde || Date.now()) + SESSAO_TTL * 1000 - Date.now()) / 1000);
  if (resta >= 60) await env.SESSIONS.put('equipa:' + token, JSON.stringify(nova), { expirationTtl: resta });
  if (antes.join(',') !== papeis.join(',')) {
    await auditar(env, { discordId: s.discordId, nome: s.nome, papeis }, 'equipa.papeis', s.membroId || null,
      antes.join(' + ') + ' → ' + papeis.join(' + '));
    await fecharVistasSemCargo(env, s.discordId, papeis);
  }
  return nova;
}

/* Abre a sessão de equipa de quem entrou com uma chave de acesso
   (equipa-chaves.js:entrarComChave, depois do rasto escrito): a mesma forma
   da do Discord, com a origem 'chave', o membro e a chave, para o getEquipa a
   rever na base. O discordId é o id de equipa do membro
   (lib/equipa-membros.js:idDeEquipa): o do Discord no membro do arranque, para
   o rasto, os objetivos e os tickets de QA continuarem a ser da mesma pessoa.
   Recebe: env — o ambiente do worker (usa env.SESSIONS); membro — a linha de
   equipa_membros; chaveId — o id da chave com que entrou; papeis — os cargos
   deste ambiente.
   Devolve: promessa do token da sessão (64 hexadecimais), gravada por SESSAO_TTL. */
export async function abrirSessaoDeChave(env, membro, chaveId, papeis) {
  const sessao = novoToken();
  const agora = Date.now();
  const s = {
    discordId: idDeEquipa(membro),
    nome: membro.nome, papel: papeis[0], papeis, desde: agora, guildId: null, verificadoEm: agora,
    origem: 'chave', membroId: membro.id, chaveId,
  };
  await env.SESSIONS.put('equipa:' + sessao, JSON.stringify(s), { expirationTtl: SESSAO_TTL });
  return sessao;
}

/* Uma sessão de equipa nova no KV, com a forma de sempre — a mesma pela
   ligação do /entrar e pela sessão de teste do dev, para o resto (o
   getEquipa, os papéis revistos, o sair, a pílula do QA) não saber por onde
   se entrou. Os papéis contam como verificados agora: quem chama acabou de
   os ter do Discord.
   Uma sessão aberta pela passagem do dev leva peloTeste: o back office
   oferece-lhe a volta à app (a pílula e o Sair), que é de onde veio.
   Recebe: env — o ambiente do worker (usa env.SESSIONS); quem — {discordId,
   nome, papel, papeis?, guildId?, passagem?} (o payload do bilhete).
   Devolve: promessa do token da sessão (64 hexadecimais), já gravada por
   SESSAO_TTL. */
async function guardarSessao(env, quem) {
  const sessao = novoToken();
  const agora = Date.now();
  const s = {
    discordId: quem.discordId, nome: quem.nome, papel: quem.papel,
    papeis: quem.papeis || [quem.papel], desde: agora,
    guildId: quem.guildId || null, verificadoEm: agora, origem: 'discord',
  };
  if (quem.passagem === true) s.peloTeste = true;
  await env.SESSIONS.put('equipa:' + sessao, JSON.stringify(s), { expirationTtl: SESSAO_TTL });
  return sessao;
}

/* Os servidores de Discord onde está o bot deste worker, perguntados com o
   token dele. A ligação do /test não diz em que servidor foi pedida, e os
   cargos só se perguntam a um servidor de cada vez (lib/bot.js:cargosDoMembro).
   Os cargos que contam são os das listas deste worker (lib/papeis.js), que
   são as do servidor onde o bot dele vive — o mesmo onde se corre o /entrar.
   Com prazo, como as outras perguntas ao Discord: quem espera é uma página.
   Recebe: env — o ambiente do worker (usa DISCORD_BOT_TOKEN).
   Devolve: promessa da lista de ids de servidor (até TETO_SERVIDORES, pela
   ordem do Discord), vazia sem token, sem rede ou com outra resposta. */
async function servidoresDoBot(env) {
  if (!env.DISCORD_BOT_TOKEN) return [];
  const corta = typeof AbortController === 'function' ? new AbortController() : null;
  const prazo = corta ? setTimeout(() => { try { corta.abort(); } catch (e) {} }, 3000) : null;
  try {
    const r = await fetch('https://discord.com/api/v10/users/@me/guilds', {
      headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN },
      signal: corta ? corta.signal : undefined,
    });
    if (!r.ok) return [];
    const l = await r.json();
    return (Array.isArray(l) ? l : []).map((g) => String((g && g.id) || ''))
      .filter((id) => /^\d{1,20}$/.test(id)).slice(0, TETO_SERVIDORES);
  } catch (e) {
    return [];
  } finally {
    if (prazo) clearTimeout(prazo);
  }
}

/* Os papéis de equipa que uma pessoa tem agora, pelo mesmo caminho do
   reverPapeis (lib/bot.js:cargosDoMembro e lib/papeis.js:papeisDe), no
   primeiro servidor do bot onde é membro com algum papel. Os servidores
   perguntam-se ao mesmo tempo; quem não é membro, ou um servidor que não
   responde, não conta.
   Só passa quem tem um papel deste ambiente (lib/papeis.js:papeisDoAmbiente,
   KAN-509): no dev, o dev ou o master; quem só tem cargos de produção não
   passa.
   Recebe: env — o ambiente do worker; discordId — o id de Discord da pessoa.
   Devolve: promessa de {guildId, papeis} (papeis do mais alto para o mais
   baixo, nunca vazio), ou de null sem papel, sem servidor ou sem resposta. */
async function papeisNosServidores(env, discordId) {
  const servidores = await servidoresDoBot(env);
  const respostas = await Promise.all(servidores.map((g) => cargosDoMembro(env, g, discordId)));
  for (let i = 0; i < servidores.length; i++) {
    const c = respostas[i];
    if (!c || c.saiu) continue;
    const papeis = papeisDoAmbiente(env, papeisDe(env, { member: { user: { id: discordId }, roles: c.cargos } }));
    if (papeis.length) return { guildId: servidores[i], papeis };
  }
  return null;
}

/* No dev, o back office abre com a sessão de teste (decisão do Martinho,
   2026-11-09, ticket de QA 68c59ce4): quem entrou na app por uma ligação do
   /test e abre o /equipa sem sessão de equipa entra em nome da pessoa do
   Discord que pediu essa ligação (users.test_owner,
   teste.js:discordDaSessaoDeTeste), com os cargos que o Discord lhe dá
   agora (papeisNosServidores).

   O cookie da sessão de teste é do host da app, e o da equipa é do host da
   equipa (KAN-467): um não chega ao outro. A passagem faz-se por um bilhete,
   o mesmo caminho do /entrar do Discord: no host da app cria-se um bilhete
   de uso único (criarBilhete, com passagem e a conta de teste) e vai-se com
   ele para o /equipa/entrar do host da equipa (origemDaEquipa), onde a
   página carrega no Entrar sozinha (equipa-vista.js:paginaEntrada) e o POST
   abre a sessão, com a entrada na auditoria — a conta de teste por alvo e a
   dizer de onde veio (rotasEquipa). Daí para a frente é uma sessão como as
   do /entrar.

   Só dá o bilhete:
   · com o ENV_NAME 'dev' — a produção e o percurso saem na primeira linha,
     sem ler nada;
   · num GET de uma das PAGINAS_DO_TESTE: navegar, nunca a API (que continua
     a pedir o cookie da equipa), e o regresso é sempre o próprio endereço,
     de uma lista fechada, sem a query — nenhum redirecionamento livre;
   · sem Sec-Fetch-Site de outro site: o cookie da sessão de teste é
     SameSite=Lax e iria numa navegação vinda de fora, e nenhuma página de
     fora tem de abrir sessões de equipa em nome de ninguém (mesmo que só da
     própria pessoa). A pílula e o endereço escrito à mão passam;
   · com a sessão de uma conta de teste com dono, e um papel de equipa do
     dev (o dev ou o master, KAN-509) confirmado pelo Discord neste pedido;
   · e a sessão abre-se só com o rasto escrito: sem a linha da auditoria,
     o POST do /equipa/entrar não a abre.
   Ter saído antes não trava nada (ticket de QA ab76041d, MARCA_VELHA): o
   «Sair» leva à app, e voltar ao /equipa entra logo. Qualquer falha (a base,
   o KV, o Discord) fica no caminho de sempre, nunca num 500.
   Recebe: env — o ambiente do worker; request — o pedido (o cookie da sessão
   de teste e o Sec-Fetch-Site); url — o URL dele.
   Devolve: promessa da Response 303 para o /equipa/entrar do host da equipa
   com o bilhete (e o Set-Cookie que apaga a MARCA_VELHA, se o browser ainda
   a traz), ou de null — e aí quem chama segue o caminho de sempre. */
export async function entrarPelaSessaoDeTeste(env, request, url) {
  if (env.ENV_NAME !== 'dev') return null;
  if (request.method !== 'GET' || PAGINAS_DO_TESTE.indexOf(url.pathname) < 0) return null;
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin' && site !== 'none') return null;
  try {
    const { discordDaSessaoDeTeste } = await import('./teste.js');
    const dono = await discordDaSessaoDeTeste(env, request);
    if (!dono) return null;
    const achados = await papeisNosServidores(env, dono.id);
    if (!achados) return null;
    const b = await criarBilhete(env, {
      discordId: dono.id, nome: dono.nome || dono.id,
      papel: achados.papeis[0], papeis: achados.papeis, guildId: achados.guildId,
      passagem: true, conta: dono.conta,
    });
    const depois = url.pathname === '/equipa/docs' ? '&depois=docs' : '';
    const cabecalhos = new Headers({
      Location: origemDaEquipa(env, url) + '/equipa/entrar?t=' + b.token + depois,
      'Cache-Control': 'no-store',
      // o endereço leva o bilhete: não o deixar seguir para lado nenhum
      'Referrer-Policy': 'no-referrer',
    });
    apagarMarcaVelha(request, cabecalhos);
    return new Response(null, { status: 303, headers: cabecalhos });
  } catch (e) {
    registarErro('equipa pela sessão de teste', e);
    return null;
  }
}

/* O cookie que o «Sair» do back office do dev punha entre o 1fd0b23 e o
   ticket de QA ab76041d, para a sessão de teste não voltar a entrar: o
   Martinho quis depois que entre a app de teste e o back office não haja
   barreira, e a marca deixou de se pôr e de se ler. Durava um mês (Max-Age
   de 30 dias); quem ainda a tem no browser leva-a em cada pedido, por isso
   o sair e a entrada pela sessão de teste mandam-na apagar. Pode sair do
   código quando esse mês passar (2026-12-09). */
const MARCA_VELHA = 'gi_equipa_saiu';

/* Acrescenta a linha que apaga a MARCA_VELHA, só quando o pedido a traz: a
   quem não a tem não se mexe em cookies que não são deste pedido.
   Recebe: request — o pedido (o cabeçalho Cookie); cabecalhos — os Headers
   da resposta, onde se acrescenta o Set-Cookie.
   Devolve: nada. */
function apagarMarcaVelha(request, cabecalhos) {
  if (!new RegExp('(?:^|;\\s*)' + MARCA_VELHA + '=').test(request.headers.get('Cookie') || '')) return;
  cabecalhos.append('Set-Cookie', MARCA_VELHA + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
}

/* As rotas de entrar e sair da ferramenta de equipa. Devolve a Response, ou
   null quando o pedido não é daqui e o worker deve seguir para as outras
   rotas. O que a ferramenta faz por dentro vive no equipa-api.js — aqui é
   só a porta.
   Recebe: c — o contexto do pedido ({env, request, path, method, url}).
   Devolve: a Response, ou null quando o pedido deve seguir para as outras rotas. */
export async function rotasEquipa(c) {
  const { env, request, path, method, url } = c;

  /* A entrada com chave de acesso, o convite e a recuperação do master
     (KAN-514): sem sessão, no equipa-chaves.js, que só se carrega por estes
     caminhos. */
  if (path.startsWith('/equipa/chave/') || path === '/equipa/convite' || path.startsWith('/equipa/convite/') ||
      path === '/equipa/recuperar' || path.startsWith('/equipa/recuperar/')) {
    const { rotasChavesDaEntrada } = await import('./equipa-chaves.js');
    const r = await rotasChavesDaEntrada(c, { pedidoDeFora, escritaSemCliente, abrirSessaoDeChave, cookieDaEquipa });
    if (r) return r;
  }

  // o deploy que falhou, dito pelo GitHub: sem sessão, com a assinatura dele (KAN-513)
  if (path === '/api/equipa/deploy-falhou') {
    const { rotaDoDeploy } = await import('./rotas/avisos-equipa.js');
    return rotaDoDeploy(c);
  }

  /* Abrir a ligação mostra uma página com um botão; não entra logo.

     Abrir era o que entrava, e isso fazia de um GET uma coisa destrutiva.
     Quem carregava a ligação primeiro ficava com ela — e quem carrega
     primeiro não é a pessoa: é o desdobrador de links do Discord, ou o
     cliente a preparar a pré-visualização, ou o browser a adiantar-se. A
     pessoa chegava a uma ligação já gasta por outra coisa qualquer.

     Um GET não muda nada; carregar no botão é que muda. Nada disso
     carrega em botões. */
  if (path === '/equipa/entrar' && method === 'GET') {
    const t = url.searchParams.get('t') || '';
    if (!/^[a-f0-9]{64}$/.test(t)) return err(400, 'Ligação inválida.');
    // onde aterrar depois de entrar — lista fechada, nunca um URL livre
    const depois = url.searchParams.get('depois') === 'docs' ? 'docs' : '';
    const { paginaEntrada } = await import('./equipa-vista.js');
    return paginaEntrada(t, await verBilhete(env, t), depois, env);
  }

  /* Aqui é que se entra mesmo. Fica um formulário (a página da ligação não
     tem guião nenhum, CSP_ESTRITA), mas só vindo da própria página: um
     formulário de outro site, com um bilhete do atacante, metia o browser de
     quem o abrisse numa sessão de equipa alheia (KAN-447). A página tem
     Referrer-Policy no-referrer, e o browser manda então a Origin 'null':
     passa, e decide o Sec-Fetch-Site (pedidoDeFora). Não pede o cabeçalho
     do back office: um formulário não o manda, e o bilhete (64 hex, cinco
     minutos, uma vez) já é o segredo que se tem de ter. */
  if (path === '/equipa/entrar' && method === 'POST') {
    const fora = pedidoDeFora(request, url, true);
    if (fora) return fora;
    let t = '', depois = '';
    try {
      const f = await request.formData();
      t = String(f.get('t') || '');
      depois = String(f.get('depois') || '') === 'docs' ? 'docs' : '';
    } catch (e) { /* sem formulário */ }
    if (!/^[a-f0-9]{64}$/.test(t)) return err(400, 'Ligação inválida.');

    const b = await usarBilhete(env, t);
    if (!b) {
      const { paginaEntrada } = await import('./equipa-vista.js');
      return paginaEntrada(t, await verBilhete(env, t), undefined, env);
    }
    /* A regra dos ambientes (KAN-509): o bilhete gasta-se, mas só abre
       sessão com um papel deste back office. Um bilhete sem nenhum só
       existe se foi feito antes da regra: o /entrar e a passagem já não os
       dão. */
    if (!entraNoAmbiente(env, b.papeis || [b.papel])) {
      await auditar(env, { discordId: b.discordId, nome: b.nome, papeis: b.papeis || [b.papel] }, 'equipa.recusado', null,
        'o cargo não entra no back office deste ambiente');
      return recusaDeEntrada(recusaDoAmbiente(env, b.papeis || [b.papel]));
    }
    /* quem tem membro na equipa da base segue-a também aqui (KAN-514): um
       membro removido não abre sessão pelo Discord, e os cargos são os dos
       dois lados (o getEquipa faz o mesmo em cada pedido) */
    const naBase = await seguirABase(env, b.discordId, b.papeis || [b.papel]).catch(() => null);
    if (naBase && (naBase.removido || !entraNoAmbiente(env, naBase.papeis))) {
      await auditar(env, { discordId: b.discordId, nome: b.nome, papeis: b.papeis || [b.papel] }, 'equipa.recusado', null,
        naBase.removido ? 'o membro foi removido da equipa: o Discord não abre sessão' : 'sem cargo deste ambiente na equipa da base');
      return recusaDeEntrada(naBase.removido ? 'Foste removido da equipa do back office: pede um convite ao master.'
        : 'Na equipa do back office não tens um cargo que entre aqui: fala com o master.');
    }
    /* cada entrada na ferramenta fica registada: é a porta dos dados
       pessoais. A da passagem do dev (entrarPelaSessaoDeTeste) leva a conta
       de teste por alvo e diz de onde veio, e sem a linha não abre. */
    const passagem = b.passagem === true;
    const registado = await auditar(env, { discordId: b.discordId, nome: b.nome, papeis: b.papeis || [b.papel] },
      'equipa.entrar', passagem ? (b.conta || null) : null,
      passagem ? 'pela sessão de teste do dev, por um bilhete da app (sem o /entrar)' : null);
    if (passagem && !registado) return err(503, 'A auditoria não está a escrever: sem rasto não se entra. Tenta outra vez.');
    // os papéis do bilhete vieram do Discord há menos de cinco minutos
    const sessao = await guardarSessao(env, b);

    const cabecalhos = new Headers({
      Location: depois === 'docs' ? '/equipa/docs' : '/equipa',
      'Set-Cookie': cookieDaEquipa(sessao),
      'Cache-Control': 'no-store',
      // o endereço tinha um bilhete: não o deixar seguir para lado nenhum
      'Referrer-Policy': 'no-referrer',
    });
    // 303 e não 302: depois de um POST, o que se segue é um GET
    return new Response(null, { status: 303, headers: cabecalhos });
  }

  if (path === '/api/equipa/eu' && method === 'GET') {
    const e = await getEquipa(env, request);
    if (!e) return err(401, 'Sem sessão de equipa.');
    return json({ discordId: e.discordId, nome: e.nome, papel: e.papel, desde: e.desde, origem: e.origem === 'chave' ? 'chave' : 'discord' });
  }

  if (path === '/api/equipa/sair' && method === 'POST') {
    const e = await getEquipa(env, request);
    if (e) {
      await env.SESSIONS.delete('equipa:' + e.token);
      // quem sai deixa de receber os avisos da equipa neste aparelho (KAN-513)
      await largarAparelhosDaSessao(env, e.token);
      // as vistas só de leitura abertas por quem sai fecham também (leitura.js, KAN-527)
      const { fecharVistasDeQuem } = await import('./lib/sessao-leitura.js');
      await fecharVistasDeQuem(env, e.discordId, 'quem a abriu saiu do back office');
    }
    const cabecalhos = new Headers({
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': cookieDaEquipa('', true),
    });
    const corpo = { ok: true };
    /* No dev, quem veio da app de teste (a passagem, entrarPelaSessaoDeTeste:
       a sessão leva peloTeste) volta à app ao sair: o guião vai para o
       depois em vez de recarregar. É a mesma regra da pílula para oferecer
       «Voltar à app» (index.js). Quem entrou pelo /entrar, sem sessão de
       teste, levaria o 404 da porta na app, e recarrega-se para a página de
       entrada, como em produção. A app vive noutro host (origemDaApp). */
    if (env.ENV_NAME === 'dev') {
      apagarMarcaVelha(request, cabecalhos);
      if (e && e.peloTeste === true) corpo.depois = origemDaApp(env, url) + '/';
    }
    return new Response(JSON.stringify(corpo), { headers: cabecalhos });
  }

  return null;
}

/* A resposta do POST do /equipa/entrar a um bilhete cujo cargo não entra
   neste back office: texto simples, sem guião nem estilos (a página da
   ligação é do equipa-vista.js), com a frase que diz onde se entra.
   Recebe: frase — o texto de lib/papeis.js:recusaDoAmbiente.
   Devolve: a Response 403. */
function recusaDeEntrada(frase) {
  return new Response(frase + '\n', {
    status: 403,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

/* --------------------- o host da equipa (KAN-467) ---------------------

   O back office vive só no host da equipa (lib/endereco-unico.js:
   hostDaEquipa), e o host da equipa só serve o back office. O index.js
   pergunta aqui logo a seguir à porta do dev, antes de qualquer outra rota:
   · no host da equipa passam o back office (/equipa, /equipa/…,
     /api/equipa/…), o robots.txt (que lá fecha tudo) e as letras (/fonts/,
     que o estilos.css pede); o «/» vai para o /equipa; o resto é um 404
     seco — a app, a montra, a API da app e os guias não existem lá. Em
     produção, um pedido em http vai para o https;
   · noutro host (a app, a raiz, o www), a API da equipa é um 404 seco, sem
     redirecionamento (um POST redirecionado passava a GET); um GET das
     páginas do back office vai para o mesmo caminho no host da equipa — no
     dev, com a sessão de uma conta de teste, por um bilhete
     (entrarPelaSessaoDeTeste) —, e outro método é um 404.
   Os ficheiros estáticos da app servem-se antes do worker em produção
   (run_worker_first do wrangler.toml) e chegam também ao host da equipa: são
   inertes lá (a API da app e a sessão dela não existem nesse host).
   Recebe: env — o ambiente do worker; request — o pedido; url — o URL dele.
   Devolve: promessa da Response (o redirecionamento ou o 404, ainda por
   vestir com o harden do index.js), ou de null quando o pedido segue — e
   sempre null num worker sem EQUIPA_HOST. */
export async function portaDaEquipa(env, request, url) {
  const host = hostDaEquipa(env);
  if (!host) return null;
  const caminho = url.pathname;
  const leitura = SO_LEITURA.indexOf(request.method) > -1;
  if (url.hostname === host) {
    if (!env.ENV_NAME && url.protocol === 'http:') {
      return new Response(null, { status: 301, headers: { Location: 'https://' + host + caminho + url.search } });
    }
    if (caminhoDaEquipa(caminho)) return null;
    if (leitura && (caminho === '/robots.txt' || caminho.startsWith('/fonts/'))) return null;
    if (leitura && caminho === '/') return new Response(null, { status: 302, headers: { Location: '/equipa', 'Cache-Control': 'no-store' } });
    return naoEncontrado();
  }
  if (caminho.startsWith('/api/equipa/')) return naoEncontrado();
  if (caminho !== '/equipa' && !caminho.startsWith('/equipa/')) return null;
  if (!leitura) return naoEncontrado();
  const passou = await entrarPelaSessaoDeTeste(env, request, url);
  if (passou) return passou;
  return new Response(null, { status: 302, headers: { Location: origemDaEquipa(env, url) + caminho + url.search, 'Cache-Control': 'no-store' } });
}

/* O 404 seco do host errado: sem marca, sem dizer o que lá está, sem cache.
   Devolve: a Response. */
function naoEncontrado() {
  return new Response('Não encontrado', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
