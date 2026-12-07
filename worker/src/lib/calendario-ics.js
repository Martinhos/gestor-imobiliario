// A subscrição do calendário do telemóvel (KAN-227): as tarefas por cumprir
// com dia, de uma conta, num iCalendar (RFC 5545) que o Google Calendar, o
// calendário da Samsung ou o do iPhone seguem sozinhos por uma ligação
// secreta (rotas/calendario.js). A escolha do Martinho, de 2026-12-07: a
// subscrição, e não uma cópia de cada tarefa para o calendário.
//
// O que cada evento leva é o mínimo: o nome da tarefa e o do imóvel ou do
// contrato, o dia e a hora. Nunca as notas, nunca os inquilinos, nunca um
// valor. Só entram as tarefas que a conta vê na app: as das casas de que é
// dona ou comproprietária (por ligação ou por grupo, menos as de onde saiu),
// as das casas onde colabora com um cargo que pode editar a ficha
// (permissoes.js:projetarCasa tira as outras), e as dos contratos que o cargo
// deixa ver; com os Imóveis desligados nesta conta não entra nenhuma, e com
// os Contratos desligados as dos contratos ficam de fora (lib/servicos.js).
//
// O texto segue a RFC à letra, porque cada calendário lê-o à sua maneira:
// linhas com CRLF, dobradas a 75 octetos (o UTF-8 nunca partido a meio de um
// carácter), o escape de \ ; , e das mudanças de linha, um UID estável por
// tarefa (o calendário reconhece-a de uma leitura para a outra), o dia sem
// hora em VALUE=DATE (um evento do dia todo) e a hora no fuso de Lisboa,
// com o VTIMEZONE dele.

import { SAIU_DA_CASA, casasDeColaborador } from './acesso.js';
import { projetarCasa, podeVerKind } from './permissoes.js';
import { servicosDesligados, kindsDesligados, casaDesligada } from './servicos.js';

// o fuso dos eventos com hora
export const FUSO = 'Europe/Lisbon';
// quanto dura um evento com hora (a tarefa não tem fim): uma hora, como um
// evento novo no Google Calendar
export const DURACAO_MIN = 60;
// o nome de uma tarefa ou de um registo no evento, no máximo
const MAX_NOME = 200;
// as tarefas de uma conta no ficheiro, no máximo (as mais próximas de hoje)
export const MAX_EVENTOS = 2000;

