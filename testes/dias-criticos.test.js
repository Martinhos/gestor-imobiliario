// Os fluxos principais nos dias em que as contas viram (KAN-486): o fim de
// janeiro, o 28 e o 29 de fevereiro de um ano bissexto, os dois dias da
// mudança da hora, a passagem de ano e o fim do prazo do IRS. Cada dia corre
// às 23:30 e às 00:30, em Lisboa, nos Açores e em UTC, e as duas horas são do
// mesmo dia para quem usa a app: a tabela DIAS diz o que se devia ver nele, e
// foi feita à mão, a partir dos dados do monta, e não da saída da app.
//
// O fuso muda-se no processo (process.env.TZ, que o Node relê a cada troca);
// o primeiro teste de cada fuso confere que mudou mesmo. O servidor corre em
// UTC e recebe o instante; o «hoje» dele é o de Lisboa nos avisos de atraso e
// o de UTC no calendário do telemóvel.
//
// A app carrega-se uma vez por fuso, no primeiro dia, e o relógio dela anda de
// dia para dia: o que se leia ao carregar e não na hora fica no dia velho, e vê-se.

import { test, describe, before, after, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';

import worker from '../worker/src/index.js';
import { atrasosPorPessoa, hojeEmLisboa } from '../worker/src/lib/avisos-atraso.js';
import { carregarTudo, limpar, repor, relogioFixo, igual, perto } from './arnes.js';
import { ambiente, conta, casa, registo, pedir, resp } from './lib/api.js';

const TZ_DE_ANTES = process.env.TZ;
const HORAS = ['00:30', '23:30'];
const zeros = (n) => Array(n).fill(0);

/* Os fusos: o desvio em minutos do getTimezoneOffset em janeiro e em julho, e
   a que horas de cada dia sai o email dos atrasos (a partir das 9h de Lisboa).
   Às 23:30 dos Açores já passa da meia-noite em Lisboa; às 23:30 UTC também,
   mas só no verão. */
const FUSOS = [
  { tz: 'Europe/Lisbon', nome: 'Lisboa', inverno: 0, verao: -60, email: () => true },
  { tz: 'Atlantic/Azores', nome: 'Açores', inverno: 60, verao: 0, email: () => false },
  { tz: 'UTC', nome: 'UTC', inverno: 0, verao: 0, email: (d) => !d.noiteDeVerao },
];

/* O que se devia ver em cada dia, com os dados do monta.
   plan — [por confirmar, em atraso] de cada planeado (sem ele, [0, 0]): a
     renda no dia 1, o condomínio no último dia do mês, os semanais, a janela
     que fecha a 28 de março.
   ano — o ano dos indicadores; receita, despesas — os do ano até ao dia;
     anual — o resultado levado a 12 meses (× 12 ÷ meses decorridos), ou o dos
     12 meses anteriores enquanto o ano não tem rendas.
   meses — o primeiro e o último dos 12 meses; ent, sai — o que entrou e saiu
     em cada um; janeiro — em que coluna está a divisão do ano.
   irs — [o ano que a Declaração mostra, as rendas dele]; prazo — o do IRS no
     «Pede atenção»; m44 — o do Modelo 44, que acaba no fim de fevereiro.
   agenda — os dias com planeados no mês em vista.
   telefone — as rendas à volta do dia no calendário do telemóvel.
   noiteDeVerao — às 23:30 UTC já é o dia seguinte em Lisboa. */
const DIAS = {
  '2026-12-31': { plan: { COND: [1, 0] },
    ano: 2026, receita: 7700, despesas: 50, anual: 7650,
    meses: ['2026-01', '2026-12'], ent: [...Array(11).fill(600), 1100], sai: [...zeros(11), 50], janeiro: null,
    irs: [2026, 7700], prazo: null, m44: 'Passou há 306 dias',
    agenda: ['2026-12-31'], telefone: ['2027-01-01'] },
  '2027-01-01': { plan: { RENDA: [1, 0], COND: [1, 1] },
    ano: 2027, receita: 500, despesas: 80, anual: 5040,
    meses: ['2026-02', '2027-01'], ent: [...Array(10).fill(600), 1100, 500], sai: [...zeros(10), 50, 80], janeiro: 11,
    irs: [2026, 7700], prazo: null, m44: null,
    agenda: ['2027-01-01', '2027-01-31'], telefone: ['2027-01-01', '2027-02-01'] },
  '2027-01-31': { plan: { RENDA: [1, 1], COND: [2, 1] },
    ano: 2027, receita: 500, despesas: 180, anual: 3840,
    meses: ['2026-02', '2027-01'], ent: [...Array(10).fill(600), 1100, 500], sai: [...zeros(10), 50, 180], janeiro: 11,
    irs: [2026, 7700], prazo: null, m44: 'Faltam 28 dias',
    agenda: ['2027-01-01', '2027-01-31'], telefone: ['2027-01-01', '2027-02-01'] },
  '2027-02-01': { plan: { RENDA: [2, 1], COND: [2, 2] },
    ano: 2027, receita: 500, despesas: 220, anual: 1680,
    meses: ['2026-03', '2027-02'], ent: [...Array(9).fill(600), 1100, 500, 0], sai: [...zeros(9), 50, 180, 40], janeiro: 10,
    irs: [2026, 7700], prazo: null, m44: 'Faltam 27 dias',
    agenda: ['2027-02-01', '2027-02-28'], telefone: ['2027-02-01', '2027-03-01'] },
  // a hora avança nesta madrugada; nos Açores as 00:30 não existem, e o relógio salta para a 01:30
  '2027-03-28': { noiteDeVerao: true,
    plan: { RENDA: [3, 3], COND: [3, 3], SEMANAL_MAR: [2, 1], JANELA: [1, 0] },
    ano: 2027, receita: 500, despesas: 230, anual: 1080,
    meses: ['2026-04', '2027-03'], ent: [...Array(8).fill(600), 1100, 500, 0, 0], sai: [...zeros(8), 50, 180, 40, 10], janeiro: 9,
    irs: [2026, 7700], prazo: null, m44: 'Passou há 28 dias',
    agenda: ['2027-03-01', '2027-03-21', '2027-03-27', '2027-03-28', '2027-03-31'], telefone: ['2027-03-01', '2027-04-01'] },
  '2027-06-29': { noiteDeVerao: true,
    plan: { RENDA: [6, 6], COND: [6, 6], SEMANAL_MAR: [4, 4], JANELA: [1, 1] },
    ano: 2027, receita: 500, despesas: 230, anual: 540,
    meses: ['2026-07', '2027-06'], ent: [...Array(5).fill(600), 1100, 500, ...zeros(5)], sai: [...zeros(5), 50, 180, 40, 10, 0, 0, 0], janeiro: 6,
    irs: [2026, 7700], prazo: 'Falta 1 dia', m44: 'Passou há 121 dias',
    agenda: ['2027-06-01', '2027-06-30'], telefone: ['2027-06-01', '2027-07-01'] },
  '2027-06-30': { noiteDeVerao: true,
    plan: { RENDA: [6, 6], COND: [7, 6], SEMANAL_MAR: [4, 4], JANELA: [1, 1] },
    ano: 2027, receita: 500, despesas: 255, anual: 490,
    meses: ['2026-07', '2027-06'], ent: [...Array(5).fill(600), 1100, 500, ...zeros(5)], sai: [...zeros(5), 50, 180, 40, 10, 0, 0, 25], janeiro: 6,
    irs: [2026, 7700], prazo: 'É hoje', m44: 'Passou há 122 dias',
    agenda: ['2027-06-01', '2027-06-30'], telefone: ['2027-06-01', '2027-07-01'] },
  '2027-07-01': { noiteDeVerao: true,
    plan: { RENDA: [7, 6], COND: [7, 7], SEMANAL_MAR: [4, 4], JANELA: [1, 1] },
    ano: 2027, receita: 1000, despesas: 255, anual: 1277.14,
    meses: ['2026-08', '2027-07'], ent: [...Array(4).fill(600), 1100, 500, ...zeros(5), 500], sai: [...zeros(4), 50, 180, 40, 10, 0, 0, 25, 0], janeiro: 5,
    irs: [2027, 1000], prazo: null, m44: 'Passou há 123 dias',
    agenda: ['2027-07-01', '2027-07-31'], telefone: ['2027-07-01', '2027-08-01'] },
  // a hora atrasa nesta madrugada: nos Açores as 00:30 acontecem duas vezes
  '2027-10-31': { plan: { RENDA: [10, 10], COND: [11, 10], SEMANAL_MAR: [4, 4], SEMANAL_OUT: [2, 1], JANELA: [1, 1] },
    ano: 2027, receita: 1000, despesas: 270, anual: 876,
    meses: ['2026-11', '2027-10'], ent: [600, 1100, 500, ...zeros(5), 500, 0, 0, 0], sai: [0, 50, 180, 40, 10, 0, 0, 25, 0, 0, 0, 15], janeiro: 2,
    irs: [2027, 1000], prazo: null, m44: 'Passou há 245 dias',
    agenda: ['2027-10-01', '2027-10-24', '2027-10-31'], telefone: ['2027-10-01', '2027-11-01'] },
  '2028-02-28': { plan: { RENDA: [14, 14], COND: [14, 14], SEMANAL_MAR: [4, 4], SEMANAL_OUT: [3, 3], JANELA: [1, 1] },
    // sem rendas em 2028, o resultado é o de fevereiro de 2027 a janeiro de 2028: 500 − (40 + 10 + 25 + 15 + 5)
    ano: 2028, receita: 0, despesas: 30, anual: 405,
    meses: ['2027-03', '2028-02'], ent: [0, 0, 0, 0, 500, ...zeros(7)], sai: [10, 0, 0, 25, 0, 0, 0, 15, 0, 5, 0, 30], janeiro: 10,
    irs: [2027, 1000], prazo: null, m44: 'Falta 1 dia',
    agenda: ['2028-02-01', '2028-02-29'], telefone: ['2028-02-01', '2028-03-01'] },
  '2028-02-29': { plan: { RENDA: [14, 14], COND: [15, 14], SEMANAL_MAR: [4, 4], SEMANAL_OUT: [3, 3], JANELA: [1, 1] },
    ano: 2028, receita: 500, despesas: 100, anual: 2400,
    meses: ['2027-03', '2028-02'], ent: [0, 0, 0, 0, 500, ...zeros(6), 500], sai: [10, 0, 0, 25, 0, 0, 0, 15, 0, 5, 0, 100], janeiro: 10,
    irs: [2027, 1000], prazo: null, m44: 'É hoje',
    agenda: ['2028-02-01', '2028-02-29'], telefone: ['2028-02-01', '2028-03-01'] },
  '2028-03-01': { plan: { RENDA: [15, 14], COND: [15, 15], SEMANAL_MAR: [4, 4], SEMANAL_OUT: [3, 3], JANELA: [1, 1] },
    ano: 2028, receita: 500, despesas: 120, anual: 1520,
    meses: ['2027-04', '2028-03'], ent: [0, 0, 0, 500, ...zeros(6), 500, 0], sai: [0, 0, 25, 0, 0, 0, 15, 0, 5, 0, 100, 20], janeiro: 9,
    irs: [2027, 1000], prazo: null, m44: 'Passou há 1 dia',
    agenda: ['2028-03-01', '2028-03-31'], telefone: ['2028-03-01', '2028-04-01'] },
};

/* ------------------------------ os dados ------------------------------- */

// o segundo contrato paga quando calha (500 €), e as despesas caem nos dias críticos: [data, euros]
const RENDAS_SOLTAS = ['2026-12-31', '2027-01-01', '2027-07-01', '2028-02-29'];
const DESPESAS = [['2026-12-31', 50], ['2027-01-01', 80], ['2027-01-31', 100], ['2027-02-01', 40], ['2027-03-28', 10],
  ['2027-06-30', 25], ['2027-10-31', 15], ['2027-12-31', 5], ['2028-02-28', 30], ['2028-02-29', 70], ['2028-03-01', 20]];
// os planeados à mão; o da renda (RENDA) cria-o a app a partir do contrato
const PLANEADOS = [
  { id: 'COND', name: 'Condomínio', every: 'month', next: '2026-12-31', euros: 30 },
  { id: 'SEMANAL_MAR', name: 'Limpeza de março', every: 'week', next: '2027-03-21', end: '2027-04-11', euros: 10 },
  { id: 'SEMANAL_OUT', name: 'Limpeza de outubro', every: 'week', next: '2027-10-24', end: '2027-11-07', euros: 10 },
  { id: 'JANELA', name: 'Vistoria', every: 'once', next: '2027-03-27', until: '2027-03-28', euros: 5 },
];
const molde = (p) => ({ id: p.id, name: p.name, every: p.every, next: p.next, until: p.until || '', end: p.end || '', muted: false,
  tx: { kind: 'expense', label: p.name, amount: p.euros, category: 'Manutenção e reparações', propertyId: 'P1' } });

/* Uma casa com dois contratos: o C1 (600 €, dia 1) com as rendas de janeiro a
   dezembro de 2026 registadas e nenhuma daí para a frente; o C2, sem
   planeado. Os movimentos são os que já aconteceram até ao dia.
   Recebe: app — o proxy; dia — 'AAAA-MM-DD'.
   Devolve: nada. */
function monta(app, dia) {
  const db = limpar(app);
  app.definirServicosDesligados([]);
  ['render', 'buildNav', 'save', 'toast', 'avisoComVer', 'refreshDetail'].forEach((n) => { app[n] = () => {}; });
  db.settings.irs = app.normIrsDefs({ porAno: { 2025: { dispensaRecibos: true } } });
  db.properties.push(app.normProp({ id: 'P1', name: 'T2', value: 120000, purchase: 90000 }));
  db.contracts.push(app.normContract({ id: 'C1', propertyId: 'P1', rent: 600, start: '2026-01-01', payDay: 1, fisco: { estado: 'declarado', numero: '1' } }));
  db.contracts.push(app.normContract({ id: 'C2', propertyId: 'P1', rent: 500, start: '2026-12-01', payDay: 1, autoRec: false, fisco: { estado: 'declarado', numero: '2' } }));
  const renda = (id, contractId, date, amount) => ({ id, kind: 'income', label: 'Renda', category: 'Rendas', amount, propertyId: 'P1', contractId, date });
  const txs = [{ ...renda('antiga', 'C2', '2025-12-10', 1) }];
  for (let m = 1; m <= 12; m++) txs.push(renda('r' + m, 'C1', '2026-' + String(m).padStart(2, '0') + '-01', 600));
  RENDAS_SOLTAS.forEach((d, i) => txs.push(renda('s' + i, 'C2', d, 500)));
  DESPESAS.forEach(([date, amount], i) => txs.push({ id: 'd' + i, kind: 'expense', label: 'Despesa', category: 'Manutenção e reparações', amount, propertyId: 'P1', date }));
  txs.filter((t) => t.date <= dia).forEach((t) => db.transactions.push(app.normTx(t)));
  PLANEADOS.forEach((p) => db.recurring.push(app.normRec(molde(p))));
  app.syncContractRec(db.contracts[0]);
}

/* Um planeado pelo nome da tabela.
   Recebe: app; id — 'RENDA' (o automático do C1) ou o id.
   Devolve: o planeado. */
const plan = (app, id) => (id === 'RENDA' ? app.ctRecOf(app.db.contracts[0]) : app.db.recurring.find((r) => r.id === id));

/* Os planeados por confirmar e em atraso, como a tabela os diz.
   Recebe: app.
   Devolve: {id: [por confirmar, em atraso]}, só com os que pedem alguma coisa. */
function pedidos(app) {
  const out = {};
  for (const id of ['RENDA', ...PLANEADOS.map((p) => p.id)]) {
    const r = plan(app, id), v = [app.recDatasPorConfirmar(r).length, app.recDatasEmAtraso(r).length];
    if (v[0] || v[1]) out[id] = v;
  }
  return out;
}

/* O prazo de um tipo no «Pede atenção», dito como o selo o diz.
   Recebe: app; tipo — 'irs' ou 'modelo44'.
   Devolve: o texto, ou null sem esse prazo. */
function prazo(app, tipo) {
  const p = app.prazosAtivos().find((x) => x.tipo === tipo);
  return p ? app.pzQuando(p) : null;
}

/* O texto de um HTML, com os espaços normais.
   Recebe: html.
   Devolve: o texto numa linha. */
const texto = (html) => html.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0\u202f]+/g, ' ');

