// Casas, quotas, registos de cada casa e dados globais do utilizador — e a
// passagem do controlo de casas a um comproprietário (rotasTransferencias).
import { json, err, body, now, badId, idsDeCasas } from '../lib/http.js';
import { rateLimit } from '../lib/limites.js';
import {
  participantsOf, acessoACasa, redistribuirQuotas, avisoDeSaida,
  gravarCasa, comCasaFresca, casaMudou, FRASE_CASA_MUDOU,
  convitesSemCasa, SAIU_DA_CASA, anexosAoDono,
  aplicarQuotas, escolhaDosMovimentos, MOVIMENTOS_ANTIGOS, acertarQuotas, validarFora, diaValido, diaEmLisboa, estadoDasQuotas, fecharQuotasHoje,
  DESDE_SEMPRE, fracoesDasQuotas, quotasIguais,
} from '../lib/acesso.js';
import { normalizarPerms } from '../lib/permissoes.js';
import { servicosDesligados, casaDesligada, colabDesligado, FRASE_DESLIGADO } from '../lib/servicos.js';
import { prepararEscritas, aplicarOp } from '../lib/escritas.js';
import { auditar } from '../lib/auditoria.js';
import { registarErro } from '../lib/relatos.js';

// A frase do travão das escritas — a mesma do /api/sync, que gasta o mesmo contador.
const FRASE_RITMO = 'Demasiadas gravações seguidas. Espera um pouco — os dados não se perdem.';

// A identidade com que um utilizador da app assina a auditoria.
// Recebe: me — o utilizador com sessão.
// Devolve: o objeto que auditar() espera ({ discordId, nome, papeis }).
function quemSou(me) {
  return { discordId: me.id, nome: me.name || '', papeis: ['utilizador'] };
}

// As linhas de colaborador de quem sai que deixam de ter casas desse dono
// (a pessoa deixou de colaborar com ele de todo). A mesma limpeza das
// rotas de colaboradores.js.
// Recebe: env — o ambiente do worker; userId — quem sai; ownerId — o dono.
// Devolve: a instrução preparada, para o lote.
function colabOrfaos(env, userId, ownerId) {
  return env.DB.prepare(
    `DELETE FROM collaborators WHERE user_id = ? AND owner_id = ?
      AND id NOT IN (SELECT collaborator_id FROM collaborator_houses)`
  ).bind(userId, ownerId);
}

// O cargo de quem sai nesta casa, em todas as linhas de colaborador dele com
// este dono (um cargo por casa, mas uma linha por cargo).
// Recebe: env — o ambiente do worker; houseId — a casa; userId — quem sai;
// ownerId — o dono.
// Devolve: a instrução preparada, para o lote.
function semCargoNaCasa(env, houseId, userId, ownerId) {
  return env.DB.prepare(
    `DELETE FROM collaborator_houses WHERE house_id = ?
      AND collaborator_id IN (SELECT id FROM collaborators WHERE user_id = ? AND owner_id = ?)`
  ).bind(houseId, userId, ownerId);
}

/* Um colaborador sai de UMA casa: o cargo dele nela desaparece (de qualquer
   linha de colaborador sua com este dono), as linhas que fiquem sem casas
   saem, e o dono recebe um aviso 'colab.sair'. Os anexos que carregou para
   a casa passam ao dono (acesso.js:anexosAoDono). As outras casas do mesmo
   dono ficam como estavam. Tudo num lote; a auditoria depois.
   Recebe: env — o ambiente do worker; me — quem sai (da sessão); houseId —
   a casa; ownerId — o dono; houseName — o nome, lido antes de escrever.
   Devolve: promessa da Response { ok, como: 'colaborador' }. */
async function sairComoColaborador(env, me, houseId, ownerId, houseName) {
  const t = now();
  await env.DB.batch([
    semCargoNaCasa(env, houseId, me.id, ownerId),
    colabOrfaos(env, me.id, ownerId),
    avisoDeSaida(env, ownerId, 'colab.sair', houseId, houseName, me, t),
    // os anexos que deixou na casa passam ao dono (acesso.js:anexosAoDono)
    anexosAoDono(env, [houseId]),
  ]);
  await auditar(env, quemSou(me), 'colab.sair', ownerId, houseId);
  return json({ ok: true, como: 'colaborador' });
}

/* Um comproprietário que não criou a casa sai dela, por todos os caminhos
   ao mesmo tempo, num lote só: as partilhas que lhe dão a casa nas ligações
   em que está (as que ele dá a outros, herdadas de quando a controlava,
   ficam); a saída em house_exits se a casa lhe chega por um grupo (continua
   no grupo, e as outras casas do grupo continuam dele); um cargo que tivesse
   nela por baixo (sem isto, a precedência devolvia-lhe a casa como
   colaborador); e um pedido pendente para ele passar a controlá-la, que cai
   (já não é comproprietário). Um pedido para outro passar a controlá-la que
   só esperava pelo sim dele passa logo a seguir (passarSeTodosAceitaram). A quota dele vai para os que ficam, na proporção das deles
   (redistribuirQuotas), ownerIds fica com os que ficam, a proposta pendente
   apaga-se (já não bate com os participantes), e cada um dos que ficam
   recebe um aviso 'casa.sair'. Os anexos que carregou para a casa passam ao
   dono (acesso.js:anexosAoDono). Os saldos seguem as quotas novas; o IRS
   segue-as a partir de hoje — as de antes vão para o quotasHist da casa até
   ontem (acesso.js:fecharQuotasHoje), e a Declaração de cada um continua
   com elas nos dias em que valiam (D29).
   Uma casa com o JSON estragado não se reescreve (perdia-se o resto dela):
   a pessoa sai na mesma, e as quotas ficam por acertar numa proposta.
   Duas saídas ao mesmo tempo (ou uma gravação da ficha a meio) não se
   esmagam: a casa grava-se por cima da revisão lida (acesso.js:gravarCasa),
   e quem chegar em segundo relê tudo — os participantes e as quotas já sem
   o primeiro — e refaz as contas (acesso.js:comCasaFresca).
   Recebe: env — o ambiente do worker; me — quem sai (da sessão); houseId —
   a casa; ownerId — o criador.
   Devolve: promessa da Response { ok, como: 'comproprietario', ownerShares },
   ou o 409 de FRASE_CASA_MUDOU à terceira recusa seguida. */
async function sairComoComproprietario(env, me, houseId, ownerId) {
  let r;
  try { r = await comCasaFresca(() => sairDaCasaUmaVez(env, me, houseId, ownerId)); }
  catch (e) { if (casaMudou(e)) return err(409, FRASE_CASA_MUDOU); throw e; }
  await auditar(env, quemSou(me), 'casa.sair', houseId,
    ownerId + (r.porGrupo ? ' · grupo' : '') + ' · ' + (r.quotas ? JSON.stringify(r.quotas) : 'partes iguais'));
  // um pedido para transferir o controlo desta casa que só esperava por mim passa já
  await passarSeTodosAceitaram(env, [houseId]);
  return json({ ok: true, como: 'comproprietario', ownerShares: r.quotas });
}

/* Uma passagem da saída do comproprietário (sairComoComproprietario, que a
   repete quando outra escrita mudou a casa): lê a casa e os participantes,
   conta as quotas e grava tudo num lote.
   Recebe: env, me, houseId, ownerId — os de sairComoComproprietario.
   Devolve: promessa de { quotas, porGrupo } — o ownerShares novo (ou null)
   e se a casa chegava por um grupo. */
async function sairDaCasaUmaVez(env, me, houseId, ownerId) {
  // o nome e as quotas leem-se ANTES de qualquer escrita: o aviso leva o nome
  const casa = await lerCasa(env, houseId);
  const parts = (await participantsOf(env, houseId)) || [ownerId];
  const ficam = parts.filter((u) => u !== me.id);
  const porGrupo = await env.DB.prepare(
    `SELECT 1 AS um FROM shared_group_houses gh
       JOIN shared_groups g ON g.id = gh.group_id AND g.deleted = 0
       JOIN shared_group_members m ON m.group_id = gh.group_id
      WHERE gh.house_id = ? AND m.user_id = ? LIMIT 1`
  ).bind(houseId, me.id).first();
  const data = casa.data;
  const quotas = data ? redistribuirQuotas(data.ownerShares, me.id, ficam) : null;
  if (data) {
    const antes = estadoDasQuotas(data, parts);
    if (quotas) data.ownerShares = quotas; else delete data.ownerShares;
    data.ownerIds = ficam;
    // o período que acaba ontem leva o meu nome: o aviso da Declaração de
    // quem fica diz quem saiu, mesmo quando já não estou nas fichas dele (N021)
    fecharQuotasHoje(data, antes, ficam, undefined, { [me.id]: me.name || '' });
  }
  const t = now();
  const stmts = [
    // só as partilhas que ME dão a casa (owner_id <> eu): uma que eu dou a
    // outro nesta casa — herdada de quando a controlava e transferi o controlo
    // (partilhasDoNovoCriador) — continua a dar-lha
    env.DB.prepare(
      `DELETE FROM shares WHERE house_id = ?1 AND owner_id <> ?2
         AND connection_id IN (SELECT id FROM connections WHERE requester_id = ?2 OR target_id = ?2)`
    ).bind(houseId, me.id),
    // um pedido para eu passar a controlar esta casa já não vale: deixo de ser comproprietário
    env.DB.prepare(
      "UPDATE house_transfers SET status = 'cancelled', decided_at = ? WHERE house_id = ? AND to_user = ? AND status = 'pending'"
    ).bind(t, houseId, me.id),
  ];
  if (porGrupo) {
    stmts.push(env.DB.prepare('INSERT OR REPLACE INTO house_exits (house_id, user_id, created_at) VALUES (?, ?, ?)')
      .bind(houseId, me.id, t));
  }
  stmts.push(
    semCargoNaCasa(env, houseId, me.id, ownerId),
    colabOrfaos(env, me.id, ownerId),
    env.DB.prepare('DELETE FROM share_proposals WHERE house_id = ?').bind(houseId),
  );
  // a casa primeiro: se outra escrita a mudou, a recusa desfaz o lote inteiro
  if (data) stmts.unshift(gravarCasa(env, houseId, casa.rev, { data: JSON.stringify(data) }, t));
  ficam.forEach((u) => stmts.push(avisoDeSaida(env, u, 'casa.sair', houseId, casa.name, me, t)));
  // no fim do lote, com as partilhas e o cargo já fora: os anexos que
  // carreguei para a casa passam ao dono dela (acesso.js:anexosAoDono)
  stmts.push(anexosAoDono(env, [houseId]));
  await env.DB.batch(stmts);
  return { quotas, porGrupo: !!porGrupo };
}

