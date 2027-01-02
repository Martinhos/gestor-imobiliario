/* A cópia dos dados de uma conta, feita no servidor, para a equipa a enviar
   num pedido «Os meus dados» (KAN-523).

   É a mesma cópia que a pessoa tira na app (web/app/copias.js:driveSave), e
   repõe-se da mesma maneira: a app refaz a base a partir do GET /api/state
   (web/cloud/nucleo.js:rebuildDb), e aqui faz-se o mesmo caminho, sem a
   normalização, que a reposição volta a fazer. testes/exportar-da-equipa.test.js
   compara as duas a partir da mesma conta: um campo que só uma leve falha lá.
   A da equipa leva ainda, no cabeçalho, o que a app não tem: os pedidos de
   ajuda da pessoa e o registo do que ela fez (daConta, KAN-603). As fotografias
   e os documentos junta-os a app ao descarregá-la (web/app/copias-anexos.js):
   aqui só há o texto.

   O ficheiro vive no R2, em copias-da-conta/<conta>/<pedido>: fora da base e das
   cópias de segurança dela, e longe dos anexos (o '/' não cabe no id de um,
   files.js:isFileId). Só o lê a rota da própria pessoa (rotas/tickets.js); o
   back office faz a cópia e envia-a, e nunca a mostra. */

import { registarErro } from './relatos.js';
import { emLisboa, deLisboa, estadoParaAPessoa } from './caixa-pedidos.js';

// a versão da base da app (web/app/dados.js:blank)
const VERSAO_DA_BASE = 13;
// quanto tempo a pessoa a pode descarregar
export const DIAS_DA_COPIA = 7;
const PODA_DE_CADA_VEZ = 500;
// os passos do rasto que a cópia leva: os mais recentes, e diz quando cortou
export const PASSOS_DA_COPIA = 20000;
// quantos passos a base junta num texto só: a D1 não deixa passar um valor de 2 MB, e um passo não chega a 400 bytes
const PASSOS_POR_TEXTO = 4000;

/* O princípio das chaves de R2 das cópias de uma conta.
   Recebe: uid — a conta.
   Devolve: o prefixo, com a barra no fim. */
export const prefixoDasCopias = (uid) => 'copias-da-conta/' + uid + '/';

/* O estado de uma conta sem as casas em que ela só colabora nem o que lá está:
   são de outro dono, com os inquilinos dele. A cópia que a app faz também as
   deixa de fora (web/app/acessos.js:dbSoMeu).
   Recebe: st — o corpo do GET /api/state.
   Devolve: outro estado, sem elas. */
export function soDaConta(st) {
  const fora = new Set(st.houses.filter((h) => h.collab).map((h) => h.id));
  return Object.assign({}, st, { houses: st.houses.filter((h) => !fora.has(h.id)), records: st.records.filter((r) => !fora.has(r.houseId)) });
}

/* A base da app de uma conta, a partir do estado dela: as mesmas listas e as
   mesmas marcas (com _) do rebuildDb.
   Recebe: st — o corpo do GET /api/state.
   Devolve: a base. */
