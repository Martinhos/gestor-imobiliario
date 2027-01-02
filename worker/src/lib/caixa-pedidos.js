/* A caixa dos pedidos de ajuda (KAN-532): de quem é a vez em cada pedido,
   desde quando espera, e se a primeira resposta já passou do prazo. O back
   office (equipa-guiao.js) só mostra o que daqui sai. */

// quantos dias úteis a equipa tem para a primeira resposta a um pedido
export const DIAS_UTEIS_DA_PRIMEIRA_RESPOSTA = 1;

const DIA = 86400000;
const PARTES_DE_LISBOA = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Lisbon', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
});

/* A hora de parede em Lisboa, escrita como se fosse UTC, para contar dias sem
   que a mudança da hora os encurte.
   Recebe: ms — o instante.
   Devolve: os milissegundos dessa hora de parede. */
export function emLisboa(ms) {
  const p = {};
  for (const x of PARTES_DE_LISBOA.formatToParts(new Date(ms))) p[x.type] = Number(x.value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/* De uma hora de parede em Lisboa para o instante, com a diferença que Lisboa
   tem nesse dia.
   Recebe: t — os milissegundos da hora de parede (emLisboa).
   Devolve: o instante, em ms. */
export function deLisboa(t) {
  const perto = t - (emLisboa(t) - t);
  return t - (emLisboa(perto) - perto);
}

/* O instante em que passam tantos dias úteis, em Lisboa. Os sábados e os
   domingos não contam: o que chega num fim de semana começa a contar na
   segunda-feira às 00:00. Os feriados contam como dias úteis, porque o código
   não tem uma lista deles.
   Recebe: ms — o início; dias — quantos dias úteis.
   Devolve: o instante, em ms. */
export function depoisDeDiasUteis(ms, dias) {
  const fimDeSemana = (t) => [0, 6].includes(new Date(t).getUTCDay());
  let t = emLisboa(ms);
  while (fimDeSemana(t)) t = Math.floor(t / DIA) * DIA + DIA;
  for (let i = 0; i < dias; i++) do t += DIA; while (fimDeSemana(t));
  return deLisboa(t);
}

/* De quem é a vez num pedido de ajuda. É da equipa enquanto a última palavra
   é da pessoa (o próprio pedido conta), e da pessoa depois de a equipa
   responder. Um pedido de antes do fio só tem a resposta na coluna reply.
   A espera conta desde a primeira mensagem da pessoa ainda sem resposta: quem
   insiste não perde o lugar na fila.
   Recebe: p — a linha da consulta: { status, created_at, updated_at, reply,
   ultima_de ('pessoa', 'resposta' ou null), ultima_em (ms ou null), espera_em
   (sqlEsperaDesde, ou null), prorrogado_at (quando se avisou a pessoa de que a resposta sobre os dados
   dela demora mais, ou null) }; agora.
   Devolve: { vez: 'nossa', 'pessoa' ou '' num concluído; desde — o instante
   desde quando espera (null num concluído); atrasado — a primeira resposta
   passou do prazo }. */
export function vezDoPedido(p, agora) {
  if (p.status === 'concluido') return { vez: '', desde: null, atrasado: false };
  // o aviso de que demora mais não é a resposta: ela continua a ser da equipa (KAN-525)
  if (p.prorrogado_at && p.prorrogado_at === p.ultima_em) return { vez: 'nossa', desde: p.espera_em || p.created_at, atrasado: false };
  if (p.ultima_de === 'resposta') return { vez: 'pessoa', desde: p.ultima_em, atrasado: false };
  if (p.ultima_de === 'pessoa') return { vez: 'nossa', desde: p.espera_em || p.created_at, atrasado: !p.reply && passouDoPrazo(p, agora) };
  if (p.reply) return { vez: 'pessoa', desde: p.updated_at, atrasado: false };
  return { vez: 'nossa', desde: p.created_at, atrasado: passouDoPrazo(p, agora) };
}

/* Quando a pessoa escreveu a primeira mensagem ainda sem resposta: a primeira
   depois da última resposta da equipa ou, num pedido que ela reabriu, a de
   reabrir (a nota do sistema fica logo antes dela: rotas/tickets.js:
   opsDeReabrir). O aviso de que demora mais não é uma resposta. Dá NULL num
   pedido que nunca teve resposta nem reabriu, e a espera é a do pedido.
   Recebe: nada; é SQL fixo, sobre t (tickets) e pd (pedidos_de_dados).
   Devolve: a subconsulta, entre parênteses. */
export function sqlEsperaDesde() {
  return `(SELECT MIN(m.at) FROM ticket_msgs m WHERE m.ticket_id = t.id AND m.tipo = 'pessoa' AND m.rowid > (
    SELECT MAX(c.rowid) FROM ticket_msgs c WHERE c.ticket_id = t.id
       AND ((c.tipo = 'resposta' AND c.at IS NOT pd.prorrogado_at) OR (c.tipo = 'nota' AND c.autor = 'sistema'))))`;
}

/* A espera de um pedido só, para o detalhe dele.
   Recebe: env; id — o pedido.
   Devolve: promessa do instante (ms), ou null (sqlEsperaDesde). */
export async function esperaDoPedido(env, id) {
  const r = await env.DB.prepare(
    `SELECT ${sqlEsperaDesde()} AS espera_em FROM tickets t LEFT JOIN pedidos_de_dados pd ON pd.ticket_id = t.id WHERE t.id = ?`
  ).bind(id).first();
  return r ? r.espera_em : null;
}

/* A primeira resposta já devia ter saído?
   Recebe: p — o pedido ({ created_at }); agora — o instante, em ms.
   Devolve: true ou false. */
const passouDoPrazo = (p, agora) => agora > depoisDeDiasUteis(p.created_at, DIAS_UTEIS_DA_PRIMEIRA_RESPOSTA);

/* A ordem da caixa: os que esperam pela equipa, os que esperam pela pessoa, e
   no fim os concluídos. Entre os que esperam, primeiro o que espera há mais
   tempo; entre os concluídos, primeiro o que mudou há menos.
   Recebe: pedidos — as linhas, já com { vez, desde } (vezDoPedido).
   Devolve: uma lista nova, ordenada. */
export function ordenarCaixa(pedidos) {
  const grupo = { nossa: 0, pessoa: 1 };
  const g = (p) => (p.vez in grupo ? grupo[p.vez] : 2);
  return [...pedidos].sort((a, b) => g(a) - g(b) || (a.vez && b.vez ? a.desde - b.desde : b.updated_at - a.updated_at));
}

/* O estado de um pedido como a pessoa o lê na Ajuda: o da base, menos um
   caso. Um pedido aceite e por concluir já está «Em resolução» para ela
   (decisão do Martinho de 2026-12-17: tomar, aceitar ou recusar, e só depois
   o resto), mesmo que na base continue 'criado' até alguém lhe responder: o
   'resolucao' da base é também o «em resolução» do scripts/ticket.mjs e do
   kanban (lib/kanban.js:estadoDoPedido), e aceitar não o pode mexer.
   Recebe: t — { status, accepted_at, refused_at }.
   Devolve: 'criado', 'resolucao' ou 'concluido'. */
export function estadoParaAPessoa(t) {
  const s = t && t.status;
  if (s === 'criado' && t.accepted_at != null && t.refused_at == null) return 'resolucao';
  return s;
}
