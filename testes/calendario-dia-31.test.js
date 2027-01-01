// Um planeado de dia 29, 30 ou 31 na Agenda e no calendário do telemóvel
// (KAN-587): contava-se cada data a partir da anterior, e depois de fevereiro
// ficava no dia 28 para sempre. As datas de baixo foram feitas à mão: o dia do
// planeado, ou o último do mês quando o mês não o tem.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';
import { eventosDoPlaneado, icsDasTarefas } from '../worker/src/lib/calendario-ics.js';

const app = carregarApp({ hoje: '2027-01-01' });

/* [o que é, periodicidade, o próximo vencimento, as datas]; a janela acaba na última. */
const CASOS = [
  ['dia 31, todos os meses', 'month', '2027-01-31', ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30', '2027-07-31', '2027-08-31', '2027-09-30', '2027-10-31', '2027-11-30', '2027-12-31']],
  ['dia 30, todos os meses', 'month', '2027-01-30', ['2027-01-30', '2027-02-28', '2027-03-30', '2027-04-30']],
  ['dia 29, todos os meses', 'month', '2027-01-29', ['2027-01-29', '2027-02-28', '2027-03-29', '2027-04-29']],
  ['dia 31 num ano bissexto', 'month', '2027-12-31', ['2027-12-31', '2028-01-31', '2028-02-29', '2028-03-31']],
  ['dia 29 num ano bissexto', 'month', '2028-01-29', ['2028-01-29', '2028-02-29', '2028-03-29']],
  ['dia 30, de três em três meses', 'quarter', '2026-11-30', ['2026-11-30', '2027-02-28', '2027-05-30', '2027-08-30']],
  ['29 de fevereiro, todos os anos', 'year', '2028-02-29', ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']],
  ['todas as semanas', 'week', '2027-02-15', ['2027-02-15', '2027-02-22', '2027-03-01', '2027-03-08']],
  ['dia 15, todos os meses', 'month', '2027-01-15', ['2027-01-15', '2027-02-15', '2027-03-15']],
  ['uma só vez', 'once', '2027-01-31', ['2027-01-31']],
];

/* Um planeado de despesa, sem imóvel.
   Recebe: every; next; mais (opcional) — campos por cima.
   Devolve: o planeado como a app o grava. */
const plano = (every, next, mais) => ({ id: 'R1', name: 'Condomínio', every, next, until: '', end: '', muted: false,
  tx: { kind: 'expense', label: 'Condomínio', amount: 30, category: 'Condomínio', propertyId: '' }, ...mais });
// Os eventos do telemóvel. Recebe: r — o planeado; ate — o fim da janela. Devolve: a lista de {uid, dia…}.
const noTelefone = (r, ate) => eventosDoPlaneado(r, { janela: { de: '2026-01-01', ate }, onde: '', vendido: '', contratos: [], nImi: 1, quartos: {} });
// As datas da Agenda. Recebe: r; ate. Devolve: as datas.
function naAgenda(r, ate) {
  const db = limpar(app);
  app.definirServicosDesligados([]);
  db.recurring.push(app.normRec(r));
  return [...app.calPlaneados('2026-01-01', ate).map((o) => o.date)];
}

describe('KAN-587: os planeados de dia 29 a 31', () => {
  afterEach(() => repor(app));

  for (const [nome, every, next, datas] of CASOS) {
    test(nome + ': a Agenda e o telemóvel dão as mesmas datas', () => {
      const ate = datas[datas.length - 1], r = plano(every, next);
      assert.deepEqual(naAgenda(r, ate), datas, 'a Agenda');
      assert.deepEqual(noTelefone(r, ate).map((e) => e.dia), datas, 'o telemóvel');
    });
  }

  test('o fim do planeado continua a contar: acaba a 30 de março e o 31 já não aparece', () => {
    const r = plano('month', '2027-01-31', { end: '2027-03-30' });
    assert.deepEqual(naAgenda(r, '2027-12-31'), ['2027-01-31', '2027-02-28']);
    assert.deepEqual(noTelefone(r, '2027-12-31').map((e) => e.dia), ['2027-01-31', '2027-02-28']);
  });

  test('um evento que já está no telemóvel com o dia errado muda de dia e não aparece duas vezes', () => {
    // como o telemóvel os guardou antes: o identificador e o dia eram a mesma data
    const antes = ['2027-01-31', '2027-02-28', '2027-03-28', '2027-04-28', '2027-05-28'];
    const telefone = new Map(antes.map((d) => ['planeado-R1-' + d, d]));
    for (const e of noTelefone(plano('month', '2027-01-31'), '2027-05-31')) telefone.set(e.uid, e.dia);
    assert.deepEqual([...telefone.values()], ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
  });

  test('no ficheiro, cada ocorrência tem o seu identificador e o dia certo', () => {
    const ics = icsDasTarefas(noTelefone(plano('month', '2027-01-31'), '2027-12-31'), { agora: Date.parse('2027-01-01T10:00:00Z') });
    const uids = [...ics.matchAll(/^UID:(.+)\r$/gm)].map((m) => m[1]);
    assert.equal(uids.length, 12);
    assert.equal(new Set(uids).size, 12);
    assert.match(ics, /UID:planeado-R1-2027-03-28@[^\r]+\r\nDTSTAMP:\w+\r\nDTSTART;VALUE=DATE:20270331\r/);
  });
});
