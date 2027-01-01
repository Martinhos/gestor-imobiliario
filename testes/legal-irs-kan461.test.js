// O subarrendamento isento (KAN-461): num imóvel que a pessoa arrenda e
// subarrenda, as rendas vão ao quadro 5, e a isenção de um programa que vale
// também no subarrendamento vai ao quadro 6E do Anexo F.
//   - os programas municipais (EBF art. 71.º-A n.os 3 a 6: «contratos de
//     arrendamento e subarrendamento») e o RSAA (DL 97/2026, anexo III, art. 6.º
//     n.º 1) dão taxa 0 na ficha e na Declaração, fora do imposto estimado;
//   - o 6E chega à página, ao texto, à folha e ao PDF, com o campo do quadro 5
//     (5001…), a matriz, o n.º do contrato e o código do programa (o do RSAA
//     por conhecer, sem código nas tabelas oficiais);
//   - o regime do quadro 10 de um subarrendamento é o de `sub` (08 no PMA);
//   - o PAA num imóvel subarrendado não conta (DL 68/2019, art. 2.º n.º 1 b)
//     e c), na redação do DL 81/2020: o subarrendamento do programa é só o do
//     IHRU, de um município ou de outra entidade pública): a ficha diz a mesma taxa
//     que o quadro 5, e «A tratar» diz porquê.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2027-02-01' });
afterEach(() => repor(app));

/* Um imóvel arrendado e subarrendado por inteiro, com um contrato e as rendas
   do ano, e o resumo desse ano.
   Recebe: ANO — o ano; isencao — o id da isenção escolhida no contrato;
   extra — campos a mais no fisco do contrato; inicio, fim — as datas do contrato.
   Devolve: {r, c} — o resumo (resumoFiscal) e o contrato. */
function caso(ANO, isencao, extra, inicio, fim) {
  limpar(app);
  app.fiscoAno = String(ANO);
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }));
  app.db.properties.push(app.normProp({ id: 'v1', name: 'T2 Arroios', ownerIds: ['ana'], freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651', fraction: 'A',
    subarrendamento: { ativo: true, nifSenhorio: '501234567', rendaMensal: 500, parte: 'toda' } }));
  app.db.contracts.push(app.normContract({ id: 'C1', name: 'Arroios', propertyId: 'v1', tenantIds: ['t1'], rent: 800, start: inicio, end: fim, active: false,
    fisco: Object.assign({ estado: 'declarado', numero: '1234567', finalidade: 'hp', isencao }, extra) }));
  const meses = ANO === 2026 ? [9, 10, 11, 12] : [1, 2, 3, 4, 5, 6];
  meses.forEach(m => app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 800, propertyId: 'v1', contractId: 'C1',
    date: `${ANO}-${String(m).padStart(2, '0')}-05`, recibo: true })));
  return { r: app.resumoFiscal(ANO, ''), c: app.contract('C1') };
}

describe('o subarrendamento num programa municipal (2025)', () => {
  test('a ficha e o quadro 5 dizem isento, e o imposto estimado fica a 0', () => {
    const { r, c } = caso(2025, 'pma', { cessacaoMotivo: '07' }, '2024-01-01', '2025-06-30');
    const t = app.irsTaxa(c, 2025);
    assert.equal(t.taxa, 0);
    assert.equal(t.motivo, 'isento');
    assert.equal(t.sublocacao, true);
    assert.match(app.irsTaxaPorque(c, 2025), /sublocação isenta, quadro 6E/);
    assert.equal(r.quadro5.length, 1);
    const e = r.quadro5[0];
    assert.equal(e.taxa, 0);
    assert.equal(e.motivoTaxa, 'isento');
    assert.equal(e.imposto, 0);
    assert.equal(e.campo, '5001');
    assert.equal(e.isencao.quadro, '6E');
    assert.equal(e.isencao.codigo, '02');
    assert.equal(r.totais.imposto, 0);
    assert.equal(r.totais.quadro5.isentos.n, 1);
  });
  test('o 6E vai à página, ao texto, à folha e ao PDF, com o campo, a matriz, o n.º e o código', () => {
    const { r } = caso(2025, 'pma', { cessacaoMotivo: '07' }, '2024-01-01', '2025-06-30');
    const pagina = app.fiscoIsentosCard(r);
    assert.match(pagina, /Quadro 6E/);
    assert.match(pagina, /campo 5001/);
    assert.match(pagina, /código 02/);
    const texto = app.fiscoTexto(r);
    assert.match(texto, /QUADRO 6E/);
    assert.match(texto, /Campo 5001 do quadro 5 .*freguesia 110623 · U · artigo 4651 · fração A · n\.º 1234567 · código 02/);
    const folha = app.fiscoCsvTexto(r);
    const cel = l => (l.match(/=?"(?:[^"]|"")*"/g) || []).map(x => x.replace(/^=?"|"$/g, '').replace(/""/g, '"'));
    const [cab, ...linhas] = folha.split(/\r?\n/).filter(Boolean).map(cel);
    const cols = cab;
    const l5 = linhas.find(x => x[cols.indexOf('declarado')] === 'quadro 5');
    assert.ok(l5, 'a linha do quadro 5 na folha');
    assert.match(l5[cols.indexOf('isencao_quadro')], /6E/);
    assert.match(l5[cols.indexOf('isencao_6e')], /02/);
    assert.equal(cols[cols.length - 1], 'isencao_6e', 'a coluna nova vai no fim');
    const pdf = app.fiscoPdfDocumento(r, 'Ana', '2027-02-01');
    assert.match(pdf, /Quadro 6E/);
  });
  test('o quadro 10 leva o regime do subarrendamento (08)', () => {
    const { r } = caso(2025, 'pma', { cessacaoMotivo: '07' }, '2024-01-01', '2025-06-30');
    assert.equal(JSON.stringify((r.cessados || []).map(x => x.regime)), '["08"]');
  });
});

