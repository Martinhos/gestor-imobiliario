/* Os membros da equipa, as chaves de acesso, os convites e os desafios
   -------------------------------------------------------------------
   A base da entrada da equipa com chave de acesso (KAN-514, migração 0041):
   quem é da equipa, com que cargos, com que chaves, e os segredos de uso único
   (os convites, as recuperações e os desafios do WebAuthn). Só SQL e o
   aleatório do WebCrypto: a biblioteca das chaves (@simplewebauthn/server) não
   entra aqui, para o equipa.js poder ler um membro em cada pedido sem a
   carregar. As rotas e o porquê do desenho vivem no equipa-chaves.js.

   As pessoas da equipa não são contas da app (como os objetivos, 0039). Os
   cargos são os de lib/papeis.js:PAPEIS, guardados por extenso e por ordem. */

import { PAPEIS, PAPEIS_DO_AMBIENTE, ambienteDaEquipa } from './papeis.js';

// quanto vale um convite do master, uma recuperação do master e um desafio do WebAuthn
export const CONVITE_TTL = 24 * 3600 * 1000;
export const RECUPERACAO_TTL = 30 * 60 * 1000;
export const DESAFIO_TTL = 5 * 60 * 1000;
// as finalidades de um desafio: um desafio de uma não serve noutra
export const FINS = ['entrada', 'registo', 'recuperacao', 'chave'];
// o teto do nome de um membro, em caracteres
export const NOME_MAX = 80;

/* Bytes aleatórios do WebCrypto em hexadecimal.
   Recebe: n — quantos bytes.
   Devolve: o texto (2n caracteres hexadecimais). */
export function aleatorioHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* Bytes aleatórios do WebCrypto em base64url, sem o preenchimento: a forma
   do desafio que o browser põe no clientDataJSON.
   Recebe: n — quantos bytes.
   Devolve: o texto em base64url. */
export function aleatorioB64(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* O SHA-256 de um token, em hexadecimal: é o que a base guarda de um convite
   ou de uma recuperação (o token só existe na ligação).
   Recebe: t — o token (texto).
   Devolve: promessa dos 64 hexadecimais. */
export async function hashDoToken(t) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(t)));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* Os cargos que se podem atribuir neste ambiente: os de
   lib/papeis.js:PAPEIS_DO_AMBIENTE (no dev, master e dev; na produção,
   master, admin e suporte), ou os quatro fora dos dois.
   Recebe: env — o ambiente do worker (usa ENV_NAME).
   Devolve: a lista, pela ordem de PAPEIS. */
export function cargosDoAmbiente(env) {
  const aceites = PAPEIS_DO_AMBIENTE[ambienteDaEquipa(env)];
  return PAPEIS.filter((p) => !aceites || aceites.indexOf(p) > -1);
}

/* Confere uma lista de cargos pedida pelo master: só cargos deste ambiente,
   pelo menos um, sem repetidos, e arruma-a do mais alto para o mais baixo.
   Recebe: env — o ambiente do worker; lista — o que veio no pedido.
   Devolve: a lista arrumada, ou null quando há um cargo que não se atribui
   aqui, nenhum, ou não é uma lista. */
export function cargosPedidos(env, lista) {
  if (!Array.isArray(lista) || !lista.length || lista.length > PAPEIS.length) return null;
  const aqui = cargosDoAmbiente(env);
  if (lista.some((p) => typeof p !== 'string' || aqui.indexOf(p) < 0)) return null;
  return aqui.filter((p) => lista.indexOf(p) > -1);
}

/* Os cargos de uma linha de equipa_membros, como lista.
   Recebe: texto — a coluna papeis ('master,dev').
   Devolve: a lista, só com cargos conhecidos, pela ordem de PAPEIS. */
export function cargosDaLinha(texto) {
  const l = String(texto || '').split(',');
  return PAPEIS.filter((p) => l.indexOf(p) > -1);
}

