// A novidade da v37 sobre a identificação do prédio (KAN-356): as instruções
// do Anexo F identificam o prédio pelo código da freguesia, pelo tipo, pelo
// artigo matricial e pela fração ou secção. A frase antiga fica como foi
// escrita (as Novidades antigas não se reescrevem) e leva a nota datada com a
// identificação certa.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../web/avisos.js', import.meta.url), 'utf8') + ';this.AVISOS=AVISOS;', ctx);

describe('a identificação do prédio na v37', () => {
  test('a frase fica, e a nota diz o que identifica o prédio no Anexo F', () => {
    const i = ctx.AVISOS.find(a => a.v === 37).seccoes.flatMap(s => s.itens)
      .find(x => x.startsWith('A ficha do imóvel ganha o código da freguesia, o tipo de prédio, a tipologia, o valor patrimonial tributário e a data de aquisição. É o que identifica o prédio no Anexo F.'));
    assert.ok(i, 'a frase antiga fica como foi escrita');
    assert.match(i, /\(Nota de 2026-12-19: no Anexo F, o prédio identifica-se pelo código da freguesia, pelo tipo de prédio, pelo artigo matricial e pela fração ou secção;/);
    assert.match(i, /a tipologia, o valor patrimonial tributário e a data de aquisição servem outras contas, e não a identificação\.\)$/);
  });
});