// O VTIMEZONE de Lisboa: WET no inverno e WEST no verão, com as mudanças no
// último domingo de março (01:00 UTC) e de outubro (02:00 de verão).
const VTIMEZONE_LISBOA = [
  'BEGIN:VTIMEZONE',
  'TZID:' + FUSO,
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0000',
  'TZOFFSETTO:+0100',
  'TZNAME:WEST',
  'DTSTART:19700329T010000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0000',
  'TZNAME:WET',
  'DTSTART:19701025T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

const enc = new TextEncoder();

// Um texto para um valor TEXT do iCalendar (RFC 5545, 3.3.11): a barra, o
// ponto e vírgula e a vírgula com a barra à frente, as mudanças de linha
// em \n, e os outros caracteres de controlo fora (o RFC não os deixa).
// Recebe: s — o texto (qualquer valor; nada vale '').
// Devolve: o texto escapado.
export function escaparTexto(s) {
  return String(s == null ? '' : s)
    .replace(/\r\n?/g, '\n')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
}

// Dobra uma linha de conteúdo (RFC 5545, 3.1): nenhuma linha passa dos 75
// octetos sem contar o CRLF, e cada continuação começa por um espaço (que
// conta). Corta-se entre caracteres, nunca a meio do UTF-8 de um.
// Recebe: linha — a linha inteira, sem CRLF.
// Devolve: a linha dobrada, com CRLF + espaço entre os pedaços.
export function dobrarLinha(linha) {
  const pedacos = [];
  let atual = '', octetos = 0, limite = 75;
  for (const ch of String(linha)) {
    const n = enc.encode(ch).length;
    if (octetos + n > limite) {
      pedacos.push(atual);
      atual = '';
      octetos = 0;
      limite = 74;   // o espaço da continuação é o 75.º
    }
    atual += ch;
    octetos += n;
  }
  pedacos.push(atual);
  return pedacos.join('\r\n ');
}

// Um dia ISO em AAAAMMDD.
// Recebe: iso — 'AAAA-MM-DD'.
// Devolve: o texto.
const diaIcs = (iso) => iso.replace(/-/g, '');

// O dia seguinte a um dia ISO.
// Recebe: iso — 'AAAA-MM-DD'.
// Devolve: 'AAAA-MM-DD'.
export function diaSeguinte(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// A hora de parede de Lisboa somada de uns minutos, no formato do iCalendar.
// Recebe: dia — 'AAAA-MM-DD'; hora — 'HH:MM'; mais — minutos a somar (0).
// Devolve: 'AAAAMMDDTHHMMSS' (o dia muda se a soma passar a meia-noite).
export function horaIcs(dia, hora, mais = 0) {
  const d = new Date(dia + 'T' + hora + ':00Z');
  d.setUTCMinutes(d.getUTCMinutes() + mais);
  return d.toISOString().slice(0, 19).replace(/[-:]/g, '');
}

// Um instante em UTC, no formato do iCalendar (para o DTSTAMP).
// Recebe: ms — o instante.
// Devolve: 'AAAAMMDDTHHMMSSZ'.
export function instanteIcs(ms) {
  return new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
}

// Um dia que existe, em 'AAAA-MM-DD' (o mesmo que o normTarefas do cliente aceita).
// Recebe: v — o valor tal como está na base.
// Devolve: true quando serve.
export function diaValido(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === v;
}

// Uma hora 'HH:MM' das 00:00 às 23:59.
// Recebe: v — o valor tal como está na base.
// Devolve: true quando serve.
export function horaValida(v) {
  const m = /^(\d{2}):(\d{2})$/.exec(typeof v === 'string' ? v : '');
  return !!m && Number(m[1]) <= 23 && Number(m[2]) <= 59;
}

// Um nome aparado e cortado, sem mudanças de linha.
// Recebe: s — o nome (qualquer valor).
// Devolve: o texto (pode ser '').
const nomeCurto = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, MAX_NOME);

// As tarefas com evento de um registo: as por cumprir com um dia que existe.
// A hora só conta se for uma hora (senão o evento é do dia todo).
// Recebe: tarefas — o .tarefas do registo, como está na base; tipo —
// 'imovel' ou 'contrato'; registoId — o id do registo; onde — o nome dele
// no evento.
// Devolve: array de {uid, dia, hora, resumo}.
export function eventosDoRegisto(tarefas, tipo, registoId, onde) {
  const itens = tarefas && typeof tarefas === 'object' && Array.isArray(tarefas.itens) ? tarefas.itens : [];
  const out = [];
  for (const x of itens) {
    if (!x || typeof x !== 'object' || x.feita || !diaValido(x.dia)) continue;
    const nome = nomeCurto(x.nome) || 'Tarefa';
    out.push({
      uid: 'tarefa-' + tipo + '-' + String(registoId) + '-' + String(x.id || ''),
      dia: x.dia,
      hora: horaValida(x.hora) ? x.hora : '',
      resumo: onde ? nome + ' · ' + onde : nome,
    });
  }
  return out;
}

// O nome de uma casa no evento: o nome que lhe deram, ou a morada.
// Recebe: d — o JSON da casa.
// Devolve: o texto (pode ser '').
export const nomeDaCasa = (d) => nomeCurto((d && (d.name || d.address)) || '');

// O nome de um contrato no evento: «Contrato», com o nome que lhe deram (se
// o tem) e a casa. Os inquilinos não vão: o evento leva o mínimo.
// Recebe: c — o JSON do contrato; casa — o nome da casa ('' sem ela).
// Devolve: o texto.
export function nomeDoContrato(c, casa) {
  const n = nomeCurto(c && c.name);
  return ['Contrato' + (n ? ' ' + n : ''), casa].filter(Boolean).join(' · ');
}

// O iCalendar inteiro de uma lista de eventos.
// Recebe: eventos — de eventosDoRegisto; o (opcional) — {agora (ms, para o
// DTSTAMP), dominio (o do UID; 'rendorium.com' por omissão), nome (o do
// calendário)}.
// Devolve: o texto, com CRLF no fim de cada linha (também da última).
export function icsDasTarefas(eventos, o = {}) {
  const dominio = o.dominio || 'rendorium.com';
  const carimbo = instanteIcs(o.agora || Date.now());
  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rendorium//Tarefas//PT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:' + escaparTexto(o.nome || 'Rendorium · tarefas'),
    'X-WR-TIMEZONE:' + FUSO,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];
  if (eventos.some((e) => e.hora)) linhas.push(...VTIMEZONE_LISBOA);
  for (const e of eventos) {
    linhas.push('BEGIN:VEVENT', 'UID:' + escaparTexto(e.uid + '@' + dominio), 'DTSTAMP:' + carimbo);
    if (e.hora) {
      linhas.push('DTSTART;TZID=' + FUSO + ':' + horaIcs(e.dia, e.hora),
        'DTEND;TZID=' + FUSO + ':' + horaIcs(e.dia, e.hora, DURACAO_MIN));
    } else {
      linhas.push('DTSTART;VALUE=DATE:' + diaIcs(e.dia), 'DTEND;VALUE=DATE:' + diaIcs(diaSeguinte(e.dia)),
        'TRANSP:TRANSPARENT');
    }
    linhas.push('SUMMARY:' + escaparTexto(e.resumo), 'END:VEVENT');
  }
  linhas.push('END:VCALENDAR');
  return linhas.map(dobrarLinha).join('\r\n') + '\r\n';
}

