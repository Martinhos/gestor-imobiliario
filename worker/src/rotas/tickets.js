// Pedidos de ajuda e erros comunicados pela app.
import { notifySuporte, ticketEmbed } from '../notify.js';
import { json, err, body, now } from '../lib/http.js';
import { rateLimit } from '../lib/limites.js';

/* Rotas dos pedidos de ajuda: criar um pedido (grava na D1, avisa o suporte
   no Discord e envia o número por email a quem escreveu) e listar os pedidos
   da própria pessoa — só os que ela contou, não os erros registados pela app.
   Devolve a Response, ou nada.
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   ctx, path, method e o utilizador em c.me).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o encaminhador tentar a seguinte. */
export async function rotasTickets(c) {
  const { env, request, ctx, path, method, me } = c;

  // ---- Pedidos de ajuda e relatórios de erro ------------------------------

  if (path === '/api/tickets' && method === 'POST') {
    if (!(await rateLimit(env, 'tk:' + me.id, 10, 3600))) {
      return err(429, 'Já enviaste vários pedidos seguidos. Espera um pouco.');
    }
    const b = await body(request);
    const kind = b && b.kind === 'sugestao' ? 'sugestao' : 'problema';
    const subject = String((b && b.subject) || '').trim().slice(0, 140);
    const text = String((b && b.body) || '').trim().slice(0, 4000);
    if (!subject || !text) return err(400, 'Escreve um assunto e a descrição.');
    const id = crypto.randomUUID(), t = now();
    const row = {
      id, kind, subject, body: text, status: 'criado', created_at: t,
      context: String((b && b.context) || '').slice(0, 300),
    };
    await env.DB.prepare(
      `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, context, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'criado', 'user', ?, ?, ?)`
    ).bind(id, me.id, kind, subject, text, row.context, t, t).run();
    const { ticketButtons } = await import('../discord.js');
    // um pedido contado por alguém é trabalho de suporte, não de quem programa
    notifySuporte(env, ctx, ticketEmbed(row, me, env), ticketButtons(id));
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
    // a pessoa vê o que contou, não os erros que a app registou por ela
    const rows = (
      await env.DB.prepare(
        `SELECT id, kind, subject, body, status, reply, created_at, updated_at
           FROM tickets WHERE user_id = ? AND category = 'user'
          ORDER BY created_at DESC LIMIT 50`
      ).bind(me.id).all()
    ).results;
    return json({ tickets: await comAsRespostas(env, rows) });
  }
}

/* As respostas da equipa a cada pedido, para a janela de leitura da Ajuda
   (web/cloud/ajuda.js:CW.pedidoAbrir): o fio vive em ticket_msgs, e a coluna
   reply é só a última. Vai só o texto e a hora de cada resposta — nem as notas
   internas, nem quem respondeu (o nome e o id de Discord são da equipa, não
   da pessoa). Os ids vêm da consulta dos pedidos da própria pessoa, por isso
   o fio de outra conta nunca entra. Um pedido com reply e sem fio (os de antes
   do fio, migração 0011) fica com a reply como resposta única.
   Recebe: env — o ambiente do worker (env.DB); rows — os pedidos da pessoa,
   como saem do SELECT do GET /api/tickets.
   Devolve: promessa das mesmas linhas, cada uma com respostas: [{texto, at}]
   pela ordem em que foram dadas. */
async function comAsRespostas(env, rows) {
  if (!rows || !rows.length) return rows || [];
  const ids = rows.map((r) => r.id);
  const msgs = (
    await env.DB.prepare(
      `SELECT ticket_id, texto, at FROM ticket_msgs
        WHERE tipo = 'resposta' AND ticket_id IN (${ids.map(() => '?').join(', ')})
        ORDER BY at`
    ).bind(...ids).all()
  ).results || [];
  const porPedido = {};
  msgs.forEach((m) => { (porPedido[m.ticket_id] = porPedido[m.ticket_id] || []).push({ texto: m.texto, at: m.at }); });
  return rows.map((r) => Object.assign({}, r, {
    respostas: porPedido[r.id] || (r.reply ? [{ texto: r.reply, at: r.updated_at }] : []),
  }));
}