/* O nome de um membro, limpo: sem espaços nas pontas nem caracteres de
   controlo, cortado a NOME_MAX.
   Recebe: v — o que veio no pedido.
   Devolve: o nome ('' quando não há). */
export function nomeLimpo(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, NOME_MAX);
}

/* O id de equipa de um membro, o que a sessão leva em discordId e o rasto em
   quem: o do Discord quando o membro nasceu dele (o arranque), para o rasto,
   os objetivos e os tickets de QA continuarem a ser da mesma pessoa; senão,
   «membro:» e o id.
   Recebe: m — a linha do membro.
   Devolve: o texto. */
export function idDeEquipa(m) {
  return m.discord_id ? String(m.discord_id) : 'membro:' + m.id;
}

/* Um membro ativo pelo id.
   Recebe: env — o ambiente do worker (usa env.DB); id — o id do membro.
   Devolve: promessa da linha, ou de null (não existe ou foi removido). */
export async function membroAtivo(env, id) {
  if (!/^[a-f0-9]{32}$/.test(String(id || ''))) return null;
  return env.DB.prepare('SELECT * FROM equipa_membros WHERE id = ? AND removed_at IS NULL').bind(id).first();
}

/* O membro ativo ligado a uma pessoa do Discord (o arranque).
   Recebe: env; discordId — o id do Discord.
   Devolve: promessa da linha, ou de null. */
export async function membroDoDiscord(env, discordId) {
  if (!discordId) return null;
  return env.DB.prepare('SELECT * FROM equipa_membros WHERE discord_id = ? AND removed_at IS NULL').bind(String(discordId)).first();
}

/* O que a base diz de uma pessoa do Discord que tem (ou teve) membro: o mais
   recente ligado a esse id. É o que faz a secção Equipa mandar também nas
   entradas pelo Discord (equipa.js:getEquipa e o POST do /equipa/entrar): um
   membro removido não entra pelo Discord, e os cargos são os que estão nos
   dois lados.
   Recebe: env; discordId — o id do Discord; papeis — os cargos que o Discord dá.
   Devolve: promessa de null (a pessoa não tem membro: o Discord manda), de
   {removido: true}, ou de {papeis} (os do Discord que a base também tem, pela
   ordem do Discord). */
export async function seguirABase(env, discordId, papeis) {
  if (!discordId) return null;
  const m = await env.DB.prepare(
    'SELECT papeis, removed_at FROM equipa_membros WHERE discord_id = ? ORDER BY created_at DESC LIMIT 1'
  ).bind(String(discordId)).first();
  if (!m) return null;
  if (m.removed_at) return { removido: true };
  const base = cargosDaLinha(m.papeis);
  return { papeis: (papeis || []).filter((p) => base.indexOf(p) > -1) };
}

/* O que a sessão de uma chave vale agora, numa leitura só: o membro ativo e
   se a chave com que se entrou ainda existe (o getEquipa chama-a em cada pedido).
   Recebe: env; membroId; chaveId.
   Devolve: promessa de {membro, chave: true|false}, ou de null quando o
   membro não existe ou foi removido. */
export async function estadoDaSessao(env, membroId, chaveId) {
  const r = await env.DB.prepare(
    `SELECT m.*, (SELECT COUNT(*) FROM equipa_chaves c WHERE c.id = ? AND c.membro_id = m.id) AS tem_chave
       FROM equipa_membros m WHERE m.id = ? AND m.removed_at IS NULL`
  ).bind(String(chaveId || ''), String(membroId || '')).first();
  if (!r) return null;
  return { membro: r, chave: Number(r.tem_chave) > 0 };
}

/* Cria um membro.
   Recebe: env; dados — {id? (32 hexadecimais; sem ele, um novo), nome,
   papeis (lista já conferida), discordId?, criadoPor}.
   Devolve: promessa da linha criada; lança se o id ou o discordId já têm membro. */
