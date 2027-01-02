/* O que a ferramenta de equipa pode fazer.
   ----------------------------------------
   As mesmas regras do bot, pelos mesmos papéis: o suporte vê os pedidos de
   ajuda das pessoas, quem programa vê os erros, quem opera vê as máquinas e
   as sugestões — e nenhum vê o canto dos outros. A diferença é a forma: aqui
   procura-se e navega-se, que é o que um canal de Discord não sabe fazer.

   Nada aqui devolve dados de imóveis, contratos ou movimentos. Quem faz
   suporte precisa de saber com quem fala e o que essa pessoa escreveu, não
   de lhe ver as contas. A exceção é descarregar uma cópia da base, que é a
   base inteira: fica com o master, como as ações sobre contas.

   Desde que isto ganhou poderes de escrita, vale uma regra sem exceções:
   toda a ação que muda alguma coisa escreve primeiro no audit_log. Nas
   ações sobre contas é mesmo primeiro — se o rasto não se conseguir
   escrever, a ação não acontece. Mexer numa conta sem deixar registo é o
   género de atalho que só se nota quando já ninguém sabe o que se passou. */

import { json, err, body, now, badId, CATEGORIAS } from './lib/http.js';
import { catsDe, podeNosDados, vePedido, sqlDosPedidos, ambienteDaEquipa } from './lib/papeis.js';
import { avisarProducao, pontoDoPedido } from './lib/cartoes-da-equipa.js';
import { ESTADOS_A_PEDIR, errosDeProducao, erroDeProducao, pedirEstado, publicarErro } from './lib/erros-de-producao.js';
import { auditar, registarOp } from './lib/auditoria.js';
import { registarErro } from './lib/relatos.js';
import { SERVICOS, servicoDe, servicosDesligados, guardarServico } from './lib/servicos.js';
import { SQL_DO_AUTOR, semAutor } from './lib/tapar.js';
import { chaveDe, estadoDoPedido, cartaoDoPedido } from './lib/kanban.js';
import { origemDaApp } from './lib/endereco-unico.js';
import {
  autorizacaoAtiva, autorizacoesAtivas, abrirVista, desfazerVista, vistasDe, prepararBilhete, pedirAutorizacao, autorizacaoDoPedido,
  fecharVistasDoPedido, podarAutorizacoes, DURACAO_VISTA_MS, MOTIVO_MIN, MOTIVO_MAX,
} from './lib/autorizacao-equipa.js';
import { sha256hex, randomToken } from './auth.js';
import { BILHETE_MS, fecharVencidasComRasto, fecharVistasDaContaComRasto, papelQueAbre, auditarSaidas } from './lib/sessao-leitura.js';
import { rateLimit } from './lib/limites.js';
import { notificar } from './lib/push.js';
import { capturasDosPedidos, capturaParaAbrir } from './lib/anexos-pedidos.js';
import { respostaDoAnexo } from './rotas/kanban.js';
import { trocarCampos, camposPorTrocar, fraseDosCampos, primeiroNome, versaoDaApp } from './lib/respostas-tipo.js';
import { vezDoPedido, ordenarCaixa, sqlEsperaDesde, esperaDoPedido } from './lib/caixa-pedidos.js';
import { dadosDoPedido, avisoDoPrazo, diaDoPrazo, prazoDoPedido, inicioDoPrazo, prorrogar, prazosAAcabar } from './lib/pedidos-de-dados.js';
import { guardarCopia, largarCopia } from './lib/copia-dos-dados.js';
import { rotasEstado } from './rotas/estado.js';
import { MAX_JUNTOS, numeroDoCartao, grupoDoPedido, pedidoPeloComeco, juntarAoPedido, juntarAoCartao, separar, enviarATodos } from './lib/pedidos-juntos.js';

/* Quantas vezes a equipa pode pedir para ver a mesma conta, e em quanto
   tempo (o travão autzp:, lib/limites.js): três pedidos em 24 horas. Cada
   pedido manda um email à pessoa; o estado já impede dois vivos no mesmo
   pedido, e isto impede bombardeá-la de pedido em pedido. */
const PEDIDOS_DE_CONTA = 3;
const JANELA_PEDIDOS_DE_CONTA_S = 24 * 3600;
// a condição SQL dos pedidos sobre os dados pessoais (KAN-525)
const SQL_DE_DADOS = "(category = 'user' AND kind = 'dados')";
// quanto se espera entre dois emails do «Enviar a todos»
const PAUSA_ENTRE_EMAILS_MS = 600;

/* O papel com que alguém da equipa abre a vista só de leitura de uma conta
   (KAN-527): master quando o tem, senão suporte; nenhum dos dois, null. Só
   contam os papéis deste ambiente (lib/papeis.js:PAPEIS_DO_AMBIENTE): no dev
   é só o master, mesmo a quem tenha também o suporte.
   Recebe: env — o ambiente do worker (ENV_NAME); eu — a sessão de equipa.
   Devolve: 'master', 'suporte' ou null. */
function papelQueVe(env, eu) {
  return papelQueAbre(env, eu.papeis || [eu.papel]);
}

/* O que a ficha da pessoa diz da vista só de leitura (KAN-527): as
   autorizações em vigor, uma por pedido (o pedido e até quando), as vistas
   com o motivo, e se quem pede a pode abrir agora, com a frase do porquê
   quando não pode. As vistas cujo fim passou fecham antes com a hora certa.
   Recebe: env; eu — a sessão de equipa; f — a ficha (ficha360).
   Devolve: promessa de { autorizacoes: [{ pedidoId, assunto, criadaAt,
   expiraAt, motivo (o do pedido; '' numa de antes da 0044) }], autorizacao: a primeira delas ou null, vistas: [...vistasDe
   com o motivo], pode: boolean, porque: texto }. */
async function leituraDaFicha(env, eu, f) {
  const t = now();
  await fecharVencidasComRasto(env, t, f.id);
  const as = (await autorizacoesAtivas(env, f.id, t)).filter((a) => vePedido(papeisDaSessao(eu), a))
    .map((a) => ({ pedidoId: a.pedidoId, assunto: a.assunto, criadaAt: a.criadaAt, expiraAt: a.expiraAt, motivo: a.motivo }));
  const vistas = await vistasDe(env, f.id, { comMotivo: true });
  let porque = '';
  if (!papelQueVe(env, eu)) porque = 'Só o suporte e o master abrem a conta de uma pessoa.';
  else if (f.apagada) porque = 'A conta foi apagada.';
  else if (f.suspensa) porque = 'A conta está suspensa.';
  else if (!as.length) porque = 'A pessoa não autorizou a equipa a ver a conta em nenhum pedido aberto. Num pedido dela, toca em «Pedir para ver a conta»: ela autoriza ou recusa no pedido.';
  return { autorizacoes: as, autorizacao: as[0] || null, vistas, pode: !porque, porque };
}

/* O bloco «A conta da pessoa» de um pedido (KAN-528): o estado do pedido de
   autorização (nunca pedido, à espera da pessoa, em vigor até quando,
   recusado, acabou), se quem está no back office pode pedir agora, e porque
   não pode, quando não pode. Só nos pedidos das pessoas.
   Recebe: env; eu — a sessão de equipa; t — o pedido (a linha de tickets);
   quem — a ficha de quem o escreveu (ficha()).
   Devolve: promessa de { estado ('nenhum', 'pedida', 'em-vigor', 'recusada',
   'acabou'), pedidaAt, pedidaNome, aceiteAt, expiraAt, fimAt, fimMotivo,
   motivo (o da equipa, ao pedir), pode, porque, podeVer }. */
async function contaDoPedido(env, eu, t, quem) {
  const e = (await autorizacaoDoPedido(env, t.id, now())) || { estado: 'nenhum' };
  let porque = '';
  if (!papelQueVe(env, eu)) porque = 'Só o suporte e o master pedem para ver a conta de uma pessoa.';
  else if (!quem || quem.desconhecido || quem.apagada) porque = 'A conta desta pessoa já não existe.';
  else if (quem.suspensa) porque = 'A conta está suspensa.';
  else if (t.status === 'concluido') porque = 'O pedido está concluído: a autorização só vale num pedido aberto.';
  else if (e.estado === 'pedida') porque = 'Já pediste: estamos à espera da resposta da pessoa.';
  else if (e.estado === 'em-vigor') porque = 'A pessoa já autorizou neste pedido.';
  else {
    // o caminho do pedido: só se pede num pedido tomado e aceite
    const fora = foraDeOrdem(t, eu, 'pedir-conta');
    if (fora) porque = fora.erro;
  }
  return Object.assign({ pedidaAt: null, pedidaNome: '', aceiteAt: null, expiraAt: null, fimAt: null, fimMotivo: null, motivo: '' }, e, {
    pode: !porque, porque, podeVer: e.estado === 'em-vigor' && !!papelQueVe(env, eu),
  });
}

/* A notificação do telemóvel do pedido da equipa para ver a conta (KAN-527-6),
   para o lib/push.js:notificar. Leva só o tipo e a ligação: o título e o
   texto são os fixos do tipo (lib/push.js:AVISOS), porque o assunto do pedido
   é texto da pessoa e o motivo é texto da equipa, e nenhum dos dois vai para
   o ecrã do telemóvel. A ligação é a do sino e do email: abre a Ajuda nesse
   pedido (web/cloud/ajuda.js:ajPedidoDoEndereco), onde estão o Autorizar e o
   Recusar.
   Recebe: t — o pedido (a linha de tickets; usa o id).
   Devolve: { tipo, ligacao }. */
export function notificacaoDoPedidoDeConta(t) {
  return {
    tipo: 'equipa.pedir',
    ligacao: '/?pedido=' + encodeURIComponent(String((t && t.id) || '')),
  };
}

/* A pessoa fica a saber que a equipa pede para ver a conta num pedido dela:
   por email (correio.js:cartaPedidoVerConta), com o motivo, e no sino da app
   (que o lê do GET /api/conta/autorizacao-equipa). Uma conta apagada não
   recebe nada. A notificação do telemóvel é a notificacaoDoPedidoDeConta,
   pelo lib/push.js:notificar, no fim desta função: fica no sino da app
   também de quem não a recebe no telemóvel (KAN-381).
   Recebe: env; ctx — o contexto de execução (o envio vai no waitUntil,
   quando há); t — o pedido (a linha de tickets); motivo — o da equipa.
   Devolve: promessa de nada — o envio fica a correr ou feito. */
async function avisarPedidoDeConta(env, ctx, t, motivo) {
  const dono = await env.DB.prepare('SELECT email FROM users WHERE id = ? AND deleted_at IS NULL').bind(t.user_id).first();
  if (!dono || !dono.email) return;
  const { emailPedidoVerConta } = await import('./lib/correio.js');
  const envio = emailPedidoVerConta(env, dono.email, t.id, t.subject, motivo);
  if (ctx && ctx.waitUntil) ctx.waitUntil(envio); else await envio;
  // a notificação do telemóvel (lib/push.js:notificar): o título e o texto
  // são os fixos do tipo, sem o assunto nem o motivo; só com o sim da pessoa
  const aviso = notificar(env, ctx, t.user_id, notificacaoDoPedidoDeConta(t));
  if (!(ctx && ctx.waitUntil)) await aviso;
}

/* O caminho de um pedido de uma pessoa (category 'user'; a decisão do
   Martinho de 2026-12-17: «O primeiro passo de um pedido deve ser tomá-lo.
   Depois aceito ou recuso. Depois posso, ou não, pedir para ver a app e só no
   final concluo o pedido»): Tomar → Aceitar ou Recusar → (Pedir para ver a
   conta) → Concluir. As notas internas, o tomar e o largar, o reabrir e a
   categoria não contam. Por tomar, nada se decide nem se responde; só quem o
   tomou aceita ou recusa; tomado e por decidir, pode-se responder (para
   perguntar o que falta para decidir), mas não concluir nem pedir para ver a
   conta; um concluído reabre-se antes de se responder. Um pedido sobre os dados
   pessoais não tem decisão: toma-se, responde-se e conclui-se. Os erros e os tickets
   de segurança seguem as regras deles. Quem grava repete a condição no UPDATE,
   como o atribuir: a leitura e a escrita não se separam.
   Recebe: t — o pedido (a linha de tickets); eu — a sessão de equipa; acao —
   'aceitar', 'recusar', 'responder', 'fechar' ou 'pedir-conta' (as outras
   passam).
   Devolve: null quando a ação está na ordem, ou { status, erro } (a frase do
   porquê) quando não está. */
export function foraDeOrdem(t, eu, acao) {
  if (!t || t.category !== 'user') return null;
  if (['aceitar', 'recusar', 'responder', 'fechar', 'pedir-conta'].indexOf(acao) < 0) return null;
  if (eDeDados(t) && ['aceitar', 'recusar', 'pedir-conta'].indexOf(acao) > -1) {
    return { status: 400, erro: 'Um pedido sobre os dados pessoais não se aceita nem se recusa: responde-lhe até à data-limite.' };
  }
  if (t.status === 'concluido') {
    // aceitar e recusar um concluído têm as frases deles, mais abaixo
    return acao === 'aceitar' || acao === 'recusar' ? null : { status: 409, erro: 'O pedido está concluído: reabre-o primeiro.' };
  }
  if (t.assignee == null || t.assignee === '') return { status: 409, erro: 'Toma o pedido primeiro.' };
  if ((acao === 'aceitar' || acao === 'recusar') && t.assignee !== ((eu && eu.discordId) || '?')) {
    return { status: 409, erro: 'Só quem tomou o pedido decide: ' + (t.assignee_nome || 'outra pessoa da equipa') + '.' };
  }
  // um pedido sobre os dados pessoais não se decide: responde-se, e conclui-se (KAN-525)
  if (eDeDados(t)) return null;
  if (t.accepted_at == null && acao === 'fechar') {
    return { status: 409, erro: 'Aceita o pedido antes de o concluir. Se não o vais fazer, recusa-o, com a justificação para a pessoa.' };
  }
  if (t.accepted_at == null && acao === 'pedir-conta') return { status: 409, erro: 'Aceita o pedido antes de pedir para ver a conta.' };
  return null;
}

/* A condição SQL de foraDeOrdem para quem grava, para a leitura e a escrita
   não se separarem (a guarda da corrida do atribuir): por concluir e tomado;
   a concluir, também aceite (menos num pedido sobre os dados pessoais). Só nos
   pedidos das pessoas, e nunca ao reabrir.
   É SQL fixo, sem valores (a regra do Semgrep casa-d1-prepare-com-texto
   aceita-o pelo nome sql…).
   Recebe: t — o pedido (a linha de tickets); acao — 'responder', 'fechar'
   ou 'reabrir'.
   Devolve: ' AND <condição>', com os nomes das colunas de tickets, ou ''
   quando não há guarda. */
function sqlGuardaDaOrdem(t, acao) {
  if (!t || t.category !== 'user' || acao === 'reabrir') return '';
  return " AND status <> 'concluido' AND assignee IS NOT NULL AND assignee <> ''" + (acao === 'fechar' && !eDeDados(t) ? ' AND accepted_at IS NOT NULL' : '');
}

/* O fio de um pedido, pela ordem em que foi escrito, cada mensagem com as
   capturas de ecrã que trouxe (KAN-533).
   Recebe: env; id — o pedido.
   Devolve: promessa da lista das linhas de ticket_msgs, com capturas: [ids]. */
async function fioDoPedido(env, id) {
  const msgs = (await env.DB.prepare(
    'SELECT id, tipo, texto, autor, nome, papel, at FROM ticket_msgs WHERE ticket_id = ? ORDER BY at, rowid'
  ).bind(id).all()).results || [];
  const capturasDe = await capturasDosPedidos(env, [id]);
  return msgs.map((m) => Object.assign(m, { capturas: capturasDe(id, m.id) }));
}

/* A condição SQL de que a pessoa não escreveu no pedido depois da última
   mensagem dela que quem age viu (KAN-534): sem ela, responder ou concluir
   passava por cima do que a pessoa acabou de acrescentar. Leva um ? com o id
   dessa mensagem ('' quando não havia nenhuma). É SQL fixo, como o
   sqlGuardaDaOrdem.
   Recebe: ver — se quem age disse o que viu (o back office aberto antes desta
   versão não diz, e passa sem a condição).
   Devolve: ' AND <condição>' sobre a linha de tickets, ou ''. */