/* O corpo de uma proposta de divisão, validado: { shares, fora?, desde? }.
   - shares: as percentagens entre as contas (só participantes), acertadas a
     somar 100 (acesso.js:acertarQuotas, D93). Com um dono só pode faltar, e
     é { eu: 100 }.
   - fora (opcional, D08): os comproprietários sem conta [{id?, nome, quota}]
     em % da casa inteira, [] para «não há outros», null para «por
     confirmar»; sem ele, ficam os que a casa tem (acesso.js:validarFora).
   - desde (opcional, D29): 'AAAA-MM-DD', o primeiro dia das quotas novas,
     hoje ou antes (em Lisboa); 'sempre' (acesso.js:DESDE_SEMPRE — «já era
     assim»: valem também para trás, e quem entrou na app já era dono,
     N018/N019); sem ele, o dia em que a proposta se aplica (e os de fora por
     confirmar passam a confirmados também para trás: acesso.js:aplicarQuotas).
   - movimentos (opcional, KAN-580): o que acontece aos movimentos de antes
     desse dia divididos por quotas (acesso.js:MOVIMENTOS_ANTIGOS); sem ele
     contam pelas quotas de hoje. Com 'sempre' não os há, e não conta.
   Recebe: b — o corpo lido; parts — os participantes; eu — quem propõe.
   Devolve: { quotas, fora, desde, movimentos } (fora undefined sem mudança,
   desde null sem data, movimentos null sem escolha) ou { erro } com a frase do 400. */
function propostaDoCorpo(b, parts, eu) {
  if (!b || typeof b !== 'object') return { erro: 'Corpo inválido — envia { shares: { utilizador: percentagem } }.' };
  let shares = b.shares && typeof b.shares === 'object' && !Array.isArray(b.shares) ? b.shares : null;
  if (!shares && b.shares === undefined && parts.length < 2) shares = { [eu]: 100 };
  if (!shares) return { erro: 'Corpo inválido — envia { shares: { utilizador: percentagem } }.' };
  const keys = Object.keys(shares);
  if (!keys.length || keys.some((k) => !parts.includes(k))) {
    return { erro: 'A divisão só pode incluir os comproprietários da casa.' };
  }
  const q = acertarQuotas(shares);
  if (q.erro) return q;
  let fora;
  if (b.fora !== undefined) {
    const f = validarFora(b.fora, () => crypto.randomUUID());
    if (f.erro) return f;
    fora = f.fora;
  }
  let desde = null;
  if (b.desde === DESDE_SEMPRE) desde = DESDE_SEMPRE;
  else if (b.desde !== undefined && b.desde !== null && b.desde !== '') {
    desde = diaValido(b.desde);
    if (!desde) return { erro: 'A data em que as quotas mudam não é válida.' };
    if (desde > diaEmLisboa()) return { erro: 'A data em que as quotas mudam não pode ser depois de hoje.' };
  }
  let movimentos = null;
  if (b.movimentos !== undefined && b.movimentos !== null && b.movimentos !== '') {
    if (!MOVIMENTOS_ANTIGOS.includes(b.movimentos)) return { erro: 'A escolha para os movimentos antigos não é válida.' };
    if (desde !== DESDE_SEMPRE) movimentos = b.movimentos;
  }
  return { quotas: q.quotas, fora, desde, movimentos };
}

/* Uma passagem do «aplica-se já» de uma casa com um dono só (a rota
   repete-a quando outra escrita passou à frente): lê a casa, aplica as
   quotas com o período que acaba (acesso.js:aplicarQuotas) e grava por cima
   da revisão lida. Uma proposta pendente de quando havia mais donos cai.
   Recebe: env — o ambiente do worker; houseId — a casa; parts — os
   participantes (um só); p — a proposta validada (propostaDoCorpo).
   Devolve: promessa de null, ou da frase do 409 quando a casa não se lê. */
async function quotasDeUmDonoUmaVez(env, houseId, parts, p) {
  const casa = await lerCasa(env, houseId);
  // uma casa com o JSON estragado não se reescreve (perdia-se o resto dela)
  if (!casa.data) return 'Este imóvel está ilegível — as quotas não se podem gravar.';
  aplicarQuotas(casa.data, parts, p.quotas, p.fora, p.desde);
  await env.DB.batch([
    gravarCasa(env, houseId, casa.rev, { data: JSON.stringify(casa.data) }, now()),
    env.DB.prepare('DELETE FROM share_proposals WHERE house_id = ?').bind(houseId),
  ]);
  return null;
}

/* A proposta deixa as quotas de hoje como estão? As mesmas frações da casa
   para cada conta (fracoesDasQuotas: 50/50 escrito e as partes iguais sem
   nada escrito são o mesmo), com a folga do arredondamento que o
   acertarQuotas aceita (0,05 pontos: 49,99/50,01 é 50/50), e os de fora
   iguais, ou não trazidos (acesso.js:quotasIguais: «por confirmar» e «não
   há outros» contam como iguais). É o «50/50 → 50/50» que a partilha de
   uma casa a meias mandava ao outro confirmar (KAN-127-7). A que põe os
   movimentos antigos como antes de alguém entrar muda o que cada um deve, e
   vai a confirmar mesmo com a divisão igual (KAN-580).
   Recebe: data — o JSON da casa; parts — os participantes; p — a proposta
   validada (propostaDoCorpo).
   Devolve: true quando não muda nada hoje. */
export function propostaSemMudanca(data, parts, p) {
  if (escolhaDosMovimentos(data, parts, p.movimentos) === 'entrada') return false;
  const antes = estadoDasQuotas(data, parts);
  const fa = fracoesDasQuotas(parts, antes.ownerShares), fb = fracoesDasQuotas(parts, p.quotas);
  if (parts.some((u) => Math.abs((fa[u] || 0) - (fb[u] || 0)) > 0.0005)) return false;
  return p.fora === undefined || quotasIguais({ fora: antes.fora }, { fora: p.fora });
}

/* Uma passagem da proposta igual à divisão de hoje (a rota repete-a quando
   outra escrita passou à frente). Quotas iguais não são uma mudança: não há
   nada para os outros confirmarem nem para o cartão do imóvel mostrar
   (KAN-127-7, a decisão do Martinho). O que a proposta ainda diz aplica-se
   já, com as percentagens de hoje (não as escritas, que podem trazer o
   arredondamento): desde quando quem entrou é dono (o desde — 'sempre' tira
   o período que a entrada fechou, um dia encurta-o) e os de fora
   confirmados (null → []), como o aceitar faria (acesso.js:aplicarQuotas).
   Sem desde e sem fora, a casa não se reescreve. Uma proposta pendente
   da casa cai, como com qualquer proposta nova (o ON CONFLICT da rota).
   Recebe: env — o ambiente do worker; houseId — a casa; parts — os
   participantes; p — a proposta validada (propostaSemMudanca).
   Devolve: promessa de true quando era igual (e ficou tratada), false
   quando muda alguma coisa (ou a casa não se lê) e vai a confirmar. */
async function propostaIgualUmaVez(env, houseId, parts, p) {
  const casa = await lerCasa(env, houseId);
  if (!casa.data || !propostaSemMudanca(casa.data, parts, p)) return false;
  const apagar = env.DB.prepare('DELETE FROM share_proposals WHERE house_id = ?').bind(houseId);
  if (!p.desde && p.fora === undefined) { await apagar.run(); return true; }
  aplicarQuotas(casa.data, parts, estadoDasQuotas(casa.data, parts).ownerShares, p.fora, p.desde);
  await env.DB.batch([gravarCasa(env, houseId, casa.rev, { data: JSON.stringify(casa.data) }, now()), apagar]);
  return true;
}

/* O SQL que grava uma proposta, no lugar da que lá estivesse.
   Recebe: cols — os nomes das colunas (texto nosso, nunca do pedido), pela
   ordem dos valores a dar ao bind() depois do id da casa.
   Devolve: o SQL (texto). */
function sqlGravarProposta(cols) {
  return `INSERT INTO share_proposals (house_id, ${cols.join(', ')}) VALUES (?${', ?'.repeat(cols.length)})
     ON CONFLICT (house_id) DO UPDATE SET ${cols.map((c) => c + ' = excluded.' + c).join(', ')}`;
}