/* A conta do servidor: a casa, o contrato e os planeados tal como a app os
   grava, com o email confirmado e a ligação do calendário criada.
   Devolve: {env, quem, caminho} — caminho o do iCalendar. */
async function contaNoServidor() {
  const env = ambiente({ RESEND_API_KEY: 'chave' });
  const quem = await conta(env, 'Dona');
  await env.DB.prepare('UPDATE users SET email_verified_at = created_at WHERE id = ?').bind(quem.id).run();
  await casa(env, quem, 'P1', { name: 'T2' });
  await registo(env, 'P1', 'contract', 'C1', { propertyId: 'P1', rent: 600, start: '2026-01-01', payDay: 1, active: true }, quem);
  await registo(env, 'P1', 'rec', 'RENDA', { name: 'Renda', every: 'month', next: '2027-01-01', until: '', end: '', muted: false, auto: true,
    tx: { kind: 'income', label: 'Renda', category: 'Rendas', amount: 600, propertyId: 'P1', contractId: 'C1' } }, quem);
  for (const p of PLANEADOS) await registo(env, 'P1', 'rec', p.id, molde(p), quem);
  const l = await resp(pedir(env, quem, '/api/conta/calendario', 'POST'));
  return { env, quem, caminho: new URL(l.endereco).pathname };
}

