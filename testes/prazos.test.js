// Os prazos do ciclo de vida: as janelas legais do arrendamento medem-se em
// dias de pré-aviso, e um cálculo errado aqui custa dinheiro a alguém. Tudo
// com data de referência fingida — um teste de calendário que depende do
// dia em que corre não é um teste.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, repor } from './arnes.js';

const app = carregarApp();
afterEach(() => repor(app));

// uma base limpa com um contrato ativo parametrizável
function monta(extra) {
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Lisboa' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana', ccValid: '' })];
  app.db.owners = [];
  app.db.contracts = [app.normContract(Object.assign({
    id: 'C1', name: 'Ana · T2', propertyId: 'P1', tenantIds: ['T1'],
    rent: 800, start: '2025-03-01', end: '', increase: null, active: true,
  }, extra))];
  app.db.transactions = [];
  app.db.settings.prazosVistos = {};
}

// uma renda recebida do contrato C1 (ou sem contrato, com contractId: null)
function renda(id, date, extra) {
  app.db.transactions.push(app.normTx(Object.assign({
    id, kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 800, date,
    propertyId: 'P1', contractId: 'C1',
  }, extra || {})));
}

const AT = ['modelo2', 'cessacao', 'recibos', 'irs', 'fev15'];
const daAT = (l) => l.filter((p) => AT.includes(p.tipo));

describe('a janela de oposição e o fim do contrato', () => {
  test('a 130 dias do fim, a oposição avisa e diz a data-limite dos 120 dias', () => {
    monta({ end: '2027-01-10' });                    // hoje fingido: 2026-09-02
    const l = app.prazosDe('2026-09-02');
    const op = l.find((p) => p.tipo === 'oposicao');
    assert.ok(op, 'a oposição está na janela (150 dias de antecedência)');
    assert.equal(op.alvo, '2026-09-12', 'o alvo é end − 120 dias');
    assert.equal(op.dias, 10);
    assert.equal(op.urg, 'breve');
    assert.match(op.sub, /até 12\/09\/2026/, 'a data que se lê é a forma portuguesa');
    assert.ok(!l.find((p) => p.tipo === 'fim'), 'o fim só entra a 60 dias');
  });

  test('passada a data de oposição ela desaparece; o fim aguenta depois de passar', () => {
    monta({ end: '2026-10-01' });
    const l = app.prazosDe('2026-09-20');            // oposição foi a 03-06
    assert.ok(!l.find((p) => p.tipo === 'oposicao'), 'oposição fora de prazo não chateia');
    const fim = l.find((p) => p.tipo === 'fim');
    assert.equal(fim.dias, 11);
    const l2 = app.prazosDe('2026-10-05');
    assert.equal(l2.find((p) => p.tipo === 'fim').urg, 'passado', 'o fim passado continua acionável');
  });

  test('contrato inativo ou sem fim não gera nada', () => {
    monta({ end: '2026-10-01', active: false });
    assert.equal(app.prazosDe('2026-09-20').length, 0);
    monta({ end: '' });
    // o Modelo 2 de um contrato por indicar é outro assunto (ver «os prazos da AT»)
    assert.equal(app.prazosDe('2026-09-20').filter((p) => p.tipo !== 'cc' && !AT.includes(p.tipo)).length, 0);
  });
});

describe('o aumento anual', () => {
  test('avisa antes do aniversário, com a data-limite dos 30 dias', () => {
    monta({ increase: 2.5 });                        // start 2025-03-01
    const l = app.prazosDe('2027-01-20');            // aniversário: 2027-03-01
    const a = l.find((p) => p.tipo === 'aumento');
    assert.ok(a, 'a 40 dias do limite (45 de antecedência) está na janela');
    assert.equal(a.alvo, '2027-01-30', 'o alvo é o aniversário − 30 dias');
    assert.match(a.sub, /01\/03\/2027/);
    assert.match(a.sub, /\+2\.5%/);
  });

  test('sem increase configurado não há aviso de aumento', () => {
    monta({});
    assert.ok(!app.prazosDe('2027-01-20').find((p) => p.tipo === 'aumento'));
  });
});

