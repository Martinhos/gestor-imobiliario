// A subscrição do calendário do telemóvel (KAN-227): a ligação secreta de
// uma conta e o iCalendar que ela serve (lib/calendario-ics.js).
//
// Com sessão, na conta (as Definições, definicoes.js:vCalLigacao):
//   GET    /api/conta/calendario → { ativa, criadaEm, lidaEm, leva }
//   POST   /api/conta/calendario → cria a ligação, ou troca-a por outra (a
//          antiga deixa de servir no mesmo instante): { endereco, criadaEm,
//          leva }. O endereço só sai nesta resposta: na base fica o hash do
//          segredo. Trocar guarda a escolha; uma ligação nova leva tudo
//          (ESCOLHAS: as tarefas, as visitas e os planeados, KAN-227).
//   PUT    /api/conta/calendario { leva: ['tarefas', 'visitas', 'planeados'] }
//          → muda o que a ligação leva (KAN-240, migração 0038), sem a
//          trocar: { ativa, criadaEm, lidaEm, leva }; sem ligação, 404.
//   DELETE /api/conta/calendario → remove a ligação: { ativa: false }.
// leva é a lista do que vai (calendario-ics.js:ESCOLHAS), ou null sem ligação.
// Com o serviço Calendário desligado na conta (lib/servicos.js, o back
// office), o POST e o PUT recusam com o 403 dos serviços desligados
// (servicos.js:FRASE_DESLIGADO); ver e remover continuam (KAN-371).
// Sem sessão, só pelo segredo:
//   GET /api/calendario/<segredo>/tarefas.ics → o iCalendar (text/calendar).
//   Um segredo mal formado, que não existe, trocado, de uma conta apagada
//   ou suspensa, ou de uma conta com o Calendário desligado dá o mesmo 404,
//   com a mesma frase e sem mais nada: a resposta não diz se a ligação
//   existiu. Desligar não apaga a ligação: ligado outra vez, a mesma volta
//   a servir.
//
// Os limites (lib/limites.js, a tabela rate_limits): por IP antes de se
// procurar o segredo (cal:), e por conta depois de o achar (calc:), para
// uma ligação que se espalhou não ser lida sem fim; criar e trocar contam por
// conta (calt:). O segredo nunca vai para um relato: um erro desta rota
// relata-se aqui, com o caminho sem ele.

import { randomToken, sha256hex, CABECALHO_LEITURA } from '../auth.js';
import { json, err, now, clientIp, body } from '../lib/http.js';
import { rateLimit } from '../lib/limites.js';
import { recordReport } from '../lib/relatos.js';
import { servicoDesligado, FRASE_DESLIGADO } from '../lib/servicos.js';
import { eventosDaConta, icsDasTarefas, lerEscolha, ESCOLHAS } from '../lib/calendario-ics.js';

// o caminho da ligação, com o segredo (64 hex minúsculos) no meio; é também
// a exceção da porta do dev (teste.js:passaSemSessao), ancorada e sem a flag
// g (o test() de uma RegExp com g lembra-se de onde ficou)
export const CAMINHO_RE = /^\/api\/calendario\/([a-f0-9]{64})\/tarefas\.ics$/;
// o nome do ficheiro que o calendário pode mostrar
export const FICHEIRO = 'tarefas.ics';
// a frase do 404: a mesma para tudo o que não serve
const NAO_SERVE = 'Esta ligação não serve.';
// o serviço destas rotas, no catálogo (lib/servicos.js:SERVICOS)
const SERVICO = 'calendar';
// os limites: [quantos, janela em segundos]
export const LIMITE_IP = [120, 3600];
export const LIMITE_CONTA = [60, 3600];
export const LIMITE_TROCAS = [20, 3600];
export const LIMITE_ESCOLHAS = [120, 3600];

// O caminho da ligação de um segredo.
// Recebe: segredo — os 64 hex.
// Devolve: o caminho, a começar por /api/.
export const caminhoDaLigacao = (segredo) => '/api/calendario/' + segredo + '/' + FICHEIRO;