/* Guarda a proposta de uma casa, no lugar da que lá estivesse, com o sim de
   quem a fez. Numa base ainda sem a coluna movimentos (a migração 0048 por
   aplicar) grava-se sem ela; se a proposta traz a escolha, não se grava: os
   movimentos antigos mudavam contra o que a pessoa escolheu.
   Recebe: env — o ambiente do worker; houseId — a casa; eu — quem propõe; p —
   a proposta validada (propostaDoCorpo).
   Devolve: promessa de true quando ficou guardada, false quando não pôde. */
async function guardarProposta(env, houseId, eu, p) {
  const gravar = (cols, vals) => env.DB.prepare(sqlGravarProposta(cols)).bind(houseId, ...vals).run();
  const cols = ['proposed_by', 'shares', 'approvals', 'created_at', 'fora', 'desde'];
  const vals = [eu, JSON.stringify(p.quotas), JSON.stringify([eu]), now(), p.fora === undefined ? null : JSON.stringify(p.fora), p.desde];
  try { await gravar([...cols, 'movimentos'], [...vals, p.movimentos]); }
  catch (e) {
    if (!/no column named movimentos|no such column/i.test(String((e && e.message) || e))) throw e;
    if (p.movimentos) return false;
    await gravar(cols, vals);
  }
  return true;
}

/* Uma passagem do aceitar de uma proposta de divisão (a rota repete-a
   quando outra escrita passou à frente): relê a proposta e os participantes,
   junta a minha aprovação e, com todos, aplica as quotas à casa. Duas
   aprovações ao mesmo tempo não se perdem: a aprovação só se grava se a
   proposta ainda estiver como se leu, e a casa por cima da revisão lida
   (acesso.js:gravarCasa) — senão, a recusa 'casa-mudou' faz repetir.
   Ao aplicar, as quotas novas valem a partir do desde da proposta (o dia em
   que se aplicam, se não o tiver; também para trás, com 'sempre'), os de
   fora mudam se a proposta os trouxer,
   e o estado de antes vai para o quotasHist até à véspera, com a escolha dos
   movimentos antigos que a proposta trouxer
   (acesso.js:aplicarQuotas).
   Recebe: env — o ambiente do worker; me — quem aprova (da sessão);
   houseId — a casa.
   Devolve: promessa da Response { ok, applied }, o 404 sem proposta ou o
   409 de uma proposta ilegível. */
async function aceitarPropostaUmaVez(env, me, houseId) {
  const parts = (await participantsOf(env, houseId)) || [];
  const row = await env.DB.prepare('SELECT * FROM share_proposals WHERE house_id = ?').bind(houseId).first();
  if (!row) return err(404, 'Não há nenhuma proposta pendente para esta casa.');
  // uma proposta com JSON estragado não se aplica nem derruba a rota: pede-se outra
  let aprovadas = null, quotas = null, fora;
  try {
    aprovadas = JSON.parse(row.approvals);
    quotas = JSON.parse(row.shares);
    fora = row.fora == null ? undefined : JSON.parse(row.fora);
  } catch (e) { quotas = null; }
  if (!Array.isArray(aprovadas) || !quotas || typeof quotas !== 'object'
    || (fora !== undefined && fora !== null && !Array.isArray(fora))) {
    return err(409, 'Esta proposta está ilegível — faz uma nova.');
  }
  const approvals = new Set(aprovadas);
  approvals.add(me.id);
  if (parts.every((u) => approvals.has(u))) {
    const casa = await lerCasa(env, houseId);
    const data = casa.data || {};
    aplicarQuotas(data, parts, quotas, fora, row.desde === DESDE_SEMPRE ? DESDE_SEMPRE : diaValido(row.desde) || null, row.movimentos);
    await env.DB.batch([
      gravarCasa(env, houseId, casa.rev, { data: JSON.stringify(data) }, now()),
      env.DB.prepare('DELETE FROM share_proposals WHERE house_id = ? AND created_at = ?').bind(houseId, row.created_at),
    ]);
    return json({ ok: true, applied: true });
  }
  const r = await env.DB.prepare(
    'UPDATE share_proposals SET approvals = ? WHERE house_id = ? AND approvals = ? AND created_at = ?'
  ).bind(JSON.stringify([...approvals]), houseId, row.approvals, row.created_at).run();
  // outra aprovação (ou outra proposta) chegou entre ler e gravar: relê
  if (!r.meta || !r.meta.changes) throw new Error('casa-mudou: a proposta mudou entretanto');
  return json({ ok: true, applied: false });
}

/* Os dados de uma casa, para quem vai escrever por cima deles: o JSON lido
   (null quando não se lê ou não é um objeto), o nome e a revisão.
   Recebe: env — o ambiente do worker; houseId — a casa.
   Devolve: promessa de { data, name, rev }. */
async function lerCasa(env, houseId) {
  const row = await env.DB.prepare('SELECT data, rev FROM houses WHERE id = ?').bind(houseId).first();
  let data = null;
  try { data = JSON.parse(row.data); } catch (e) {}
  const legivel = !!data && typeof data === 'object' && !Array.isArray(data);
  return { data: legivel ? data : null, name: legivel ? String(data.name || '') : '', rev: row ? row.rev : '' };
}

// A operação do /api/sync que uma rota REST de escrita é, ou nada.
// Recebe: seg — os segmentos do caminho; method — o método HTTP.
// Devolve: { op, scope, houseId?, kind?, id? } ou null quando a rota não é
// uma escrita (as propostas, por exemplo).
function operacaoREST(seg, method) {
  const op = method === 'PUT' ? 'put' : method === 'DELETE' ? 'del' : null;
  if (!op) return null;
  if (seg[1] === 'houses' && seg.length === 3) return { op, scope: 'house', houseId: seg[2] };
  if (seg[1] === 'houses' && seg[3] === 'records' && seg.length === 6) {
    return { op, scope: 'record', houseId: seg[2], kind: seg[4], id: seg[5] };
  }
  if (seg[1] === 'user-records' && seg.length === 4) return { op, scope: 'user', kind: seg[2], id: seg[3] };
  return null;
}

// O resultado de aplicarOp em resposta REST, com as frases que estas rotas
// sempre deram quando a operação não traz uma.
// Recebe: op — a operação; r — o resultado de aplicarOp.
// Devolve: a Response.
function respostaREST(op, r) {
  if (r.ok && r.gone) return op.scope === 'house' ? err(404, 'Casa não encontrada.') : json({ ok: true, gone: true });
  if (r.ok) return json({ ok: true });
  if (r.error) return err(r.status, r.error);
  if (r.status === 400) return err(400, 'Corpo inválido.');
  if (r.status === 413) return err(413, 'Registo demasiado grande.');
  return err(r.status, op.scope === 'house' && op.op === 'del' ? 'Só o dono pode apagar a casa.' : 'Sem acesso a esta casa.');
}

