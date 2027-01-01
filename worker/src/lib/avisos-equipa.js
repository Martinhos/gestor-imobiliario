/* Os avisos nativos da equipa: o telemóvel (Web Push) e o email (KAN-513)
   -----------------------------------------------------------------------
   Ao lado do Discord, até ele sair (KAN-516): quem chama é o notify.js, e a
   falha de um não cala o outro.

   Quem recebe confere-se em cada envio, e não quando se ligam os avisos:
   membro ativo da equipa (lib/equipa-membros.js), com um cargo que entra no
   back office deste ambiente e que vê aquele género de pedido (papeis.js:vePedido, a
   mesma regra das listas). Quem perdeu o cargo deixa de receber, mesmo com o
   aparelho ainda ligado. Cada pessoa liga os avisos em cada aparelho: nada vem
   ligado.

   O texto é fixo por tipo (TIPOS) e leva, no máximo, o número curto do pedido
   ou uma contagem: passa pelo serviço de push do browser e pela caixa de
   correio, e um pedido fala de pessoas (a mesma regra do Discord, KAN-458,
   notify.js:SO_NO_BACK_OFFICE). Quem chama só diz o tipo e o id, e não tem por
   onde mandar o resto.

   O email é para quem não recebeu no telemóvel: um por tipo e por hora, e os
   que vierem a seguir juntam-se num só (porNoEmail, e a rotinaDosAvisos no cron
   de hora a hora).

   Não importa o notify.js, o limites.js nem o relatos.js: os três acabam aqui,
   e era um ciclo. Um aviso que falha também não abre um relato, que mandava
   outro aviso. */

import { vePedido, papeisDoAmbiente } from './papeis.js';
import { cargosDaLinha, aleatorioHex, hashDoToken } from './equipa-membros.js';
import { enderecoDaEquipa } from './endereco-unico.js';
import { chavesVapid, enviarPush } from './web-push.js';
import { prazosPorAvisar, marcarPrazoAvisado } from './pedidos-de-dados.js';
import { emLisboa } from './caixa-pedidos.js';
import { emailAvisoDaEquipa, emailCodigoDosAvisos } from './correio.js';

// os aparelhos que um membro pode ter ligados: o sexto tira o que não se abre há mais tempo
export const MAX_APARELHOS = 5;
/* Quantos pedidos para fora (push e emails) faz um aviso, e quantos faz a
   rotina do cron ao todo: o plano dá 50 por invocação, e a mesma hora do cron
   já gasta os da vigia e até 20 emails às pessoas (avisos-atraso.js). O que não
   cabe fica para a hora seguinte. */
const MAX_ENVIOS = 20, MAX_ENVIOS_DO_CRON = 15;
// quantos emails juntos e quantos prazos vê a rotina de cada vez
const MAX_EMAILS = 5, MAX_PRAZOS = 3;
// o código que confirma o email: quanto vale, e quantas vezes se pode errar
export const CODIGO_TTL = 10 * 60 * 1000;
export const CODIGO_ERROS = 5;
const HORA = 3600000;
// a hora de Lisboa a partir da qual se avisa de um prazo
const HORA_DOS_PRAZOS = 9;

/* Os tipos de aviso. nome — na secção «Avisos»; titulo e texto — o que se lê
   no aviso (# é o número curto, ou a contagem); seccao — onde abre; de — os
   géneros de pedido de que fala: recebe-o quem vê algum deles. */