describe('documentos e taxa fixa', () => {
  test('o CC de um inquilino ativo avisa a 60 dias; o de um sem contrato não', () => {
    monta({});
    app.db.tenants[0].ccValid = '2026-11-01';
    app.db.tenants.push(app.normPerson({ id: 'T2', name: 'Bruno', ccValid: '2026-11-01' }));
    const l = app.prazosDe('2026-09-10');
    const ccs = l.filter((p) => p.tipo === 'cc');
    assert.equal(ccs.length, 1, 'só a Ana, que tem contrato ativo');
    assert.match(ccs[0].titulo, /Ana/);
  });

  test('o certificado energético e o fim da taxa fixa entram nas janelas certas', () => {
    monta({});
    app.db.properties[0].energyValid = '2026-11-15';
    app.db.properties[0].loans = [app.normLoan({
      id: 'L1', name: 'Aquisição', type: 'mista', rate: 3.0, fixedYears: 2, outstanding: 90000,
      start: '2024-12-01', euribor: 2.1, spread: 1.0,
    })];
    /* a fase da taxa conta pelas prestações registadas, o relógio da simulação
       (credito.js:fimDaFaseFixa): com as 21 de dezembro de 2024 a agosto de 2026
       em dia, a primeira à taxa variável é a 25.ª — a de dezembro de 2026 */
    for (let k = 0; k < 21; k++) {
      const y = 2024 + Math.floor((11 + k) / 12), m = ((11 + k) % 12) + 1;
      app.db.transactions.push(app.normTx({ kind: 'loan', loanId: 'L1', propertyId: 'P1', amount: 400, principal: 200, date: y + '-' + String(m).padStart(2, '0') + '-01' }));
    }
    const l = app.prazosDe('2026-09-10');
    const en = l.find((p) => p.tipo === 'energia');
    assert.ok(en && en.dias === 66, 'energia na janela dos 90 dias');
    assert.equal(en.abrir, "propView('P1')", 'e abre a ficha do imóvel');
    const tx = l.find((p) => p.tipo === 'taxa');
    assert.equal(tx.alvo, '2026-12-01', 'fim da fase fixa: fixedYears × 12 − registadas prestações depois da próxima por pagar');
    assert.match(tx.sub, /3%.*3,1%/s);
    assert.equal(tx.abrir, "mortView('P1','L1')", 'e abre a ficha da hipoteca');
  });
});

/* Os prazos da AT nascem do estado fiscal do contrato. «Não declarado» é uma
   escolha do senhorio: não nasce prazo nenhum dela. O `hoje` fingido manda
   em tudo, incluindo no «ano anterior» e nos «últimos três meses». */
