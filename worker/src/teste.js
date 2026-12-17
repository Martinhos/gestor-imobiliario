/* O ambiente de teste, a um /test de distância.
   ---------------------------------------------
   O comando /test no Discord responde com uma ligação temporária para o
   ambiente de dev. Abri-la faz três coisas, por esta ordem: apaga as contas
   de teste anteriores (cada visita começa lavada), cria uma conta de teste
   nova, e entra com ela — com ou sem dados de exemplo.

   A ligação é um bilhete CIFRADO, não um estado: a validade e as opções
   (com o id, o email e o nome do dev) vão num código só, cifrado e
   autenticado com uma chave feita da TESTE_CHAVE — o segredo que os dois
   ambientes partilham (docs/armadilhas.md, «Bots separados, chave
   partilhada»). Assim o worker de produção (que é quem responde ao Discord
   depois da promoção) consegue emitir ligações para o dev sem os dois
   falarem um com o outro, e quem vê a ligação não lê nada de quem a pediu.
   Do lado de quem a abre há um estado só: a marca de que já foi aberta
   (abre uma vez, rotaTeste), no KV do ambiente de teste.

   Nada disto existe em produção: sem ENV_NAME, a rota é um 404 e ponto —
   produção nunca cria contas de teste, venha a assinatura de onde vier.

   E no dev.rendorium.com a ligação é a única entrada: a porta do dev
   (portaDoDev, no fim deste ficheiro) dá um 404 seco a quem não traz a
   sessão de uma conta de teste nem o passe do aparelho que a ligação deixa
   (o passe do aparelho, mais abaixo). */

import { now, weakPassword, TERMS_VERSION, CSP_ESTRITA } from './lib/http.js';
import { purgeAccount } from './lib/acesso.js';
import { newUserId, createSession, destroySession, sessionCookie, tokensDoPedido, getSessionUser, sha256hex, b64url, deB64url, palavraNova } from './auth.js';
import { auditar } from './lib/auditoria.js';
import { ligarAoEntrar } from './lib/rasto.js';
import { navegador } from './rotas/relatos.js';
import { nomeNoDiscord } from './lib/bot.js';
import { CAMINHO_RE as CAMINHO_DO_CALENDARIO } from './rotas/calendario.js';

const DOMINIO_TESTE = '@teste.rendorium.com';
const VALIDADE_MIN = 10;

// Uma conta é de teste pelo domínio do email (DOMINIO_TESTE, o das contas que o /test cria).
// Recebe: email — o email da conta (texto; null e undefined contam como vazio).
// Devolve: true quando o email acaba nesse domínio.
export const eContaDeTeste = (email) => String(email || '').endsWith(DOMINIO_TESTE);

// O browser e o sistema de quem abre uma sessão de teste, curtos, para a lista do back office (sessoes-teste.js).
// Recebe: request — o pedido HTTP (pode faltar).
// Devolve: o resumo ('Chrome 128 · Android 14'), ou '' sem user-agent.
export const agenteDe = (request) => navegador(request && request.headers ? request.headers.get('user-agent') : '');

/* Termina as sessões que o browser trazia, quando recebe uma nova: a app
   guarda uma sessão só (o cookie e o token do aparelho), e a que a nova
   substitui ficava no KV os 30 dias da validade — cada ligação do /test,
   cada troca no seletor e cada conta extra deixava uma para trás, e o back
   office chegou a ter trinta numa conta. As de outros aparelhos ficam.
   Recebe: env — o ambiente do worker (KV SESSIONS); request — o pedido, de
   onde saem os tokens (auth.js:tokensDoPedido: o Bearer e o cookie);
   nova — o token da sessão acabada de criar, que fica.
   Devolve: promessa de quantas terminou. */
export async function largarSessoesDoBrowser(env, request, nova) {
  let n = 0;
  for (const t of request ? tokensDoPedido(request) : []) {
    if (t === nova) continue;
    try { await destroySession(env, t); n++; } catch (e) { /* uma que falhe não trava a entrada */ }
  }
  return n;
}

/* Quem abre uma ligação do /test sem ser uma pessoa: as pré-visualizações
   de ligações (o Discord, o Slack, o WhatsApp, o Telegram, as redes) e os
   motores de busca. Cada pedido destes criava uma sessão que nenhum browser
   guardava. */
const ROBOS_DE_LIGACOES = /discordbot|slackbot|slack-imgproxy|whatsapp|telegrambot|twitterbot|facebookexternalhit|linkedinbot|skypeuripreview|embedly|googlebot|bingbot|bot\/|crawler|spider/i;

/* O pedido é de um robô que segue ligações (ROBOS_DE_LIGACOES)?
   Recebe: request — o pedido HTTP (pode faltar).
   Devolve: true/false. */
export function eRoboDeLigacoes(request) {
  const ua = request && request.headers ? request.headers.get('user-agent') || '' : '';
  return ROBOS_DE_LIGACOES.test(ua);
}

/* O segredo das ligações de teste. Com os bots de dev e produção separados,
   o token do bot deixou de ser partilhado — a TESTE_CHAVE (a mesma nos dois
   ambientes) é o que deixa o /test de qualquer servidor assinar ligações
   que o worker de dev aceita. Sem ela, vale o token do bot, como dantes.
   Sem nenhum dos dois não há segredo, e não se assina nem se aceita nada:
   uma chave escrita no código é uma chave que qualquer pessoa conhece, e um
   HMAC com ela não prova nada — num dev com os segredos por pôr, qualquer um
   criava contas de teste e apagava as órfãs.
   Recebe: env — o ambiente do worker.
   Devolve: o segredo (texto), ou null quando não há nenhum. */
function segredoDoTeste(env) {
  return env.TESTE_CHAVE || env.DISCORD_BOT_TOKEN || null;
}

// O que se diz quando falta o segredo: no Discord, no back office e na rota.
export const SEM_CHAVE = 'O ambiente de teste não tem chave: falta a TESTE_CHAVE (ou o token do bot) neste worker. ' +
  'Adiciona o segredo e corre o deploy.';

// Se este worker tem com que assinar e verificar ligações de teste.
// Recebe: env — o ambiente do worker.
// Devolve: true quando há TESTE_CHAVE ou token do bot.
export function temChaveDeTeste(env) {
  return !!segredoDoTeste(env);
}

