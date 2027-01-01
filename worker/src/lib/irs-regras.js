/* As regras do IRS de 2026 no servidor, lidas do ficheiro da app.
   ---------------------------------------
   O web/app/irs-2026.js importado tal e qual, como um módulo de efeito,
   depois do lib/irs-registo.js, que lhe dá a global registarAnoIrs (os
   imports correm pela ordem em que estão escritos). Nada se copia: as taxas,
   a renda moderada, as taxas pela duração, as isenções, o IAS e os escalões
   do art. 68.º são os da app, e uma mudança no ficheiro da app muda o
   simulador do guia no mesmo commit. */
// @ts-check

import './irs-registo.js';
import '../../../web/app/irs-2026.js';
import { regrasRegistadas } from './irs-registo.js';

/** @param {number|string} ano @returns {RegrasIrs} */
/* As regras de um ano dos rendimentos.
   Recebe: ano — o ano (número; só há o de 2026 importado).
   Devolve: as regras (o objeto que o irs-2026.js registou); falha alto se o
   ficheiro desse ano não foi importado aqui. */
export function regrasIrs(ano) {
  const v = regrasRegistadas(ano);
  if (!v) throw new Error('regras do IRS de ' + ano + ' por importar em lib/irs-regras.js');
  return v;
}
