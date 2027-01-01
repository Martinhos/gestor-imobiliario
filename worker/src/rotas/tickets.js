// Pedidos de ajuda e erros comunicados pela app.
import { notifyAdmin, notifySuporte, ticketEmbed } from '../notify.js';
import { json, err, body, now, badId } from '../lib/http.js';
import { rateLimit } from '../lib/limites.js';
import { guardarCaptura, capturasDoCorpo, opsDePrender, capturasDosPedidos, capturaParaAbrir, largarCaptura } from '../lib/anexos-pedidos.js';
import { respostaDoAnexo } from './kanban.js';
import { auditar } from '../lib/auditoria.js';
import { direitoDe, criarPedidoDeDados, diaDoPrazo, dadosDoPedido, reabrirPrazo } from '../lib/pedidos-de-dados.js';
import { copiaParaDescarregar } from '../lib/copia-dos-dados.js';
import { avisarEquipa } from '../lib/avisos-equipa.js';

// até quantos dias depois de concluído a pessoa pode dizer que um pedido não ficou resolvido
export const DIAS_PARA_REABRIR = 30;
// o máximo de caracteres de um pedido e de cada mensagem da pessoa
const MAX_TEXTO = 4000;

/* Rotas dos pedidos de ajuda: criar um pedido (grava na D1, avisa o suporte,
   ou o admin numa sugestão, no Discord e envia o número por email a quem escreveu), listar os pedidos
   da própria pessoa — só os que ela contou, não os erros registados pela app —,
   continuar um deles (escreverNoPedido), e as capturas de ecrã que vão com o
   que ela escreve (lib/anexos-pedidos.js). Devolve a Response, ou nada.
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   ctx, path, method e o utilizador em c.me).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o encaminhador tentar a seguinte. */
export async function rotasTickets(c) {
  const { env, request, ctx, path, method, me, seg } = c;

  // ---- Pedidos de ajuda e relatórios de erro ------------------------------

  if (path === '/api/tickets' && method === 'POST') {
    if (!(await rateLimit(env, 'tk:' + me.id, 10, 3600))) {
      return err(429, 'Já enviaste vários pedidos seguidos. Espera um pouco.');
    }
    const b = await body(request);
    const kind = b && b.kind === 'sugestao' ? 'sugestao' : 'problema';
    const subject = String((b && b.subject) || '').trim().slice(0, 140);
    const text = String((b && b.body) || '').trim().slice(0, MAX_TEXTO);
    if (!subject || !text) return err(400, 'Escreve um assunto e a descrição.');
    // a app repete o envio quando a resposta se perde: o que já cá está não se grava nem se avisa outra vez
    const doEnvio = idDoEnvio(b.id);
    const jaEsta = async (x) => !!(await env.DB.prepare("SELECT 1 AS n FROM tickets WHERE id = ? AND user_id = ? AND category = 'user'").bind(x, me.id).first());
    if (doEnvio && (await jaEsta(doEnvio))) return json({ ok: true, id: doEnvio }, 201);
    const caps = await capturasDoCorpo(env, me.id, b.capturas);
    if (caps.recusa) return caps.recusa;
    const ocupado = doEnvio && (await env.DB.prepare('SELECT 1 AS n FROM tickets WHERE id = ?').bind(doEnvio).first());
    const id = doEnvio && !ocupado ? doEnvio : crypto.randomUUID(), t = now();
    const row = {
      id, kind, subject, body: text, status: 'criado', created_at: t,
      context: String((b && b.context) || '').slice(0, 900),
    };
    const criar = env.DB.prepare(
      `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, context, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'criado', 'user', ?, ?, ?)`
    ).bind(id, me.id, kind, subject, text, row.context, t, t);
    try {
      await env.DB.batch([criar, ...opsDePrender(env, me.id, caps.ids, id, null)]);
    } catch (e) {
      // o mesmo envio chegou duas vezes ao mesmo tempo, e o outro gravou primeiro
      if (await jaEsta(id)) return json({ ok: true, id }, 201);
      throw e;
    }
    const { ticketButtons } = await import('../discord.js');
    // uma ajuda é trabalho de suporte e uma sugestão é do admin (KAN-505); ao
    // Discord e à equipa vai só o número e a ligação ao back office (KAN-458, KAN-513)
    (kind === 'sugestao' ? notifyAdmin : notifySuporte)(env, ctx, ticketEmbed(row, env), ticketButtons(id),
      { tipo: kind === 'sugestao' ? 'sugestao' : 'pedido', alvo: id });
    // quem escreveu fica logo com o número na caixa de correio — o mesmo
    // que o suporte vai citar quando responder
    if (me.email) {
      const { emailPedidoRecebido } = await import('../lib/correio.js');
      const envio = emailPedidoRecebido(env, me.email, id, subject);
      if (ctx && ctx.waitUntil) ctx.waitUntil(envio); else await envio;
    }
    return json({ ok: true, id }, 201);
  }

  if (path === '/api/tickets' && method === 'GET') {
    return json(await pedidosDaPessoa(env, me.id));
  }

  // ---- um pedido sobre os dados pessoais (KAN-525) ----
  if (path === '/api/tickets/dados' && method === 'POST') {
    return pedirDados(c);
  }
  /* a cópia dos dados que a equipa enviou (KAN-523): só com a sessão da dona
     da conta, e nunca na vista só de leitura, onde quem lê é da equipa */
  if (seg[1] === 'tickets' && seg.length === 4 && seg[2] === 'copias' && method === 'GET') {
    if (me.leitura || env.LEITURA_VISTA) return err(403, 'A cópia dos dados só se descarrega com a sessão da própria pessoa.');
    const a = badId(seg[3]) ? null : await copiaParaDescarregar(env, me.id, seg[3], now());
    if (!a) return err(404, 'Esta cópia já não está disponível. Se ainda precisas dela, pede outra.');
    return new Response(a.corpo, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'attachment; filename="gestor-imobiliario-' + diaDoPrazo(a.at) + '.json"',
      },
    });
  }

  // ---- as capturas de ecrã: enviar, abrir e largar antes de enviar o texto ----
  if (path === '/api/tickets/capturas' && method === 'PUT') {
    if (!(await rateLimit(env, 'tkc:' + me.id, 40, 3600))) {
      return err(429, 'Já enviaste várias capturas seguidas. Espera um pouco.');
    }
    return guardarCaptura(env, request, me.id);
  }
  if (seg[1] === 'tickets' && seg.length === 4 && seg[2] === 'capturas' && method === 'GET') {
    const a = await capturaParaAbrir(env, seg[3], { conta: me.id });
    return a ? respostaDoAnexo(env, a) : err(404, 'Captura não encontrada.');
  }
  if (seg[1] === 'tickets' && seg.length === 4 && seg[2] === 'capturas' && method === 'DELETE') {
    return largarCaptura(env, me.id, seg[3]);
  }

  // ---- continuar um pedido: responder, ou dizer que não ficou resolvido ----
  if (seg[1] === 'tickets' && seg.length === 4 && seg[3] === 'mensagens' && method === 'POST') {
    if (badId(seg[2])) return err(400, 'Id inválido.');
    if (!(await rateLimit(env, 'tkm:' + me.id, 10, 3600))) {
      return err(429, 'Já enviaste várias mensagens seguidas. Espera um pouco.');
    }
    return escreverNoPedido(env, ctx, me.id, seg[2], await body(request));
  }
}

