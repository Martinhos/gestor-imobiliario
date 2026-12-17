// A autorização da equipa para ver a conta, do lado da pessoa (KAN-528): ler
// o estado de cada pedido e a lista das vistas, autorizar ou recusar o pedido
// da equipa num pedido de ajuda, e remover a autorização. A equipa pede no
// back office (equipa-api.js, «Pedir para ver a conta»); as regras e o que o
// KAN-527 usa vivem em lib/autorizacao-equipa.js. A autorização geral (24
// horas ou 7 dias, sem pedido) já não existe: o POST e o DELETE sem pedido
// dão 410.

import { json, err, body, now } from '../lib/http.js';
import { rateLimit } from '../lib/limites.js';
import { aceitarAutorizacao, recusarAutorizacao, removerAutorizacao, estadosDaConta, vistasDe } from '../lib/autorizacao-equipa.js';
import { auditarSaidas, fecharVencidasComRasto } from '../lib/sessao-leitura.js';
import { marcaDosPedidos } from './tickets.js';

// o caminho das rotas; o de cada pedido leva o id dele a seguir
const CAMINHO = '/api/conta/autorizacao-equipa';

/* Rotas da autorização da equipa, todas da conta de quem pede (a sessão diz
   qual; o id no caminho é o de um pedido, e só conta se for dela, por isso
   nunca se lê nem se muda a de outra conta). Cada uma tem o seu travão por
   conta: as leituras (autzl:) e as escritas (autz:).
   · GET /api/conta/autorizacao-equipa — o estado de cada pedido (com o
     motivo da equipa e o assunto), as vistas e a marca dos pedidos: a app
     pede-o ao abrir e ao voltar, para o sino saber dos pedidos da equipa
     sem abrir a Ajuda (KAN-527-6) e para a lista dos pedidos se reler
     quando eles mudaram (KAN-545);
   · POST /api/conta/autorizacao-equipa/<pedido> { resposta: 'autorizar' |
     'recusar' } — a resposta ao pedido da equipa nesse pedido;
   · DELETE /api/conta/autorizacao-equipa/<pedido> — remove a autorização
     desse pedido (e fecha as vistas abertas dela).
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   path, method e o utilizador em c.me).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o encaminhador tentar a seguinte. */
export async function rotasAutorizacao(c) {
  const { env, request, path, method, me } = c;
  if (path !== CAMINHO && !path.startsWith(CAMINHO + '/')) return;
  const resto = path.slice(CAMINHO.length + 1);
  let pedidoId = '';
  try { pedidoId = resto ? decodeURIComponent(resto) : ''; } catch (e) { return err(404, 'Pedido não encontrado.'); }
  if (pedidoId.indexOf('/') > -1 || pedidoId.length > 64) return err(404, 'Pedido não encontrado.');

  if (method === 'GET' && !pedidoId) {
    if (!(await rateLimit(env, 'autzl:' + me.id, 120, 3600))) {
      return err(429, 'Abriste isto muitas vezes seguidas. Espera um pouco.');
    }
    return json(await estadoDe(env, me.id, now()));
  }

  // a autorização geral (24 horas ou 7 dias, sem pedido) acabou a 2026-12-17
  if (method !== 'GET' && !pedidoId) {
    return err(410, 'A autorização geral já não existe: quando a equipa precisar de ver a tua conta, pede-o num pedido teu, e tu autorizas ou recusas lá.');
  }

  if (method === 'POST') {
    if (!(await rateLimit(env, 'autz:' + me.id, 20, 3600))) {
      return err(429, 'Mudaste a autorização muitas vezes seguidas. Espera um pouco.');
    }
    const b = await body(request);
    const resposta = b && typeof b.resposta === 'string' ? b.resposta : '';
    if (resposta !== 'autorizar' && resposta !== 'recusar') return err(400, 'Escolhe autorizar ou recusar.');
    const t = now();
    if (resposta === 'autorizar') {
      if (!(await aceitarAutorizacao(env, me.id, pedidoId, t))) {
        return err(404, 'A equipa não está à espera de autorização neste pedido.');
      }
      return json(await estadoDe(env, me.id, t), 201);
    }
    if (!(await recusarAutorizacao(env, me.id, pedidoId, t))) {
      return err(404, 'A equipa não está à espera de autorização neste pedido.');
    }
    return json(await estadoDe(env, me.id, t));
  }

  if (method === 'DELETE') {
    if (!(await rateLimit(env, 'autz:' + me.id, 20, 3600))) {
      return err(429, 'Mudaste a autorização muitas vezes seguidas. Espera um pouco.');
    }
    const t = now();
    // as vistas que já tinham acabado fecham com a hora delas; as que estão abertas fecham agora
    await fecharVencidasComRasto(env, t, me.id);
    const r = await removerAutorizacao(env, me.id, pedidoId, t);
    if (!r) return err(404, 'Não há autorização para remover neste pedido: talvez já tenha acabado.');
    await auditarSaidas(env, r.vistas, 'a pessoa removeu a autorização', t);
    return json(await estadoDe(env, me.id, t));
  }
}

/* O que a pessoa vê: o estado do pedido de autorização de cada pedido dela
   (à espera, em vigor até quando, recusado, acabou), com o motivo que a
   equipa escreveu ao pedir (ela lê-o antes de autorizar, KAN-527-7) e o
   assunto do pedido (o sino diz qual), as vistas da equipa, cada uma com o
   nome de quem viu e a hora — sem o motivo de cada vista e sem o id de quem
   viu —, e a marca dos pedidos (tickets.js:marcaDosPedidos).
   Recebe: env; uid — o id da conta; t — o instante em ms.
   Devolve: promessa de { pedidos: { <pedidoId>: { estado, pedidaAt,
   aceiteAt, expiraAt, fimAt, motivo, assunto } }, vistas: [{ nome, inicioAt,
   fimAt }], marca }. */
async function estadoDe(env, uid, t) {
  // uma vista cujo fim já passou não aparece aberta: fecha com a hora certa (KAN-527)
  await fecharVencidasComRasto(env, t, uid);
  const pedidos = await estadosDaConta(env, uid, t);
  const vistas = (await vistasDe(env, uid)).map((v) => ({ nome: v.nome, inicioAt: v.inicioAt, fimAt: v.fimAt }));
  return { pedidos, vistas, marca: await marcaDosPedidos(env, uid) };
}