export function baseDoEstado(st) {
  const eu = st.me.id, casas = new Map(), inquilinos = new Map(), minhas = new Set();
  const d = { v: VERSAO_DA_BASE, properties: [], owners: [], tenants: [], contracts: [], transactions: [], settlements: [], templates: [], recurring: [], groups: [], visits: [], settings: {} };
  const LISTAS = { contract: d.contracts, tx: d.transactions, rec: d.recurring, visit: d.visits };
  let perfil = {};
  st.userRecords.forEach((r) => {
    if (r.kind === 'settings') d.settings = r.data;
    else if (r.kind === 'profile') perfil = r.data;
    else if (r.kind === 'tx' || r.kind === 'rec') LISTAS[r.kind].push(r.data);
    else if (r.kind === 'tpl') d.templates.push(r.data);
    else if (r.kind === 'group') d.groups.push(r.data);
    else if (r.kind === 'tenant') { inquilinos.set(r.id, { x: r.data, at: r.updatedAt || 0 }); minhas.add(r.id); }
  });
  st.sharedGroups.forEach((g) => {
    const x = {
      id: g.id, kind: 'prop', name: g.name || '', ids: (g.houses || []).map((h) => h.id),
      _partilhado: true, _dono: g.ownerId || '', _donoNome: g.ownerName || '', _meu: !!g.mine,
      _membros: (g.members || []).map((m) => ({ id: m.id, name: m.name || '' })), _ligacao: g.link || null,
    };
    const i = d.groups.findIndex((y) => y.id === g.id);
    if (i < 0) d.groups.push(x); else d.groups[i] = x;
  });
  st.houses.forEach((h) => {
    casas.set(h.id, h);
    d.properties.push(Object.assign({}, h.data,
      h.mine ? {} : { _ownerUserId: h.ownerId, _sharedFrom: h.ownerName || h.ownerId },
      h.collab ? { _cargo: h.collab.roleName || 'Colaborador', _collabId: h.collab.id }
        : { _colaboradores: h.collaborators.map((c) => ({ id: c.id, userId: c.userId, name: c.name || '', roleId: c.roleId || '', roleName: c.roleName || '' })) },
      // as quotas de quem já não é dono saem na reposição (web/app/dados.js:normProp)
      { ownerIds: h.participants.filter((u) => !(h.collab && u === eu)) }));
  });
  st.records.forEach((r) => {
    const x = Object.assign({}, r.data, r.author && { _author: r.author }, r.updatedAt && { _atServidor: r.updatedAt }, r.createdBy && { _createdBy: r.createdBy });
    if (LISTAS[r.kind]) { LISTAS[r.kind].push(x); return; }
    if (r.kind !== 'tenant') return;
    const h = casas.get(r.houseId);
    if (!(h && h.mine) && !minhas.has(r.id) && r.createdBy !== eu) x._sharedFrom = h ? h.ownerName : '';
    x.houseId = x._houseId = r.houseId;
    // a mesma ficha em duas chaves: vale a mais recente, com as marcas do registo da casa
    const antes = inquilinos.get(r.id), at = r.updatedAt || 0;
    if (!antes || at >= antes.at) inquilinos.set(r.id, { x, at });
    else ['_author', '_atServidor', '_createdBy'].forEach((k) => { if (x[k] !== undefined && antes.x[k] === undefined) antes.x[k] = x[k]; });
  });
  d.tenants = [...inquilinos.values()].map((t) => t.x);
  // os proprietários: eu, e quem tem casas comigo ou é referido num movimento (os outros só pelo nome)
  d.owners = [Object.assign({}, perfil, { id: eu, name: perfil.name || st.me.name || st.me.email || '' })];
  const pessoas = new Map(st.people.map((p) => [p.id, p])), referidos = new Set(d.transactions.flatMap((t) => [t.paidBy, t.toId]));
  const comCasa = new Set(st.houses.flatMap((h) => h.participants));
  st.connections.forEach((c) => { if (c.status === 'accepted' && c.peer) comCasa.add(c.peer.id); });
  st.profiles.forEach((p) => {
    const quem = pessoas.get(p.userId) || {};
    if (p.userId === eu || (!comCasa.has(p.userId) && !referidos.has(p.userId) && quem.kind === 'collab')) return;
    const x = Object.assign({}, p.data, { id: p.userId, _userId: p.userId });
    x.name = x.name || p.name || quem.name || p.userId;
    d.owners.push(x);
  });
  return d;
}

/* Um instante como vai no ficheiro.
   Recebe: ms — o instante, ou vazio.
   Devolve: o texto em ISO 8601, ou undefined (o JSON deixa-o de fora). */
const iso = (ms) => (ms ? new Date(Number(ms)).toISOString() : undefined);
/* Uma linha da base sem as colunas vazias, para o ficheiro ler-se bem.
   Recebe: o — o objeto.
   Devolve: outro, só com o que tem valor. */
const semVazios = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ''));

/* Os pedidos de ajuda de uma conta, com a conversa: o que ela escreveu e o que
   a equipa lhe respondeu. As notas internas, as propostas de resposta e quem da
   equipa tratou o pedido não vão, como não vão na app
   (rotas/tickets.js:comAsRespostas). Os erros que a app comunicou sozinha
   também não: não os escreveu ela.
   Recebe: env; uid — a conta.
   Devolve: promessa dos pedidos, do mais antigo para o mais recente. */