function sqlSemMensagemNova(ver) {
  if (!ver) return '';
  return " AND NOT EXISTS (SELECT 1 FROM ticket_msgs nova WHERE nova.ticket_id = tickets.id AND nova.tipo = 'pessoa'"
    + ' AND nova.rowid > COALESCE((SELECT vista.rowid FROM ticket_msgs vista WHERE vista.id = ?), 0))';
}

/* Se um pedido sobre os dados pessoais já tem resposta: a última palavra da
   conversa é da equipa, e não é o aviso de que o prazo se prorrogou.
   Recebe: env; id — o pedido.
   Devolve: promessa de true ou false. */
async function jaRespondido(env, id) {
  const m = await env.DB.prepare(
    `SELECT m.tipo, m.at, p.prorrogado_at FROM ticket_msgs m LEFT JOIN pedidos_de_dados p ON p.ticket_id = m.ticket_id
      WHERE m.ticket_id = ? AND m.tipo IN ('resposta', 'pessoa') ORDER BY m.rowid DESC LIMIT 1`
  ).bind(id).first();
  return !!m && m.tipo === 'resposta' && m.at !== m.prorrogado_at;
}

// Corta a `n` caracteres com reticências — para os resumos que vão para o rasto.
// Recebe: s — o texto (qualquer valor; null e undefined contam como vazio); n — o máximo de caracteres.
// Devolve: string com n caracteres no máximo, a acabar em '…' quando houve corte.
const cortar = (s, n) => {
  const t = String(s == null ? '' : s);
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};

// A mesma regra do bot, e de propósito a mesma função: duas cópias disto
// acabavam a discordar uma da outra na primeira mudança de papéis.
// Recebe: eu — a sessão de equipa, com papeis (lista) ou papel (string).
// Devolve: lista de categorias ('user', 'client', …) que esses papéis veem, sem repetidos.
function categoriasDe(eu) {
  return catsDe(eu.papeis || eu.papel);
}

// É um pedido sobre os dados pessoais (KAN-525)?
// Recebe: t — o pedido (usa category e kind). Devolve: true ou false.
const eDeDados = (t) => t.category === 'user' && t.kind === 'dados';

// Os papéis de uma sessão, para a regra de quem vê o quê (lib/papeis.js:vePedido e sqlDosPedidos).
// Recebe: eu — a sessão de equipa. Devolve: a lista de papéis, ou o papel único.
const papeisDaSessao = (eu) => eu.papeis || eu.papel;

// As ações sobre contas são só do master. Não por desconfiança dos outros —
// por serem as únicas ações daqui que mexem na vida de quem usa a app, e
// isso quer um responsável único enquanto a equipa couber numa mão.
// Recebe: eu — a sessão de equipa, com papeis (lista) ou papel (string).
// Devolve: booleano — true se um dos papéis for 'master'.
const eMaster = (eu) => ((eu.papeis || [eu.papel]).indexOf('master') > -1);

/* A ficha de quem escreveu. É a mesma informação que o bot mostra, e pela
   mesma razão: responder sem saber quem é a pessoa é responder às cegas.
   Recebe: env — o ambiente do worker (a base em env.DB); userId — o id da
   conta; eu — a sessão de equipa (só se contam os pedidos que ela vê).
   Devolve: promessa da ficha ({id, nome, email, emailConfirmado, desde, apagada,
   suspensa, aceitouTermos, termos, entrada, e as contagens casas, registos,
   pedidos, errosApanhados}); de { id, desconhecido: true } quando a conta não
   existe; de null sem userId. */
async function ficha(env, userId, eu) {
  if (!userId) return null;
  const u = await env.DB.prepare(
    `SELECT id, name, email, created_at, deleted_at, suspended_at,
            terms_version, terms_at, pass_hash, google_sub, email_verified_at
       FROM users WHERE id = ?`
  ).bind(userId).first();
  if (!u) return { id: userId, desconhecido: true };
  const q = async (sql) => ((await env.DB.prepare(sql).bind(userId).first()) || {}).n || 0;
  return {
    id: u.id,
    nome: u.name || '',
    email: u.email,
    emailConfirmado: u.email_verified_at != null,
    desde: u.created_at,
    apagada: !!u.deleted_at,
    suspensa: u.suspended_at || null,
    aceitouTermos: !!u.terms_version,
    termos: u.terms_version || null,
    // como entra: é a primeira pergunta de qualquer "não consigo entrar"
    entrada: [u.pass_hash ? 'password' : null, u.google_sub ? 'google' : null]
      .filter(Boolean).join(' + ') || 'nenhuma',
    casas: await q('SELECT COUNT(*) AS n FROM houses WHERE owner_id = ? AND deleted = 0'),
    registos: await q(
      'SELECT COUNT(*) AS n FROM records r JOIN houses h ON h.id = r.house_id WHERE h.owner_id = ? AND r.deleted = 0'
    ),
    pedidos: await q("SELECT COUNT(*) AS n FROM tickets WHERE user_id = ? AND category = 'user' AND " + sqlDosPedidos(papeisDaSessao(eu))),
    errosApanhados: await q('SELECT COUNT(*) AS n FROM ticket_users WHERE user_id = ?'),
  };
}

// quantos dias antes do pedido se procuram os erros da pessoa, e quantos se mostram
const DIAS_DE_ERROS = 7;
const TETO_DE_ERROS = 20;

/* Os erros que a app apanhou à pessoa nos 7 dias antes de um pedido (KAN-524),
   do mais recente para trás. O momento é o da primeira vez que ela apanhou
   cada um (ticket_users.first_at): as repetições não se guardam por pessoa. Os
   tickets de segurança não entram, porque não são erros dela.
   Recebe: env; t — o pedido (a linha de tickets); cats — as categorias de quem
   vê (categoriasDe).
   Devolve: promessa de { lista: [{ id, subject, category, versao, at, abre —
   se quem vê o pode abrir }], mais — há mais do que os que se mostram }. */
async function errosAntesDoPedido(env, t, cats) {
  const rows = (await env.DB.prepare(
    `SELECT e.id, e.subject, e.category, e.versao, x.first_at AS at FROM ticket_users x
       JOIN tickets e ON e.fingerprint = x.fingerprint AND e.category IN ('client', 'server', 'infra')
      WHERE x.user_id = ? AND x.first_at >= ? AND x.first_at <= ? ORDER BY x.first_at DESC, e.id LIMIT ?`
  ).bind(t.user_id, t.created_at - DIAS_DE_ERROS * 86400000, t.created_at, TETO_DE_ERROS + 1).all()).results || [];
  return {
    lista: rows.slice(0, TETO_DE_ERROS).map((r) => Object.assign(r, { abre: cats.indexOf(r.category) > -1 })),
    mais: rows.length > TETO_DE_ERROS,
  };
}

/* O resto da vista a 360º: só na página da pessoa, porque são mais seis
   consultas e a ficha básica também serve dentro de cada pedido.
   Recebe: env — o ambiente do worker (a base em env.DB); userId — o id da
   conta; eu — a sessão de equipa.
   Devolve: promessa da ficha completa — a da ficha() mais ultimaAtividade,
   versaoApp, limites, ligacoes e propostas; tal e qual a ficha() (null ou
   desconhecido) quando a conta não existe. */
async function ficha360(env, userId, eu) {
  const f = await ficha(env, userId, eu);
  if (!f || f.desconhecido) return f;
  const t = now();

  // metade dos "não consigo entrar" resolve-se a ver, sem mexer
  const atividade = await env.DB.prepare(
    `SELECT MAX(m) AS m FROM (
       SELECT MAX(updated_at) AS m FROM houses WHERE owner_id = ?
       UNION ALL SELECT MAX(updated_at) FROM user_records WHERE user_id = ?)`
  ).bind(userId, userId).first();
  f.ultimaAtividade = (atividade && atividade.m) || null;

  const v = await env.DB.prepare(
    'SELECT versao FROM tickets WHERE user_id = ? AND versao IS NOT NULL ORDER BY updated_at DESC LIMIT 1'
  ).bind(userId).first();
  f.versaoApp = (v && v.versao) || null;

  f.limites = (await env.DB.prepare(
    "SELECT k, n, expires_at FROM rate_limits WHERE expires_at > ? AND k LIKE '%' || ? || '%' LIMIT 10"
  ).bind(t, userId).all()).results || [];

  f.ligacoes = (await env.DB.prepare(
    `SELECT c.id, c.status, c.created_at,
            CASE WHEN c.requester_id = ? THEN 'enviada' ELSE 'recebida' END AS sentido,
            u.id AS outro_id, u.name AS outro_nome, u.email AS outro_email,
            (SELECT COUNT(*) FROM shares s WHERE s.connection_id = c.id) AS casas_partilhadas
       FROM connections c
       JOIN users u ON u.id = CASE WHEN c.requester_id = ? THEN c.target_id ELSE c.requester_id END
      WHERE c.requester_id = ? OR c.target_id = ?
      ORDER BY c.created_at DESC LIMIT 20`
  ).bind(userId, userId, userId, userId).all()).results || [];

  // propostas de quotas por resolver: é onde as partilhas ficam penduradas
  f.propostas = (await env.DB.prepare(
    `SELECT p.house_id, p.proposed_by, p.created_at FROM share_proposals p
       LEFT JOIN houses h ON h.id = p.house_id
      WHERE h.owner_id = ? OR p.proposed_by = ? LIMIT 10`
  ).bind(userId, userId).all()).results || [];

  return f;
}

/* Os serviços de uma conta, pela ordem do catálogo: o nome que se lê, se
   está ligado (ausência de linha = ligado; a lib aplica o fecho dos
   dependentes) e os que ele requer — com isto o cartão da ficha calcula
   quem cai junto ao desligar, sem segunda consulta.
   Recebe: env — o ambiente do worker (a base em env.DB); userId — o id da conta;
   desligados (opcional) — a lista já lida (o PUT tem-na de guardarServico e não
   volta à base por ela).
   Devolve: promessa de um array de { id, nome, ligado, requer }, um por
   serviço do catálogo. */
async function servicosDaConta(env, userId, desligados) {
  const off = Array.isArray(desligados) ? desligados : await servicosDesligados(env, userId);
  return SERVICOS.map((s) => ({ id: s.id, nome: s.nome, ligado: off.indexOf(s.id) < 0, requer: s.requer.slice() }));
}

/* ----------------------------- ações de conta ----------------------------

   Cada uma valida, escreve o rasto, e só depois mexe. O motivo é
   obrigatório: daqui a seis meses, "porquê?" é a única pergunta que
   interessa, e ninguém se lembra. */
const ACOES_DE_CONTA = {
  /* Reenviar a confirmação do email (KAN-523): a mesma ligação e o mesmo
     travão de quando é a pessoa a pedi-la (rotas/conta.js, verif:). É a única
     que também é do suporte: só vai para o endereço que a conta já tem. */
  async 'reenviar-confirmacao'(env, u, _valor, origem) {
    if (u.email_verified_at != null) throw new Error('O email já está confirmado.');
    if (u.suspended_at) throw new Error('A conta está suspensa: reativa-a primeiro.');
    if (!(await rateLimit(env, 'verif:' + u.id, 3, 3600))) throw new Error('Já foram 3 emails nesta hora, contando os que a pessoa pediu. Espera um pouco.');
    const { pedirConfirmacao } = await import('./rotas/auth.js');
    const r = await pedirConfirmacao(env, { id: u.id, email: u.email, name: u.name }, origem);
    if (!r.enviado && env.RESEND_API_KEY) throw new Error('O email não saiu. Tenta daqui a pouco.');
    return r.enviado ? 'email de confirmação reenviado' : 'ligação de confirmação criada, mas este ambiente não envia emails';
  },
  // terminar as sessões todas: conta comprometida, telemóvel perdido
  async sessoes(env, u) {
    await env.DB.prepare('UPDATE users SET sess_epoch = COALESCE(sess_epoch, 0) + 1 WHERE id = ?')
      .bind(u.id).run();
    return 'sessões terminadas em todos os aparelhos';
  },
  // um utilizador legítimo preso num limite não tem de esperar a janela
  async 'limpar-limites'(env, u) {
    const r = await env.DB.prepare("DELETE FROM rate_limits WHERE k LIKE '%' || ? || '%'")
      .bind(u.id).run();
    return 'limites limpos (' + (((r || {}).meta || {}).changes || 0) + ')';
  },
  /* Suspender também termina as sessões: uma suspensão com as sessões vivas
     só travava a pessoa no próximo login, que podia ser daqui a um mês. */
  async suspender(env, u) {
    if (u.suspended_at) throw new Error('Já está suspensa.');
    await env.DB.prepare(
      'UPDATE users SET suspended_at = ?, sess_epoch = COALESCE(sess_epoch, 0) + 1 WHERE id = ?'
    ).bind(now(), u.id).run();
    // as vistas só de leitura da conta fecham já, não no próximo pedido delas (KAN-527)
    await fecharVistasDaContaComRasto(env, u.id, 'a conta foi suspensa');
    return 'conta suspensa';
  },
  async reativar(env, u) {
    if (!u.suspended_at) throw new Error('Não está suspensa.');
    await env.DB.prepare('UPDATE users SET suspended_at = NULL WHERE id = ?').bind(u.id).run();
    return 'conta reativada';
  },
  /* Mudar o email é a ação que o suporte usa quando alguém escreve «mudei de
     email», e é a única porta para isso (a app não troca o email). Quem
     engane o suporte fica com a conta pelo «Repor a palavra-passe» no
     endereço novo, por isso a troca não se dá por provada (KAN-457): o
     email novo fica por confirmar (email_verified_at a NULL; uma conta com
     mais de 7 dias, quase sempre o caso, passa logo pelo portão), vai a
     ligação de confirmação para o novo (rotas/auth.js:pedirConfirmacao) e
     um aviso para o antigo (correio.js:emailEmailMudou), para o dono
     verdadeiro poder reagir. As ligações de repor ainda por usar anulam-se
     no mesmo lote: foram para o endereço antigo, e repor confirma o email. As sessões ficam: se o pedido for falso,
     terminá-las tirava a sessão ao dono e deixava entrar quem o enganou. O
     resultado, que fica no rasto, diz se cada um dos dois emails saiu. */
  async email(env, u, valor, origem) {
    const email = String(valor || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Esse email não parece um email.');
    const { dominioDaCasa, emailEmailMudou } = await import('./lib/correio.js');
    if (dominioDaCasa(email)) throw new Error('Os endereços @rendorium.com são da casa — não se pendura uma conta neles.');
    if (email === String(u.email || '').toLowerCase()) throw new Error('Esse já é o email da conta.');
    const outro = await env.DB.prepare('SELECT id FROM users WHERE email = ? AND id <> ?')
      .bind(email, u.id).first();
    if (outro) throw new Error('Já há uma conta com esse email (' + outro.id + ').');
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET email = ?, email_verified_at = NULL WHERE id = ?').bind(email, u.id),
      env.DB.prepare('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL').bind(now(), u.id),
    ]);
    const { pedirConfirmacao } = await import('./rotas/auth.js');
    const [confirmacao, aviso] = await Promise.all([
      pedirConfirmacao(env, { id: u.id, email, mudou: true }, origem),
      u.email ? emailEmailMudou(env, u.email, email) : Promise.resolve({ enviado: false, motivo: 'sem email antigo' }),
    ]);
    const saiu = (r) => (r && r.enviado ? 'enviado' : 'não enviado (' + ((r && r.motivo) || 'sem motivo') + ')');
    return 'email: ' + u.email + ' → ' + email + ', por confirmar; pedido de confirmação ao novo ' + saiu(confirmacao) +
      '; aviso ao antigo ' + saiu(aviso);
  },
  /* Definir uma palavra-passe nova, sem passar pelo email: para quem ficou
     trancado fora com o email inacessível, e para dar uma porta própria a
     uma conta só-Google antes de lhe desligar o Google. As sessões antigas
     morrem todas — quem sabia a palavra-passe velha fica lá fora. A nova
     nunca toca no rasto: o motivo sim, o segredo não. */
  async password(env, u, valor) {
    const { weakPassword } = await import('./lib/http.js');
    if (weakPassword(String(valor || ''))) {
      throw new Error('Fraca: 8+ caracteres, com maiúscula, minúscula, número e símbolo.');
    }
    // grava-se como as da app (auth.js:palavraNova): com PASS_PEPPER vai com pimenta e fica pass_v 2
    const { palavraNova } = await import('./auth.js');
    const pw = await palavraNova(env, String(valor));
    await env.DB.prepare(
      'UPDATE users SET pass_hash = ?, pass_salt = ?, pass_v = ?, sess_epoch = COALESCE(sess_epoch, 0) + 1 WHERE id = ?'
    ).bind(pw.hash, pw.salt, pw.v, u.id).run();
    return 'palavra-passe definida — todas as sessões terminadas';
  },
  /* Apagar de vez: o purge a sério, o mesmo do "apagar conta" na app e do
     RGPD — os dados vão-se, fica a lápide para as referências alheias.
     A confirmação é escrever o email da conta: apagar não pode estar à
     distância de um clique num id parecido. */
  async apagar(env, u, valor) {
    if (String(valor || '').trim().toLowerCase() !== String(u.email).toLowerCase()) {
      throw new Error('Para apagar, escreve o email exato da conta: ' + u.email);
    }
    const { purgeAccount } = await import('./lib/acesso.js');
    await purgeAccount(env, u.id);
    // sem o email: esta frase vai para o registo das ações depois de a conta sair (KAN-542)
    return 'conta apagada de vez';
  },
  /* Só com password definida: uma conta criada pelo Google não tem outra
     porta, e desligar-lhe o Google era trancar a pessoa fora de vez. */
  async 'desligar-google'(env, u) {
    if (!u.google_sub) throw new Error('Esta conta não tem Google ligado.');
    if (!u.pass_hash) throw new Error('É uma conta só-Google: sem password, desligar o Google trancava-a fora.');
    await env.DB.prepare('UPDATE users SET google_sub = NULL WHERE id = ?').bind(u.id).run();
    return 'Google desligado';
  },
};