/* Rotas das casas e do que vive dentro delas: criar/atualizar e apagar uma
   casa, propor e confirmar a divisão de quotas entre comproprietários (com a
   data em que mudam e os comproprietários sem conta), e os
   put/del de registos da casa e de dados globais do utilizador. Cada escrita
   é uma operação do /api/sync (operacaoREST), escrita pela mesma aplicarOp
   (lib/escritas.js) e travada pelo mesmo contador: o serviço desligado, o
   acesso com o grau, a fusão do colaborador e a regra dos anexos são os do
   sync, sem cópia. As quotas vivem só aqui, e sem Imóveis nesta conta
   (lib/servicos.js) são 403 com a frase do serviço. E sair de uma casa que
   não criei (DELETE …/participacao): o colaborador perde o cargo nela, o
   comproprietário a compropriedade, com a quota dividida pelos que ficam.
   Escreve na D1.
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   method, seg e o utilizador em c.me).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o encaminhador tentar a seguinte. */
export async function rotasCasas(c) {
  const { env, request, method, seg, me } = c;

  // só os caminhos deste ficheiro
  if (seg[1] !== 'houses' && seg[1] !== 'user-records') return;

  // ---- Escritas: a casa, os registos dela, os dados globais ---------------

  const op = operacaoREST(seg, method);
  if (op) {
    if ([op.houseId, op.kind, op.id].some((v) => v !== undefined && badId(v))) {
      return err(400, 'Identificador inválido.');
    }
    if (!(await rateLimit(env, 'w:' + me.id, 60, 900))) return err(429, FRASE_RITMO);
    if (op.op === 'put') {
      const b = await body(request);
      if (!b) return err(400, 'Corpo inválido.');
      op.data = b.data;
      // a base que o cliente leu, como no /api/sync: a casa e os registos
      // fundem com ela (escritas.js:escreverCasa, escritas.js:gravarRegisto)
      if (b.base !== undefined) op.base = b.base;
    }
    return respostaREST(op, await aplicarOp(await prepararEscritas(env, me), op));
  }

  // ---- Sair de uma casa que não criei (DELETE …/participacao) -------------
  // Apagar da minha lista um imóvel de outra pessoa é sair dele: perco as
  // permissões nessa casa (e só nessa), e quem fica é avisado. O criador
  // não sai (apaga a casa); quem não tem acesso leva o 404 de uma casa que
  // não existe. Sem Imóveis nesta conta é o 403 das quotas; o colaborador
  // sem Colaboradores, o 403 das outras escritas desse serviço.

  if (seg[1] === 'houses' && seg.length === 4 && seg[3] === 'participacao' && method === 'DELETE') {
    const houseId = seg[2];
    if (badId(houseId)) return err(400, 'Identificador inválido.');
    if (!(await rateLimit(env, 'w:' + me.id, 60, 900))) return err(429, FRASE_RITMO);
    const desligados = await servicosDesligados(env, me.id);
    if (casaDesligada(desligados)) return err(403, FRASE_DESLIGADO('properties'));
    const acesso = await acessoACasa(env, me.id, houseId);
    if (!acesso.ok) return err(404, 'Casa não encontrada.');
    if (acesso.owner) return err(400, 'Criaste este imóvel: para o removeres da tua lista, apaga-o.');
    if (acesso.collab && colabDesligado(desligados)) return err(403, FRASE_DESLIGADO('colaboradores'));
    if (acesso.coowner) return sairComoComproprietario(env, me, houseId, acesso.ownerId);
    // o colaborador não mexe na casa: só o nome, para o aviso
    return sairComoColaborador(env, me, houseId, acesso.ownerId, (await lerCasa(env, houseId)).name);
  }

  // ---- Divisão de percentagens (com confirmação dos comproprietários) -----

  if (seg[1] === 'houses' && seg[3] === 'proposal' && method === 'POST') {
    const houseId = seg[2];
    // as quotas são da casa: sem Imóveis não se propõe, aceita nem recusa
    if (casaDesligada(await servicosDesligados(env, me.id))) return err(403, FRASE_DESLIGADO('properties'));
    const parts = await participantsOf(env, houseId);
    if (!parts || !parts.includes(me.id)) return err(403, 'Sem acesso a esta casa.');

    if (seg.length === 4) {
      const p = propostaDoCorpo(await body(request), parts, me.id);
      if (p.erro) return err(400, p.erro);
      // um dono só (o «Só eu», ou a quota dos de fora — D08): não há a quem
      // pedir o sim, aplica-se já
      if (parts.length < 2) {
        let erro;
        try { erro = await comCasaFresca(() => quotasDeUmDonoUmaVez(env, houseId, parts, p)); }
        catch (e) { if (casaMudou(e)) return err(409, FRASE_CASA_MUDOU); throw e; }
        if (erro) return err(409, erro);
        return json({ ok: true, applied: true }, 201);
      }
      // a divisão de hoje (o 50/50 → 50/50 de uma partilha a meias): não há
      // nada a confirmar — o desde e os de fora aplicam-se já (KAN-127-7)
      let igual;
      try { igual = await comCasaFresca(() => propostaIgualUmaVez(env, houseId, parts, p)); }
      catch (e) { if (casaMudou(e)) return err(409, FRASE_CASA_MUDOU); throw e; }
      // propor é um gesto na casa: o dono passa a ver o perfil de quem propôs,
      // também depois de a proposta sair da base (rotas/estado.js:perfisQueVejo, KAN-463)
      if (igual) {
        await auditar(env, quemSou(me), 'quotas.propor', houseId, JSON.stringify(p.quotas));
        return json({ ok: true, applied: true, igual: true }, 201);
      }
      if (!(await guardarProposta(env, houseId, me.id, p))) return err(409, 'A app está a ser atualizada. Tenta outra vez daqui a pouco.');
      await auditar(env, quemSou(me), 'quotas.propor', houseId, JSON.stringify(p.quotas));
      return json({ ok: true, applied: false }, 201);
    }

    const row = await env.DB.prepare('SELECT * FROM share_proposals WHERE house_id = ?')
      .bind(houseId)
      .first();
    if (!row) return err(404, 'Não há nenhuma proposta pendente para esta casa.');

    if (seg[4] === 'accept' && seg.length === 5) {
      let r;
      try { r = await comCasaFresca(() => aceitarPropostaUmaVez(env, me, houseId)); }
      catch (e) { if (casaMudou(e)) return err(409, FRASE_CASA_MUDOU); throw e; }
      // aprovar é um gesto na casa: fica no rasto, que o estado lê depois de a
      // proposta aplicada sair da base (rotas/estado.js:perfisQueVejo, KAN-463)
      if (r.status === 200) await auditar(env, quemSou(me), 'quotas.aprovar', houseId, row.shares);
      return r;
    }

    if (seg[4] === 'reject' && seg.length === 5) {
      await env.DB.prepare('DELETE FROM share_proposals WHERE house_id = ?').bind(houseId).run();
      // os outros donos leem no sino que a proposta caiu (lib/notificacoes.js)
      await auditar(env, quemSou(me), 'quotas.recusar', houseId, null);
      return json({ ok: true });
    }
  }
}

/* ===================== Transferir o controlo de uma casa =====================
   O criador de uma ou várias casas pede para transferir o controlo delas a um
   comproprietário (migração 0021, house_transfers: uma linha por casa, o
   lote junta as do mesmo pedido). A casa continua a ser de todos, e por isso
   todos os comproprietários dela aceitam (migração 0022, approvals): os
   participantes de agora menos quem pediu — quem recebe incluído, quem
   entrou depois do pedido também, quem saiu já não. Cada casa passa quando
   todos os DELA aceitarem; uma recusa faz cair essa casa; até lá, quem
   pediu cancela. Passar muda só quem a controla na app (houses.owner_id) e
   o que for preciso para que os participantes, as quotas, os grupos, os
   anexos e o acesso de cada um fiquem iguais — quem pediu passa a
   comproprietário, quem recebe a criador. Quem aceita e lhe chega por uma
   partilha sem estar ligado a quem recebe fica ligado a ele ao aceitar (a
   decisão do Martinho, 2026-10-26). As colunas ficar e shares da 0021 ficam
   sem uso (grava-se ficar = 0 e shares = NULL). */

const FRASE_SO_CRIADOR = 'Só quem criou o imóvel o pode transferir.';
const FRASE_CASA = 'Casa não encontrada.';
const FRASE_JA_PENDENTE = 'Este imóvel já tem uma transferência pendente.';
const FRASE_NAO_COMPROPRIETARIO = 'Só podes passar o imóvel a um comproprietário dele.';
const FRASE_NAO_PENDENTE = 'Esta transferência já não está pendente.';
const FRASE_CORPO_TRANSF = 'Corpo inválido — envia { houseIds: [...], toUserId }.';
const FRASE_JA_NAO_E_DONO = 'Quem pediu já não é o dono deste imóvel.';
const FRASE_JA_NAO_COMPROPRIETARIO = 'Já não és parte da compropriedade deste imóvel.';
const FRASE_QUEM_RECEBE_SAIU = 'Quem ia receber já não é comproprietário deste imóvel.';
const FRASE_SEM_CAMINHO = 'Não foi possível manter quem pediu como comproprietário deste imóvel.';
const FRASE_FALHOU = 'Não foi possível aceitar este imóvel. Tenta outra vez.';

// As casas de que um utilizador (?1) é comproprietário sem as ter criado:
// por uma partilha numa ligação aceite, ou por um grupo partilhado vivo de
// que não saiu (a mesma pergunta de acesso.js:COMPROPRIETARIO_SQL, em lista).
const CASAS_EM_QUE_ESTOU = `
  SELECT s.house_id FROM shares s
    JOIN connections c ON c.id = s.connection_id
   WHERE c.status = 'accepted' AND (c.requester_id = ?1 OR c.target_id = ?1) AND s.owner_id <> ?1
  UNION
  SELECT gh.house_id FROM shared_group_houses gh
    JOIN shared_groups g ON g.id = gh.group_id AND g.deleted = 0
    JOIN shared_group_members m ON m.group_id = gh.group_id
   WHERE m.user_id = ?1 AND ${SAIU_DA_CASA}`;

// Se um erro é a recusa do trigger house_transfers_decidida: a linha já não
// estava pendente (outro pedido decidiu-a entretanto).
// Recebe: e — o erro apanhado.
// Devolve: true quando é essa recusa.
function transfDecidida(e) {
  return /transf-decidida/.test(String((e && (e.message || e)) || ''));
}

// As ligações aceites de um utilizador, pelo outro lado.
// Recebe: env — o ambiente do worker; userId — o utilizador.
// Devolve: promessa de um Map id do outro → id da ligação.
async function ligacoesDe(env, userId) {
  const out = new Map();
  (await env.DB.prepare(
    "SELECT id, requester_id, target_id FROM connections WHERE status = 'accepted' AND (requester_id = ?1 OR target_id = ?1)"
  ).bind(userId).all()).results.forEach((c) => out.set(c.requester_id === userId ? c.target_id : c.requester_id, c.id));
  return out;
}

/* Os comproprietários de uma casa que lhe chegam por uma partilha numa
   ligação e que não estão ligados a quem vai receber o controlo. Uma partilha
   pertence à ligação onde está: sem a ligação de quem recebe a cada um, ele
   não a podia gerir (nem remover), e quem pediu, ao cortar a ligação, tirava
   a casa à pessoa sem ninguém dar por isso. Por isso cada um destes fica
   ligado a quem recebe ao aceitar (aceitarCasaUmaVez), e o POST
   /api/transfers/check devolve-os para a folha o dizer antes de pedir. Quem
   chega só por um grupo não conta: o grupo não muda ao passar.
   Recebe: env — o ambiente do worker; hid — a casa; A — quem pede; B — quem
   recebe.
   Devolve: promessa dos ids, sem repetidos. */
