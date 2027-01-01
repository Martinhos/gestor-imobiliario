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
   Recebe: p — a linha da consulta: { status, created_at, updated_at, reply,
   ultima_de ('pessoa', 'resposta' ou null), ultima_em (ms ou null),
   prorrogado_at (quando se avisou a pessoa de que a resposta sobre os dados
   dela demora mais, ou null) }; agora.
   Devolve: { vez: 'nossa', 'pessoa' ou '' num concluído; desde — o instante
   desde quando espera (null num concluído); atrasado — a primeira resposta
   passou do prazo }. */
export function vezDoPedido(p, agora) {
  if (p.status === 'concluido') return { vez: '', desde: null, atrasado: false };
  // o aviso de que demora mais não é a resposta: ela continua a ser da equipa (KAN-525)
  if (p.prorrogado_at && p.prorrogado_at === p.ultima_em) return { vez: 'nossa', desde: p.created_at, atrasado: false };
  if (p.ultima_de === 'resposta') return { vez: 'pessoa', desde: p.ultima_em, atrasado: false };
  if (p.ultima_de === 'pessoa') return { vez: 'nossa', desde: p.ultima_em, atrasado: !p.reply && passouDoPrazo(p, agora) };
  if (p.reply) return { vez: 'pessoa', desde: p.updated_at, atrasado: false };
  return { vez: 'nossa', desde: p.created_at, atrasado: passouDoPrazo(p, agora) };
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