// A chave HMAC das ligações de teste, feita do segredo.
// Recebe: env — o ambiente do worker, de onde sai o segredo.
// Devolve: promessa de uma CryptoKey HMAC-SHA256, só para assinar; rejeita
// com SEM_CHAVE quando não há segredo.
async function chave(env) {
  const segredo = segredoDoTeste(env);
  if (!segredo) throw new Error(SEM_CHAVE);
  return crypto.subtle.importKey('raw', new TextEncoder().encode('teste:' + segredo),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

// A assinatura HMAC-SHA256, em hexadecimal, dos campos de uma ligação de
// teste no formato assinado (exp, dados, m, l, q, e, n, a e sig à vista) —
// na ordem fixa em que o rotaTeste os volta a verificar. Os campos vazios
// também contam: mudar qualquer um muda a assinatura. É o formato que a
// produção ainda emite até receber o código cifrado (cifrarLigacao); o dev
// só o verifica (lerLigacao), já não o emite.
// Recebe: env — o ambiente do worker (dá a chave); exp — a validade, em
// milissegundos de época como texto; dados — '1' com dados de exemplo, '0'
// sem; manter (opcional) — '1' para conta extra; quem (opcional) — o id do
// dev dono; limpar (opcional) — '1' para lavar as contas do dono; email
// (opcional) — o email do dev para o correio das contas de teste; nome
// (opcional) — o nome do dev no Discord; acaso (opcional) — os 16 hex ao
// acaso que fazem de cada ligação uma só (ligacaoTeste). O nome e o acaso só
// entram na assinatura quando vêm: uma ligação sem eles assina-se como antes
// de existirem, e as ligações de um worker ainda sem esta versão continuam a
// valer. O acaso vai à cabeça («a:<acaso>:»), onde uma ligação sem ele tem
// os algarismos da validade: as duas formas nunca dão o mesmo texto.
// Devolve: promessa da assinatura em hexadecimal (64 caracteres).
export async function assinarTeste(env, exp, dados, manter, quem, limpar, email, nome, acaso) {
  const sig = await crypto.subtle.sign('HMAC', await chave(env),
    new TextEncoder().encode((acaso ? 'a:' + acaso + ':' : '') + exp + ':' + dados + ':' + (manter || '0') + ':' + (quem || '') +
      ':' + (limpar || '0') + ':' + (email || '') + (nome ? ':' + nome : '')));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* O nome do dev no Discord como viaja na ligação: sem caracteres de
   controlo, aparado, até 64 caracteres. É só para mostrar (o autor de um
   ticket de QA): a afinidade das contas continua a ser o id (quem).
   Recebe: v — o nome (texto; null e undefined contam como vazio).
   Devolve: o nome limpo, ou '' quando não sobra nada. */
export function nomeDoDev(v) {
  return String(v || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 64);
}

/* Os campos de uma ligação como o rotaTeste os usa, venham do código
   cifrado ou do formato assinado: o id do dev só com letras, algarismos,
   «_», «.» e «-» (até 32), o email em minúsculas (até 254), o nome limpo
   (nomeDoDev) e só com um dono, e as bandeiras em '1' ou '0'.
   Recebe: c — { exp, dados, manter, limpar, quem, email, nome } (textos;
   os que faltam contam como vazios).
   Devolve: os mesmos campos, limpos. */
function camposLimpos(c) {
  const quem = String(c.quem || '').replace(/[^\w.-]/g, '').slice(0, 32);
  return {
    exp: String(c.exp || ''),
    dados: c.dados === '1' ? '1' : '0',
    manter: c.manter === '1' ? '1' : '0',
    limpar: c.limpar === '1' ? '1' : '0',
    quem,
    email: String(c.email || '').trim().toLowerCase().slice(0, 254),
    nome: quem ? nomeDoDev(c.nome) : '',
  };
}

/* A chave AES-GCM das ligações do /test, feita do segredo numa derivação
   só dela («ligacao-teste:»): a do HMAC do formato assinado («teste:», a
   chave) e a do passe do aparelho têm as suas, e nenhuma serve às outras.
   Recebe: env — o ambiente do worker, de onde sai o segredo.
   Devolve: promessa de uma CryptoKey AES-GCM de 256 bits, para cifrar e
   decifrar; rejeita com SEM_CHAVE quando não há segredo. */
async function chaveDaCifra(env) {
  const segredo = segredoDoTeste(env);
  if (!segredo) throw new Error(SEM_CHAVE);
  const bruta = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ligacao-teste:' + segredo));
  return crypto.subtle.importKey('raw', bruta, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

// O código de uma ligação em base64url: 12 bytes do IV e, pelo menos, os 16 da etiqueta do AES-GCM (CODIGO_RE).
const CODIGO_RE = /^[A-Za-z0-9_-]{38,1024}$/;

/* O código de uma ligação do /test (o parâmetro c): os campos, um por
   linha (a validade em milissegundos, as três bandeiras dados, manter e
   limpar, o id, o email e o nome do dev), cifrados e autenticados com
   AES-GCM (chaveDaCifra), com um IV de 12 bytes ao acaso à cabeça, tudo em
   base64url. Quem vê a ligação não lê nenhum dos campos, mexer num byte
   que seja faz o código deixar de decifrar (decifrarLigacao), e o IV faz de
   cada ligação uma só, mesmo com as mesmas opções no mesmo milissegundo.
   Nenhum campo leva uma quebra de linha: os limpos não a deixam passar
   (camposLimpos, e o email validado em ligacaoTeste).
   Recebe: env — o ambiente do worker (dá a chave); c — os campos, limpos
   (camposLimpos).
   Devolve: promessa do código (texto); rejeita com SEM_CHAVE sem segredo. */
async function cifrarLigacao(env, c) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const texto = [c.exp, c.dados + c.manter + c.limpar, c.quem, c.email, c.nome].join('\n');
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chaveDaCifra(env),
    new TextEncoder().encode(texto)));
  const tudo = new Uint8Array(iv.length + cifrado.length);
  tudo.set(iv);
  tudo.set(cifrado, iv.length);
  return b64url(tudo);
}

/* O inverso de cifrarLigacao: decifra o código e devolve os campos. Só
   aceita a escrita canónica do base64url (a mesma que b64url dá aos mesmos
   bytes): o último carácter tem bits que o atob ignora, e dois códigos
   diferentes com os mesmos bytes passavam duas vezes pela marca de uso
   único, que é feita do código.
   Recebe: env — o ambiente do worker (dá a chave); codigo — o parâmetro c.
   Devolve: promessa dos campos limpos ({ exp, dados, manter, limpar, quem,
   email, nome }), ou de null quando o código está mal escrito, não decifra
   (mexido, de outra chave) ou não tem os cinco campos. */
export async function decifrarLigacao(env, codigo) {
  if (!CODIGO_RE.test(String(codigo || ''))) return null;
  let bytes;
  try { bytes = deB64url(codigo); } catch (e) { return null; }
  if (bytes.length < 12 + 16 || b64url(bytes) !== codigo) return null;
  let texto;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, 12) }, await chaveDaCifra(env), bytes.slice(12)));
  } catch (e) {
    return null;
  }
  const p = texto.split('\n');
  if (p.length !== 5 || !/^\d{10,16}$/.test(p[0]) || !/^[01]{3}$/.test(p[1])) return null;
  return camposLimpos({ exp: p[0], dados: p[1][0], manter: p[1][1], limpar: p[1][2], quem: p[2], email: p[3], nome: p[4] });
}

/* A ligação completa, para o bot e para o back office. `base` é o worker de
   destino: o de dev aponta a si próprio; o de produção aponta ao dev.
   As contas de teste são PERSISTENTES: por omissão a ligação retoma a conta
   mais recente do dono (os dados ficam de um dia para o outro); `manter`
   cria uma EXTRA sem apagar as existentes — é o que permite testar
   partilhas e ligações entre duas contas de teste ao mesmo tempo; `limpar`
   é a única coisa que apaga. O `email` do dev vai dentro da ligação — quem
   a abre grava-o no KV do ambiente de teste, e é para lá que segue o
   correio das contas dele.
   A ligação é /t/entrar?c=<código>, com todos os campos cifrados
   (cifrarLigacao): curta, e sem o id, o email nem o nome do dev à vista
   (KAN-376, a pedido do Martinho: «Quero-a curta, sem o meu nome»).
   Recebe: env — o ambiente do worker; base — o URL do worker de destino, sem
   barra final; comExemplo — verdadeiro para a conta nascer com dados de
   exemplo; manter (opcional) — verdadeiro para uma conta extra; quem
   (opcional) — o id do dev dono; limpar (opcional) — verdadeiro para apagar
   as contas do dono; email (opcional) — o email do dev (ignorado se não
   parecer um email); nome (opcional) — o nome do dev no Discord, que fica
   como autor dos tickets de QA das contas dele (só vai com um dono).
   Devolve: promessa do URL de /t/entrar, válido 10 minutos e de uso único;
   rejeita com SEM_CHAVE quando o worker não tem com que cifrar. */
export async function ligacaoTeste(env, base, comExemplo, manter, quem, limpar, email, nome) {
  let e = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 254) e = '';
  const campos = camposLimpos({
    exp: String(now() + VALIDADE_MIN * 60000),
    dados: comExemplo ? '1' : '0',
    manter: manter ? '1' : '0',
    limpar: limpar ? '1' : '0',
    quem, email: e, nome,
  });
  return base + '/t/entrar?c=' + await cifrarLigacao(env, campos);
}

/* Os campos de uma ligação aberta no /t/entrar, e a marca do uso único.
   Com o parâmetro c, é o código cifrado (decifrarLigacao), e a marca é o
   próprio código. Sem ele, é o formato assinado que o /test da produção
   ainda emite (exp, dados, m, l, q, e, n, a opcional e sig, assinarTeste),
   e a marca é a assinatura. Esse ramo é de transição: sai quando a
   produção emitir o código cifrado (o promove do KAN-376), e as ligações
   dela que ainda andarem por aí deixam de valer 10 minutos depois.
   Recebe: env — o ambiente do worker; url — o URL do pedido.
   Devolve: promessa de { campos, marca } — os campos limpos (camposLimpos)
   —, ou de { erro: [status, titulo, texto] } para a recusa (400 sem um
   pedaço, 403 quando não é nossa). A validade fica para o rotaTeste. */
async function lerLigacao(env, url) {
  const invalida = [400, 'Ligação inválida', 'Falta-lhe um pedaço. Pede uma nova com /test no Discord.'];
  const naoNossa = [403, 'Assinatura errada', 'Esta ligação não foi emitida por nós. Pede uma nova com /test.'];
  const codigo = url.searchParams.get('c');
  if (codigo !== null) {
    if (!CODIGO_RE.test(codigo)) return { erro: invalida };
    const campos = await decifrarLigacao(env, codigo);
    return campos ? { campos, marca: codigo } : { erro: naoNossa };
  }
  const p = url.searchParams;
  const campos = camposLimpos({
    exp: p.get('exp'), dados: p.get('dados'), manter: p.get('m'), limpar: p.get('l'),
    quem: p.get('q'), email: p.get('e'), nome: p.get('n'),
  });
  const acaso = p.get('a') || '';
  const sig = p.get('sig') || '';
  if (!/^\d{10,16}$/.test(campos.exp) || !/^[a-f0-9]{64}$/.test(sig) || !/^(?:[a-f0-9]{16})?$/.test(acaso)) {
    return { erro: invalida };
  }
  // todos os campos, sempre (a assinatura antiga, só sobre exp:dados, saiu: o /test da produção já os assina todos)
  const esperada = await assinarTeste(env, campos.exp, campos.dados, campos.manter, campos.quem, campos.limpar,
    campos.email, campos.nome, acaso);
  return sig === esperada ? { campos, marca: sig } : { erro: naoNossa };
}

