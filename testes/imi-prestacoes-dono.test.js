// As prestações do IMI pela nota de cada dono (KAN-231). A AT manda a cada
// pessoa uma nota com todos os prédios dela (CIMI art. 119.º n.º 1), e as
// prestações são as do total dessa nota (art. 120.º n.º 1: até 100 € uma, em
// maio; até 500 € duas, maio e novembro; acima três, maio, agosto e
// novembro); num prédio em compropriedade cada um paga a sua parte na sua
// nota (art. 82.º n.º 1). A app escolhia as prestações imóvel a imóvel: dois
// imóveis de 300 € do mesmo dono davam duas em cada um, e a AT cobra os 600 €
// em três. Agora cada imóvel continua com o seu planeado (a sua parte), e o
// número e os meses vêm da nota de cada dono, com os imóveis que estão na
// app; mudar o IMI de um imóvel refaz os outros do mesmo dono, sem duplicar
// nem voltar a pedir as prestações já pagas; numa casa partilhada entre
// contas só a conta de quem a criou escolhe os meses; os planeados da renda,
// do condomínio e do seguro não mudam.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, igual, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

// a app vive num dia fixo: maio e agosto já passaram, novembro ainda não
const app = carregarApp({ hoje: '2026-09-06' });
afterEach(() => repor(app));
afterEach(() => { app.window.CW = undefined; app.definirServicosDesligados([]); });
const ANO = 2026;

beforeEach(() => {
  limpar(app);
  app.db.owners.push(app.normPerson({ id: 'rita', name: 'Rita' }), app.normPerson({ id: 'bruno', name: 'Bruno' }));
});
/* Um imóvel novo na base. Recebe: id; extra (os campos). Devolve: o imóvel. */
const casa = (id, extra) => { const p = app.normProp(Object.assign({ id, name: id, ownerIds: ['rita'] }, extra)); app.db.properties.push(p); return p; };
/* As prestações do IMI de um imóvel como planeados: [mês, valor]. */
const imis = (p) => app.propRecsOf(p, 'imi').map((r) => [Number(r.next.slice(5, 7)), r.tx.amount]);
const meses = (p) => app.imiPlanoDaCasa(p).prestacoes.map((x) => x.mes);
/* A Rita com sessão: os imóveis dela são dela (criador), os do cargos são o que se diz. */
const sessao = (cargos) => { app.window.CW = { user: { id: 'rita' }, cargos: cargos || {}, pessoas: {} }; };

describe('o exemplo do cartão e o imóvel sozinho', () => {
  test('dois imóveis de 300 € do mesmo dono somam 600 € na nota: três prestações em cada um', () => {
    const a = casa('A', { imi: 300 }), b = casa('B', { imi: 300 });
    app.syncAllPropRecs();
    igual(imis(a), [[5, 100], [8, 100], [11, 100]]);
    igual(imis(b), [[5, 100], [8, 100], [11, 100]]);
    igual(app.propRecsOf(a, 'imi').map((r) => r.name), ['IMI · A (1.ª de 3)', 'IMI · A (2.ª de 3)', 'IMI · A (3.ª de 3)']);
    igual(app.propRecsOf(a, 'imi').map((r) => r.next), [(ANO + 1) + '-05-31', (ANO + 1) + '-08-31', ANO + '-11-30']);
    const d = app.imiPlanoDaCasa(a).donos;
    igual(d.map((x) => [x.id, x.parte, x.total, x.n]), [['o:rita', 1, 600, 3]]);
  });

  test('um imóvel sozinho tem as prestações de sempre, ao cêntimo', () => {
    const a = casa('A');
    for (const v of [0.5, 80, 100, 100.01, 333.33, 400, 500, 500.01, 1000, 1234.57]) {
      a.imi = v;
      igual(app.imiPlanoDaCasa(a).prestacoes, JSON.parse(JSON.stringify(app.imiPrestacoes(v))), 'o IMI de ' + v);
    }
    a.imi = 0;
    igual(app.imiPlanoDaCasa(a), { prestacoes: [], donos: [] });
  });

  test('sem donos indicados (sem sessão e sem fichas), os imóveis são todos de quem usa a app', () => {
    app.db.owners = [];
    const a = casa('A', { imi: 300, ownerIds: [] }), b = casa('B', { imi: 300, ownerIds: [] });
    igual(meses(a), [5, 8, 11]);
    igual(meses(b), [5, 8, 11]);
    igual(app.imiPlanoDaCasa(a).donos.map((x) => [x.id, x.eu, x.total]), [['', true, 600]]);
  });
});