/* Os dias de um planeado no calendário do telemóvel, lido a uma hora.
   Recebe: s — a conta do servidor; ms — o instante; id — o do planeado.
   Devolve: promessa dos dias 'AAAA-MM-DD', por ordem. */
async function noTelefone(s, ms, id) {
  mock.timers.enable({ apis: ['Date'], now: ms });
  try {
    await s.env.DB.prepare('DELETE FROM rate_limits').run();
    const r = await pedir(s.env, null, s.caminho);
    assert.equal(r.status, 200);
    return (await r.text()).split('BEGIN:VEVENT').slice(1).map((v) => v.replace(/\r\n[ \t]/g, ''))
      .filter((v) => v.includes('UID:planeado-' + id + '-'))
      .map((v) => /DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/.exec(v).slice(1).join('-'));
  } finally { mock.timers.reset(); }
}

/* O cron de hora a hora, e se dele saiu o email dos atrasos.
   Recebe: s — a conta do servidor; ms — o instante.
   Devolve: promessa de true ou false. */
async function saiuEmail(s, ms) {
  const antes = globalThis.fetch, fundo = [];
  globalThis.fetch = async (url) => new Response('{"id":"e1"}', { status: String(url).includes('api.resend.com') ? 200 : 404 });
  mock.timers.enable({ apis: ['Date'], now: ms });
  try {
    await s.env.DB.prepare('DELETE FROM avisos_atraso').run();
    await worker.scheduled({ cron: '0 * * * *', scheduledTime: ms }, s.env, { waitUntil(p) { fundo.push(p); } });
    await Promise.all(fundo);
    return (await s.env.DB.prepare('SELECT COUNT(*) AS n FROM avisos_atraso').first()).n > 0;
  } finally { mock.timers.reset(); globalThis.fetch = antes; }
}