export const TIPOS = {
  pedido: { nome: 'Pedidos novos', titulo: 'Pedido novo', texto: 'Pedido #.', seccao: 'pedidos', de: [{ category: 'user', kind: 'problema' }] },
  sugestao: { nome: 'Sugestões novas', titulo: 'Sugestão nova', texto: 'Pedido #.', seccao: 'pedidos', de: [{ category: 'user', kind: 'sugestao' }] },
  dados: { nome: 'Pedidos sobre os dados pessoais', titulo: 'Pedido novo sobre os dados pessoais', texto: 'Pedido #. Tem prazo para responder.', seccao: 'pedidos', de: [{ category: 'user', kind: 'dados' }] },
  prazo: { nome: 'Prazos dos pedidos sobre os dados pessoais', titulo: 'Prazo de um pedido sobre os dados pessoais', texto: 'Pedido #. O prazo para responder está a acabar ou já passou.', seccao: 'pedidos', de: [{ category: 'user', kind: 'dados' }] },
  mensagem: { nome: 'Mensagens das pessoas nos pedidos', titulo: 'Mensagem nova num pedido', texto: 'Pedido #.', seccao: 'pedidos', de: [{ category: 'user', kind: 'problema' }, { category: 'user', kind: 'sugestao' }, { category: 'user', kind: 'dados' }] },
  erro: { nome: 'Erros da app e do servidor', titulo: 'Erro na app ou no servidor', texto: 'Erro #.', seccao: 'erros', de: [{ category: 'client' }, { category: 'server' }] },
  seguranca: { nome: 'Segurança', titulo: 'Limite atingido', texto: 'Ticket de segurança #.', seccao: 'erros', de: [{ category: 'seguranca' }] },
  operacao: { nome: 'Cópias e rotinas que falham', titulo: 'Uma rotina do servidor falhou', texto: 'Erro #.', seccao: 'erros', de: [{ category: 'infra' }] },
  consumo: { nome: 'Consumo perto do limite', titulo: 'Consumo perto do limite', texto: 'Limites do plano gratuito acima dos 80%: #.', seccao: 'operacao', de: [{ category: 'infra' }] },
  resumo: { nome: 'Resumo do dia', titulo: 'Resumo do dia', texto: 'Os números de hoje estão na Operação.', seccao: 'operacao', de: [{ category: 'infra' }] },
  deploy: { nome: 'Deploys que falham', titulo: 'Um deploy falhou', texto: 'Corrida # no GitHub.', seccao: '', de: [{ category: 'server' }] },
};
// o aviso do botão «Mandar um aviso de teste»: não é um tipo que se escolha
const TESTE = { nome: 'Aviso de teste', titulo: 'Aviso de teste', texto: 'Os avisos da equipa chegam aqui.', seccao: 'avisos' };

/* Se um membro com estes cargos recebe um tipo de aviso.
   Recebe: papeis; tipo — uma chave de TIPOS; kind (opcional) — o do pedido, num
   tipo que fala de vários.
   Devolve: booleano. */
const recebe = (papeis, tipo, kind) => TIPOS[tipo].de.some((d) => (!kind || !d.kind || d.kind === kind) && vePedido(papeis, d));

/* Os tipos que estes cargos podem receber neste ambiente, para a secção «Avisos».
   Recebe: env; papeis.
   Devolve: as chaves de TIPOS. */
export function tiposDe(env, papeis) {
  const aqui = papeisDoAmbiente(env, papeis);
  return Object.keys(TIPOS).filter((t) => recebe(aqui, t));
}

/* O que um aviso diz. Do alvo só passa o que tem a forma de um id ou de um
   número, e só os 8 primeiros caracteres se leem.
   Recebe: env — o ambiente (fora da produção, o título diz qual); tipo — uma
   chave de TIPOS, ou 'teste'; alvo (opcional) — o id do pedido, a contagem ou o
   número da corrida.
   Devolve: { titulo, texto, caminho (dentro do back office), marca (a
   mesma no mesmo alvo: o aviso novo toma o lugar do velho) }. */
export function textoDoAviso(env, tipo, alvo) {
  const t = TIPOS[tipo] || TESTE, id = /^[A-Za-z0-9-]{1,64}$/.test(String(alvo == null ? '' : alvo)) ? String(alvo) : '';
  const comId = (t.seccao === 'pedidos' || t.seccao === 'erros') && id;
  return {
    titulo: (env && env.ENV_NAME ? '[' + env.ENV_NAME + '] ' : '') + t.titulo,
    texto: t.texto.replace('#', id.slice(0, 8) || 'sem número'),
    caminho: '/equipa' + (t.seccao ? '#' + t.seccao + (comId ? '/' + encodeURIComponent(id) : '') : ''),
    marca: tipo + (id ? ':' + id.slice(0, 8) : ''),
  };
}

// uma lista guardada por vírgulas. Recebe: v — o texto. Devolve: a lista.
const partir = (v) => String(v || '').split(',').filter(Boolean);

/* Quem recebe um aviso agora, com as escolhas e os aparelhos de cada um.
   Recebe: env; tipo; kind (opcional); so (opcional) — o id de um só membro.
   Devolve: promessa da lista [{ id, email, querPush, querEmail, aparelhos }]. */