describe('as fronteiras dos 100 € e dos 500 €, no total da nota', () => {
  test('50 + 50 são 100: uma só; 50 + 50,01 passam de 100: duas', () => {
    const a = casa('A', { imi: 50 }), b = casa('B', { imi: 50 });
    igual(meses(a), [5]);
    b.imi = 50.01;
    igual(meses(a), [5, 11]);
    igual(meses(b), [5, 11]);
    igual(app.imiPlanoDaCasa(b).prestacoes.map((x) => x.amount), [25, 25.01], 'os cêntimos que sobram ficam na primeira');
  });

  test('250 + 250 são 500: duas; 250 + 250,01 passam de 500: três', () => {
    const a = casa('A', { imi: 250 }), b = casa('B', { imi: 250 });
    igual(meses(a), [5, 11]);
    b.imi = 250.01;
    igual(meses(a), [5, 8, 11]);
    igual(app.imiPlanoDaCasa(a).prestacoes.map((x) => x.amount), [83.34, 83.33, 83.33]);
  });
});

describe('a meias: cada dono paga a sua parte na nota dele', () => {
  test('com outra conta: a minha metade nas minhas três, a do Bruno nas duas dele; o imóvel paga a soma de cada mês', () => {
    casa('A', { imi: 400 });
    const m = casa('M', { imi: 400, ownerIds: ['rita', 'bruno'] });
    // Rita: 400 + 200 = 600, três; Bruno: 200, duas
    const pl = app.imiPlanoDaCasa(m);
    igual(pl.donos.map((x) => [x.id, x.parte, x.total, x.n]), [['o:rita', 0.5, 600, 3], ['o:bruno', 0.5, 200, 2]]);
    igual(pl.prestacoes.map((x) => [x.mes, x.amount]), [[5, 166.66], [8, 66.67], [11, 166.67]]);
    assert.equal(Math.round(pl.prestacoes.reduce((s, x) => s + x.amount, 0) * 100), 40000, 'a soma é o IMI inteiro');
    // o outro imóvel da Rita também vai em três
    igual(meses(app.prop('A')), [5, 8, 11]);
  });

  test('com as quotas escritas: 75 % e 25 % entram assim em cada nota', () => {
    const m = casa('M', { imi: 400, ownerIds: ['rita', 'bruno'], ownerShares: { rita: 75, bruno: 25 } });
    igual(app.imiPlanoDaCasa(m).donos.map((x) => [x.id, x.total, x.n]), [['o:rita', 300, 2], ['o:bruno', 100, 1]]);
    igual(app.imiPlanoDaCasa(m).prestacoes.map((x) => [x.mes, x.amount]), [[5, 250], [11, 150]]);
  });

  test('com um comproprietário sem conta: a parte dele na nota dele, junta pelo nome de imóvel para imóvel', () => {
    casa('A', { imi: 400, comproprietariosFora: [] });
    const m = casa('M', { imi: 400, comproprietariosFora: [{ nome: 'Joana Lopes', quota: 50 }] });
    let pl = app.imiPlanoDaCasa(m);
    igual(pl.donos.map((x) => [x.id, x.nome, x.parte, x.total, x.n]), [['o:rita', 'Rita', 0.5, 600, 3], ['f:joana lopes', 'Joana Lopes', 0.5, 200, 2]]);
    igual(pl.prestacoes.map((x) => [x.mes, x.amount]), [[5, 166.66], [8, 66.67], [11, 166.67]]);
    // a Joana também é dona de outro imóvel da Rita (escrita de outra maneira): a nota dela soma os dois
    casa('N', { imi: 700, comproprietariosFora: [{ nome: '  joana  LOPES ', quota: 50 }] });
    pl = app.imiPlanoDaCasa(m);
    igual(pl.donos.map((x) => [x.id, x.total, x.n]), [['o:rita', 950, 3], ['f:joana lopes', 550, 3]]);
    igual(pl.prestacoes.map((x) => [x.mes, x.amount]), [[5, 133.34], [8, 133.33], [11, 133.33]]);
  });
});

