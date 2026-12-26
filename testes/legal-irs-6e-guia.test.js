// O guia «IRS das rendas» diz o quadro 6E do subarrendamento isento (KAN-461).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUIAS } from '../worker/src/guias/indice.js';

const DECLARAR = GUIAS.find((g) => g.slug === 'declarar-rendas');
const texto = (x) => JSON.stringify(x, (k, v) => (typeof v === 'function' ? undefined : v)).replace(/[\u00a0\u202f]/g, ' ');

test('KAN-461: o guia de declarar tem o quadro 6E, a seguir ao 6D, 6F e 6H', () => {
  const t = texto(DECLARAR);
  const i6d = t.indexOf('Quadros 6D, 6F e 6H');
  const i6e = t.indexOf('Quadro 6E: os subarrendamentos isentos');
  assert.ok(i6d >= 0 && i6e > i6d, 'o 6E vem depois do 6D, 6F e 6H');
  assert.match(t, /Quadro 6E: os subarrendamentos isentos, num imóvel que arrendas e subarrendas, de um programa municipal de arrendamento acessível ou de alojamento estudantil/);
  assert.match(t, /o número do campo do quadro 5 onde ficou a renda \(5001, 5002 e por aí fora\), a identificação matricial, o n\.º do contrato e o código do programa\. Vão ao 6E, e não ao 6D\./);
});