// a marca de uma ligação do /test já aberta, no KV (SESSIONS), pelo hash do código (ou da assinatura)
// Recebe: hash — o SHA-256 do código cifrado (ou da assinatura) da ligação, em hexadecimal.
// Devolve: a chave (texto).
const chaveLigacaoUsada = (hash) => 'teste:usada:' + hash;

// o correio das contas deste dev vai para aqui (gravado pela ligação)
// Recebe: quem — o dev que pediu a ligação (o identificador que ela traz assinado).
// Devolve: a chave no KV (SESSIONS) onde fica o email dele (texto).
export const chaveEmailDev = (quem) => 'teste:email:' + quem;

// o nome do dev no Discord (gravado pela ligação), para o autor dos tickets de QA
// Recebe: quem — o id de Discord do dev (o test_owner das contas dele).
// Devolve: a chave no KV (SESSIONS) onde fica o nome dele (texto).
export const chaveNomeDev = (quem) => 'teste:nome:' + quem;

// quanto tempo fica guardado um nome perguntado ao bot (o da ligação fica sem prazo)
const VALIDADE_NOME_BOT = 30 * 86400;

/* O nome de um dev no Discord: o que a ligação do /test gravou e, quando não
   gravou (as ligações do bot de produção antes de saberem pôr o nome), o que
   o bot responde, guardado no mesmo sítio por 30 dias para não perguntar a
   cada pedido. Uma ligação nova com o nome escreve por cima.
   Recebe: env — o ambiente do worker (KV em env.SESSIONS; DISCORD_BOT_TOKEN);
   quem — o id de Discord do dev.
   Devolve: promessa do nome (texto), ou '' quando não se sabe. */
export async function nomeDoDevNoDiscord(env, quem) {
  if (!quem) return '';
  let nome = '';
  try { nome = (await env.SESSIONS.get(chaveNomeDev(quem))) || ''; } catch (e) { nome = ''; }
  if (nome) return nome;
  nome = nomeDoDev(await nomeNoDiscord(env, quem));
  if (nome) {
    try { await env.SESSIONS.put(chaveNomeDev(quem), nome, { expirationTtl: VALIDADE_NOME_BOT }); } catch (e) {}
  }
  return nome;
}

/* A conta do Discord por trás de uma conta de teste: quem pediu a ligação
   do /test (users.test_owner, o id de Discord) e o nome que essa ligação
   trouxe ou, sem ele, o que o bot diz (nomeDoDevNoDiscord). É ela o autor
   dos tickets de QA (rotas/qa.js:autorDaConta), e não a conta de teste, que
   o /test limpar apaga; e é ela que abre o back office do dev
   (discordDaSessaoDeTeste). Uma conta normal não tem. Vive aqui e não no
   rotas/qa.js para as importações irem num sentido só (rotas/qa.js →
   teste.js).
   Recebe: env — o ambiente do worker (D1 em env.DB, KV em env.SESSIONS);
   me — o utilizador com sessão.
   Devolve: promessa de {id, nome} — os dois null numa conta que não é de
   teste; o nome null quando não se soube. */
export async function discordDoAutor(env, me) {
  const r = await env.DB.prepare('SELECT test_owner FROM users WHERE id = ?').bind(me.id).first();
  const id = r && r.test_owner ? String(r.test_owner) : null;
  if (!id) return { id: null, nome: null };
  let nome = null;
  try {
    nome = (await nomeDoDevNoDiscord(env, id)) || null;
  } catch (e) { nome = null; }
  return { id, nome };
}

/* A pessoa do Discord por trás da sessão de teste deste pedido: a conta da
   sessão (auth.js:getSessionUser), que tem de ser de teste (eContaDeTeste),
   e quem pediu a ligação do /test que a criou (discordDoAutor,
   o users.test_owner — que só o rotaTeste escreve, a partir do dono
   assinado na ligação, e a ligação com dono só o bot a dá a quem correu o
   /test e o back office a quem tem a sessão). É o que abre o back office do
   dev em nome dela, pela passagem com um bilhete para o host da equipa
   (equipa.js:entrarPelaSessaoDeTeste).
   Recebe: env — o ambiente do worker (KV SESSIONS, D1 DB); request — o
   pedido, de onde saem os tokens.
   Devolve: promessa de {conta, id, nome} — o id da conta de teste, o id de
   Discord do dono e o nome dele (null quando não se sabe) —, ou de null sem
   sessão, numa conta normal, numa conta de teste sem dono, com um dono que
   não tem a forma de um id de Discord, ou quando a base ou o KV falham. */
export async function discordDaSessaoDeTeste(env, request) {
  try {
    const u = await getSessionUser(env, request);
    if (!u || !eContaDeTeste(u.email)) return null;
    const d = await discordDoAutor(env, u);
    if (!d.id || !/^\d{1,20}$/.test(d.id)) return null;
    return { conta: u.id, id: d.id, nome: d.nome };
  } catch (e) {
    console.error('dono da sessão de teste', e && e.message);
    return null;
  }
}

/* A conta de teste em si: email no subdomínio, palavra-passe impossível,
   termos aceites, e o dono (o dev que a pediu) gravado para o seletor.
   Nasce com o email por confirmar, como uma conta a sério (migração 0027):
   com a origem, manda logo o email «Confirma o teu email», que o
   enviarEmail desvia para o email do dev dono — é assim que o fluxo se
   prova no dev. Um email que não sai fica no console.error.
   Recebe: env — o ambiente do worker (a base D1); quem (opcional) — o id do
   dev dono, para o seletor (fica null quando falta); origem (opcional) — o
   início do endereço da app, onde a ligação de confirmação abre (sem ela
   não se manda; a faixa da app tem o «Reenviar»).
   Devolve: promessa de { id, email } da conta acabada de criar. */
async function criarContaDeTeste(env, quem, origem) {
  const id = newUserId();
  const email = 'teste-' + id.toLowerCase() + DOMINIO_TESTE;
  // sem palavra-passe de todo (como as contas so-Google): o formulario de
  // entrada nunca lhe serve, e o "apagar conta" nao exige o que nao existe
  await env.DB.prepare(
    `INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at, terms_version, terms_at, test_owner)
     VALUES (?, ?, 'Conta de teste', '', '', ?, ?, ?, ?)`
  ).bind(id, email, now(), TERMS_VERSION, now(), quem || null).run();
  if (origem) {
    const { pedirConfirmacao } = await import('./rotas/auth.js');
    const r = await pedirConfirmacao(env, { id, email }, origem);
    if (!r.enviado) console.error('confirmar (conta de teste): email não enviado —', r.motivo);
  }
  return { id, email };
}

// o frasco de ensaio do ícone das páginas do /t/entrar (traço da casa, grelha de 24)
const FRASCO = 'M9 3h6M10 3v6l-5.6 9.4A1.7 1.7 0 0 0 5.9 21h12.2a1.7 1.7 0 0 0 1.5-2.6L14 9V3M7.2 15h9.6';

/* Quem abre esta rota é uma pessoa num browser: os erros são uma página
   que se lê, não um JSON que se decifra. Veste-se como as outras páginas
   públicas do worker (landing.js, legal-vista.js): a marca, a Geist e a
   Bricolage, o fundo #F2F3F6 e um cartão branco, no tema de quem lê. O
   quadrado do ícone diz o peso do erro: cinzento quando a porta não existe
   (produção), âmbar quando é a ligação que está mal, vermelho quando é o
   ambiente que falha.
   Recebe: status — o código HTTP da resposta; titulo — o título, no
   separador e na página; texto — a explicação por baixo (HTML simples).
   O que ela pede ao servidor (o /paginas/teste.css, as duas letras e o
   /icon-192.png) está nas exceções da porta do dev (SEM_SESSAO). No dev
   fechado só a vê quem já traz o passe ou a sessão (recusa); aos outros
   cabe o 404 seco.
   Devolve: uma Response HTML completa, sem cache e fora dos motores de busca. */