describe('mudar o IMI de um imóvel refaz os outros do mesmo dono', () => {
  test('no Guardar do formulário: o outro imóvel passa de duas a três, e volta quando o primeiro é apagado', () => {
    janelasFalsas(app, 'paintThumbs', 'render', 'buildNav', 'save');
    app.toast = () => {}; app.avisoComVer = () => {};
    app.loanStartsAntes = () => ({});
    app.perguntarPrestacoesEmFalta = () => {};
    const a = casa('A', { imi: 300 });
    casa('B', { imi: 150 });
    app.syncAllPropRecs();
    igual(imis(a), [[5, 150], [11, 150]], '450 € na nota: duas');
    app.collectProp = () => { app.pForm.imi = 250; };
    app.propModal('B');
    app.onSave();
    igual(imis(app.prop('B')), [[5, 83.34], [8, 83.33], [11, 83.33]]);
    igual(imis(a), [[5, 100], [8, 100], [11, 100]], 'o outro imóvel seguiu a nota de 550 €');
    // apagar o B: a nota volta a ter só os 300 € do A
    app.confirmModal = (t, x, sim) => sim();
    app.comDesfazer = () => {};
    app.closeAllModals = () => {};
    app.delProp('B');
    igual(imis(a), [[5, 150], [11, 150]]);
  });

  test('sem duplicar nem voltar a pedir as já pagas: cada planeado fica no lugar do seu mês, com o next que tinha', () => {
    const a = casa('A', { imi: 300 }), b = casa('B', { imi: 150 });
    app.syncAllPropRecs();
    const [maio, nov] = app.propRecsOf(a, 'imi');
    maio.next = (ANO + 1) + '-05-31';                 // a de maio já paga (passou ao ano que vem)
    nov.next = (ANO + 1) + '-11-30';                   // a de novembro paga mais cedo
    nov.name = 'IMI de novembro'; nov.tx.label = 'IMI de novembro';
    b.imi = 250;
    app.syncPropRecs(b); app.syncImiDosOutros('B');
    const r = app.propRecsOf(a, 'imi');
    assert.equal(r.length, 3, 'três, sem duplicados');
    igual(r.map((x) => x.id).filter((id) => id === maio.id || id === nov.id), [maio.id, nov.id], 'maio e novembro são os mesmos planeados');
    igual(r.map((x) => [x.tx.propRecN, x.next, x.tx.amount]), [[1, (ANO + 1) + '-05-31', 100], [2, (ANO + 1) + '-08-31', 100], [3, (ANO + 1) + '-11-30', 100]],
      'a de novembro, já paga, não volta a pedir-se este ano; agosto nasce no do ano que vem');
    assert.equal(r[2].name, 'IMI de novembro', 'o nome mudado à mão fica');
    assert.equal(r[0].name, 'IMI · A (1.ª de 3)', 'o automático acompanha o lugar');
    // e de três para duas: agosto sai, maio e novembro ficam
    b.imi = 100;
    app.syncPropRecs(b); app.syncImiDosOutros('B');
    const s = app.propRecsOf(a, 'imi');
    igual(s.map((x) => [x.id, x.tx.propRecN, x.next]), [[maio.id, 1, (ANO + 1) + '-05-31'], [nov.id, 2, (ANO + 1) + '-11-30']]);
    // sincronizar outra vez não mexe em nada
    const antes = JSON.stringify(app.db.recurring);
    app.syncAllPropRecs();
    assert.equal(JSON.stringify(app.db.recurring), antes);
  });

  test('dois planeados no mesmo lugar (de uma fusão) ficam num só', () => {
    const a = casa('A', { imi: 300 }); casa('B', { imi: 300 });
    app.syncPropRecs(a);
    const [r1, r2, r3] = app.propRecsOf(a, 'imi');
    // três que deviam estar nos lugares 1, 2 e 3 e estão no 1, 1 e 3: o de maio fica, o repetido sai, agosto nasce
    r2.tx.propRecN = 1;
    app.syncPropRecs(a);
    igual(imis(a), [[5, 100], [8, 100], [11, 100]]);
    const ids = app.propRecsOf(a, 'imi').map((r) => r.id);
    assert.ok(ids[0] === r1.id && ids[2] === r3.id && ids.indexOf(r2.id) < 0);
  });
});

