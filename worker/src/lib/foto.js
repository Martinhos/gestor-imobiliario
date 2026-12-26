// A foto de perfil de uma conta (KAN-565, migração 0046): quem a pode ver,
// como se guarda e como entra a da conta Google. A imagem vive no R2, em
// perfil/<conta>/<versão>, e na linha da conta fica só a versão que vale
// (users.foto_versao) e de onde veio (users.foto_origem).
//
// É um dado pessoal, e quem o vê decide-se num sítio só: fotosQueVejo. A rota
// que serve a imagem (rotas/foto.js) e o estado que diz as versões
// (rotas/estado.js) perguntam-lhe as duas — uma regra nova entra aqui, e em
// mais lado nenhum.

import { prefixoDasFotos } from './acesso.js';

/* A primeira versão dos Termos e da Política que fala da foto de perfil
   (web/legal.js, pontos 3, 5 e 7). A foto de uma conta só se mostra a outras
   pessoas depois de ela aceitar esta versão ou uma mais nova. É uma data fixa,
   e não «a versão em vigor»: uma mudança futura dos Termos não esconde a foto
   de quem já aceitou esta. */
export const FOTO_TERMOS = '2026-12-26';

// O tamanho máximo de uma foto: um quadrado de 256 px pesa uns 10 a 40 KB.
export const MAX_FOTO = 256 * 1024;

// Quanto se espera pela Google antes de desistir da foto (ms).
export const ESPERA_DA_GOOGLE = 5000;

/* As contas com quem tenho partilha aceite, e só relações diretas: cada uma
   nasceu de um «aceitar» de um dos dois ao outro (ou à entrada no grupo).
     · as ligações aceites, nos dois sentidos;
     · as colaborações vivas, nos dois sentidos: a pessoa que me deu um cargo
       e a quem o dei (a linha só nasce quando o convite se aceita), com o
       cargo por apagar e pelo menos um imóvel vivo que ainda é do dono;
     · os membros dos grupos partilhados vivos em que estou (quem só pediu
       para entrar está em shared_group_requests, não aqui).
   Dois proprietários do mesmo imóvel que só têm em comum uma terceira pessoa
   não se veem: nenhum aceitou nada do outro, e ela podia mostrar a foto de um
   ao outro só por partilhar a mesma casa com os dois (a regra da ficha,
   rotas/estado.js:perfisQueVejo, KAN-463).
   ?1 é a minha conta. */
const COM_PARTILHA_ACEITE = `
  SELECT CASE WHEN c.requester_id = ?1 THEN c.target_id ELSE c.requester_id END AS id
    FROM connections c WHERE c.status = 'accepted' AND (c.requester_id = ?1 OR c.target_id = ?1)
  UNION
  SELECT CASE WHEN c.owner_id = ?1 THEN c.user_id ELSE c.owner_id END
    FROM collaborators c
    JOIN roles r ON r.id = c.role_id AND r.deleted = 0
    JOIN collaborator_houses ch ON ch.collaborator_id = c.id
    JOIN houses h ON h.id = ch.house_id AND h.deleted = 0 AND h.owner_id = c.owner_id
   WHERE c.owner_id = ?1 OR c.user_id = ?1
  UNION
  SELECT o.user_id FROM shared_group_members eu
    JOIN shared_groups g ON g.id = eu.group_id AND g.deleted = 0
    JOIN shared_group_members o ON o.group_id = g.id
   WHERE eu.user_id = ?1`;

/* De quais destas contas é que eu posso ver a foto, e em que versão. É a
   única porta: a minha, sempre; a de outra pessoa só com partilha aceite
   (COM_PARTILHA_ACEITE) e só depois de ela aceitar os Termos que falam da
   foto (FOTO_TERMOS). Uma conta apagada ou suspensa não tem foto para
   ninguém. Convites, pedidos e ligações por aceitar não contam, nem uma
   partilha que acabou.
   Na vista só de leitura da equipa (lib/sessao-leitura.js) não sai nenhuma:
   a foto não é precisa para ajudar, e a Política diz quem a vê.
   Recebe: env — o ambiente do worker (D1); me — o utilizador da sessão (id e,
   na vista da equipa, leitura); ids — as contas a perguntar.
   Devolve: promessa de um objeto conta → versão, só com as que posso ver e
   têm foto, por ordem do id. */
export async function fotosQueVejo(env, me, ids) {
  const out = {};
  if (!me || me.leitura || !ids.length) return out;
  const rows = (await env.DB.prepare(
    `WITH aceites AS (${COM_PARTILHA_ACEITE})
     SELECT u.id, u.foto_versao FROM users u
      WHERE u.id IN (SELECT value FROM json_each(?2))
        AND u.foto_versao IS NOT NULL AND u.deleted_at IS NULL AND u.suspended_at IS NULL
        AND (u.id = ?1 OR (u.terms_version >= ?3 AND u.id IN (SELECT id FROM aceites)))
      ORDER BY u.id`
  ).bind(me.id, JSON.stringify([...new Set(ids)]), FOTO_TERMOS).all()).results;
  rows.forEach((r) => { out[r.id] = r.foto_versao; });
  return out;
}