function pagina(status, titulo, texto) {
  const tom = status >= 500 ? ' perigo' : status === 404 ? '' : ' aviso';
  return new Response('<!doctype html><html lang="pt-PT"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light dark">' +
    '<meta name="robots" content="noindex,nofollow">' +
    '<title>' + titulo + ' — Rendorium</title>' +
    '<link rel="icon" href="/icon-192.png">' +
    '<link rel="stylesheet" href="/paginas/teste.css">' +
    '</head><body><main class="caixa">' +
    '<div class="marca"><span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">' +
    '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-5h5v5"/></svg></span><span class="nome">Rendorium</span>' +
    '<span class="selo">Entrada de teste</span></div>' +
    '<div class="icone' + tom + '"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + FRASCO + '"/></svg></div>' +
    '<h1>' + titulo + '</h1>' +
    '<p>' + texto + '</p></main></body></html>', {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': CSP_ESTRITA,
    },
  });
}

/* Uma ligação que o /t/entrar não aceita (sem um pedaço, com a assinatura
   errada, expirada, já usada, aberta por um robô de pré-visualizações, ou
   num ambiente sem chave). No dev com a porta fechada, a quem
   não traz o passe do aparelho nem a sessão de uma conta de teste, é o 404
   seco da porta (naoEncontrado): a página dizia que ali há uma entrada de
   teste pelo Discord, e a decisão da porta (2026-10-28) é não dizer nada a
   quem não está identificado. A quem já entrou, e fora do dev fechado, é a
   página que se lê (pagina).
   Recebe: env — o ambiente do worker; request — o pedido (pode faltar);
   status, titulo, texto — os da pagina.
   Devolve: promessa da Response. */
async function recusa(env, request, status, titulo, texto) {
  if (portaFechada(env) && !(request && (await temPasse(env, request) || await temSessaoDeTeste(env, request)))) {
    return naoEncontrado();
  }
  return pagina(status, titulo, texto);
}

/* Os estilos das páginas de erro do /t/entrar, servidos à parte em
   /paginas/teste.css (paginas-recursos.js): a página vai com a CSP_ESTRITA,
   que não aplica estilos escritos dentro do HTML. As letras são as mesmas
   declarações do CSS_LANDING (landing.js) e do CSS_LEGAL (legal-vista.js), e
   um teste confere que as três não divergem; os tokens são os do contrato
   do redesign, com os escuros para quem lê no tema escuro. */
export const CSS_TESTE = `@font-face{font-family:'Geist';src:url(/fonts/geist.woff2) format('woff2');font-weight:100 900;font-style:normal;font-display:swap;
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'Bricolage Grotesque';src:url(/fonts/bricolage-grotesque.woff2) format('woff2');font-weight:200 800;font-style:normal;font-display:swap;
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
:root{color-scheme:light dark;
  --bg:#F2F3F6;--card:#FFFFFF;--chip:#F6F7F9;--ink:#121826;--muted:#4F586B;--line:#E2E5EB;
  --accent:#2952D9;--accent-soft:#E9EEFC;--accent-text:#1D3FB0;
  --warn:#8F5600;--warn-soft:#FFF1D1;--danger:#B42318;--danger-soft:#FDE8E6;
  --marca:#2952D9;--marca-casa:#FFFFFF;
  --inset-top:env(safe-area-inset-top,0px);--inset-bottom:env(safe-area-inset-bottom,0px);
  --inset-left:env(safe-area-inset-left,0px);--inset-right:env(safe-area-inset-right,0px)}
@media(prefers-color-scheme:dark){:root{
  --bg:#0B111E;--card:#141C2C;--chip:#1A2335;--ink:#E9EDF5;--muted:#AEB7C9;--line:#253049;
  --accent:#7C9BFF;--accent-soft:#1E2A4D;--accent-text:#B5C6FF;
  --warn:#F2C25A;--warn-soft:#352A12;--danger:#FF8A80;--danger-soft:#3D1A1A}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;
  padding:calc(24px + var(--inset-top)) calc(16px + var(--inset-right)) calc(24px + var(--inset-bottom)) calc(16px + var(--inset-left));
  background:var(--bg);color:var(--ink);font-family:'Geist',system-ui,-apple-system,'Segoe UI',sans-serif;
  font-size:16px;line-height:1.55;-webkit-font-smoothing:antialiased}
.caixa{width:100%;max-width:440px;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:24px}
.marca{display:flex;align-items:center;gap:10px;margin-bottom:24px}
.nome{font-family:'Bricolage Grotesque','Geist',system-ui,sans-serif;font-weight:650;font-size:19px;letter-spacing:-.02em}
.mark{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:8px;
  background:var(--marca);color:var(--marca-casa)}
.mark svg{display:block;width:60%;height:60%;fill:none;stroke:currentColor;stroke-width:1.8;
  stroke-linecap:round;stroke-linejoin:round}
.selo{margin-left:auto;display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:6px;
  background:var(--accent-soft);color:var(--accent-text);font-size:12px;font-weight:600;white-space:nowrap}
.icone{width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;
  background:var(--chip);color:var(--muted);margin-bottom:14px}
.icone.aviso{background:var(--warn-soft);color:var(--warn)}
.icone.perigo{background:var(--danger-soft);color:var(--danger)}
.icone svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
h1{font-family:'Bricolage Grotesque','Geist',system-ui,sans-serif;font-weight:650;font-size:20px;line-height:1.25;
  letter-spacing:-.015em;margin:0 0 8px;text-wrap:balance}
p{margin:0;color:var(--muted);font-size:15px}
a{color:var(--accent)}
`;

/* A rota /t/entrar: decifra a ligação (ou confere a assinatura, no formato
   de transição: lerLigacao) e a validade, confere que a
   ligação ainda não foi aberta e, conforme as opções da ligação, limpa as
   contas do dono, retoma a mais recente ou cria uma nova — e entra com ela
   (302 para «/?entrou=1» com o cookie de sessão; o token nunca vai no
   endereço). Os erros são páginas legíveis, porque quem abre isto é uma
   pessoa num browser. Fora do ambiente de teste é sempre 404, venha a
   assinatura de onde vier.
   Recebe: c — o contexto do pedido, com env, url e request (as opções vêm
   todas do código c da ligação, ou da query string no formato assinado).
   Devolve: promessa de uma Response — o 302 com cookie de sessão quando tudo
   bate certo, ou uma página de erro (400/403/404/410, 200 à pré-visualização
   e 503 sem chave); com a porta do dev fechada e sem passe nem sessão de
   teste, cada uma delas é o 404 seco (recusa). */