// a forma do id que a app dá a cada envio (crypto.randomUUID)
const ID_DO_ENVIO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/* O id que a app deu a um envio, que fica a ser o do pedido ou o da mensagem:
   o mesmo envio repetido reconhece-se por ele. Com outra forma é como se não
   viesse, e uma app de antes não o manda.
   Recebe: v — o que veio no corpo.
   Devolve: o id, ou ''. */
function idDoEnvio(v) {
  return typeof v === 'string' && ID_DO_ENVIO.test(v) ? v : '';
}

/* Um pedido sobre os dados pessoais: uma cópia, corrigir, apagar ou opor-se
   (lib/pedidos-de-dados.js:DIREITOS). Conta para o mesmo travão dos outros
   pedidos. Não avisa o Discord: a equipa vê-o no back office, com a
   data-limite, e recebe o aviso dela (lib/avisos-equipa.js).
   Recebe: c — o contexto do pedido; o corpo é { direito, texto, context }.
   Devolve: promessa da Response: 201 com { ok, id }; 400 sem um direito da
   lista ou sem a explicação que ele pede; 409 com um igual por concluir. */
async function pedirDados({ env, request, ctx, me }) {
  if (!(await rateLimit(env, 'tk:' + me.id, 10, 3600))) return err(429, 'Já enviaste vários pedidos seguidos. Espera um pouco.');
  const b = await body(request), d = direitoDe(b && b.direito);
  const texto = String((b && b.texto) || '').trim();
  if (!d) return err(400, 'Escolhe o que queres pedir.');
  if (d.obrigatorio && !texto) return err(400, d.obrigatorio);
  if (texto.length > MAX_TEXTO) return err(400, 'O texto tem de ter até ' + MAX_TEXTO + ' caracteres.');
  const row = await criarPedidoDeDados(env, me.id, b.direito, texto, String(b.context || '').slice(0, 900), now());
  if (!row) return json({ error: 'Já tens um pedido igual por concluir. Abre-o e acrescenta lá o que falta.', erro: 'ja-ha' }, 409);
  // o pedido já está feito: uma auditoria que falhe não o desfaz. Só o direito e o prazo, sem o que a pessoa escreveu
  await auditar(env, { discordId: me.id, nome: me.name || '', papeis: ['utilizador'] }, 'dados.pedir', row.id, b.direito + ' · até ' + diaDoPrazo(row.prazo));
  const aviso = avisarEquipa(env, ctx, { tipo: 'dados', alvo: row.id });
  if (!(ctx && ctx.waitUntil)) await aviso;
  if (me.email) {
    const { emailPedidoRecebido } = await import('../lib/correio.js');
    const envio = emailPedidoRecebido(env, me.email, row.id, row.subject);
    if (ctx && ctx.waitUntil) ctx.waitUntil(envio); else await envio;
  }
  return json({ ok: true, id: row.id }, 201);
}

