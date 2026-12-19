// O campo do quadro 5 (KAN-445): o impresso numera as linhas do quadro 5 de
// 5001 a 5005, e as instruções dos quadros 8A e 8B pedem, em cada linha, «os
// campos dos quadros 4.1, 4.2, 4.3 e/ou 5 onde os rendimentos foram
// declarados». Com dois subarrendamentos com rendas de anos anteriores, cada
// um leva o seu campo no cartão do quadro 5, no texto, na folha, no PDF e no
// quadro 8.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-03-15' });
afterEach(() => repor(app));
const ANO = 2025;

/* Dois imóveis arrendados e subarrendados, com as rendas de 2025 e uma de
   dezembro de 2024 paga em janeiro em cada um.
   Recebe: nada.
   Devolve: o resumo de 2025 (resumoFiscal). */
function dois() {
  limpar(app);
  app.fiscoAno = String(ANO);
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }), app.normPerson({ id: 't2', name: 'Rita', nif: '123456789' }));
  const sub = { ativo: true, nifSenhorio: '501234567', rendaMensal: 500, parte: 'toda' };
  app.db.properties.push(
    app.normProp({ id: 'v1', name: 'T2 Arroios', ownerIds: ['ana'], freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651', fraction: 'A', subarrendamento: sub }),
    app.normProp({ id: 'v2', name: 'T1 Benfica', ownerIds: ['ana'], freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '999', fraction: 'B', subarrendamento: sub }));
  app.db.contracts.push(
    app.normContract({ id: 'C1', name: 'Arroios', propertyId: 'v1', tenantIds: ['t1'], rent: 800, start: '2024-01-01', active: true, fisco: { estado: 'declarado', numero: '1234567', finalidade: 'hp' } }),
    app.normContract({ id: 'C2', name: 'Benfica', propertyId: 'v2', tenantIds: ['t2'], rent: 600, start: '2024-01-01', active: true, fisco: { estado: 'declarado', numero: '7654321', finalidade: 'hp' } }));
  const renda = (cid, pid, d, v, periodo) => app.db.transactions.push(app.normTx(Object.assign({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: v, propertyId: pid, contractId: cid, date: d, recibo: true }, periodo ? { periodo } : {})));
  for (let m = 1; m <= 12; m++) { renda('C1', 'v1', `${ANO}-${String(m).padStart(2, '0')}-05`, 800); renda('C2', 'v2', `${ANO}-${String(m).padStart(2, '0')}-05`, 600); }
  renda('C1', 'v1', `${ANO}-01-20`, 800, `${ANO - 1}-12`); renda('C2', 'v2', `${ANO}-01-20`, 600, `${ANO - 1}-12`);
  return app.resumoFiscal(ANO, '');
}

describe('o campo do quadro 5', () => {
  test('a versão numera o quadro 5 a partir de 5001, e cada entrada leva o seu', () => {
    assert.equal(app.irsAno(2025).quadros.campos['5'], 5001);
    assert.equal(app.irsAno(2026).quadros.campos['5'], 5001);
    const r = dois();
    assert.equal(r.quadro5.map(e => e.campo).join(), '5001,5002');
  });
  test('o cartão do quadro 5 mostra o campo, à cabeça', () => {
    const r = dois();
    r.quadro5.forEach(e => {
      const cs = app.fiscoQuadro5Campos(r, e);
      assert.equal(cs[0].campo, 'Campo');
      assert.equal(cs[0].valor, e.campo);
    });
  });
  test('o texto, a folha e o PDF levam o campo de cada linha', () => {
    const r = dois();
    const texto = app.fiscoTexto(r);
    assert.match(texto, /Campo 5001 · n\.º 7654321 · Benfica/);
    assert.match(texto, /Campo 5002 · n\.º 1234567 · Arroios/);
    const cel = l => (l.match(/=?"(?:[^"]|"")*"/g) || []).map(x => x.replace(/^=?"|"$/g, '').replace(/""/g, '"'));
    const [cab, ...ls] = app.fiscoCsvTexto(r).split(/\r?\n/).filter(Boolean).map(cel);
    const q5 = ls.filter(x => x[cab.indexOf('declarado')] === 'quadro 5').map(x => x[cab.indexOf('campo')]);
    assert.equal(q5.join(), '5001,5002');
    const pdf = app.fiscoPdfDocumento(r, 'Ana', '2026-03-15');
    assert.match(pdf, /5001/);
    assert.match(pdf, /5002/);
  });
  test('o quadro 8 diz o campo do quadro 5 de onde a renda é', () => {
    const r = dois();
    const aa = app.fiscoExpAnosAnteriores(r);
    assert.equal(aa.map(x => x.quadro + '/' + x.campo).join(), '5/5001,5/5002');
    assert.match(app.fiscoTexto(r), /respeitam a 2024: 800,00.€ · quadro 5, campo 5002/);
  });
});