/* Um pedido sobre os dados pessoais pronto para se mexer: existe, quem pede
   vê-o, e está tomado e por concluir (foraDeOrdem).
   Recebe: env; eu — a sessão de equipa; id — o pedido.
   Devolve: promessa de { t (a linha de tickets), p (a de pedidos_de_dados) },
   ou { recusa: Response }. */
async function pedidoDeDadosAberto(env, eu, id) {
  if (badId(id)) return { recusa: err(400, 'Id inválido.') };
  const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
  if (!t) return { recusa: err(404, 'Pedido não encontrado.') };
  if (!vePedido(papeisDaSessao(eu), t)) return { recusa: err(403, 'Esse pedido é de outro papel.') };
  const p = eDeDados(t) ? await dadosDoPedido(env, id) : null;
  if (!p) return { recusa: err(400, 'Este pedido não é sobre os dados pessoais.') };
  const fora = foraDeOrdem(t, eu, 'responder');
  return fora ? { recusa: err(fora.status, fora.erro) } : { t, p };
}

/* O que o detalhe de um pedido sobre os dados pessoais mostra a mais.
   Recebe: env; eu — a sessão de equipa; t — o pedido.
   Devolve: promessa de { direito, pedidoEm (o primeiro pedido, 'AAAA-MM-DD'),
   reabertoEm (quando a pessoa o reabriu e o prazo recomeçou, ou null), prazo
   ('AAAA-MM-DD'), aviso, dias (avisoDoPrazo), prorrogado, podeProrrogar, tratar (se envia a cópia e
   apaga a conta), copiaAte (até quando a pessoa descarrega a que se lhe
   enviou, 'AAAA-MM-DD', ou null) }, ou null. Nunca o id da cópia. */
async function dadosParaAEquipa(env, eu, t) {
  const p = await dadosDoPedido(env, t.id), agora = now();
  if (!p) return null;
  const c = await env.DB.prepare('SELECT expira_at FROM copias_de_dados WHERE ticket_id = ? AND expira_at > ?').bind(t.id, agora).first();
  return Object.assign({
    direito: p.direito, pedidoEm: diaDoPrazo(p.pedido_at), reabertoEm: p.reaberto_at ? diaDoPrazo(p.reaberto_at) : null, prazo: diaDoPrazo(p.prazo_at), prorrogado: p.prorrogado_at != null,
    podeProrrogar: p.prorrogado_at == null && agora <= p.prazo_at, tratar: podeNosDados(eu.papeis || eu.papel, 'tratar'),
    copiaAte: c ? diaDoPrazo(c.expira_at) : null,
  }, avisoDoPrazo(p.prazo_at, agora));
}

/* A pessoa fica a saber por email que houve resposta ao pedido dela — só nos
   pedidos de pessoas: os tickets técnicos têm dono emprestado e um stack
   trace não é correio para ninguém. Uma conta apagada não recebe nada.
   Recebe: env — o ambiente do worker; ctx — o contexto de execução (o envio
   vai no waitUntil, quando há); t — o pedido (a linha de tickets); texto — a
   resposta enviada.
   Devolve: promessa de nada — o envio fica a correr ou feito. */
async function avisarDono(env, ctx, t, texto) {
  if (t.category !== 'user') return;
  const dono = await env.DB.prepare('SELECT email FROM users WHERE id = ? AND deleted_at IS NULL')
    .bind(t.user_id).first();
  if (!dono || !dono.email) return;
  const { emailRespostaPedido } = await import('./lib/correio.js');
  const envio = emailRespostaPedido(env, dono.email, t.subject, texto, t.id);
  if (ctx && ctx.waitUntil) ctx.waitUntil(envio); else await envio;
}

/* O email da resposta a cada pessoa de um grupo, no «Enviar a todos» (KAN-531):
   um por pedido, só para o dono dele, e um de cada vez, com uma pausa entre
   eles (o Resend recusa os que chegam todos juntos). Uma conta apagada não
   recebe nada.
   Recebe: env; ctx — o contexto de execução; envios — [{ id, texto }], os
   pedidos a que a resposta chegou.
   Devolve: promessa de nada — os envios ficam a correr ou feitos. */