export async function rotaTeste(c) {
  const { env, url } = c;
  // produção nunca cria contas de teste — nem com assinatura boa
  if (!env.ENV_NAME) return pagina(404, 'Não há ambiente de teste aqui', 'Isto é produção. O /test do Discord dá ligações para o ambiente de desenvolvimento.');
  // sem segredo, nenhuma assinatura prova nada: falha alto em vez de aceitar
  if (!temChaveDeTeste(env)) {
    return recusa(env, c.request, 503, 'Ambiente de teste sem chave',
      'Falta a TESTE_CHAVE neste ambiente — sem ela ninguém consegue assinar uma ligação que valha. Adiciona o segredo e corre o deploy do dev.');
  }
  // a pré-visualização de uma ligação não entra, não cria nem limpa nada
  if (eRoboDeLigacoes(c.request)) {
    return recusa(env, c.request, 200, 'Ligação de teste', 'Abre esta ligação num browser para entrares no ambiente de desenvolvimento.');
  }

  const lida = await lerLigacao(env, url);
  if (lida.erro) return recusa(env, c.request, ...lida.erro);
  const { exp, dados, manter, limpar, quem, email: emailDev, nome: nomeDev } = lida.campos;
  if (Number(exp) < now()) {
    return recusa(env, c.request, 410, 'Esta ligação expirou', 'Valem ' + VALIDADE_MIN + ' minutos. Corre /test outra vez e usa a nova.');
  }

  /* Uso único: a ligação passa pelo Discord, por ecrãs partilhados e pelo
     histórico do browser, e cada abertura criava mais uma sessão de 30 dias
     e mais um passe do aparelho. A primeira abertura marca-a no KV (pelo
     hash do código, que o IV faz único por ligação — ou da assinatura, no
     formato assinado) até ao fim da validade, e as seguintes são recusadas
     — com a porta do dev fechada, o 404 seco das outras recusas (recusa).
     Marca-se antes de criar o que quer que seja, para a janela entre duas
     aberturas quase juntas ser a mais curta possível (o KV não tem escrita
     condicional). */
  const usada = chaveLigacaoUsada(await sha256hex(lida.marca));
  if (await env.SESSIONS.get(usada)) {
    return recusa(env, c.request, 410, 'Esta ligação já foi usada',
      'Cada ligação abre uma vez. Corre /test outra vez e usa a nova.');
  }
  await env.SESSIONS.put(usada, '1', { expirationTtl: Math.max(60, Math.ceil((Number(exp) - now()) / 1000)) });

  // o email do dev, se veio, fica no KV DESTE ambiente: o /test corre na
  // produção, mas o correio das contas de teste decide-se aqui
  if (quem && emailDev) {
    try { await env.SESSIONS.put(chaveEmailDev(quem), emailDev); } catch (e) {}
  }
  // e o nome dele no Discord, que os tickets de QA das contas dele levam como autor
  if (quem && nomeDev) {
    try { await env.SESSIONS.put(chaveNomeDev(quem), nomeDev); } catch (e) {}
  }

  /* limpar é a única coisa que apaga — e é por dono: cada dev limpa as SUAS
     contas (e as órfãs de ligações antigas); as dos outros ficam de pé */
  let velhas = [];
  if (limpar === '1') {
    velhas = (await env.DB.prepare(
      "SELECT id FROM users WHERE email LIKE '%' || ? AND deleted_at IS NULL AND (test_owner IS NULL OR test_owner = ?)"
    ).bind(DOMINIO_TESTE, quem).all()).results || [];
    for (const v of velhas) {
      try { await purgeAccount(env, v.id); } catch (e) { /* uma teimosa não trava a nova */ }
    }
  }

  /* por omissão RETOMA-SE: a conta mais recente do dono, com os dados
     intactos de um dia para o outro. Cria-se de novo quando não há nenhuma,
     quando se limpou, ou quando se pediu uma extra (manter). */
  let conta = null, retomada = false;
  if (manter !== '1' && limpar !== '1') {
    const dona = await env.DB.prepare(
      "SELECT id, sess_epoch FROM users WHERE email LIKE '%' || ? AND deleted_at IS NULL AND " +
      (quem ? 'test_owner = ?' : 'test_owner IS NULL') + ' ORDER BY created_at DESC LIMIT 1'
    ).bind(...(quem ? [DOMINIO_TESTE, quem] : [DOMINIO_TESTE])).first();
    if (dona) { conta = dona; retomada = true; }
    else if (quem) {
      /* adoção: as contas de antes do dono existir são órfãs — em vez de se
         criar outra ao lado, a mais recente passa a ser deste dev, com os
         dados que lá estão. É o que faz o seletor aparecer a quem vinha
         das ligações antigas. */
      const orfa = await env.DB.prepare(
        "SELECT id, sess_epoch FROM users WHERE email LIKE '%' || ? AND deleted_at IS NULL AND test_owner IS NULL ORDER BY created_at DESC LIMIT 1"
      ).bind(DOMINIO_TESTE).first();
      if (orfa) {
        await env.DB.prepare('UPDATE users SET test_owner = ? WHERE id = ?').bind(quem, orfa.id).run();
        conta = orfa;
        retomada = true;
      }
    }
  }
  if (!conta) conta = Object.assign({ sess_epoch: 0 }, await criarContaDeTeste(env, quem, url.origin));

  const token = await createSession(env, conta.id, conta.sess_epoch || 0, agenteDe(c.request));
  await largarSessoesDoBrowser(env, c.request, token);
  // o aparelho que disse sim ao rasto liga-se a esta conta, como numa entrada (nunca lança)
  await ligarAoEntrar(env, c.request, conta.id);
  await auditar(env, { discordId: quem || 'sistema', nome: '/test', papeis: ['bot'] },
    'teste.sessao', conta.id,
    retomada ? 'conta retomada, dados intactos'
      : (limpar === '1' ? 'conta lavada · apagadas ' + velhas.length + ' anteriores'
        : manter === '1' ? 'conta extra (as outras ficam)' : 'primeira conta deste dono') +
        (dados === '1' ? ' · com dados de exemplo' : ''));

  /* O token da sessão vai só no cookie, nunca no endereço (ficava no
     histórico do browser antes de a app o tirar): a app vê a marca
     «entrou=1» e entra com o cookie (entrada.js:entrarPelaLigacao). A dos
     dados de exemplo vai ao lado, sem segredo nenhum. */
  const comExemplo = !retomada && dados === '1';
  const cabecalhos = new Headers({
    Location: '/?entrou=1' + (comExemplo ? '&exemplo=1' : ''),
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  });
  cabecalhos.append('Set-Cookie', sessionCookie(token));
  /* e o passe do aparelho (passeNovo), só onde a porta está fechada:
     este aparelho continua a ver o dev 30 dias, mesmo depois de «Sair». Só
     nasce aqui, depois da assinatura e da validade da ligação conferidas. */
  if (portaFechada(env)) {
    const passe = await passeNovo(segredoDoTeste(env));
    if (passe) cabecalhos.append('Set-Cookie', passeCookie(passe));
  }
  return new Response(null, { status: 302, headers: cabecalhos });
}

/* Depois de se apagar uma conta de teste, a sessão seguinte: a irmã mais
   recente do mesmo dono — ou, se não sobrar nenhuma, uma acabada de criar.
   Quem testa o "apagar conta" não pode aterrar no ecrã de login de um
   ambiente onde nem sequer há formulário que lhe valha.
   Recebe: env — o ambiente do worker; dono — o id do dev cujas contas se
   procuram; agente (opcional) — o browser de quem apagou (agenteDe), para a
   sessão nova levar o mesmo.
   Devolve: promessa de { id, email, name, token } — a conta seguinte, já com
   sessão criada. */
export async function proximaContaDeTeste(env, dono, agente) {
  let conta = await env.DB.prepare(
    "SELECT id, email, name, sess_epoch FROM users WHERE test_owner = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1"
  ).bind(dono).first();
  if (!conta) {
    const nova = await criarContaDeTeste(env, dono);
    conta = { id: nova.id, email: nova.email, name: 'Conta de teste', sess_epoch: 0 };
  }
  const token = await createSession(env, conta.id, conta.sess_epoch || 0, agente || '');
  return { id: conta.id, email: conta.email, name: conta.name || 'Conta de teste', token };
}

/* -------- o seletor de contas do ambiente de dev ------------------------
   Três rotas com sessão, só fora de produção e só para contas de teste COM
   dono: listar as contas do mesmo dev, trocar para uma delas e criar uma
   extra. O email por confirmar da conta da sessão não é daqui: é um modelo
   de dados do Lab (emailPorConfirmar). A afinidade é o test_owner — cada dev vê e toca só nas suas.
   Recebe: c — o contexto do pedido, com env, request, path, method, me e os
   ajudantes json/err/body.
   Devolve: promessa de uma Response JSON (ou de erro) nas rotas /api/teste/*,
   ou de null quando o caminho não é destas rotas. */
export async function rotasContasDeTeste(c) {
  const { env, request, path, method, me, json, err, body } = c;
  if (!path.startsWith('/api/teste/')) return null;
  if (!env.ENV_NAME) return err(404, 'Não há ambiente de teste aqui.');
  if (!eContaDeTeste(me.email)) return err(403, 'Só para contas de teste.');
  const eu = await env.DB.prepare('SELECT test_owner FROM users WHERE id = ?').bind(me.id).first();
  const dono = eu && eu.test_owner;
  if (!dono) return err(403, 'Esta conta de teste não tem dono registado — pede uma ligação nova com /test.');

  if (path === '/api/teste/contas' && method === 'GET') {
    const rows = (await env.DB.prepare(
      'SELECT id, email FROM users WHERE test_owner = ? AND deleted_at IS NULL ORDER BY created_at'
    ).bind(dono).all()).results;
    return json({ contas: rows.map((r) => ({ id: r.id, email: r.email, atual: r.id === me.id })) });
  }

  if (path === '/api/teste/trocar' && method === 'POST') {
    const b = await body(request);
    const alvo = await env.DB.prepare(
      'SELECT id, email, name, sess_epoch FROM users WHERE id = ? AND test_owner = ? AND deleted_at IS NULL'
    ).bind(String((b && b.para) || ''), dono).first();
    if (!alvo) return err(404, 'Essa conta não é tua ou já não existe.');
    const token = await createSession(env, alvo.id, alvo.sess_epoch || 0, agenteDe(request));
    await largarSessoesDoBrowser(env, request, token);
    return json({ token, id: alvo.id, email: alvo.email, name: alvo.name }, 200, {
      'Set-Cookie': sessionCookie(token),
    });
  }

  if (path === '/api/teste/nova' && method === 'POST') {
    const conta = await criarContaDeTeste(env, dono, new URL(request.url).origin);
    const token = await createSession(env, conta.id, 0, agenteDe(request));
    await largarSessoesDoBrowser(env, request, token);
    await auditar(env, { discordId: dono, nome: 'seletor de teste', papeis: ['dev'] },
      'teste.sessao', conta.id, 'conta extra pelo seletor');
    return json({ token, id: conta.id, email: conta.email, name: 'Conta de teste' }, 200, {
      'Set-Cookie': sessionCookie(token),
    });
  }

  return null;
}

// Os dias que o «Email por confirmar» de um cenário pode recuar a criação da
// conta, no máximo. Com mais de 7 (rotas/auth.js:GRACA_EMAIL_MS) o portão já
// fechou; com menos, a conta fica na faixa dos 7 dias.
export const TETO_DIAS_EMAIL = 30;