async function destinatarios(env, tipo, kind, so) {
  const ms = (await env.DB.prepare(
    `SELECT m.id, m.papeis, a.email, a.sem_push, a.sem_email FROM equipa_membros m
       LEFT JOIN equipa_avisos a ON a.membro_id = m.id WHERE m.removed_at IS NULL`
  ).all()).results || [];
  const estes = ms.filter((m) => {
    const papeis = papeisDoAmbiente(env, cargosDaLinha(m.papeis));
    return papeis.length > 0 && (so ? m.id === so : recebe(papeis, tipo, kind));
  });
  if (!estes.length) return [];
  const aps = (await env.DB.prepare(
    'SELECT id, membro_id, endereco, p256dh, auth FROM equipa_aparelhos ORDER BY visto_at DESC'
  ).all()).results || [];
  return estes.map((m) => ({
    id: m.id, email: m.email || '', querPush: !partir(m.sem_push).includes(tipo), querEmail: !partir(m.sem_email).includes(tipo),
    aparelhos: aps.filter((a) => a.membro_id === m.id).slice(0, MAX_APARELHOS),
  }));
}

/* Se há alguém na equipa a quem este aviso chegue: é o que decide se a vigia
   do consumo e o resumo do dia correm sem um canal do Discord.
   Recebe: env; tipo.
   Devolve: promessa de booleano; false sem base ou com a base em baixo. */
export async function haQuemReceba(env, tipo) {
  if (!env.DB) return false;
  try {
    const push = !!chavesVapid(env);
    return (await destinatarios(env, tipo)).some((m) => (push && m.querPush && m.aparelhos.length > 0) || (m.querEmail && !!m.email));
  } catch (e) {
    return false;
  }
}

/* Manda um aviso aos aparelhos de um membro, e trata das respostas: o que já
   não existe sai da base, e o que falha fica marcado.
   Recebe: env; aparelhos; aviso — o de textoDoAviso; agora.
   Devolve: promessa de quantos o receberam. */
async function mandarAosAparelhos(env, aparelhos, aviso, agora) {
  const vapid = chavesVapid(env);
  if (!vapid || !aparelhos.length) return 0;
  const carga = JSON.stringify(aviso);
  const feitos = await Promise.all(aparelhos.map(async (ap) => {
    const r = await enviarPush(vapid, ap, carga, agora);
    const st = r === 'acabou' ? env.DB.prepare('DELETE FROM equipa_aparelhos WHERE id = ?').bind(ap.id)
      : r === 'ok' ? env.DB.prepare('UPDATE equipa_aparelhos SET falha_at = NULL WHERE id = ? AND falha_at IS NOT NULL').bind(ap.id)
        : env.DB.prepare('UPDATE equipa_aparelhos SET falha_at = ? WHERE id = ? AND falha_at IS NULL').bind(agora, ap.id);
    await st.run();
    return r === 'ok';
  }));
  return feitos.filter(Boolean).length;
}

/* Um email de um tipo de aviso: com um só, o texto dele; com vários, quantos são.
   Recebe: env; para — o endereço; tipo; alvo — o do último; n — quantos.
   Devolve: promessa de true quando o Resend o aceitou. */
async function mandarEmail(env, para, tipo, alvo, n) {
  const a = textoDoAviso(null, tipo, n > 1 ? '' : alvo);
  const nome = TIPOS[tipo] ? TIPOS[tipo].nome : TESTE.nome;
  const r = await emailAvisoDaEquipa(env, para, {
    titulo: n > 1 ? nome + ': ' + n + ' avisos' : a.titulo,
    texto: n > 1 ? 'Chegaram ' + n + ' avisos deste tipo desde o último email.' : a.texto,
    ligacao: enderecoDaEquipa(env) + a.caminho,
  });
  return r.enviado === true;
}

/* Um aviso por email, com o teto: o primeiro da hora segue já; os outros ficam
   contados, e a rotina da hora seguinte junta-os num só. Conta-se antes de
   enviar e desconta-se depois: se o envio falhar, ou se já não couber nesta
   invocação, a rotina trata dele.
   Recebe: env; m — o membro; tipo; alvo; agora; gasto — { livres }.
   Devolve: promessa de nada. */