/* Os pedidos de uma conta, como a app os lê: os 50 mais recentes, cada um com
   o estado que a pessoa vê, a conversa e até quando o pode reabrir. Só os que
   a pessoa contou, não os erros que a app registou por ela. Um pedido sobre os
   dados pessoais traz dados: { direito, prazo ('AAAA-MM-DD'), prorrogado,
   copia (a que se pode descarregar: { id, ate ('AAAA-MM-DD') }, ou null) }.
   Recebe: env; uid — a conta.
   Devolve: promessa de { tickets, marca } (marcaDeLinhas). */
async function pedidosDaPessoa(env, uid) {
  const rows = (
    await env.DB.prepare(
      `SELECT id, kind, subject, body, status, accepted_at, refused_at, reply, created_at, updated_at, concluded_at
         FROM tickets WHERE user_id = ? AND category = 'user'
        ORDER BY created_at DESC LIMIT 50`
    ).bind(uid).all()
  ).results;
  const dados = (rows || []).some((r) => r.kind === 'dados') ? await dadosDaConta(env, uid) : {};
  const lista = (rows || []).map(({ accepted_at: _a, refused_at: _r, concluded_at: _c, ...r }) => Object.assign(r, dados[r.id] && { dados: dados[r.id] }, {
    reabrirAte: reabrirAte({ status: r.status, concluded_at: _c, updated_at: r.updated_at }),
    status: estadoParaAPessoa({ status: r.status, accepted_at: _a, refused_at: _r }),
  }));
  return { tickets: await comAsRespostas(env, lista), marca: marcaDeLinhas(rows) };
}