/* O «Email por confirmar» do Lab, que um cenário dos modelos de dados pede
   (web/app/modelos-cenarios.js, o conta.emailPorConfirmarHa; o «Usar» é o
   rotas/modelos.js:usarModelo): para testar no dev o ecrã «Confirma o teu
   email» sem esperar 7 dias nem mexer na base (KAN-537). Na conta de teste da
   sessão, e só nela, recua o created_at os dias pedidos e apaga o
   email_verified_at, que é o que o rotas/auth.js:estadoDoEmail lê; o portão
   (api.js:portaoDoEmail) fecha no pedido seguinte. Com uma palavra-passe, a
   conta fica com ela (auth.js:palavraNova, com o weakPassword de sempre):
   quem a escreveu conhece-a, e o «Mudar a palavra-passe» do ecrã aparece
   (rotas/conta.js:pedePalavraPasse). Sem ela, a palavra-passe da conta fica
   como estava. A palavra-passe chega no pedido do «Usar» e só vai para o
   hash da conta: o modelo não a guarda. As sessões não caem: quem testa
   continua na conta, já no portão.
   Não escreve nada: devolve as instruções, que o usar junta ao lote que
   troca os dados (uma transação só), e a auditoria, para depois do lote.
   As portas: fora de produção (404), numa conta de teste (403) com dono
   (403, como o seletor), e um pedido que se confere (400).
   Recebe: env — o ambiente do worker (DB, ENV_NAME, PASS_PEPPER); conta — a
   conta da sessão ({id, email}); pedido — o que o cenário pede
   ({emailPorConfirmarHa, palavra?}).
   Devolve: promessa de {passos, depois} (as instruções preparadas e a função
   que escreve a auditoria), ou de {status, erro} quando recusa. */
export async function emailPorConfirmar(env, conta, pedido) {
  if (!env.ENV_NAME || env.ENV_NAME === 'producao') return { status: 404, erro: 'Não há ambiente de teste aqui.' };
  if (!conta || !eContaDeTeste(conta.email)) return { status: 403, erro: 'Só se muda o estado de uma conta de teste.' };
  const eu = await env.DB.prepare('SELECT test_owner FROM users WHERE id = ?').bind(conta.id).first();
  const dono = eu && eu.test_owner;
  if (!dono) return { status: 403, erro: 'Esta conta de teste não tem dono registado: pede uma ligação nova com /test.' };
  if (!pedido || typeof pedido !== 'object' || Array.isArray(pedido)) return { status: 400, erro: 'O estado da conta vem num objeto.' };
  const dias = pedido.emailPorConfirmarHa;
  if (!Number.isInteger(dias) || dias < 0 || dias > TETO_DIAS_EMAIL) {
    return { status: 400, erro: 'O email fica por confirmar de 0 a ' + TETO_DIAS_EMAIL + ' dias.' };
  }
  if (pedido.palavra != null && typeof pedido.palavra !== 'string') return { status: 400, erro: 'A palavra-passe vem num texto.' };
  const palavra = pedido.palavra || '';
  if (palavra && weakPassword(palavra)) {
    return { status: 400, erro: 'A palavra-passe precisa de pelo menos 8 caracteres, com maiúsculas, minúsculas, números e um símbolo.' };
  }
  const criada = now() - dias * 86400 * 1000;
  let passo;
  if (palavra) {
    const { hash, salt, v } = await palavraNova(env, palavra);
    passo = env.DB.prepare(
      'UPDATE users SET created_at = ?, email_verified_at = NULL, pass_hash = ?, pass_salt = ?, pass_v = ? WHERE id = ?'
    ).bind(criada, hash, salt, v, conta.id);
  } else {
    passo = env.DB.prepare('UPDATE users SET created_at = ?, email_verified_at = NULL WHERE id = ?').bind(criada, conta.id);
  }
  const nota = 'email por confirmar há ' + dias + (dias === 1 ? ' dia' : ' dias') + (palavra ? ', com palavra-passe' : '');
  return {
    passos: [passo],
    depois: () => auditar(env, { discordId: dono, nome: 'Lab', papeis: ['dev'] }, 'teste.email', conta.id, nota),
  };
}

/* -------- o passe do aparelho no dev (KAN-189) --------------------------
   A porta do dev (teste.js:portaDoDev) só abre a quem traz a sessão de uma
   conta de teste, a de uma ligação do /test. Quem testa a APK de dev precisa
   de mais: sair («Sair») e voltar a entrar, com o Google ou com uma conta
   dele, sem nova ligação. Por isso o /t/entrar bem-sucedido deixa também um
   passe do aparelho: um cookie de 30 dias que abre a porta, com ou sem
   sessão, e que o «Sair» não apaga (só apaga o gi_session).

   O passe é ASSINADO, não guardado: «<validade>.<acaso>.<HMAC>», com a chave
   das ligações do /test (a TESTE_CHAVE) derivada para este uso só (o prefixo
   «passe-dev:» na chave), para uma assinatura de ligação nunca servir de
   passe nem o contrário. Não vive no KV nem na D1 porque a porta confere-o
   em cada ficheiro de cada carregamento (perto de cem): um HMAC na memória
   custa microssegundos, uma leitura do KV não; e não precisa de migração.
   O preço é não se poder tirar um passe a um aparelho só: rodar a
   TESTE_CHAVE tira-os a todos (e as ligações do /test por usar, que valem
   10 minutos). Quem o leva não o lê (HttpOnly) nem o forja (sem a chave, o
   HMAC não bate), e um passe expirado não passa, mesmo que o browser o
   guarde para lá da validade.

   Estas peças não sabem de ambientes: quem decide se o passe nasce e se
   conta (só no dev com a porta fechada, portaFechada) é o rotaTeste e o
   portaDoDev. */

// o nome do cookie e quanto vale (30 dias, em ms e em segundos para o Max-Age)
export const PASSE_COOKIE = 'gi_passe_dev';
export const PASSE_VALIDADE = 30 * 24 * 3600 * 1000;
const PASSE_MAX_AGE = PASSE_VALIDADE / 1000;
// «<validade em ms>.<16 bytes ao acaso em hex>.<HMAC-SHA256 em hex>»
const PASSE_RE = /^(\d{12,16})\.([a-f0-9]{32})\.([a-f0-9]{64})$/;
const enc = new TextEncoder();

/* A chave HMAC dos passes, derivada do segredo das ligações do /test.
   Recebe: segredo — o texto do segredo (TESTE_CHAVE, ou o token do bot).
   Devolve: promessa de uma CryptoKey HMAC-SHA256 que assina e verifica. */