// Divide uma lista em pedaços (a D1 limita os parâmetros de uma consulta).
// Recebe: l — a lista; n — o tamanho de cada pedaço.
// Devolve: array de pedaços.
function pedacos(l, n) {
  const out = [];
  for (let i = 0; i < l.length; i += n) out.push(l.slice(i, i + n));
  return out;
}

// As tarefas com evento de uma conta, lidas da base com as regras do
// /api/state (rotas/estado.js): as casas de que é participante inteiras, as
// de colaboração despidas ao que o cargo vê (projetarCasa), os contratos de
// umas e de outras (nas de colaboração, só com contract.view), sem as casas e
// os registos apagados, e sem o que é de um serviço desligado nesta conta.
// Recebe: env — o ambiente (env.DB); userId — o id da conta; hoje
// (opcional) — 'AAAA-MM-DD', o dia que conta para o corte de MAX_EVENTOS.
// Devolve: promessa de array de {uid, dia, hora, resumo}, pelo dia e pela
// hora, no máximo MAX_EVENTOS (os de hoje em diante primeiro).
export async function tarefasDaConta(env, userId, hoje) {
  const desligados = await servicosDesligados(env, userId);
  if (casaDesligada(desligados)) return [];
  const semContratos = kindsDesligados(desligados).has('contract');

  const minhas = (await env.DB.prepare(
    `SELECT h.id, h.data FROM houses h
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
  ).bind(userId).all()).results;
  const colab = await casasDeColaborador(env, userId);
  minhas.forEach((h) => colab.delete(h.id));

  const casas = new Map();   // id → { nome, verContratos }
  const eventos = [];
  const ler = (t) => { try { const d = JSON.parse(t); return d && typeof d === 'object' ? d : null; } catch (e) { return null; } };
  for (const h of minhas) {
    const d = ler(h.data);
    if (!d) continue;
    casas.set(h.id, { nome: nomeDaCasa(d), verContratos: true });
    eventos.push(...eventosDoRegisto(d.tarefas, 'imovel', h.id, nomeDaCasa(d)));
  }
  const colabIds = [...colab.keys()];
  for (const parte of pedacos(colabIds, 50)) {
    const rows = (await env.DB.prepare(
      `SELECT id, data FROM houses WHERE deleted = 0 AND id IN (${parte.map(() => '?').join(',')})`
    ).bind(...parte).all()).results;
    for (const h of rows) {
      const bruto = ler(h.data);
      if (!bruto) continue;
      const perms = colab.get(h.id).perms;
      const d = projetarCasa(bruto, perms);
      casas.set(h.id, { nome: nomeDaCasa(d), verContratos: podeVerKind(perms, 'contract') });
      eventos.push(...eventosDoRegisto(d.tarefas, 'imovel', h.id, nomeDaCasa(d)));
    }
  }

  const comContratos = semContratos ? [] : [...casas.keys()].filter((id) => casas.get(id).verContratos);
  for (const parte of pedacos(comContratos, 50)) {
    const rows = (await env.DB.prepare(
      `SELECT house_id, id, data FROM records
        WHERE deleted = 0 AND kind = 'contract' AND house_id IN (${parte.map(() => '?').join(',')})`
    ).bind(...parte).all()).results;
    for (const r of rows) {
      const c = ler(r.data);
      if (!c) continue;
      eventos.push(...eventosDoRegisto(c.tarefas, 'contrato', r.id, nomeDoContrato(c, casas.get(r.house_id).nome)));
    }
  }

  eventos.sort((a, b) => a.dia.localeCompare(b.dia) || a.hora.localeCompare(b.hora) || a.resumo.localeCompare(b.resumo));
  if (eventos.length <= MAX_EVENTOS) return eventos;
  // de mais: ficam as de hoje em diante e, se sobrar lugar, as mais recentes de antes
  const dia = hoje || new Date().toISOString().slice(0, 10);
  const depois = eventos.filter((e) => e.dia >= dia), antes = eventos.filter((e) => e.dia < dia);
  return antes.slice(Math.max(0, antes.length - Math.max(0, MAX_EVENTOS - depois.length))).concat(depois.slice(0, MAX_EVENTOS));
}