async function porNoEmail(env, m, tipo, alvo, agora, gasto) {
  const hora = Math.floor(agora / HORA), id = String(alvo == null ? '' : alvo).slice(0, 64);
  const r = await env.DB.prepare(
    `INSERT INTO equipa_avisos_email (membro_id, tipo, hora, pendentes, alvo) VALUES (?, ?, ?, 1, ?)
     ON CONFLICT (membro_id, tipo) DO UPDATE SET hora = excluded.hora, pendentes = 1, alvo = excluded.alvo
      WHERE equipa_avisos_email.hora < excluded.hora AND equipa_avisos_email.pendentes = 0`
  ).bind(m.id, tipo, hora, id).run();
  if (!(r.meta && r.meta.changes >= 1)) {
    await env.DB.prepare('UPDATE equipa_avisos_email SET pendentes = pendentes + 1, alvo = ? WHERE membro_id = ? AND tipo = ?').bind(id, m.id, tipo).run();
    return;
  }
  if (gasto.livres <= 0) return;
  gasto.livres--;
  if (await mandarEmail(env, m.email, tipo, alvo, 1)) await descontar(env, m.id, tipo, 1);
}

/* Tira da conta os avisos que já foram num email.
   Recebe: env; membroId; tipo; n.
   Devolve: promessa de nada. */
async function descontar(env, membroId, tipo, n) {
  await env.DB.prepare('UPDATE equipa_avisos_email SET pendentes = MAX(0, pendentes - ?) WHERE membro_id = ? AND tipo = ?').bind(n, membroId, tipo).run();
}

/* A entrega de um aviso a quem o recebe: aos aparelhos de cada um e, a quem
   não chegou a nenhum, por email.
   Recebe: env; aviso — { tipo, alvo, kind }; agora; gasto — { livres: quantos
   pedidos para fora ainda cabem nesta invocação }.
   Devolve: promessa de a quantas pessoas chegou (ou vai chegar, por email). */
async function entregar(env, { tipo, alvo, kind }, agora, gasto) {
  if (!env.DB || !Object.prototype.hasOwnProperty.call(TIPOS, tipo)) return 0;
  const push = !!chavesVapid(env);
  const pessoas = (await destinatarios(env, tipo, kind)).map((m) => {
    const aps = push && m.querPush ? m.aparelhos.slice(0, Math.max(0, gasto.livres)) : [];
    gasto.livres -= aps.length;
    return { m, aps };
  });
  const texto = textoDoAviso(env, tipo, alvo);
  const chegou = await Promise.all(pessoas.map(async ({ m, aps }) => {
    if (await mandarAosAparelhos(env, aps, texto, agora)) return true;
    if (!m.email || !m.querEmail) return false;
    await porNoEmail(env, m, tipo, alvo, agora, gasto);
    return true;
  }));
  return chegou.filter(Boolean).length;
}

/* Avisa a equipa. Nunca lança, e não atrasa quem chama quando há um ctx.
   Recebe: env; ctx — o contexto do pedido, para o waitUntil (pode faltar);
   aviso — { tipo: uma chave de TIPOS, alvo: o id do pedido ou do erro, ou a
   contagem, kind (opcional): o do pedido, para uma mensagem só ir a quem o vê };
   agora (opcional) — em ms; gasto (opcional) — { livres }, quando vários avisos
   saem da mesma invocação.
   Devolve: promessa de a quantas pessoas chegou. */
export function avisarEquipa(env, ctx, aviso, agora, gasto) {
  const p = entregar(env, aviso || {}, agora || Date.now(), gasto || { livres: MAX_ENVIOS }).catch(() => {
    console.error('avisos da equipa: um aviso não saiu');
    return 0;
  });
  if (ctx && ctx.waitUntil) ctx.waitUntil(p);
  return p;
}

/* O aviso de teste de quem está no back office: aos aparelhos dele ou, sem
   nenhum a receber, ao email.
   Recebe: env; membroId; agora.
   Devolve: promessa de { aparelhos: quantos o receberam, email: booleano }. */
export async function avisoDeTeste(env, membroId, agora) {
  const [m] = await destinatarios(env, 'teste', '', membroId);
  if (!m) return { aparelhos: 0, email: false };
  const aparelhos = await mandarAosAparelhos(env, m.aparelhos, textoDoAviso(env, 'teste'), agora);
  return { aparelhos, email: !aparelhos && !!m.email && await mandarEmail(env, m.email, 'teste', '', 1) };
}

