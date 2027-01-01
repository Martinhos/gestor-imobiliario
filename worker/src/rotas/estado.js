// O estado completo que este utilizador pode ver, numa so leitura.
//
// Três graus de acesso saem daqui com formas diferentes: as casas de que sou
// dono ou comproprietário vêm inteiras, cada uma com os seus colaboradores
// em leitura (`collaborators: [{ id, userId, name, roleName }]` — é assim que
// um comproprietário fica a saber quem vê os movimentos, embora só o dono
// os gira); as casas onde tenho um cargo vêm despidas ao que o cargo deixa
// (projetarCasa/projetarRegisto) e com o cargo em `collab`; e o perfil
// completo de alguém só sai para um comproprietário de uma casa comum com
// quem essa pessoa escolheu partilhar (perfisQueVejo: o dono da casa, quem
// a deu, e para o dono quem fez um gesto nela) — uma ligação aceite sem casa
// comum, um dono de colaboração, um colaborador ou quem só recebeu uma casa
// levam data: null.
//
// As casas dos grupos partilhados de que sou membro (rotas/grupos.js, migração
// 0017) vêm como as partilhadas comigo — inteiras, com os membros do grupo em
// `participants` —, e a lista `sharedGroups` diz os grupos em que estou, com
// os membros, as casas e, nos meus, o estado da ligação e os pedidos para
// entrar. Os pedidos (migração 0018) saem também em `sharedGroupRequests`:
// os que chegaram aos meus grupos e os que fiz. Quem só pediu não é membro —
// não recebe as casas nem o grupo, só o seu pedido em `outgoing`. Quem saiu
// de uma casa que lhe chegava por um grupo (house_exits, migração 0019) não
// a recebe por esse grupo nem por outro, e sai dos `participants` dela; os
// avisos de quem saiu das minhas casas vêm em `departures`, junto com os das
// transferências do controlo (migração 0021: pedida, aceite, recusada,
// cancelada, o dono novo aos comproprietários e aos colaboradores). Os pedidos
// pendentes vêm em `transfers`: os lotes em que sou comproprietário de uma
// casa (todos os comproprietários aceitam, migração 0022), com quem já aceitou
// e quem falta, e os que fiz, com o mesmo progresso. Em cada
// ligação, `myShares` são as MINHAS casas que partilho nela: uma partilha
// minha de uma casa que já é de outra pessoa (herdada de quando a
// controlava) não vem — continua a dar a casa ao outro, que a vê em
// `peerShares`.
//
// Por cima disto, os serviços desligados da conta (lib/servicos.js): a lista
// sai em `servicos.desligados`, os registos dos kinds desligados e os
// user_records dos userKinds desligados ficam na base e não saem, sem
// Imóveis não saem casas nem registos, e sem Colaboradores as tabelas de
// cargos, convites, ligação, pedidos, conexões e grupos vêm vazias — mas o
// acesso às casas por grupo mantém-se, como o das partilhas por ligação.
//
// `fotos` diz a versão da foto de perfil de cada conta de `people` que eu
// posso ver (lib/foto.js:fotosQueVejo, KAN-565): a minha e a de quem tem
// partilha aceite comigo. Das outras não vai nada, nem que têm foto. Como a
// versão muda com cada foto e vai no corpo, uma foto nova muda também o ETag.
//
// `notificacoes` são as atualizações do sino que não se leem nos registos
// (lib/notificacoes.js:lerNotificacoes, KAN-381): o que os outros mudaram na
// ficha das casas ou apagaram nelas, os grupos, as quotas, os cargos, o que a
// equipa fez na conta e as notificações do telemóvel, com o título e o texto
// fixos delas. Cada perfil que vejo inteiro diz quando mudou (updatedAt).

import { casasDeColaborador, SAIU_DA_CASA } from '../lib/acesso.js';
import { kindsVisiveis, projetarCasa, projetarRegisto } from '../lib/permissoes.js';
import {
  servicosDesligados, kindsDesligados, userKindsDesligados, casaDesligada, colabDesligado,
} from '../lib/servicos.js';
import { fotosQueVejo } from '../lib/foto.js';
import { lerNotificacoes } from '../lib/notificacoes.js';
import { AVISOS } from '../lib/push.js';
import { recordReport } from '../lib/relatos.js';
import { json } from '../lib/http.js';
import { versaoRecusada } from '../lib/escritas.js';
import { sha256hex } from '../auth.js';
import {
  listarCargos, listarColaboradores, listarConvites, estadoDaLigacao, pedidosDePartilha,
} from './colaboradores.js';
import { listarGrupos, pedidosDeGrupo } from './grupos.js';
import { listarTransferencias } from './casas.js';

// Quantos dias de avisos de quem saiu (house_events) o estado manda.
const DIAS_DOS_AVISOS = 90;

