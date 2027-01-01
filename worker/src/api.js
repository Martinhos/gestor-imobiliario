// API REST do Rendorium.
//
// Modelo de dados: cada utilizador é dono das suas casas; os registos
// (inquilinos, contratos, movimentos, ...) pertencem a uma casa. Um utilizador
// pode ligar-se a outro através do id curto e, dentro dessa conexão, cada um
// escolhe que casas partilha. Casas partilhadas são visíveis e editáveis pelo
// outro utilizador; apagar a casa ou gerir a partilha é só do dono. Além dos
// comproprietários há colaboradores: pessoas com um cargo (lista de
// permissões) numa lista de casas do dono, que veem e fazem só o que o cargo
// deixa e nunca entram nas quotas (rotas/colaboradores.js). E há grupos
// partilhados: um conjunto de casas com membros, em que cada membro é
// comproprietário de todas as casas do grupo (rotas/grupos.js). O criador
// de uma casa pode transferi-la a um proprietário ligado a si, que aceita ou
// recusa (rotas/casas.js:rotasTransferencias).
//
// Este ficheiro é só o encaminhador: monta o contexto, corre as rotas por
// ordem e devolve a primeira resposta. Cada área vive no seu módulo, em
// rotas/, e os ajudantes partilhados em lib/.

import { getSessionUser, renovarSessao, tokensDoPedido } from './auth.js';
import { foraDaLeitura } from './lib/sessao-leitura.js';
import { json, err, body, CATEGORIAS, TERMS_VERSION } from './lib/http.js';
import { temDeAceitar } from './lib/termos.js';
import { recordReport } from './lib/relatos.js';
import { largarAparelhosDaSessao } from './lib/push.js';

import { rotasAuth, estadoDoEmail } from './rotas/auth.js';
import { rotasRelatos } from './rotas/relatos.js';
import { rotasConta } from './rotas/conta.js';
import { rotasEstado } from './rotas/estado.js';
import { rotasSync } from './rotas/sync.js';
import { rotasTickets } from './rotas/tickets.js';
import { rotasAutorizacao } from './rotas/autorizacao.js';
import { rotasPush } from './rotas/push.js';
import { rotasFoto } from './rotas/foto.js';
import { rotasQa } from './rotas/qa.js';
import { rotasModelos } from './rotas/modelos.js';
import { rotasRasto } from './rotas/rasto.js';
import { rotasAnexos } from './rotas/anexos.js';
import { rotasCasas, rotasTransferencias } from './rotas/casas.js';
import { rotasConexoes } from './rotas/conexoes.js';
import { rotasColaboradores, rotasPreVisualizacao } from './rotas/colaboradores.js';
import { rotasGrupos, rotasPreVisualizacaoGrupo } from './rotas/grupos.js';
import { rotasFine } from './rotas/fine.js';
import { rotasCalendario, rotasCalendarioPublico } from './rotas/calendario.js';
import { rotasContasDeTeste } from './teste.js';

export { recordReport, CATEGORIAS };

// Rotas que exigem sessão iniciada, pela ordem em que são tentadas.
const COM_SESSAO = [
  rotasContasDeTeste,
  rotasConta,
  rotasEstado,
  rotasSync,
  rotasTickets,
  rotasAutorizacao,
  rotasPush,
  rotasFoto,
  rotasQa,
  rotasModelos,
  rotasRasto,
  rotasAnexos,
  rotasFine,
  rotasCalendario,
  rotasColaboradores,
  rotasGrupos,
  rotasCasas,
  rotasTransferencias,
  rotasConexoes,
];

/* O que uma conta com o email por confirmar há mais de 7 dias ainda pode
   fazer (rotas/auth.js:GRACA_EMAIL_MS): ler quem é (GET /api/me, que diz à
   app para mostrar o ecrã «Confirma o teu email»), reenviar o email, os
   termos (aceitar, ou recusar e apagar), apagar a conta, pedir ajuda (criar
   um pedido, ler os seus e continuá-los, rotas/tickets.js: o «Pedir ajuda» do ecrã —
   decisão do Martinho, 2026-10-29), proteger a conta (terminar a sessão
   nos outros aparelhos e mudar a palavra-passe, KAN-373: não depende de a
   confirmar), e, no ambiente de dev, trocar de conta
   de teste. Sair é do rotasAuth, antes da sessão. A
   exportação dos dados é do aparelho (Definições › Importar e cópias), sem
   rota no servidor. Chaves 'MÉTODO caminho'; /api/teste/ vai por prefixo. */
