// As Novidades antigas com uma regra errada (KAN-431): a entrada não se
// reescreve (docs/decisoes.md, «Uma entrada não se reescreve quando deixa de
// ser verdade: acrescenta-se uma nota com a data»; «as Novidades antigas
// ficam como foram escritas»). A frase fica como foi escrita, e leva no fim
// uma nota datada que diz que foi superada, em que versão, e a regra que vale.
//   v30 · a oposição à renovação: 240, 120 ou 60 dias, ou um terço (Código Civil art. 1097.º n.º 1)
//   v37 · o recibo eletrónico emite-se quando se recebe a renda (AT)
//   v39 · a renda mais baixa do que a anterior conta desde 7 de outubro de 2023 (CIRS art. 72.º n.º 24)

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../web/avisos.js', import.meta.url), 'utf8') + ';this.AVISOS=AVISOS;', ctx);
/* O item de uma versão que começa pela frase dada.
   Recebe: v — o número da versão; inicio — o começo do item.
   Devolve: o item (texto), ou undefined. */
const item = (v, inicio) => ctx.AVISOS.find(a => a.v === v).seccoes.flatMap(s => s.itens).find(i => i.startsWith(inicio));

describe('as Novidades antigas superadas', () => {
  test('v30: os 120 dias ficam, com a nota da antecedência pela duração', () => {
    const i = item(30, 'O fim de cada contrato avisa com antecedência — incluindo a janela legal de oposição à renovação (120 dias), enquanto ainda vais a tempo.');
    assert.ok(i, 'a frase antiga fica como foi escrita');
    assert.match(i, /\(Nota de 2026-12-19: superada na versão 78\. A antecedência da oposição é a do prazo do contrato ou da renovação: 240 dias se for de seis anos ou mais, 120 de um a seis anos, 60 de seis meses a um ano, e um terço do prazo abaixo disso\.\)$/);
  });
  test('v37: o aviso dos recibos fica, com a nota do dia em que se emite', () => {
    const i = item(37, 'As rendas dos últimos três meses sem recibo eletrónico avisam até ao fim do mês seguinte, e abrem o movimento para o marcares.');
    assert.ok(i);
    assert.match(i, /\(Nota de 2026-12-19: superada na versão 78\. O recibo eletrónico emite-se no dia em que recebes a renda; o aviso é só o lembrete\.\)$/);
  });
  test('v39: «nos contratos desde 2024» fica, com a nota das duas datas', () => {
    const i = item(39, 'Indica a isenção do contrato (PAA, RSAA, programas municipais) e, nos contratos desde 2024,');
    assert.ok(i);
    assert.match(i, /\(Nota de 2026-12-19: superada na versão 77\. O limite do concelho conta nos contratos desde 2024; a renda mais baixa do que a do contrato anterior conta nos contratos desde 7 de outubro de 2023\.\)$/);
  });
  test('as versões que corrigiram dizem a regra certa', () => {
    assert.ok(item(78, 'Os prazos seguem a lei:').includes('a oposição à renovação com a antecedência do período'));
    assert.ok(item(78, 'Os prazos seguem a lei:').includes('o recibo (também o da caução) no dia em que recebes'));
    assert.ok(ctx.AVISOS.find(a => a.v === 77).seccoes.flatMap(s => s.itens).some(i => /renda mais baixa também nos contratos de outubro a dezembro de 2023/.test(i)));
  });
});
