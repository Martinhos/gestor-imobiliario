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
// A ligação pode levar também (KAN-240, à escolha da pessoa, ESCOLHAS) as
// visitas marcadas — «Visita» e o imóvel, o dia e as horas, nunca quem
// visita nem o contacto — e os planeados — o tipo («Renda a receber», «IMI,
// 2.ª prestação», «Condomínio»…) e o imóvel, no dia em que vence, nunca o
// valor, os inquilinos nem o nome que lhe deram; os que se repetem vão um a
// um, na janela de um mês para trás a doze para a frente. Com as mesmas
// regras de quem vê o quê: as visitas e os planeados de uma casa de
// colaboração só com o visit.view e o rec.view, e nada de um serviço
// desligado.
//
// O texto segue a RFC à letra, porque cada calendário lê-o à sua maneira:
// linhas com CRLF, dobradas a 75 octetos (o UTF-8 nunca partido a meio de um
// carácter), o escape de \ ; , e das mudanças de linha, um UID estável por
// tarefa (o calendário reconhece-a de uma leitura para a outra), o dia sem
// hora em VALUE=DATE (um evento do dia todo) e a hora no fuso de Lisboa,
// com o VTIMEZONE dele.

import { SAIU_DA_CASA, casasDeColaborador } from './acesso.js';
import { projetarCasa, podeVerKind, proximaData } from './permissoes.js';
import { servicosDesligados, kindsDesligados, userKindsDesligados, casaDesligada } from './servicos.js';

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
// Recebe: eventos — de eventosDaConta ({uid, dia, hora, resumo} e, numa
// visita com a hora do fim, fim — sem ele o evento com hora dura
// DURACAO_MIN); o (opcional) — {agora (ms, para o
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
    'X-WR-CALNAME:' + escaparTexto(o.nome || 'Rendorium'),
    'X-WR-TIMEZONE:' + FUSO,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];
  if (eventos.some((e) => e.hora)) linhas.push(...VTIMEZONE_LISBOA);
  for (const e of eventos) {
    linhas.push('BEGIN:VEVENT', 'UID:' + escaparTexto(e.uid + '@' + dominio), 'DTSTAMP:' + carimbo);
    if (e.hora) {
      linhas.push('DTSTART;TZID=' + FUSO + ':' + horaIcs(e.dia, e.hora),
        'DTEND;TZID=' + FUSO + ':' + (e.fim ? horaIcs(e.dia, e.fim) : horaIcs(e.dia, e.hora, DURACAO_MIN)));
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

/* ----------------------- as visitas e os planeados ----------------------- */

// o que a ligação pode levar, pela ordem em que se guarda (migração 0038)
export const ESCOLHAS = ['tarefas', 'visitas', 'planeados'];
// a janela dos planeados: das ocorrências de há um mês às dos próximos 12
// meses (os que se repetem vão um a um, pela aritmética da app)
export const JANELA_ANTES_DIAS = 31;
export const JANELA_MESES = 12;
// as ocorrências de um planeado no ficheiro, no máximo (um semanal dá 57 na janela)
export const MAX_POR_PLANEADO = 60;
// as voltas no máximo para chegar à janela, num planeado com o próximo muito para trás
const MAX_VOLTAS = 3000;

// A escolha guardada, lida com cuidado: só os nomes que existem, pela ordem
// de ESCOLHAS, sem repetidos.
// Recebe: v — o texto da coluna leva (ou uma lista; qualquer outro valor).
// Devolve: array (pode ser vazio).
export function lerEscolha(v) {
  const l = Array.isArray(v) ? v.map(String) : String(v == null ? '' : v).split(',');
  const s = new Set(l.map((x) => x.trim()));
  return ESCOLHAS.filter((x) => s.has(x));
}

// Um dia somado de n dias.
// Recebe: iso — 'AAAA-MM-DD'; n — os dias (negativo recua).
// Devolve: 'AAAA-MM-DD'.
function somarDias(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// A janela dos planeados à volta de um dia: JANELA_ANTES_DIAS para trás e
// JANELA_MESES para a frente, somados de uma vez (mês a mês, o 31 de janeiro
// ficava preso no 28 de fevereiro).
// Recebe: hoje — 'AAAA-MM-DD'.
// Devolve: {de, ate} em 'AAAA-MM-DD' (as duas inclusive).
export function janelaDosPlaneados(hoje) {
  const [y, m, d] = hoje.split('-').map(Number);
  const total = m - 1 + JANELA_MESES, ano = y + Math.floor(total / 12), mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const ate = ano + '-' + String(mes).padStart(2, '0') + '-' + String(Math.min(d, ultimo)).padStart(2, '0');
  return { de: somarDias(hoje, -JANELA_ANTES_DIAS), ate };
}

// O evento de uma visita marcada: «Visita» e o imóvel, o dia e as horas.
// Nunca quem visita, o contacto, os comentários nem o desfecho. Só as
// agendadas (as realizadas, as faltas e as canceladas não vão) com um dia
// que existe; sem hora de início é do dia todo, e a hora do fim só conta
// depois da do início.
// Recebe: v — o JSON da visita; casaId — o id do imóvel; onde — o nome dele.
// Devolve: o evento {uid, dia, hora, fim, resumo}, ou null.
export function eventoDaVisita(v, casaId, onde) {
  if (!v || typeof v !== 'object') return null;
  if ((v.estado || 'agendada') !== 'agendada' || !diaValido(v.date)) return null;
  const hora = horaValida(v.start) ? v.start : '';
  return {
    uid: 'visita-' + String(casaId) + '-' + String(v.id || ''),
    dia: v.date,
    hora,
    fim: hora && horaValida(v.end) && v.end > hora ? v.end : '',
    resumo: onde ? 'Visita · ' + onde : 'Visita',
  };
}

// O que um planeado é, dito pelo tipo: nunca o nome que lhe deram (o da
// renda leva os inquilinos, e um feito à mão pode levar quem quer que seja),
// nem o valor.
// Recebe: r — o JSON do planeado; nImi — quantas prestações do IMI tem o
// imóvel dele (para «IMI, 2.ª prestação»).
// Devolve: o texto.
export function tipoDoPlaneado(r, nImi) {
  const t = (r && r.tx && typeof r.tx === 'object') ? r.tx : {};
  if (t.contractId && t.kind === 'income') return 'Renda a receber';
  if (t.propRec === 'imi') {
    const n = Number(t.propRecN) || 0;
    return nImi > 1 && n > 0 ? 'IMI, ' + n + '.ª prestação' : 'IMI';
  }
  if (t.propRec === 'condominio') return 'Condomínio';
  if (t.propRec === 'seguro') return 'Seguro';
  if (t.loanId || t.kind === 'loan') return 'Prestação da hipoteca';
  if (t.kind === 'income') return 'Receita planeada';
  if (t.kind === 'expense') return 'Despesa planeada';
  return 'Planeado';
}

// O contrato está em vigor no mês, para os encargos que põe a cargo do
// inquilino? A regra da app (planeados.js:ctEmVigorNoMes) com o que o
// servidor sabe sem as regras do IRS: do mês do início ao do fim marcado
// (fisco.cessacao, KAN-577) ou, sem ele, ao do termo, e não terminado. Erra só para o lado de mostrar: um contrato renovado depois do
// termo deixa de suspender aqui e o encargo aparece no calendário.
// Recebe: c — o JSON do contrato; mes — 'AAAA-MM'.
// Devolve: true ou false.
function contratoEmVigor(c, mes) {
  if (!c || c.active === false) return false;
  const ini = typeof c.start === 'string' ? c.start.slice(0, 7) : '';
  if (ini && mes < ini) return false;
  const fim = String((c.fisco && c.fisco.cessacao && c.fisco.cessacao.data) || c.end || '').slice(0, 7);
  return !fim || mes <= fim;
}

// A k-ésima ocorrência de um planeado a contar do próximo vencimento, a mesma
// conta da app (web/app/planeados.js:recDataN): a semana são 7 dias; o mês, o
// trimestre e o ano contam meses, com o dia do r.next preso ao último do mês.
// Recebe: r — o JSON do planeado ({next, every}); k — quantas à frente (≥ 0).
// Devolve: 'AAAA-MM-DD'.
export function ocorrencia(r, k) {
  if (r.every === 'week') return somarDias(r.next, 7 * k);
  const [a, m, d] = r.next.split('-').map(Number);
  const alvo = m - 1 + k * (r.every === 'year' ? 12 : r.every === 'quarter' ? 3 : 1);
  const ultimo = new Date(Date.UTC(a, alvo + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, alvo, Math.min(d, ultimo))).toISOString().slice(0, 10);
}

// As ocorrências de um planeado na janela, como eventos. Começa no próximo
// vencimento (r.next) e anda pelo passo dele (ocorrencia) até ao fim do
// planeado (r.end), ao dia da venda do imóvel e ao fim da janela; os
// silenciados não vão, nem as ocorrências de um encargo que um contrato em
// vigor põe a cargo do inquilino (planeados.js:recSuspensaPeloInquilino).
// Uma vez só («once») dá uma. O resumo é o tipo (tipoDoPlaneado) e o imóvel, com o quarto do
// contrato da renda.
// O uid leva a data que o evento tinha antes do KAN-587, encadeada mês a mês
// (permissoes.js:proximaData: depois de fevereiro, o 31 ficava no 28). Só
// difere do dia nos planeados de 29 a 31, e é o que faz um evento que já está
// no telemóvel mudar de dia em vez de aparecer outro ao lado.
// Recebe: r — o JSON do planeado; o — {janela ({de, ate}), onde (o nome do
// imóvel, '' sem ele), vendido ('AAAA-MM-DD' ou ''), contratos (os JSON
// dos contratos do imóvel que a conta vê), nImi, quarto (id → nome)}.
// Devolve: array de {uid, dia, hora, resumo} (do dia todo).
export function eventosDoPlaneado(r, o) {
  if (!r || typeof r !== 'object' || r.muted || !diaValido(r.next)) return [];
  const t = (r.tx && typeof r.tx === 'object') ? r.tx : {};
  const fim = diaValido(r.end) ? r.end : '';
  const vendido = diaValido(o.vendido) ? o.vendido : '';
  const contratos = Array.isArray(o.contratos) ? o.contratos : [];
  const encargo = t.kind === 'expense' && typeof t.propRec === 'string' ? t.propRec : '';
  const comEncargo = encargo ? contratos.filter((c) => Array.isArray(c.encargosInquilino) && c.encargosInquilino.indexOf(encargo) > -1) : [];
  const ct = t.contractId ? contratos.find((c) => c && c.id === t.contractId) : null;
  const quarto = ct && ct.roomId && o.quartos ? nomeCurto(o.quartos[ct.roomId]) : '';
  const resumo = [tipoDoPlaneado(r, o.nImi), o.onde || '', quarto].filter(Boolean).join(' · ');
  const out = [];
  let marca = r.next;
  for (let k = 0; k < MAX_VOLTAS && out.length < MAX_POR_PLANEADO; k++) {
    const d = ocorrencia(r, k);
    if (d > o.janela.ate) break;
    if (fim && d > fim) break;
    if (vendido && d > vendido) break;
    if (d >= o.janela.de && !comEncargo.some((c) => contratoEmVigor(c, d.slice(0, 7)))) {
      out.push({ uid: 'planeado-' + String(r.id || '') + '-' + marca, dia: d, hora: '', resumo });
    }
    if (r.every === 'once') break;
    marca = proximaData(marca, r.every);
  }
  return out;
}

/* ------------------------------ a conta ---------------------------------- */

// Os eventos de uma conta, lidos da base com as regras do /api/state
// (rotas/estado.js): as casas de que é participante inteiras, as de
// colaboração despidas ao que o cargo vê (projetarCasa: as tarefas só com
// house.edit; as visitas, os planeados e os contratos só com o .view de
// cada um), sem as casas e os registos apagados, e sem o que é de um
// serviço desligado nesta conta. Os planeados sem imóvel (user_records)
// vêm da própria conta, e não precisam dos Imóveis.
// Recebe: env — o ambiente (env.DB); userId — o id da conta; hoje
// (opcional) — 'AAAA-MM-DD' (o corte de MAX_EVENTOS e a janela dos
// planeados); leva (opcional) — o que vai (ESCOLHAS; por omissão só as
// tarefas).
// Devolve: promessa de array de {uid, dia, hora, fim?, resumo}, pelo dia e
// pela hora, no máximo MAX_EVENTOS (os de hoje em diante primeiro).
export async function eventosDaConta(env, userId, hoje, leva) {
  const quer = new Set(lerEscolha(leva == null ? ['tarefas'] : leva));
  const dia = hoje || new Date().toISOString().slice(0, 10);
  const desligados = await servicosDesligados(env, userId);
  const kindsOff = kindsDesligados(desligados);
  const semCasas = casaDesligada(desligados);
  const semContratos = kindsOff.has('contract');
  const tarefas = quer.has('tarefas');
  const visitas = quer.has('visitas') && !kindsOff.has('visit');
  const planeados = quer.has('planeados') && !kindsOff.has('rec');
  const janela = janelaDosPlaneados(dia);
  const eventos = [];
  const ler = (t) => { try { const d = JSON.parse(t); return d && typeof d === 'object' ? d : null; } catch (e) { return null; } };

  if (!semCasas && (tarefas || visitas || planeados)) {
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

    // id → {nome, d (o JSON como a conta o vê), perms (null: participante)}
    const casas = new Map();
    for (const h of minhas) {
      const d = ler(h.data);
      if (d) casas.set(h.id, { nome: nomeDaCasa(d), d, perms: null });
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
        casas.set(h.id, { nome: nomeDaCasa(d), d, perms });
      }
    }
    // a casa deixa ver este kind? (participante: tudo; colaboração: o .view)
    const ve = (id, kind) => { const c = casas.get(id); return !!c && (!c.perms || podeVerKind(c.perms, kind)); };
    // os registos de um kind das casas que o deixam ver
    const registos = async (kind) => {
      const ids = [...casas.keys()].filter((id) => ve(id, kind));
      const out = [];
      for (const parte of pedacos(ids, 50)) {
        const rows = (await env.DB.prepare(
          `SELECT house_id, id, data FROM records
            WHERE deleted = 0 AND kind = ? AND house_id IN (${parte.map(() => '?').join(',')})`
        ).bind(kind, ...parte).all()).results;
        for (const r of rows) { const d = ler(r.data); if (d) out.push({ casa: r.house_id, id: r.id, d }); }
      }
      return out;
    };

    if (tarefas) for (const [id, c] of casas) eventos.push(...eventosDoRegisto(c.d.tarefas, 'imovel', id, c.nome));
    const contratos = !semContratos && (tarefas || planeados) ? await registos('contract') : [];
    if (tarefas) {
      for (const r of contratos) eventos.push(...eventosDoRegisto(r.d.tarefas, 'contrato', r.id, nomeDoContrato(r.d, casas.get(r.casa).nome)));
    }
    if (visitas) {
      for (const r of await registos('visit')) {
        const e = eventoDaVisita(Object.assign({}, r.d, { id: r.d.id || r.id }), r.casa, casas.get(r.casa).nome);
        if (e) eventos.push(e);
      }
    }
    if (planeados) {
      const recs = await registos('rec');
      for (const r of recs) {
        const c = casas.get(r.casa);
        const quartos = {};
        (Array.isArray(c.d.rooms) ? c.d.rooms : []).forEach((q) => { if (q && q.id) quartos[q.id] = q.name; });
        eventos.push(...eventosDoPlaneado(Object.assign({}, r.d, { id: r.d.id || r.id }), {
          janela,
          onde: c.nome,
          vendido: c.d.vendido,
          contratos: contratos.filter((x) => x.casa === r.casa).map((x) => Object.assign({}, x.d, { id: x.d.id || x.id })),
          nImi: recs.filter((x) => x.casa === r.casa && x.d.tx && x.d.tx.propRec === 'imi').length,
          quartos,
        }));
      }
    }
  }

  // os planeados sem imóvel: os da própria conta
  if (planeados && !userKindsDesligados(desligados).has('rec')) {
    const rows = (await env.DB.prepare(
      "SELECT id, data FROM user_records WHERE user_id = ? AND kind = 'rec' AND deleted = 0"
    ).bind(userId).all()).results;
    for (const r of rows) {
      const d = ler(r.data);
      if (!d || (d.tx && d.tx.propertyId)) continue;
      eventos.push(...eventosDoPlaneado(Object.assign({}, d, { id: d.id || r.id }), { janela, onde: '', vendido: '', contratos: [], nImi: 0 }));
    }
  }

  eventos.sort((a, b) => a.dia.localeCompare(b.dia) || a.hora.localeCompare(b.hora) || a.resumo.localeCompare(b.resumo) || a.uid.localeCompare(b.uid));
  if (eventos.length <= MAX_EVENTOS) return eventos;
  // de mais: ficam os de hoje em diante e, se sobrar lugar, os mais recentes de antes
  const depois = eventos.filter((e) => e.dia >= dia), antes = eventos.filter((e) => e.dia < dia);
  return antes.slice(Math.max(0, antes.length - Math.max(0, MAX_EVENTOS - depois.length))).concat(depois.slice(0, MAX_EVENTOS));
}

// As tarefas com evento de uma conta (eventosDaConta só com as tarefas).
// Recebe: env — o ambiente (env.DB); userId — o id da conta; hoje
// (opcional) — 'AAAA-MM-DD', o dia que conta para o corte de MAX_EVENTOS.
// Devolve: promessa de array de {uid, dia, hora, resumo}.
export function tarefasDaConta(env, userId, hoje) {
  return eventosDaConta(env, userId, hoje, ['tarefas']);
}