describe('numa casa partilhada entre contas, só quem a criou escolhe os meses', () => {
  test('a conta que não a criou fica com os meses que a casa tem, e acerta o valor quando o IMI muda', () => {
    sessao({ M: { dono: true, criador: false } });
    casa('A', { imi: 500 });
    const m = casa('M', { imi: 180, ownerIds: ['bruno', 'rita'] });
    // sem planeados ainda, nascem pela minha conta: a minha nota 590 € (três), a do Bruno, como a vejo, 90 € (uma)
    app.syncPropRecs(m);
    igual(imis(m), [[5, 120], [8, 30], [11, 30]]);
    // a conta do Bruno, que a criou, pô-los em maio 135 e novembro 45 (a nota dele tem 400 € que eu não vejo)
    app.db.recurring = app.db.recurring.filter((r) => r.tx.propertyId !== 'M');
    const planeado = (id, n, amount, next) => app.normRec({ id, auto: true, name: 'IMI · M (' + n + '.ª de 2)', autoName: 'IMI · M (' + n + '.ª de 2)', every: 'year', next,
      tx: { kind: 'expense', label: 'IMI · M (' + n + '.ª de 2)', amount, propertyId: 'M', category: 'Impostos', sub: 'IMI', propRec: 'imi', propRecN: n } });
    app.db.recurring.push(planeado('m1', 1, 135, (ANO + 1) + '-05-31'), planeado('m2', 2, 45, ANO + '-11-30'));
    const antes = JSON.stringify(app.db.recurring.filter((r) => r.tx.propertyId === 'M'));
    app.syncAllPropRecs();
    assert.equal(JSON.stringify(app.db.recurring.filter((r) => r.tx.propertyId === 'M')), antes, 'a minha conta não as desfaz');
    // o IMI da casa sobe: os mesmos dois, com o valor novo na proporção dos de antes
    m.imi = 240;
    app.syncPropRecs(m);
    igual(app.propRecsOf(m, 'imi').map((r) => [r.id, r.tx.amount, r.next]), [['m1', 180, (ANO + 1) + '-05-31'], ['m2', 60, ANO + '-11-30']]);
    // a frase do formulário diz as mesmas que os planeados, e de quem são os meses
    m._sharedFrom = 'Bruno';
    assert.match(app.imvFraseImi(300, m), /^IMI 300,00.€\/ano em 2 prestações \(225,00.€ e 75,00.€\), no fim de maio e de novembro, para confirmares na data\. As prestações são as que a conta de Bruno escolheu, pela nota de cobrança do IMI de cada dono com os imóveis que ela conhece\.$/);
    assert.match(app.propFicha('M'), /<span class="imv-fixa-n">IMI<\/span><span class="small">mai · nov<\/span>/);
    // a conta de quem a criou escolhe: com a minha sessão como criadora, os meses passam aos da minha conta
    // (a minha nota 620 €, três; a do Bruno 120 €, duas), e os dois que havia ficam nos lugares dos seus meses
    sessao({ M: { dono: true, criador: true } });
    app.syncPropRecs(m);
    igual(imis(m), [[5, 100], [8, 40], [11, 100]]);
    igual(app.propRecsOf(m, 'imi').map((r) => r.id).filter((id) => id === 'm1' || id === 'm2'), ['m1', 'm2']);
  });

  test('um imóvel em que só colaboro não tem planeados meus', () => {
    sessao({ C: { dono: false, nome: 'Contabilista', perms: ['rec.view'] } });
    const c = casa('C', { imi: 300, ownerIds: ['bruno'] });
    app.syncAllPropRecs();
    assert.equal(app.propRecsOf(c).length, 0);
  });
});