/* Põe a app num dia e numa hora, como o primeiro desenho desse dia a põe.
   Recebe: app; quando — 'AAAA-MM-DDTHH:MM'.
   Devolve: nada. */
function poeNoDia(app, quando) { app.Date = relogioFixo(quando); app.acertarAno(); }

/* ------------------------------- os dias -------------------------------- */

for (const f of FUSOS) {
  describe('KAN-486: os dias críticos em ' + f.nome, () => {
    let servidor, app;
    before(async () => { process.env.TZ = f.tz; app = carregarTudo({ hoje: '2026-12-31T00:30' }); servidor = await contaNoServidor(); });
    after(() => { if (TZ_DE_ANTES === undefined) delete process.env.TZ; else process.env.TZ = TZ_DE_ANTES; });

    test('o processo está neste fuso, com a mudança da hora', () => {
      assert.equal(new Date(2027, 0, 15).getTimezoneOffset(), f.inverno);
      assert.equal(new Date(2027, 6, 15).getTimezoneOffset(), f.verao);
    });

    for (const [dia, d] of Object.entries(DIAS)) {
      for (const hora of HORAS) {
        describe(dia + ' às ' + hora, () => {
          beforeEach(() => { poeNoDia(app, dia + 'T' + hora); monta(app, dia); });
          afterEach(() => repor(app));

          test('a renda do mês e os planeados: quantos por confirmar e quantos em atraso', () => {
            assert.equal(app.today(), dia);
            igual(pedidos(app), d.plan);
          });

          test('o acumulado do ano: a receita, o fluxo de caixa e o resultado levado a 12 meses', () => {
            const m = app.metrics(app.YEAR, null, { share: true });
            assert.equal(app.YEAR, d.ano);
            perto(m.income, d.receita); perto(m.op, d.despesas); perto(m.noiAnual, d.anual);
            const html = app.vDashboard();
            assert.match(texto(html), new RegExp('Fluxo de caixa acumulado ' + d.ano));
            assert.doesNotMatch(html, /NaN|undefined|Infinity/);
          });

          test('os gráficos dos 12 meses: os meses, o que entrou e saiu em cada um e a divisão do ano', () => {
            const j = app.janelaMeses(), s = app.vgSeriesDaJanela(j, null);
            const mes = (x) => x.y + '-' + String(x.m).padStart(2, '0');
            assert.equal(j.length, 12);
            igual([mes(j[0]), mes(j[11])], d.meses);
            igual(s.inc, d.ent); igual(s.exp, d.sai);
            igual(app.rotulosDaJanela(j).divisoes, d.janeiro === null ? [] : [{ i: d.janeiro, label: d.meses[1].slice(0, 4) }]);
          });

          test('a Declaração: o ano que mostra, as rendas dele e os prazos', () => {
            assert.equal(app.fiscoAnoAtual(), d.irs[0]);
            perto(app.resumoFiscal(app.fiscoAnoAtual()).totais.rendas, d.irs[1]);
            assert.equal(prazo(app, 'irs'), d.prazo, 'a entrega do IRS');
            assert.equal(prazo(app, 'modelo44'), d.m44, 'o Modelo 44');
          });

          test('a Agenda: hoje marcado, e os planeados do mês nos dias deles', () => {
            const html = app.vCalendar();
            igual([...html.matchAll(/class="calday tap([^"]*)" data-d="([\d-]+)"/g)].filter((x) => / hoje/.test(x[1])).map((x) => x[2]), [dia]);
            const de = dia.slice(0, 8) + '01', fim = dia.slice(0, 8) + '31';
            igual([...new Set(app.calPlaneados(de, fim).map((o) => o.date))].sort(), d.agenda);
          });

          test('os avisos de atraso e o calendário do telemóvel, no servidor', async () => {
            const ms = new Date(dia + 'T' + hora + ':00').getTime();
            const haAtrasos = Object.values(d.plan).some((v) => v[1] > 0);
            assert.equal(await saiuEmail(servidor, ms), hora === '23:30' && haAtrasos && f.email(d), 'o email só a partir das 9h de Lisboa');
            const rendas = await noTelefone(servidor, ms, 'RENDA');
            for (const r of d.telefone) assert.equal(rendas.filter((x) => x === r).length, 1, 'a renda de ' + r + ' uma vez');
            assert.ok(rendas.every((x) => x.endsWith('-01')), 'as rendas caem no dia 1: ' + rendas.join(' '));
          });
        });
      }
    }

    describe('a seguir', () => {
      afterEach(() => repor(app));

      test('confirmar um planeado dá ao movimento o dia de quem confirma, e não o de UTC', () => {
        for (const dia of Object.keys(DIAS)) for (const hora of HORAS) {
          poeNoDia(app, dia + 'T' + hora); monta(app, dia);
          const antes = app.db.transactions.length;
          app.quickConfirmRec('COND');
          assert.equal(app.db.transactions.length, antes + 1);
          const t = app.db.transactions[antes];
          igual([t.date, t.periodo, plan(app, 'COND').next], [dia, '2026-12', '2027-01-31'], dia + ' ' + hora);
        }
      });

      test('a app aberta de um dia para o outro passa ao dia novo, e de 31 de dezembro para 1 de janeiro ao ano novo', () => {
        for (const [de, para] of [['2026-12-31', '2027-01-01'], ['2027-01-31', '2027-02-01'], ['2027-06-30', '2027-07-01'], ['2028-02-28', '2028-02-29'], ['2028-02-29', '2028-03-01']]) {
          poeNoDia(app, de + 'T23:30'); monta(app, para);
          app.diaDesenhado = de;
          app.Date = relogioFixo(para + 'T00:30');
          app.virarDia();
          const d = DIAS[para];
          assert.equal(app.YEAR, d.ano, para);
          igual(pedidos(app), d.plan, para);
          perto(app.metrics(app.YEAR, null, { share: true }).noiAnual, d.anual);
          assert.equal(app.fiscoAnoAtual(), d.irs[0], para);
          assert.equal(prazo(app, 'irs'), d.prazo, para);
        }
      });

      test('a Agenda e o telemóvel dão o último dia de cada mês a um planeado de dia 31', async () => {
        const certo = ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'];
        poeNoDia(app, '2027-01-01T00:30'); monta(app, '2027-01-01');
        const agenda = app.calPlaneados('2027-01-01', '2027-04-30').filter((o) => o.rec.id === 'COND').map((o) => o.date);
        const telefone = (await noTelefone(servidor, new Date('2027-01-01T00:30:00').getTime(), 'COND')).filter((x) => x >= '2027-01-01' && x <= '2027-04-30');
        assert.deepEqual({ agenda: [...agenda], telefone }, { agenda: certo, telefone: certo });
      });
    });
  });
}

describe('KAN-486: os avisos de atraso às 9h de Lisboa', () => {
  test('o email conta os mesmos atrasos que a app mostra nesse dia', async () => {
    const s = await contaNoServidor();
    for (const [dia, d] of Object.entries(DIAS)) {
      const verao = dia >= '2027-03-28' && dia < '2027-10-31';
      const hoje = hojeEmLisboa(Date.parse(dia + (verao ? 'T08:00:00Z' : 'T09:00:00Z')));
      assert.equal(hoje, dia);
      const meus = (await atrasosPorPessoa(s.env, hoje)).get(s.quem.id) || new Map(), contas = {};
      for (const a of meus.values()) contas[a.recId] = a.linha.datas.length;
      assert.deepEqual(contas, Object.fromEntries(Object.entries(d.plan).filter(([, v]) => v[1]).map(([id, v]) => [id, v[1]])), dia);
    }
  });

  test('o dia dos avisos é o de Lisboa: às 23:30 UTC já é amanhã no verão, e ainda é hoje no inverno', () => {
    assert.equal(hojeEmLisboa(Date.parse('2027-06-30T23:30:00Z')), '2027-07-01');
    assert.equal(hojeEmLisboa(Date.parse('2026-12-31T23:30:00Z')), '2026-12-31');
  });

  test('na mudança da hora, as 9h são às 08:00 UTC desde 28 de março e às 09:00 UTC desde 31 de outubro', async () => {
    const s = await contaNoServidor();
    for (const [quando, sai] of [['2027-03-27T08:00', false], ['2027-03-27T09:00', true], ['2027-03-28T07:00', false], ['2027-03-28T08:00', true],
      ['2027-10-30T08:00', true], ['2027-10-31T08:00', false], ['2027-10-31T09:00', true]]) {
      assert.equal(await saiuEmail(s, Date.parse(quando + ':00Z')), sai, quando + ' UTC');
    }
  });
});
