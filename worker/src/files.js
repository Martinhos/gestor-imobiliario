// Anexos: o conteúdo vive no R2, os metadados na D1. A regra é uma só: o
// solto é de quem o carregou, o preso segue a casa. Quem pode ver um anexo
// é quem pode ver a casa a que ele pertence — quem o carregou incluído:
// sem acesso à casa, nada —; enquanto não estiver guardado numa casa, só
// quem o carregou. Para um colaborador, a casa não chega: o
// anexo sabe a que registo pertence (record_kind/record_id) e o cargo tem
// de o poder ver — um CC digitalizado numa ficha de inquilino não sai para
// quem só marca visitas. Um anexo SEM kind (carregado antes da migração
// 0014, ou de um kind que o servidor não conhece) é «não classificado»: só
// o dono e os comproprietários o veem, até o dono voltar a gravar o registo
// (docs/armadilhas.md).

import { acessoACasa, apagarDoR2, chegaACasaSQL } from './lib/acesso.js';
import { permDoKind, podeVerKind, temPerm, fraseRecusa } from './lib/permissoes.js';
import { json, err, now, CSP_ANEXO } from './lib/http.js';
import { rateLimit } from './lib/limites.js';

const MAX_FILE = 25 * 1024 * 1024;   // o mesmo limite que a app aplica

/* O espaço de uma conta no R2: a soma dos anexos que carregou. O plano
   gratuito do R2 são 10 GB para toda a gente; sem teto, uma conta (legítima
   com um bug no cliente, ou não) enchia-o com 400 PUTs e os anexos de todos
   deixavam de subir, sem ninguém ser avisado. */
export const TETO_POR_CONTA = 500 * 1024 * 1024;

/* Os tipos que abrem no sítio (inline): imagens e PDF, que o browser mostra
   sem correr nada. Tudo o resto — text/html, image/svg+xml, XML, scripts —
   sai como descarga, em application/octet-stream: um anexo é conteúdo de
   quem o carregou servido na origem da app, e com o tipo dele um HTML corria
   com a sessão de quem abrisse a ligação. Decide-se à saída, pelo que está na
   linha, e por isso vale também para os anexos gravados antes disto. */
const TIPOS_NO_SITIO = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']);

/* A miniatura de uma foto (os 220px que o cliente faz: componentes.js:
   makeThumb) vive no R2 ao lado do original, na chave derivada do id
   (chaveDaMiniatura), sem linha própria em files: não aparece como anexo em
   lado nenhum, não conta para o teto da conta nem para o travão 'up:', e
   segue as regras do original porque é pela linha DELE que se decide quem a
   vê, quem a escreve e quando sai. O '/' não cabe num id de anexo (isFileId),
   por isso nenhuma chave de miniatura colide com a de um anexo. */
const PREFIXO_MINIATURA = 'tn/';
// o JPEG de 220px pesa uns 10–20 KB; o teto é folgado e fecha o caminho a usar isto como armazém
const MAX_MINIATURA = 256 * 1024;
const TIPOS_MINIATURA = new Set(['image/jpeg', 'image/png', 'image/webp']);
// um aparelho novo numa conta com muitas fotos antigas sobe as miniaturas que faz: travão próprio, folgado
const MINIATURAS_POR_HORA = 600;

// A chave da miniatura de um anexo no R2.
// Recebe: id — o id do anexo (o original).
// Devolve: a chave, ex.: 'tn/f_123'.
export const chaveDaMiniatura = (id) => PREFIXO_MINIATURA + id;

// As chaves de R2 de uma lista de anexos: cada original e a sua miniatura —
// onde um anexo sai, a miniatura sai com ele.
// Recebe: ids — os ids dos anexos.
// Devolve: as chaves (o dobro dos ids).
export const chavesNoR2 = (ids) => ids.flatMap((id) => [id, chaveDaMiniatura(id)]);

/* Quanto esperam os anexos de uma casa apagada antes de a varredura os levar:
   a app deixa desfazer o apagar (web/app/imovel.js, comDesfazer), e o
   desfazer volta a gravar a casa e os registos com os mesmos anexos. */
const PRAZO_CASA_APAGADA = 30 * 86400000;

