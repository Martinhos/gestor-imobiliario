// Um contrato de habitação permanente acabado pelo senhorio antes do prazo
// (motivo 01 do quadro 10, CIRS art. 72.º n.º 20) cuja duração decorrida dá a
// mesma taxa (KAN-339): a ficha diz que não há diferença a regularizar, e o
// cartão do quadro 10 e o PDF da Declaração dizem o mesmo — sem diferença
// nem juros, e o contrato vai ao quadro 10 com a data e o motivo. Com uma
// taxa que sobe, a frase da regularização com juros fica.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-03-15' });
afterEach(() => repor(app));
const ANO = 2025, DIA = '2025-06-30';

/* Um contrato de 2019-03-01 com o termo dado, acabado pelo senhorio a
   30/06/2025, com as rendas todas na app.
   Recebe: fim — o termo do contrato ('AAAA-MM-DD').
   Devolve: o resumo de 2025 (resumoFiscal). */
function acabado(fim) {
  limpar(app);
  app.fiscoAno = String(ANO);
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }));
  app.db.properties.push(app.normProp({ id: 'v1', name: 'T2 Arroios', ownerIds: ['ana'], freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651', fraction: 'A' }));
  app.db.contracts.push(app.normContract({ id: 'C1', name: 'Arroios', propertyId: 'v1', tenantIds: ['t1'], rent: 700, start: '2019-03-01', end: fim, active: false,
    fisco: { estado: 'declarado', numero: '1234567', finalidade: 'hp', cessacao: { data: DIA, motivo: '01' } } }));
  for (let y = 2019; y <= ANO; y++) for (let m = (y === 2019 ? 3 : 1); m <= (y === ANO ? 6 : 12); m++)
    app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 700, propertyId: 'v1', contractId: 'C1', date: `${y}-${String(m).padStart(2, '0')}-05`, recibo: true }));
  return app.resumoFiscal(ANO, '');
}
const semTags = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
/* O texto que o PDF escreve, dos operadores «(…) Tj» pela ordem, numa linha só
   (as frases partem-se em linhas no PDF).
   Recebe: bytes — o PDF (string latin-1).
   Devolve: o texto. */
const textoDoPdf = bytes => [...String(bytes).matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map(m => m[1].replace(/\\(.)/g, '$1')).join(' ').replace(/\s+/g, ' ');

describe('a mesma taxa na duração decorrida', () => {
  test('as duas taxas são iguais, e a ficha diz que não há diferença', () => {
    acabado('2027-02-28');
    const t = app.irsRegularizacaoTaxas(app.contract('C1'));
    assert.equal(t.de, 23);
    assert.equal(t.para, 23);
    assert.equal(t.diferenca, false);
    assert.match(app.ctCessacaoAviso(app.contract('C1'), DIA, '01'), /não há diferença a regularizar/);
  });
  test('o cartão do quadro 10 diz o mesmo, sem diferença nem juros a pagar', () => {
    const card = semTags(app.fiscoQuadro10Card(acabado('2027-02-28')));
    assert.match(card, /dá a mesma taxa \(23 %\), e não há diferença a regularizar nem juros compensatórios/);
    assert.match(card, /Vai na mesma ao quadro 10, com a data e o motivo/);
    assert.doesNotMatch(card, /A diferença regulariza-se nesta declaração/);
  });
  test('o PDF e a exportação dizem o mesmo', () => {
    const r = acabado('2027-02-28');
    const q = app.fiscoExpQuadro10(r);
    assert.equal(q[0].semDiferenca.taxa, 23);
    const pdf = textoDoPdf(app.fiscoPdfDocumento(r, 'Ana', '2026-03-15'));
    assert.match(pdf, /não há diferença a regularizar nem juros compensatórios/);
    assert.doesNotMatch(pdf, /a diferença acresce ao imposto de 2025/);
  });
});

describe('uma taxa que sobe', () => {
  test('a frase da regularização com juros fica no cartão e no PDF', () => {
    // um contrato de 10 anos (taxa de 15 %) que acaba ao fim de 6 passa aos 23 %
    const r = acabado('2029-02-28');
    const t = app.irsRegularizacaoTaxas(app.contract('C1'));
    assert.equal(t.diferenca, true);
    assert.equal(app.fiscoExpQuadro10(r)[0].semDiferenca, null);
    assert.match(semTags(app.fiscoQuadro10Card(r)), /A diferença regulariza-se nesta declaração, com juros compensatórios/);
    assert.doesNotMatch(textoDoPdf(app.fiscoPdfDocumento(r, 'Ana', '2026-03-15')), /não há diferença a regularizar nem juros/);
  });
});