async function pedidosDaCopia(env, uid) {
  const ler = async (sql) => (await env.DB.prepare(sql).bind(uid).all()).results || [];
  const [pedidos, msgs, caps] = await Promise.all([
    ler(`SELECT t.id, t.kind, t.subject, t.body, t.context, t.status, t.accepted_at, t.refused_at, t.reply, t.created_at, t.updated_at, t.concluded_at, p.direito, p.prazo_at
           FROM tickets t LEFT JOIN pedidos_de_dados p ON p.ticket_id = t.id
          WHERE t.user_id = ? AND t.category = 'user' ORDER BY t.created_at`),
    ler(`SELECT m.id, m.ticket_id, m.tipo, m.texto, m.at FROM ticket_msgs m JOIN tickets t ON t.id = m.ticket_id
          WHERE t.user_id = ? AND t.category = 'user' AND m.tipo IN ('resposta', 'pessoa') ORDER BY m.at, m.rowid`),
    ler('SELECT id, ticket_id, msg_id, tipo, tamanho FROM pedido_capturas WHERE user_id = ? AND ticket_id IS NOT NULL ORDER BY created_at, rowid'),
  ]);
  const capturas = (pedido, msg) => {
    const delas = caps.filter((c) => c.ticket_id === pedido && (c.msg_id || null) === msg).map(({ id, tipo, tamanho }) => ({ id, tipo, tamanho }));
    return delas.length ? delas : undefined;
  };
  return pedidos.map((t) => {
    const mensagens = msgs.filter((m) => m.ticket_id === t.id)
      .map((m) => semVazios({ de: m.tipo === 'pessoa' ? 'pessoa' : 'equipa', texto: m.texto, quando: iso(m.at), capturas: capturas(t.id, m.id) }));
    // um pedido de antes do fio só tem a última resposta na linha dele
    if (t.reply && !mensagens.some((m) => m.de === 'equipa')) mensagens.unshift({ de: 'equipa', texto: t.reply, quando: iso(t.updated_at) });
    return semVazios({
      id: t.id, tipo: t.kind, assunto: t.subject, texto: t.body, contexto: t.context, estado: estadoParaAPessoa(t), criado: iso(t.created_at),
      atualizado: iso(t.updated_at), concluido: iso(t.concluded_at), direito: t.direito, prazo: iso(t.prazo_at), capturas: capturas(t.id, null), mensagens,
    });
  });
}

/* Os passos do rasto de uma conta, já em JSON. É a base que os escreve: com
   milhares deles, montar os objetos aqui gastava mais de 100 ms de processador,
   e o plano gratuito dá 10 por pedido. As colunas vazias saem (json_patch).
   Recebe: env; uid — a conta.
   Devolve: promessa de { texto — a lista, do mais antigo para o mais recente;
   cortou — true quando há mais do que PASSOS_DA_COPIA, e ficam os mais recentes }. */
async function passosDaCopia(env, uid) {
  const dela = 'FROM rasto_eventos e JOIN rasto_ids i ON i.pid = e.pid WHERE i.user_id = ?';
  const n = Number(((await env.DB.prepare('SELECT COUNT(*) AS n ' + dela).bind(uid).first()) || {}).n) || 0;
  const lotes = [];
  for (let de = Math.max(0, n - PASSOS_DA_COPIA); de < n; de += PASSOS_POR_TEXTO) {
    lotes.push(env.DB.prepare(
      `SELECT json_group_array(json(x)) AS texto FROM (
         SELECT json_patch('{}', json_object('quando', strftime('%Y-%m-%dT%H:%M:%fZ', e.at / 1000.0, 'unixepoch'), 'origem', e.origem, 'tipo', e.tipo,
                  'ecra', NULLIF(e.ecra, ''), 'janela', NULLIF(e.janela, ''), 'alvo', NULLIF(e.alvo, ''), 'x', e.x, 'y', e.y, 'vw', e.vw, 'vh', e.vh,
                  'sinal', NULLIF(e.sinal, ''))) AS x
           ${dela} ORDER BY e.at, e.id LIMIT ? OFFSET ?)`
    ).bind(uid, Math.min(PASSOS_POR_TEXTO, n - de), de));
  }
  const textos = (await Promise.all(lotes.map((l) => l.first()))).map((r) => r.texto.slice(1, -1));
  return { texto: '[' + textos.join(',\n') + ']', cortou: n > PASSOS_DA_COPIA };
}

/* O registo do que uma conta fez: as ações da auditoria (quotas, partilhas,
   cargos…) e, se ela aceitou o rasto, os passos na app e na montra. Uma ação
   diz sobre o quê só quando é uma coisa da própria pessoa (a conta, um imóvel
   ou um grupo que já estão nesta cópia, um pedido dela): os outros
   identificadores são contas de outras pessoas. O pormenor da ação também não
   vai, porque leva nomes e quotas de outros, e por isso diz-se quando o há.
   O que a equipa fez na conta não é dela e fica de fora.
   Recebe: env; uid — a conta; seus — o Set dos ids que são dela; marca — o
   texto que fica no lugar dos passos.
   Devolve: promessa de { registo: { acoes, passos, passosCortados? }, passos } —
   no registo os passos são uma marca, que quem chama troca pelo texto deles. */
