// O IMI das boas-vindas conta-se pela nota do dono do exemplo, como os
// Planeados da app e a apresentação do Dinheiro (KAN-231, KAN-346): os quatro
// imóveis são do mesmo dono, a nota soma 938,40 €, e acima de 500 € paga-se
// em três prestações, em maio, agosto e novembro (CIMI art. 120.º n.º 1). As
// três imagens que falam do IMI do T2 Paranhos dizem isso: as despesas fixas
// do «Novo imóvel», os Planeados e os Parabéns, com a prestação que vem a
// seguir (a 1.ª, a 2.ª ou a 3.ª, de 94,66 € ou 94,67 €) e o fim do mês dela.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo } from './arnes.js';

const texto = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/* Cada dia do ano dá a prestação seguinte da nota: a data, o número e o valor
   do T2 Paranhos (284 € em três: 94,66 + 94,67 + 94,67). */
const CASOS = [
  { hoje: '2026-02-10', data: '2026-05-31', dia: '31/05', n: 1, valor: '94,66' },
  { hoje: '2026-06-15', data: '2026-08-31', dia: '31/08', n: 2, valor: '94,67' },
  { hoje: '2026-09-20', data: '2026-11-30', dia: '30/11', n: 3, valor: '94,67' },
  { hoje: '2026-12-19', data: '2027-05-31', dia: '31/05', n: 1, valor: '94,66' },
];

describe('o IMI das boas-vindas pela nota do dono do exemplo', () => {
  test('a nota soma os quatro imóveis e paga-se em três: maio, agosto e novembro', () => {
    const app = carregarTudo({ hoje: '2026-06-15' });
    assert.deepEqual([...app.aprImiMesesDaNota()], [5, 8, 11]);
    assert.equal(app.aprImiMesesTexto(), 'maio, agosto e novembro');
    assert.deepEqual([...app.aprImiDaCasa(284).map((x) => x.amount)], [94.66, 94.67, 94.67], 'os cêntimos que sobram na primeira');
  });

  test('«Tudo começa num imóvel»: as despesas fixas dizem maio, agosto e novembro', () => {
    const t = texto(carregarTudo({ hoje: '2026-06-15' }).aprBVImovel());
    assert.match(t, /IMI anual maio, agosto e novembro 284,00 €/);
    assert.doesNotMatch(t, /maio e novembro/);
  });

  for (const c of CASOS) {
    test('a ' + c.hoje + ', a próxima é a ' + c.n + '.ª de 3, a ' + c.dia + ', com ' + c.valor + ' €: nos Planeados e nos Parabéns', () => {
      const app = carregarTudo({ hoje: c.hoje });
      assert.equal(app.aprProximoIMI(), c.data);
      const plan = texto(app.aprBVPlaneados());
      assert.ok(plan.includes('IMI · T2 Paranhos (' + c.n + '.ª de 3) maio, agosto e novembro · ' + c.dia + ' −' + c.valor + ' €'), plan);
      const para = texto(app.aprBVParabens());
      assert.ok(para.includes('IMI a ' + c.dia + ' ' + c.valor + ' € · T2 Paranhos'), para);
      // a mesma prestação que a apresentação dos Planeados do Dinheiro desenha
      const dinheiro = app.aprDPlaneados().find((r) => r.nome === 'IMI · T2 Paranhos (' + c.n + '.ª de 3)');
      assert.equal(app.aprDProxima(dinheiro), c.data);
      assert.equal((-dinheiro.valor).toFixed(2).replace('.', ','), c.valor);
    });
  }
});