describe('o que não muda', () => {
  test('a renda, o condomínio e o seguro ficam iguais quando as prestações do IMI mudam', () => {
    const a = casa('A', { imi: 300, condominio: 40, seguro: 120, seguroMes: 3 }), b = casa('B', { imi: 150 });
    app.db.tenants.push(app.normPerson({ id: 'T', name: 'Ana' }));
    app.db.contracts.push(app.normContract({ id: 'C', propertyId: 'A', tenantIds: ['T'], rent: 750, start: '2026-01-01', payDay: 8 }));
    app.syncAllContractRecs();
    app.syncAllPropRecs();
    const outros = () => JSON.stringify(app.db.recurring.filter((r) => !(r.tx && r.tx.propRec === 'imi')));
    const antes = outros();
    assert.equal(app.db.recurring.filter((r) => !(r.tx && r.tx.propRec === 'imi')).length, 3, 'a renda, o condomínio e o seguro');
    b.imi = 250;
    app.syncPropRecs(b); app.syncImiDosOutros('B');
    igual(imis(a), [[5, 100], [8, 100], [11, 100]]);
    assert.equal(outros(), antes);
  });

  test('um imóvel vendido antes deste ano já não está na nota; vendido este ano ainda está', () => {
    const a = casa('A', { imi: 300 }), b = casa('B', { imi: 300, vendido: '2025-06-01' });
    igual(meses(a), [5, 11]);
    igual(meses(b), [5, 8, 11], 'o vendido conta-se a si mesmo');
    b.vendido = '2026-06-01';
    igual(meses(a), [5, 8, 11]);
  });
});