async function registoDaCopia(env, uid, seus, marca) {
  const [acoes, passos] = await Promise.all([
    env.DB.prepare('SELECT at, acao, alvo, detalhe FROM audit_log WHERE quem = ? ORDER BY at, id').bind(uid).all(),
    passosDaCopia(env, uid),
  ]);
  const registo = Object.assign({
    acoes: (acoes.results || []).map((a) => semVazios({ quando: iso(a.at), acao: a.acao, sobre: seus.has(a.alvo) ? a.alvo : undefined, temPormenor: a.detalhe ? true : undefined })),
    passos: marca,
  }, passos.cortou && { passosCortados: true });
  return { registo, passos: passos.texto };
}

/* O texto da cópia de uma conta, com o cabeçalho que a reposição lê
   (web/cloud/nucleo.js:cabecalhoDaCopia). O que a app não tem (daConta) vai no
   cabeçalho, que a reposição deita fora: nenhuma versão da app o leva para a base.
   Recebe: env; conta — { id, email, name }; agora; lerEstado —
   rotas/estado.js:rotasEstado, que vem de quem chama: o estado.js importa o
   acesso.js, e o acesso.js este ficheiro.
   Devolve: promessa do JSON, em texto. Lança se o estado não se leu. */
export async function copiaDaConta(env, conta, agora, lerEstado) {
  const request = new Request('https://app.rendorium.com/api/state');
  // tudo: também o que é de um serviço desligado, que continua a ser da pessoa
  const r = await lerEstado({ env, request, path: '/api/state', method: 'GET', me: conta, tudo: true });
  if (!r || r.status !== 200) throw new Error('O estado da conta não se leu.');
  const st = soDaConta(await r.json());
  const servidorAte = [].concat(st.houses, st.records, st.userRecords).reduce((m, x) => Math.max(m, Number(x.updatedAt) || 0), 0);
  const pedidos = await pedidosDaCopia(env, conta.id);
  const seus = new Set([conta.id].concat(st.houses.map((h) => h.id), st.sharedGroups.map((g) => g.id), pedidos.map((p) => p.id)));
  const marca = crypto.randomUUID(), { registo, passos } = await registoDaCopia(env, conta.id, seus, marca);
  const copia = Object.assign({ feitaEm: new Date(agora).toISOString() }, servidorAte && { servidorAte }, { daConta: { pedidos, registo } });
  return JSON.stringify(Object.assign({ copia }, baseDoEstado(st)), null, 2).replace('"' + marca + '"', () => passos);
}

/* O fim do dia, em Lisboa, tantos dias depois: a data que se diz à pessoa vale
   até à meia-noite, como a dos pedidos (lib/pedidos-de-dados.js:prazoDoPedido).
   Recebe: ms; dias.
   Devolve: o último milissegundo desse dia, em ms. */
const fimDoDia = (ms, dias) => deLisboa((Math.floor(emLisboa(ms) / 86400000) + dias + 1) * 86400000) - 1;

/* Faz a cópia de uma conta e guarda-a, presa a um pedido dela. Cada pedido tem
   um só ficheiro, com a chave do pedido: uma cópia nova escreve por cima da
   anterior, e dois envios ao mesmo tempo nunca deixam um ficheiro sem linha. A
   linha entra antes do ficheiro, como nas capturas (lib/anexos-pedidos.js): uma
   paragem a meio deixa sempre uma linha que diz onde ele está, e a poda da
   noite apaga os dois.
   Recebe: env; conta — { id, email, name }; pedido — o id; agora;
   lerEstado (copiaDaConta).
   Devolve: promessa de { id, expira }. Lança se a conta ou o pedido mudaram. */
