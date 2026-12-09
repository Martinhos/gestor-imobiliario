// As taxas gerais do IRS (CIRS art. 68.º) dos rendimentos de 2026, na versão
// de 2026 das regras (irs-2026.js, englobamento): as do Decreto-Lei 212/2026,
// de 4 de novembro, que baixou as taxas dos seis primeiros escalões com efeitos
// desde 1 de janeiro de 2026 (KAN-208). Os limites, as taxas normais (A) e as
// médias (B) do artigo estão escritos aqui à letra; as parcelas a abater da app
// têm de dar, no limite de cada escalão, a taxa média do artigo arredondada a
// três casas, e de fazer a tabela contínua. Os rendimentos de 2025 ficam com a
// tabela da Lei 55-A/2025, e o passo do quadro 6G diz a taxa do primeiro
// escalão que a tabela tem.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, perto, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-12-03' });
afterEach(() => repor(app));

const copia = (x) => JSON.parse(JSON.stringify(x));

/* A tabela do n.º 1 do art. 68.º na redação do Decreto-Lei 212/2026 (DR n.º
   214/2026, Série I, de 2026-11-04): o limite superior de cada escalão, a taxa
   normal (A) e a taxa média (B), em %; o último sem limite e sem média. */
const ART68_2026 = [
  { ate: 8342, normal: 12.2, media: 12.2 },
  { ate: 12587, normal: 15.2, media: 13.212 },
  { ate: 17838, normal: 20.7, media: 15.416 },
  { ate: 23089, normal: 23.6, media: 17.277 },
  { ate: 29397, normal: 30.6, media: 20.136 },
  { ate: 43090, normal: 34.6, media: 24.732 },
  { ate: 46566, normal: 43.1, media: 26.103 },
  { ate: 86634, normal: 44.6, media: 34.658 },
  { ate: null, normal: 48, media: null },
];

/* A taxa média, em %, de um rendimento coletável igual ao limite de um escalão,
   pela regra da app (rendimento × taxa − parcela).
   Recebe: e — o escalão da app ({ate, taxa, parcela}).
   Devolve: a taxa média (número), sem arredondar. */
function mediaNoLimite(e) {
  return (e.ate * e.taxa / 100 - e.parcela) / e.ate * 100;
}

describe('os escalões do IRS de 2026 (Decreto-Lei 212/2026)', () => {
  test('os limites e as taxas normais são os do art. 68.º na redação do decreto-lei', () => {
    const esc = copia(app.irsAno(2026).englobamento.escaloes);
    assert.deepEqual(esc.map((e) => [e.ate, e.taxa]), ART68_2026.map((l) => [l.ate, l.normal]));
  });

  test('a taxa média no limite de cada escalão bate, a três casas, com a coluna B do artigo', () => {
    const esc = copia(app.irsAno(2026).englobamento.escaloes);
    for (let i = 0; i < 8; i++) {
      assert.equal(mediaNoLimite(esc[i]).toFixed(3), ART68_2026[i].media.toFixed(3), 'no limite de ' + esc[i].ate);
    }
  });

  test('as parcelas fazem a tabela contínua, a começar em zero', () => {
    const esc = copia(app.irsAno(2026).englobamento.escaloes);
    assert.equal(esc[0].parcela, 0);
    for (let i = 0; i < 8; i++) {
      const e = esc[i], s = esc[i + 1];
      perto(e.ate * e.taxa / 100 - e.parcela, e.ate * s.taxa / 100 - s.parcela, 0.006, 'no limite de ' + e.ate);
    }
  });

  test('a solidariedade (art. 68.º-A) não mudou: 2,5 % acima de 80 000 € e 5 % acima de 250 000 €', () => {
    assert.deepEqual(copia(app.irsAno(2026).englobamento.solidariedade), [{ acima: 80000, taxa: 2.5 }, { acima: 250000, taxa: 5 }]);
  });

  test('os rendimentos de 2025 ficam com a tabela da Lei 55-A/2025', () => {
    const esc = copia(app.irsAno(2025).englobamento.escaloes);
    assert.deepEqual(esc.map((e) => e.taxa), [12.5, 16, 21.5, 24.4, 31.4, 34.9, 43.1, 44.6, 48]);
    assert.equal(esc[0].ate, 8059);
  });

  test('o passo do quadro 6G diz a taxa do primeiro escalão da tabela', () => {
    const v = app.irsAno(2026);
    const passo = v.passos.find((p) => /quadro 6G/.test(p.titulo));
    assert.ok(passo, 'o passo do englobamento');
    assert.match(passo.texto, /o primeiro escalão do ano é de 12,2 %/);
    assert.equal(v.englobamento.escaloes[0].taxa, 12.2);
    assert.doesNotMatch(passo.texto, /12,5 %/);
  });
});