async function semLigacaoAQuemRecebe(env, hid, A, B) {
  const rows = (await env.DB.prepare(
    `SELECT s.owner_id, c.requester_id, c.target_id FROM shares s
       JOIN connections c ON c.id = s.connection_id
      WHERE c.status = 'accepted' AND s.house_id = ?`
  ).bind(hid).all()).results;
  const deB = await ligacoesDe(env, B);
  const out = [];
  rows.forEach((r) => {
    const da = r.requester_id === r.owner_id ? r.target_id : r.requester_id;
    if (da === A || da === B || deB.has(da) || out.includes(da)) return;
    out.push(da);
  });
  return out;
}

/* Os nomes de algumas contas, pela ordem dada.
   Recebe: env — o ambiente do worker; ids — os ids.
   Devolve: promessa de [{ id, name }]. */
async function nomesDe(env, ids) {
  const out = [];
  for (const id of ids) {
    const u = await env.DB.prepare('SELECT name FROM users WHERE id = ?').bind(id).first();
    out.push({ id, name: (u && u.name) || '' });
  }
  return out;
}

// O nome de uma casa a partir do JSON guardado (estragado dá '').
// Recebe: texto — o houses.data.
// Devolve: o nome.
function nomeDoJSON(texto) {
  try { const d = JSON.parse(texto); return d && typeof d === 'object' ? String(d.name || '') : ''; } catch (e) { return ''; }
}

// Os sins de uma linha de house_transfers (o approvals da 0022), como lista
// de ids; estragado ou vazio dá [].
// Recebe: texto — o approvals guardado.
// Devolve: os ids, pela ordem em que aceitaram.
function sinsDe(texto) {
  let a = null;
  try { a = JSON.parse(texto); } catch (e) {}
  return Array.isArray(a) ? a.filter((x) => typeof x === 'string') : [];
}

/* Quem tem de aceitar uma casa e quem já aceitou, contado no momento: os
   participantes menos quem pediu (quem recebe incluído; quem entrou depois
   do pedido também, quem saiu já não). Um sim de quem chega à casa por uma
   partilha só vale enquanto estiver ligado a quem recebe: aceitar ligou-os,
   e quem cortou essa ligação depois volta a faltar (aceitar outra vez
   liga-os de novo).
   Recebe: env — o ambiente do worker; row — a linha de house_transfers
   (house_id, from_user, to_user, approvals); parts — os participantes de
   agora (acesso.js:participantsOf).
   Devolve: promessa de { precisam, aceitaram, faltam, semLigacao } — listas
   de ids; aceitaram pela ordem em que aceitaram, faltam pela dos
   participantes. */
async function progressoDaCasa(env, row, parts) {
  const sins = sinsDe(row.approvals);
  const semLigacao = await semLigacaoAQuemRecebe(env, row.house_id, row.from_user, row.to_user);
  const precisam = parts.filter((u) => u !== row.from_user);
  const vale = (u) => sins.includes(u) && !semLigacao.includes(u);
  return {
    precisam,
    aceitaram: sins.filter((u) => precisam.includes(u) && vale(u)),
    faltam: precisam.filter((u) => !vale(u)),
    semLigacao,
  };
}

/* Pedir para transferir o controlo (POST /api/transfers): as casas têm de
   existir e ser minhas, quem recebe tem de ser comproprietário de todas
   (acesso.js:participantsOf, e não eu), e nenhuma pode ter outro pedido
   pendente. Uma linha por casa num lote, e um aviso 'transf.pedido' por casa
   a cada comproprietário dela (menos eu) — todos têm de aceitar —, tudo num
   lote só. ficar e shares, se vierem, ignoram-se. Não estar ligado a quem
   recebe já não impede o pedido: quem chega por uma partilha fica ligado ao
   aceitar. Com soVerificar (POST /api/transfers/check, a folha pergunta ao
   escolher quem recebe), as mesmas recusas e, sem nenhuma, { ok,
   semLigacao } — quem ficará ligado a quem recebe ao aceitar
   (semLigacaoAQuemRecebe) — sem pedir nada.
   Recebe: env — o ambiente do worker; me — quem pede (da sessão); b — o
   corpo { houseIds, toUserId }; soVerificar (opcional) — true para só
   verificar.
   Devolve: promessa da Response { ok, lote } (ou { ok, semLigacao }) ou do erro do contrato. */
async function pedirTransferencia(env, me, b, soVerificar) {
  const houseIds = b && typeof b === 'object' ? idsDeCasas(b.houseIds) : null;
  const toUserId = b && typeof b.toUserId === 'string' ? b.toUserId : '';
  if (!houseIds || badId(toUserId)) return err(400, FRASE_CORPO_TRANSF);

  // as casas: vivas e minhas (uma de outra pessoa a que tenho acesso é 403;
  // uma que não existe ou que não vejo, 404)
  const casas = new Map();
  for (let i = 0; i < houseIds.length; i += 50) {
    const parte = houseIds.slice(i, i + 50);
    const rows = (await env.DB.prepare(
      `SELECT id, owner_id, data FROM houses WHERE deleted = 0 AND id IN (${parte.map(() => '?').join(',')})`
    ).bind(...parte).all()).results;
    rows.forEach((r) => casas.set(r.id, r));
  }
  for (const hid of houseIds) {
    const h = casas.get(hid);
    if (!h) return err(404, FRASE_CASA);
    if (h.owner_id !== me.id) {
      return (await acessoACasa(env, me.id, hid)).ok ? err(403, FRASE_SO_CRIADOR) : err(404, FRASE_CASA);
    }
  }

  // quem recebe já é comproprietário de cada uma (pela ligação ou por um grupo)
  if (toUserId === me.id) return err(400, FRASE_NAO_COMPROPRIETARIO);
  const partsDe = new Map();
  for (const hid of houseIds) {
    const parts = (await participantsOf(env, hid)) || [];
    if (!parts.includes(toUserId)) return err(400, FRASE_NAO_COMPROPRIETARIO);
    partsDe.set(hid, parts);
  }

  if (soVerificar) {
    // quem ficará ligado a quem recebe ao aceitar, de todas as casas
    const faltam = [];
    for (const hid of houseIds) {
      (await semLigacaoAQuemRecebe(env, hid, me.id, toUserId)).forEach((u) => { if (!faltam.includes(u)) faltam.push(u); });
    }
    return json({ ok: true, semLigacao: await nomesDe(env, faltam) });
  }

  const pendentes = [];
  for (let i = 0; i < houseIds.length; i += 50) {
    const parte = houseIds.slice(i, i + 50);
    const rows = (await env.DB.prepare(
      `SELECT house_id FROM house_transfers WHERE status = 'pending' AND house_id IN (${parte.map(() => '?').join(',')})`
    ).bind(...parte).all()).results;
    pendentes.push(...rows);
  }
  if (pendentes.length) return err(409, FRASE_JA_PENDENTE);

  const lote = crypto.randomUUID();
  const t = now();
  const stmts = [];
  houseIds.forEach((hid) => {
    stmts.push(env.DB.prepare(
      `INSERT INTO house_transfers (id, lote, house_id, from_user, to_user, ficar, shares, status, created_at)
       VALUES (?, ?, ?, ?, ?, 0, NULL, 'pending', ?)`
    ).bind(crypto.randomUUID(), lote, hid, me.id, toUserId, t));
    const nome = nomeDoJSON(casas.get(hid).data);
    partsDe.get(hid).filter((u) => u !== me.id).forEach((u) => stmts.push(avisoDeSaida(env, u, 'transf.pedido', hid, nome, me, t)));
  });
  // dois pedidos ao mesmo tempo para a mesma casa: o índice único parcial
  // deixa passar só o primeiro, e o lote do segundo desfaz-se inteiro
  try { await env.DB.batch(stmts); }
  catch (e) { if (/UNIQUE/i.test(String(e && e.message))) return err(409, FRASE_JA_PENDENTE); throw e; }
  await auditar(env, quemSou(me), 'transf.pedir', toUserId, houseIds.join(','));
  return json({ ok: true, lote });
}

/* Cancelar (quem pediu) ou recusar (um comproprietário) as casas ainda
   pendentes de um lote. Quem pediu cancela todas, e cada comproprietário de
   cada uma — os que ainda não tinham respondido e os que já tinham aceitado
   — recebe um aviso 'transf.cancelada'. Um comproprietário recusa as casas
   do lote de que é comproprietário (rejected, com rejected_by): cada uma cai
   e quem pediu e os outros comproprietários dela recebem um
   'transf.recusada'; as outras casas do lote continuam. Quem recebe recusa
   as que ainda são dele, mesmo que já não seja comproprietário. Tudo num
   lote; se uma casa foi decidida entretanto (o trigger
   house_transfers_decidida desfaz o lote), relê e tenta outra vez.
   Recebe: env — o ambiente do worker; me — quem decide (da sessão); lote —
   o lote; cancelar — true para cancelar (quem pediu), false para recusar.
   Devolve: promessa da Response { ok } ou do 404 sem nada pendente para mim. */