const PASSA_SEM_EMAIL = new Set([
  'GET /api/me',
  'POST /api/me/confirmar/reenviar',
  'DELETE /api/me',
  'POST /api/me/terms',
  'POST /api/tickets',
  'GET /api/tickets',
  'DELETE /api/me/sessions',
  'POST /api/me/password',
]);

/* O portão do email no servidor: o ecrã da app não chega, porque sem isto a
   API ficava aberta a quem a chamasse sem a app. Uma conta por confirmar há
   mais de 7 dias recebe 403 com { erro: 'email_por_confirmar' } em tudo o
   que não está em PASSA_SEM_EMAIL, e a app abre o ecrã ao lê-lo
   (cloud/nucleo.js:api). As outras passam sem consulta nenhuma: a sessão
   já traz o created_at e o email_verified_at (auth.js:sessaoDe).
   Recebe: c — o contexto do pedido, já com c.me.
   Devolve: promessa da Response 403, ou de null quando o pedido segue. */
async function portaoDoEmail(c) {
  if (PASSA_SEM_EMAIL.has(c.method + ' ' + c.path) || c.path.startsWith('/api/teste/') || c.path.startsWith('/api/tickets/')) return null;
  const em = await estadoDoEmail(c.env, c.me);
  if (!em.travada) return null;
  return json({
    error: 'Confirma o teu email para continuar. Abre a ligação que recebeste por email, ou pede outra em «Reenviar».',
    erro: 'email_por_confirmar',
  }, 403);
}

/* O que uma conta sem os Termos em vigor aceites ainda pode mudar (KAN-338):
   aceitá-los ou recusá-los (e apagar a conta), apagar a conta, pedir ajuda
   (e responder no pedido à equipa que pede para ver a conta, ou remover essa
   autorização), proteger a conta (terminar as outras sessões, mudar a
   palavra-passe), reenviar a confirmação do email, retirar os consentimentos
   (o rasto, as notificações no telemóvel: retirar um consentimento não
   depende de aceitar nada, RGPD, artigo 7.º, n.º 3), deixar de receber as
   novidades por email (artigo 21.º, n.º 3), remover a sua foto de
   perfil (a da Google pode ter entrado antes de aceitar) e, no dev, trocar de
   conta de teste. Sair é
   do rotasAuth, antes da sessão. Ler (GET e HEAD) passa sempre: é o que deixa
   a app mostrar o ecrã dos termos e guardar a cópia dos dados antes de
   decidir (ajuda.js:copiaNosTermos lê o estado, nucleo.js:pullNow), e o
   acesso e a portabilidade dos próprios dados não dependem de aceitar nada
   (RGPD, artigos 15.º e 20.º). Chaves 'MÉTODO caminho'; /api/teste/, a
   autorização de cada pedido e a conversa dos pedidos vão por prefixo. */
const PASSA_SEM_TERMOS = new Set([
  'POST /api/me/terms',
  'DELETE /api/me',
  'POST /api/tickets',
  'DELETE /api/me/sessions',
  'POST /api/me/password',
  'POST /api/me/confirmar/reenviar',
  'POST /api/rasto/escolha',
  'POST /api/conta/novidades',
  'DELETE /api/push/aparelho',
  'DELETE /api/me/foto',
]);
const PASSA_SEM_TERMOS_PREFIXO = ['/api/teste/', '/api/conta/autorizacao-equipa/', '/api/tickets/'];

/* O portão dos Termos no servidor (KAN-338): o ecrã da app (ajuda.js:
   showTermsGate) não chega, porque sem isto quem chamasse a API sem a app
   usava o serviço sem os ter aceitado. Uma conta cuja versão aceite não é a
   TERMS_VERSION recebe 403 com { erro: 'termos_por_aceitar' } em toda a
   escrita fora de PASSA_SEM_TERMOS (sincronizar incluído). A vista só de
   leitura da equipa não escreve, e por isso não chega aqui com nada a
   travar. Sem consulta: a sessão já traz o terms_version (auth.js).
   Recebe: c — o contexto do pedido, já com c.me.
   Devolve: a Response 403, ou null quando o pedido segue. */
export function portaoDosTermos(c) {
  if (c.method === 'GET' || c.method === 'HEAD') return null;
  if (!temDeAceitar(c.me.terms_version)) return null;
  if (PASSA_SEM_TERMOS.has(c.method + ' ' + c.path) || PASSA_SEM_TERMOS_PREFIXO.some((p) => c.path.startsWith(p))) return null;
  return json({
    error: 'Os Termos e Condições mudaram. Aceita-os para continuar, ou guarda uma cópia dos teus dados e apaga a conta.',
    erro: 'termos_por_aceitar',
    termsCurrent: TERMS_VERSION,
  }, 403);
}