async function avisarDonos(env, ctx, envios) {
  const donos = (await env.DB.prepare(
    `SELECT t.id, t.subject, u.email FROM tickets t JOIN users u ON u.id = t.user_id AND u.deleted_at IS NULL
      WHERE t.category = 'user' AND t.id IN (SELECT value FROM json_each(?))`
  ).bind(JSON.stringify(envios.map((e) => e.id))).all()).results || [];
  const { emailRespostaPedido } = await import('./lib/correio.js');
  const todos = (async () => {
    for (let i = 0; i < donos.length; i++) {
      if (i) await new Promise((r) => setTimeout(r, PAUSA_ENTRE_EMAILS_MS));
      const d = donos[i];
      if (d.email) await emailRespostaPedido(env, d.email, d.subject, envios.find((e) => e.id === d.id).texto, d.id);
    }
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(todos); else await todos;
}

/* Os valores dos campos das respostas-tipo para um pedido (KAN-520).
   Recebe: eu — a sessão de equipa; t — o pedido (usa o id); nome — o da
   pessoa; versao — a da app, em texto.
   Devolve: { nome, pedido, versao, eu } ('' no que não se sabe). */
function camposDoPedido(eu, t, nome, versao) {
  return { nome: primeiroNome(nome), pedido: '#' + String(t.id).replace(/-/g, '').slice(0, 8).toUpperCase(), versao, eu: (eu && eu.nome) || '' };
}

/* O cartão de um pedido no kanban da equipa acompanha o pedido: nasce quando
   alguém aceita um pedido de uma pessoa (em A fazer, com quem aceitou como
   relator) e move-se quando a equipa responde, fecha ou reabre — o estado
   lido de novo da base, pela regra de lib/kanban.js:estadoDoPedido. Corre
   também na produção, onde o kanban não existe: sem env.ENV_NAME não faz
   nada, e uma falha fica no console.error, sem nunca mudar a resposta da
   ação sobre o pedido.
   Recebe: env — o ambiente do worker; eu — a sessão de equipa; acao — a ação
   que se fez ('aceitar', 'responder', 'fechar', 'reabrir'; as outras não
   mexem no cartão); t — o pedido depois da ação (a linha de tickets).
   Devolve: promessa de nada (nunca lança). */
async function kanbanDoPedido(env, eu, acao, t) {
  if (!env.ENV_NAME || !t || ['aceitar', 'responder', 'fechar', 'reabrir'].indexOf(acao) < 0) return;
  try {
    let ev;
    if (acao === 'aceitar') {
      // só os pedidos das pessoas: um ticket de segurança aceite não é uma tarefa do kanban
      if (t.category !== 'user') return;
      // o nome e o email de quem o escreveu leem-se só para os tapar no texto (KAN-594)
      const quem = await env.DB.prepare(`SELECT ${SQL_DO_AUTOR} FROM users u WHERE u.id = ?`).bind(t.user_id).first();
      const texto = semAutor(Object.assign({}, t, quem));
      ev = { estado: 'aceite', novo: Object.assign({ uuid: crypto.randomUUID() }, cartaoDoPedido(texto)) };
    } else {
      const estado = estadoDoPedido(t);
      if (!estado) return;
      ev = { estado };
    }
    const autor = eu && eu.discordId ? { id: String(eu.discordId), nome: String(eu.nome || '') } : undefined;
    const { sincronizarKanban } = await import('./rotas/kanban.js');
    await sincronizarKanban(env, Object.assign({ tipo: 'pedido', id: t.id, agora: now(), autor }, ev));
  } catch (e) {
    registarErro('kanban: o cartão do pedido não acompanhou', e);
  }
}

/* Concluir ou recusar um pedido acaba com a autorização dele (o gatilho
   autorizacao_fim_do_pedido, migração 0043) e fecha já as vistas abertas com a
   hora do fecho, com a saída na auditoria (KAN-528).
   Recebe: env; novo — o pedido depois da ação (a linha de tickets); por
   concluir, não faz nada.
   Devolve: promessa de nada (nunca lança). */
async function fecharVistasDoConcluido(env, novo) {
  if (!novo || novo.status !== 'concluido') return;
  try {
    await auditarSaidas(env, await fecharVistasDoPedido(env, novo.id, novo.updated_at), 'o pedido foi concluído', novo.updated_at);
  } catch (e) {
    registarErro('vista: as vistas do pedido não fecharam', e);
  }
}

/* A chave do cartão de um pedido no kanban (para o «Cartão KAN-N» do detalhe).
   Só se chama fora de produção; uma falha conta como sem cartão, e o detalhe
   do pedido serve-se na mesma.
   Recebe: env — o ambiente do worker; id — o id do pedido.
   Devolve: promessa de 'KAN-N', ou de null quando não tem cartão (ou o cartão foi removido). */
async function cartaoDoPedidoNoKanban(env, id) {
  try {
    const r = await env.DB.prepare(
      "SELECT numero FROM kanban_cartoes WHERE origem_tipo = 'pedido' AND origem_id = ? AND removed_at IS NULL"
    ).bind(id).first();
    return r ? chaveDe(r.numero) : null;
  } catch (e) {
    registarErro('kanban: o cartão do pedido não se leu', e);
    return null;
  }
}

/* O id de um pedido que alguém colou na procura da lista: o inteiro (um uuid),
   o curto de 8 algarismos que o back office mostra («#acfc9784») ou um começo
   mais comprido, com ou sem o «#», em maiúsculas ou minúsculas. Menos de 8
   algarismos é texto como outro qualquer (um «2026» ou um «cafe» procuram-se
   no assunto).
   Recebe: procura — o texto da procura, já aparado (string).
   Devolve: o começo do id em minúsculas, pronto para o LIKE, ou null quando
   não é um id. */
export function idProcurado(procura) {
  const m = /^#?([0-9a-f]{8}(?:-[0-9a-f]{0,4}){0,4}[0-9a-f]*)$/i.exec(String(procura || ''));
  if (!m || m[1].length > 36) return null;
  return m[1].toLowerCase();
}

/* As rotas /api/equipa/* que fazem o trabalho: pedidos, pessoas, contas,
   endereços, operação e rasto. Chega cá com `eu` — a sessão de equipa — já
   verificado; tudo o que devolve passa primeiro pelo filtro das categorias
   do papel, e as ações sensíveis pelo eMaster. Devolve a Response, ou null
   quando a rota não é daqui.
   Os tickets de QA (/api/equipa/qa…, só no dev) vêm antes das categorias:
   a pílula do QA é de toda a equipa, seja qual for o cargo. O kanban
   (/api/equipa/kanban…, só no dev, rotas/kanban.js) também: é de quem tiver
   um papel da equipa.
   Recebe: c — o contexto do pedido ({ env, request, path, method, url, eu, ctx }),
   com a sessão de equipa em eu já verificada.
   Devolve: promessa da Response da rota, ou de null quando o caminho não é daqui. */
export async function rotasEquipaApi(c) {
  const { env, request, path, method, url, eu, ctx } = c;
  if (path === '/api/equipa/qa' || path.startsWith('/api/equipa/qa/')) {
    const { rotasQaDaEquipa } = await import('./rotas/qa.js');
    const r = await rotasQaDaEquipa(c);
    if (r && r.ok && method !== 'GET') await avisarProducao(env, ctx);
    return r || err(404, 'Rota desconhecida.');
  }
  if (path === '/api/equipa/kanban' || path.startsWith('/api/equipa/kanban/')) {
    const { rotasKanban } = await import('./rotas/kanban.js');
    const r = await rotasKanban(c);
    // o back office de produção mostra em que ponto está cada cartão (KAN-504)
    if (r && r.ok && method !== 'GET') await avisarProducao(env, ctx);
    return r || err(404, 'Rota desconhecida.');
  }
  // os objetivos e os roadmaps (rotas/objetivos.js, nos dois ambientes, os dois na base da equipa): de cada pessoa da equipa, seja qual for o cargo
  if (path === '/api/equipa/objetivos' || path.startsWith('/api/equipa/objetivos/')) {
    const { rotasObjetivos } = await import('./rotas/objetivos.js');
    return (await rotasObjetivos(c)) || err(404, 'Rota desconhecida.');
  }
  /* as chaves de acesso de cada um e a gestão da equipa (equipa-chaves.js,
     KAN-514): as tuas chaves são de toda a equipa, seja qual for o cargo; a
     equipa é só do master, e é lá que se confere */
  if (path === '/api/equipa/chaves' || path.startsWith('/api/equipa/chaves/') ||
      path === '/api/equipa/membros' || path.startsWith('/api/equipa/membros/')) {
    const { rotasChavesDaEquipa } = await import('./equipa-chaves.js');
    return (await rotasChavesDaEquipa(c)) || err(404, 'Rota desconhecida.');
  }
  // a faixa de incidente (equipa-incidente.js, KAN-526): é lá que se confere o cargo
  if (path === '/api/equipa/incidente') {
    const { rotasIncidenteDaEquipa } = await import('./equipa-incidente.js');
    return rotasIncidenteDaEquipa(c);
  }
  // os avisos de cada pessoa da equipa, no telemóvel e por email (KAN-513)
  if (path === '/api/equipa/avisos' || path.startsWith('/api/equipa/avisos/')) {
    const { rotasAvisos } = await import('./rotas/avisos-equipa.js');
    return (await rotasAvisos(c)) || err(404, 'Rota desconhecida.');
  }
  const cats = categoriasDe(eu);
  if (!cats.length) return err(403, 'O teu papel não vê pedidos.');

  /* ---- lista, com procura e filtro ---- */
  if (path === '/api/equipa/pedidos' && method === 'GET') {
    const estado = (url.searchParams.get('estado') || '').trim();
    const tipo = (url.searchParams.get('tipo') || '').trim();
    const procura = (url.searchParams.get('q') || '').trim().slice(0, 80);
    const veDados = podeNosDados(eu.papeis || eu.papel, 'ver');
    const onde = [sqlDosPedidos(papeisDaSessao(eu))];
    const vals = [];
    /* Um id (o inteiro, o curto «#acfc9784» que o back office mostra, ou o
       começo dele, como vem no rodapé do Discord) acha o pedido em qualquer
       separador e em qualquer estado: o id é único, e quem o cola não sabe
       se é um pedido ou um erro (KAN-219). Tocar na linha abre-o na secção
       dele (equipa-guiao.js:verPedido). */
    const porId = idProcurado(procura);
    if (porId) {
      onde.push('t.id LIKE ?');
      vals.push(porId + '%');
    } else {
      // o mesmo balcão serve as pessoas e os erros; o separador é a categoria
      if (tipo === 'pessoas') onde.push("category = 'user'");
      else if (tipo === 'erros') onde.push("category <> 'user'");
      if (estado === 'abertos') onde.push("status <> 'concluido'");
      else if (estado) { onde.push('status = ?'); vals.push(estado); }
      // de quem é: os que tomei, ou os que ninguém tomou (KAN-532)
      const dono = url.searchParams.get('dono') || '';
      if (dono === 'meus') { onde.push('assignee = ?'); vals.push(eu.discordId || ''); }
      else if (dono === 'sem-dono') onde.push('assignee IS NULL');
      // só os que são sobre os dados pessoais (KAN-525)
      else if (dono === 'dados') onde.push(SQL_DE_DADOS);
    }
    if (procura && !porId) {
      // procura pelo assunto, pelo corpo ou por quem escreveu
      onde.push('(subject LIKE ? OR body LIKE ? OR t.user_id IN (SELECT id FROM users WHERE email LIKE ? OR name LIKE ?))');
      const p = '%' + procura + '%';
      vals.push(p, p, p, p);
    }
    /* A caixa das pessoas ordena-se depois de saber de quem é a vez
       (lib/caixa-pedidos.js:ordenarCaixa); daqui saem primeiro os por concluir
       e, deles, os mais antigos, para o teto nunca cortar quem espera há mais
       tempo. Os erros ficam como sempre, do que mudou há menos para trás. */
    const sqlOrdem = tipo === 'pessoas'
      ? " ORDER BY (t.status <> 'concluido') DESC, CASE WHEN t.status <> 'concluido' THEN t.created_at ELSE -t.updated_at END LIMIT 300"
      : " ORDER BY (t.status <> 'concluido') DESC, t.updated_at DESC LIMIT 100";
    const rows = (await env.DB.prepare(
      `SELECT t.id, t.kind, t.subject, t.status, t.category, t.user_id, t.n, t.versao,
              t.created_at, t.updated_at, t.reply, t.assignee, t.assignee_nome,
              t.accepted_at, t.accepted_by_nome, t.refused_at, t.refused_by_nome,
              (t.draft_reply IS NOT NULL) AS proposta, t.junto_a, t.cartao,
              (SELECT COUNT(*) FROM tickets j WHERE j.junto_a = t.id AND ` + sqlDosPedidos(papeisDaSessao(eu)) + `) AS juntos,
              (SELECT m.tipo FROM ticket_msgs m WHERE m.ticket_id = t.id AND m.tipo IN ('resposta', 'pessoa')
                ORDER BY m.at DESC, m.rowid DESC LIMIT 1) AS ultima_de,
              (SELECT MAX(m.at) FROM ticket_msgs m WHERE m.ticket_id = t.id AND m.tipo IN ('resposta', 'pessoa')) AS ultima_em,
              ${sqlEsperaDesde()} AS espera_em,
              u.name AS nome, u.email AS email, pd.prazo_at, pd.prorrogado_at,
              (SELECT COUNT(*) FROM ticket_users x WHERE x.fingerprint = t.fingerprint) AS pessoas
         FROM tickets t LEFT JOIN users u ON u.id = t.user_id LEFT JOIN pedidos_de_dados pd ON pd.ticket_id = t.id
        WHERE ` + onde.join(' AND ') + sqlOrdem
    ).bind(...vals).all()).results;
    const agora = now();
    const pedidos = rows.map((r) => (r.category === 'user' ? Object.assign(r, vezDoPedido(r, agora)) : r));
    /* No dev, os erros de produção entram na mesma lista, pela ordem dela
       (lib/erros-de-producao.js, KAN-507): estão na base da equipa, e se ela não
       responder a lista sai na mesma e diz que faltam. Não têm dono nem filtro dele. */
    const comProducao = ambienteDaEquipa(env) !== 'producao' && tipo !== 'pessoas' && !url.searchParams.get('dono');
    const daProducao = comProducao ? await errosDeProducao(env, { cats, estado, procura, porId }) : { erros: [], falhou: false };
    if (daProducao.erros.length) {
      pedidos.push(...daProducao.erros);
      pedidos.sort((a, b) => (a.status === 'concluido') - (b.status === 'concluido') || b.updated_at - a.updated_at);
    }
    // a data-limite dos que são sobre os dados pessoais, e quantos a têm perto ou já a passaram
    rows.forEach((r) => { if (r.prazo_at) Object.assign(r, { prazo: diaDoPrazo(r.prazo_at), prazoAviso: avisoDoPrazo(r.prazo_at, agora) }); });
    return json({
      pedidos: tipo === 'pessoas' ? ordenarCaixa(pedidos) : pedidos, papel: eu.papel, categorias: cats,
      dadosAAcabar: tipo === 'pessoas' && veDados ? await prazosAAcabar(env, agora) : 0,
      comProducao, semProducao: daProducao.falhou,
    });
  }

  /* ---- um erro de produção, visto do dev (KAN-507) ----
     O GET lê-o; o POST deixa escrito o estado que se pede, com o rasto
     primeiro, e é a produção que o aplica. Na produção esta rota não existe:
     lá o erro é um pedido como os outros. */
  const mDeProducao = /^\/api\/equipa\/erros-de-producao\/([^/]+)$/.exec(path);
  if (mDeProducao && (method === 'GET' || method === 'POST')) {
    if (ambienteDaEquipa(env) === 'producao') return err(404, 'Rota desconhecida.');
    const id = decodeURIComponent(mDeProducao[1]);
    if (badId(id)) return err(400, 'Id inválido.');
    const r = await erroDeProducao(env, id, cats);
    if (r.falhou) return err(503, 'A base da equipa não respondeu. Tenta de novo.');
    if (!r.erro) return err(404, 'Esse erro de produção não existe, ou já saiu daqui.');
    if (method === 'GET') return json({ erro: r.erro });
    const b = await body(request);
    const novo = String((b && b.estado) || '');
    if (!Object.prototype.hasOwnProperty.call(ESTADOS_A_PEDIR, novo)) return err(400, 'Estado desconhecido.');
    if (novo === r.erro.status) return err(409, 'Este erro já está assim: abre-o de novo.');
    if (!(await auditar(env, eu, 'erro-de-producao.' + ESTADOS_A_PEDIR[novo], r.erro.id, r.erro.status + ' → ' + novo))) {
      return err(500, 'A auditoria não está a escrever: sem rasto não se mexe no erro.');
    }
    if (!(await pedirEstado(env, eu, id, novo))) return err(404, 'Esse erro de produção já saiu daqui.');
    return json({ erro: (await erroDeProducao(env, id, cats)).erro });
  }

  /* ---- um pedido, com o fio e a ficha de quem escreveu ---- */
  const mDetalhe = /^\/api\/equipa\/pedidos\/([^/]+)$/.exec(path);
  if (mDetalhe && method === 'GET') {
    const id = decodeURIComponent(mDetalhe[1]);
    if (badId(id)) return err(400, 'Id inválido.');
    const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
    if (!t) return err(404, 'Pedido não encontrado.');
    if (!vePedido(papeisDaSessao(eu), t)) return err(403, 'Esse pedido é de outro papel.');
    const msgs = await fioDoPedido(env, id);
    const outros = (await env.DB.prepare(
      `SELECT id, subject, status, created_at FROM tickets
        WHERE user_id = ? AND id <> ? AND category = 'user' AND ` + sqlDosPedidos(papeisDaSessao(eu)) + ` ORDER BY created_at DESC LIMIT 10`
    ).bind(t.user_id, id).all()).results;
    const resposta = { pedido: t, msgs, quem: await ficha(env, t.user_id, eu), outros, capturas: (await capturasDosPedidos(env, [id]))(id, null) };
    // nos pedidos das pessoas, o pedido para ver a conta (KAN-528): o estado e se se pode pedir
    if (t.category === 'user') {
      resposta.campos = camposDoPedido(eu, t, (resposta.quem && resposta.quem.nome) || '', await versaoDaApp(env, url));
      // de quem é a vez, para a linha da lista ao lado acompanhar
      const ultima = msgs.filter((m) => m.tipo !== 'nota').pop() || {};
      const pd = eDeDados(t) ? await dadosDoPedido(env, t.id) : null;
      resposta.vez = vezDoPedido(Object.assign({ ultima_de: ultima.tipo || null, ultima_em: ultima.at || null, espera_em: await esperaDoPedido(env, t.id), prorrogado_at: pd && pd.prorrogado_at }, t), now());
    }
    if (eDeDados(t)) resposta.dados = await dadosParaAEquipa(env, eu, t);
    else if (t.category === 'user') {
      resposta.conta = await contaDoPedido(env, eu, t, resposta.quem);
      // os pedidos do mesmo problema, e o principal ou o cartão a que está junto (KAN-531)
      resposta.grupo = await grupoDoPedido(env, t, papeisDaSessao(eu));
      resposta.erros = await errosAntesDoPedido(env, t, cats);
    }
    // fora de produção, a chave do cartão do pedido no kanban (o «Cartão KAN-N»)
    if (env.ENV_NAME) resposta.cartao = await cartaoDoPedidoNoKanban(env, id);
    // na produção, onde não há kanban, em que ponto ele está (KAN-504)
    if (t.category === 'user') resposta.ponto = await pontoDoPedido(env, t);
    return json(resposta);
  }

  /* ---- uma captura de ecrã de um pedido (KAN-533): só para quem o vê ---- */
  const mCaptura = /^\/api\/equipa\/pedidos\/([^/]+)\/capturas\/([^/]+)$/.exec(path);
  if (mCaptura && method === 'GET') {
    const id = decodeURIComponent(mCaptura[1]);
    const t = badId(id) ? null : await env.DB.prepare('SELECT category, kind FROM tickets WHERE id = ?').bind(id).first();
    const a = t && vePedido(papeisDaSessao(eu), t) ? await capturaParaAbrir(env, decodeURIComponent(mCaptura[2]), { pedido: id }) : null;
    return a ? respostaDoAnexo(env, a) : err(404, 'Captura não encontrada.');
  }

  /* ---- pedir à pessoa para ver a conta, num pedido dela (KAN-528) ----
     Só o suporte e o master (no dev, só o master), só num pedido de uma
     pessoa por concluir, tomado e aceite (foraDeOrdem), de uma conta nem
     apagada nem suspensa, e sem outro pedido à espera ou autorização em vigor
     nesse pedido, com o motivo (5 a 300 caracteres, KAN-527-7), que a pessoa
     lê no pedido e no email antes de autorizar. A auditoria primeiro (o id do
     pedido e o motivo, que é texto da equipa; o assunto é texto da pessoa e
     não entra), depois o travão por conta (autzp:), depois o pedido e o
     email. A pessoa autoriza ou recusa no próprio pedido, na app
     (rotas/autorizacao.js). */
  const mPedirConta = /^\/api\/equipa\/pedidos\/([^/]+)\/pedir-conta$/.exec(path);
  if (mPedirConta && method === 'POST') {
    const id = decodeURIComponent(mPedirConta[1]);
    if (badId(id)) return err(400, 'Id inválido.');
    const papel = papelQueVe(env, eu);
    if (!papel) return err(403, 'Pedir para ver a conta é só do suporte e do master.');
    const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
    if (!t) return err(404, 'Pedido não encontrado.');
    if (!vePedido(papeisDaSessao(eu), t)) return err(403, 'Esse pedido é de outro papel.');
    if (t.category !== 'user') return err(400, 'Só se pede para ver a conta num pedido de uma pessoa: os erros não têm a quem pedir.');
    const quem = await ficha(env, t.user_id, eu);
    const antes = await contaDoPedido(env, eu, t, quem);
    if (!antes.pode) return err(409, antes.porque);
    const b = await body(request);
    const motivo = String((b && b.motivo) || '').trim().replace(/\s+/g, ' ').slice(0, MOTIVO_MAX);
    if (motivo.length < MOTIVO_MIN) return err(400, 'Escreve o motivo, com ' + MOTIVO_MIN + ' caracteres ou mais: a pessoa lê-o antes de autorizar.');
    const agora = now();
    // a auditoria antes do travão: uma tentativa recusada também deixa quem
    // tentou (a revisão de segurança, A2)
    if (!(await auditar(env, eu, 'conta.pedir', t.user_id, 'pedido ' + id + ' · ' + motivo))) {
      return err(500, 'A auditoria não está a escrever: sem rasto não se pede nada.');
    }
    if (!(await rateLimit(env, 'autzp:' + t.user_id, PEDIDOS_DE_CONTA, JANELA_PEDIDOS_DE_CONTA_S))) {
      return err(429, 'Já se pediu para ver esta conta ' + PEDIDOS_DE_CONTA + ' vezes nas últimas 24 horas. Espera pela resposta da pessoa, ou fala com ela no pedido.');
    }
    await podarAutorizacoes(env, agora, t.user_id);
    const nova = await pedirAutorizacao(env, { userId: t.user_id, pedidoId: id, quem: eu.discordId, nome: eu.nome, motivo, agora });
    if (!nova) {
      // o pedido mudou entre a leitura e a escrita: diz-se o que mudou
      const t2 = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
      const depois = t2 ? await contaDoPedido(env, eu, t2, quem) : null;
      return err(409, (depois && depois.porque) || 'Já há um pedido à espera ou uma autorização em vigor neste pedido.');
    }
    await avisarPedidoDeConta(env, ctx, t, motivo);
    return json({ conta: await contaDoPedido(env, eu, t, quem) }, 201);
  }

  /* ---- juntar um pedido a outro ou a um cartão, e separá-lo (KAN-531) ----
     É triagem, como as notas: não pede que o pedido esteja tomado, e não muda
     mais nada nele. A auditoria primeiro, só com ids. */
  const mJuntar = /^\/api\/equipa\/pedidos\/([^/]+)\/(juntar|separar)$/.exec(path);
  if (mJuntar && method === 'POST') {
    const id = decodeURIComponent(mJuntar[1]);
    if (badId(id)) return err(400, 'Id inválido.');
    const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
    if (!t) return err(404, 'Pedido não encontrado.');
    if (!vePedido(papeisDaSessao(eu), t)) return err(403, 'Esse pedido é de outro papel.');
    // cada um tem a sua data-limite e a sua resposta (KAN-525)
    if (eDeDados(t)) return err(400, 'Um pedido sobre os dados pessoais não se junta a outro: responde-se a cada um.');
    if (t.category !== 'user') return err(400, 'Só se juntam os pedidos das pessoas: os erros iguais já vêm agrupados.');
    const b = await body(request);
    const semRasto = 'A auditoria não está a escrever: sem rasto não se mexe no pedido.';
    if (mJuntar[2] === 'separar') {
      const de = b && b.de === 'cartao' ? 'cartao' : 'pedido';
      const estava = de === 'cartao' ? t.cartao : t.junto_a;
      if (estava == null) return err(409, 'Este pedido já está separado.');
      if (!(await auditar(env, eu, 'pedido.separar', id, de === 'cartao' ? chaveDe(estava) : 'do pedido ' + estava))) return err(500, semRasto);
      if (!(await separar(env, id, de))) return err(409, 'Este pedido já está separado.');
    } else {
      const a = String((b && b.a) || '').trim();
      const numero = numeroDoCartao(a), comeco = idProcurado(a);
      // um número de 8 algarismos é o começo de um pedido; menos do que isso é um cartão
      if (!numero && !comeco) return err(400, 'Escreve o número do pedido, como #1A2B3C4D, ou o do cartão, como KAN-12.');
      if (t.status === 'concluido') return err(409, 'Este pedido está concluído: reabre-o antes de o juntar.');
      if (t.junto_a) return err(409, 'Este pedido já está junto a outro. Separa-o primeiro.');
      if (numero) {
        // no dev o kanban está à mão: um número que não existe é um engano. Na produção não há kanban
        if (env.ENV_NAME && !(await env.DB.prepare('SELECT 1 AS n FROM kanban_cartoes WHERE numero = ? AND removed_at IS NULL').bind(numero).first())) {
          return err(404, 'Não há nenhum cartão ' + chaveDe(numero) + ' no kanban.');
        }
        if (!(await auditar(env, eu, 'pedido.juntar', id, 'ao cartão ' + chaveDe(numero)))) return err(500, semRasto);
        if (!(await juntarAoCartao(env, id, numero))) return err(409, 'O pedido mudou entretanto, ou o cartão já tem ' + MAX_JUNTOS + ' pedidos.');
      } else {
        const p = await pedidoPeloComeco(env, comeco);
        if (!p) return err(404, 'Não há nenhum pedido com esse número.');
        if (p.varios) return err(409, 'Há mais do que um pedido a começar assim. Escreve mais algarismos do número.');
        if (!vePedido(papeisDaSessao(eu), p)) return err(403, 'Esse pedido é de outro papel.');
        if (p.kind === 'dados') return err(400, 'Esse pedido é sobre os dados pessoais, e não se junta a outros.');
        if (p.id === id) return err(400, 'É este mesmo pedido. Escreve o número do outro.');
        if (t.cartao != null) return err(409, 'Este pedido está ligado a um cartão. Separa-o primeiro, ou junta o outro a este.');
        if (p.status === 'concluido') return err(409, 'Esse pedido já está concluído: junta a um por concluir.');
        if (p.junto_a) return err(409, 'Esse pedido já está junto a outro. Junta ao principal: #' + String(p.junto_a).slice(0, 8).toUpperCase() + '.');
        if (!(await auditar(env, eu, 'pedido.juntar', id, 'ao pedido ' + p.id))) return err(500, semRasto);
        if (!(await juntarAoPedido(env, id, p.id))) {
          return err(409, 'Não se juntou: este pedido tem outros juntos a ele, o principal já tem ' + MAX_JUNTOS + ', ou um dos dois mudou entretanto.');
        }
      }
    }
    return json({ ok: true });
  }

  /* ---- a mesma resposta a todos os pedidos de um grupo (KAN-531) ----
     Segue o caminho do pedido de onde se envia (foraDeOrdem, como o concluir),
     e só chega aos que o back office mostrou a quem envia (vistos), cada um
     com a última mensagem lida. Os que mudaram entretanto ficam por enviar, e
     a resposta diz quantos. */
  const mTodos = /^\/api\/equipa\/pedidos\/([^/]+)\/enviar-a-todos$/.exec(path);
  if (mTodos && method === 'POST') {
    const id = decodeURIComponent(mTodos[1]);
    if (badId(id)) return err(400, 'Id inválido.');
    const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
    if (!t) return err(404, 'Pedido não encontrado.');
    if (!vePedido(papeisDaSessao(eu), t)) return err(403, 'Esse pedido é de outro papel.');
    if (t.category !== 'user') return err(400, 'Só se responde a todos nos pedidos das pessoas.');
    const fora = foraDeOrdem(t, eu, 'fechar');
    if (fora) return err(fora.status, fora.erro);
    const b = await body(request);
    const texto = String((b && b.texto) || '').trim().slice(0, 2000);
    if (!texto) return err(400, 'Escreve a resposta.');
    const vistos = new Map((Array.isArray(b.vistos) ? b.vistos : []).filter((v) => v && typeof v.id === 'string').map((v) => [v.id, String(v.ultima || '')]));
    const abertos = (await grupoDoPedido(env, t, papeisDaSessao(eu))).juntos.filter((p) => p.status !== 'concluido');
    if (!abertos.length) return err(409, 'Não há outros pedidos por concluir juntos a este.');
    if (abertos.length + 1 > MAX_JUNTOS) return err(409, 'São ' + (abertos.length + 1) + ' pedidos, e de uma vez vão até ' + MAX_JUNTOS + '. Separa alguns primeiro.');
    /* cada pessoa com os valores dela: os campos trocam-se aqui, e não no ecrã,
       para o nome e o número de um pedido não chegarem aos outros (KAN-520) */
    const versao = await versaoDaApp(env, url), donoDeste = await env.DB.prepare('SELECT name FROM users WHERE id = ?').bind(t.user_id).first();
    const para = (p, nome, ultima) => ({ id: p.id, ultima, texto: trocarCampos(texto, camposDoPedido(eu, p, nome, versao)) });
    const envios = [para(t, (donoDeste && donoDeste.name) || '', String((b && b.ultima) || ''))]
      .concat(abertos.filter((p) => vistos.has(p.id)).map((p) => para(p, p.nomeDaConta, vistos.get(p.id))));
    if (envios.length < 2) return err(409, 'Os pedidos juntos mudaram entretanto: abre o pedido de novo.');
    const faltam = [...new Set(envios.flatMap((e) => camposPorTrocar(e.texto)))].filter((c) => texto.includes(c));
    if (faltam.length) return json({ error: fraseDosCampos(faltam), erro: 'campos-por-trocar', campos: faltam }, 400);
    if (envios.some((e) => e.texto.length > 2000)) return err(400, 'Com os campos trocados, a resposta passa dos 2000 caracteres. Encurta-a.');
    if (!(await auditar(env, eu, 'pedido.enviar-a-todos', id, envios.length + ' pedidos · ' + cortar(texto, 120)))) {
      return err(500, 'A auditoria não está a escrever: sem rasto não se envia nada.');
    }
    const foram = await enviarATodos(env, eu, t, envios);
    if (!foram.length) {
      const t2 = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
      const f2 = foraDeOrdem(t2, eu, 'fechar');
      return f2 ? err(f2.status, f2.erro)
        : json({ error: 'A pessoa escreveu entretanto. Lê a mensagem nova antes de continuar: o teu texto fica na caixa.', erro: 'mensagem-nova' }, 409);
    }
    await avisarDonos(env, ctx, envios.filter((e) => foram.indexOf(e.id) > -1));
    for (const um of foram) {
      const novo = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(um).first();
      await fecharVistasDoConcluido(env, novo);
      await kanbanDoPedido(env, eu, 'fechar', novo);
    }
    if (env.ENV_NAME) await avisarProducao(env, ctx);
    return json({ enviados: foram.length, porEnviar: abertos.filter((p) => foram.indexOf(p.id) < 0).map((p) => ({ id: p.id, subject: p.subject })) });
  }

  /* ---- mais dois meses para responder a um pedido sobre os dados (KAN-525) ----
     A pessoa recebe o motivo como resposta, na app e por email. */
  const mProrrogar = /^\/api\/equipa\/pedidos\/([^/]+)\/prorrogar$/.exec(path);
  if (mProrrogar && method === 'POST') {
    const r = await pedidoDeDadosAberto(env, eu, decodeURIComponent(mProrrogar[1]));
    if (r.recusa) return r.recusa;
    const b = await body(request), motivo = String((b && b.motivo) || '').trim(), agora = now();
    if (motivo.length < 10 || motivo.length > 1000) return err(400, 'Escreve porque precisas de mais tempo, entre 10 e 1000 caracteres: a pessoa lê-o.');
    if (r.p.prorrogado_at != null) return err(409, 'O prazo deste pedido já foi prorrogado. Só se prorroga uma vez.');
    if (agora > r.p.prazo_at) return err(409, 'O prazo já passou, e já não se prorroga. Responde à pessoa.');
    const ate = diaDoPrazo(prazoDoPedido(inicioDoPrazo(r.p), 3));
    const texto = 'Precisamos de mais tempo para responder a este pedido. Respondemos até ' + ate.split('-').reverse().join('/') + '.\n\n' + motivo;
    if (!(await auditar(env, eu, 'dados.prorrogar', r.t.id, 'até ' + ate))) return err(500, 'A auditoria não está a escrever: sem rasto não se prorroga.');
    if (!(await prorrogar(env, eu, r.p, texto, agora))) return err(409, 'Este pedido mudou entretanto: abre-o de novo.');
    await avisarDono(env, ctx, r.t, texto);
    return json({ ok: true });
  }

  /* ---- enviar a cópia dos dados a quem a pediu (KAN-523) ----
     Só o master e o admin, só num pedido de uma cópia. Faz-se aqui e fica no
     pedido da pessoa, que é a única a descarregá-la (rotas/tickets.js); esta
     resposta não a traz, nem diz onde está. */
  const mCopia = /^\/api\/equipa\/pedidos\/([^/]+)\/copia$/.exec(path);
  if (mCopia && method === 'POST') {
    if (!podeNosDados(eu.papeis || eu.papel, 'tratar')) return err(403, 'Enviar a cópia dos dados é só do master e do admin.');
    const r = await pedidoDeDadosAberto(env, eu, decodeURIComponent(mCopia[1]));
    if (r.recusa) return r.recusa;
    if (r.p.direito !== 'copia') return err(400, 'Este pedido não é de uma cópia dos dados.');
    const b = await body(request), motivo = String((b && b.motivo) || '').trim().slice(0, 300);
    if (motivo.length < 5) return err(400, 'Escreve o motivo: fica no rasto.');
    const u = await env.DB.prepare('SELECT id, email, name, suspended_at FROM users WHERE id = ? AND deleted_at IS NULL').bind(r.t.user_id).first();
    if (!u) return err(409, 'Essa conta já foi apagada.');
    if (u.suspended_at) return err(409, 'A conta está suspensa, e a pessoa não entra para a descarregar. Reativa-a primeiro.');
    if (!(await auditar(env, eu, 'dados.copia', u.id, 'pedido ' + r.t.id + ' · ' + motivo))) return err(500, 'A auditoria não está a escrever: sem rasto não se envia a cópia.');
    const agora = now();
    let copia;
    try {
      copia = await guardarCopia(env, { id: u.id, email: u.email, name: u.name }, r.t.id, agora, rotasEstado);
    } catch (e) {
      registarErro('dados: a cópia não se fez', e);
      await auditar(env, eu, 'dados.copia.falhou', u.id, 'pedido ' + r.t.id);
      return err(500, 'A cópia não se fez. Tenta de novo.');
    }
    const ate = diaDoPrazo(copia.expira).split('-').reverse().join('/');
    const texto = 'A cópia dos teus dados está pronta. Descarrega-a neste pedido até ' + ate + '. Só tu a podes abrir, com a sessão iniciada.\n\n' +
      'Para que usamos os teus dados, com quem os partilhamos e durante quanto tempo os guardamos está na Política de Privacidade, em Definições → Ajuda e sugestões.';
    const [, up] = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) SELECT ?, ?, 'resposta', ?, ?, ?, ?, ?
          WHERE EXISTS (SELECT 1 FROM tickets WHERE id = ? AND status <> 'concluido')`
      ).bind(crypto.randomUUID(), r.t.id, texto, eu.discordId || '?', eu.nome || '', eu.papel || '', agora, r.t.id),
      env.DB.prepare("UPDATE tickets SET status = 'resolucao', reply = ?, updated_at = ? WHERE id = ? AND status <> 'concluido'").bind(texto, agora, r.t.id),
    ]);
    if (!up || !up.meta || !(up.meta.changes >= 1)) {
      await largarCopia(env, copia.id);
      return err(409, 'Este pedido mudou entretanto: abre-o de novo.');
    }
    await auditar(env, eu, 'dados.copia.feito', u.id, 'pedido ' + r.t.id + ' · até ' + ate);
    const { emailCopiaPronta } = await import('./lib/correio.js');
    const envio = emailCopiaPronta(env, u.email, r.t.id, ate);
    if (ctx && ctx.waitUntil) ctx.waitUntil(envio); else await envio;
    return json({ ok: true, ate });
  }

  /* ---- apagar a conta de quem o pediu, no pedido (KAN-525) ----
     Só o master e o admin, só num pedido para apagar, e com o email exato
     da conta. É a mesma ação da ficha; o pedido sai com a conta, e a resposta
     vai por email. */
  const mApagar = /^\/api\/equipa\/pedidos\/([^/]+)\/apagar-conta$/.exec(path);
  if (mApagar && method === 'POST') {
    if (!podeNosDados(eu.papeis || eu.papel, 'tratar')) return err(403, 'Apagar a conta é só do master e do admin.');
    const r = await pedidoDeDadosAberto(env, eu, decodeURIComponent(mApagar[1]));
    if (r.recusa) return r.recusa;
    if (r.p.direito !== 'apagar') return err(400, 'Este pedido não é para apagar os dados.');
    const b = await body(request), motivo = String((b && b.motivo) || '').trim().slice(0, 300);
    if (motivo.length < 5) return err(400, 'Escreve o motivo: fica no rasto.');
    const u = await env.DB.prepare('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL').bind(r.t.user_id).first();
    if (!u) return err(409, 'Essa conta já foi apagada.');
    if (String((b && b.valor) || '').trim().toLowerCase() !== String(u.email).toLowerCase()) return err(400, 'Para apagar, escreve o email exato da conta.');
    // não se desfaz: só com a conversa toda lida, como responder e concluir (KAN-534)
    if (!(await env.DB.prepare(`SELECT 1 AS n FROM tickets WHERE id = ?${sqlSemMensagemNova(true)}`).bind(r.t.id, String((b && b.ultima) || '')).first())) {
      return json({ error: 'A pessoa escreveu entretanto. Lê a mensagem nova antes de apagar a conta.', erro: 'mensagem-nova' }, 409);
    }
    if (!(await auditar(env, eu, 'conta.apagar', u.id, 'pedido ' + r.t.id + ' · ' + motivo))) return err(500, 'A auditoria não está a escrever: sem rasto não se mexe em contas.');
    try {
      await ACOES_DE_CONTA.apagar(env, u, b.valor);
    } catch (e) {
      registarErro('dados: a conta não se apagou', e);
      await auditar(env, eu, 'conta.apagar.falhou', u.id, null);
      return err(500, 'A conta não se apagou. Tenta de novo.');
    }
    await auditar(env, eu, 'conta.apagar.feito', u.id, 'pedido ' + r.t.id);
    const { emailContaApagada } = await import('./lib/correio.js');
    const envio = emailContaApagada(env, u.email);
    if (ctx && ctx.waitUntil) ctx.waitUntil(envio); else await envio;
    return json({ ok: true });
  }

  /* ---- agir sobre um pedido ---- */
  const mAcao = /^\/api\/equipa\/pedidos\/([^/]+)\/(responder|fechar|reabrir|nota|atribuir|aceitar|recusar|categoria)$/.exec(path);
  if (mAcao && method === 'POST') {
    const id = decodeURIComponent(mAcao[1]), acao = mAcao[2];
    if (badId(id)) return err(400, 'Id inválido.');
    const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
    if (!t) return err(404, 'Pedido não encontrado.');
    if (!vePedido(papeisDaSessao(eu), t)) return err(403, 'Esse pedido é de outro papel.');
    // o caminho de um pedido de uma pessoa: tomar, decidir, e só depois o resto
    const fora = foraDeOrdem(t, eu, acao);
    if (fora) return err(fora.status, fora.erro);
    const euId = eu.discordId || '?';
    /* Quando o UPDATE guardado não muda nada, o pedido mudou entre a leitura
       e a escrita: lê-se de novo e diz-se porquê (a frase do caminho), ou a
       frase dada. */
    const mudouEntretanto = async (outra) => {
      const t2 = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
      const f2 = foraDeOrdem(t2, eu, acao);
      if (!f2 && await escreveuEntretanto()) return json({ error: MENSAGEM_NOVA, erro: 'mensagem-nova' }, 409);
      return err(409, f2 ? f2.erro : outra);
    };

    const b = await body(request);
    const texto = String((b && b.texto) || '').trim().slice(0, 2000);
    const agora = now();
    // o que vai para uma pessoa não sai com um campo de resposta-tipo por trocar (KAN-520)
    if (t.category === 'user' && ['responder', 'fechar', 'recusar'].indexOf(acao) > -1) {
      const faltam = camposPorTrocar(texto);
      if (faltam.length) return json({ error: fraseDosCampos(faltam), erro: 'campos-por-trocar', campos: faltam }, 400);
    }
    /* responder, concluir e recusar só com a conversa toda lida: o back office
       diz em ultima o id da última mensagem da pessoa que mostrou, e uma mais
       recente trava a ação, sem gravar nada (KAN-534): a condição vai em cada
       escrita, e o mudouEntretanto diz porquê */
    const ver = t.category === 'user' && !!b && typeof b.ultima === 'string' && ['responder', 'fechar', 'recusar'].indexOf(acao) > -1;
    const vista = ver ? [b.ultima] : [];
    const escreveuEntretanto = async () => ver && !(await env.DB.prepare(
      `SELECT 1 AS n FROM tickets WHERE id = ?${sqlSemMensagemNova(ver)}`
    ).bind(id, ...vista).first());
    const MENSAGEM_NOVA = 'A pessoa escreveu entretanto. Lê a mensagem nova antes de continuar: o teu texto fica na caixa.';

    // uma mensagem no fio, com o texto da caixa (ou outro, quando se dá)
    const msg = (tipo, outro) => env.DB.prepare(
      'INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), id, tipo, outro == null ? texto : outro, eu.discordId || '?', eu.nome || '', eu.papel || '', agora).run();

    if (acao === 'nota') {
      if (!texto) return err(400, 'Escreve a nota.');
      await msg('nota');
      await auditar(env, eu, 'pedido.nota', id, cortar(texto, 120));
    } else if (acao === 'atribuir') {
      /* Tomar ou largar — e o UPDATE exige o estado que se leu, senão duas
         pessoas a clicar ao mesmo tempo ficavam ambas convencidas de que
         tomaram, e uma delas enganada. */
      const tomar = !(t.assignee === (eu.discordId || '?'));
      const r = await (tomar
        ? env.DB.prepare(
            'UPDATE tickets SET assignee = ?, assignee_nome = ?, updated_at = ? WHERE id = ? AND assignee IS NULL'
          ).bind(eu.discordId || '?', eu.nome || '', agora, id)
        : env.DB.prepare(
            'UPDATE tickets SET assignee = NULL, assignee_nome = NULL, updated_at = ? WHERE id = ? AND assignee = ?'
          ).bind(agora, id, eu.discordId || '?')
      ).run();
      if (!r.meta || r.meta.changes !== 1) {
        const agora2 = await env.DB.prepare('SELECT assignee_nome FROM tickets WHERE id = ?').bind(id).first();
        return err(409, ((agora2 && agora2.assignee_nome) || 'Outra pessoa') + ' chegou primeiro a este pedido.');
      }
      await auditar(env, eu, 'pedido.atribuir', id, tomar ? 'tomou' : 'largou');
    } else if (acao === 'aceitar' && t.category === 'seguranca') {
      /* Aceitar um ticket de segurança (um limite atingido): a resolução
         proposta é obrigatória — bloquear, contactar, subir o limite… — e é
         ela que se segue (o Claude, pelo scripts/ticket.mjs, só pega nos
         aceites). Grava-se nas colunas da aceitação (accepted_changes é a
         proposta) e fica numa nota interna. As mesmas guardas do aceitar. */
      if (!texto) return err(400, 'Escreve a resolução proposta: é ela que se segue.');
      const r = await env.DB.prepare(
        `UPDATE tickets SET accepted_at = ?, accepted_by = ?, accepted_by_nome = ?, accepted_changes = ?, updated_at = ?
          WHERE id = ? AND accepted_at IS NULL AND refused_at IS NULL AND status <> 'concluido'`
      ).bind(agora, eu.discordId || '?', eu.nome || '', texto, agora, id).run();
      if (!r.meta || r.meta.changes !== 1) {
        return err(409, t.accepted_at ? 'Este ticket já foi aceite' + (t.accepted_by_nome ? ' por ' + t.accepted_by_nome : '') + '.'
          : t.refused_at ? 'Este ticket foi recusado' + (t.refused_by_nome ? ' por ' + t.refused_by_nome : '') + '.'
            : 'Um ticket concluído não se aceita: reabre-o primeiro.');
      }
      await msg('nota', 'Resolução proposta: ' + texto);
      await auditar(env, eu, 'pedido.decidir', id, cortar(texto, 120));
    } else if (acao === 'recusar' && t.category === 'seguranca') {
      /* Recusar um ticket de segurança (um falso alarme): a justificação é
         obrigatória e fica numa nota interna. Conclui-o, e larga a resolução
         proposta, se havia. Não há pessoa a quem responder: nem reply, nem
         email. Se o limite voltar a ser atingido, reabre-se sem decisão
         (lib/limites.js). */
      if (!texto) return err(400, 'Escreve porque se recusa: fica no ticket.');
      if (t.status === 'concluido') return err(409, 'Este ticket já está concluído.');
      const [, up] = await env.DB.batch([
        env.DB.prepare(
          'INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(crypto.randomUUID(), id, 'nota', 'Recusado: ' + texto, eu.discordId || '?', eu.nome || '', eu.papel || '', agora),
        env.DB.prepare(
          `UPDATE tickets SET status = 'concluido', refused_at = ?, refused_by = ?, refused_by_nome = ?,
                  accepted_at = NULL, accepted_by = NULL, accepted_by_nome = NULL, accepted_changes = NULL,
                  updated_at = ?
            WHERE id = ? AND status <> 'concluido'`
        ).bind(agora, eu.discordId || '?', eu.nome || '', agora, id),
      ]);
      if (!up || !up.meta || up.meta.changes !== 1) return err(409, 'Este ticket já está concluído.');
      await auditar(env, eu, 'pedido.arquivar', id, cortar(texto, 120));
    } else if (acao === 'aceitar') {
      /* A decisão sobre um pedido de uma pessoa: só os aceites se
         implementam (o Claude, pelo scripts/ticket.mjs, só pega nesses).
         Fica quem aceitou e quando, e as alterações que pediu (opcionais:
         aceitar com alterações, que mandam mais do que o pedido), também como
         nota interna no fio. Como no atribuir, o UPDATE exige o estado
         que se leu: dois a carregar ao mesmo tempo não ficam ambos
         registados, e um pedido recusado ou concluído, ou que entretanto
         deixou de ser de quem aceita, não se aceita. Aceite, a pessoa vê-o
         «Em resolução» (lib/caixa-pedidos.js:estadoParaAPessoa). */
      if (t.category !== 'user') return err(400, 'Só os pedidos das pessoas se aceitam: os erros não passam por aqui.');
      const r = await env.DB.prepare(
        `UPDATE tickets SET accepted_at = ?, accepted_by = ?, accepted_by_nome = ?, accepted_changes = ?, updated_at = ?
          WHERE id = ? AND accepted_at IS NULL AND refused_at IS NULL AND status <> 'concluido' AND assignee = ?`
      ).bind(agora, euId, eu.nome || '', texto || null, agora, id, euId).run();
      if (!r.meta || r.meta.changes !== 1) {
        if (t.accepted_at == null && t.refused_at == null && t.status !== 'concluido') return mudouEntretanto('Este pedido mudou entretanto: abre-o de novo.');
        return err(409, t.accepted_at ? 'Este pedido já foi aceite' + (t.accepted_by_nome ? ' por ' + t.accepted_by_nome : '') + '.'
          : t.refused_at ? 'Este pedido foi recusado' + (t.refused_by_nome ? ' por ' + t.refused_by_nome : '') + '.'
            : 'Um pedido concluído não se aceita: reabre-o primeiro.');
      }
      if (texto) {
        await env.DB.prepare(
          'INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(crypto.randomUUID(), id, 'nota', 'Aceite com alterações: ' + texto, eu.discordId || '?', eu.nome || '', eu.papel || '', agora).run();
      }
      await auditar(env, eu, 'pedido.aceitar', id, texto ? cortar(texto, 120) : null);
    } else if (acao === 'recusar') {
      /* Recusar fecha o pedido, sempre com uma justificação: a pessoa
         recebe-a como resposta (na app e por email), e fica quem recusou e
         quando. Larga a aceitação, se houver (quem aceitou mudou de ideia), e
         a resposta proposta, que deixou de ser verdade. */
      if (t.category !== 'user') return err(400, 'Só os pedidos das pessoas se recusam: os erros fecham-se.');
      if (!texto) return err(400, 'Escreve porque é recusado: a pessoa recebe a justificação.');
      if (t.status === 'concluido') return err(409, 'Este pedido já está concluído.');
      const [, up] = await env.DB.batch([
        // só quem o tomou recusa, e a mensagem e o UPDATE voltam a exigi-lo (a guarda da corrida)
        env.DB.prepare(
          `INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) SELECT ?, ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS (SELECT 1 FROM tickets WHERE id = ? AND status <> 'concluido' AND assignee = ?${sqlSemMensagemNova(ver)})`
        ).bind(crypto.randomUUID(), id, 'resposta', texto, euId, eu.nome || '', eu.papel || '', agora, id, euId, ...vista),
        env.DB.prepare(
          `UPDATE tickets SET status = 'concluido', reply = ?, refused_at = ?, refused_by = ?, refused_by_nome = ?,
                  accepted_at = NULL, accepted_by = NULL, accepted_by_nome = NULL, accepted_changes = NULL,
                  draft_reply = NULL, draft_at = NULL, updated_at = ?
            WHERE id = ? AND status <> 'concluido' AND assignee = ?${sqlSemMensagemNova(ver)}`
        ).bind(texto, agora, euId, eu.nome || '', agora, id, euId, ...vista),
      ]);
      // < 1 e não !== 1: na D1 o changes conta também as linhas do gatilho da 0043 (autorizacao_fim_do_pedido)
      if (!up || !up.meta || !(up.meta.changes >= 1)) return mudouEntretanto('Este pedido já está concluído.');
      await auditar(env, eu, 'pedido.recusar', id, cortar(texto, 120));
      await avisarDono(env, ctx, t, texto);
    } else if (acao === 'categoria') {
      const nova = String((b && b.categoria) || '').trim();
      if (CATEGORIAS.indexOf(nova) < 0) return err(400, 'Categoria desconhecida.');
      if (nova === t.category) return err(400, 'Já está nessa categoria.');
      /* A categoria 'user' é também o interruptor do que a pessoa vê na
         Ajuda da app. Tirar um pedido de 'user' fazia-o desaparecer (com a
         resposta) do ecrã de quem o escreveu; passar um erro para 'user'
         punha um stack trace na Ajuda de uma pessoa real. Entre os dois
         mundos não se muda — para "isto afinal é um bug", responde-se à
         pessoa e deixa-se uma nota interna. */
      if ((nova === 'user') !== (t.category === 'user')) {
        return err(400, 'Entre pedidos de pessoas e categorias técnicas não se muda: ' +
          'a categoria decide o que a pessoa vê na app. Responde e deixa uma nota interna.');
      }
      await env.DB.prepare('UPDATE tickets SET category = ?, updated_at = ? WHERE id = ?')
        .bind(nova, agora, id).run();
      await auditar(env, eu, 'pedido.categoria', id, t.category + ' → ' + nova);
    } else {
      /* responder, fechar, reabrir. A resposta entra no fio E na coluna
         reply — a app do utilizador lê a reply, e passa a ser sempre a
         última resposta em vez de a única. Enviar uma resposta larga a
         proposta do Claude (já foi lida e enviada, como estava ou mudada);
         reabrir larga a recusa, para o pedido se poder decidir de novo. */
      const estado = acao === 'fechar' ? 'concluido' : acao === 'reabrir' ? 'criado' : 'resolucao';
      if (acao === 'responder' && !texto) return err(400, 'Escreve a resposta.');
      // a lei pede uma resposta: um pedido sobre os dados não se conclui em silêncio
      if (acao === 'fechar' && eDeDados(t) && !texto && !(await jaRespondido(env, id))) return err(400, 'Escreve a resposta: um pedido sobre os dados pessoais não se conclui sem uma.');
      // um ticket de segurança sem decisão só sai pelo Recusar, que pede a justificação
      if (acao === 'fechar' && t.category === 'seguranca' && t.accepted_at == null && t.status !== 'concluido') {
        return err(400, 'Um ticket de segurança por decidir não se conclui assim: aceita-o, ou recusa-o com a justificação.');
      }
      /* Numa só transação: com dois statements soltos, um erro entre eles
         deixava o fio e a coluna reply a contarem histórias diferentes —
         e o retry de quem viu o 500 duplicava a mensagem no fio.
         Num pedido de uma pessoa, responder e concluir seguem o caminho
         (foraDeOrdem), e a mensagem e o UPDATE repetem a condição: o pedido
         não muda entre a leitura e a escrita. Responder antes de decidir (para
         perguntar o que falta) não o passa a «Em resolução»: a decisão ainda
         não foi tomada. */
      const guarda = sqlGuardaDaOrdem(t, acao) !== '';
      const novoEstado = guarda && acao === 'responder' && !eDeDados(t) ? "CASE WHEN accepted_at IS NOT NULL THEN 'resolucao' ELSE status END" : '?';
      const ops = [];
      if (texto) {
        ops.push(env.DB.prepare(
          `INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) SELECT ?, ?, ?, ?, ?, ?, ?, ?
            WHERE EXISTS (SELECT 1 FROM tickets WHERE id = ?${sqlGuardaDaOrdem(t, acao)}${sqlSemMensagemNova(ver)})`
        ).bind(crypto.randomUUID(), id, 'resposta', texto, euId, eu.nome || '', eu.papel || '', agora, id, ...vista));
      }
      const up = env.DB.prepare(
        `UPDATE tickets SET status = ${novoEstado}, reply = COALESCE(?, reply), updated_at = ?,
                draft_reply = CASE WHEN ? IS NULL THEN draft_reply END,
                draft_at = CASE WHEN ? IS NULL THEN draft_at END
                ${acao === 'reabrir' ? ', refused_at = NULL, refused_by = NULL, refused_by_nome = NULL' : ''}
          WHERE id = ?${sqlGuardaDaOrdem(t, acao)}${sqlSemMensagemNova(ver)}`
      );
      ops.push(novoEstado === '?' ? up.bind(estado, texto || null, agora, texto || null, texto || null, id, ...vista)
        : up.bind(texto || null, agora, texto || null, texto || null, id, ...vista));
      const rs = await env.DB.batch(ops);
      const feito = rs[rs.length - 1];
      /* o UPDATE guardado não mudou o pedido: mudou entre a leitura e a
         escrita. Mede-se «nenhuma linha» e não «uma linha»: na D1, concluir
         um pedido com uma autorização aberta conta também a linha que o
         gatilho da 0043 (autorizacao_fim_do_pedido) muda. */
      if (guarda && (!feito || !feito.meta || !(feito.meta.changes >= 1))) return mudouEntretanto('Este pedido mudou entretanto: abre-o de novo.');
      await auditar(env, eu, 'pedido.' + acao, id, texto ? cortar(texto, 120) : null);
      // a pessoa fica a saber por email que houve resposta (só nos pedidos de pessoas)
      if (texto) await avisarDono(env, ctx, t, texto);
    }

    const novo = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
    if (t.status !== 'concluido') await fecharVistasDoConcluido(env, novo);
    // o cartão do pedido no kanban acompanha (só no dev; nunca muda esta resposta)
    await kanbanDoPedido(env, eu, acao, novo);
    if (env.ENV_NAME && t.category === 'user') await avisarProducao(env, ctx);
    // na produção, o que muda num erro muda também na lista do dev (KAN-507)
    if (t.category !== 'user') await publicarErro(env, ctx, id);
    return json({ pedido: novo, msgs: await fioDoPedido(env, id) });
  }

  /* ---- respostas-tipo ---- */
  if (path === '/api/equipa/modelos' && method === 'GET') {
    const rows = (await env.DB.prepare(
      'SELECT id, titulo, texto, autor, at FROM reply_templates ORDER BY titulo LIMIT 50'
    ).all()).results;
    return json({ modelos: rows });
  }
  if (path === '/api/equipa/modelos' && method === 'POST') {
    const b = await body(request);
    const titulo = String((b && b.titulo) || '').trim().slice(0, 80);
    const texto = String((b && b.texto) || '').trim().slice(0, 2000);
    if (!titulo || !texto) return err(400, 'Um modelo precisa de título e de texto.');
    const id = crypto.randomUUID();
    await env.DB.prepare(
      'INSERT INTO reply_templates (id, titulo, texto, autor, at) VALUES (?, ?, ?, ?, ?)'
    ).bind(id, titulo, texto, eu.discordId || '?', now()).run();
    await auditar(env, eu, 'modelo.criar', id, titulo);
    return json({ id }, 201);
  }
  const mModelo = /^\/api\/equipa\/modelos\/([^/]+)$/.exec(path);
  if (mModelo && method === 'DELETE') {
    const id = decodeURIComponent(mModelo[1]);
    if (badId(id)) return err(400, 'Id inválido.');
    const m = await env.DB.prepare('SELECT autor, titulo FROM reply_templates WHERE id = ?').bind(id).first();
    if (!m) return err(404, 'Esse modelo não existe.');
    // apaga quem o escreveu, ou o master — não se apagam os modelos dos outros
    if (m.autor !== (eu.discordId || '?') && !eMaster(eu)) {
      return err(403, 'Esse modelo é de outra pessoa.');
    }
    await env.DB.prepare('DELETE FROM reply_templates WHERE id = ?').bind(id).run();
    await auditar(env, eu, 'modelo.apagar', id, m.titulo);
    return json({ ok: true });
  }

  /* ---- criar uma conta ---- */

  /* Criar uma conta pelo back office: só o master, com motivo, e sem
     nunca colidir — o email é único, e a resposta de uma colisão diz qual
     é a conta que já lá está. Os termos ficam por aceitar de propósito:
     quem entrar pela primeira vez aceita-os como toda a gente. */
  if (path === '/api/equipa/pessoas' && method === 'POST') {
    if (!eMaster(eu)) return err(403, 'Criar contas é só do master.');
    const b = await body(request);
    const email = String((b && b.email) || '').trim().toLowerCase();
    const nome = String((b && b.nome) || '').trim().slice(0, 120);
    const pass = String((b && b.password) || '');
    const motivo = String((b && b.motivo) || '').trim().slice(0, 300);
    if (motivo.length < 5) return err(400, 'Escreve o motivo — fica no rasto.');
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(400, 'Esse email não parece um email.');
    {
      const { dominioDaCasa } = await import('./lib/correio.js');
      if (dominioDaCasa(email)) return err(400, 'Os endereços @rendorium.com são da casa — as contas de teste nascem pelo /test.');
    }
    const { weakPassword } = await import('./lib/http.js');
    if (weakPassword(pass)) return err(400, 'Palavra-passe fraca: 8+ caracteres, com maiúscula, minúscula, número e símbolo.');
    const outro = await env.DB.prepare('SELECT id, deleted_at FROM users WHERE email = ?').bind(email).first();
    if (outro) {
      return err(409, 'Já existe uma conta com esse email: ' + outro.id + (outro.deleted_at ? ' (apagada — o email ficou na lápide?)' : '') + '.');
    }
    const registado = await auditar(env, eu, 'conta.criar', email, motivo);
    if (!registado) return err(500, 'A auditoria não está a escrever — sem rasto não se criam contas.');
    // a palavra-passe grava-se como as da app (auth.js:palavraNova): com PASS_PEPPER fica pass_v 2
    const { newUserId, palavraNova } = await import('./auth.js');
    const pw = await palavraNova(env, pass);
    const id = newUserId();
    // nasce com o email confirmado (migração 0027): quem a cria na equipa já conferiu o endereço
    const criada = now();
    await env.DB.prepare(
      'INSERT INTO users (id, email, name, pass_hash, pass_salt, pass_v, created_at, email_verified_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, email, nome || email.split('@')[0], pw.hash, pw.salt, pw.v, criada, criada).run();
    await auditar(env, eu, 'conta.criar.feito', id, email);
    return json({ id, email });
  }

  /* ---- procurar uma pessoa ---- */
  if (path === '/api/equipa/pessoas' && method === 'GET') {
    if (cats.indexOf('user') < 0) return err(403, 'O teu papel não vê pessoas.');
    const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
    if (q.length < 3) return err(400, 'Escreve pelo menos três caracteres.');
    const p = '%' + q + '%';
    const rows = (await env.DB.prepare(
      `SELECT id, name, email, created_at, deleted_at, suspended_at FROM users
        WHERE email LIKE ? OR name LIKE ? OR id = ?
        ORDER BY created_at DESC LIMIT 20`
    ).bind(p, p, q.toUpperCase()).all()).results;
    // procurar pessoas é tocar em dados pessoais: fica registado quem procurou o quê
    await auditar(env, eu, 'pessoa.procurar', null, q);
    return json({ pessoas: rows });
  }

  const mPessoa = /^\/api\/equipa\/pessoas\/([^/]+)$/.exec(path);
  if (mPessoa && method === 'GET') {
    if (cats.indexOf('user') < 0) return err(403, 'O teu papel não vê pessoas.');
    const id = decodeURIComponent(mPessoa[1]);
    if (badId(id)) return err(400, 'Id inválido.');
    const f = await ficha360(env, id, eu);
    if (!f || f.desconhecido) return err(404, 'Conta não encontrada.');
    // abrir a ficha completa de alguém também: é a leitura mais sensível daqui
    await auditar(env, eu, 'pessoa.ver', id, null);
    const pedidos = (await env.DB.prepare(
      `SELECT id, subject, status, kind, created_at FROM tickets
        WHERE user_id = ? AND category = 'user' AND ` + sqlDosPedidos(papeisDaSessao(eu)) + ` ORDER BY created_at DESC LIMIT 20`
    ).bind(id).all()).results;
    return json({ quem: f, pedidos, master: eMaster(eu), leitura: await leituraDaFicha(env, eu, f) });
  }

  /* ---- ver a conta como a pessoa, só de leitura (KAN-527, leitura.js) ----
     Só os papéis suporte e master, com a autorização em vigor que a pessoa
     deu num pedido dela (KAN-528) e o motivo. A auditoria primeiro: sem
     a linha conta.ver, não se abre nada. Devolve o endereço do bilhete, de
     uso único, que a janela nova abre no host da app. */
  const mVer = /^\/api\/equipa\/pessoas\/([^/]+)\/ver$/.exec(path);
  if (mVer && method === 'POST') {
    const id = decodeURIComponent(mVer[1]);
    if (badId(id)) return err(400, 'Id inválido.');
    const papel = papelQueVe(env, eu);
    if (!papel) return err(403, 'Ver a conta é só do suporte e do master.');
    const b = await body(request);
    const motivoDado = String((b && b.motivo) || '').trim().slice(0, MOTIVO_MAX);
    const u = await env.DB.prepare('SELECT id, name, deleted_at, suspended_at FROM users WHERE id = ?').bind(id).first();
    if (!u) return err(404, 'Conta não encontrada.');
    if (u.deleted_at) return err(409, 'Essa conta foi apagada; já não há o que ver.');
    if (u.suspended_at) return err(409, 'Essa conta está suspensa: reativa-a antes de a ver.');
    const t = now();
    /* a autorização é a de um pedido (KAN-528): a do pedido dado, ou, sem
       pedido, a única que vale; com duas ou mais, quem abre escolhe */
    const pedidoId = b && b.pedidoId != null && b.pedidoId !== '' ? String(b.pedidoId) : '';
    let aut = null;
    if (pedidoId) {
      const daPessoa = await env.DB.prepare("SELECT category, kind FROM tickets WHERE id = ? AND user_id = ? AND category = 'user'").bind(pedidoId, id).first();
      if (!daPessoa) return err(400, 'Esse pedido não é desta pessoa.');
      if (!vePedido(papeisDaSessao(eu), daPessoa)) return err(403, 'Esse pedido é de outro papel.');
      aut = await autorizacaoAtiva(env, id, t, pedidoId);
    } else {
      const todas = (await autorizacoesAtivas(env, id, t)).filter((a) => vePedido(papeisDaSessao(eu), a));
      if (todas.length > 1) return err(400, 'Escolhe o pedido a que respondes: a pessoa autorizou em mais de um.');
      aut = todas[0] || null;
    }
    if (!aut) return err(409, 'A pessoa não autorizou a equipa a ver a conta neste pedido, ou a autorização acabou.');
    /* O motivo é o do pedido para ver a conta, o que a pessoa leu antes de
       autorizar (KAN-527-7): com ele, o que vier no corpo não conta. Só uma
       autorização pedida antes da 0044, sem motivo, o pede aqui. */
    const motivo = aut.motivo || motivoDado;
    if (motivo.length < MOTIVO_MIN) return err(400, 'Escreve o motivo, com ' + MOTIVO_MIN + ' caracteres ou mais: fica no rasto.');
    /* A vista e a linha conta.ver: a linha leva o id da vista, o do pedido e
       o motivo (texto da equipa), e sai com a conta e um ano depois, como a
       Política promete (podarAutorizacoes, apagarAutorizacoesDaConta); o
       assunto do pedido é texto da pessoa e não se copia. Sem a linha, a
       vista desfaz-se e nada abre. */
    const vistaId = await abrirVista(env, { userId: id, autorizacaoId: aut.id, quem: eu.discordId, nome: eu.nome, papel, motivo, agora: t });
    if (!vistaId) return err(409, 'A autorização acabou entretanto.');
    if (!(await auditar(env, eu, 'conta.ver', id, 'vista ' + vistaId + ' · pedido ' + aut.pedidoId + ' · ' + motivo))) {
      await desfazerVista(env, vistaId);
      return err(500, 'A auditoria não está a escrever: sem rasto não se abre a conta.');
    }
    const bilhete = randomToken();
    const origem = origemDaApp(env, new URL(request.url));
    const ate = t + BILHETE_MS;
    if (!(await prepararBilhete(env, vistaId, { pedidoId: aut.pedidoId, bilheteHash: await sha256hex(bilhete), bilheteAte: ate, host: new URL(origem).host }))) {
      return err(409, 'A vista fechou entretanto.');
    }
    /* no servidor de provas (ENV_NAME percurso) o wrangler dev reescreve o
       host de cada pedido para a primeira route: o host do bilhete é esse,
       mas a ligação vai para a origem local que o browser vê, a mesma das
       chaves de acesso (EQUIPA_ORIGEM_LOCAL, equipa-chaves.js:rpDe) */
    const local = env.ENV_NAME === 'percurso' && /^http:\/\/(?:[a-z0-9-]+\.)*localhost(?::\d{2,5})?$/.exec(String(env.EQUIPA_ORIGEM_LOCAL || ''));
    return json({ url: (local ? local[0] : origem) + '/leitura/entrar?b=' + bilhete, ate, fimAt: t + DURACAO_VISTA_MS }, 201);
  }

  /* ---- agir sobre uma conta (só o master; reenviar a confirmação é também do suporte) ---- */
  const mConta = /^\/api\/equipa\/pessoas\/([^/]+)\/acao$/.exec(path);
  if (mConta && method === 'POST') {
    const id = decodeURIComponent(mConta[1]), b = await body(request);
    const acao = String((b && b.acao) || '');
    if (!eMaster(eu) && !(acao === 'reenviar-confirmacao' && cats.indexOf('user') > -1)) return err(403, 'Mexer em contas é só do master.');
    if (badId(id)) return err(400, 'Id inválido.');
    const motivo = String((b && b.motivo) || '').trim().slice(0, 300);
    /* hasOwnProperty e não [acao] a seco: 'constructor' e afins são
       propriedades herdadas de qualquer objeto — [acao] devolvia a função
       Object, que chamada com (env, ...) devolvia o env inteiro, segredos
       incluídos, como "resultado". */
    const fazer = Object.prototype.hasOwnProperty.call(ACOES_DE_CONTA, acao)
      ? ACOES_DE_CONTA[acao] : null;
    if (!fazer) return err(400, 'Ação desconhecida.');
    if (motivo.length < 5) return err(400, 'Escreve o motivo — daqui a seis meses é a única coisa que interessa.');

    const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    if (!u) return err(404, 'Conta não encontrada.');
    if (u.deleted_at) return err(409, 'Essa conta foi apagada; já não há onde mexer.');

    // o rasto primeiro: se não se conseguir escrever, não se mexe
    const registado = await auditar(env, eu, 'conta.' + acao, id, motivo);
    if (!registado) return err(500, 'A auditoria não está a escrever — sem rasto não se mexe em contas.');

    let resultado;
    try {
      /* a origem da app: o email de confirmação abre a app, que vive noutro
         host que o back office (endereco-unico.js:origemDaApp, KAN-467) */
      resultado = await fazer(env, u, b && b.valor, origemDaApp(env, new URL(request.url)));
    } catch (e) {
      await auditar(env, eu, 'conta.' + acao + '.falhou', id, String(e && e.message));
      return err(400, String((e && e.message) || 'Não deu.'));
    }
    // fora do try de propósito: a ação já aconteceu, e uma consulta da
    // ficha a falhar não pode fazer o rasto dizer que a ação falhou
    await auditar(env, eu, 'conta.' + acao + '.feito', id, resultado);
    let quem = null;
    try { quem = await ficha360(env, id, eu); } catch (e) { /* a ficha é vitrine */ }
    return json({ ok: true, resultado, quem });
  }

  /* ---- os serviços de uma conta (suporte e master) ----
     Cada separador da app é um serviço que se pode desligar a uma conta.
     É de quem fala com as pessoas (o canto 'user': suporte e master), como
     a pesquisa e a ficha — não é uma ação de master, porque não mexe na
     vida da conta: nada se apaga, e liga-se outra vez quando se quiser. A
     regra vive na lib (worker/src/lib/servicos.js), a mesma do cliente:
     desligar desliga os dependentes, ligar exige os requeridos ligados. O
     rasto é o das ações de conta — a intenção primeiro, e sem rasto não
     se mexe; depois o feito ou o falhou. */
  const mServicos = /^\/api\/equipa\/pessoas\/([^/]+)\/servicos(?:\/([^/]+))?$/.exec(path);
  if (mServicos && ((method === 'GET' && !mServicos[2]) || (method === 'PUT' && mServicos[2]))) {
    if (cats.indexOf('user') < 0) return err(403, 'Os serviços de uma conta são de quem fala com as pessoas.');
    const id = decodeURIComponent(mServicos[1]);
    if (badId(id)) return err(400, 'Id inválido.');
    const u = await env.DB.prepare('SELECT id, deleted_at FROM users WHERE id = ?').bind(id).first();
    if (!u) return err(404, 'Conta não encontrada.');
    if (method === 'GET') return json({ servicos: await servicosDaConta(env, id) });

    const s = servicoDe(decodeURIComponent(mServicos[2]));
    if (!s) return err(400, 'Serviço desconhecido.');
    const b = await body(request);
    if (!b || typeof b.ligado !== 'boolean') return err(400, 'Diz se é para ligar ou desligar: {ligado: true} ou {ligado: false}.');
    if (u.deleted_at) return err(409, 'Essa conta foi apagada; já não há onde mexer.');
    const verbo = b.ligado ? 'ligar' : 'desligar';
    const registado = await auditar(env, eu, 'conta.servico.' + verbo, id, s.id + ' (' + s.nome + ')');
    if (!registado) return err(500, 'A auditoria não está a escrever — sem rasto não se mexe nos serviços.');
    let desligados;
    try {
      desligados = await guardarServico(env, id, s.id, b.ligado, eu.discordId);
    } catch (e) {
      if (!(e && e.status === 400)) throw e;
      await auditar(env, eu, 'conta.servico.' + verbo + '.falhou', id, s.id + ': ' + (e.error || e.message));
      return err(400, String(e.error || e.message));
    }
    await auditar(env, eu, 'conta.servico.' + verbo + '.feito', id,
      s.id + (desligados.length ? ' — desligados agora: ' + desligados.join(', ') : ' — tudo ligado'));
    return json({ servicos: await servicosDaConta(env, id, desligados) });
  }

  /* ---- endereços @rendorium.com (Email Routing do Cloudflare) ---- */
  if (path === '/api/equipa/email' && method === 'GET') {
    if (cats.indexOf('infra') < 0) return err(403, 'Os endereços são de quem vê a infraestrutura.');
    if (!env.CF_EMAIL_TOKEN) return json({ semChave: true, master: eMaster(eu) });
    const { listarEnderecos } = await import('./lib/enderecos.js');
    try {
      return json(Object.assign(await listarEnderecos(env), { master: eMaster(eu) }));
    } catch (e) {
      return err(502, String((e && e.message) || e));
    }
  }
  if (path === '/api/equipa/email' && method === 'POST') {
    if (!eMaster(eu)) return err(403, 'Criar endereços é só do master.');
    if (!env.CF_EMAIL_TOKEN) return err(503, 'Falta o CF_EMAIL_TOKEN — vê as instruções no cartão dos endereços.');
    const b = await body(request);
    const pedidoNome = String((b && b.endereco) || '').trim();
    const motivo = String((b && b.motivo) || '').trim().slice(0, 300);
    if (motivo.length < 5) return err(400, 'Escreve o motivo — fica no rasto.');
    const registado = await auditar(env, eu, 'email.criar', pedidoNome, motivo);
    if (!registado) return err(500, 'A auditoria não está a escrever — sem rasto não se mexe no correio.');
    const { criarEndereco } = await import('./lib/enderecos.js');
    try {
      const r = await criarEndereco(env, pedidoNome, b && b.destino);
      await auditar(env, eu, 'email.criar.feito', r.email, '→ ' + r.destino);
      return json(r);
    } catch (e) {
      await auditar(env, eu, 'email.criar.falhou', pedidoNome, String(e && e.message));
      return err(400, String((e && e.message) || 'Não deu.'));
    }
  }

  /* ---- a sala das máquinas (quem vê a infraestrutura) ---- */
  if (path.startsWith('/api/equipa/operacao')) {
    if (cats.indexOf('infra') < 0) return err(403, 'A operação é de quem vê a infraestrutura.');

    if (path === '/api/equipa/operacao' && method === 'GET') {
      const { usageFields } = await import('./notify.js');
      const { listar, estado } = await import('./salvaguarda.js');
      // o batimento: a última execução de cada operação agendada.
      // O alarme é a ausência — a idade calcula-se do lado de quem vê.
      const crons = (await env.DB.prepare(
        'SELECT op, at, ok, detalhe FROM op_log WHERE id IN (SELECT MAX(id) FROM op_log GROUP BY op)'
      ).all()).results;
      const historico = (await env.DB.prepare(
        "SELECT at, ok, detalhe FROM op_log WHERE op = 'copia' ORDER BY at DESC LIMIT 30"
      ).all()).results;
      /* O R2 em baixo não pode derrubar o batimento e o consumo, que vivem
         na D1 — cada fonte falha sozinha. */
      let copias = [], estadoCopias;
      try {
        copias = (await listar(env)).slice(0, 40);
        estadoCopias = await estado(env);
      } catch (e) {
        estadoCopias = { erro: String((e && e.message) || e), texto: '🔴 Não deu para ler as cópias.' };
      }
      const { medidasDosCampos } = await import('./lib/consumo-serie.js');
      return json({
        teste: env.ENV_NAME || null,   // fora de produção há botão de sessão de teste
        consumo: await usageFields(env),
        // o campo do consumo → a medida do gráfico que ele abre (KAN-144)
        medidas: medidasDosCampos(),
        copias,
        estadoCopias,
        crons,
        historico,
        master: eMaster(eu),
      });
    }

    /* A série de um valor do consumo, para o cartão com o gráfico (KAN-144):
       ?medida=<id de lib/consumo-serie.js:MEDIDAS>&horizonte=1d|7d|14d|1m|3m|1a.
       As amostras da vigia juntas por intervalo e o valor de agora no fim
       (lib/consumo-serie.js:serieDe). Só lê; não deixa rasto. */
    if (path === '/api/equipa/operacao/serie' && method === 'GET') {
      const { MEDIDAS, HORIZONTES, serieDe } = await import('./lib/consumo-serie.js');
      const medida = url.searchParams.get('medida') || '';
      const horizonte = url.searchParams.get('horizonte') || '';
      if (!Object.prototype.hasOwnProperty.call(MEDIDAS, medida)) return err(400, 'Medida desconhecida.');
      if (!Object.prototype.hasOwnProperty.call(HORIZONTES, horizonte)) {
        return err(400, 'Horizonte desconhecido: usa 1d, 7d, 14d, 1m, 3m ou 1a.');
      }
      return json(await serieDe(env, medida, horizonte, Date.now()));
    }

    /* A mesma ligação que o /test do Discord dá, sem sair daqui. Só existe
       fora de produção — lá dentro nem a rota de destino existe. */
    if (path === '/api/equipa/operacao/teste' && method === 'POST') {
      if (!env.ENV_NAME) return err(404, 'Produção não tem ambiente de teste.');
      const { ligacaoTeste, temChaveDeTeste, SEM_CHAVE } = await import('./teste.js');
      // sem chave não há ligação que valha: diz-se o que falta, antes de deixar rasto
      if (!temChaveDeTeste(env)) return err(503, SEM_CHAVE);
      const b = await body(request);
      await auditar(env, eu, 'operacao.teste', null,
        'ligação de teste emitida' + (b && b.limpar ? ' (limpar tudo)' : b && b.manter ? ' (extra)' : ' (retomar)') +
        (b && b.dados ? ' (com dados de exemplo)' : ''));
      // a ligação abre a app de teste, no host da app e não no da equipa (KAN-467)
      return json({ ligacao: await ligacaoTeste(env, origemDaApp(env, url), !!(b && b.dados), !!(b && b.manter), eu.discordId, !!(b && b.limpar), b && b.email, eu.nome) });
    }

    /* As sessões de teste abertas, por quem as pediu no Discord, e o que se
       lhes faz: terminar (a conta e os dados ficam) ou apagar a conta — uma
       sessão, uma conta, as de uma pessoa, ou todas (sessoes-teste.js). Só
       fora de produção, como a ligação de teste. */
    if (path === '/api/equipa/operacao/sessoes-teste') {
      if (!env.ENV_NAME) return err(404, 'Produção não tem ambiente de teste.');
      const st = await import('./sessoes-teste.js');
      if (method === 'GET') return json(await st.sessoesDeTeste(env));
      if (method === 'POST') {
        const b = (await body(request)) || {};
        const acao = b.acao, alvo = b.alvo, id = String(b.id || '');
        let n = 0;
        if (acao === 'terminar' && alvo === 'sessao') n = await st.terminarSessao(env, id);
        else if (acao === 'terminar' && ['conta', 'dono', 'todas'].includes(alvo)) n = await st.terminarSessoesDe(env, alvo, id);
        else if (acao === 'apagar' && ['conta', 'dono', 'todas'].includes(alvo)) n = await st.apagarContasDe(env, alvo, id);
        else return err(400, 'Ação desconhecida.');
        if (!n) return err(404, alvo === 'sessao' ? 'Essa sessão já não está aberta.' : 'Não há contas de teste aí.');
        await auditar(env, eu, 'teste.' + acao, alvo === 'todas' ? null : id,
          (acao === 'terminar' ? (alvo === 'sessao' ? 'sessão de teste terminada' : 'sessões terminadas em ' + n + (n === 1 ? ' conta' : ' contas'))
            : (n === 1 ? '1 conta de teste apagada' : n + ' contas de teste apagadas')) +
          (alvo === 'dono' ? ' (as de ' + id + ')' : alvo === 'todas' ? ' (todas)' : ''));
        return json({ ok: true, n });
      }
      return err(405, 'Método não suportado.');
    }

    if (path === '/api/equipa/operacao/copiar' && method === 'POST') {
      const { copiar } = await import('./salvaguarda.js');
      await auditar(env, eu, 'operacao.copiar', null, 'cópia manual');
      const r = await copiar(env);
      await registarOp(env, 'copia', !r.erro, JSON.stringify(Object.assign({ manual: true }, r)).slice(0, 490));
      if (r.erro) return err(500, r.erro);
      return json({ copia: r });
    }

    /* Espreitar uma cópia sem a descarregar: descomprime em fluxo e conta
       linhas por tabela, comparando com a base viva. É a verificação de
       integridade possível dentro do worker — uma cópia truncada rebenta na
       descompressão, uma coxa aparece com contagens a divergir. */
    const mResumo = /^\/api\/equipa\/operacao\/copias\/(\d{4}-\d{2}-\d{2})\/resumo$/.exec(path);
    if (mResumo && method === 'GET') {
      const { PREFIXO } = await import('./salvaguarda.js');
      const chave = PREFIXO + mResumo[1] + '.ndjson.gz';
      const obj = await env.FILES.get(chave);
      if (!obj) return err(404, 'Não há cópia desse dia.');
      // o plano gratuito dá ~10 ms de CPU: uma cópia grande inspeciona-se em casa,
      // com scripts/restaurar.js --resumo, não aqui
      if (obj.size > 2 * 1024 * 1024) {
        return err(413, 'Cópia grande de mais para inspecionar no worker. Descarrega-a e corre scripts/restaurar.js --resumo.');
      }
      const tabelas = {};
      let resto = '', total = 0, mas = 0;
      const leitor = obj.body.pipeThrough(new DecompressionStream('gzip')).getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await leitor.read();
        resto += done ? '' : dec.decode(value, { stream: true });
        const partes = resto.split('\n');
        resto = done ? '' : partes.pop();
        for (const linha of partes) {
          if (!linha) continue;
          total++;
          const m = /^\{"t":"([A-Za-z0-9_]+)"/.exec(linha);
          if (m) tabelas[m[1]] = (tabelas[m[1]] || 0) + 1;
          else if (total > 1) mas++;   // a primeira linha é o cabeçalho
        }
        if (done) break;
      }
      // o cabeçalho não é um registo: assim o número bate com o do copiar()
      const linhas = Math.max(0, total - 1);
      // e a base viva, para se ver a deriva desde o dia da cópia
      const vivas = {};
      for (const t of Object.keys(tabelas)) {
        try {
          vivas[t] = ((await env.DB.prepare('SELECT COUNT(*) AS n FROM "' + t + '"').first()) || {}).n || 0;
        } catch (e) { vivas[t] = null; }   // tabela que já não existe
      }
      return json({ chave, bytes: obj.size, linhas, tabelas, vivas, irreconheciveis: mas });
    }

    const mDescarga = /^\/api\/equipa\/operacao\/copias\/(\d{4}-\d{2}-\d{2})\/descarregar$/.exec(path);
    if (mDescarga && method === 'GET') {
      /* Descarregar uma cópia é sair com a base inteira: as contas de toda a
         gente, com os hashes das palavras-passe, os registos, o rasto. É a
         leitura mais sensível daqui — mais do que a ficha de uma pessoa, que
         já pede o canto 'user' — e fica com as ações que mexem na vida de
         quem usa a app: só o master. Quem opera continua a verificar a cópia
         (o resumo, acima), que é o que precisa para saber se ela presta. */
      if (!eMaster(eu)) {
        return err(403, 'Descarregar a base inteira é só do master. Para saber se a cópia presta, usa o Verificar.');
      }
      const { PREFIXO } = await import('./salvaguarda.js');
      const chave = PREFIXO + mDescarga[1] + '.ndjson.gz';
      const obj = await env.FILES.get(chave);
      if (!obj) return err(404, 'Não há cópia desse dia.');
      // e fica no rasto, com o tamanho do que saiu
      await auditar(env, eu, 'operacao.descarregar', chave, obj.size + ' bytes');
      return new Response(obj.body, {
        headers: {
          'Content-Type': 'application/gzip',
          'Content-Disposition': 'attachment; filename="' + mDescarga[1] + '.ndjson.gz"',
          'Cache-Control': 'no-store',
        },
      });
    }

    return null;
  }

  /* ---- o rasto das pessoas (lib/rasto.js) ----
     Debaixo de um pseudónimo: nada aqui devolve nome nem email. Quem vê
     decide-o o lib/rasto.js:podeVerRasto — a lista, o resumo e a ida da
     ficha ao pid são do master e do admin; a linha do tempo de uma pessoa
     também do suporte, mas só de quem lhe escreveu um pedido, e é a partir
     desse pedido que lá chega (a rota do ticket). */
  if (path.startsWith('/api/equipa/rasto/') && method === 'GET') {
    const rasto = await import('./lib/rasto.js');
    if (path === '/api/equipa/rasto/pessoas' || path === '/api/equipa/rasto/resumo') {
      if (!rasto.veTodoORasto(eu)) return err(403, 'O rasto das pessoas é do master e do admin.');
      const dias = rasto.diasDe(url.searchParams.get('dias'));
      return path.endsWith('/pessoas')
        ? json({ pessoas: await rasto.pessoasDoRasto(env, dias) })
        : json({ linhas: await rasto.resumoDoRasto(env, dias) });
    }
    const mRastoPessoa = /^\/api\/equipa\/rasto\/pessoa\/([^/]+)$/.exec(path);
    if (mRastoPessoa) {
      // sem decodeURIComponent: um pid não tem %, e um % mal formado não é um 500
      const pid = mRastoPessoa[1];
      if (!rasto.PID_RE.test(pid)) return err(400, 'Pseudónimo inválido.');
      // a permissão antes da existência: a quem não pode ver, um pid que não existe é igual aos outros
      if (!(await rasto.podeVerRasto(env, eu, pid))) return err(403, 'O rasto desta pessoa não é do teu papel.');
      const p = await rasto.pessoaDoRasto(env, pid);
      if (!p) return err(404, 'Esse pseudónimo não existe.');
      // ver o que alguém fez é ler dados pessoais: fica registado quem viu quem
      await auditar(env, eu, 'rasto.ver', pid, null);
      return json(p);
    }
    const mRastoConta = /^\/api\/equipa\/rasto\/conta\/([^/]+)$/.exec(path);
    if (mRastoConta) {
      if (!rasto.veTodoORasto(eu)) return err(403, 'O rasto das pessoas é do master e do admin.');
      const id = mRastoConta[1];
      if (badId(id)) return err(400, 'Id inválido.');
      return json({ pid: await rasto.pidParaEquipa(env, id) });
    }
    const mRastoTicket = /^\/api\/equipa\/rasto\/ticket\/([^/]+)$/.exec(path);
    if (mRastoTicket) {
      const id = mRastoTicket[1];
      if (badId(id)) return err(400, 'Id inválido.');
      const t = await env.DB.prepare('SELECT category, kind, user_id FROM tickets WHERE id = ?').bind(id).first();
      if (!t) return err(404, 'Pedido não encontrado.');
      // a mesma regra do detalhe do pedido
      if (!vePedido(papeisDaSessao(eu), t)) return err(403, 'Esse pedido é de outro papel.');
      const pid = t.user_id ? await rasto.pidParaEquipa(env, t.user_id) : null;
      // a quem vê o pedido mas não o rasto (quem programa), o pid não serve: não se dá
      return json({ pid: pid && (await rasto.podeVerRasto(env, eu, pid)) ? pid : null });
    }
    return err(404, 'Rota desconhecida.');
  }

  /* ---- o rasto da equipa (só o master) ---- */
  if (path === '/api/equipa/auditoria' && method === 'GET') {
    if (!eMaster(eu)) return err(403, 'O rasto é só do master.');
    const alvo = (url.searchParams.get('alvo') || '').trim().slice(0, 64);
    const rows = (await (alvo
      ? env.DB.prepare('SELECT * FROM audit_log WHERE alvo = ? ORDER BY at DESC LIMIT 200').bind(alvo)
      : env.DB.prepare('SELECT * FROM audit_log ORDER BY at DESC LIMIT 200')
    ).all()).results;
    return json({ registos: rows });
  }

  return null;
}
