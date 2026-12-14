// O formulário do imóvel de quem colabora com «Editar a ficha» (KAN-449): o
// servidor não lhe manda os valores (sem «Ver valores e avaliação») nem as
// despesas fixas (sem «Ver planeados»), e não grava o que vier nesses campos.
// Por isso o formulário não os mostra — campos vazios enganavam —, e o 6A
// de um imóvel reabilitado não lhe pede a data de aquisição, que ele não tem
// (o servidor guarda a do dono). Com as permissões, tudo como sempre.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp();
afterEach(() => repor(app));

/* O formulário de um imóvel com tudo preenchido, aberto por um cargo.
   Recebe: perms — as permissões do cargo (null: o dono).
   Devolve: o HTML do formulário. */
function formulario(perms) {
  limpar(app);
  app.CW = app.CW || {};
  app.CW.cargos = perms ? { p1: { dono: false, perms } } : {};
  app.pForm = app.normProp({ id: 'p1', name: 'T2', use: 'investimento', rentalMode: 'inteiro',
    value: 310000, purchase: 180000, purchaseDate: '2015-06-01', vpt: 98765, imi: 345.67, condominio: 45, seguro: 210, seguroMes: 3 });
  return app.propBody();
}

const VALORES = ['p_value', 'p_purchase', 'p_purchaseDate', 'p_vpt'];
const FIXAS = ['p_imi', 'p_condominio', 'p_seguro', 'p_seguroMes'];
const tem = (html, id) => new RegExp('id="' + id + '"').test(html);

describe('o formulário do imóvel mostra só o que o cargo deixa ver (KAN-449)', () => {
  test('o dono vê os valores e as despesas fixas', () => {
    const html = formulario(null);
    for (const id of [...VALORES, ...FIXAS]) assert.ok(tem(html, id), id + ' à vista do dono');
  });

  test('«Editar a ficha» sem «Ver valores» nem «Ver planeados»: nem os valores, nem o VPT, nem as despesas fixas', () => {
    const html = formulario(['house.edit']);
    for (const id of [...VALORES, ...FIXAS]) assert.ok(!tem(html, id), id + ' escondido');
    assert.ok(tem(html, 'p_name'), 'o resto da ficha continua');
  });

  test('com «Ver valores e avaliação», os valores voltam; com «Ver planeados», as despesas fixas', () => {
    let html = formulario(['house.edit', 'report.view']);
    for (const id of VALORES) assert.ok(tem(html, id), id + ' com report.view');
    for (const id of FIXAS) assert.ok(!tem(html, id), id + ' sem rec.view');
    html = formulario(['house.edit', 'rec.view']);
    for (const id of FIXAS) assert.ok(tem(html, id), id + ' com rec.view');
    for (const id of VALORES) assert.ok(!tem(html, id), id + ' sem report.view');
  });

  test('o 6A não pede a data de aquisição a quem não a pode ver; ao dono pede', () => {
    formulario(['house.edit']);
    const p = { id: 'p1', reabilitacao: { tipo: 'aru', inicio: '2020-01-01', conclusao: '2021-01-01' } };
    assert.equal(app.imvReabErro(p), null, 'sem report.view guarda (o servidor fica com a do dono)');
    app.CW.cargos = {};
    assert.equal(app.imvReabErro(p).campo, 'p_purchaseDate', 'o dono tem de a dizer');
  });
});
