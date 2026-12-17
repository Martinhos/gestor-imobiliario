// A autorização da equipa para ver a conta, do lado da pessoa (KAN-528): ler
// o estado e a lista das vistas, autorizar por 24 horas ou 7 dias, e remover.
// As regras e o que o KAN-527 usa vivem em lib/autorizacao-equipa.js.

import { json, err, body, now } from '../lib/http.js';
import { rateLimit } from '../lib/limites.js';
import { autorizacaoAtiva, autorizar, removerAutorizacao, vistasDe, podarAutorizacoes, vistasAbertasDe, PRAZOS } from '../lib/autorizacao-equipa.js';
import { auditarSaidas, fecharVencidasComRasto } from '../lib/sessao-leitura.js';

// o caminho das três rotas
const CAMINHO = '/api/conta/autorizacao-equipa';

/* Rotas da autorização da equipa, todas da conta de quem pede (a sessão diz
   qual; não há id no caminho, por isso nunca se lê nem se remove a de outra
   conta). Cada uma tem o seu travão por conta: as leituras (autzl:) e as
   escritas (autz:).
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   path, method e o utilizador em c.me).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o encaminhador tentar a seguinte. */
export async function rotasAutorizacao(c) {
  const { env, request, path, method, me } = c;
  if (path !== CAMINHO) return;

  if (method === 'GET') {
    if (!(await rateLimit(env, 'autzl:' + me.id, 120, 3600))) {
      return err(429, 'Abriste isto muitas vezes seguidas. Espera um pouco.');
    }
    return json(await estadoDe(env, me.id, now()));
  }

  if (method === 'POST') {
    if (!(await rateLimit(env, 'autz:' + me.id, 20, 3600))) {
      return err(429, 'Mudaste a autorização muitas vezes seguidas. Espera um pouco.');
    }
    const b = await body(request);
    const prazo = b && typeof b.prazo === 'string' ? b.prazo : '';
    if (!Object.prototype.hasOwnProperty.call(PRAZOS, prazo)) return err(400, 'Escolhe 24 horas ou 7 dias.');
    const t = now();
    await podarAutorizacoes(env, t, me.id);
    // as vistas que já tinham acabado fecham com a hora delas; as abertas fecham com a anterior,
    // e a saída de todas fica na auditoria (KAN-527)
    await fecharVencidasComRasto(env, t, me.id);
    const abertas = await vistasAbertasDe(env, me.id);
    await autorizar(env, me.id, prazo, t);
    await auditarSaidas(env, abertas, 'a pessoa deu uma autorização nova, que substituiu a anterior', t);
    return json(await estadoDe(env, me.id, t), 201);
  }

  if (method === 'DELETE') {
    if (!(await rateLimit(env, 'autz:' + me.id, 20, 3600))) {
      return err(429, 'Mudaste a autorização muitas vezes seguidas. Espera um pouco.');
    }
    const t = now();
    await fecharVencidasComRasto(env, t, me.id);
    const abertas = await vistasAbertasDe(env, me.id);
    if (await removerAutorizacao(env, me.id, t)) await auditarSaidas(env, abertas, 'a pessoa removeu a autorização', t);
    return json(await estadoDe(env, me.id, t));
  }
}

/* O que a pessoa vê: a autorização em vigor (quando a deu e até quando vale)
   e as vistas da equipa, cada uma com o nome de quem viu e a hora — sem o
   motivo, que é da equipa, e sem o id de quem viu.
   Recebe: env; uid — o id da conta; t — o instante em ms.
   Devolve: promessa de { autorizacao: { criadaAt, expiraAt } ou null,
   vistas: [{ nome, inicioAt, fimAt }] }. */
async function estadoDe(env, uid, t) {
  // uma vista cujo fim já passou não aparece aberta: fecha com a hora certa (KAN-527)
  await fecharVencidasComRasto(env, t, uid);
  const a = await autorizacaoAtiva(env, uid, t);
  const vistas = (await vistasDe(env, uid)).map((v) => ({ nome: v.nome, inicioAt: v.inicioAt, fimAt: v.fimAt }));
  return { autorizacao: a ? { criadaAt: a.criadaAt, expiraAt: a.expiraAt } : null, vistas };
}
