// As Opções das Projeções dizem a regra do aumento das rendas como a lei e o
// guia «Atualizar a renda» a dizem (auditoria de Legalidade de 2026-12-10,
// KAN-446): o coeficiente publicado todos os anos só vale sem cláusula no
// contrato, e a cláusula escrita não tem máximo na lei (Código Civil, artigo
// 1077.º, n.os 1 e 2). A nota é a de web/app/projecoes.js:prjOpcoes.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, repor } from './arnes.js';
import { GUIA as ATU } from '../worker/src/guias/atualizar-a-renda.js';

const app = carregarApp({ hoje: '2026-12-19' });
afterEach(() => repor(app));

/* A nota da janela das Opções da projeção, apanhada no caminho para a janela.
   Recebe: nada. Devolve: o texto da nota. */
function notaDasOpcoes() {
  let nota;
  const antes = app.anaOpcoes;
  app.anaOpcoes = (titulo, campos, n) => { nota = n; };
  try { app.prjOpcoes(); } finally { app.anaOpcoes = antes; }
  assert.equal(typeof nota, 'string', 'a janela abriu com uma nota');
  return nota;
}

describe('KAN-446: as Projeções não dão o coeficiente como máximo do aumento', () => {
  test('a nota já não fala num coeficiente máximo', () => {
    assert.doesNotMatch(notaDasOpcoes(), /coeficiente máximo/);
  });

  test('a nota diz que sem cláusula vale o coeficiente e com cláusula vale a cláusula', () => {
    assert.match(notaDasOpcoes(), /Sem cláusula no contrato, o aumento anual vai até ao coeficiente publicado todos os anos; com cláusula, vale a cláusula\./);
  });

  test('o guia diz o mesmo: a cláusula vale em vez do coeficiente e sem máximo na lei', () => {
    assert.match(JSON.stringify(ATU.perguntas), /cláusula escrita de atualização no contrato, que vale em vez dos 2,56 % e sem máximo na lei/);
  });
});