/* O que os pedidos sobre os dados pessoais de uma conta têm a mais.
   Recebe: env; uid — a conta.
   Devolve: promessa de { <id do pedido>: { direito, prazo, prorrogado, copia } }. */
async function dadosDaConta(env, uid) {
  const rows = (await env.DB.prepare(
    `SELECT p.*, c.id AS copia, c.expira_at FROM pedidos_de_dados p
       LEFT JOIN copias_de_dados c ON c.ticket_id = p.ticket_id AND c.user_id = p.user_id AND c.expira_at > ?
      WHERE p.user_id = ?`
  ).bind(now(), uid).all()).results || [];
  return Object.fromEntries(rows.map((p) => [p.ticket_id, {
    direito: p.direito, prazo: diaDoPrazo(p.prazo_at), prorrogado: p.prorrogado_at != null,
    copia: p.copia ? { id: p.copia, ate: diaDoPrazo(p.expira_at) } : null,
  }]));
}

/* Até quando a pessoa pode dizer que um pedido concluído não ficou resolvido:
   o fim do dia, em Lisboa, DIAS_PARA_REABRIR dias depois do dia em que foi
   concluído. A app escreve esse dia, e ele conta inteiro. Um concluído antes
   de se guardar a hora (migração 0052) conta pelo updated_at.
   Recebe: t — { status, concluded_at, updated_at }.
   Devolve: o instante (ms), ou null num pedido por concluir. */
export function reabrirAte(t) {
  if (!t || t.status !== 'concluido') return null;
  return fimDoDiaEmLisboa(Number(t.concluded_at != null ? t.concluded_at : t.updated_at), DIAS_PARA_REABRIR);
}

/* O último milésimo de um dia em Lisboa. A meia-noite que o fecha é a de UTC,
   ou uma hora antes dela com a hora de verão.
   Recebe: ms — um instante; dias — quantos dias do calendário depois do dia dele.
   Devolve: o instante (ms). */
function fimDoDiaEmLisboa(ms, dias) {
  const p = {};
  for (const x of HORA_DE_LISBOA.formatToParts(new Date(ms))) p[x.type] = Number(x.value);
  const utc = Date.UTC(p.year, p.month - 1, p.day + dias + 1), verao = utc - 3600000;
  return (HORA_DE_LISBOA.formatToParts(new Date(verao)).find((x) => x.type === 'hour').value === '00' ? verao : utc) - 1;
}

/* A mensagem da pessoa num pedido dela, no fio (ticket_msgs, tipo 'pessoa').
   Num pedido por concluir, é uma resposta. Num concluído, só com reabrir e até
   ao fim do prazo (reabrirAte): o pedido volta a «Recebido», sem a decisão de
   antes, para a equipa decidir outra vez com o que a pessoa acrescentou; fica
   com quem o tinha tomado. O que se larga (quem aceitou ou recusou, as
   alterações, a resposta proposta por enviar) fica numa nota interna
   (notaDeReaberto), e por isso não se perde.
   Cada escrita repete na base a condição que se leu: se a equipa concluir o
   pedido enquanto a pessoa escreve, nada se grava e a resposta diz o que
   mudou, para a app guardar o texto e perguntar.
   Recebe: env; uid — a conta de quem escreve; id — o pedido; b — o corpo
   ({ texto, reabrir (opcional), capturas (opcional, os ids), id (opcional,
   idDoEnvio) }).
   Devolve: promessa da Response: 201 com { ok, tickets, marca }; 404 num
   pedido que não é desta conta (ou que é um erro); 400 sem texto ou com texto
   a mais; 409 com { error, erro: 'concluido', 'prazo', 'mudou' ou 'capturas' }. */
