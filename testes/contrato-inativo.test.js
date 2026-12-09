// Um contrato desligado que nunca esteve em vigor é «Inativo», e não
// «Terminado» (o pedido do Martinho de 2026-12-09): o que ainda não começou,
// e o que já passou do início mas foi desligado antes dele. O que esteve em
// vigor (com o dia em que acabou, ou desligado depois de começar) continua
// «Terminado». As contas não mudam: ctEstado continua a dar 'terminado' aos
// dois, e só o nome que se mostra muda (registos.js:ctNuncaEmVigor,
// ctEstadoVisivel). O dia em que se desligou um contrato antes de começar
// carimba-se em cada save() (dados.js:carimbarInativos).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, igual, elementos } from './arnes.js';

/* um imóvel, uma inquilina e um contrato com os campos dados
   Recebe: app — o contexto; campos — o que muda no contrato C1.
   Devolve: o contrato C1. */
function semear(app, campos) {
  limpar(app);
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Lisboa', use: 'investimento' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', propertyId: 'P1', tenantIds: ['T1'], rent: 800 }, campos))];
  return app.contract('C1');
}

describe('o contrato inativo', () => {
  test('desligado antes de começar: «Inativo», e para as contas continua terminado', () => {
    const app = carregarApp();
    const h = app.today();
    const c = semear(app, { start: app.pzAddDias(h, 30), end: app.pzAddDias(h, 395), active: false });
    assert.equal(app.ctEstado(c), 'terminado', 'as contas não mudam');
    assert.equal(app.ctNuncaEmVigor(c), true);
    assert.equal(app.ctEstadoVisivel(c), 'inativo');
    igual(app.ctSeloDoEstado(c), { txt: 'Inativo', cor: 'grey' });
    assert.equal(app.ctPeriodoCurto(c), app.dPT(c.start) + ' – ' + app.dPT(c.end), 'nunca «terminou a»');
    c.end = '';
    assert.equal(app.ctPeriodo(c), 'de ' + app.dPT(c.start), 'sem fim, «de», e não «desde»');
  });

  test('já passou do início: «Terminado» se esteve em vigor, «Inativo» se nunca esteve', () => {
    const app = carregarApp();
    const h = app.today();
    const ini = app.pzAddDias(h, -200), fim = app.pzAddDias(h, -20);
    // com o dia em que acabou (a cessação, nunca antes do início): esteve em vigor
    let c = semear(app, { start: ini, end: fim, active: false, fisco: { cessacao: { data: app.pzAddDias(h, -60), motivo: '' } } });
    assert.equal(app.ctEstadoVisivel(c), 'terminado');
    igual(app.ctSeloDoEstado(c), { txt: 'Terminado', cor: 'grey' });
    // desligado antes do início (o carimbo do save): nunca esteve
    c = semear(app, { start: ini, end: fim, active: false, inativoDesde: app.pzAddDias(ini, -5) });
    assert.equal(app.ctEstadoVisivel(c), 'inativo');
    igual(app.ctSeloDoEstado(c), { txt: 'Inativo', cor: 'grey' });
    // desligado já depois de começar: esteve
    c = semear(app, { start: ini, end: fim, active: false, inativoDesde: app.pzAddDias(ini, 10) });
    assert.equal(app.ctEstadoVisivel(c), 'terminado');
    // à moda antiga (sem cessação nem carimbo): terminado, como o IRS o conta
    c = semear(app, { start: ini, end: fim, active: false });
    assert.equal(app.ctEstadoVisivel(c), 'terminado');
    // ligados, nada muda
    c = semear(app, { start: ini, end: fim });
    assert.equal(app.ctEstadoVisivel(c), 'terminado', 'o termo passou');
    c = semear(app, { start: app.pzAddDias(h, 30), inativoDesde: h });
    assert.equal(app.ctEstadoVisivel(c), 'futuro', 'um carimbo velho num ligado não conta');
    c = semear(app, { start: ini, end: app.pzAddDias(h, 30) });
    assert.equal(app.ctEstadoVisivel(c), 'ativo');
  });

  test('o save() carimba o dia em que se desligou antes de começar, e um ligado perde o carimbo', () => {
    const app = carregarApp();
    const h = app.today();
    const c = semear(app, { start: app.pzAddDias(h, 30), active: false });
    app.db.contracts.push(
      app.normContract({ id: 'C2', propertyId: 'P1', tenantIds: ['T1'], start: app.pzAddDias(h, -100), active: false }),
      app.normContract({ id: 'C3', propertyId: 'P1', tenantIds: ['T1'], start: app.pzAddDias(h, 40), active: false,
        fisco: { cessacao: { data: h, motivo: '' } } }),
      app.normContract({ id: 'C4', propertyId: 'P1', tenantIds: ['T1'], start: app.pzAddDias(h, 50), active: false, inativoDesde: '2026-01-02' }),
      app.normContract({ id: 'C5', propertyId: 'P1', tenantIds: ['T1'], start: app.pzAddDias(h, 50), inativoDesde: '2026-01-02' }),
      app.normContract({ id: 'C6', propertyId: 'P1', tenantIds: ['T1'], start: app.pzAddDias(h, 50) }));
    app.save();
    assert.equal(c.inativoDesde, h, 'desligado por começar: o dia de hoje');
    assert.equal('inativoDesde' in app.contract('C2'), false, 'já começou: o dia em que se desligou não se sabe');
    assert.equal('inativoDesde' in app.contract('C3'), false, 'com a cessação não precisa');
    assert.equal(app.contract('C4').inativoDesde, '2026-01-02', 'o carimbo que já lá está fica');
    assert.equal('inativoDesde' in app.contract('C5'), false, 'ligado outra vez: perde-o');
    assert.equal('inativoDesde' in app.contract('C6'), false, 'ligado: nada');
    // idempotente, e o carimbo segura o «Inativo» quando o início passar
    app.save();
    assert.equal(c.inativoDesde, h);
    // 60 dias depois: as duas datas 60 dias para trás de «hoje»
    c.start = app.pzAddDias(c.start, -60);
    c.inativoDesde = app.pzAddDias(c.inativoDesde, -60);
    assert.ok(c.start < h);
    assert.equal(app.ctEstadoVisivel(c), 'inativo');
  });

  test('o filtro: «Inativos» à parte, e os «Terminados» só os terminados', () => {
    const app = carregarApp();
    const h = app.today();
    semear(app, { start: app.pzAddDias(h, 30), active: false });
    app.db.contracts.push(app.normContract({ id: 'C2', propertyId: 'P1', tenantIds: ['T1'], start: app.pzAddDias(h, -300),
      end: app.pzAddDias(h, -10), active: false, fisco: { cessacao: { data: app.pzAddDias(h, -10), motivo: '' } } }));
    const passa = (st) => app.db.contracts.filter((c) => app.ctFMatch(c, { st })).map((c) => c.id);
    igual(passa('ina'), ['C1']);
    igual(passa('off'), ['C2']);
    igual(passa(''), ['C1', 'C2']);
    assert.ok(app.CT_ESTADOS_RAPIDOS.some(([v, rot]) => v === 'ina' && rot === 'Inativos'));
  });

  test('a ficha, a linha da inquilina e o seletor de uma receita dizem «inativo», nunca «terminou»', () => {
    const app = carregarApp();
    elementos(app);
    const h = app.today();
    const c = semear(app, { start: app.pzAddDias(h, 30), end: app.pzAddDias(h, 395), active: false });
    const f = app.ctFicha('C1');
    assert.match(f, /<span class="badge grey">Inativo<\/span>/);
    assert.match(f, /<span class="small">inativo<\/span>/);
    assert.match(f, /aria-valuenow="0"/, 'a barra vazia: nunca esteve em vigor');
    assert.doesNotMatch(f, /terminou|Terminado/);
    const l = app.pesLinhaContrato(c, 'findo');
    assert.ok(l.includes('inativo · de ' + app.dPT(c.start) + ' a ' + app.dPT(c.end)), l);
    assert.doesNotMatch(l, /terminou/);
    const op = app.txOpcoesDoContrato({ kind: 'income', propertyId: 'P1' }, [c]).find((o) => o.v === 'C1');
    assert.match(op.label, / · inativo$/);
  });
});