// O If-None-Match do pedido traz este selo? Aceita uma lista separada por
// vírgulas e o W/ que a Cloudflare põe num ETag quando comprime a resposta.
// Recebe: cabecalho — o If-None-Match (ou null); selo — o ETag da resposta.
// Devolve: true quando o cliente já tem esta resposta.
function seloIgual(cabecalho, selo) {
  if (!cabecalho) return false;
  return cabecalho.split(',').some((s) => s.trim().replace(/^W\//, '') === selo);
}

/* A versão mínima também no servidor. A app só se trancava a si própria, ao
   ler o /versao.json no arranque: uma versão velha aberta sem rede (ou dias
   em segundo plano) escrevia com o significado antigo dos campos quando a
   rede voltava — uma marca da comunicação de um ano dos rendimentos num
   contrato já migrado lia-se depois como a de um período. As rotas com
   sessão correm por ordem (api.js:COM_SESSAO) e esta vem antes do rotasSync:
   um POST /api/sync de uma versão abaixo da mínima (X-Versao, lib/escritas.js:
   versaoRecusada) é recusado aqui com 426, antes do travão das gravações e
   sem gravar nada, com a mínima no corpo para a app trancar
   (web/cloud/nucleo.js:trancarPelaVersao). Sem o cabeçalho passa como
   sempre (as versões de antes dele).
   Recebe: c — o contexto do pedido (env, request, path, method).
   Devolve: promessa da Response 426, ou undefined para seguir. */
async function recusaPelaVersao(c) {
  if (c.path !== '/api/sync' || c.method !== 'POST') return undefined;
  const velha = await versaoRecusada(c.env, c.request);
  if (!velha) return undefined;
  return json({
    error: 'Esta versão da app (' + velha.versao + ') já não pode guardar na conta: a mais antiga aceite é a ' + velha.minima +
      '. Atualiza a app — o que registaste fica neste aparelho e sobe a seguir.',
    erro: 'versao_minima',
    versao: velha.versao,
    minima: velha.minima,
  }, 426);
}

/* De quem é que eu recebo o perfil completo (NIF, CC, nascimento, morada
   fiscal, telemóvel), KAN-463: de quem escolheu partilhar comigo, nunca só
   porque me deu uma casa a mim. Conta-se casa a casa, nas casas de que sou
   participante, e só com quem ainda é participante dela:
     · o dono (o owner_id) da casa: criou-a, ou aceitou-lhe o controlo;
     · quem ma deu numa ligação (a ponta da partilha que não sou eu), menos a
       partilha que a transferência com «Continuar como comproprietário»
       cria para quem a pediu (rotas/casas.js:partilhasDoNovoCriador: o
       owner_id dela é quem a leva, não quem a dá);
     · quem a pôs num grupo de que sou membro (o added_by);
     · quem ma passou numa transferência que aceitei (o from_user);
   e, nas casas de que sou dono, quem fez um gesto expresso nelas:
     · propôs ou aprovou uma divisão das quotas (os approvals da proposta
       pendente, e as aprovadas que o audit_log guarda durante 2 anos:
       quotas.propor e quotas.aprovar, com quem e a casa; as mais velhas
       deixam a data da última em house_gestos, lib/auditoria.js:podarRegisto);
     · entrou por um pedido que aceitou (share_requests aceite, o to_user);
     · é membro de um grupo que a tem (entrou por um pedido seu, ou criou-o);
   sempre um gesto feito depois da última vez que deixou a casa. Quem só a
   recebeu numa ligação, sem nada disto, fica pelo nome.
   Recebe: env; meId — o meu id; casas — [{id, owner_id}] das casas de que
   sou participante; partes — casa → participantes (o houseParts do estado).
   Devolve: promessa de um Set de ids (com o meu). */
async function perfisQueVejo(env, meId, casas, partes) {
  const ver = new Set([meId]);
  if (!casas.length) return ver;
  const ids = casas.map((h) => h.id);
  const participa = (hid, u) => !!u && (partes[hid] || []).includes(u);
  const juntar = (hid, u) => { if (participa(hid, u)) ver.add(u); };
  // em blocos (a D1 limita os parâmetros), com o meu id em ?1
  const emBlocos = async (lista, sql, comigo) => {
    let out = [];
    for (let i = 0; i < lista.length; i += 50) {
      const part = lista.slice(i, i + 50);
      const ph = part.map(() => '?').join(',');
      const args = comigo ? [meId, ...part] : part;
      out = out.concat((await env.DB.prepare(sql.replace('{IN}', ph)).bind(...args).all()).results || []);
    }
    return out;
  };

  casas.forEach((h) => juntar(h.id, h.owner_id));

  // as transferências aceites destas casas: quem ma passou, e onde fiquei
  // por uma partilha que a transferência criou (a que não conta)
  const transf = await emBlocos(ids,
    `SELECT house_id, from_user, to_user, ficar FROM house_transfers
      WHERE status = 'accepted' AND house_id IN ({IN})`);
  const fiqueiPorTransf = new Set();
  transf.forEach((t) => {
    if (t.to_user === meId) juntar(t.house_id, t.from_user);
    if (t.from_user === meId && Number(t.ficar) === 1) fiqueiPorTransf.add(t.house_id);
  });

  const dadas = await emBlocos(ids,
    `SELECT s.house_id, s.owner_id FROM shares s JOIN connections c ON c.id = s.connection_id
      WHERE c.status = 'accepted' AND (c.requester_id = ?1 OR c.target_id = ?1) AND s.owner_id <> ?1
        AND s.house_id IN ({IN})`, true);
  dadas.forEach((s) => { if (!fiqueiPorTransf.has(s.house_id)) juntar(s.house_id, s.owner_id); });

  const porGrupo = await emBlocos(ids,
    `SELECT gh.house_id, gh.added_by FROM shared_group_houses gh
       JOIN shared_groups g ON g.id = gh.group_id AND g.deleted = 0
       JOIN shared_group_members m ON m.group_id = gh.group_id
      WHERE m.user_id = ?1 AND ${SAIU_DA_CASA} AND gh.house_id IN ({IN})`, true);
  porGrupo.forEach((r) => juntar(r.house_id, r.added_by));

  /* os gestos dos outros nas casas de que sou dono — só os que vêm depois da
     última vez que a pessoa deixou a casa (saiu, ou a partilha ou o grupo
     deixaram de lha dar: o casa.sair do house_events, o do audit_log, e a
     data que ele deixa em house_gestos ao fim de 2 anos): quem saiu e voltou
     por uma partilha simples não traz o gesto de antes */
  const minhas = casas.filter((h) => h.owner_id === meId).map((h) => h.id);
  if (!minhas.length) return ver;
  const saiu = new Map();   // casa + ' ' + pessoa → o último instante em que a deixou
  const marcarSaida = (hid, u, t) => {
    const k = hid + ' ' + u;
    if (Number(t) > (saiu.get(k) || 0)) saiu.set(k, Number(t));
  };
  (await emBlocos(minhas,
    `SELECT house_id, actor_id, MAX(created_at) AS t FROM house_events
      WHERE kind = 'casa.sair' AND house_id IN ({IN}) GROUP BY house_id, actor_id`))
    .forEach((x) => marcarSaida(x.house_id, x.actor_id, x.t));
  (await emBlocos(minhas,
    "SELECT alvo, quem, MAX(at) AS t FROM audit_log WHERE acao = 'casa.sair' AND alvo IN ({IN}) GROUP BY alvo, quem"))
    .forEach((x) => marcarSaida(x.alvo, x.quem, x.t));
  const antigos = await emBlocos(minhas, 'SELECT house_id, user_id, quotas_em, saiu_em FROM house_gestos WHERE house_id IN ({IN})');
  antigos.forEach((x) => marcarSaida(x.house_id, x.user_id, x.saiu_em));
  // Recebe: hid; u — quem fez o gesto; t — quando.
  const gesto = (hid, u, t) => { if (Number(t) > (saiu.get(hid + ' ' + u) || 0)) juntar(hid, u); };

  const propostas = await emBlocos(minhas, 'SELECT house_id, approvals, created_at FROM share_proposals WHERE house_id IN ({IN})');
  propostas.forEach((p) => {
    let sins = [];
    try { sins = JSON.parse(p.approvals); } catch (e) { sins = []; }
    if (Array.isArray(sins)) sins.forEach((u) => gesto(p.house_id, String(u), p.created_at));
  });
  const aprovadas = await emBlocos(minhas,
    "SELECT quem, alvo, at FROM audit_log WHERE acao IN ('quotas.propor', 'quotas.aprovar') AND alvo IN ({IN})");
  aprovadas.forEach((a) => gesto(a.alvo, a.quem, a.at));
  antigos.forEach((x) => gesto(x.house_id, x.user_id, x.quotas_em));
  const pedidos = await emBlocos(minhas,
    "SELECT house_id, to_user, decided_at FROM share_requests WHERE status = 'accepted' AND house_id IN ({IN})");
  pedidos.forEach((p) => gesto(p.house_id, p.to_user, p.decided_at));
  const membros = await emBlocos(minhas,
    `SELECT gh.house_id, m.user_id, MAX(m.joined_at, gh.added_at) AS t FROM shared_group_houses gh
       JOIN shared_groups g ON g.id = gh.group_id AND g.deleted = 0
       JOIN shared_group_members m ON m.group_id = gh.group_id
      WHERE ${SAIU_DA_CASA} AND gh.house_id IN ({IN})`);
  // ser membro é um estado, não um passo: conta a partir de quando a casa entrou no grupo (ou ele entrou)
  membros.forEach((m) => gesto(m.house_id, m.user_id, m.t));
  return ver;
}

/* Rota do GET /api/state: junta numa só resposta tudo o que este utilizador
   pode ver — casas (próprias, partilhadas e de colaboração), registos, dados
   globais, conexões, perfis, propostas, e o que geriu como dono (cargos,
   colaboradores, convites, ligação e pedidos de partilha), os grupos
   partilhados e os pedidos para entrar neles. Só lê da base.

   A resposta leva um ETag, que é o SHA-256 da própria resposta: com o
   If-None-Match igual responde 304 sem corpo, e o cliente não volta a
   aplicar o que já tem. Por ser o hash do que se ia mandar, o 304 nunca sai
   quando a resposta completa seria diferente — mas as linhas lidas na D1 são
   as mesmas (um selo mais barato teria de saber de todas as escritas que
   mudam o estado de alguém, incluindo as do back office).

   Uma linha com JSON estragado (um restauro a meio, uma edição à mão) sai da
   resposta em vez de a derrubar — a casa estragada leva os registos dela —
   e fica num relato para quem programa, com a linha.
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   ctx, path, method e o utilizador em c.me).
   Devolve: a Response JSON com o estado completo (me, profiles, fotos, proposals,
   houses, records, userRecords, connections, people, roles, collaborators,
   invites, shareLink, shareRequests, sharedGroups, sharedGroupRequests,
   departures, notificacoes, transfers, servicos) e o ETag, ou o
   304 sem corpo, no GET /api/state; o 426 de uma escrita de uma versão abaixo
   da mínima no POST /api/sync (recusaPelaVersao); nada (undefined) noutros
   caminhos — o resto do POST /api/sync segue para o rotasSync. */
export async function rotasEstado(c) {
  const { env, request, ctx, path, method, me } = c;

  const velha = await recusaPelaVersao(c);
  if (velha) return velha;

  // Estado completo visível por este utilizador: casas próprias + partilhadas
  // comigo, registos dessas casas, dados globais e conexões.
  if (path === '/api/state' && method === 'GET') {
    /* os serviços desligados desta conta, lidos UMA vez por pedido (com o
       fecho dos que os requerem): decidem o que fica de fora mais abaixo.
       Uma conta sem linhas em user_services dá [] e recebe tudo como sempre. */
    // a cópia dos dados que a equipa envia (lib/copia-dos-dados.js) leva também o que é de um serviço desligado
    const desligados = c.tudo ? [] : await servicosDesligados(env, me.id);
    const kindsOff = kindsDesligados(desligados);
    const userKindsOff = userKindsDesligados(desligados);
    const semCasas = casaDesligada(desligados);
    const semColab = colabDesligado(desligados);

    /* o JSON de cada linha lê-se uma vez, aqui à entrada: uma linha estragada
       fica em `estragadas` (vai num relato no fim) e sai da lista */
    const estragadas = [];
    const lerJSON = (texto, onde) => {
      try { return JSON.parse(texto); } catch (e) { estragadas.push(onde); return undefined; }
    };
    const legiveis = (linhas, onde) => linhas.filter((x) => (x.dados = lerJSON(x.data, onde(x))) !== undefined);
    const ondeCasa = (h) => 'houses ' + h.id;
    const ondeRegisto = (r) => 'records ' + r.house_id + '/' + r.kind + '/' + r.id;

    const houses = legiveis((
      await env.DB.prepare(
        `SELECT h.id, h.owner_id, h.data, h.updated_at, u.name AS owner_name
           FROM houses h JOIN users u ON u.id = h.owner_id
          WHERE h.deleted = 0 AND (
            h.owner_id = ?1
            OR h.id IN (
              SELECT s.house_id FROM shares s
                JOIN connections c ON c.id = s.connection_id
               WHERE c.status = 'accepted'
                 AND (c.requester_id = ?1 OR c.target_id = ?1)
                 AND s.owner_id <> ?1
            )
            OR h.id IN (
              SELECT gh.house_id FROM shared_group_houses gh
                JOIN shared_groups g ON g.id = gh.group_id AND g.deleted = 0
                JOIN shared_group_members m ON m.group_id = gh.group_id
               WHERE m.user_id = ?1 AND ${SAIU_DA_CASA}
            )
          )`
      )
        .bind(me.id)
        .all()
    ).results, ondeCasa);

    /* sem os Imóveis nesta conta, as casas não vão — e nada do que delas se
       deriva vai também: os registos, as propostas de quotas e os perfis
       completos dos comproprietários (a ficha inteira é só para quem partilha
       comigo uma casa que eu VEJO) */
    const houseIds = semCasas ? [] : houses.map((h) => h.id);
    // a D1 limita o número de parâmetros por consulta: em blocos, muitas casas
    // partilhadas deixam de conseguir partir a página de quem as recebe
    const chunk = (arr, n) => {
      const out = [];
      for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
      return out;
    };
    const inChunks = async (ids, sql) => {
      let out = [];
      for (const part of chunk(ids, 50)) {
        const ph = part.map(() => '?').join(',');
        out = out.concat((await env.DB.prepare(sql.replace('{IN}', ph)).bind(...part).all()).results);
      }
      return out;
    };

    /* casas onde tenho um cargo — menos as onde já sou participante, que
       vêm inteiras por cima (precedência: dono > comproprietário > colaborador) */
    const colab = await casasDeColaborador(env, me.id);
    houseIds.forEach((id) => colab.delete(id));
    const colabIds = [...colab.keys()];
    const colabHouses = colabIds.length
      ? legiveis(await inChunks(colabIds,
          `SELECT h.id, h.owner_id, h.data, h.updated_at, u.name AS owner_name
             FROM houses h JOIN users u ON u.id = h.owner_id
            WHERE h.deleted = 0 AND h.id IN ({IN})`), ondeCasa)
      : [];
    const allIds = houseIds.concat(colabHouses.map((h) => h.id));

    let records = houseIds.length
      ? legiveis(await inChunks(houseIds,
          `SELECT house_id, kind, id, data, updated_at, author, created_by FROM records
            WHERE deleted = 0 AND house_id IN ({IN})`), ondeRegisto)
      : [];
    /* nas casas de colaboração só se vão buscar os kinds que o cargo vê —
       agrupadas pela mesma lista de kinds, uma consulta por grupo — e cada
       registo passa pela projeção (um inquilino só de contrato fica em
       {id, name}); a projeção fica em `proj` para o mapeamento final */
    const porKinds = new Map();
    colabHouses.forEach((h) => {
      const ks = kindsVisiveis(colab.get(h.id).perms);
      if (!ks.length) return;
      const chave = ks.join(',');
      if (!porKinds.has(chave)) porKinds.set(chave, { ks, ids: [] });
      porKinds.get(chave).ids.push(h.id);
    });
    for (const { ks, ids } of porKinds.values()) {
      const lista = ks.map((k) => "'" + k + "'").join(',');   // constantes de KIND_PERM, não input
      const rows = await inChunks(ids,
        `SELECT house_id, kind, id, data, updated_at, author, created_by FROM records
          WHERE deleted = 0 AND kind IN (${lista}) AND house_id IN ({IN})`);
      rows.forEach((r) => {
        const d = lerJSON(r.data, ondeRegisto(r));
        if (d === undefined) return;
        const proj = projetarRegisto(r.kind, d, colab.get(r.house_id).perms);
        if (proj) records.push(Object.assign(r, { proj }));
      });
    }
    /* o que é de um serviço desligado fica na base e não sai: sem Imóveis
       nenhum registo (vivem todos numa casa); senão, os kinds desligados.
       Filtra-se aqui, antes dos nomes, para não se ir buscar gente só por
       causa de um movimento que não vai */
    records = semCasas ? [] : records.filter((r) => !kindsOff.has(r.kind));

    const userRecords = legiveis((
      await env.DB.prepare(
        'SELECT kind, id, data, updated_at FROM user_records WHERE user_id = ? AND deleted = 0'
      )
        .bind(me.id)
        .all()
    ).results, (r) => 'user_records ' + r.kind + '/' + r.id);

    const connections = (
      await env.DB.prepare(
        `SELECT c.id, c.requester_id, c.target_id, c.status, c.created_at,
                ur.name AS requester_name, ut.name AS target_name,
                ur.email AS requester_email, ut.email AS target_email
           FROM connections c
           JOIN users ur ON ur.id = c.requester_id
           JOIN users ut ON ut.id = c.target_id
          WHERE c.requester_id = ?1 OR c.target_id = ?1`
      )
        .bind(me.id)
        .all()
    ).results;

    const shares = (
      await env.DB.prepare(
        `SELECT s.connection_id, s.owner_id, s.house_id, h.owner_id AS house_owner FROM shares s
           LEFT JOIN houses h ON h.id = s.house_id AND h.deleted = 0
          WHERE s.connection_id IN (
            SELECT id FROM connections WHERE requester_id = ?1 OR target_id = ?1
          )`
      )
        .bind(me.id)
        .all()
    ).results;

    // comproprietários por casa (dono primeiro) — também nas casas de
    // colaboração, onde são os participantes REAIS: eu nunca entro
    const houseParts = {};
    houses.forEach((h) => { houseParts[h.id] = [h.owner_id]; });
    colabHouses.forEach((h) => { houseParts[h.id] = [h.owner_id]; });
    if (allIds.length) {
      const rows = await inChunks(allIds,
        `SELECT s.house_id, s.owner_id, c.requester_id, c.target_id
           FROM shares s JOIN connections c ON c.id = s.connection_id
          WHERE c.status = 'accepted' AND s.house_id IN ({IN})`);
      rows.forEach((r) => {
        const other = r.requester_id === r.owner_id ? r.target_id : r.requester_id;
        const list = houseParts[r.house_id];
        if (list && !list.includes(other)) list.push(other);
      });
      // e os membros dos grupos partilhados vivos que contêm cada casa, a
      // seguir às partilhas por ligação — a mesma ordem de participantsOf,
      // e como lá sem os que saíram da casa
      const membros = await inChunks(allIds,
        `SELECT gh.house_id, m.user_id FROM shared_group_houses gh
           JOIN shared_groups g ON g.id = gh.group_id AND g.deleted = 0
           JOIN shared_group_members m ON m.group_id = gh.group_id
          WHERE gh.house_id IN ({IN}) AND ${SAIU_DA_CASA}
          ORDER BY m.joined_at, m.user_id`);
      membros.forEach((r) => {
        const list = houseParts[r.house_id];
        if (list && !list.includes(r.user_id)) list.push(r.user_id);
      });
    }

    // os grupos partilhados em que estou (vazio de propósito com os
    // Colaboradores desligados — as casas deles continuam a vir por cima)
    const sharedGroups = semColab ? [] : await listarGrupos(env, me.id);

    /* os comproprietários das casas comuns (são «donos» em `people`); a ficha
       pessoal completa só de quem escolheu partilhar comigo (perfisQueVejo,
       KAN-463). Uma ligação aceite sem casa comum, o dono de uma casa onde
       só tenho um cargo, um colaborador meu, ou quem só recebeu uma casa
       minha sem gesto nenhum, ficam pelo nome: o perfil tem NIF, CC e morada
       fiscal, e nada disso é preciso para se saber quem é. */
    const userIdSet = new Set([me.id]);
    houseIds.forEach((hid) => (houseParts[hid] || []).forEach((u) => userIdSet.add(u)));
    const comPerfil = await perfisQueVejo(env, me.id, semCasas ? [] : houses, houseParts);
    // toda a gente cujo nome o cliente pode precisar: participantes das
    // casas de colaboração, pares de conexões (aceites ou não), colaboradores
    // das casas onde sou participante, autores e referidos nos movimentos
    const soNome = new Set();
    colabHouses.forEach((h) => (houseParts[h.id] || []).forEach((u) => soNome.add(u)));
    connections.forEach((c) => { soNome.add(c.requester_id); soNome.add(c.target_id); });
    // os membros dos meus grupos, mesmo num grupo ainda sem casas
    sharedGroups.forEach((g) => g.members.forEach((m) => soNome.add(m.id)));
    const cargoDe = new Map();   // userId → nome do cargo, para `people`
    const colabPorCasa = {};     // houseId → [{ id, userId, roleName }], para as casas onde sou participante
    if (houseIds.length) {
      const rows = await inChunks(houseIds,
        `SELECT c.id, c.user_id, ch.house_id, r.name AS role_name
           FROM collaborators c
           JOIN collaborator_houses ch ON ch.collaborator_id = c.id
           JOIN roles r ON r.id = c.role_id
          WHERE r.deleted = 0 AND ch.house_id IN ({IN})`);
      rows.forEach((r) => {
        soNome.add(r.user_id);
        if (!cargoDe.has(r.user_id)) cargoDe.set(r.user_id, r.role_name);
        (colabPorCasa[r.house_id] = colabPorCasa[r.house_id] || []).push({ id: r.id, userId: r.user_id, roleName: r.role_name });
      });
    }

    // ids apenas referidos em movimentos das casas visíveis (quem pagou ou
    // recebeu, incluindo contas já apagadas) e quem escreveu cada registo:
    // entram só com o nome, para as referências continuarem legíveis —
    // «Conta apagada» quando a conta se foi.
    records.forEach((r) => {
      [r.author, r.created_by].forEach((u) => { if (u) soNome.add(u); });
      const d = r.proj || r.dados;
      if (d && typeof d === 'object') [d.paidBy, d.toId].forEach((u) => { if (u) soNome.add(u); });
    });

    // as atualizações do sino, e o nome de quem as fez (KAN-381): uma consulta
    const notificacoes = (await lerNotificacoes(env, me.id, {
      casas: houseIds, colab: new Map(colabHouses.map((h) => [h.id, colab.get(h.id)])), kindsOff, semColab,
    })).map((n) => (Object.prototype.hasOwnProperty.call(AVISOS, n.tipo) ? Object.assign(n, AVISOS[n.tipo]) : n));
    notificacoes.forEach((n) => { if (n.quem) soNome.add(n.quem); });

    const uidArr = [...new Set([...userIdSet, ...soNome])];
    const userRows = await inChunks(uidArr, 'SELECT id, name FROM users WHERE id IN ({IN})');
    // as contas apagadas até 2026-12-26 ficaram na base com «[deleted]»: saem com o nome de agora
    userRows.forEach((u) => { if (u.name === '[deleted]') u.name = 'Conta apagada'; });
    const fullArr = [...comPerfil];
    const profRecs = await inChunks(fullArr,
      `SELECT user_id, data, updated_at FROM user_records
        WHERE kind = 'profile' AND id = 'main' AND deleted = 0 AND user_id IN ({IN})`);
    const profByUser = {}, perfilEm = {};
    profRecs.forEach((r) => { try { profByUser[r.user_id] = JSON.parse(r.data); perfilEm[r.user_id] = r.updated_at; } catch (e) {} });
    const profiles = userRows.map((u) => ({
      userId: u.id,
      name: u.name,
      data: comPerfil.has(u.id) ? profByUser[u.id] || null : null,
      ...(u.id !== me.id && perfilEm[u.id] ? { updatedAt: perfilEm[u.id] } : {}),
    }));
    const people = userRows.map((u) => (cargoDe.has(u.id) && !userIdSet.has(u.id)
      ? { id: u.id, name: u.name, kind: 'collab', roleName: cargoDe.get(u.id) }
      : { id: u.id, name: u.name, kind: 'owner' }));
    const fotos = await fotosQueVejo(env, me, uidArr);
    const nomeDe = new Map(userRows.map((u) => [u.id, u.name]));
    // os colaboradores de uma casa minha ou partilhada comigo, em leitura
    // (nenhuns quando os Colaboradores estão desligados nesta conta)
    const colaboradoresDe = (hid) => (semColab ? [] : colabPorCasa[hid] || []).map((x) => ({
      id: x.id, userId: x.userId, name: nomeDe.get(x.userId) || '', roleName: x.roleName,
    }));

    // propostas de divisão pendentes nas casas visíveis (as minhas e as
    // partilhadas comigo: um colaborador não vê as quotas, nem as propostas),
    // com o que quem aprova está a aprovar — as percentagens, os
    // comproprietários sem conta e desde quando (migração 0030), na forma
    // em que rotas/casas.js as grava: sem `fora`, a proposta não mexe nos de
    // fora; `fora: null` põe-nos por confirmar; [] é «não há outros»; e
    // `desde: null` é «a partir do dia em que se aplica»
    let proposals = [];
    if (houseIds.length) {
      proposals = (await inChunks(houseIds,
        `SELECT p.*, u.name AS proposer_name
           FROM share_proposals p JOIN users u ON u.id = p.proposed_by
          WHERE p.house_id IN ({IN})`)).map((p) => {
        const onde = 'share_proposals ' + p.house_id;
        const shares = lerJSON(p.shares, onde);
        const approvals = shares === undefined ? undefined : lerJSON(p.approvals, onde);
        if (shares === undefined || approvals === undefined) return null;
        const fora = p.fora == null ? undefined : lerJSON(p.fora, onde);
        if (p.fora != null && fora === undefined) return null;
        // o que não é null nem uma lista é tão ilegível como o JSON estragado (casas.js recusa-o ao aceitar)
        if (fora !== undefined && fora !== null && !Array.isArray(fora)) { estragadas.push(onde); return null; }
        const out = {
          houseId: p.house_id,
          proposedBy: p.proposed_by,
          proposedByName: p.proposer_name,
          shares,
          approvals,
          createdAt: p.created_at,
          desde: typeof p.desde === 'string' && p.desde ? p.desde : null,
        };
        if (fora !== undefined) out.fora = fora;
        // o que a proposta faz aos movimentos antigos divididos por quotas (migração 0048)
        if (typeof p.movimentos === 'string' && p.movimentos) out.movimentos = p.movimentos;
        return out;
      }).filter(Boolean);
    }

    // o que geri como dono (vazio para quem não tem nada): cargos,
    // colaboradores, convites por usar, a ligação, os pedidos de partilha e
    // os pedidos para entrar nos grupos (os que chegaram e os que fiz) — e
    // vazio de propósito quando os Colaboradores estão desligados
    const [roles, collaborators, invites, shareLink, shareRequests, sharedGroupRequests] = semColab
      ? [[], [], [], null, { incoming: [], outgoing: [] }, { incoming: [], outgoing: [] }]
      : await Promise.all([
        listarCargos(env, me.id),
        listarColaboradores(env, me.id),
        listarConvites(env, me.id),
        estadoDaLigacao(env, me.id),
        pedidosDePartilha(env, me.id),
        pedidosDeGrupo(env, me.id),
      ]);

    /* quem saiu das casas onde fico (house_events, migração 0019) e os
       avisos das transferências (0021, os mesmos campos): os meus dos
       últimos 90 dias, os mais recentes primeiro, até 50. Os de um
       colaborador que saiu não vêm com os Colaboradores desligados — a
       condição vai na consulta, para o limite contar só os que saem */
    const departures = (
      await env.DB.prepare(
        `SELECT id, kind, house_id, house_name, actor_id, actor_name, created_at FROM house_events
          WHERE user_id = ? AND created_at >= ?${semColab ? " AND kind <> 'colab.sair'" : ''}
          ORDER BY created_at DESC, id DESC LIMIT 50`
      )
        .bind(me.id, Date.now() - DIAS_DOS_AVISOS * 86400000)
        .all()
    ).results.map((e) => ({
      id: e.id,
      kind: e.kind,
      houseId: e.house_id,
      houseName: e.house_name,
      actorId: e.actor_id,
      actorName: e.actor_name,
      at: e.created_at,
    }));

    // as transferências pendentes, as que tenho de aceitar (sou
    // comproprietário) e as que pedi (rotas/casas.js:listarTransferencias)
    const transfers = await listarTransferencias(env, me.id);

    const estado = {
      me: { id: me.id, email: me.email, name: me.name },
      servicos: { desligados },
      profiles,
      people,
      fotos,
      proposals,
      houses: semCasas ? [] : houses.map((h) => ({
        id: h.id,
        ownerId: h.owner_id,
        ownerName: h.owner_name,
        mine: h.owner_id === me.id,
        participants: houseParts[h.id] || [h.owner_id],
        collaborators: colaboradoresDe(h.id),
        updatedAt: h.updated_at,
        data: h.dados,
      })).concat(colabHouses.map((h) => {
        const cg = colab.get(h.id);
        return {
          id: h.id,
          ownerId: h.owner_id,
          ownerName: h.owner_name,
          mine: false,
          participants: houseParts[h.id] || [h.owner_id],
          collab: { id: cg.id, roleId: cg.roleId, roleName: cg.roleName, perms: [...cg.perms] },
          updatedAt: h.updated_at,
          data: projetarCasa(h.dados, cg.perms),
        };
      })),
      records: records.map((r) => ({
        houseId: r.house_id,
        kind: r.kind,
        id: r.id,
        updatedAt: r.updated_at,
        author: r.author || null,
        createdBy: r.created_by || null,
        data: r.proj || r.dados,
      })),
      roles,
      collaborators,
      invites,
      shareLink,
      shareRequests,
      sharedGroups,
      sharedGroupRequests,
      departures,
      notificacoes,
      transfers,
      userRecords: userRecords.filter((r) => !userKindsOff.has(r.kind)).map((r) => ({
        kind: r.kind,
        id: r.id,
        updatedAt: r.updated_at,
        data: r.dados,
      })),
      connections: semColab ? [] : connections.map((c) => {
        const iAmRequester = c.requester_id === me.id;
        // quem convida revela o seu email a quem recebe; o contrário só
        // acontece depois de o convite ser aceite
        const showEmail = c.status === 'accepted' || !iAmRequester;
        return {
          id: c.id,
          status: c.status,
          incoming: !iAmRequester && c.status === 'pending',
          peer: {
            id: iAmRequester ? c.target_id : c.requester_id,
            name: iAmRequester ? c.target_name : c.requester_name,
            email: showEmail ? (iAmRequester ? c.target_email : c.requester_email) : null,
          },
          myShares: shares.filter((s) => s.connection_id === c.id && s.owner_id === me.id
            && (s.house_owner == null || s.house_owner === me.id)).map((s) => s.house_id),
          peerShares: shares.filter((s) => s.connection_id === c.id && s.owner_id !== me.id).map((s) => s.house_id),
        };
      }),
    };

    // as linhas estragadas: um relato por assinatura, com a lista (a pessoa
    // não tem como saber qual dos seus registos é — quem programa fica a saber)
    if (estragadas.length) {
      const relato = recordReport(env, ctx, 'server', 'Linhas com JSON estragado no /api/state',
        estragadas.slice(0, 30).join('\n'), me.id);
      if (ctx && ctx.waitUntil) ctx.waitUntil(relato); else await relato;
    }

    // o selo é o hash do que se ia mandar: igual ao que o cliente tem, 304 sem corpo
    const corpo = JSON.stringify(estado);
    const selo = '"' + (await sha256hex(corpo)).slice(0, 32) + '"';
    if (seloIgual(request.headers.get('If-None-Match'), selo)) {
      return new Response(null, { status: 304, headers: { ETag: selo } });
    }
    return new Response(corpo, { headers: { 'Content-Type': 'application/json; charset=utf-8', ETag: selo } });
  }
}