/* A chave de uma foto no R2.
   Recebe: uid — a conta; versao — a versão da foto.
   Devolve: a chave, ex.: 'perfil/K7Q2M9XA/0f3c…'. */
export const chaveDaFoto = (uid, versao) => prefixoDasFotos(uid) + versao;

/* Uma versão tem 32 letras hexadecimais.
   Recebe: v — o que veio no endereço. Devolve: true quando tem essa forma. */
export const eVersaoDeFoto = (v) => /^[a-f0-9]{32}$/.test(String(v || ''));

/* Uma versão nova, ao acaso.
   Devolve: 32 letras hexadecimais. */
const versaoNova = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

/* O tipo de uma imagem pelos primeiros bytes, nunca pelo que quem a manda diz
   que é: só JPEG, PNG e WebP.
   Recebe: b — os bytes (Uint8Array).
   Devolve: 'image/jpeg', 'image/png', 'image/webp', ou null. */
export function tipoDaFoto(b) {
  const tem = (desde, bytes) => b.length >= desde + bytes.length && bytes.every((x, i) => b[desde + i] === x);
  if (tem(0, [0xFF, 0xD8, 0xFF])) return 'image/jpeg';
  if (tem(0, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return 'image/png';
  if (tem(0, [0x52, 0x49, 0x46, 0x46]) && tem(8, [0x57, 0x45, 0x42, 0x50])) return 'image/webp';
  return null;
}

/* Lê um corpo até um máximo de bytes, sem confiar no Content-Length.
   Recebe: corpo — o fluxo (o body de um pedido ou de uma resposta, ou null);
   max — o máximo.
   Devolve: promessa dos bytes (Uint8Array), ou null quando passa do máximo. */
export async function lerAte(corpo, max) {
  if (!corpo) return new Uint8Array(0);
  const leitor = corpo.getReader();
  const partes = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await leitor.cancel().catch(() => {});
      return null;
    }
    partes.push(value);
  }
  const out = new Uint8Array(total);
  let i = 0;
  partes.forEach((p) => { out.set(p, i); i += p.byteLength; });
  return out;
}

/* Muda a foto de uma conta e apaga do R2 a que lá estava. A linha só muda se
   a versão ainda for a que se leu: dois pedidos ao mesmo tempo acabam com uma
   foto só, e nenhum apaga a do outro.
   Recebe: env — o ambiente do worker (D1 e R2); uid — a conta; versao — a
   nova (já no R2), ou null para ficar sem foto; origem — 'google', 'propria'
   ou 'removida'.
   Devolve: promessa de true quando ficou; false quando a conta já não existe
   ou, na da Google, quando a pessoa entretanto escolheu ou removeu a dela. */
async function mudarFoto(env, uid, versao, origem) {
  for (let vez = 0; vez < 5; vez++) {
    const antes = await env.DB.prepare('SELECT foto_versao, foto_origem FROM users WHERE id = ? AND deleted_at IS NULL')
      .bind(uid).first();
    if (!antes || (origem === 'google' && !podeVirDaGoogle(antes))) return false;
    const r = await env.DB.prepare(
      `UPDATE users SET foto_versao = ?2, foto_origem = ?3
        WHERE id = ?1 AND deleted_at IS NULL AND foto_versao IS ?4 AND foto_origem IS ?5`
    ).bind(uid, versao, origem, antes.foto_versao, antes.foto_origem).run();
    if (r.meta && r.meta.changes === 1) {
      if (antes.foto_versao) {
        // a linha já mudou: se o R2 falhar aqui, a velha fica sem quem a sirva e sai com a conta
        try { await env.FILES.delete(chaveDaFoto(uid, antes.foto_versao)); } catch (e) { console.error('foto: a velha não saiu do R2'); }
      }
      return true;
    }
  }
  return false;
}

/* Guarda uma foto nova de uma conta: o objeto no R2 primeiro, com uma versão
   nova, e a linha depois; se a linha não mudar, o objeto sai. Quando a D1
   responde com erro, a linha pode ter mudado na mesma: lê-se outra vez antes
   de apagar, para ela não ficar a apontar para nada.
   Recebe: env; uid — a conta; bytes — a imagem, já conferida; tipo — o do
   tipoDaFoto; origem — 'propria' ou 'google'.
   Devolve: promessa da versão, ou null quando não ficou (mudarFoto). */
export async function guardarFoto(env, uid, bytes, tipo, origem) {
  const versao = versaoNova();
  const chave = chaveDaFoto(uid, versao);
  await env.FILES.put(chave, bytes, { httpMetadata: { contentType: tipo } });
  let ficou = false;
  try {
    ficou = await mudarFoto(env, uid, versao, origem);
  } catch (e) {
    const u = await env.DB.prepare('SELECT foto_versao FROM users WHERE id = ?').bind(uid).first();
    if (!u || u.foto_versao !== versao) await env.FILES.delete(chave);
    throw e;
  }
  if (!ficou) await env.FILES.delete(chave);
  return ficou ? versao : null;
}