async function chaveDoPasse(segredo) {
  return crypto.subtle.importKey('raw', enc.encode('passe-dev:' + segredo),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

/* Bytes em hexadecimal.
   Recebe: b — um ArrayBuffer ou Uint8Array.
   Devolve: o texto. */
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/* Um passe novo, válido por PASSE_VALIDADE a partir de agora.
   Recebe: segredo — o segredo das ligações do /test; agora (opcional) — ms
   de época (now() por omissão).
   Devolve: promessa do passe (texto), ou de null sem segredo. */
export async function passeNovo(segredo, agora) {
  if (!segredo) return null;
  const exp = String((agora == null ? now() : agora) + PASSE_VALIDADE);
  const acaso = hex(crypto.getRandomValues(new Uint8Array(16)));
  const sig = await crypto.subtle.sign('HMAC', await chaveDoPasse(segredo), enc.encode(exp + '.' + acaso));
  return exp + '.' + acaso + '.' + hex(sig);
}

/* O passe vale? A forma certa, a assinatura desta chave (verificada pelo
   crypto.subtle.verify, que compara em tempo constante) e a validade por
   passar. Nunca lança: um passe estragado, ou um erro a verificar, é um não.
   Recebe: segredo — o segredo das ligações do /test; passe — o texto do
   cookie (ou null); agora (opcional) — ms de época.
   Devolve: promessa de true/false. */
export async function passeValido(segredo, passe, agora) {
  const m = PASSE_RE.exec(String(passe || ''));
  if (!segredo || !m) return false;
  if (Number(m[1]) <= (agora == null ? now() : agora)) return false;
  try {
    const sig = new Uint8Array(m[3].match(/../g).map((h) => parseInt(h, 16)));
    return await crypto.subtle.verify('HMAC', await chaveDoPasse(segredo), sig, enc.encode(m[1] + '.' + m[2]));
  } catch (e) {
    return false;
  }
}

/* O passe que o pedido traz no cookie, ou null. Só o cookie: o passe nunca
   vem num endereço nem num cabeçalho que uma página possa escrever.
   Recebe: request — o pedido.
   Devolve: o texto do passe, ou null. */
export function passeDoPedido(request) {
  const cookies = (request && request.headers && request.headers.get('Cookie')) || '';
  const m = cookies.match(/(?:^|;\s*)gi_passe_dev=([^;\s]+)/);
  return m && PASSE_RE.test(m[1]) ? m[1] : null;
}

/* O Set-Cookie do passe: HttpOnly (a página não o lê), Secure, SameSite=Lax
   (vai na navegação de topo, como o da sessão), em todo o domínio, por
   PASSE_VALIDADE.
   Recebe: passe — o texto.
   Devolve: o valor do cabeçalho. */
export function passeCookie(passe) {
  return PASSE_COOKIE + '=' + passe + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + PASSE_MAX_AGE;
}

/* -------- a porta do dev.rendorium.com ----------------------------------
   Decisão do Martinho (2026-10-28): o ambiente de desenvolvimento só se abre
   a quem entrou por uma ligação do /test no Discord — «assim sei que só quem
   está identificado tem acesso». Lá dentro, um pedido sem a sessão de uma
   conta de teste (eContaDeTeste, o email @teste.rendorium.com),
   venha a sessão do cookie ou do Bearer, recebe um 404 seco: sem marca, sem
   dizer que é o ambiente de testes, sem cache. Uma conta normal do dev conta
   como sem sessão — a entrada e o criar conta deixam de existir lá, a não
   ser para o aparelho que traz o passe (mais abaixo).

   Passam sem sessão só:
   · a própria ligação (GET /t/entrar), que é o que cria a sessão;
   · as interações do bot do Discord (POST /api/discord), que se provam pela
     assinatura Ed25519;
   · o back office (/equipa, /equipa/…, /api/equipa/…): no dev.rendorium.com
     só para a porta da equipa o mandar para o equipa-dev.rendorium.com
     (equipa.js:portaDaEquipa, KAN-467) — com a sessão de teste de quem tem
     cargo, por um bilhete (equipa.js:entrarPelaSessaoDeTeste). No host da
     equipa a porta do dev nem se pergunta (index.js): lá só há back office;
   · o que as páginas de erro do /t/entrar pedem (o CSS, as duas letras e o
     ícone) — o back office pede o CSS dele debaixo de /equipa/;
   · o /versao.json, que o deploy lê para confirmar a publicação
     (scripts/entrega.js). Diz a versão e a data, e nada de quem é;
   · o /.well-known/assetlinks.json (assetLinksDoDev, abaixo), que o Android
     lê sem cookies para deixar a APK de dev abrir as ligações do /test. Diz o
     pacote e a impressão do certificado, que já são públicos no APK;
   · a página do browser da entrada com o Google na APK (/entrar/google, o
     script dela, o /estilos.css que ela veste, o /api/auth/config de onde
     tira o client id — sem sessão, só o client id, sem o ambiente
     (configDaPorta) — e o POST /api/auth/google/app onde grava a entrada): é a
     queda da escolha nativa, e o separador do browser não leva os cookies da
     WebView. Nada disto abre a app nem dá sessão: o gravar só guarda a
     entrada com o desafio, e a troca pela sessão (/api/auth/google/app/trocar)
     fica atrás da porta, feita pela app, que traz o passe;
   · a ligação do calendário do telemóvel (GET e HEAD de
     /api/calendario/<64 hex minúsculos>/tarefas.ics, o padrão exato de
     rotas/calendario.js:CAMINHO_RE, KAN-227): quem a lê é a app de
     calendário, o browser de fora para onde a APK manda os endereços ou os
     servidores do Google Calendar, e nenhum leva cookies. A rota confere o
     segredo pelo hash, dá o mesmo 404 a um segredo errado e tem os limites
     por IP e por conta; outro método, outro sufixo ou outro segredo que não
     64 hex minúsculos continuam com o 404 da porta.

   E passa também, a tudo, quem traz o passe do aparelho (passeValido, acima),
   com a sessão de uma conta de teste, de uma conta normal ou sem sessão
   nenhuma: o cookie de 30 dias que o /t/entrar deixa ao lado da sessão, para
   quem testa a APK de dev poder sair e voltar a entrar (com o Google, ou com
   uma conta só do dev) sem uma ligação nova (decisão do Martinho,
   2026-12-02). O «Sair» apaga a sessão e deixa o passe.

   Fecha-se só com ENV_NAME 'dev' E a PORTA_DEV a 'fechada' (as duas no
   [env.dev.vars] do wrangler.toml): a produção não tem ENV_NAME, o percurso
   corre com ENV_NAME 'percurso' e precisa de criar contas pela entrada, e os
   testes que montam o worker com ENV_NAME 'dev' (a identidade de dev) não
   trazem a variável. Uma PORTA_DEV posta por engano na produção não fecha
   nada — falta-lhe o ENV_NAME.

   Para fechar os ficheiros da app também, eles têm de passar pelo worker: o
   run_worker_first do [env.dev.assets] apanha todos os de web/ (um teste
   confere-o contra a pasta). Cada pedido custa então uma invocação do worker
   e, com sessão, uma leitura do KV e uma da D1 — a conferência fica lembrada
   uns segundos por isolado (LEMBRAR_MS), para um carregamento da app (perto
   de cem ficheiros) não pagar uma leitura por ficheiro. */

// o corpo do 404: curto e sem nada de quem responde
const CORPO_404 = 'Não encontrado';

// os caminhos exatos que passam sem sessão, e com que métodos
const SEM_SESSAO = {
  '/t/entrar': ['GET'],
  '/api/discord': ['POST'],
  '/versao.json': ['GET', 'HEAD'],
  '/paginas/teste.css': ['GET', 'HEAD'],
  '/fonts/geist.woff2': ['GET', 'HEAD'],
  '/fonts/bricolage-grotesque.woff2': ['GET', 'HEAD'],
  '/icon-192.png': ['GET', 'HEAD'],
  '/.well-known/assetlinks.json': ['GET', 'HEAD'],
  // a página do browser da entrada com o Google na APK, e o que ela pede
  '/entrar/google': ['GET', 'HEAD'],
  '/entrar/google.js': ['GET', 'HEAD'],
  '/estilos.css': ['GET', 'HEAD'],
  '/api/auth/config': ['GET'],
  '/api/auth/google/app': ['POST'],
  /* o servidor MCP (mcp.js), para se provar com o Claude e o ChatGPT reais
     antes da produção: só as calculadoras, que já são públicas nos guias
     (decisão 9 do KAN-214). O GET e o DELETE chegam lá para o 405 do protocolo */
  '/mcp': ['POST', 'GET', 'DELETE'],
  /* a página do bilhete da vista só de leitura da equipa (leitura.js,
     KAN-527), o CSS dela e o «Sair» (que só fecha e apaga o cookie de
     leitura): quem é da equipa pode não ter sessão de teste neste host, e o
     bilhete é o segredo que se tem de ter */
  '/leitura/entrar': ['GET', 'HEAD', 'POST'],
  '/paginas/leitura.css': ['GET', 'HEAD'],
  '/api/leitura/sair': ['POST'],
};

/* Quanto tempo uma conferência de sessão fica lembrada, e quantas no máximo.
   Uma sessão terminada pode ainda abrir os ficheiros estáticos durante este
   tempo, no mesmo isolado; a API não, que confere a sessão por sua conta
   (api.js) e responde 401. */
const LEMBRAR_MS = 30000;
const LEMBRAR_MAX = 500;
const lembradas = new WeakMap();   // env → Map(tokens → {teste, ate})

/* O caminho passa sem sessão? É uma das exceções da porta (o back office por
   inteiro, a ligação do calendário do telemóvel em GET e HEAD, ou um dos
   caminhos exatos de SEM_SESSAO com o método certo).
   Recebe: caminho — o pathname do pedido (já normalizado pelo URL);
   metodo — o método HTTP.
   Devolve: true/false. */
export function passaSemSessao(caminho, metodo) {
  if (caminho === '/equipa' || caminho.startsWith('/equipa/') || caminho.startsWith('/api/equipa/')) return true;
  if ((metodo === 'GET' || metodo === 'HEAD') && CAMINHO_DO_CALENDARIO.test(caminho)) return true;
  const metodos = Object.prototype.hasOwnProperty.call(SEM_SESSAO, caminho) ? SEM_SESSAO[caminho] : null;
  return !!metodos && metodos.indexOf(metodo) > -1;
}

/* A regra inteira, sem rede nem base: o pedido passa a porta?
   Recebe: o — {caminho, metodo, envName (o ENV_NAME), porta (a PORTA_DEV),
   sessaoDeTeste (true quando o pedido traz a sessão de uma conta de teste),
   passe (true quando traz um passe do aparelho válido), leitura (true
   quando traz uma vista só de leitura da equipa em curso, temLeituraNaPorta)}.
   Devolve: true quando passa; false quando leva o 404. */
export function passaNaPorta(o) {
  if (o.envName !== 'dev' || o.porta !== 'fechada') return true;
  if (o.sessaoDeTeste || o.passe || o.leitura) return true;
  return passaSemSessao(o.caminho, o.metodo);
}

/* A porta está fechada neste ambiente? O dev publicado: ENV_NAME 'dev' e a
   PORTA_DEV a 'fechada' (as duas no [env.dev.vars] do wrangler.toml).
   Recebe: env — o ambiente do worker.
   Devolve: true/false. */
export function portaFechada(env) {
  return !!env && env.ENV_NAME === 'dev' && env.PORTA_DEV === 'fechada';
}

/* O pedido traz um passe do aparelho que vale (passeValido)?
   Recebe: env — o ambiente do worker (o segredo do /test); request — o pedido.
   Devolve: promessa de true/false (nunca lança). */
export async function temPasse(env, request) {
  const passe = passeDoPedido(request);
  return !!passe && passeValido(segredoDoTeste(env), passe);
}

/* O 404 seco da porta. Sem cache em lado nenhum: um 404 guardado pelo
   caminho servia-se depois a quem tem sessão.
   Devolve: a Response (ainda por vestir com o harden do index.js). */
export function naoEncontrado() {
  return new Response(CORPO_404, {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/* O pedido traz a sessão de uma conta de teste? A mesma conta que a API
   encontraria (auth.js:getSessionUser: o Bearer e, se já não servir, o
   cookie), e é de teste pelo email. Lembrada LEMBRAR_MS por isolado; uma
   falha do KV ou da D1 conta como sem sessão — a porta fecha-se, não abre.
   Recebe: env — o ambiente do worker; request — o pedido.
   Devolve: promessa de true/false. */
export async function temSessaoDeTeste(env, request) {
  const tokens = tokensDoPedido(request);
  if (!tokens.length) return false;
  const chave = tokens.join(' ');
  let memoria = lembradas.get(env);
  if (!memoria) { memoria = new Map(); lembradas.set(env, memoria); }
  const agora = Date.now();
  const lembrada = memoria.get(chave);
  if (lembrada && lembrada.ate > agora) return lembrada.teste;
  let teste = false;
  try {
    const u = await getSessionUser(env, request);
    teste = !!u && eContaDeTeste(u.email);
  } catch (e) {
    console.error('porta do dev', e && e.message);
    return false;   // sem lembrar: a próxima volta a tentar
  }
  if (memoria.size >= LEMBRAR_MAX) memoria.clear();
  memoria.set(chave, { teste, ate: agora + LEMBRAR_MS });
  return teste;
}

/* O /api/auth/config passa a porta sem sessão: a APK e a página do browser
   da entrada com o Google (/entrar/google) tiram de lá o client id. Mas a
   resposta inteira (rotas/auth.js) diz também o ambiente («"ambiente":
   "dev"»), e a porta não diz a quem não está identificado que ali há um
   ambiente de testes. Por isso, no dev fechado, quem não traz o passe do
   aparelho nem a sessão de uma conta de teste recebe a resposta daqui, só
   com o client id; quem os traz segue para a rota, com o ambiente (é dele
   que a app tira o CW.ambiente e a entrada pela ligação decide). */
const CONFIG_DA_ENTRADA = '/api/auth/config';

/* A resposta da porta ao GET /api/auth/config no dev fechado (CONFIG_DA_ENTRADA).
   Recebe: env — o ambiente do worker; request — o pedido.
   Devolve: promessa de null (traz o passe ou a sessão de teste: segue para a
   rota) ou da Response JSON { google } sem cache. */
async function configDaPorta(env, request) {
  if (await temPasse(env, request) || await temSessaoDeTeste(env, request)) return null;
  return new Response(JSON.stringify({ google: env.GOOGLE_CLIENT_ID || null }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/* A porta à entrada do fetch: null quando o pedido segue (fora do dev
   fechado, numa exceção, com o passe do aparelho ou com sessão de teste), ou
   o 404 seco. O passe confere-se antes da sessão: é um HMAC na memória, e a
   sessão custa o KV e a D1.
   Recebe: env — o ambiente do worker; request — o pedido; url — o URL dele.
   Devolve: promessa de null, da Response do 404, ou da do /api/auth/config
   sem o ambiente (configDaPorta). */
export async function portaDoDev(env, request, url) {
  if (url.pathname === CONFIG_DA_ENTRADA && request.method === 'GET' && portaFechada(env)) return configDaPorta(env, request);
  const o = { caminho: url.pathname, metodo: request.method, envName: env.ENV_NAME, porta: env.PORTA_DEV, sessaoDeTeste: false, passe: false };
  if (passaNaPorta(o)) return null;
  o.passe = await temPasse(env, request);
  if (passaNaPorta(o)) return null;
  o.sessaoDeTeste = await temSessaoDeTeste(env, request);
  if (passaNaPorta(o)) return null;
  o.leitura = await temLeituraNaPorta(env, request, url);
  return passaNaPorta(o) ? null : naoEncontrado();
}

/* A vista só de leitura da equipa (lib/sessao-leitura.js:leituraNaPorta, KAN-527): quem
   é da equipa abre a conta no host da app só com o bilhete, sem sessão de
   teste. Com um cookie de leitura em curso passam as páginas e os ficheiros,
   e a API só com o cabeçalho certo (onde a identidade é só a da leitura). A
   conferência fica lembrada LEMBRAR_MS por isolado, como a da sessão de
   teste: um carregamento da app são perto de cem ficheiros.
   Recebe: env; request; url.
   Devolve: promessa de true/false (nunca lança). */
async function temLeituraNaPorta(env, request, url) {
  const m = /(?:^|;\s*)__Host-gi_leitura=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('Cookie') || '');
  if (!m) return false;
  const api = url.pathname.startsWith('/api/');
  const chave = 'leitura ' + m[1] + (api ? ' ' + (request.headers.get('X-Rendorium-Leitura') || '') : '');
  let memoria = lembradas.get(env);
  if (!memoria) { memoria = new Map(); lembradas.set(env, memoria); }
  const agora = Date.now();
  const lembrada = memoria.get(chave);
  if (lembrada && lembrada.ate > agora) return lembrada.teste;
  const { leituraNaPorta } = await import('./lib/sessao-leitura.js');
  const sim = await leituraNaPorta(env, request, url);
  if (memoria.size >= LEMBRAR_MAX) memoria.clear();
  memoria.set(chave, { teste: sim, ate: agora + LEMBRAR_MS });
  return sim;
}

/* -------- o assetlinks.json do dev --------------------------------------
   A APK de dev (pt.gestorimobiliario.app.dev) declara as ligações
   https://dev.rendorium.com/t/entrar com android:autoVerify: o Android 12+
   só as abre direto na app depois de ler, sem cookies, o
   /.well-known/assetlinks.json deste domínio e encontrar lá o pacote e a
   impressão SHA-256 do certificado que assina o APK. Quem a escreve é o
   deploy do dev (passo «Escrever o assetlinks do APK de dev», no
   deploy.yml), que a tira do APK acabado de compilar e a põe em
   web/assetlinks-dev.json — fora do git, e fora de uma pasta com ponto, que
   os assets podem não servir. Daqui sai esse ficheiro, no caminho que o
   Android pede.

   Só no dev (ENV_NAME 'dev'), e com a porta fechada ou aberta. Na produção
   o caminho segue para os assets como sempre; o /assetlinks-dev.json em si
   continua atrás da porta. Sem o ficheiro (antes do primeiro deploy, ou com
   o keytool a falhar) é o 404 seco, sem cache: o Android guarda o
   resultado da verificação, e um 404 guardado pelo caminho tapava o ficheiro
   quando ele chegasse. Com ele, cinco minutos: uma impressão nova (a chave
   de dev a substituir a de produção) chega depressa. */
const ASSETLINKS = '/.well-known/assetlinks.json';
const ASSETLINKS_DEV = '/assetlinks-dev.json';

/* A rota do /.well-known/assetlinks.json no dev, depois da porta (que o
   deixa passar sem sessão, SEM_SESSAO).
   Recebe: env — o ambiente do worker; request — o pedido; url — o URL dele.
   Devolve: promessa de null (não é este pedido: outro caminho, outro
   método ou fora do dev) ou da Response — 200 application/json com o corpo
   do ASSETS /assetlinks-dev.json, ou o 404 seco. */
export async function assetLinksDoDev(env, request, url) {
  if (env.ENV_NAME !== 'dev' || url.pathname !== ASSETLINKS) return null;
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  let r = null;
  try {
    // um pedido novo, sem os cabeçalhos condicionais: um 304 dos assets não serve ao Android
    r = await env.ASSETS.fetch(new Request(new URL(ASSETLINKS_DEV, url), { method: request.method }));
  } catch (e) {
    console.error('assetlinks do dev', e && e.message);
  }
  if (!r || r.status !== 200) return naoEncontrado();
  return new Response(request.method === 'HEAD' ? null : r.body, {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
  });
}