/* ------------------------- o cron de hora a hora ------------------------- */

/* Os emails que ficaram contados: um por membro e por tipo, só a quem ainda os
   recebe. Os de quem saiu, perdeu o cargo ou os desligou apagam-se.
   Recebe: env; agora; gasto — { livres }.
   Devolve: promessa de { enviados, falhados }. */
async function emailsPendentes(env, agora, gasto) {
  const hora = Math.floor(agora / HORA), out = { enviados: 0, falhados: 0 };
  const filas = (await env.DB.prepare(
    'SELECT * FROM equipa_avisos_email WHERE pendentes > 0 AND hora < ? ORDER BY hora LIMIT ?'
  ).bind(hora, MAX_EMAILS).all()).results || [];
  for (const f of filas) {
    if (gasto.livres <= 0) break;
    const m = TIPOS[f.tipo] && (await destinatarios(env, f.tipo)).find((x) => x.id === f.membro_id);
    if (!m || !m.email || !m.querEmail) {
      await env.DB.prepare('DELETE FROM equipa_avisos_email WHERE membro_id = ? AND tipo = ?').bind(f.membro_id, f.tipo).run();
      continue;
    }
    await env.DB.prepare('UPDATE equipa_avisos_email SET hora = ? WHERE membro_id = ? AND tipo = ?').bind(hora, f.membro_id, f.tipo).run();
    gasto.livres--;
    if (await mandarEmail(env, m.email, f.tipo, f.alvo, f.pendentes)) {
      await descontar(env, f.membro_id, f.tipo, f.pendentes);
      out.enviados++;
    } else out.falhados++;
  }
  return out;
}

/* O que os avisos fazem de hora a hora: os emails que se juntaram e, a partir
   das 9h de Lisboa, os pedidos sobre os dados pessoais com o prazo a acabar,
   uma vez por data-limite. Um prazo que não chegou a ninguém fica por avisar.
   Nunca lança.
   Recebe: env; agora — em ms.
   Devolve: promessa de { ok, feitos, detalhe (para o op_log) }. */
export async function rotinaDosAvisos(env, agora) {
  try {
    let prazos = 0;
    const gasto = { livres: MAX_ENVIOS_DO_CRON };
    if (new Date(emLisboa(agora)).getUTCHours() >= HORA_DOS_PRAZOS) {
      for (const p of await prazosPorAvisar(env, agora, MAX_PRAZOS)) {
        if (!(await avisarEquipa(env, null, { tipo: 'prazo', alvo: p.ticket_id }, agora, gasto))) continue;
        await marcarPrazoAvisado(env, p);
        prazos++;
      }
    }
    const e = await emailsPendentes(env, agora, gasto);
    return { ok: !e.falhados, feitos: prazos + e.enviados, detalhe: prazos + (prazos === 1 ? ' prazo avisado · ' : ' prazos avisados · ') + e.enviados + (e.enviados === 1 ? ' email · ' : ' emails · ') + e.falhados + ' por mandar' };
  } catch (e) {
    return { ok: false, feitos: 0, detalhe: 'a rotina dos avisos da equipa falhou' };
  }
}

/* ------------------------ os aparelhos de cada um ------------------------ */

/* Liga os avisos num aparelho. Um endereço que já era de outra pessoa passa a
   ser desta: no mesmo browser, só recebe quem lá entrou por último.
   Recebe: env; membroId; sessao — { token, chaveId } da sessão da equipa; sub —
   a de lib/web-push.js:subscricaoLimpa; nome — o do aparelho; agora.
   Devolve: promessa do id do aparelho. */