// O tipo MIME de um anexo como fica guardado e como se lê: minúsculas, sem
// parâmetros (charset…), e só com a forma tipo/subtipo — senão, o genérico.
// Recebe: bruto — o que veio no X-Ficheiro-Tipo (ou o que está na linha).
// Devolve: o tipo normalizado, ou 'application/octet-stream'.
function tipoDoAnexo(bruto) {
  const t = String(bruto || '').split(';')[0].trim().toLowerCase();
  return /^[a-z0-9][a-z0-9!#$&^_.+-]{0,62}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,62}$/.test(t) ? t : 'application/octet-stream';
}

// Megabytes para uma frase, arredondados às unidades.
// Recebe: bytes — um número de bytes.
// Devolve: o texto, ex.: '512 MB'.
function emMB(bytes) {
  return Math.max(0, Math.round(bytes / (1024 * 1024))) + ' MB';
}

/* Os anexos que já não pertencem a nada que se veja: os de uma casa apagada
   há mais de PRAZO_CASA_APAGADA, os presos a uma casa que já não existe, e os
   de uma conta apagada que não estejam numa casa viva (os que ficaram de
   antes de o purgeAccount os apagar). O que está numa casa viva — mesmo
   carregado por uma conta que entretanto se apagou — pertence à casa e fica. */
const ANEXO_ABANDONADO = `(f.house_id IS NOT NULL AND h.id IS NULL)
    OR (h.deleted = 1 AND h.updated_at < ?1)
    OR (u.deleted_at IS NOT NULL AND (h.id IS NULL OR h.deleted = 1))`;

/* A varredura do cron diário: apaga do R2 e da D1 os anexos abandonados
   (ANEXO_ABANDONADO), e as miniaturas deles, mil de cada vez e até cinco
   voltas por dia. As chaves
   saem do R2 antes das linhas: se a D1 falhar a meio, a linha fica a apontar
   para nada (o GET dá 404) e a volta seguinte volta a apanhá-la; o contrário
   deixava objetos no R2 que já ninguém sabia que existiam.
   Recebe: env — o ambiente do worker (D1 e R2); agora (opcional) — o
   instante de referência em milissegundos.
   Devolve: promessa de quantos anexos saíram. */
export async function varrerAnexos(env, agora) {
  const limite = (agora || now()) - PRAZO_CASA_APAGADA;
  const de = `FROM files f LEFT JOIN houses h ON h.id = f.house_id LEFT JOIN users u ON u.id = f.owner_id
    WHERE (${ANEXO_ABANDONADO})`;
  let total = 0;
  for (let volta = 0; volta < 5; volta++) {
    const ids = (await env.DB.prepare(`SELECT f.id ${de} ORDER BY f.id LIMIT 1000`).bind(limite).all())
      .results.map((r) => r.id);
    if (!ids.length) break;
    await apagarDoR2(env, chavesNoR2(ids));   // e as miniaturas deles
    // os mesmos: a mesma condição, até ao último id desta volta
    await env.DB.prepare(`DELETE FROM files WHERE id IN (SELECT f.id ${de} AND f.id <= ?2)`)
      .bind(limite, ids[ids.length - 1]).run();
    total += ids.length;
    if (ids.length < 1000) break;
  }
  return total;
}

// Um id de anexo tem a forma dos ids da app: letras, algarismos, _ e -, até 64.
// Recebe: v — o id (qualquer valor; null e undefined contam como vazio).
// Devolve: true quando tem essa forma.
export const isFileId = (v) => /^[A-Za-z0-9_-]{1,64}$/.test(String(v || ''));

// Percorre um registo à procura dos anexos que ele refere.
// Recebe: data — o registo (objeto; olha para files, photos e loans[].files).
// Devolve: os ids de anexo válidos encontrados (array de strings; vazio sem nenhum).
export function fileIdsIn(data) {
  const out = [];
  const colher = (arr) => {
    if (Array.isArray(arr)) {
      arr.forEach((f) => { if (f && isFileId(f.id)) out.push(f.id); });
    }
  };
  if (!data || typeof data !== 'object') return out;
  colher(data.files);
  colher(data.photos);
  if (Array.isArray(data.loans)) data.loans.forEach((l) => colher(l && l.files));
  return out;
}

// Depois de guardar uma casa ou um registo, os anexos que ele refere passam a
// pertencer-lhe — é isto que os torna visíveis a quem partilha a casa — e
// ficam a saber a que registo pertencem, que é o que os cargos consultam.
// A regra é a dos anexos (acessoAoAnexo): o solto é de quem o carregou, o
// preso segue a casa. Por isso, seja quem for que grava, um anexo SOLTO
// só se prende pela mão de quem o carregou — um id que circule (numa cópia
// exportada, num ecrã partilhado) não rouba o anexo de outra conta para uma
// casa onde o ladrão o possa ler —, e um anexo preso a OUTRA casa só muda
// de casa pela mão de quem o carregou e se ainda chegar a essa casa
// (acesso.js:chegaACasaSQL): quem perdeu o acesso não o leva para uma casa
// sua. Dentro desta casa, o filtro depende de quem grava. Dono e
// comproprietário movem qualquer anexo já nesta casa — é assim que os
// anexos anteriores à migração 0014 (sem kind), carregados por qualquer um
// dos dois, ganham kind ao regravar o registo. Um colaborador só move os
// que ele próprio carregou e os que já estejam presos a ESTE registo — o
// tuplo completo (casa, kind, id),
// o mesmo que regraDosAnexos compara: os ids de registo são do cliente e
// repetem-se entre kinds, e um tx com o id da ficha do inquilino (ou o da
// casa) re-etiquetava o CC (ou o documento da hipoteca) para um kind que o
// cargo lê. O que não passa no filtro fica como está — a gravação não
// falha por isso. Uma instrução por lista, sem leituras antes: o
// escritas.js:instrucoesDosAnexos apanha-a para o lote do pedido.
// Recebe: env — o ambiente do worker (D1 em env.DB); houseId — o id da casa;
// data — o registo acabado de gravar, onde se procuram os anexos; kind — o
// kind do registo ('contract', 'tx', ...) ou 'house' para a casa inteira
// (as fotos ficam 'house.photos' e os documentos das hipotecas 'house.loans');
// recordId — o id do registo (a casa: o próprio houseId); userId (opcional) —
// quem grava; sem ele não se aplica o filtro de propriedade; estrito
// (opcional) — true quando quem grava é colaborador (acesso.collab): só se
// movem anexos já presos a este registo, não qualquer anexo da casa.
// Devolve: nada — atualiza house_id/record_kind/record_id dos anexos na D1
// (falhas são engolidas).
export async function linkFiles(env, houseId, data, kind, recordId, userId, estrito) {
  if (!houseId || !data || typeof data !== 'object') return;
  const rid = String(recordId || houseId);
  const grava = async (ids, rk) => {
    if (!ids.length) return;
    try {
      // ?1 casa, ?2 kind, ?3 registo, ?4 quem grava, ?5 os ids (uma lista JSON: sem o teto de 100 parâmetros)
      const nestaCasa = estrito
        ? '(house_id = ?1 AND (owner_id = ?4 OR (record_kind = ?2 AND record_id = ?3)))' : 'house_id = ?1';
      const filtro = !userId ? '' : ` AND ((house_id IS NULL AND owner_id = ?4) OR ${nestaCasa}
          OR (owner_id = ?4 AND house_id <> ?1 AND ${chegaACasaSQL('files.house_id', '?4')}))`;
      await env.DB.prepare(
        `UPDATE files SET house_id = ?1, record_kind = ?2, record_id = ?3
          WHERE id IN (SELECT value FROM json_each(?5))${filtro}`
      )
        .bind(houseId, rk, rid, userId || null, JSON.stringify([...new Set(ids)]))
        .run();
    } catch (e) { /* o anexo pode ainda não ter sido carregado */ }
  };
  if (kind === 'house') {
    await grava(fileIdsIn({ photos: data.photos }), 'house.photos');
    await grava(fileIdsIn({ loans: data.loans }), 'house.loans');
    return;
  }
  await grava(fileIdsIn(data), String(kind || ''));
}

// A regra dos anexos numa escrita de registo: um colaborador só junta anexos
// a um registo com file.add. «Juntar» é referir um id que ainda não esteja
// preso a ESTE registo — o que já lá estava (posto pelo dono, ou por ele
// próprio antes) não conta, para editar o registo sem mexer nos anexos
// continuar a passar. Sem isto, carregar solto (PUT /api/files/:id sem
// ?casa=) e gravar o registo era o caminho por onde o file.add não se via.
// Recebe: env — o ambiente do worker (D1 em env.DB); acesso — o objeto de
// acessoACasa; houseId, kind, recordId — a linha do registo; data — o registo
// que se vai gravar (já passado por cleanData).
// Devolve: promessa de null quando pode, ou de { status: 403, error } com a
// frase para o cliente.
export async function regraDosAnexos(env, acesso, houseId, kind, recordId, data) {
  if (!acesso || !acesso.collab || temPerm(acesso.collab.perms, 'file.add')) return null;
  const ids = [...new Set(fileIdsIn(data))];
  if (!ids.length) return null;
  const presos = new Set();
  for (let i = 0; i < ids.length; i += 50) {   // o limite de parâmetros da D1
    const parte = ids.slice(i, i + 50);
    const rows = (await env.DB.prepare(
      `SELECT id FROM files WHERE house_id = ? AND record_kind = ? AND record_id = ?
          AND id IN (${parte.map(() => '?').join(',')})`
    ).bind(houseId, String(kind), String(recordId), ...parte).all()).results;
    rows.forEach((r) => presos.add(r.id));
  }
  return ids.every((id) => presos.has(id)) ? null : { status: 403, error: fraseRecusa('anexo') };
}

/* Um anexo que chega DEPOIS do registo que o refere. O cliente começa a subir
   uma foto mal ela é escolhida (anexos.js:takeFiles), e a gravação do imóvel
   pode chegar ao servidor antes de o upload acabar: o linkFiles dessa
   gravação não encontrou a linha, e o anexo ficava solto — só quem o
   carregou o via, até o registo voltar a ser gravado. Aqui, com a casa
   dita pelo cliente, procura-se na casa o registo que já o refere (as fotos e
   as hipotecas da ficha; os registos com o id no JSON) e prende-se a ele
   pelo próprio linkFiles, com as regras de sempre (o filtro de quem grava, o
   estrito do colaborador). Só para um anexo ainda sem kind: um que já está
   preso a um registo não muda daqui.
   Recebe: env — o ambiente do worker (D1 em env.DB); me — quem carregou;
   id — o id do anexo; casa — a casa que o cliente diz; estrito — true
   quando quem carregou é colaborador nessa casa.
   Devolve: promessa de true quando o prendeu a um registo, false se nada o
   refere ainda (a gravação que vier prende-o) ou se já estava preso. */
async function prenderAoQueORefere(env, me, id, casa, estrito) {
  const linha = await env.DB.prepare('SELECT record_kind FROM files WHERE id = ?').bind(id).first();
  if (!linha || linha.record_kind) return false;
  const ler = (txt) => { try { return JSON.parse(txt); } catch (e) { return null; } };
  const h = await env.DB.prepare('SELECT data FROM houses WHERE id = ? AND deleted = 0').bind(casa).first();
  const ficha = h && ler(h.data);
  if (ficha && fileIdsIn({ photos: ficha.photos }).includes(id)) {
    await linkFiles(env, casa, { photos: [{ id }] }, 'house', casa, me.id, estrito);
    return true;
  }
  if (ficha && fileIdsIn({ loans: ficha.loans }).includes(id)) {
    await linkFiles(env, casa, { loans: [{ files: [{ id }] }] }, 'house', casa, me.id, estrito);
    return true;
  }
  // o LIKE só estreita (o _ de um id também casa com outra letra): quem decide é o fileIdsIn
  const rows = (await env.DB.prepare(
    'SELECT kind, id, data FROM records WHERE house_id = ? AND deleted = 0 AND data LIKE ? LIMIT 20'
  ).bind(casa, '%"' + id + '"%').all()).results;
  const r = rows.find((x) => fileIdsIn(ler(x.data)).includes(id));
  if (!r) return false;
  await linkFiles(env, casa, { files: [{ id }] }, r.kind, r.id, me.id, estrito);
  return true;
}

// A regra de acesso a um anexo: o solto é de quem o carregou, o preso segue
// a casa. Solto, só quem o carregou o vê, apaga e reescreve. Preso a uma
// casa, decide a casa para toda a gente, quem o carregou incluído — sem
// acesso à casa, nada (um colaborador removido, um comproprietário que
// saiu): dono e comproprietário veem, apagam e reescrevem tudo; um
// colaborador vê, apaga e reescreve o que ele próprio carregou (reescrever
// com file.add, a mesma permissão de o carregar), e dos outros só vê, com
// file.view e ao que o cargo cobre (documentos de hipoteca pedem loan.view;
// um anexo de inquilino pede tenant.view); um anexo sem kind (anterior à
// migração 0014) ou de kind desconhecido não sai para nenhum cargo — não se
// sabe o que é, logo não se sabe que permissão o abre. Numa casa apagada (o
// «Anular» ainda a pode trazer, até a varredura levar os anexos), só o
// criador dela.
// Recebe: env — o ambiente do worker; me — o utilizador com sessão (usa me.id);
// row — a linha do anexo na D1 (ou null quando não existe).
// Devolve: promessa de { ver, apagar, reescrever } — se este utilizador pode
// ver o anexo, apagá-lo e trocar-lhe o conteúdo (o PUT ainda pede que seja
// quem o carregou).
async function acessoAoAnexo(env, me, row) {
  const nada = { ver: false, apagar: false, reescrever: false };
  const tudo = { ver: true, apagar: true, reescrever: true };
  if (!row) return nada;
  if (!row.house_id) return row.owner_id === me.id ? tudo : nada;
  const a = await acessoACasa(env, me.id, row.house_id);
  if (!a.ok) {
    // sem ownerId: a casa não existe ou está apagada — a apagada fica com o criador
    if (a.ownerId) return nada;
    const apagada = await env.DB.prepare('SELECT owner_id FROM houses WHERE id = ? AND deleted = 1').bind(row.house_id).first();
    return apagada && apagada.owner_id === me.id ? tudo : nada;
  }
  if (a.owner || a.coowner) return tudo;
  const perms = a.collab.perms;
  if (row.owner_id === me.id) return { ver: true, apagar: true, reescrever: temPerm(perms, 'file.add') };
  const rk = row.record_kind || '';
  let ver;
  if (rk === 'house.loans') ver = temPerm(perms, 'loan.view');
  else if (rk === 'house.photos') ver = temPerm(perms, 'file.view');
  else if (permDoKind(rk)) ver = temPerm(perms, 'file.view') && podeVerKind(perms, rk);
  else ver = false;   // sem kind ou kind desconhecido: só dono e comproprietários
  return { ver, apagar: false, reescrever: false };
}

/* As rotas /api/files/:id. PUT carrega (os metadados para a D1 e depois o
   corpo para o R2, com os limites de tamanho, o teto da conta, o travão de
   ritmo e o id preso ao primeiro dono); GET devolve o conteúdo — no sítio só
   imagens e PDF (TIPOS_NO_SITIO), o resto como descarga, e tudo em caixa de
   areia (CSP_ANEXO); DELETE apaga dos dois lados (e a miniatura, se houver:
   handleMiniatura). O GET responde 404 tanto
   ao que não existe como ao que não se pode ver — não se confirma a
   existência do que é dos outros. Um colaborador carrega para uma casa só
   com file.add, e só apaga o que ele próprio carregou (o DELETE do que não
   pode apagar responde ok sem tocar em nada, como já fazia ao que não se vê).
   Trocar o conteúdo de um anexo é só de quem o carregou, e o de um anexo
   já preso a uma casa pede ainda acesso a ela (acessoAoAnexo).
   Recebe: request — o pedido HTTP (Request); env — o ambiente do worker (R2
   em env.FILES, D1 em env.DB); me — o utilizador com sessão; seg — os
   segmentos do caminho (seg[2] é o id do anexo); method — o método HTTP.
   Devolve: uma Response — JSON { ok: true } no PUT e no DELETE, o conteúdo
   com o nome original no GET, ou o erro que couber. */
export async function handleFiles(request, env, me, seg, method) {
  const id = seg[2];
  if (!isFileId(id)) return err(400, 'Identificador inválido.');

  if (method === 'PUT') {
    const tam = Number(request.headers.get('Content-Length') || 0);
    if (tam > MAX_FILE) return err(413, 'O ficheiro é demasiado grande (máx. 25 MB).');
    const url = new URL(request.url);
    const casa = url.searchParams.get('casa') || null;
    if (casa && !isFileId(casa)) return err(400, 'Identificador inválido.');
    let naCasa = null;
    if (casa) {
      naCasa = await acessoACasa(env, me.id, casa);
      if (!naCasa.ok) return err(403, 'Sem acesso a esta casa.');
      if (naCasa.collab && !temPerm(naCasa.collab.perms, 'file.add')) return err(403, fraseRecusa('anexo'));
    }

    const existe = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(id).first();
    if (existe && existe.owner_id !== me.id) return err(409, 'Já existe um anexo com este id.');
    /* trocar o conteúdo de um anexo já preso a uma casa segue a casa, como
       apagá-lo: quem o carregou e perdeu o acesso não o troca (o dono abria
       outro documento com o mesmo nome), e um colaborador precisa de
       file.add (acessoAoAnexo) */
    if (existe && existe.house_id) {
      const pode = await acessoAoAnexo(env, me, existe);
      if (!pode.apagar) return err(403, 'Sem acesso a esta casa.');
      if (!pode.reescrever) return err(403, fraseRecusa('anexo'));
    }
    /* o travão conta só anexos novos: o cliente volta a subir os que tem no
       aparelho, uma vez por sessão, depois das sincronizações (web/cloud/
       anexos.js:subirPendentes), e isso não pode esgotar a hora de quem só editou */
    if (!existe && !(await rateLimit(env, 'up:' + me.id, 60, 3600))) {
      return err(429, 'Demasiados anexos seguidos. Ficam neste aparelho e sobem daqui a pouco.');
    }

    const tipo = tipoDoAnexo(request.headers.get('X-Ficheiro-Tipo'));
    // um nome mal codificado é um defeito do pedido, não do servidor: fica como veio
    const bruto = String(request.headers.get('X-Ficheiro-Nome') || '');
    let nome = bruto;
    try { nome = decodeURIComponent(bruto); } catch (e) { /* URIError: fica o bruto */ }
    nome = nome.slice(0, 200);
    const corpo = await request.arrayBuffer();
    if (corpo.byteLength > MAX_FILE) return err(413, 'O ficheiro é demasiado grande (máx. 25 MB).');

    /* a linha na D1 primeiro, o objeto no R2 depois: um INSERT que falhe não
       deixa um objeto que ninguém sabe que existe. A linha é a reserva do
       espaço: o teto da conta confere-se na MESMA instrução que a grava (o
       próprio anexo, se já existia, não conta duas vezes), e a D1 corre as
       escritas uma a uma — envios em paralelo da mesma conta já não leem
       todos a mesma soma e passam todos. Uma linha de outra conta com o
       mesmo id (chegou entre a leitura e aqui) também não se pisa. */
    const reserva = await env.DB.prepare(
      `INSERT INTO files (id, owner_id, house_id, name, type, size, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
        WHERE (SELECT COALESCE(SUM(size), 0) FROM files WHERE owner_id = ?2 AND id <> ?1) + ?6 <= ?8
       ON CONFLICT (id) DO UPDATE SET house_id = COALESCE(excluded.house_id, files.house_id),
         name = excluded.name, type = excluded.type, size = excluded.size
        WHERE files.owner_id = excluded.owner_id`
    ).bind(id, me.id, casa, nome, tipo, corpo.byteLength, now(), TETO_POR_CONTA).run();
    if (!reserva.meta || reserva.meta.changes !== 1) {
      const outro = await env.DB.prepare('SELECT owner_id FROM files WHERE id = ?').bind(id).first();
      if (outro && outro.owner_id !== me.id) return err(409, 'Já existe um anexo com este id.');
      const usado = await env.DB.prepare('SELECT COALESCE(SUM(size), 0) AS n FROM files WHERE owner_id = ? AND id <> ?')
        .bind(me.id, id).first();
      const livre = TETO_POR_CONTA - ((usado && usado.n) || 0);
      return err(413, 'Sem espaço para este anexo: cada conta tem ' + emMB(TETO_POR_CONTA) +
        ' e sobram ' + emMB(livre) + '. Apaga anexos de que já não precisas.');
    }
    try {
      await env.FILES.put(id, corpo, { httpMetadata: { contentType: tipo } });
    } catch (e) {
      // o R2 falhou: a reserva larga-se — a linha nova sai, a de um anexo que
      // já existia volta a ser a de antes (o objeto antigo continua lá)
      try {
        await (existe
          ? env.DB.prepare('UPDATE files SET house_id = ?, name = ?, type = ?, size = ? WHERE id = ? AND owner_id = ?')
            .bind(existe.house_id, existe.name, existe.type, existe.size, id, me.id)
          : env.DB.prepare('DELETE FROM files WHERE id = ? AND owner_id = ?').bind(id, me.id)).run();
      } catch (e2) { /* a falha que sobe é a do R2 */ }
      throw e;
    }
    // com a casa dita, o registo que já o refere (gravado antes de o upload acabar) prende-o já
    if (casa) await prenderAoQueORefere(env, me, id, casa, !!naCasa.collab);
    return json({ ok: true, id });
  }

  const row = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(id).first();

  if (method === 'GET') {
    if (!(await acessoAoAnexo(env, me, row)).ver) return err(404, 'Anexo não encontrado.');
    const obj = await env.FILES.get(id);
    if (!obj) return err(404, 'Anexo não encontrado.');
    const tipo = tipoDoAnexo(row.type);
    const noSitio = TIPOS_NO_SITIO.has(tipo);
    return new Response(obj.body, {
      headers: {
        'Content-Type': noSitio ? tipo : 'application/octet-stream',
        'Content-Length': String(row.size || 0),
        'Cache-Control': 'private, max-age=86400',
        'Content-Disposition': (noSitio ? 'inline' : 'attachment') + '; filename="' + encodeURIComponent(row.name || id) + '"',
        // o index.js deixa passar este valor exato pelo harden (PODE_APERTAR)
        'Content-Security-Policy': CSP_ANEXO,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (method === 'DELETE') {
    if (!(await acessoAoAnexo(env, me, row)).apagar) return json({ ok: true });
    await env.FILES.delete(chavesNoR2([id]));   // o original e a miniatura
    await env.DB.prepare('DELETE FROM files WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  return err(404, 'Rota desconhecida.');
}

/* /api/files/:id/miniatura — a miniatura de uma foto, que o aparelho que a
   fez sobe (web/cloud/anexos.js:subirMiniatura) e os outros pedem antes de
   descarregarem o original (web/cloud/anexos.js:baixarMiniatura). Decide-se
   tudo pela linha do ORIGINAL (acessoAoAnexo): vê a miniatura quem vê a foto,
   e só esse; escreve-a quem pode apagar a foto (o dono dela, o dono e os
   comproprietários da casa) — um colaborador só a das fotos que ele próprio
   carregou, para ninguém trocar a cara de uma foto alheia. Não cria linha em
   files nem gasta o travão 'up:' (tem o seu, 'tn:', MINIATURAS_POR_HORA), e
   sai com a foto: o DELETE do anexo, a varredura e o apagar da conta levam a
   chave derivada (chavesNoR2). Uma miniatura que chegue depois de a foto ter
   saído não fica: confirma-se a linha depois de gravar.
   Recebe: request — o pedido HTTP; env — o ambiente do worker (R2 em
   env.FILES, D1 em env.DB); me — o utilizador com sessão; id — o id do
   anexo (o original); method — 'GET' ou 'PUT'.
   Devolve: uma Response — a imagem no GET, JSON { ok: true } no PUT; 404 ao
   que não existe ou não se pode ver (o original, ou a miniatura que ainda
   não subiu), 403 a quem vê mas não pode escrever, e os limites (400, 413,
   415, 429). */
export async function handleMiniatura(request, env, me, id, method) {
  if (!isFileId(id)) return err(400, 'Identificador inválido.');
  if (method !== 'GET' && method !== 'PUT') return err(404, 'Rota desconhecida.');
  const row = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(id).first();
  const acesso = await acessoAoAnexo(env, me, row);
  if (!acesso.ver) return err(404, 'Anexo não encontrado.');

  if (method === 'GET') {
    const obj = await env.FILES.get(chaveDaMiniatura(id));
    if (!obj) return err(404, 'Esta foto ainda não tem miniatura.');
    const guardado = tipoDoAnexo(obj.httpMetadata && obj.httpMetadata.contentType);
    return new Response(obj.body, {
      headers: {
        'Content-Type': TIPOS_MINIATURA.has(guardado) ? guardado : 'image/jpeg',
        'Content-Length': String(obj.size || 0),
        'Cache-Control': 'private, max-age=86400',
        'Content-Disposition': 'inline',
        'Content-Security-Policy': CSP_ANEXO,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (!acesso.apagar) return err(403, 'Só quem pode apagar esta foto lhe muda a miniatura.');
  if (!/^image\//.test(tipoDoAnexo(row.type))) return err(400, 'Só as imagens têm miniatura.');
  const tipo = tipoDoAnexo(request.headers.get('X-Ficheiro-Tipo'));
  if (!TIPOS_MINIATURA.has(tipo)) return err(415, 'A miniatura é um JPEG, PNG ou WebP.');
  if (Number(request.headers.get('Content-Length') || 0) > MAX_MINIATURA) return err(413, 'A miniatura é grande de mais.');
  const corpo = await request.arrayBuffer();
  if (!corpo.byteLength) return err(400, 'A miniatura veio vazia.');
  if (corpo.byteLength > MAX_MINIATURA) return err(413, 'A miniatura é grande de mais.');
  if (!(await rateLimit(env, 'tn:' + me.id, MINIATURAS_POR_HORA, 3600))) {
    return err(429, 'Demasiadas miniaturas seguidas. A app tenta outra vez daqui a pouco.');
  }
  await env.FILES.put(chaveDaMiniatura(id), corpo, { httpMetadata: { contentType: tipo } });
  // a foto saiu entretanto (um DELETE a meio): a miniatura sai também
  const ainda = await env.DB.prepare('SELECT 1 AS n FROM files WHERE id = ?').bind(id).first();
  if (!ainda) {
    await env.FILES.delete(chaveDaMiniatura(id));
    return err(404, 'Anexo não encontrado.');
  }
  return json({ ok: true, id });
}

/* POST /api/files/:id/prender?casa=… — o anexo acabou de subir sem casa
   (começou antes de o registo ser gravado) e o cliente já sabe a que casa
   pertence: prende-o ao registo dessa casa que já o refere
   (prenderAoQueORefere), sem voltar a mandar o conteúdo. Só para quem o
   carregou — e, se já estiver preso a uma casa, só enquanto lhe chegar
   (acessoAoAnexo) —, com as regras do PUT com ?casa= (acesso à casa; um
   colaborador com file.add). Traz também o nome que o anexo tem no registo
   (X-Ficheiro-Nome), que o upload, feito antes, não sabia.
   Recebe: request — o pedido HTTP; env — o ambiente do worker; me — o
   utilizador com sessão; id — o id do anexo.
   Devolve: uma Response — JSON { ok: true, preso } (preso: se ficou preso a
   um registo), 404 a um anexo que não é dele, 403 sem acesso à casa. */
export async function handlePrender(request, env, me, id) {
  if (!isFileId(id)) return err(400, 'Identificador inválido.');
  const casa = new URL(request.url).searchParams.get('casa') || '';
  if (!isFileId(casa)) return err(400, 'Identificador inválido.');
  const row = await env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(id).first();
  if (!row || row.owner_id !== me.id) return err(404, 'Anexo não encontrado.');
  // já preso a uma casa, segue-a: quem a perdeu nem o renomeia nem o leva
  if (row.house_id && !(await acessoAoAnexo(env, me, row)).apagar) return err(404, 'Anexo não encontrado.');
  const a = await acessoACasa(env, me.id, casa);
  if (!a.ok) return err(403, 'Sem acesso a esta casa.');
  if (a.collab && !temPerm(a.collab.perms, 'file.add')) return err(403, fraseRecusa('anexo'));
  const bruto = String(request.headers.get('X-Ficheiro-Nome') || '');
  if (bruto) {
    let nome = bruto;
    try { nome = decodeURIComponent(bruto); } catch (e) { /* URIError: fica o bruto */ }
    await env.DB.prepare('UPDATE files SET name = ? WHERE id = ?').bind(nome.slice(0, 200), id).run();
  }
  const preso = await prenderAoQueORefere(env, me, id, casa, !!a.collab);
  return json({ ok: true, preso });
}