async function fecharLote(env, me, lote, cancelar) {
  const status = cancelar ? 'cancelled' : 'rejected';
  const kind = cancelar ? 'transf.cancelada' : 'transf.recusada';
  for (let vez = 1; ; vez++) {
    const rows = (await env.DB.prepare(
      `SELECT t.id, t.house_id, t.from_user, t.to_user, h.data FROM house_transfers t
         LEFT JOIN houses h ON h.id = t.house_id
        WHERE t.lote = ? AND t.status = 'pending'
        ORDER BY t.created_at, t.house_id`
    ).bind(lote).all()).results;
    const minhas = [];
    for (const r of rows) {
      const parts = (await participantsOf(env, r.house_id)) || [];
      const minha = cancelar ? r.from_user === me.id
        : r.from_user !== me.id && (r.to_user === me.id || parts.includes(me.id));
      if (!minha) continue;
      // os avisados: os comproprietários de agora, quem pediu e quem recebe, menos eu
      const para = [...new Set([r.from_user, r.to_user, ...parts])].filter((u) => u !== me.id);
      minhas.push({ ...r, para });
    }
    if (!minhas.length) return err(404, FRASE_NAO_PENDENTE);
    const t = now();
    const stmts = [];
    minhas.forEach((r) => {
      stmts.push(env.DB.prepare('UPDATE house_transfers SET status = ?, rejected_by = ?, decided_at = ? WHERE id = ?')
        .bind(status, cancelar ? null : me.id, t, r.id));
      r.para.forEach((u) => stmts.push(avisoDeSaida(env, u, kind, r.house_id, nomeDoJSON(r.data), me, t)));
    });
    try { await env.DB.batch(stmts); }
    catch (e) { if (transfDecidida(e) && vez < 3) continue; if (transfDecidida(e)) return err(409, FRASE_NAO_PENDENTE); throw e; }
    await auditar(env, quemSou(me), cancelar ? 'transf.cancelar' : 'transf.recusar', lote, minhas.map((r) => r.house_id).join(','));
    return json({ ok: true });
  }
}

/* As partilhas de uma casa quando o controlo passa de A para B, para que
   cada um continue a chegar-lhe. Uma partilha numa ligação dá a casa à
   ponta que não é o owner_id dela (acesso.js:COMPROPRIETARIO_SQL), seja quem
   for o criador; por isso só três coisas mudam:
   - a partilha que dava a casa a B na ligação A–B passa a ser de B: agora
     dá-a a A (e B pode deixar de a partilhar com A, nas partilhas dele);
   - a partilha que dava a casa a um terceiro X fora de uma ligação de B
     muda-se para a ligação B–X — a que já havia, ou a que nasce no mesmo
     lote porque X aceitou agora (novas) —, já de B: X chega pelo mesmo grau
     e B passa a geri-la; sem ligação B–X (uma herdada de um criador
     anterior), fica onde está, de quem a deu (a ligação dessa pessoa a X
     continua a dar-lha — PUT das partilhas em conexoes.js já não a apaga);
   - se A não chegar à casa por caminho nenhum (sem grupo e sem partilha que
     lha dê), ganha uma: na ligação A–B, de B; sem ela, numa ligação de A a
     outro participante que ainda não tenha esta casa. Sem nenhuma, null.
   Recebe: env — o ambiente do worker; hid — a casa; A — quem pediu; B —
   quem recebe; parts — os participantes de agora; novas (opcional) — Map
   id do outro → id da ligação a B que entra no mesmo lote, antes destas.
   Devolve: promessa da lista de instruções preparadas, ou de null quando A
   ficaria sem caminho. */
async function partilhasDoNovoCriador(env, hid, A, B, parts, novas) {
  const rows = (await env.DB.prepare(
    `SELECT s.connection_id, s.owner_id, c.requester_id, c.target_id FROM shares s
       JOIN connections c ON c.id = s.connection_id
      WHERE c.status = 'accepted' AND s.house_id = ?`
  ).bind(hid).all()).results;
  const deB = await ligacoesDe(env, B);
  if (novas) novas.forEach((cid, quem) => deB.set(quem, cid));
  const stmts = [];
  const ocupadas = new Set(rows.map((r) => r.connection_id));  // ligações onde a casa já tem a sua linha
  let aChega = false;
  rows.forEach((r) => {
    const da = r.requester_id === r.owner_id ? r.target_id : r.requester_id;
    if (da === A) { aChega = true; return; }
    if (da === B) {
      if (r.owner_id !== A) return;  // herdada de um criador anterior: fica, sem efeito
      stmts.push(env.DB.prepare('UPDATE shares SET owner_id = ? WHERE connection_id = ? AND house_id = ?')
        .bind(B, r.connection_id, hid));
      aChega = true;
      return;
    }
    const lig = deB.get(da);
    if (r.owner_id === B || !lig || lig === r.connection_id) return;
    stmts.push(
      env.DB.prepare('DELETE FROM shares WHERE connection_id = ? AND house_id = ?').bind(r.connection_id, hid),
      env.DB.prepare('INSERT OR REPLACE INTO shares (connection_id, owner_id, house_id) VALUES (?, ?, ?)').bind(lig, B, hid),
    );
    ocupadas.delete(r.connection_id);
    ocupadas.add(lig);
  });
  if (aChega) return stmts;
  const porGrupo = await env.DB.prepare(
    `SELECT 1 AS um FROM shared_group_houses gh
       JOIN shared_groups g ON g.id = gh.group_id AND g.deleted = 0
       JOIN shared_group_members m ON m.group_id = gh.group_id
      WHERE gh.house_id = ? AND m.user_id = ? AND ${SAIU_DA_CASA} LIMIT 1`
  ).bind(hid, A).first();
  if (porGrupo) return stmts;
  const deA = await ligacoesDe(env, A);
  const quem = [B, ...parts.filter((u) => u !== A && u !== B)].find((u) => deA.has(u) && !ocupadas.has(deA.get(u)));
  if (!quem) return null;
  stmts.push(env.DB.prepare('INSERT INTO shares (connection_id, owner_id, house_id) VALUES (?, ?, ?)').bind(deA.get(quem), quem, hid));
  return stmts;
}

/* Os colaboradores de A numa casa passam para a equipa de B com o mesmo
   cargo: o cargo de A copia-se para os de B — ou reutiliza-se um de B com o
   mesmo nome e as mesmas permissões —, cada colaborador fica com uma linha
   de B com esse cargo (a que já tivesse, ou nova) e o cargo de B nessa casa;
   as linhas de A deixam de ter esta casa e as que fiquem sem casas saem. Nas
   outras casas de A, nada muda. Um cargo de B nesta casa que já lá
   estivesse (de quando a controlou antes) sai: o acesso fica o de agora.
   Recebe: env — o ambiente do worker; hid — a casa; A — quem pediu; B —
   quem recebe; t — o instante.
   Devolve: promessa de { stmts, movidos } — as instruções, para o lote, e os
   ids dos colaboradores movidos. */
async function colaboradoresDoNovoCriador(env, hid, A, B, t) {
  const rows = (await env.DB.prepare(
    `SELECT c.user_id, c.role_id, r.name, r.perms FROM collaborators c
       JOIN collaborator_houses ch ON ch.collaborator_id = c.id
       JOIN roles r ON r.id = c.role_id
      WHERE ch.house_id = ? AND c.owner_id = ? AND r.deleted = 0
      ORDER BY c.created_at, c.user_id`
  ).bind(hid, A).all()).results.filter((r) => r.user_id !== B && r.user_id !== A);
  const stmts = [
    env.DB.prepare(
      'DELETE FROM collaborator_houses WHERE house_id = ? AND collaborator_id IN (SELECT id FROM collaborators WHERE owner_id = ?)'
    ).bind(hid, B),
  ];
  // as permissões como lista canónica em texto: duas listas iguais dão o mesmo texto
  const chave = (perms) => { let p = []; try { p = JSON.parse(perms); } catch (e) {} return JSON.stringify(normalizarPerms(p)); };
  const cargosDeB = (await env.DB.prepare('SELECT id, name, perms FROM roles WHERE owner_id = ? AND deleted = 0 ORDER BY created_at, id')
    .bind(B).all()).results;
  const cargoEmB = new Map();  // cargo de A → cargo de B
  const linhaEmB = new Map();  // pessoa|cargo de B → linha de colaborador de B
  const movidos = [];
  for (const r of rows) {
    let rb = cargoEmB.get(r.role_id);
    if (!rb) {
      const perms = chave(r.perms);
      const igual = cargosDeB.find((x) => x.name === r.name && chave(x.perms) === perms);
      if (igual) rb = igual.id;
      else {
        rb = crypto.randomUUID();
        stmts.push(env.DB.prepare(
          'INSERT INTO roles (id, owner_id, name, perms, created_at, updated_at, deleted) VALUES (?, ?, ?, ?, ?, ?, 0)'
        ).bind(rb, B, r.name, perms, t, t));
        cargosDeB.push({ id: rb, name: r.name, perms });
      }
      cargoEmB.set(r.role_id, rb);
    }
    const k = r.user_id + '|' + rb;
    let lb = linhaEmB.get(k);
    if (!lb) {
      const ja = await env.DB.prepare('SELECT id FROM collaborators WHERE owner_id = ? AND user_id = ? AND role_id = ?')
        .bind(B, r.user_id, rb).first();
      lb = ja ? ja.id : crypto.randomUUID();
      if (!ja) {
        stmts.push(env.DB.prepare('INSERT INTO collaborators (id, owner_id, user_id, role_id, created_at) VALUES (?, ?, ?, ?, ?)')
          .bind(lb, B, r.user_id, rb, t));
      }
      linhaEmB.set(k, lb);
    }
    stmts.push(env.DB.prepare('INSERT OR IGNORE INTO collaborator_houses (collaborator_id, house_id) VALUES (?, ?)').bind(lb, hid));
    if (!movidos.includes(r.user_id)) movidos.push(r.user_id);
  }
  stmts.push(
    env.DB.prepare(
      'DELETE FROM collaborator_houses WHERE house_id = ? AND collaborator_id IN (SELECT id FROM collaborators WHERE owner_id = ?)'
    ).bind(hid, A),
    env.DB.prepare(
      'DELETE FROM collaborators WHERE owner_id IN (?, ?) AND id NOT IN (SELECT collaborator_id FROM collaborator_houses)'
    ).bind(A, B),
  );
  return { stmts, movidos };
}