/* Ponto de entrada de todos os /api/*: normaliza o caminho, monta o contexto
   partilhado e corre as rotas por ordem — primeiro as que dispensam sessão
   (autenticação e relatos de erro), depois, já com o utilizador resolvido,
   as de COM_SESSAO. A primeira Response ganha; sem nenhuma, 404.
   Recebe: request — o pedido HTTP (Request); env — o ambiente do worker (D1,
   KV, R2 e segredos); ctx — o contexto de execução (waitUntil).
   Devolve: a Response da primeira rota que casar com o pedido — 401 sem
   sessão válida nas rotas que a exigem, 404 quando nenhuma responde. */
export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method;
  const seg = path.split('/').filter(Boolean);   // ['api', ...]

  /* O contexto do pedido: o que é DESTE pedido (request, env, ctx, url,
     path, method, seg e, depois da sessão, me). As bibliotecas (json, err,
     body, rateLimit…) importa-as cada rota de lib/ — assim a cabeça de um
     ficheiro diz de que depende. json, err e body ficam também aqui só para
     o teste.js, que ainda os tira do contexto. */
  const c = { request, env, ctx, url, path, method, seg, me: null, json, err, body };

  /* Sair larga os aparelhos que esta sessão registou para as notificações no
     telemóvel (lib/push.js, KAN-527-6), antes de a sessão sair do KV: a conta
     seguinte que entrar no mesmo telemóvel não recebe as desta. Nunca falha. */
  if (path === '/api/auth/logout' && method === 'POST') await largarAparelhosDaSessao(env, tokensDoPedido(request));

  // sem sessão: registo, entrada, saída e entrada com Google
  const semSessao = await rotasAuth(c);
  if (semSessao) return semSessao;

  // relatos de erro não esperam por sessão: os que mais interessam vêm de
  // quem ficou preso no ecrã de entrada
  const relato = await rotasRelatos(c);
  if (relato) return relato;

  // o que uma ligação de convite ou de partilha é, antes de haver sessão:
  // só mostra, nunca gasta nem cria nada
  const previa = await rotasPreVisualizacao(c);
  if (previa) return previa;
  // e o que uma ligação de grupo partilhado é, pelas mesmas regras
  const previaGrupo = await rotasPreVisualizacaoGrupo(c);
  if (previaGrupo) return previaGrupo;

  // o calendário do telemóvel lê as tarefas sem sessão, só pelo segredo da
  // ligação (rotas/calendario.js, KAN-227)
  const calendario = await rotasCalendarioPublico(c);
  if (calendario) return calendario;

  c.me = await getSessionUser(env, request);
  if (!c.me) return err(401, 'Sessão inválida — inicia sessão de novo.');

  /* A vista só de leitura da equipa (KAN-527, leitura.js): a guarda central
     do index.js já recusou as escritas com o cabeçalho; esta é a segunda
     rede, para quem chame o handleApi sem passar por lá. E os travões por
     conta (lib/limites.js:rateLimit) contam à parte, na vista: ler a conta
     não gasta a quota da pessoa. */
  if (c.me.leitura) {
    if (method !== 'GET' && method !== 'HEAD') return json({ error: 'Só leitura: nesta vista não se muda nada.', erro: 'so_leitura' }, 403);
    if (foraDaLeitura('/' + seg.join('/'))) return json({ error: 'Esta parte não abre na vista só de leitura.', erro: 'so_leitura' }, 403);
    c.env = Object.create(env, { LEITURA_VISTA: { value: c.me.leitura.vistaId } });
  }

  // a app em uso renova a sessão (KAN-590), só neste pedido: auth.js:renovarSessao diz porquê. Antes
  // dos portões: quem abre a app todos os dias no ecrã de confirmar o email também a está a usar
  const renovada = method === 'GET' && path === '/api/state' ? await renovarSessao(env, request, c.me) : null;
  const comCookie = (r) => { if (renovada) r.headers.append('Set-Cookie', renovada); return r; };

  // passados os 7 dias sem confirmar o email, só o essencial passa
  const travada = await portaoDoEmail(c);
  if (travada) return comCookie(travada);

  // sem os Termos em vigor aceites, só ler e o essencial (KAN-338)
  const semTermos = portaoDosTermos(c);
  if (semTermos) return comCookie(semTermos);

  for (const rota of COM_SESSAO) {
    const r = await rota(c);
    if (r) return comCookie(r);
  }

  return err(404, 'Rota desconhecida.');
}
