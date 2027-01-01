/* As capturas de ecrã dos pedidos de ajuda (KAN-533, migração 0053): guardar,
   prender a um pedido ou a uma mensagem, ler e apagar. Abre-as quem escreveu
   o pedido (rotas/tickets.js) e quem na equipa vê os pedidos das pessoas
   (equipa-api.js); para todos os outros não existem.

   Uma captura sobe antes do texto que a leva. A linha entra na base antes do
   ficheiro, e por isso um envio que falhe a meio deixa sempre uma linha que
   diz onde o ficheiro está, e a poda da noite apaga os dois. */

import { json, err, badId, now } from './http.js';
import { lerAte, tipoDaImagem, imagemSemMetadados } from './imagens.js';
import { registarErro } from './relatos.js';

// quantas capturas leva um pedido, e cada mensagem dele
export const MAX_CAPTURAS = 3;
// o tamanho máximo de uma captura, em bytes
export const MAX_CAPTURA = 10 * 1024 * 1024;
// o lado maior e os píxeis de uma captura: um ficheiro pequeno pode dizer-se enorme e encher a memória de quem o abre
const MAX_LADO = 16384, MAX_PIXEIS = 50000000;
// o que as capturas de uma conta podem ocupar ao todo, em bytes
export const TETO_DAS_CAPTURAS = 200 * 1024 * 1024;
// quanto tempo uma captura espera pelo pedido ou pela mensagem que a leva
const SOLTA_MS = 24 * 3600 * 1000;
// quantas saem em cada passagem da poda (o delete do R2 leva até mil chaves)
const PODA_DE_CADA_VEZ = 500;
// o que fica no lugar do pedido numa captura que a poda vai levar: já não está solta, e não se prende a nada
const MARCA_DA_PODA = 'poda';

/* O princípio das chaves de R2 das capturas de uma conta. O '/' não cabe no
   id de um anexo (files.js:isFileId), e a varredura dos anexos não lhes toca.
   Recebe: uid — o id da conta.
   Devolve: o prefixo, com a barra no fim. */
export const prefixoDasCapturas = (uid) => 'pedidos/' + uid + '/';

/* PUT /api/tickets/capturas: uma captura, com os bytes no corpo, ainda solta.
   O tipo lê-se dos próprios bytes (lib/imagens.js:tipoDaImagem), nunca do que
   o pedido diz, e guarda-se sem os metadados, que numa fotografia dizem onde
   foi tirada (lib/imagens.js:imagemSemMetadados).
   Recebe: env; request — o pedido; uid — a conta com sessão.
   Devolve: promessa da Response: 201 {id}; 400 vazia, 413 grande de mais ou
   sem espaço na conta, 415 quando não é uma imagem das aceites ou não se
   consegue ler. */
export async function guardarCaptura(env, request, uid) {
  const grande = () => err(413, 'A captura é grande de mais: cada uma pode ter até 10 MB.');
  if (Number(request.headers.get('Content-Length') || 0) > MAX_CAPTURA) return grande();
  const veio = await lerAte(request, MAX_CAPTURA);
  if (!veio) return grande();
  if (!veio.byteLength) return err(400, 'A captura chegou vazia.');
  const tipo = tipoDaImagem(veio);
  if (!tipo) return err(415, 'Só entram imagens PNG, JPEG ou WebP.');
  const imagem = imagemSemMetadados(veio, tipo);
  if (!imagem) return err(415, 'Não foi possível ler esta imagem. Experimenta outra captura.');
  if (Math.max(imagem.largura, imagem.altura) > MAX_LADO || imagem.largura * imagem.altura > MAX_PIXEIS) {
    return err(413, 'A captura tem medidas grandes de mais. Recorta-a e envia outra vez.');
  }
  const corpo = imagem.bytes;
  const id = crypto.randomUUID(), chave = prefixoDasCapturas(uid) + id;
  const linha = await env.DB.prepare(
    `INSERT INTO pedido_capturas (id, user_id, chave, tipo, tamanho, created_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6
      WHERE (SELECT COALESCE(SUM(tamanho), 0) FROM pedido_capturas WHERE user_id = ?2) + ?5 <= ?7`
  ).bind(id, uid, chave, tipo, corpo.byteLength, now(), TETO_DAS_CAPTURAS).run();
  if (!linha.meta || !(linha.meta.changes >= 1)) {
    return err(413, 'As capturas dos teus pedidos já ocupam o espaço todo. Envia a mensagem sem captura.');
  }
  // se isto falhar, a linha fica solta: o R2 pode ter guardado o ficheiro na mesma, e a poda leva os dois
  await env.FILES.put(chave, corpo, { httpMetadata: { contentType: tipo } });
  // a linha saiu entretanto (a conta apagou-se a meio): o ficheiro sai também
  const ainda = await env.DB.prepare('SELECT 1 AS n FROM pedido_capturas WHERE id = ?').bind(id).first();
  if (!ainda) {
    await env.FILES.delete(chave);
    return err(404, 'Captura não encontrada.');
  }
  return json({ id }, 201);
}