/* A ligação aceite entre quem aceita e quem recebe, que nasce ao aceitar:
   se já houver uma entre os dois (um convite por aceitar, de qualquer
   lado), passa a aceite — como o aceitar de conexoes.js —; senão, nasce uma
   já aceite, com quem aceita no lugar de quem convida. Com guarda, só se
   grava se o sim dessa casa ficou mesmo gravado no mesmo lote (o approvals
   da linha é o novo): um sim recusado por outro que chegou primeiro não
   deixa a ligação para trás.
   Recebe: env — o ambiente do worker; eu — quem aceita; outro — quem
   recebe; t — o instante; guarda (opcional) — { id, approvals }: a linha e
   o approvals que o lote lhe grava.
   Devolve: promessa de { id, stmts } — o id da ligação e as instruções, que
   entram no lote antes das partilhas que a usem. */
async function ligacaoAoAceitar(env, eu, outro, t, guarda) {
  const ja = await env.DB.prepare(
    'SELECT id FROM connections WHERE (requester_id = ?1 AND target_id = ?2) OR (requester_id = ?2 AND target_id = ?1)'
  ).bind(eu, outro).first();
  const se = guarda ? " AND EXISTS (SELECT 1 FROM house_transfers WHERE id = ? AND status = 'pending' AND approvals = ?)" : '';
  const args = guarda ? [guarda.id, guarda.approvals] : [];
  if (ja) {
    return { id: ja.id, stmts: [env.DB.prepare("UPDATE connections SET status = 'accepted' WHERE id = ?" + se).bind(ja.id, ...args)] };
  }
  const id = crypto.randomUUID();
  return {
    id,
    stmts: [env.DB.prepare(
      "INSERT INTO connections (id, requester_id, target_id, status, created_at) SELECT ?, ?, ?, 'accepted', ? WHERE 1" + se
    ).bind(id, eu, outro, t, ...args)],
  };
}

/* Uma passagem do aceitar de UMA casa (aceitarCasa repete-a quando outra
   escrita passou à frente): relê a linha, a casa e os participantes, junta
   o meu sim e, com o de todos (progressoDaCasa), passa a casa. Se o pedido
   já não vale — a casa foi apagada, quem pediu já não a criou, ou quem
   recebe já não é comproprietário — a linha fica cancelada e diz-se porquê.
   Se me chega por uma partilha e não estou ligado a quem recebe, a ligação
   aceite entre os dois entra no mesmo lote (ligacaoAoAceitar); quem chega
   só por um grupo não ganha ligação.
   Sem o sim de todos, grava-se só o meu, por cima do approvals lido (como
   as aprovações das propostas de quotas): se outro sim chegou entretanto, a
   recusa 'casa-mudou' faz reler e juntar — dois sins ao mesmo tempo não se
   perdem.
   Com o de todos, num lote só, com a casa à frente (gravarCasa por cima da
   revisão lida, só com o ownerId: o JSON — as quotas, ownerIds — fica como
   está) e a decisão logo a seguir (o trigger recusa uma linha já decidida:
   a casa não passa duas vezes):
   - o criador passa a ser quem recebe;
   - a ligação nova (se a houver) e as partilhas acertadas para todos
     continuarem a chegar à casa (partilhasDoNovoCriador);
   - os grupos ficam com a casa e com os mesmos membros; added_by passa a
     ser quem recebe (o dono da casa: regravar o conjunto de quem pediu, ou
     ele sair do grupo, já não a leva);
   - os colaboradores de quem pediu nessa casa passam para a equipa de quem
     recebe com o mesmo cargo (colaboradoresDoNovoCriador), com um aviso
     'colab.novo_dono' a cada um (menos os que também são participantes,
     que levam o 'casa.novo_dono'); os convites por usar de quem pediu
     deixam de a incluir e os pedidos de partilha dele com ela caem;
   - ficam como estão: as quotas e ownerIds, a proposta de quotas pendente,
     os anexos (files.owner_id), os registos e as saídas (house_exits);
   - avisos, com quem recebe como autor: 'transf.aceite' a quem pediu,
     'casa.novo_dono' a cada participante (menos os dois).
   Recebe: env — o ambiente do worker; me — quem aceita (da sessão), ou null
   para só passar a casa se já tiver o sim de todos (alguém deixou de ser
   comproprietário — passarSeTodosAceitaram); id — a linha de
   house_transfers.
   Devolve: promessa de { passou: true, movidos }, de { faltam } (ids; com
   semMudar quando não havia nada a gravar) ou de { error }. */
async function aceitarCasaUmaVez(env, me, id) {
  const row = await env.DB.prepare('SELECT * FROM house_transfers WHERE id = ?').bind(id).first();
  if (!row || row.status !== 'pending') return { error: FRASE_NAO_PENDENTE };
  const A = row.from_user, B = row.to_user, hid = row.house_id;
  const invalido = async (error) => {
    await env.DB.prepare("UPDATE house_transfers SET status = 'cancelled', decided_at = ? WHERE id = ? AND status = 'pending'")
      .bind(now(), id).run();
    return { error };
  };
  const h = await env.DB.prepare('SELECT owner_id, data, rev, deleted FROM houses WHERE id = ?').bind(hid).first();
  if (!h || h.deleted) return invalido(FRASE_CASA);
  if (h.owner_id !== A) return invalido(FRASE_JA_NAO_E_DONO);
  const parts = (await participantsOf(env, hid)) || [A];
  if (!parts.includes(B)) return invalido(me && me.id === B ? FRASE_JA_NAO_COMPROPRIETARIO : FRASE_QUEM_RECEBE_SAIU);

  const prog = await progressoDaCasa(env, row, parts);
  const eu = me && prog.precisam.includes(me.id) ? me.id : null;
  const lidos = sinsDe(row.approvals);
  const sins = eu && !lidos.includes(eu) ? [...lidos, eu] : lidos;
  const approvals = JSON.stringify(sins);
  const faltam = prog.faltam.filter((u) => u !== eu);
  const t = now();
  const precisaLigar = !!eu && prog.semLigacao.includes(eu);

  // ainda falta alguém: só o meu sim (e a minha ligação a quem recebe)
  if (faltam.length) {
    if (!eu || (!precisaLigar && lidos.includes(eu))) return { faltam, semMudar: true };   // nada a gravar
    const lig = precisaLigar ? await ligacaoAoAceitar(env, eu, B, t, { id, approvals }) : null;
    const r = await lotePorCimaDoLido(env, [
      env.DB.prepare("UPDATE house_transfers SET approvals = ? WHERE id = ? AND status = 'pending' AND approvals = ?")
        .bind(approvals, id, row.approvals),
      ...(lig ? lig.stmts : []),
    ]);
    // outro sim (ou uma decisão) chegou entre ler e gravar: relê
    if (!r[0].meta || !r[0].meta.changes) throw new Error('casa-mudou: o pedido mudou entretanto');
    return { faltam };
  }

  // o sim de todos: passa
  const lig = precisaLigar ? await ligacaoAoAceitar(env, eu, B, t) : null;
  const partilhas = await partilhasDoNovoCriador(env, hid, A, B, parts, lig ? new Map([[eu, lig.id]]) : null);
  if (!partilhas) return invalido(FRASE_SEM_CAMINHO);
  const colabs = await colaboradoresDoNovoCriador(env, hid, A, B, t);
  const nome = nomeDoJSON(h.data);
  const [quemRecebe] = await nomesDe(env, [B]);

  const stmts = [
    gravarCasa(env, hid, h.rev, { ownerId: B }, t),
    env.DB.prepare("UPDATE house_transfers SET status = 'accepted', approvals = ?, decided_at = ? WHERE id = ?").bind(approvals, t, id),
    ...(lig ? lig.stmts : []),
    ...partilhas,
    env.DB.prepare('UPDATE shared_group_houses SET added_by = ? WHERE house_id = ?').bind(B, hid),
    ...colabs.stmts,
    ...(await convitesSemCasa(env, hid, A, t)),
    env.DB.prepare("DELETE FROM share_requests WHERE house_id = ? AND from_user = ? AND status = 'pending'").bind(hid, A),
    avisoDeSaida(env, A, 'transf.aceite', hid, nome, quemRecebe, t),
  ];
  parts.filter((u) => u !== A && u !== B).forEach((u) => stmts.push(avisoDeSaida(env, u, 'casa.novo_dono', hid, nome, quemRecebe, t)));
  colabs.movidos.filter((u) => !parts.includes(u)).forEach((u) => stmts.push(avisoDeSaida(env, u, 'colab.novo_dono', hid, nome, quemRecebe, t)));
  await lotePorCimaDoLido(env, stmts);
  return { passou: true, movidos: colabs.movidos };
}

/* Um lote do aceitar: uma ligação nova que choca com outra criada ao mesmo
   tempo entre as mesmas duas pessoas (o UNIQUE de connections) conta como
   outra escrita que passou à frente — relê-se e a ligação já existe.
   Recebe: env — o ambiente do worker; stmts — as instruções.
   Devolve: promessa dos resultados do lote. */
async function lotePorCimaDoLido(env, stmts) {
  try { return await env.DB.batch(stmts); }
  catch (e) {
    if (/UNIQUE/i.test(String(e && e.message)) && /connections/i.test(String(e && e.message))) {
      throw new Error('casa-mudou: a ligação nasceu entretanto');
    }
    throw e;
  }
}