// A ligação de uma conta, se a tem.
// Recebe: env; userId.
// Devolve: promessa de { criada_em, lida_em, leva } ou null.
function ligacaoDe(env, userId) {
  return env.DB.prepare('SELECT criada_em, lida_em, leva FROM calendario_ligacoes WHERE user_id = ?').bind(userId).first();
}

// O estado da ligação de uma conta, como as Definições o leem.
// Recebe: l — a linha de ligacaoDe (ou null).
// Devolve: { ativa, criadaEm, lidaEm, leva }.
const estadoDe = (l) => ({ ativa: !!l, criadaEm: l ? l.criada_em : null, lidaEm: l ? l.lida_em || null : null, leva: l ? lerEscolha(l.leva) : null });

// O nome do calendário, que a app do calendário mostra: só a marca, leve a
// ligação o que levar. Era «· tarefas» quando só levava as tarefas, e quem
// a juntava lia que era um calendário só de tarefas (KAN-227); e o Google
// guarda o nome de quando se junta, por isso um nome que seguisse a escolha
// ficava para trás.
// Recebe: env.
// Devolve: o texto.
function nomeDoCalendario(env) {
  return env.ENV_NAME ? 'Rendorium DEV' : 'Rendorium';
}

// O 404 do iCalendar: texto simples, sem pistas.
// Devolve: a Response.
function naoServe() {
  return new Response(NAO_SERVE, { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
}

/* As rotas sem sessão: o iCalendar de uma ligação. Corre antes da sessão
   (api.js), e só responde ao caminho dela; GET e HEAD (o HEAD sem corpo).
   Recebe: c — o contexto do pedido (env, request, ctx, url, path, method).
   Devolve: a Response, ou nada (undefined) quando o caminho não é este. */
export async function rotasCalendarioPublico(c) {
  const { env, request, ctx, url, path, method } = c;
  if (!path.startsWith('/api/calendario/')) return;
  if (method !== 'GET' && method !== 'HEAD') return naoServe();
  try {
    if (!(await rateLimit(env, 'cal:' + clientIp(request), LIMITE_IP[0], LIMITE_IP[1]))) {
      return new Response('Demasiados pedidos. Tenta mais tarde.', { status: 429, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '600' } });
    }
    const m = CAMINHO_RE.exec(path);
    if (!m) return naoServe();
    const hash = await sha256hex(m[1]);
    const lig = await env.DB.prepare(
      `SELECT l.user_id, l.leva FROM calendario_ligacoes l JOIN users u ON u.id = l.user_id
        WHERE l.segredo_hash = ? AND u.deleted_at IS NULL AND u.suspended_at IS NULL`
    ).bind(hash).first();
    if (!lig) return naoServe();
    // o Calendário desligado na conta: a ligação fica, mas não serve (nem se
    // conta como lida) até o ligarem outra vez
    if (await servicoDesligado(env, lig.user_id, SERVICO)) return naoServe();
    if (!(await rateLimit(env, 'calc:' + lig.user_id, LIMITE_CONTA[0], LIMITE_CONTA[1]))) {
      return new Response('Demasiados pedidos. Tenta mais tarde.', { status: 429, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '600' } });
    }
    const t = now();
    const leva = lerEscolha(lig.leva);
    const eventos = await eventosDaConta(env, lig.user_id, new Date(t).toISOString().slice(0, 10), leva);
    // a vista só de leitura da equipa (KAN-527) não conta como uma leitura do calendário da pessoa
    if (!request.headers.has(CABECALHO_LEITURA)) {
      await env.DB.prepare('UPDATE calendario_ligacoes SET lida_em = ? WHERE user_id = ?').bind(t, lig.user_id).run();
    }
    const texto = icsDasTarefas(eventos, {
      agora: t,
      dominio: url.hostname,
      nome: nomeDoCalendario(env),
    });
    return new Response(method === 'HEAD' ? null : texto, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="' + FICHEIRO + '"',
        'X-Robots-Tag': 'noindex',
      },
    });
  } catch (e) {
    // o relato leva o caminho sem o segredo (o index.js relataria o caminho tal e qual)
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(recordReport(env, ctx, 'server', e && e.message,
        method + ' /api/calendario/…/' + FICHEIRO + '\n' + String((e && e.stack) || '').slice(0, 800)));
    }
    return new Response('Erro interno do servidor.', { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

/* As rotas com sessão: ver, criar ou trocar, mudar o que leva e remover a
   ligação da conta.
   Recebe: c — o contexto do pedido, com c.me.
   Devolve: a Response, ou nada (undefined) para o encaminhador seguir. */
export async function rotasCalendario(c) {
  const { env, path, method, me, url } = c;
  if (path !== '/api/conta/calendario') return;

  if (method === 'GET') return json(estadoDe(await ligacaoDe(env, me.id)));

  // criar, trocar e mudar o que leva só com o Calendário ligado; ver e
  // remover a ligação continuam (remover só fecha)
  if ((method === 'POST' || method === 'PUT') && await servicoDesligado(env, me.id, SERVICO)) {
    return err(403, FRASE_DESLIGADO(SERVICO));
  }

  if (method === 'POST') {
    if (!(await rateLimit(env, 'calt:' + me.id, LIMITE_TROCAS[0], LIMITE_TROCAS[1]))) {
      return err(429, 'Trocaste a ligação muitas vezes seguidas. Espera um pouco.');
    }
    const segredo = randomToken(32);
    const t = now();
    // uma ligação nova leva tudo (o servidor deixa de fora o que é de um
    // serviço desligado); trocar não mexe na escolha (o UPDATE não toca no leva)
    await env.DB.prepare(
      `INSERT INTO calendario_ligacoes (user_id, segredo_hash, criada_em, lida_em, leva) VALUES (?, ?, ?, NULL, ?)
       ON CONFLICT (user_id) DO UPDATE SET segredo_hash = excluded.segredo_hash, criada_em = excluded.criada_em, lida_em = NULL`
    ).bind(me.id, await sha256hex(segredo), t, ESCOLHAS.join(',')).run();
    // o endereço leva o segredo: não segue em nenhum Referer
    const l = await ligacaoDe(env, me.id);
    return json({ endereco: url.origin + caminhoDaLigacao(segredo), criadaEm: t, ativa: true, lidaEm: null, leva: lerEscolha(l && l.leva) },
      200, { 'Referrer-Policy': 'no-referrer' });
  }

  if (method === 'PUT') {
    const corpo = await body(c.request);
    const pedida = corpo && Array.isArray(corpo.leva) ? corpo.leva : null;
    if (!pedida || pedida.length > ESCOLHAS.length || pedida.some((x) => ESCOLHAS.indexOf(x) < 0)) {
      return err(400, 'Escolhe o que a ligação leva: tarefas, visitas ou planeados.');
    }
    if (!(await rateLimit(env, 'calv:' + me.id, LIMITE_ESCOLHAS[0], LIMITE_ESCOLHAS[1]))) {
      return err(429, 'Mudaste o que a ligação leva muitas vezes seguidas. Espera um pouco.');
    }
    const r = await env.DB.prepare('UPDATE calendario_ligacoes SET leva = ? WHERE user_id = ?')
      .bind(lerEscolha(pedida).join(','), me.id).run();
    if (!r.meta || !r.meta.changes) return err(404, 'Ainda não tens a ligação. Cria-a primeiro.');
    return json(estadoDe(await ligacaoDe(env, me.id)));
  }

  if (method === 'DELETE') {
    await env.DB.prepare('DELETE FROM calendario_ligacoes WHERE user_id = ?').bind(me.id).run();
    return json(estadoDe(null));
  }

  return err(405, 'Método não permitido.');
}