export async function guardarAparelho(env, membroId, sessao, sub, nome, agora) {
  const hash = await hashDoToken(sessao.token);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM equipa_aparelhos WHERE endereco = ? AND membro_id <> ?').bind(sub.endereco, membroId),
    env.DB.prepare(
      `INSERT INTO equipa_aparelhos (id, membro_id, endereco, p256dh, auth, aparelho, sessao_hash, chave_id, created_at, visto_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (endereco) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, aparelho = excluded.aparelho,
         sessao_hash = excluded.sessao_hash, chave_id = excluded.chave_id, visto_at = excluded.visto_at, falha_at = NULL`
    ).bind(aleatorioHex(16), membroId, sub.endereco, sub.p256dh, sub.auth, String(nome || '').slice(0, 60), hash, sessao.chaveId || null, agora, agora),
    env.DB.prepare(
      `DELETE FROM equipa_aparelhos WHERE membro_id = ?1 AND id NOT IN
         (SELECT id FROM equipa_aparelhos WHERE membro_id = ?1 ORDER BY visto_at DESC, created_at DESC LIMIT ?2)`
    ).bind(membroId, MAX_APARELHOS),
  ]);
  const a = await env.DB.prepare('SELECT id FROM equipa_aparelhos WHERE endereco = ?').bind(sub.endereco).first();
  return a ? a.id : '';
}

/* O back office abriu num browser com uma subscrição: se é de quem entrou, a
   linha passa para a sessão de agora; se era de outra pessoa, sai.
   Recebe: env; membroId; sessao — { token, chaveId }; endereco; agora.
   Devolve: promessa do id do aparelho, ou de '' quando os avisos não estão
   ligados aqui para esta pessoa. */
export async function aparelhoVisto(env, membroId, sessao, endereco, agora) {
  const a = await env.DB.prepare('SELECT id, membro_id FROM equipa_aparelhos WHERE endereco = ?').bind(String(endereco || '')).first();
  if (!a) return '';
  if (a.membro_id !== membroId) {
    await env.DB.prepare('DELETE FROM equipa_aparelhos WHERE id = ?').bind(a.id).run();
    return '';
  }
  await env.DB.prepare('UPDATE equipa_aparelhos SET sessao_hash = ?, chave_id = ?, visto_at = ? WHERE id = ?')
    .bind(await hashDoToken(sessao.token), sessao.chaveId || null, agora, a.id).run();
  return a.id;
}

/* Desliga os avisos num aparelho de um membro.
   Recebe: env; membroId; id — o do aparelho.
   Devolve: promessa de true quando o aparelho era dele. */
export async function removerAparelho(env, membroId, id) {
  const r = await env.DB.prepare('DELETE FROM equipa_aparelhos WHERE id = ? AND membro_id = ?').bind(String(id), membroId).run();
  return !!(r.meta && r.meta.changes === 1);
}

/* Uma sessão da equipa acabou (o «Sair», ou fechada pelo servidor): o aparelho
   que ela ligou deixa de receber. Passadas as 8 horas da sessão, fica. Nunca lança.
   Recebe: env; token — o da sessão.
   Devolve: promessa de nada. */
export async function largarAparelhosDaSessao(env, token) {
  try {
    await env.DB.prepare('DELETE FROM equipa_aparelhos WHERE sessao_hash = ?').bind(await hashDoToken(token)).run();
  } catch (e) {
    console.error('avisos da equipa: o aparelho da sessão não saiu');
  }
}

/* O que a secção «Avisos» mostra. Nunca leva o endereço nem as chaves de um aparelho.
   Recebe: env; membroId; papeis — os da sessão.
   Devolve: promessa de { chave (a pública, ou '' sem push), aparelhos,
   email, emailPorConfirmar, tipos: [{ id, nome, push, email }] }. */
export async function estadoDosAvisos(env, membroId, papeis) {
  const vapid = chavesVapid(env);
  const aps = (await env.DB.prepare(
    'SELECT id, aparelho, created_at, visto_at, falha_at FROM equipa_aparelhos WHERE membro_id = ? ORDER BY created_at'
  ).bind(membroId).all()).results || [];
  const p = (await env.DB.prepare('SELECT * FROM equipa_avisos WHERE membro_id = ?').bind(membroId).first()) || {};
  const semPush = partir(p.sem_push), semEmail = partir(p.sem_email);
  return {
    chave: vapid ? vapid.publica : '',
    aparelhos: aps.map((a) => ({ id: a.id, nome: a.aparelho, desde: a.created_at, visto: a.visto_at, falha: !!a.falha_at })),
    email: p.email || '',
    emailPorConfirmar: p.email_novo && p.codigo_ate >= Date.now() && p.codigo_erros < CODIGO_ERROS ? p.email_novo : '',
    tipos: tiposDe(env, papeis).map((id) => ({ id, nome: TIPOS[id].nome, push: !semPush.includes(id), email: !semEmail.includes(id) })),
  };
}

