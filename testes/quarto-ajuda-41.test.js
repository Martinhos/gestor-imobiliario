// A ajuda da «Parte da casa» de um quarto cita a lei certa (KAN-234): os
// gastos abatem-se «relativamente a cada prédio ou parte de prédio» (CIRS
// art. 41.º n.º 1), e a área é um critério prudente, porque a lei não diz
// como se reparte uma casa por quartos. O n.º 4 do artigo 41.º é o da parte
// com utilização independente, e só para o condomínio: um quarto não é isso,
// e nem a ajuda nem os comentários o citam para os quartos.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarTudo, limpar, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..');
const ler = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8').replace(/\r\n/g, '\n');

const app = carregarTudo({ hoje: '2026-12-07' });
afterEach(() => repor(app));

/* Abre a ajuda da «Parte da casa», como o «?» do cabeçalho dos quartos.
   Devolve: a janela aberta ({t, b}). */
function abrirAjuda() {
  limpar(app);
  app.CW.user = null;
  const abertas = janelasFalsas(app, 'paintThumbs', 'render', 'buildNav', 'save', 'syncPropRecs', 'syncAllLoanRecs');
  app.imvExplicarParte();
  return abertas.at(-1);
}

describe('KAN-234 · a ajuda da parte de um quarto cita o 41.º n.º 1', () => {
  test('a ajuda que a pessoa lê cita o n.º 1, com as palavras da lei, e diz que a área é um critério prudente', () => {
    const j = abrirAjuda();
    assert.equal(j.t, 'Parte da casa de cada quarto');
    assert.match(j.b, /abatem-se «relativamente a cada prédio ou parte de prédio» \(CIRS art\. 41\.º n\.º 1\)/);
    assert.match(j.b, /A lei não diz como se reparte uma casa por quartos; a área é um critério prudente, e guarda a conta que fizeste\./);
    assert.match(j.b, /a área dele com a sua parte das zonas comuns/);
    assert.match(j.b, /só contam na parte dos quartos com contrato, dia a dia/);
    assert.doesNotMatch(j.b, /n\.º 4/);
  });

  test('o texto da ajuda é o mesmo que o formulário dá ao «?»', () => {
    const t = app.IMV_PARTE_QUARTO_AJUDA.texto;
    assert.match(t, /CIRS art\. 41\.º n\.º 1\)/);
    assert.doesNotMatch(t, /41\.º n\.º 4/);
    // sem «tu» por «você» nem «pôr/tirar»
    assert.doesNotMatch(t, /\b(você|pôr|tirar)\b/i);
  });

  test('os comentários dos quartos no imovel.js e no fisco-resumo.js já não citam o n.º 4 para um quarto', () => {
    const imv = ler('web/app/imovel.js');
    const i = imv.indexOf('const IMV_PARTE_QUARTO_AJUDA');
    const antes = imv.slice(imv.lastIndexOf('/*', i), i);
    assert.match(antes, /41\.º n\.º 1/);
    assert.match(antes, /critério prudente/);
    assert.doesNotMatch(antes, /n\.º 1 e n\.º 4/);

    const fr = ler('web/app/fisco-resumo.js');
    for (const nome of ['function fiscoPartesDosQuartos', 'function fiscoParteArrendada(p,d,ano)']) {
      const k = fr.indexOf(nome);
      assert.ok(k > 0, nome);
      const com = fr.slice(fr.lastIndexOf('/*', k), k);
      assert.match(com, /CIRS art\. 41\.º n\.º 1/, nome);
      assert.doesNotMatch(com, /n\.º 1 e n\.º 4|art\.\s+41\.º n\.º 4\)/, nome);
    }
  });
});