async function escreverNoPedido(env, ctx, uid, id, b) {
  const texto = String((b && b.texto) || '').trim();
  const ler = () => env.DB.prepare(
    "SELECT * FROM tickets WHERE id = ? AND user_id = ? AND category = 'user'"
  ).bind(id, uid).first();
  const recusa = (erro, frase) => json({ error: frase, erro }, 409);
  let t = await ler();
  if (!t) return err(404, 'Pedido não encontrado.');
  if (!texto) return err(400, 'Escreve a mensagem.');
  if (texto.length > MAX_TEXTO) return err(400, 'A mensagem tem de ter até ' + MAX_TEXTO + ' caracteres.');
  // um envio repetido, porque a resposta ao primeiro se perdeu: a mensagem já cá está
  const doEnvio = idDoEnvio(b.id);
  const jaEsta = async (x) => !!(await env.DB.prepare("SELECT 1 AS n FROM ticket_msgs WHERE id = ? AND ticket_id = ? AND autor = ? AND tipo = 'pessoa'").bind(x, id, uid).first());
  const feita = async () => json({ ok: true, ...(await pedidosDaPessoa(env, uid)) }, 201);
  if (doEnvio && (await jaEsta(doEnvio))) return feita();
  const caps = await capturasDoCorpo(env, uid, b.capturas);
  if (caps.recusa) return caps.recusa;
  const ocupado = doEnvio && (await env.DB.prepare('SELECT 1 AS n FROM ticket_msgs WHERE id = ?').bind(doEnvio).first());
  const msg = doEnvio && !ocupado ? doEnvio : crypto.randomUUID();
  // duas voltas: o pedido pode mudar entre a leitura e a escrita, e à segunda escreve-se no que ele passou a ser
  for (let volta = 0; volta < 2 && t; volta++) {
    const agora = now(), concluido = t.status === 'concluido';
    if (concluido && !(b && b.reabrir === true)) {
      return recusa('concluido', 'A equipa concluiu este pedido entretanto. Se não ficou resolvido, envia a mensagem na mesma: o pedido volta a abrir.');
    }
    if (concluido && agora > reabrirAte(t)) {
      return recusa('prazo', 'Este pedido foi concluído há mais de ' + DIAS_PARA_REABRIR + ' dias. Abre um pedido novo.');
    }
    let feito;
    try {
      const dados = concluido && t.kind === 'dados' ? await dadosDoPedido(env, t.id) : null;
      feito = await env.DB.batch(concluido ? opsDeReabrir(env, t, texto, agora, caps.ids, msg, dados) : opsDeResponder(env, t, texto, agora, caps.ids, msg));
    } catch (e) {
      // o mesmo envio chegou duas vezes ao mesmo tempo, e o outro gravou primeiro
      if (await jaEsta(msg)) return feita();
      throw e;
    }
    const ultimo = feito[feito.length - 1];
    if (ultimo && ultimo.meta && ultimo.meta.changes >= 1) {
      if (concluido && t.kind === 'dados') await registarPrazoNovo(env, uid, id);
      const aviso = avisarEquipa(env, ctx, { tipo: 'mensagem', alvo: id, kind: t.kind });
      if (!(ctx && ctx.waitUntil)) await aviso;
      return feita();
    }
    t = await ler();
  }
  return t ? recusa('mudou', 'O pedido mudou enquanto escrevias. Tenta de novo.') : err(404, 'Pedido não encontrado.');
}

/* A linha da auditoria de um pedido sobre os dados que a pessoa reabriu, com a
   data-limite nova e sem o que ela escreveu. O pedido já está reaberto: uma
   auditoria que falhe não o desfaz.
   Recebe: env; uid — a conta; id — o pedido.
   Devolve: promessa de nada. */
async function registarPrazoNovo(env, uid, id) {
  const p = await dadosDoPedido(env, id);
  const u = await env.DB.prepare('SELECT name FROM users WHERE id = ?').bind(uid).first();
  if (p) await auditar(env, { discordId: uid, nome: (u && u.name) || '', papeis: ['utilizador'] }, 'dados.reabrir', id, p.direito + ' · até ' + diaDoPrazo(p.prazo_at));
}