export async function criarMembro(env, dados) {
  const m = {
    id: /^[a-f0-9]{32}$/.test(String(dados.id || '')) ? dados.id : aleatorioHex(16), nome: nomeLimpo(dados.nome), papeis: (dados.papeis || []).join(','),
    discord_id: dados.discordId ? String(dados.discordId) : null, criado_por: String(dados.criadoPor || ''),
    created_at: Date.now(), removed_at: null, removido_por: null,
  };
  await env.DB.prepare(
    'INSERT INTO equipa_membros (id, nome, papeis, discord_id, criado_por, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(m.id, m.nome, m.papeis, m.discord_id, m.criado_por, m.created_at).run();
  return m;
}

/* Os nomes de quem está ou esteve na equipa, pelo id de equipa (idDeEquipa),
   para dizer de quem foi o convite que criou uma chave.
   Recebe: env.
   Devolve: promessa do Map id de equipa → nome. */
export async function nomesDaEquipa(env) {
  const ms = (await env.DB.prepare('SELECT id, nome, discord_id FROM equipa_membros').all()).results || [];
  return new Map(ms.map((m) => [idDeEquipa(m), m.nome]));
}

/* Os membros ativos, com as chaves de cada um e o convite por usar, para a
   secção Equipa do master. Nunca leva hashes nem chaves públicas.
   Recebe: env.
   Devolve: promessa da lista [{id, nome, papeis, discord, desde, criadoPor,
   chaves: [{id, aparelho, criada, usada, como}], convite: {expira}|null}]. */
export async function listarMembros(env) {
  const ms = (await env.DB.prepare(
    'SELECT * FROM equipa_membros WHERE removed_at IS NULL ORDER BY created_at'
  ).all()).results || [];
  const nomes = await nomesDaEquipa(env);
  const cs = (await env.DB.prepare(
    `SELECT c.id, c.membro_id, c.aparelho, c.origem, c.created_at, c.usada_at FROM equipa_chaves c
       JOIN equipa_membros m ON m.id = c.membro_id AND m.removed_at IS NULL ORDER BY c.created_at`
  ).all()).results || [];
  const agora = Date.now();
  const vs = (await env.DB.prepare(
    `SELECT membro_id, MAX(expires_at) AS expira FROM equipa_convites
      WHERE tipo = 'convite' AND used_at IS NULL AND expires_at >= ? GROUP BY membro_id`
  ).bind(agora).all()).results || [];
  return ms.map((m) => {
    const v = vs.find((x) => x.membro_id === m.id);
    return {
      id: m.id, nome: m.nome, papeis: cargosDaLinha(m.papeis), discord: !!m.discord_id,
      desde: m.created_at, criadoPor: m.criado_por,
      chaves: cs.filter((c) => c.membro_id === m.id).map((c) => chavePublica(c, nomes)),
      convite: v ? { expira: Number(v.expira) } : null,
    };
  });
}

/* Uma chave como se mostra: o id, o aparelho, as datas e como nasceu, sem a
   chave pública. O «como» diz ao dono e ao master de onde veio uma chave que
   não reconhecem (o convite de quem, a recuperação, o arranque).
   Recebe: c — a linha de equipa_chaves; nomes (opcional) — o Map do nomesDaEquipa.
   Devolve: {id, aparelho, criada, usada, como}. */
export function chavePublica(c, nomes) {
  const o = String(c.origem || '');
  let como = '';
  if (o.startsWith('convite:')) {
    const n = nomes && nomes.get(o.slice(8));
    como = n ? 'pelo convite de ' + n : 'por um convite';
  } else if (o === 'recuperacao') como = 'pela recuperação por email';
  else if (o === 'arranque') como = 'no arranque, pelo Discord';
  else if (o === 'propria') como = 'pelo próprio';
  return { id: c.id, aparelho: c.aparelho || '', criada: c.created_at, usada: c.usada_at || null, como };
}

/* As chaves de um membro, para a lista dele e para o excludeCredentials do registo.
   Recebe: env; membroId.
   Devolve: promessa das linhas inteiras, da mais antiga para a mais nova. */
export async function chavesDe(env, membroId) {
  return (await env.DB.prepare('SELECT * FROM equipa_chaves WHERE membro_id = ? ORDER BY created_at')
    .bind(String(membroId || '')).all()).results || [];
}

/* Uma chave pelo id da credencial, com o membro dela (ativo ou não).
   Recebe: env; id — o id da credencial em base64url.
   Devolve: promessa de {chave, membro}, ou de null quando a chave não existe. */
export async function chaveComMembro(env, id) {
  if (!/^[A-Za-z0-9_-]{16,1400}$/.test(String(id || ''))) return null;
  const c = await env.DB.prepare('SELECT * FROM equipa_chaves WHERE id = ?').bind(id).first();
  if (!c) return null;
  const m = await env.DB.prepare('SELECT * FROM equipa_membros WHERE id = ?').bind(c.membro_id).first();
  return { chave: c, membro: m || null };
}

/* Guarda uma chave nova de um membro.
   Recebe: env; dados — {id, membroId, chavePublica (base64url), contador,
   transportes (lista), aparelho, entrou (true quando a chave abre logo uma
   sessão: o convite e a recuperação; conta como a primeira entrada), origem
   ('convite:<id de equipa de quem convidou>', 'recuperacao', 'arranque' ou
   'propria')}.
   Devolve: promessa de nada; lança se o id da credencial já existe. */
export async function guardarChave(env, dados) {
  const agora = Date.now();
  await env.DB.prepare(
    `INSERT INTO equipa_chaves (id, membro_id, chave_publica, contador, transportes, aparelho, origem, created_at, usada_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(dados.id, dados.membroId, dados.chavePublica, Number(dados.contador) || 0,
    (dados.transportes || []).filter((t) => /^[a-z-]{1,20}$/.test(t)).slice(0, 8).join(','),
    String(dados.aparelho || '').slice(0, 60), String(dados.origem || '').slice(0, 120), agora, dados.entrou ? agora : null).run();
}

/* Depois de uma entrada: o contador novo e a hora. O contador nunca desce:
   duas entradas ao mesmo tempo (o original e um clone) gravam o maior, para a
   deteção de clones da biblioteca não enfraquecer.
   Recebe: env; id — o id da chave; contador — o contador que a resposta trouxe.
   Devolve: promessa de nada. */
export async function chaveUsada(env, id, contador) {
  await env.DB.prepare('UPDATE equipa_chaves SET contador = MAX(contador, ?), usada_at = ? WHERE id = ?')
    .bind(Number(contador) || 0, Date.now(), id).run();
}

/* Remove uma chave de um membro, e os avisos dos aparelhos que entraram com
   ela (KAN-513): sem nenhuma chave, os de todos.
   Recebe: env; membroId; chaveId.
   Devolve: promessa de true quando havia essa chave desse membro. */
export async function removerChave(env, membroId, chaveId) {
  const r = await env.DB.prepare('DELETE FROM equipa_chaves WHERE id = ? AND membro_id = ?')
    .bind(String(chaveId || ''), String(membroId || '')).run();
  if (!(r.meta && r.meta.changes === 1)) return false;
  await env.DB.prepare(
    `DELETE FROM equipa_aparelhos WHERE membro_id = ?1
        AND (chave_id = ?2 OR NOT EXISTS (SELECT 1 FROM equipa_chaves WHERE membro_id = ?1))`
  ).bind(String(membroId), String(chaveId)).run();
  return true;
}

/* Muda os cargos de um membro. O último master não perde o cargo: tirar o
   master a quem o tem só muda a linha se houver outro membro master ativo, e
   a contagem vai na mesma instrução, para dois pedidos ao mesmo tempo não
   tirarem o cargo aos dois últimos.
   Recebe: env; id — o membro; papeis — a lista nova, já conferida (cargosPedidos).
   Devolve: promessa de 'ok', 'nao-existe' ou 'ultimo-master'. */
export async function mudarCargos(env, id, papeis) {
  const texto = papeis.join(',');
  const fica = papeis.indexOf('master') > -1 ? 1 : 0;
  const r = await env.DB.prepare(
    `UPDATE equipa_membros SET papeis = ?1
      WHERE id = ?2 AND removed_at IS NULL
        AND (?3 = 1 OR ',' || papeis || ',' NOT LIKE '%,master,%'
             OR (SELECT COUNT(*) FROM equipa_membros o WHERE o.removed_at IS NULL AND o.id <> ?2
                   AND ',' || o.papeis || ',' LIKE '%,master,%') > 0)`
  ).bind(texto, id, fica).run();
  if (r.meta && r.meta.changes === 1) return 'ok';
  return (await membroAtivo(env, id)) ? 'ultimo-master' : 'nao-existe';
}

/* Remove um membro: marca a linha e apaga as chaves, os convites e os avisos dele. As
   sessões caem no pedido seguinte (o getEquipa relê o membro). O último
   master não se remove, com a contagem na mesma instrução (mudarCargos).
   Recebe: env; id — o membro; porQuem — o id de equipa de quem remove.
   Devolve: promessa de 'ok', 'nao-existe' ou 'ultimo-master'. */
export async function removerMembro(env, id, porQuem) {
  const r = await env.DB.prepare(
    `UPDATE equipa_membros SET removed_at = ?1, removido_por = ?2
      WHERE id = ?3 AND removed_at IS NULL
        AND (',' || papeis || ',' NOT LIKE '%,master,%'
             OR (SELECT COUNT(*) FROM equipa_membros o WHERE o.removed_at IS NULL AND o.id <> ?3
                   AND ',' || o.papeis || ',' LIKE '%,master,%') > 0)`
  ).bind(Date.now(), String(porQuem || ''), id).run();
  if (!(r.meta && r.meta.changes === 1)) return (await membroAtivo(env, id)) ? 'ultimo-master' : 'nao-existe';
  await env.DB.batch([
    env.DB.prepare('DELETE FROM equipa_chaves WHERE membro_id = ?').bind(id),
    env.DB.prepare('DELETE FROM equipa_convites WHERE membro_id = ?').bind(id),
    env.DB.prepare('DELETE FROM equipa_aparelhos WHERE membro_id = ?').bind(id),
    env.DB.prepare('DELETE FROM equipa_avisos WHERE membro_id = ?').bind(id),
    env.DB.prepare('DELETE FROM equipa_avisos_email WHERE membro_id = ?').bind(id),
  ]);
  return 'ok';
}

/* Um convite (ou uma recuperação) novo para um membro: 32 bytes aleatórios
   na ligação, só o SHA-256 na base. Apaga os do mesmo tipo que o membro tinha
   por usar: vale o último.
   Recebe: env; membroId; tipo — 'convite' ou 'recuperacao'; criadoPor.
   Devolve: promessa de {token, expira} (o token vai na ligação e não volta a existir). */
export async function criarConvite(env, membroId, tipo, criadoPor) {
  const token = aleatorioHex(32);
  const agora = Date.now();
  const expira = agora + (tipo === 'recuperacao' ? RECUPERACAO_TTL : CONVITE_TTL);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM equipa_convites WHERE (membro_id = ? AND tipo = ? AND used_at IS NULL) OR expires_at < ?')
      .bind(membroId, tipo, agora - 7 * 86400000),
    env.DB.prepare('INSERT INTO equipa_convites (hash, membro_id, tipo, criado_por, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(await hashDoToken(token), membroId, tipo, String(criadoPor || ''), agora, expira),
  ]);
  return { token, expira };
}

/* O que um convite (ou recuperação) é, sem o gastar: abrir a ligação não a usa.
   Recebe: env; token — o da ligação (64 hexadecimais); tipo.
   Devolve: promessa de {hash, membro, expira, criadoPor} quando vale (por
   usar, no prazo, e o membro ativo), ou de null — sem dizer porquê. */
export async function verConvite(env, token, tipo) {
  if (!/^[a-f0-9]{64}$/.test(String(token || ''))) return null;
  const hash = await hashDoToken(token);
  const v = await env.DB.prepare(
    'SELECT * FROM equipa_convites WHERE hash = ? AND tipo = ? AND used_at IS NULL AND expires_at >= ?'
  ).bind(hash, tipo, Date.now()).first();
  if (!v) return null;
  const membro = await membroAtivo(env, v.membro_id);
  return membro ? { hash, membro, expira: v.expires_at, criadoPor: v.criado_por || '' } : null;
}

/* Se um membro tem uma recuperação por usar e no prazo: enquanto houver uma
   viva, o «Perdi a minha chave de acesso» não manda outra nem a apaga.
   Recebe: env; membroId.
   Devolve: promessa de true quando há. */
export async function recuperacaoViva(env, membroId) {
  const v = await env.DB.prepare(
    "SELECT 1 AS ha FROM equipa_convites WHERE membro_id = ? AND tipo = 'recuperacao' AND used_at IS NULL AND expires_at >= ?"
  ).bind(String(membroId || ''), Date.now()).first();
  return !!v;
}

/* Gasta um convite numa só instrução: quem o marcar primeiro é o único.
   Recebe: env; hash; tipo.
   Devolve: promessa de true para quem o gastou. */
export async function gastarConvite(env, hash, tipo) {
  const agora = Date.now();
  const r = await env.DB.prepare(
    'UPDATE equipa_convites SET used_at = ? WHERE hash = ? AND tipo = ? AND used_at IS NULL AND expires_at >= ?'
  ).bind(agora, hash, tipo, agora).run();
  return !!(r.meta && r.meta.changes === 1);
}

/* Um desafio novo do WebAuthn: 32 bytes aleatórios em base64url, com a
   finalidade, o membro e o convite a que fica preso, e 5 minutos. Os velhos
   (mais de um dia) vão de caminho.
   Recebe: env; fim — um de FINS; membroId (opcional); convite (opcional) — o hash.
   Devolve: promessa do desafio (base64url). */
export async function criarDesafio(env, fim, membroId, convite) {
  if (FINS.indexOf(fim) < 0) throw new Error('fim de desafio desconhecido');
  const d = aleatorioB64(32);
  const agora = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM equipa_desafios WHERE expira_at < ?').bind(agora - 86400000),
    env.DB.prepare('INSERT INTO equipa_desafios (desafio, fim, membro_id, convite, created_at, expira_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(d, fim, String(membroId || ''), String(convite || ''), agora, agora + DESAFIO_TTL),
  ]);
  return d;
}

/* Gasta um desafio numa só instrução, só se for desta finalidade, estiver no
   prazo e por usar.
   Recebe: env; desafio — o do clientDataJSON; fim.
   Devolve: promessa da linha ({desafio, fim, membro_id, convite}) para quem o
   gastou, ou de null. */
export async function gastarDesafio(env, desafio, fim) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(String(desafio || ''))) return null;
  const agora = Date.now();
  const r = await env.DB.prepare(
    'UPDATE equipa_desafios SET usado_at = ? WHERE desafio = ? AND fim = ? AND usado_at IS NULL AND expira_at >= ?'
  ).bind(agora, desafio, fim, agora).run();
  if (!(r.meta && r.meta.changes === 1)) return null;
  return env.DB.prepare('SELECT * FROM equipa_desafios WHERE desafio = ?').bind(desafio).first();
}

/* O master a quem a recuperação por email dá uma chave nova: o membro master
   ativo mais antigo (o dono, que fez o arranque). Os outros masters recuperam
   como os outros membros, com um convite novo.
   Recebe: env.
   Devolve: promessa da linha, ou de null quando não há nenhum membro master. */
export async function masterDaRecuperacao(env) {
  return env.DB.prepare(
    `SELECT * FROM equipa_membros WHERE removed_at IS NULL AND ',' || papeis || ',' LIKE '%,master,%'
      ORDER BY created_at LIMIT 1`
  ).first();
}