/* Remove a foto de uma conta a pedido dela. Fica 'removida', para a da
   Google não voltar na entrada seguinte.
   Recebe: env; uid — a conta.
   Devolve: promessa de true quando ficou. */
export const removerFoto = (env, uid) => mudarFoto(env, uid, null, 'removida');

/* ----------------------------- a da Google ------------------------------ */

/* A foto da Google pode entrar nesta conta? Só quando nunca houve outra
   escolha: a que a pessoa adicionou ou removeu ganha sempre.
   Recebe: u — a linha da conta (foto_origem).
   Devolve: true quando pode. */
const podeVirDaGoogle = (u) => !u.foto_origem || u.foto_origem === 'google';

/* O endereço de onde o worker vai buscar a foto da Google, conferido: só
   https, sem porta nem credenciais, e só um servidor de fotos da Google
   (lh3.googleusercontent.com e os irmãos: debaixo do mesmo domínio há também
   máquinas de clientes da Google Cloud). O token já vem assinado, mas é daqui que sai um
   pedido do servidor, e o endereço não se segue às cegas. Quando acaba no
   tamanho pequeno do costume (=s96-c), pede-se o de 256 px.
   Recebe: v — a picture do token (qualquer valor).
   Devolve: o endereço (texto), ou null quando não serve. */
export function enderecoDaGoogle(v) {
  if (typeof v !== 'string' || !v || v.length > 1000) return null;
  let u;
  try { u = new URL(v); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.port || u.username || u.password) return null;
  if (!/^lh\d{1,2}\.googleusercontent\.com$/.test(u.hostname)) return null;
  return u.href.replace(/=s\d{1,4}-c$/, '=s256-c');
}

/* Vai buscar a imagem à Google: sem seguir redirecionamentos, com tempo e
   tamanho limitados, e só se os bytes forem de uma imagem das nossas.
   Recebe: endereco — o do enderecoDaGoogle.
   Devolve: promessa de {bytes, tipo}, ou de {motivo} — uma frase fixa, sem o
   endereço nem nada da pessoa, para o registo. */
async function descarregarDaGoogle(endereco) {
  const corte = new AbortController();
  const relogio = setTimeout(() => corte.abort(), ESPERA_DA_GOOGLE);
  try {
    const r = await fetch(endereco, { redirect: 'manual', signal: corte.signal });
    if (r.status !== 200) {
      if (r.body) await r.body.cancel().catch(() => {});
      return { motivo: 'a resposta não foi 200' };
    }
    const bytes = await lerAte(r.body, MAX_FOTO);
    if (!bytes) return { motivo: 'grande de mais' };
    const tipo = tipoDaFoto(bytes);
    return tipo ? { bytes, tipo } : { motivo: 'não é uma imagem JPEG, PNG ou WebP' };
  } catch (e) {
    return { motivo: corte.signal.aborted ? 'demorou de mais' : 'o pedido falhou' };
  } finally {
    clearTimeout(relogio);
  }
}

/* A imagem que se descarregou é a que já lá está?
   Recebe: env; chave — a do R2; bytes — a nova.
   Devolve: promessa de true quando são iguais, byte a byte. */
async function eAMesma(env, chave, bytes) {
  const obj = await env.FILES.get(chave);
  if (!obj) return false;
  const velha = await lerAte(obj.body, MAX_FOTO);
  return !!velha && velha.length === bytes.length && velha.every((x, i) => x === bytes[i]);
}

/* A foto da conta Google, a cada entrada com a Google
   (rotas/auth.js:entrarPelaGoogle): entra numa conta nova e numa antiga sem
   foto, muda quando a pessoa a muda na Google, e não toca na que a pessoa
   adicionou nem volta depois de removida. Quando é a mesma, não escreve nada.
   Corre depois da resposta e nunca lança: uma falha fica no registo, com um
   motivo fixo, e a entrada seguinte tenta outra vez.
   Recebe: env — o ambiente do worker (D1 e R2); uid — a conta; picture — a do
   token já verificado (pode não vir).
   Devolve: promessa de nada. */
export async function fotoDaGoogle(env, uid, picture) {
  const endereco = enderecoDaGoogle(picture);
  if (!endereco) return;
  try {
    const u = await env.DB.prepare('SELECT foto_versao, foto_origem FROM users WHERE id = ? AND deleted_at IS NULL')
      .bind(uid).first();
    if (!u || !podeVirDaGoogle(u)) return;
    const f = await descarregarDaGoogle(endereco);
    if (f.motivo) { console.error('foto da Google: ' + f.motivo); return; }
    if (u.foto_versao && await eAMesma(env, chaveDaFoto(uid, u.foto_versao), f.bytes)) return;
    await guardarFoto(env, uid, f.bytes, f.tipo, 'google');
  } catch (e) {
    console.error('foto da Google: não ficou guardada');
  }
}