// o que o pedido tem de continuar a ser para a escrita pegar: por concluir, ou concluído e tal como se leu
const PEDIDO_ABERTO = "status <> 'concluido'";
const PEDIDO_COMO_SE_LEU = "status = 'concluido' AND updated_at = ?";

/* A condição das escritas de um pedido, sempre um dos dois textos fixos de cima.
   Recebe: reabrir — true quando o pedido está concluído e volta a abrir.
   Devolve: o SQL; o de reabrir leva um ? (o updated_at lido). */
function sqlPedidoContinua(reabrir) {
  return reabrir ? PEDIDO_COMO_SE_LEU : PEDIDO_ABERTO;
}

/* Uma linha do fio, só se o pedido continua como se leu.
   Recebe: env; t — o pedido lido; tipo — 'pessoa', 'nota' ou 'resposta';
   texto; autor; nome; at — a hora; reabrir — ver sqlPedidoContinua; id
   (opcional) — o da linha, quando o resto do lote precisa dele.
   Devolve: a instrução, para o batch. */
function linhaDoFio(env, t, tipo, texto, autor, nome, at, reabrir, id) {
  return env.DB.prepare(
    `INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) SELECT ?, ?, ?, ?, ?, ?, '', ?
      WHERE EXISTS (SELECT 1 FROM tickets WHERE id = ? AND ${sqlPedidoContinua(reabrir)})`
  ).bind(id || crypto.randomUUID(), t.id, tipo, texto, autor, nome, at, t.id, ...(reabrir ? [t.updated_at] : []));
}

/* A última resposta de um pedido de antes do fio (só a coluna reply), posta
   no fio com a hora dela antes de o updated_at mudar: sem isto, a resposta da
   equipa passava a ler-se depois da mensagem da pessoa.
   Recebe: env; id — o pedido.
   Devolve: a instrução, para o batch (não escreve nada quando o fio já tem respostas). */
function respostaAntigaNoFio(env, id) {
  return env.DB.prepare(
    `INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at)
     SELECT ?, id, 'resposta', reply, 'equipa', 'Equipa', '', updated_at FROM tickets
      WHERE id = ? AND reply IS NOT NULL AND reply <> ''
        AND NOT EXISTS (SELECT 1 FROM ticket_msgs m WHERE m.ticket_id = tickets.id AND m.tipo = 'resposta')`
  ).bind(crypto.randomUUID(), id);
}

/* As escritas de uma resposta da pessoa num pedido por concluir.
   Recebe: env; t — o pedido; texto; agora; capturas — os ids (capturasDoCorpo);
   msg — o id da mensagem.
   Devolve: as instruções do batch; a última é a do pedido. */
function opsDeResponder(env, t, texto, agora, capturas, msg) {
  return [
    respostaAntigaNoFio(env, t.id),
    linhaDoFio(env, t, 'pessoa', texto, t.user_id, '', agora, false, msg),
    ...opsDePrender(env, t.user_id, capturas, t.id, msg),
    env.DB.prepare(`UPDATE tickets SET updated_at = ? WHERE id = ? AND ${PEDIDO_ABERTO}`).bind(agora, t.id),
  ];
}

/* As escritas de «Não ficou resolvido»: a nota com o que se larga, a mensagem
   da pessoa e o pedido outra vez por decidir. O updated_at lido entra na
   condição: se alguém mexeu no pedido entretanto, a nota já não era verdade.
   Recebe: env; t — o pedido concluído; texto; agora; capturas — os ids
   (capturasDoCorpo); msg — o id da mensagem; dados — a linha de
   pedidos_de_dados num pedido sobre os dados (ganha um prazo novo), ou null.
   Devolve: as instruções do batch; a última é a do pedido. */