/* As capturas que um pedido novo ou uma mensagem traz no corpo, conferidas:
   até MAX_CAPTURAS, sem repetidas, todas desta conta e ainda soltas.
   Recebe: env; uid — a conta; lista — o que veio no corpo (pode faltar).
   Devolve: promessa de {ids}, ou de {recusa: a Response 400 ou 409}. */
export async function capturasDoCorpo(env, uid, lista) {
  if (lista === undefined || lista === null) return { ids: [] };
  if (!Array.isArray(lista) || lista.some((id) => typeof id !== 'string' || badId(id))) return { recusa: err(400, 'Capturas inválidas.') };
  const ids = [...new Set(lista)];
  if (ids.length > MAX_CAPTURAS) return { recusa: err(400, 'Cada mensagem leva até ' + MAX_CAPTURAS + ' capturas.') };
  if (!ids.length) return { ids };
  const r = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM pedido_capturas WHERE user_id = ? AND ticket_id IS NULL AND id IN (${ids.map(() => '?').join(', ')})`
  ).bind(uid, ...ids).first();
  if (!r || r.n !== ids.length) return { recusa: json({ error: 'Uma das capturas não chegou. Envia outra vez.', erro: 'capturas' }, 409) };
  return { ids };
}

/* Prende capturas soltas a um pedido, ou a uma mensagem dele, no lote que
   grava o texto: só se o texto ficou mesmo gravado.
   Recebe: env; uid — a conta; ids — as capturas (capturasDoCorpo); pedido —
   o id do pedido; msg — o id da mensagem, ou null para o próprio pedido.
   Devolve: a lista das instruções, para o batch (vazia sem capturas). */
export function opsDePrender(env, uid, ids, pedido, msg) {
  if (!ids.length) return [];
  const sqlGravado = msg ? 'EXISTS (SELECT 1 FROM ticket_msgs WHERE id = ?)' : 'EXISTS (SELECT 1 FROM tickets WHERE id = ?)';
  return [env.DB.prepare(
    `UPDATE pedido_capturas SET ticket_id = ?, msg_id = ?
      WHERE user_id = ? AND ticket_id IS NULL AND id IN (${ids.map(() => '?').join(', ')}) AND ${sqlGravado}`
  ).bind(pedido, msg, uid, ...ids, msg || pedido)];
}

/* As capturas de uma lista de pedidos, pela ordem em que subiram.
   Recebe: env; pedidos — os ids dos pedidos (até 50).
   Devolve: promessa de uma função (pedido, msg) → os ids das capturas dessa
   mensagem; com msg null, as do próprio pedido. */
export async function capturasDosPedidos(env, pedidos) {
  const rows = pedidos.length ? (await env.DB.prepare(
    `SELECT id, ticket_id, msg_id FROM pedido_capturas
      WHERE ticket_id IN (${pedidos.map(() => '?').join(', ')}) ORDER BY created_at, rowid`
  ).bind(...pedidos).all()).results || [] : [];
  return (pedido, msg) => rows.filter((r) => r.ticket_id === pedido && (r.msg_id || null) === (msg || null)).map((r) => r.id);
}

/* A linha de uma captura, para a abrir (rotas/kanban.js:respostaDoAnexo).
   Recebe: env; id — a captura; de — {conta} para quem a enviou, ou {pedido}
   para a equipa, que a abre dentro do pedido onde está presa.
   Devolve: promessa de {chave, nome}, ou null. */
export async function capturaParaAbrir(env, id, de) {
  if (badId(id)) return null;
  const r = de.conta
    ? await env.DB.prepare('SELECT chave FROM pedido_capturas WHERE id = ? AND user_id = ?').bind(id, de.conta).first()
    : await env.DB.prepare('SELECT chave FROM pedido_capturas WHERE id = ? AND ticket_id = ?').bind(id, de.pedido).first();
  return r ? { chave: r.chave, nome: '' } : null;
}

/* DELETE /api/tickets/capturas/:id: larga uma captura que a pessoa removeu
   antes de enviar. Uma já presa a um pedido fica: o que se enviou não muda.
   Recebe: env; uid — a conta; id — a captura.
   Devolve: promessa da Response {ok}, ou 404. */
export async function largarCaptura(env, uid, id) {
  const r = badId(id) ? null : await env.DB.prepare(
    'SELECT chave, tipo, tamanho FROM pedido_capturas WHERE id = ? AND user_id = ? AND ticket_id IS NULL'
  ).bind(id, uid).first();
  if (!r) return err(404, 'Captura não encontrada.');
  // a linha primeiro, e só se continua solta: um envio que a prenda neste instante fica com ela
  const saiu = await env.DB.prepare('DELETE FROM pedido_capturas WHERE id = ? AND ticket_id IS NULL').bind(id).run();
  if (!saiu.meta || !(saiu.meta.changes >= 1)) return json({ ok: true });
  try {
    await env.FILES.delete(r.chave);
  } catch (e) {
    // o ficheiro ficou: a linha volta, já fora do prazo, para a poda da noite o levar
    await env.DB.prepare('INSERT INTO pedido_capturas (id, user_id, chave, tipo, tamanho, created_at) VALUES (?, ?, ?, ?, ?, 0)')
      .bind(id, uid, r.chave, r.tipo, r.tamanho).run();
  }
  return json({ ok: true });
}

/* Apaga do R2 todas as capturas de uma conta, pelo prefixo: também as que já
   não tenham linha.
   Recebe: env; uid — a conta.
   Devolve: promessa que resolve quando saíram todas. */
export async function apagarCapturasDoR2(env, uid) {
  let cursor;
  do {
    const r = await env.FILES.list({ prefix: prefixoDasCapturas(uid), cursor });
    if (r.objects.length) await env.FILES.delete(r.objects.map((o) => o.key));
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
}

/* As linhas das capturas de uma conta que se apaga, para o lote de
   lib/acesso.js:purgarConta.
   Recebe: env; uid — a conta.
   Devolve: a instrução. */
export const apagarCapturasDaConta = (env, uid) => env.DB.prepare('DELETE FROM pedido_capturas WHERE user_id = ?').bind(uid);

/* A poda da noite (index.js:scheduled): as capturas que ficaram soltas mais
   de SOLTA_MS, as de um pedido que já não existe e as de uma conta apagada.
   Marcam-se primeiro, com as condições na própria escrita: uma que se prenda
   a uma mensagem nesse instante ou já não cumpre a condição, ou já não está
   solta para o envio (capturasDoCorpo). O ficheiro sai antes da linha: se o
   R2 falhar, a linha fica marcada para a noite seguinte. Nunca lança.
   Recebe: env; agora — o instante, em ms.
   Devolve: promessa de {ok, apagadas}. */
export async function podarCapturas(env, agora) {
  try {
    await env.DB.prepare(
      `UPDATE pedido_capturas SET ticket_id = ? WHERE id IN (SELECT id FROM pedido_capturas
        WHERE (ticket_id IS NULL AND created_at < ?)
           OR (ticket_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tickets t WHERE t.id = pedido_capturas.ticket_id))
           OR NOT EXISTS (SELECT 1 FROM users u WHERE u.id = pedido_capturas.user_id AND u.deleted_at IS NULL)
        LIMIT ?)`
    ).bind(MARCA_DA_PODA, agora - SOLTA_MS, PODA_DE_CADA_VEZ).run();
    const rows = (await env.DB.prepare('SELECT id, chave FROM pedido_capturas WHERE ticket_id = ? LIMIT ?')
      .bind(MARCA_DA_PODA, PODA_DE_CADA_VEZ).all()).results || [];
    if (!rows.length) return { ok: true, apagadas: 0 };
    await env.FILES.delete(rows.map((r) => r.chave));
    await env.DB.prepare('DELETE FROM pedido_capturas WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(rows.map((r) => r.id))).run();
    return { ok: true, apagadas: rows.length };
  } catch (e) {
    registarErro('capturas: a poda falhou', e);
    return { ok: false, apagadas: 0 };
  }
}