describe('o subarrendamento no RSAA (2026)', () => {
  test('isento, com o código do 6E por conhecer em todo o lado', () => {
    const { r, c } = caso(2026, 'rsaa', { celebracao: '2026-09-01', ihru: '2026-12-01' }, '2026-09-01', '2029-12-31');
    assert.equal(app.irsTaxa(c, 2026).taxa, 0);
    const e = r.quadro5[0];
    assert.equal(e.imposto, 0);
    assert.equal(e.isencao.quadro, '6E');
    assert.equal(e.isencao.codigo, '');
    assert.equal(r.totais.imposto, 0);
    assert.match(app.fiscoIsentosCard(r), /código por conhecer/);
    assert.match(app.fiscoTexto(r), /código por conhecer: só se sabe quando sair o Anexo F de 2026/);
    assert.match(app.fiscoCsvTexto(r), /código do quadro 6E por conhecer/);
  });
});

describe('o RSAA num contrato celebrado antes de 1/9/2026', () => {
  test('conta com imposto, e a frase diz «por confirmar», sem dar o corte como regra da lei', () => {
    limpar(app);
    app.db.properties.push(app.normProp({ id: 'v1', name: 'T2' }));
    const c = app.normContract({ id: 'C1', name: 'A', propertyId: 'v1', rent: 700, start: '2026-03-01', end: '2029-02-28', active: true,
      fisco: { estado: 'declarado', finalidade: 'hp', celebracao: '2026-02-20', isencao: 'rsaa' } });
    app.db.contracts.push(c);
    assert.notEqual(app.irsTaxa(app.contract('C1'), 2026).motivo, 'isento');
    const m = app.irsIsencaoMotivo(app.contract('C1'), 2026);
    assert.match(m, /^celebrado antes de 01\/09\/2026, a isenção do Regime Simplificado de Arrendamento Acessível \(RSAA\) está por confirmar: o DL 97\/2026 não limita o regime aos contratos celebrados desde então/);
    assert.match(m, /ainda não tem texto escrito; se o registaste na plataforma «Incentivos ao Arrendamento», confirma com as Finanças antes de entregar$/);
    assert.doesNotMatch(m, /só vale para contratos celebrados desde/);
  });
});

describe('o PAA num imóvel subarrendado', () => {
  test('não conta: a ficha diz a taxa do quadro 5 e «A tratar» diz porquê', () => {
    const { r, c } = caso(2025, 'paa', {}, '2024-01-01', '2025-06-30');
    const t = app.irsTaxa(c, 2025);
    assert.equal(t.taxa, 25);
    assert.equal(t.sublocacao, true);
    assert.equal(r.quadro5[0].taxa, t.taxa);
    assert.equal(r.quadro5[0].isencao, null);
    assert.equal(r.totais.imposto, 450);
    assert.match(app.irsIsencaoMotivo(c, 2025), /só é do programa quando o imóvel foi arrendado para subarrendar pelo Instituto da Habitação e da Reabilitação Urbana \(IHRU\), por um município ou por outra entidade pública \(DL 68\/2019, art\. 2\.º n\.º 1 b\) e c\), na redação do DL 81\/2020\)/);
    assert.ok(r.avisos.some(a => /pelo Instituto da Habitação e da Reabilitação Urbana \(IHRU\), por um município ou por outra entidade pública.*quadro 5 com imposto/.test(a.texto)));
    assert.doesNotMatch(app.fiscoTexto(r), /6E/);
  });
});