function opsDeReabrir(env, t, texto, agora, capturas, msg, dados) {
  return [
    respostaAntigaNoFio(env, t.id),
    linhaDoFio(env, t, 'nota', notaDeReaberto(t, dados), 'sistema', 'Rendorium', agora, true),
    linhaDoFio(env, t, 'pessoa', texto, t.user_id, '', agora, true, msg),
    ...opsDePrender(env, t.user_id, capturas, t.id, msg),
    ...(dados ? [reabrirPrazo(env, t, agora)] : []),
    env.DB.prepare(
      `UPDATE tickets SET status = 'criado', updated_at = ?,
              accepted_at = NULL, accepted_by = NULL, accepted_by_nome = NULL, accepted_changes = NULL,
              refused_at = NULL, refused_by = NULL, refused_by_nome = NULL,
              draft_reply = NULL, draft_at = NULL
        WHERE id = ? AND ${PEDIDO_COMO_SE_LEU}`
    ).bind(agora, t.id, t.updated_at),
  ];
}

const HORA_DE_LISBOA = new Intl.DateTimeFormat('pt-PT', {
  timeZone: 'Europe/Lisbon', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/* O que a nota interna de um pedido reaberto pela pessoa guarda: quando foi
   concluído, a decisão que tinha e a resposta proposta que ficou por enviar. Num
   pedido sobre os dados, também o prazo que tinha.
   Recebe: t — o pedido, ainda concluído (a linha de tickets); dados — a linha
   de pedidos_de_dados, ou null.
   Devolve: o texto da nota. */
function notaDeReaberto(t, dados) {
  const a = (ms) => HORA_DE_LISBOA.format(new Date(Number(ms))).replace(', ', ' às ');
  const linhas = ['A pessoa disse que não ficou resolvido: o pedido ' + (dados ? 'volta a abrir, com um mês para responder.' : 'volta a estar por decidir.'),
    'Estava concluído desde ' + a(t.concluded_at != null ? t.concluded_at : t.updated_at) + '.'];
  if (dados) linhas.push('O prazo era ' + diaDoPrazo(dados.prazo_at).split('-').reverse().join('/') + (dados.prorrogado_at != null ? ', já prorrogado.' : '.'));
  if (t.refused_at != null) linhas.push('Recusado por ' + (t.refused_by_nome || t.refused_by || 'alguém da equipa') + ' a ' + a(t.refused_at) + '.');
  if (t.accepted_at != null) {
    linhas.push('Aceite por ' + (t.accepted_by_nome || t.accepted_by || 'alguém da equipa') + ' a ' + a(t.accepted_at)
      + (t.accepted_changes ? ', com alterações: ' + t.accepted_changes : ', sem alterações.'));
  }
  if (t.draft_reply) linhas.push('Resposta proposta que não chegou a ser enviada: ' + t.draft_reply);
  return linhas.join('\n');
}

/* O estado de um pedido como a pessoa o lê na Ajuda: o da base, menos um
   caso. Um pedido aceite e por concluir já está «Em resolução» para ela
   (decisão do Martinho de 2026-12-17: tomar, aceitar ou recusar, e só depois
   o resto), mesmo que na base continue 'criado' até alguém lhe responder: o
   'resolucao' da base é também o «em resolução» do scripts/ticket.mjs e do
   kanban (lib/kanban.js:estadoDoPedido), e aceitar não o pode mexer.
   Recebe: t — { status, accepted_at, refused_at }.
   Devolve: 'criado', 'resolucao' ou 'concluido'. */
export function estadoParaAPessoa(t) {
  const s = t && t.status;
  if (s === 'criado' && t.accepted_at != null && t.refused_at == null) return 'resolucao';
  return s;
}

/* A marca dos pedidos de uma conta: muda sempre que um deles muda (um novo,
   uma resposta, aceitar, concluir, reabrir: todos escrevem o updated_at). A
   app compara-a com a dos pedidos que tem (web/cloud/ajuda.js:
   pedidosMudaram) e relê a lista quando difere (KAN-545); vem no GET
   /api/tickets (das linhas que ele leu, marcaDeLinhas) e no GET
   /api/conta/autorizacao-equipa, que a app pede ao entrar e ao voltar. Os
   mesmos 50 pedidos que a lista mostra, pela mesma ordem e pelo mesmo
   índice, para as duas darem a mesma marca.
   Recebe: env; uid — a conta.
   Devolve: promessa do texto «<quantos>:<o updated_at mais recente>». */
export async function marcaDosPedidos(env, uid) {
  const rows = (await env.DB.prepare(
    `SELECT updated_at FROM tickets WHERE user_id = ? AND category = 'user'
      ORDER BY created_at DESC LIMIT 50`
  ).bind(String(uid)).all()).results;
  return marcaDeLinhas(rows);
}

/* A marca de uma lista de pedidos já lida (marcaDosPedidos).
   Recebe: rows — as linhas, com updated_at.
   Devolve: o texto «<quantos>:<o updated_at mais recente>». */
export function marcaDeLinhas(rows) {
  const l = rows || [];
  return l.length + ':' + l.reduce((m, r) => Math.max(m, Number(r.updated_at) || 0), 0);
}

/* A conversa de cada pedido, para a janela de leitura da Ajuda
   (web/cloud/ajuda.js:CW.pedidoAbrir): o fio vive em ticket_msgs, e a coluna
   reply é só a última resposta. Vai só o texto e a hora de cada mensagem — nem
   as notas internas, nem quem respondeu (o nome e o id de Discord são da
   equipa, não da pessoa). Em respostas vão só as da equipa, como sempre: uma
   app mais antiga mostra-as todas como «Respostas da equipa», e as da pessoa
   não podem lá entrar; a conversa inteira vai em mensagens. Os ids vêm da consulta dos pedidos da própria pessoa, por isso
   o fio de outra conta nunca entra. Um pedido com reply e sem fio (os de antes
   do fio, migração 0011) fica com a reply como resposta única.
   Recebe: env — o ambiente do worker (env.DB); rows — os pedidos da pessoa,
   como saem do SELECT do GET /api/tickets.
   Devolve: promessa das mesmas linhas, cada uma com respostas: [{texto, at}] e
   mensagens: [{de: 'equipa' ou 'pessoa', texto, at}], pela ordem em que foram
   escritas. O pedido e as mensagens com capturas trazem os ids delas em
   capturas. */
async function comAsRespostas(env, rows) {
  if (!rows || !rows.length) return rows || [];
  const ids = rows.map((r) => r.id);
  const msgs = (
    await env.DB.prepare(
      `SELECT id, ticket_id, tipo, texto, at FROM ticket_msgs
        WHERE tipo IN ('resposta', 'pessoa') AND ticket_id IN (${ids.map(() => '?').join(', ')})
        ORDER BY at, rowid`
    ).bind(...ids).all()
  ).results || [];
  const capturasDe = await capturasDosPedidos(env, ids);
  const comCapturas = (o, caps) => (caps.length ? Object.assign(o, { capturas: caps }) : o);
  const porPedido = {};
  msgs.forEach((m) => {
    (porPedido[m.ticket_id] = porPedido[m.ticket_id] || [])
      .push(comCapturas({ de: m.tipo === 'pessoa' ? 'pessoa' : 'equipa', texto: m.texto, at: m.at }, capturasDe(m.ticket_id, m.id)));
  });
  return rows.map((r) => {
    let mensagens = porPedido[r.id] || [];
    if (r.reply && !mensagens.some((m) => m.de === 'equipa')) mensagens = [{ de: 'equipa', texto: r.reply, at: r.updated_at }].concat(mensagens);
    return Object.assign(comCapturas({}, capturasDe(r.id, null)), r, { mensagens, respostas: mensagens.filter((m) => m.de === 'equipa').map(({ texto, at }) => ({ texto, at })) });
  });
}