/* Aceitar UMA casa de um lote, com as repetições e as falhas contadas: uma
   casa que falhe não desfaz as outras (cada uma tem o seu lote).
   Recebe: env — o ambiente do worker; me — quem aceita, ou null (só passar
   se já tiver o sim de todos); row — a linha.
   Devolve: promessa de { passou, movidos }, de { faltam } ou de { error }
   com a frase. */
async function aceitarCasa(env, me, row) {
  try { return await comCasaFresca(() => aceitarCasaUmaVez(env, me, row.id)); }
  catch (e) {
    if (casaMudou(e)) return { error: FRASE_CASA_MUDOU };
    if (transfDecidida(e)) return { error: FRASE_NAO_PENDENTE };
    registarErro('transferência: aceitar', e);
    return { error: FRASE_FALHOU };
  }
}

/* Depois de alguém deixar de ser comproprietário de casas (saiu delas, a
   ligação foi cortada, a partilha removida), um pedido pendente dessas
   casas pode ter ficado com o sim de todos os que restam — passa já, como se
   o último sim tivesse chegado agora (aceitarCasaUmaVez sem quem aceita);
   um que deixou de valer (quem recebe já não é comproprietário) cai, sem
   aviso, como as outras limpezas. Os outros ficam à espera.
   Recebe: env — o ambiente do worker; casas — os ids das casas.
   Devolve: promessa de nada — o efeito são as linhas decididas. */
export async function passarSeTodosAceitaram(env, casas) {
  for (let i = 0; i < casas.length; i += 50) {
    const parte = casas.slice(i, i + 50);
    const rows = (await env.DB.prepare(
      `SELECT * FROM house_transfers WHERE status = 'pending' AND house_id IN (${parte.map(() => '?').join(',')})`
    ).bind(...parte).all()).results;
    for (const row of rows) {
      const r = await aceitarCasa(env, null, row);
      if (r.passou) {
        await auditar(env, { discordId: row.to_user, nome: '', papeis: ['utilizador'] }, 'transf.aceitar', row.house_id,
          row.from_user + ' · sem quem faltava');
      }
    }
  }
}

/* Os pedidos pendentes de um utilizador, para o /api/state, uma entrada por
   lote. incoming: os lotes de outra pessoa em que sou comproprietário de
   pelo menos uma casa (quem recebe incluído), só com essas casas — cada uma
   com quem já aceitou, quem falta e se eu já aceitei —, e porResponder
   quando há uma sem o meu sim (ou uma que já tem o de todos e ficou por
   passar: aceitar passa-a). outgoing: os que eu pedi, com o progresso de
   cada casa. Os nomes são os de agora.
   Recebe: env — o ambiente do worker; userId — o utilizador.
   Devolve: promessa de { incoming: [{ lote, from, to, houses: [{ id, name,
   aceitaram, faltam, euAceitei }], porResponder, at }], outgoing: [{ lote,
   to, houses: [{ id, name, aceitaram, faltam }], at }] } — pessoas em
   { id, name }. */
export async function listarTransferencias(env, userId) {
  const rows = (await env.DB.prepare(
    `SELECT t.*, uf.name AS from_name, ut.name AS to_name, h.data
       FROM house_transfers t
       JOIN users uf ON uf.id = t.from_user
       JOIN users ut ON ut.id = t.to_user
       LEFT JOIN houses h ON h.id = t.house_id
      WHERE t.status = 'pending' AND (t.from_user = ?1 OR t.to_user = ?1 OR t.house_id IN (${CASAS_EM_QUE_ESTOU}))
      ORDER BY t.created_at, t.house_id`
  ).bind(userId).all()).results;
  const nomes = new Map();
  const pessoas = async (ids) => {
    const novos = ids.filter((u) => !nomes.has(u));
    (await nomesDe(env, novos)).forEach((p) => nomes.set(p.id, p));
    return ids.map((u) => nomes.get(u));
  };
  const lotes = new Map();
  for (const r of rows) {
    const parts = await participantsOf(env, r.house_id);
    const pedi = r.from_user === userId;
    if (!parts || (!pedi && !parts.includes(userId))) continue;
    const prog = await progressoDaCasa(env, r, parts);
    let l = lotes.get(r.lote);
    if (!l) {
      l = { lote: r.lote, pedi, houses: [], at: r.created_at };
      if (!pedi) l.from = { id: r.from_user, name: r.from_name };
      l.to = { id: r.to_user, name: r.to_name };
      lotes.set(r.lote, l);
    }
    const casa = { id: r.house_id, name: nomeDoJSON(r.data), aceitaram: await pessoas(prog.aceitaram), faltam: await pessoas(prog.faltam) };
    if (!pedi) {
      casa.euAceitei = prog.aceitaram.includes(userId);
      if (!casa.euAceitei || !prog.faltam.length) l.porResponder = true;
    }
    l.houses.push(casa);
  }
  const out = { incoming: [], outgoing: [] };
  lotes.forEach((l) => {
    if (l.pedi) out.outgoing.push({ lote: l.lote, to: l.to, houses: l.houses, at: l.at });
    else out.incoming.push({ lote: l.lote, from: l.from, to: l.to, houses: l.houses, porResponder: !!l.porResponder, at: l.at });
  });
  return out;
}

/* Rotas da passagem do controlo: pedir (POST /api/transfers), verificar
   (POST /api/transfers/check), cancelar (DELETE /api/transfers/:lote, quem
   pediu), recusar e aceitar (POST …/:lote/reject e …/:lote/accept, cada
   comproprietário das casas do lote, menos quem pediu). Pedir e aceitar
   são dos Imóveis: sem eles nesta conta, o 403 do serviço; cancelar e
   recusar passam sempre (desistir não fica preso a um serviço). Todas menos
   o verificar gastam o contador das escritas.
   Aceitar trata, pela ordem do pedido, as casas do lote de que sou
   comproprietário (e as que eram para mim, para dizer porque falham): o meu
   sim em cada uma, e as que ficam com o de todos passam. Sem nenhuma por
   responder minha (nem nenhuma que já tenha o sim de todos), 404.
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   method, seg e o utilizador em c.me).
   Devolve: a Response da rota que casar com o pedido — o aceitar com { ok,
   aceites: [houseId], aguardam: [{ houseId, faltam: [{ id, name }] }],
   falhadas: [{ houseId, error }] } —, ou nada (undefined) para o
   encaminhador tentar a seguinte. */
export async function rotasTransferencias(c) {
  const { env, request, method, seg, me } = c;
  if (seg[1] !== 'transfers') return;
  const pedir = seg.length === 2 && method === 'POST';
  const verificar = seg.length === 3 && method === 'POST' && seg[2] === 'check';
  const cancelar = seg.length === 3 && method === 'DELETE';
  const decidir = seg.length === 4 && method === 'POST' && (seg[3] === 'accept' || seg[3] === 'reject');
  if (!pedir && !verificar && !cancelar && !decidir) return;
  if (verificar) return pedirTransferencia(env, me, await body(request), true);   // só lê: não gasta o contador
  if (!pedir && badId(seg[2])) return err(400, 'Identificador inválido.');
  if (!(await rateLimit(env, 'w:' + me.id, 60, 900))) return err(429, FRASE_RITMO);

  if (pedir) {
    if (casaDesligada(await servicosDesligados(env, me.id))) return err(403, FRASE_DESLIGADO('properties'));
    return pedirTransferencia(env, me, await body(request));
  }
  const lote = seg[2];
  if (cancelar) return fecharLote(env, me, lote, true);
  if (seg[3] === 'reject') return fecharLote(env, me, lote, false);

  // aceitar: as casas do lote que são minhas para responder, pela ordem do pedido
  const rows = (await env.DB.prepare(
    "SELECT * FROM house_transfers WHERE lote = ? AND status = 'pending' AND from_user <> ? ORDER BY created_at, house_id"
  ).bind(lote, me.id).all()).results;
  const minhas = [];
  let porResponder = false;
  for (const row of rows) {
    const parts = await participantsOf(env, row.house_id);
    const souParte = !!parts && parts.includes(me.id);
    if (!souParte && row.to_user !== me.id) continue;
    minhas.push(row);
    const prog = souParte ? await progressoDaCasa(env, row, parts) : null;
    if (!prog || !prog.aceitaram.includes(me.id) || !prog.faltam.length) porResponder = true;
  }
  if (!porResponder) return err(404, FRASE_NAO_PENDENTE);
  if (casaDesligada(await servicosDesligados(env, me.id))) return err(403, FRASE_DESLIGADO('properties'));
  const aceites = [], aguardam = [], falhadas = [];
  for (const row of minhas) {
    const r = await aceitarCasa(env, me, row);
    if (r.error) { falhadas.push({ houseId: row.house_id, error: r.error }); continue; }
    if (r.faltam) {
      aguardam.push({ houseId: row.house_id, faltam: await nomesDe(env, r.faltam) });
      if (!r.semMudar) await auditar(env, quemSou(me), 'transf.aceitar', row.house_id, row.from_user + ' → ' + row.to_user + ' · faltam ' + r.faltam.length);
      continue;
    }
    aceites.push(row.house_id);
    await auditar(env, quemSou(me), 'transf.aceitar', row.house_id,
      row.from_user + ' → ' + row.to_user + ' · passou' + (r.movidos.length ? ' · colaboradores ' + r.movidos.join(',') : ''));
  }
  return json({ ok: true, aceites, aguardam, falhadas });
}