/* Liga ou desliga um tipo de aviso num dos caminhos.
   Recebe: env; membroId; tipo — uma chave de TIPOS; por — 'push' ou 'email';
   ligado; agora.
   Devolve: promessa de nada. */
export async function escolher(env, membroId, tipo, por, ligado, agora) {
  const p = (await env.DB.prepare('SELECT sem_push, sem_email FROM equipa_avisos WHERE membro_id = ?').bind(membroId).first()) || {};
  const fora = { push: partir(p.sem_push), email: partir(p.sem_email) };
  fora[por] = fora[por].filter((t) => t !== tipo).concat(ligado ? [] : [tipo]);
  await env.DB.prepare(
    `INSERT INTO equipa_avisos (membro_id, sem_push, sem_email, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (membro_id) DO UPDATE SET sem_push = excluded.sem_push, sem_email = excluded.sem_email, updated_at = excluded.updated_at`
  ).bind(membroId, fora.push.join(','), fora.email.join(','), agora).run();
}

/* Pede um email para os avisos: manda-lhe um código, e só depois de o escrever
   no back office é que o endereço recebe alguma coisa. O que já lá estava
   continua a valer até então. Um código que não seguiu deixa de contar.
   Recebe: env; membroId; email — já conferido; agora.
   Devolve: promessa de true quando o código seguiu. */
export async function pedirEmail(env, membroId, email, agora) {
  const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
  await env.DB.prepare(
    `INSERT INTO equipa_avisos (membro_id, email_novo, codigo_hash, codigo_ate, codigo_erros, updated_at) VALUES (?, ?, ?, ?, 0, ?)
     ON CONFLICT (membro_id) DO UPDATE SET email_novo = excluded.email_novo, codigo_hash = excluded.codigo_hash,
       codigo_ate = excluded.codigo_ate, codigo_erros = 0, updated_at = excluded.updated_at`
  ).bind(membroId, email, await hashDoToken(membroId + ':' + codigo), agora + CODIGO_TTL, agora).run();
  const r = await emailCodigoDosAvisos(env, email, codigo);
  if (r.enviado !== true) await env.DB.prepare('UPDATE equipa_avisos SET email_novo = NULL, codigo_hash = NULL, codigo_ate = NULL WHERE membro_id = ?').bind(membroId).run();
  return r.enviado === true;
}

/* Confirma o email com o código. Cada tentativa conta antes de se ver se o
   código é o certo, para várias ao mesmo tempo não passarem do teto; gastas as
   CODIGO_ERROS, pede-se outro.
   Recebe: env; membroId; codigo — os 6 algarismos; agora.
   Devolve: promessa de booleano. */
export async function confirmarEmail(env, membroId, codigo, agora) {
  const conta = await env.DB.prepare(
    `UPDATE equipa_avisos SET codigo_erros = codigo_erros + 1
      WHERE membro_id = ? AND email_novo IS NOT NULL AND codigo_ate >= ? AND codigo_erros < ?`
  ).bind(membroId, agora, CODIGO_ERROS).run();
  if (!(conta.meta && conta.meta.changes === 1)) return false;
  const r = await env.DB.prepare(
    `UPDATE equipa_avisos SET email = email_novo, email_novo = NULL, codigo_hash = NULL, codigo_ate = NULL, updated_at = ?
      WHERE membro_id = ? AND email_novo IS NOT NULL AND codigo_hash = ?`
  ).bind(agora, membroId, await hashDoToken(membroId + ':' + codigo)).run();
  return !!(r.meta && r.meta.changes === 1);
}

/* Remove o email dos avisos, e o que estava por lhe mandar.
   Recebe: env; membroId; agora.
   Devolve: promessa de nada. */
export async function removerEmail(env, membroId, agora) {
  await env.DB.batch([
    env.DB.prepare('UPDATE equipa_avisos SET email = NULL, email_novo = NULL, codigo_hash = NULL, codigo_ate = NULL, updated_at = ? WHERE membro_id = ?').bind(agora, membroId),
    env.DB.prepare('DELETE FROM equipa_avisos_email WHERE membro_id = ?').bind(membroId),
  ]);
}