describe('a frase do formulário e a ficha', () => {
  test('diz de que nota vêm as prestações, com os imóveis que estão na app', () => {
    sessao();
    const a = casa('A', { imi: 300 });
    assert.equal(app.imvFraseImi(300, a), 'IMI 300,00\u202F€/ano em 2 prestações de 150,00\u202F€, no fim de maio e de novembro, para confirmares na data. ' +
      'A AT manda a cada dono uma só nota de cobrança do IMI, com todos os prédios dele, e as prestações dependem do total. A tua, na app, só tem este imóvel.');
    casa('B', { imi: 300 });
    assert.equal(app.imvFraseImi('300', a), 'IMI 300,00\u202F€/ano em 3 prestações de 100,00\u202F€, no fim de maio, de agosto e de novembro, para confirmares na data. ' +
      'A AT manda a cada dono uma só nota de cobrança do IMI, com todos os prédios dele, e as prestações dependem do total. A tua soma 600,00\u202F€ com os imóveis que estão na app.');
    // o valor que se está a escrever conta, não o guardado
    assert.match(app.imvFraseImi('50', a), /^IMI 50,00 €\/ano em 2 prestações de 25,00 €, no fim de maio e de novembro[^]*soma 350,00 €/);
    assert.match(app.imvFraseImi('250', a), /^IMI 250,00 €\/ano em 3 prestações \(83,34 €, 83,33 € e 83,33 €\)[^]*soma 550,00 €/);
    // sem o imóvel, a frase de sempre
    assert.equal(app.imvFraseImi(300), 'IMI 300,00\u202F€/ano em 2 prestações de 150,00\u202F€, no fim de maio e de novembro, para confirmares na data.');
  });

  test('com vários donos, a nota de cada um e em quantas prestações', () => {
    sessao();
    casa('A', { imi: 400 });
    const m = casa('M', { imi: 400, ownerIds: ['rita', 'bruno'], comproprietariosFora: [] });
    assert.equal(app.imvFraseImi(400, m), 'IMI 400,00\u202F€/ano em 3 prestações (166,66\u202F€, 66,67\u202F€ e 166,67\u202F€), no fim de maio, de agosto e de novembro, para confirmares na data. ' +
      'A AT manda a cada dono uma só nota de cobrança do IMI, com todos os prédios dele, e as prestações dependem do total. Cada dono paga a sua parte na sua, com os imóveis que estão na app: a tua, 600,00\u202F€ (3\u00a0prestações) e a de Bruno, 200,00\u202F€ (2\u00a0prestações).');
    const n = casa('N', { imi: 120, ownerIds: ['bruno'] });
    n.ownerIds = ['bruno', 'rita']; n.ownerShares = { bruno: 90, rita: 10 };
    assert.match(app.imvFraseImi(120, n), /a tua, 612,00\u202F€ \(3\u00a0prestações\) e a de Bruno, 308,00\u202F€ \(2\u00a0prestações\)\.$/);
    // um imóvel só do Bruno: a nota dele, com os imóveis dele que estão na minha app
    m.imi = 0; casa('S', { imi: 60, ownerIds: ['bruno'] });
    assert.match(app.imvFraseImi(60, app.prop('S')), /em 2 prestações de 30,00\u202F€[^]*A AT manda a cada dono uma só nota de cobrança do IMI, com todos os prédios dele, e as prestações dependem do total\. A de Bruno soma 168,00\u202F€ com os imóveis que estão na app\.$/);
  });

  test('a ficha mostra os meses dos planeados; sem eles, os da nota', () => {
    const a = casa('A', { imi: 300 }); casa('B', { imi: 300 });
    const linha = () => (app.propFicha('A').match(/<span class="imv-fixa-n">IMI<\/span><span class="small">([^<]*)<\/span>/) || [])[1];
    assert.equal(linha(), 'mai · ago · nov');
    app.syncAllPropRecs();
    assert.equal(linha(), 'mai · ago · nov');
    app.propRecsOf(a, 'imi')[1].next = (ANO + 1) + '-09-15';   // a pessoa mudou a de agosto para setembro
    assert.equal(linha(), 'mai · set · nov');
  });

  test('o formulário diz a regra da nota por baixo, e a frase segue o campo', () => {
    sessao();
    casa('A', { imi: 300 });
    app.pForm = app.normProp({ id: 'novo', name: 'Novo', imi: 300 });
    const html = app.propBody();
    assert.match(html, /A AT manda a cada dono uma só nota de cobrança do IMI, com todos os prédios dele, e as prestações contam-se pelo total dela; a app soma os imóveis que estão nela\./);
    assert.match(html, /id="imv_imi_frase"[^>]*>IMI 300,00\u202F€\/ano em 3 prestações[^<]*soma 600,00\u202F€/);
    const el = app.document.getElementById('imv_imi_frase');
    app.imvImiMudou('500');
    assert.match(el.textContent, /^IMI 500,00\u202F€\/ano em 3 prestações[^]*soma 800,00\u202F€ com os imóveis que estão na app\.$/);
  });
});