export async function guardarCopia(env, conta, pedido, agora, lerEstado) {
  const corpo = new TextEncoder().encode(await copiaDaConta(env, conta, agora, lerEstado));
  const id = crypto.randomUUID(), chave = prefixoDasCopias(conta.id) + pedido, expira = fimDoDia(agora, DIAS_DA_COPIA);
  const antes = await env.DB.prepare('SELECT id, tamanho, created_at, expira_at FROM copias_de_dados WHERE ticket_id = ?').bind(pedido).first();
  const linha = await env.DB.prepare(
    `INSERT INTO copias_de_dados (id, ticket_id, user_id, chave, tamanho, created_at, expira_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
      WHERE EXISTS (SELECT 1 FROM tickets t JOIN users u ON u.id = t.user_id AND u.deleted_at IS NULL
                     WHERE t.id = ?2 AND t.user_id = ?3 AND t.status <> 'concluido')
     ON CONFLICT (ticket_id) DO UPDATE SET id = excluded.id, tamanho = excluded.tamanho,
       created_at = excluded.created_at, expira_at = excluded.expira_at`
  ).bind(id, pedido, conta.id, chave, corpo.byteLength, agora, expira).run();
  if (!linha.meta || !(linha.meta.changes >= 1)) throw new Error('O pedido mudou entretanto: abre-o de novo.');
  try {
    await env.FILES.put(chave, corpo, { httpMetadata: { contentType: 'application/json' } });
  } catch (e) {
    // sem ficheiro novo, o pedido volta ao que anunciava: a cópia anterior, ou nenhuma
    await (antes
      ? env.DB.prepare('UPDATE copias_de_dados SET id = ?, tamanho = ?, created_at = ?, expira_at = ? WHERE id = ?').bind(antes.id, antes.tamanho, antes.created_at, antes.expira_at, id)
      : env.DB.prepare('DELETE FROM copias_de_dados WHERE id = ?').bind(id)).run();
    throw e;
  }
  // a conta apagou-se a meio: o ficheiro sai também
  if (!(await env.DB.prepare('SELECT 1 AS n FROM copias_de_dados WHERE ticket_id = ?').bind(pedido).first())) {
    await env.FILES.delete(chave);
    throw new Error('A conta foi apagada entretanto.');
  }
  return { id, expira };
}

/* A cópia de um pedido sai, com a linha e o ficheiro: quando a resposta que a
   anunciava não chegou a gravar-se.
   Recebe: env; id — a cópia.
   Devolve: promessa de nada. */
export async function largarCopia(env, id) {
  const r = await env.DB.prepare('SELECT chave FROM copias_de_dados WHERE id = ?').bind(id).first();
  if (!r) return;
  await env.FILES.delete(r.chave);
  await env.DB.prepare('DELETE FROM copias_de_dados WHERE id = ?').bind(id).run();
}

/* A cópia, para a dona da conta a descarregar.
   Recebe: env; uid — a conta com sessão; id — a cópia; agora.
   Devolve: promessa de { corpo (o ficheiro do R2), pedido, at }, ou null quando
   não existe, é de outra conta ou já passou dos 7 dias. */
export async function copiaParaDescarregar(env, uid, id, agora) {
  const r = await env.DB.prepare('SELECT chave, ticket_id, created_at FROM copias_de_dados WHERE id = ? AND user_id = ? AND expira_at > ?').bind(id, uid, agora).first();
  const f = r && await env.FILES.get(r.chave);
  return f ? { corpo: f.body, pedido: r.ticket_id, at: r.created_at } : null;
}

/* As linhas das cópias de uma conta que se apaga, para o lote de
   lib/acesso.js:purgarConta.
   Recebe: env; uid — a conta.
   Devolve: a instrução. */
export const apagarCopiasDaConta = (env, uid) => env.DB.prepare('DELETE FROM copias_de_dados WHERE user_id = ?').bind(uid);

/* Apaga do R2 todas as cópias de uma conta, pelo prefixo.
   Recebe: env; uid — a conta.
   Devolve: promessa que resolve quando saíram todas. */
export async function apagarCopiasDoR2(env, uid) {
  let cursor;
  do {
    const r = await env.FILES.list({ prefix: prefixoDasCopias(uid), cursor });
    if (r.objects.length) await env.FILES.delete(r.objects.map((o) => o.key));
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
}

/* A poda da noite (index.js:scheduled): as cópias que passaram dos 7 dias, e as
   de um pedido ou de uma conta que já não existem. O ficheiro sai antes da
   linha: se o R2 falhar, a linha fica para a noite seguinte. Nunca lança.
   Recebe: env; agora.
   Devolve: promessa de { ok, apagadas }. */
export async function podarCopias(env, agora) {
  try {
    const rows = (await env.DB.prepare(
      `SELECT id, chave FROM copias_de_dados c
        WHERE expira_at <= ? OR NOT EXISTS (SELECT 1 FROM tickets t WHERE t.id = c.ticket_id)
           OR NOT EXISTS (SELECT 1 FROM users u WHERE u.id = c.user_id AND u.deleted_at IS NULL) LIMIT ?`
    ).bind(agora, PODA_DE_CADA_VEZ).all()).results || [];
    if (!rows.length) return { ok: true, apagadas: 0 };
    await env.FILES.delete(rows.map((r) => r.chave));
    await env.DB.prepare('DELETE FROM copias_de_dados WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(rows.map((r) => r.id))).run();
    return { ok: true, apagadas: rows.length };
  } catch (e) {
    registarErro('cópias dos dados: a poda falhou', e);
    return { ok: false, apagadas: 0 };
  }
}
