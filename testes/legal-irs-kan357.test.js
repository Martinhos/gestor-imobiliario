// A novidade dos 13 % (KAN-357): para a AT, os 13 % são o caso de um contrato
// de 5 a 10 anos renovado pelo mesmo período (Ofício Circulado 20268/2024,
// pontos 7 b) e 8); um contrato de menos de 5 anos renovado deixa de ter
// redução (ponto 5 a)). A frase antiga fica como foi escrita e leva a nota
// datada. A nota diz o que o motor já calcula: 13 % no contrato de 5 anos de
// 2019 renovado por 5, 25 % no de 3 anos de 2021 renovado por 3.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { carregarApp, limpar, repor } from './arnes.js';

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../web/avisos.js', import.meta.url), 'utf8') + ';this.AVISOS=AVISOS;', ctx);
const app = carregarApp({ hoje: '2026-12-19' });
afterEach(() => repor(app));

/* A taxa de 2024 de um contrato de habitação permanente renovado uma vez.
   Recebe: inicio, fimInicial — o primeiro período; renovacao — {inicio, fim}.
   Devolve: a taxa (número). */
function taxaRenovado(inicio, fimInicial, renovacao) {
  limpar(app);
  app.db.properties.push(app.normProp({ id: 'v1', name: 'T' }));
  app.db.contracts.push(app.normContract({ id: 'C1', name: 'A', propertyId: 'v1', rent: 700, start: inicio, end: renovacao.fim, active: true,
    fisco: { estado: 'declarado', finalidade: 'hp', renovacoes: [renovacao], fimInicial } }));
  return app.irsTaxa(app.contract('C1'), 2024).taxa;
}

describe('a novidade dos 13 % na v82', () => {
  test('a frase fica, com a nota de quando são os 13 %', () => {
    const i = ctx.AVISOS.find(a => a.v === 82).seccoes.flatMap(s => s.itens)
      .find(x => x.startsWith('A renovação feita desde outubro de 2023 de um contrato de 2019 a 2023 passa a 13 %, como a AT.'));
    assert.ok(i, 'a frase antiga fica como foi escrita');
    assert.match(i, /\(Nota de 2026-12-19: para a AT, os 13 % são o caso de um contrato de 5 a 10 anos renovado pelo mesmo período \(Ofício Circulado 20268\/2024, ponto 8\)\./);
    assert.match(i, /um contrato de menos de 5 anos deixa de ter redução: renovado pela mesma duração, paga 25 %\. A taxa de cada contrato está na ficha dele\.\)$/);
  });
  test('o motor dá o que a nota diz', () => {
    assert.equal(taxaRenovado('2019-03-01', '2024-02-29', { inicio: '2024-03-01', fim: '2029-02-28' }), 13);
    assert.equal(taxaRenovado('2021-01-01', '2023-12-31', { inicio: '2024-01-01', fim: '2026-12-31' }), 25);
  });
});