describe('os prazos da AT', () => {
  test('o Modelo 2 avisa um contrato por indicar até ao fim do mês seguinte ao início, e continua depois', () => {
    monta({});                                       // start 2025-03-01, estado ''
    const m2 = app.prazosDe('2025-04-01').find((p) => p.tipo === 'modelo2');
    assert.ok(m2, 'na janela dos 45 dias');
    assert.equal(m2.alvo, '2025-04-30', 'o fim do mês seguinte ao início');
    assert.equal(m2.dias, 29);
    assert.match(m2.titulo, /Modelo 2.*Ana · T2/);
    assert.match(m2.sub, /até 30\/04\/2025/i, 'diz a data-limite');
    assert.match(m2.sub, /marca-o na ficha e este aviso desaparece/, 'e como o calar, sem julgar');
    assert.equal(m2.abrir, "ctView('C1')", 'tocar lê a ficha do contrato');
    assert.ok(m2.chave.includes('2025-04-30'), 'a chave leva a data-alvo');
    assert.ok(!app.prazosDe('2025-02-01').find((p) => p.tipo === 'modelo2'), 'a 88 dias ainda não');
    const tarde = app.prazosDe('2025-09-10').find((p) => p.tipo === 'modelo2');
    assert.ok(tarde && tarde.urg === 'passado', 'passado o alvo continua, até se indicar o estado');
  });

  test('o Modelo 2 não aparece num contrato declarado, nem num não declarado, nem num que já terminou', () => {
    monta({ fisco: { estado: 'declarado' } });
    assert.ok(!app.prazosDe('2025-04-01').find((p) => p.tipo === 'modelo2'), 'declarado: já foi comunicado');
    monta({ fisco: { estado: 'naoDeclarado' } });
    assert.ok(!app.prazosDe('2025-04-01').find((p) => p.tipo === 'modelo2'), 'não declarado: escolha do senhorio');
    monta({ end: '2025-12-31' });
    assert.ok(!app.prazosDe('2026-03-01').find((p) => p.tipo === 'modelo2'), 'terminado em hoje fingido: não pede o início');
    monta({ start: '' });
    assert.ok(!app.prazosDe('2025-04-01').find((p) => p.tipo === 'modelo2'), 'sem início não há data-limite');
  });

  test('a cessação só num contrato declarado que acabou mesmo, pelo dia em que acabou', () => {
    monta({ fisco: { estado: 'declarado' }, end: '2026-06-30', active: false });
    const c = app.prazosDe('2026-07-05').find((p) => p.tipo === 'cessacao');
    assert.ok(c, 'terminado à mão, com o termo passado: avisa');
    assert.equal(c.alvo, '2026-07-31', 'o fim do mês seguinte ao da cessação');
    assert.match(c.sub, /até 31\/07\/2026/i);
    assert.match(c.sub, /acabou a 30\/06\/2026/);
    assert.match(c.sub, /Modelo 2 também serve para a cessação/);
    assert.equal(c.abrir, "ctView('C1')");
    monta({ fisco: { estado: 'declarado' }, end: '2026-06-30' });
    assert.ok(!app.prazosDe('2026-07-05').find((p) => p.tipo === 'cessacao'), 'ativo com o termo passado: renovou-se, não cessou');
    monta({ fisco: { estado: 'declarado', cessacao: { data: '2026-05-10', motivo: '02' } }, end: '2027-02-28', active: false });
    assert.equal(app.prazosDe('2026-06-01').find((p) => p.tipo === 'cessacao').alvo, '2026-06-30', 'com o dia da cessação, conta dele e não do termo');
    monta({ fisco: { estado: 'declarado' }, end: '2027-02-28', active: false });
    assert.ok(!app.prazosDe('2026-07-05').find((p) => p.tipo === 'cessacao'), 'terminado sem o dia e com o termo à frente: não se sabe quando acabou');
    monta({ end: '2026-06-30', active: false });     // por indicar
    assert.ok(!app.prazosDe('2026-07-05').find((p) => p.tipo === 'cessacao'), 'por indicar: não se sabe se a AT o conhece');
  });

  test('o recibo por emitir é de uma renda de contrato declarado sem recibo, dos últimos três meses', () => {
    monta({ fisco: { estado: 'declarado' } });
    renda('R1', '2026-08-05');
    const r = app.prazosDe('2026-09-12').find((p) => p.tipo === 'recibos');
    assert.ok(r, 'renda de agosto sem recibo');
    assert.equal(r.alvo, '2026-08-05', 'o recibo passa-se quando se recebe: o alvo é o dia da renda');
    assert.equal(r.dias, -38);
    assert.match(r.titulo, /Recibo de renda por emitir — Ana · T2/);
    assert.match(r.sub, /Renda de agosto de 2026 recebida a 05\/08\/2026/);
    // o recibo marca-se como emitido no próprio aviso (N062): «Marcar como emitido»
    assert.match(r.sub, /e marca-o como emitido\./);
    assert.equal(r.abrir, "txView('R1')", 'a ficha do movimento, onde está o «Editar»');
    assert.ok(r.chave.startsWith('recibos:R1'), 'a chave é a do movimento');
    app.db.transactions[0].periodo = '2026-07';
    assert.match(app.prazosDe('2026-09-12').find((p) => p.tipo === 'recibos').sub, /Renda de julho de 2026/, 'o mês é o da renda, quando se disse qual é');
    app.db.transactions[0].recibo = true;
    assert.ok(!app.prazosDe('2026-09-12').find((p) => p.tipo === 'recibos'), 'com recibo emitido some');
  });

  test('sem contrato declarado, ou fora dos três meses, não há recibo a pedir', () => {
    monta({});                                       // por indicar
    renda('R1', '2026-08-05');
    assert.ok(!app.prazosDe('2026-09-12').find((p) => p.tipo === 'recibos'), 'por indicar: a AT ainda não emite recibos deste contrato');
    monta({ fisco: { estado: 'declarado' } });
    renda('R2', '2026-05-20');                       // três meses antes de setembro: junho em diante
    assert.ok(!app.prazosDe('2026-09-12').find((p) => p.tipo === 'recibos'), 'uma renda de maio já não entra em setembro');
    assert.ok(app.prazosDe('2026-06-20').find((p) => p.tipo === 'recibos'), 'mas entrava em junho: o hoje fingido manda');
    monta({ fisco: { estado: 'declarado' } });
    renda('R3', '2026-08-05', { sub: 'Indemnização' });
    assert.ok(!app.prazosDe('2026-09-12').find((p) => p.tipo === 'recibos'), 'a indemnização não leva recibo de renda');
    monta({ fisco: { estado: 'declarado' } });
    renda('R5', '2026-08-05', { sub: 'Caução' });
    assert.ok(app.prazosDe('2026-09-12').find((p) => p.tipo === 'recibos'), 'a caução sim: a AT trata-a como renda do ano em que se recebe');
    monta({ fisco: { estado: 'declarado' } });
    renda('R4', '2026-08-05', { contractId: null });
    assert.ok(!app.prazosDe('2026-09-12').find((p) => p.tipo === 'recibos'), 'sem contrato não se sabe de que contrato é o recibo');
  });

  test('o IRS avisa de abril a junho quando houve rendas no ano anterior, e abre a página Declaração', () => {
    monta({});                                       // por indicar conta: é renda a declarar
    renda('R1', '2025-06-05');
    const i = app.prazosDe('2026-04-01').find((p) => p.tipo === 'irs');
    assert.ok(i, 'a 1 de abril entra');
    assert.equal(i.alvo, '2026-06-30');
    assert.equal(i.dias, 90);
    assert.match(i.titulo, /Anexo F de 2025/);
    assert.match(i.sub, /1 de abril a 30 de junho/);
    assert.match(i.sub, /página Declaração/);
    assert.equal(i.abrir, "go('fisco')");
    assert.equal(i.chave, 'irs:2025');
    assert.ok(!app.prazosDe('2026-03-31').find((p) => p.tipo === 'irs'), 'a 31 de março ainda não');
    assert.ok(!app.prazosDe('2026-07-01').find((p) => p.tipo === 'irs'), 'passado o prazo não fica a pesar');
    assert.equal(app.prazosDe('2026-04-01').filter((p) => p.tipo === 'irs').length, 1, 'um só por ano, não um por renda');
  });

  test('o ano do IRS é o do hoje fingido, e uma renda sem contrato conta', () => {
    monta({});
    renda('R1', '2026-06-05', { contractId: null });
    const i = app.prazosDe('2027-04-01').find((p) => p.tipo === 'irs');
    assert.ok(i, 'em 2027 declara-se 2026');
    assert.equal(i.alvo, '2027-06-30');
    assert.ok(!app.prazosDe('2026-04-01').find((p) => p.tipo === 'irs'), 'em 2026 não houve rendas de 2025');
  });

  test('o IRS não aparece se as únicas rendas foram de um contrato não declarado', () => {
    monta({ fisco: { estado: 'naoDeclarado' } });
    renda('R1', '2025-06-05');
    renda('R2', '2025-07-05');
    assert.ok(!app.prazosDe('2026-04-01').find((p) => p.tipo === 'irs'));
  });

  test('o 15 de fevereiro só num contrato declarado com redução pela duração, no ano seguinte ao início do período', () => {
    // seis anos: irsRate 15 %, abaixo dos 25
    monta({ fisco: { estado: 'declarado' }, start: '2025-03-01', end: '2031-02-28' });
    assert.ok(app.irsRate(app.db.contracts[0]) < 25, 'a taxa é reduzida');
    renda('R1', '2025-06-05');
    const f = app.prazosDe('2026-01-10').find((p) => p.tipo === 'fev15');
    assert.ok(f, 'em janeiro entra (45 dias)');
    assert.equal(f.alvo, '2026-02-15');
    assert.equal(f.dias, 36);
    assert.match(f.titulo, /duração do contrato.*Ana · T2/);
    assert.match(f.sub, /até 15\/02\/2026/i);
    assert.match(f.sub, /comunica-se uma vez, até 15\/02 do ano seguinte ao início do contrato ou de cada renovação/);
    assert.doesNotMatch(f.sub, /perde-se a redução/);
    assert.equal(f.abrir, "ctView('C1')");
    assert.ok(!app.prazosDe('2025-12-20').find((p) => p.tipo === 'fev15'), 'a 57 dias ainda não');
    assert.ok(app.prazosDe('2026-03-01').find((p) => p.tipo === 'fev15'), 'passado o dia continua, até se comunicar');
    monta({ fisco: { estado: 'declarado' } });        // sem fim: 25 %
    renda('R1', '2025-06-05');
    assert.ok(!app.prazosDe('2026-01-10').find((p) => p.tipo === 'fev15'), 'sem taxa reduzida não há o que comunicar');
    monta({ start: '2025-03-01', end: '2031-02-28' }); // por indicar
    renda('R1', '2025-06-05');
    assert.ok(!app.prazosDe('2026-01-10').find((p) => p.tipo === 'fev15'), 'por indicar: não');
    monta({ fisco: { estado: 'declarado' }, start: '2025-03-01', end: '2031-02-28' });
    assert.ok(app.prazosDe('2026-01-10').find((p) => p.tipo === 'fev15'), 'sem rendas em 2025 também: a comunicação é do período, não das rendas');
  });

  test('um contrato não declarado não gera prazo nenhum da AT, aconteça o que acontecer', () => {
    monta({ fisco: { estado: 'naoDeclarado' }, start: '2020-03-01', end: '2026-06-30' });
    renda('R1', '2025-06-05');
    renda('R2', '2026-05-05');
    assert.equal(daAT(app.prazosDe('2026-07-05')).length, 0, 'nem cessação nem recibos');
    assert.equal(daAT(app.prazosDe('2026-04-01')).length, 0, 'nem IRS');
    assert.equal(daAT(app.prazosDe('2026-01-10')).length, 0, 'nem 15 de fevereiro');
  });

  test('o aumento de um contrato declarado diz o que se comunica (só o combinado, pelo Modelo 2); o de um por indicar não', () => {
    monta({ increase: 2.5, fisco: { estado: 'declarado' } });
    assert.match(app.prazosDe('2027-01-20').find((p) => p.tipo === 'aumento').sub, /atualização pelo coeficiente legal não se comunica às Finanças.*aumento combinado com o inquilino comunica-se pelo Modelo 2/);
    monta({ increase: 2.5 });
    assert.doesNotMatch(app.prazosDe('2027-01-20').find((p) => p.tipo === 'aumento').sub, /Modelo 2/);
  });

  test('cada prazo da AT abre alguma coisa e tem chave própria', () => {
    monta({ fisco: { estado: 'declarado' }, start: '2020-03-01', end: '2026-06-30' });
    renda('R1', '2025-06-05');
    renda('R2', '2026-06-05');
    const l = daAT(app.prazosDe('2026-07-05'));
    assert.ok(l.length >= 2, 'cessação e recibo, pelo menos');
    l.forEach((p) => {
      assert.match(p.abrir, /^(ctView|txView|go)\('/, p.tipo + ' abre alguma coisa');
      assert.ok(p.chave.startsWith(p.tipo + ':'), p.tipo + ' tem chave com o tipo');
      assert.match(p.alvo, /^\d{4}-\d{2}-\d{2}$/, p.tipo + ' tem alvo ISO');
    });
    assert.equal(new Set(l.map((p) => p.chave)).size, l.length, 'sem chaves repetidas');
  });
});

/* O cartão da Visão geral (o canvas: «Prazos legais e fiscais», um dos três
   cartões do «Pede atenção» no computador): linhas curtas — o que há a fazer,
   de quem e quando, e o selo do que falta —, os quatro mais urgentes, e
   «Ver todos» que abre o sino só com os prazos. Este cartão lê o dia real
   (prazosAtivos sem data), por isso as datas são contadas a partir dele. */
describe('o cartão «Prazos legais e fiscais»', () => {
  test('o selo diz o que falta por extenso e na cor do contrato visual', () => {
    assert.equal(app.pzQuando({ dias: -1 }), 'Passou há 1 dia');
    assert.equal(app.pzQuando({ dias: -17 }), 'Passou há 17 dias');
    assert.equal(app.pzQuando({ dias: 0 }), 'É hoje');
    assert.equal(app.pzQuando({ dias: 1 }), 'Falta 1 dia');
    assert.equal(app.pzQuando({ dias: 14 }), 'Faltam 14 dias');
    assert.deepEqual([-3, 0, 7, 8, 30, 31].map((d) => app.pzSelo({ urg: app.pzUrg(d) })), ['red', 'red', 'red', 'amber', 'amber', 'grey']);
  });

  test('o título parte-se em o quê e de quem, com a data-alvo', () => {
    assert.deepEqual({ ...app.pzPartes({ titulo: 'Comunicar a cessação à AT — Estúdio Arroios', alvo: '2026-09-30' }) },
      { titulo: 'Comunicar a cessação à AT', onde: 'Estúdio Arroios · 30/09/2026' });
    assert.deepEqual({ ...app.pzPartes({ titulo: 'Fim da taxa fixa — Crédito — T2 (Lisboa)', alvo: '2027-01-01' }) },
      { titulo: 'Fim da taxa fixa — Crédito', onde: 'T2 (Lisboa) · 01/01/2027' }, 'parte no último travessão');
    assert.deepEqual({ ...app.pzPartes({ titulo: 'Sem dono', alvo: '2026-01-02' }) }, { titulo: 'Sem dono', onde: '02/01/2026' });
  });

  test('os quatro mais urgentes, cada um com o selo, a porta e o ✕ de silenciar; «Ver os N» abre o sino nos prazos', () => {
    const d = (n) => app.pzAddDias(app.pzHoje(), n);
    monta({ end: d(50) });
    app.db.tenants[0].ccValid = d(5);
    app.db.properties[0].energyValid = d(20);
    app.db.properties.push(app.normProp({ id: 'P2', name: 'T3 Coimbra', energyValid: d(80) }));
    app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui', ccValid: d(-3) })];
    const lista = app.prazosAtivos();
    assert.ok(lista.length >= 5, 'controlo: há mais de quatro na janela (' + lista.length + ')');
    const h = app.prazosCard();
    assert.match(h, /^<div class="card vg-cartao vg-prazos" id="pzCard">/);
    assert.match(h, /<h3 class="title vg-tit">Prazos legais e fiscais<\/h3>/);
    assert.match(h, new RegExp('data-toca="camada" data-click="notifModal\\(\'prazos\'\\)">Ver os ' + lista.length + '<'));
    assert.equal((h.match(/<div class="vg-item">/g) || []).length, 4, 'quatro linhas');
    assert.equal((h.match(/data-click="pzSilencia\('/g) || []).length, 4, 'cada uma com o seu ✕');
    assert.match(h, /aria-label="Silenciar: Cartão de Cidadão"/, 'o ✕ diz o que silencia');
    assert.ok(h.indexOf('Passou há 3 dias') > -1 && h.indexOf('Passou há 3 dias') < h.indexOf('Faltam 5 dias'), 'pela ordem da urgência');
    assert.doesNotMatch(h, /Faltam 50 dias|Faltam 80 dias/, 'os menos urgentes ficam para o «Ver os N»');
    assert.match(h, /<span class="badge red">Passou há 3 dias<\/span>/);
    assert.match(h, /<span class="badge amber">Faltam 20 dias<\/span>/);
    assert.match(h, /<b>Cartão de Cidadão<\/b><span class="small">Rui · /, 'o quê, e de quem com a data');
    assert.match(h, /<button type="button" class="vg-item-abrir" data-toca="camada" data-click="personView\('owner','O1'\)">/, 'a linha abre a ficha da pessoa');
    assert.doesNotMatch(h, /\sstyle=|\son[a-z]+=/);
  });

  test('com quatro ou menos, «Ver todos»; sem nenhum, nada; sem o serviço que abria, a linha não é botão', () => {
    const d = (n) => app.pzAddDias(app.pzHoje(), n);
    monta();
    app.db.contracts = [];
    assert.equal(app.prazosCard(), '', 'sem prazos não há cartão');
    app.db.properties[0].energyValid = d(20);
    assert.match(app.prazosCard(), />Ver todos</);
    app.definirServicosDesligados(['properties']);
    const h = app.prazosCard();
    assert.match(h, /<div class="vg-item-abrir"><span class="vg-item-txt"><b>Certificado energético<\/b>/);
    assert.doesNotMatch(h, /propView\(/);
    assert.match(h, /data-click="pzSilencia\(/, 'o ✕ continua a silenciar');
    app.definirServicosDesligados([]);
  });
});

describe('silenciar', () => {
  test('cala a ocorrência; uma data nova traz o aviso de volta', () => {
    monta({ end: '2027-01-10' });
    const chave = app.prazosDe('2026-09-02').find((p) => p.tipo === 'oposicao').chave;
    app.db.settings.prazosVistos = { [chave]: true };
    assert.ok(!app.prazosAtivos('2026-09-02').find((p) => p.tipo === 'oposicao'), 'silenciado não aparece');
    app.db.contracts[0].end = '2027-06-30';          // renovou: data nova, chave nova
    monta.__ultimo = null;
    const dep = app.prazosDe('2027-01-20').find((p) => p.tipo === 'oposicao');
    assert.ok(dep && !app.db.settings.prazosVistos[dep.chave], 'a chave nova não está silenciada');
  });
});
