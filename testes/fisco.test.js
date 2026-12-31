// Fisco: o resumo do quadro 4.1 do Anexo F — rendas ilíquidas e retenções,
// gastos por coluna, obras dos 24 meses sem dupla contagem, o não declarado
// fora, a quota-parte do titular, as faltas apontadas, o CSV, a vista e o
// separador na navegação.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, perto, repor } from './arnes.js';

// a app vive num dia fixo, na primavera a seguir ao ano do resumo — quando se
// entrega a declaração, e o «ano automático» tem por onde escolher
const app = carregarApp({ hoje: '2025-03-15' });
afterEach(() => repor(app));
const ANO = 2024;   // fixo: o resumo é de um ano, e o teste não pode depender do dia

const mov = (extra) => {
  const t = app.normTx(Object.assign({ propertyId: 'v1', date: ANO + '-03-05' }, extra));
  app.db.transactions.push(t);
  return t;
};

beforeEach(() => {
  limpar(app);
  app.fiscoAno = String(ANO);
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }), app.normPerson({ id: 'bruno', name: 'Bruno' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }), app.normPerson({ id: 't2', name: 'Vera' }));
  app.db.properties.push(
    app.normProp({ id: 'v1', name: 'T2 Arroios', ownerIds: ['ana', 'bruno'], ownerShares: { ana: 60, bruno: 40 },
      freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651', fraction: 'A' }),
    app.normProp({ id: 'v2', name: 'T1 Benfica', ownerIds: ['ana'] }),
  );
  app.db.contracts.push(
    app.normContract({ id: 'C1', name: 'Arroios', propertyId: 'v1', tenantIds: ['t1'], rent: 1000, start: `${ANO}-01-01`, active: true,
      // a casa esteve só à espera de inquilino antes do C1: as obras dos 24 meses contam (D28)
      fisco: { estado: 'declarado', numero: '1234567', finalidade: 'hp', obrasSemOutroUso: true } }),
    app.normContract({ id: 'C2', name: 'Benfica', propertyId: 'v2', tenantIds: ['t2'], rent: 400, start: `${ANO - 1}-06-01`, active: true,
      fisco: { estado: 'naoDeclarado' } }),
  );
  for (let i = 1; i <= 12; i++) {
    mov({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 1000, contractId: 'C1',
      date: `${ANO}-${String(i).padStart(2, '0')}-05`, retencao: i <= 2 ? 250 : 0, recibo: i <= 10 });
  }
  mov({ kind: 'expense', category: 'Impostos', sub: 'IMI', amount: 300, date: ANO + '-04-10' });
  mov({ kind: 'expense', category: 'Condomínio', sub: 'Quota mensal', amount: 120, date: ANO + '-02-10' });
  mov({ kind: 'expense', category: 'Mobiliário e equipamento', sub: 'Mobiliário', amount: 500, date: ANO + '-05-10' });
  mov({ kind: 'expense', category: 'Manutenção e reparações', sub: 'Pintura', label: 'Pintura', amount: 200, date: `${ANO - 1}-07-01` });
  for (let i = 1; i <= 3; i++) mov({ kind: 'income', category: 'Rendas', amount: 400, propertyId: 'v2', contractId: 'C2', date: `${ANO}-0${i}-05` });
});

describe('o resumo do quadro 4.1', () => {
  test('uma linha por contrato declarado, com rendas ilíquidas, retenções e gastos por coluna', () => {
    const r = app.resumoFiscal(ANO, '');
    assert.equal(r.linhas.length, 1);
    const l = r.linhas[0];
    assert.equal(l.contratoId, 'C1');
    perto(l.rendas, 12500, 1e-9);            // 12 × 1000 + 2 × 250 retidos na fonte
    perto(l.retencoes, 500, 1e-9);
    perto(l.gastos.imi, 300, 1e-9);
    perto(l.gastos.condominio, 120, 1e-9);
    perto(l.gastos.outros, 0, 1e-9);
    perto(l.gastos.conservacao, 0, 1e-9, 'a pintura não entra em conservação: é obra dos 24 meses');
    const soma = Object.keys(l.gastos).reduce((n, k) => n + l.gastos[k], 0);
    perto(soma, 420, 1e-9, 'o mobiliário não é dedutível e fica fora');
    assert.equal(l.quota, 1);
    assert.equal(l.natureza, '07');
    assert.equal(l.atNumero, '1234567');
    assert.equal(l.inicio, `${ANO}-01-01`);
    assert.deepEqual(JSON.parse(JSON.stringify(l.inquilinos)), [{ id: 't1', nome: 'Tiago', nif: '123456789', pais: '' }]);
    assert.equal(l.freguesiaCodigo, '110623');
    assert.equal(l.tipoPredio, 'U');
    assert.equal(l.artigo, '4651');
    assert.equal(l.fracao, 'A');
    assert.equal(l.taxaReduzida, false, 'sem data de fim vale 25 %');
  });

  test('a pintura seis meses antes do início vai para as obras dos 24 meses, com a data do gasto mais antigo', () => {
    const r = app.resumoFiscal(ANO, '');
    const l = r.linhas[0];
    perto(l.obras24.valor, 200, 1e-9);
    assert.equal(l.obras24.inicioGastos, `${ANO - 1}-07-01`);
    perto(r.totais.obras24, 200, 1e-9);
    // no ano anterior a pintura não conta como gasto normal: pertence ao contrato que começou depois
    app.db.contracts.push(app.normContract({ id: 'C0', propertyId: 'v1', tenantIds: ['t1'], rent: 900, start: `${ANO - 2}-01-01`, end: `${ANO - 1}-03-31`, active: false,
      fisco: { estado: 'declarado', numero: '111' } }));
    mov({ kind: 'income', category: 'Rendas', amount: 900, contractId: 'C0', date: `${ANO - 1}-02-05` });
    const ant = app.resumoFiscal(ANO - 1, '');
    assert.equal(ant.linhas.length, 1);
    perto(ant.linhas[0].gastos.conservacao, 0, 1e-9, 'sem dupla contagem: a obra é do contrato seguinte');
    perto(ant.linhas[0].obras24.valor, 0, 1e-9, 'e não é obra do contrato antigo, que já estava a decorrer');
  });

  test('uma reparação durante um contrato em vigor é conservação, não obra dos 24 meses', () => {
    app.db.contracts.push(app.normContract({ id: 'C0', propertyId: 'v1', tenantIds: ['t1'], rent: 900, start: `${ANO - 2}-01-01`, end: `${ANO - 1}-12-31`, active: false }));
    mov({ kind: 'income', category: 'Rendas', amount: 900, contractId: 'C0', date: `${ANO - 1}-07-05` });
    const ant = app.resumoFiscal(ANO - 1, '');
    perto(ant.linhas[0].gastos.conservacao, 200, 1e-9);
    perto(app.resumoFiscal(ANO, '').linhas[0].obras24.valor, 0, 1e-9);
  });

  test('o contrato não declarado fica fora, com o valor e sem entrar nos totais', () => {
    const r = app.resumoFiscal(ANO, '');
    assert.equal(r.fora.length, 1);
    assert.equal(r.fora[0].contratoId, 'C2');
    perto(r.fora[0].rendas, 1200, 1e-9);
    assert.equal(r.fora[0].n, 3);
    perto(r.totais.rendas, 12500, 1e-9, 'os totais são só das linhas');
    perto(r.totais.retencoes, 500, 1e-9);
    perto(r.totais.gastos.imi, 300, 1e-9);
    perto(r.totais.gastos.condominio, 120, 1e-9);
    const neutro = r.avisos.find((a) => /não declarad/.test(a.texto));
    assert.ok(neutro && /fica fora deste resumo\.$/.test(neutro.texto), 'a frase é neutra');
    assert.equal(neutro.abrir, '', 'e não pede nada');
  });

  test('com um titular tudo entra na quota-parte dele', () => {
    const r = app.resumoFiscal(ANO, 'ana');
    assert.equal(r.titularId, 'ana');
    const l = r.linhas[0];
    perto(l.quota, 0.6, 1e-9);
    perto(l.rendas, 7500, 1e-9);
    perto(l.retencoes, 300, 1e-9);
    perto(l.gastos.imi, 180, 1e-9);
    perto(l.gastos.condominio, 72, 1e-9);
    perto(l.obras24.valor, 120, 1e-9);
    perto(r.fora[0].rendas, 1200, 1e-9, 'o Benfica é só da Ana');
    const b = app.resumoFiscal(ANO, 'bruno');
    perto(b.linhas[0].rendas, 5000, 1e-9);
    assert.equal(b.fora.length, 0, 'o Bruno não é dono do Benfica');
    assert.equal(b.imoveis, 1);
  });

  test('as faltas: nada falta ao contrato completo; sem NIF do inquilino aparece uma', () => {
    assert.deepEqual(JSON.parse(JSON.stringify(app.resumoFiscal(ANO, '').linhas[0].faltas)), []);
    app.db.tenants.find((t) => t.id === 't1').nif = '';
    const l = app.resumoFiscal(ANO, '').linhas[0];
    assert.equal(l.faltas.length, 1);
    assert.match(l.faltas[0], /NIF ou país do inquilino Tiago/);
    app.db.tenants.find((t) => t.id === 't1').nif = '123456780';   // dígito de controlo errado
    assert.match(app.resumoFiscal(ANO, '').linhas[0].faltas[0], /não bate certo/);
    app.db.tenants.find((t) => t.id === 't1').nif = '';
    app.db.tenants.find((t) => t.id === 't1').pais = 'Espanha';
    assert.deepEqual(JSON.parse(JSON.stringify(app.resumoFiscal(ANO, '').linhas[0].faltas)), [], 'o país substitui o NIF');
    const p = app.db.properties.find((x) => x.id === 'v1');
    p.freguesiaCodigo = ''; p.tipoPredio = ''; p.matrix = '';
    app.db.contracts.find((c) => c.id === 'C1').fisco.numero = '';
    const f = app.resumoFiscal(ANO, '').linhas[0].faltas;
    assert.deepEqual(JSON.parse(JSON.stringify(f)), ['n.º do contrato nas Finanças', 'código da freguesia', 'tipo de prédio', 'artigo matricial']);
  });

  test('os recibos por emitir contam-se só no contrato declarado, e viram aviso', () => {
    const r = app.resumoFiscal(ANO, '');
    assert.equal(r.linhas[0].recibosPorEmitir, 2);
    const a = r.avisos.find((x) => /recibo/.test(x.texto));
    assert.ok(a, 'há um aviso');
    assert.match(a.texto, /^2 rendas de 2024 sem recibo/);
    /* abre as rendas do contrato nos Movimentos (N134) */
    assert.equal(a.abrir, "goMovimentos('2024','v1','rendas','income','C1')");
    assert.equal(a.toca, 'ecra', 'muda de ecrã');
  });

  test('uma despesa sem regra de dedução não conta: fica a confirmar, com o nome e o valor (D61)', () => {
    const t = mov({ kind: 'expense', category: 'Coisas várias', label: 'Coisa', amount: 50, date: ANO + '-06-10' });
    const r = app.resumoFiscal(ANO, '');
    assert.equal(r.semRegra, 1, 'o semRegra conta as da omissão dentro do aConfirmar');
    perto(r.linhas[0].gastos.outros, 0, 1e-9, 'na dúvida a app não deduz: já não conta em Outros');
    assert.equal(r.aConfirmar.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(r.aConfirmar[0])), { txId: t.id, nome: 'Coisa', data: ANO + '-06-10', valor: 50,
      propertyId: 'v1', imovel: 'T2 Arroios', categoria: 'Coisas várias', sub: '', origem: 'omissao',
      semContrato: false, semContratoDe: '', semContratoAte: '' });
    // uma despesa marcada à mão com a coluna manda sobre a categoria, e conta
    mov({ kind: 'expense', category: 'Coisas várias', amount: 70, irsCol: 'taxas', date: ANO + '-06-11' });
    const r2 = app.resumoFiscal(ANO, '');
    assert.equal(r2.semRegra, 1);
    assert.equal(r2.aConfirmar.length, 1, 'a escolhida à mão não está a confirmar');
    perto(r2.linhas[0].gastos.taxas, 70, 1e-9);
  });

  test('rendas sem contrato ficam à parte, por imóvel; um contrato apagado conta como sem contrato', () => {
    mov({ kind: 'income', category: 'Rendas', amount: 350, contractId: null, date: ANO + '-07-05' });
    mov({ kind: 'income', category: 'Rendas', amount: 150, contractId: 'apagado', date: ANO + '-08-05' });
    const r = app.resumoFiscal(ANO, '');
    assert.equal(r.semContrato.length, 1);
    assert.equal(r.semContrato[0].imovel, 'T2 Arroios');
    perto(r.semContrato[0].rendas, 500, 1e-9);
    assert.equal(r.semContrato[0].n, 2);
    perto(r.linhas[0].rendas, 12500, 1e-9, 'não entram na linha');
    const a = r.avisos.find((x) => /sem contrato/.test(x.texto));
    /* abre as rendas do imóvel nos Movimentos (N134) */
    assert.equal(a.abrir, "goMovimentos('2024','v1','rendas','income','')");
  });

  test('os gastos de um imóvel com dois contratos repartem-se pelas rendas de cada um', () => {
    app.db.contracts.push(app.normContract({ id: 'C3', propertyId: 'v1', tenantIds: ['t2'], rent: 300, start: `${ANO}-01-01`, active: true, roomId: 'q',
      fisco: { obrasSemOutroUso: true } }));
    for (let i = 1; i <= 12; i++) mov({ kind: 'income', category: 'Rendas', amount: 250, contractId: 'C3', date: `${ANO}-${String(i).padStart(2, '0')}-06` });
    const r = app.resumoFiscal(ANO, '');
    const c1 = r.linhas.find((l) => l.contratoId === 'C1'), c3 = r.linhas.find((l) => l.contratoId === 'C3');
    // C1 12 500, C3 3 000 → 80,6 % / 19,4 %
    perto(c1.gastos.imi + c3.gastos.imi, 300, 1e-9);
    perto(c3.gastos.imi, 300 * 3000 / 15500, 0.005, 'ao cêntimo');
    perto(c1.obras24.valor + c3.obras24.valor, 200, 1e-9, 'a obra reparte-se pelos dois contratos que começaram no mesmo dia');
  });

  test('um movimento de grupo é obra num imóvel vago e gasto corrente noutro, sem se perder nem se repetir', () => {
    app.db.properties.push(app.normProp({ id: 'v3', name: 'T0 Alvalade', ownerIds: ['ana'] }));
    app.db.contracts.push(app.normContract({ id: 'C4', propertyId: 'v3', tenantIds: ['t1'], rent: 500, start: `${ANO + 1}-01-01`, active: true,
      fisco: { estado: 'declarado', numero: '999', obrasSemOutroUso: true } }));
    app.db.groups.push(app.normGroup({ id: 'G', name: 'Lisboa', kind: 'prop', ids: ['v1', 'v3'] }));
    mov({ kind: 'expense', category: 'Manutenção e reparações', amount: 1000, propertyId: null, groupId: 'G', date: ANO + '-06-01' });
    const r = app.resumoFiscal(ANO, '');
    perto(r.linhas[0].gastos.conservacao, 500, 1e-9, 'a metade do Arroios é conservação de um contrato em vigor');
    perto(r.linhas[0].obras24.valor, 200, 1e-9);
    mov({ kind: 'income', category: 'Rendas', amount: 500, propertyId: 'v3', contractId: 'C4', date: `${ANO + 1}-01-05` });
    const seg = app.resumoFiscal(ANO + 1, '');
    const c4 = seg.linhas.find((l) => l.contratoId === 'C4');
    perto(c4.obras24.valor, 500, 1e-9, 'a metade do Alvalade é obra do contrato que começou depois');
    assert.equal(c4.obras24.inicioGastos, ANO + '-06-01');
    perto(c4.gastos.conservacao, 0, 1e-9);
  });

  test('uma despesa marcada como obras24 sem contrato a começar depois fica de fora, e diz-se', () => {
    mov({ kind: 'expense', category: 'Obras e benfeitorias', amount: 800, irsCol: 'obras24', date: ANO + '-09-01' });
    const r = app.resumoFiscal(ANO, '');
    assert.equal(r.obrasSoltas, 1);
    perto(r.linhas[0].obras24.valor, 200, 1e-9, 'não entra nas obras');
    perto(r.linhas[0].gastos.conservacao, 0, 1e-9, 'nem nas colunas');
    const a = r.avisos.find((x) => /obras dos 24 meses/.test(x.texto));
    assert.ok(a && /sem contrato a começar depois/.test(a.texto));
  });

  test('a caução é renda do ano em que se recebe (D03), e uma renda de contrato futuro não conta antes de entrar', () => {
    mov({ kind: 'income', category: 'Rendas', sub: 'Caução', amount: 2000, contractId: 'C1', date: ANO + '-01-02' });
    const l = app.resumoFiscal(ANO, '').linhas[0];
    perto(l.rendas, 12500 + 2000, 1e-9);
    perto(l.caucao, 2000, 1e-9);
    assert.equal(app.resumoFiscal(ANO + 1, '').linhas.length, 0);
  });
});

describe('a vista, o texto e o CSV', () => {
  test('vFisco mostra o quadro, as obrigações, as obras, o que ficou fora e o seletor do ano', () => {
    const html = app.vFisco();
    assert.match(html, /Anexo F/);
    assert.match(html, /Fora da declaração/);
    assert.match(html, /A tratar antes de entregar/);
    assert.match(html, /Obras antes do arrendamento/);
    /* os cinco números da prancheta: rendas, retenções, gastos, líquido e imposto */
    assert.equal((html.match(/class="card kpi why janela"/g) || []).length, 5, 'cinco indicadores com explicação numa janela (KAN-170)');
    assert.ok(html.includes('class="label">Rendas ilíquidas</div><div class="value ">' + app.euro(12500)));
    assert.ok(html.includes('class="label">Retenções na fonte</div><div class="value ">' + app.euro(500)), 'as retenções que já iam no quadro, à cabeça');
    assert.match(html, /id="fiscoSel"/);
    assert.doesNotMatch(html, /id="ownerSel"|Todos os proprietários/, 'sem o seletor do titular: a declaração é a de quem tem a sessão');
    assert.match(html, /<span id="lab_fiscoSel">2024<\/span>/, 'o ano da página no seletor do painel');
    assert.doesNotMatch(html, /fiscoAnoSel|fis-ano"|fiscoEscolherAno/, 'sem o ano na barra, nem uma pílula por ano');
    assert.doesNotMatch(html, /Partilhar resumo|fiscoPartilhar\(/, 'sem a partilha do resumo em texto');
    assert.match(html, /data-click="fiscoPartilha\(\)" aria-haspopup="dialog" aria-label="Partilhar"/, 'o CSV e o PDF atrás do botão de partilha');
    assert.match(html, /<div class="fis-cts">/, 'os campos de cada quadro em cartões');
    /* um cartão por quadro, que abre com onde se preenche e o resumo dos contratos dele */
    assert.doesNotMatch(html, /Quadros 4\.1 e 4\.2|<th>Quadro<\/th>/, 'sem o resumo misto dos dois quadros');
    /* uma linha por prédio ou fração, não por contrato (D69), e por esta ordem (D77): folha 2.1.11 */
    assert.match(html, /<p class="fis-onde">Preenche no <b>quadro 4\.1<\/b> do Anexo F, <b>por esta ordem<\/b>: uma linha por prédio ou fração de cada contrato, com a renda que lhe cabe\./);
    const r = app.resumoFiscal(ANO, '');
    /* 2024 é antes da primeira versão das regras (D50): a taxa e o imposto escondem-se */
    assert.equal(r.semRegrasDoAno, true);
    assert.ok(!html.includes('<span class="small">imposto estimado ' + app.euro2(r.totais.imposto) + '</span>'), 'sem as regras do ano, o total do quadro não mostra o imposto');
    /* as obrigações, a situação e os prazos numa grelha; os quadros numa
       pilha com intervalo, e a coluna encolhe para a tabela do resumo rolar */
    const grelha = html.indexOf('class="fis-grelha"'), pilha = html.indexOf('class="fiscoPilha u-d-grid u-gtc-minmax-0-1fr u-g-14px"');
    assert.ok(grelha > -1 && pilha > grelha, 'a grelha vem antes da pilha');
    assert.ok(html.indexOf('A tratar antes de entregar') > grelha && html.indexOf('A tratar antes de entregar') < pilha, 'as obrigações vivem na grelha');
    assert.ok(html.indexOf('Quadro 4.1 · sem redução pela duração') > pilha && html.indexOf('Obras antes do arrendamento') > pilha,
      'o quadro e as obras vivem dentro da pilha');
    assert.match(html, /1234567/);
    assert.match(html, /<dt>Freguesia \(código\)<\/dt><dd>110623<\/dd>/);
    assert.match(html, /<dt>Artigo<\/dt><dd>4651<\/dd>/);
    assert.match(html, /ctView\('C1'\)/, 'a linha abre a ficha do contrato');
    assert.match(html, /ctView\('C2'\)/, 'e o não declarado também');
    assert.doesNotMatch(html, /Falta:/, 'nada falta ao contrato completo');
    assert.ok(html.indexOf('data-toca="vista"') > -1 && html.indexOf('data-toca="nada"') > -1 && html.indexOf('data-toca="camada"') > -1);
  });

  test('cada aviso tem o seu nível e o botão diz o sítio que abre', () => {
    app.db.contracts[0].fisco.numero = '';
    app.db.tenants[0].nif = '';
    const r = app.resumoFiscal(ANO, '');
    const semNum = r.avisos.find((a) => /sem o n\.º do contrato/.test(a.texto));
    assert.equal(semNum.nivel, 'falta');
    assert.equal(r.avisos.find((a) => /sem recibo eletrónico/.test(a.texto)).nivel, 'aviso');
    assert.equal(r.avisos.find((a) => /não declarado/.test(a.texto)).nivel, 'info');
    assert.equal(app.fiscoRotuloDoAviso("ctView('C1')"), 'Abrir contrato');
    assert.equal(app.fiscoRotuloDoAviso("personView('tenant','t1')"), 'Abrir inquilino');
    assert.equal(app.fiscoRotuloDoAviso("propView('v1')"), 'Abrir imóvel');
    assert.equal(app.fiscoRotuloDoAviso("go('transactions')"), 'Ver movimentos');
    const html = app.vFisco();
    /* 2024 é antes da primeira versão das regras: o aviso disso vem à cabeça, a vermelho e
       sem botão (D50, folha 2.1.9); e, sem sessão com dois proprietários, logo a seguir o de
       que os valores vão por inteiro */
    assert.match(html, /<span class="badge red fis-num">1<\/span><p>A app não tem as regras de 2024: [^<]*Não uses estes números para a declaração desse ano\.<\/p><\/div>/);
    assert.match(html, /<span class="badge amber fis-num">2<\/span><p>Sem sessão não se sabe qual dos proprietários és: os valores vão por inteiro/);
    assert.match(html, /<span class="badge red fis-num">3<\/span><p>Contrato Arroios: declarado às Finanças, sem o n\.º do contrato<\/p><button type="button" class="btn sm" data-toca="camada" data-click="ctView\('C1'\)">Abrir contrato<\/button>/);
    // o que só se diz não tem toque: só o «Fechar», que o tira da lista (KAN-184)
    assert.match(html, /<span class="badge grey fis-num">\d+<\/span><p>1 contrato marcado como não declarado fica fora deste resumo\.<\/p><span class="chips-fila fis-ob-acoes"><button type="button" class="btn sm" data-toca="dados" data-click="fiscoAvJaVi\('\d{4}:id_[0-9a-f]+'\)">Fechar<\/button><\/span><\/div>/, 'o que só se diz tem só o «Fechar»');
    assert.match(html, /<span class="badge red">N\.º do contrato<\/span>/, 'o resumo dos quadros diz o que falta num selo');
  });

  test('sem rendas no ano diz-o e aponta os anos que têm', () => {
    app.fiscoAno = String(ANO + 3);
    const html = app.vFisco();
    assert.match(html, /Sem rendas em 2027/);
    assert.match(html, /Há rendas em 2024/);
    assert.match(html, /Escolher outro ano/);
    assert.doesNotMatch(html, /Quadro 4\.[12] · /);
  });

  test('sem imóveis convida a criar o primeiro', () => {
    app.db.properties = []; app.db.transactions = []; app.db.contracts = [];
    assert.match(app.vFisco(), /Sem imóveis/);
  });

  test('sem sessão e com dois proprietários não se sabe quem és: os valores vão por inteiro, e diz-se', () => {
    const r = app.resumoFiscal(ANO);
    assert.equal(r.porInteiro, true);
    assert.equal(r.semSessao, true);
    assert.equal(r.linhas[0].quota, 1);
    perto(r.linhas[0].rendas, 12500, 1e-9);
    assert.ok(r.avisos.some((a) => /^Sem sessão não se sabe qual dos proprietários és/.test(a.texto) && a.nivel === 'aviso'));
    const html = app.vFisco();
    assert.match(html, /<div class="hint u-mt-9px">Sem sessão não se sabe qual dos proprietários és: os valores vão por inteiro\./);
    assert.match(html, /<span class="small">2024 · valores por inteiro<\/span>/);
    // pedido de propósito ('' — por inteiro), não se avisa
    assert.ok(!app.resumoFiscal(ANO, '').avisos.some((a) => /Sem sessão/.test(a.texto)));
  });

  test('o texto traz os mesmos números da página', () => {
    const t = app.fiscoTexto();
    assert.match(t, /ANEXO F · QUADROS 4\.1 E 4\.2 — 2024/);
    assert.match(t, /\[4\.1\] n\.º 1234567/, 'cada contrato diz o seu quadro');
    assert.ok(t.includes('Rendas ilíquidas ' + app.euro2(12500)));
    assert.ok(t.includes('Imposto municipal sobre imóveis ' + app.euro2(300)), 'os nomes do impresso (D90)');
    assert.ok(t.includes('n.º 1234567'));
    assert.match(t, /FORA DA DECLARAÇÃO\n  Benfica — T1 Benfica: /);
    assert.match(t, /Com obras de conservação e manutenção: .*Data de início dos gastos \(ano, mês\) 07\/2023/, 'os nomes e as datas do impresso (D90)');
  });

  test('a tabela do Anexo F tem um cabeçalho e uma linha por contrato, com o não declarado marcado', () => {
    let nome = '';
    app.download = (n) => { nome = n; };
    app.fiscoXlsx();
    assert.equal(nome, 'anexo-f-2024.xlsx', 'descarrega-se a folha de cálculo (KAN-126-8)');
    /* a tabela que a folha leva, em texto (fisco-exportar.js:fiscoCsvTexto) */
    const linhas = app.fiscoCsvTexto(app.resumoFiscal(app.fiscoAnoAtual())).split('\n');
    /* o formato do CSV é da folha 2.1.8 (D74: vírgula decimal e os códigos como texto; D34: as
       linhas de «A tratar», a das regras e o aviso no fim); aqui fica o que o resumo põe nele */
    assert.match(linhas[0], /^"ano";"declarado";"contrato";"n_at"/);
    assert.match(linhas[0], /"conservacao";"condominio";"imi";"selo";"taxas";"outros";"obras24"/);
    assert.match(linhas[1], /^"2024";"sim";"Arroios";="1234567";"2024-01-01";"T2 Arroios";="110623";"U";"4651";"A";="07";"Tiago";"123456789";"100";"12500,00";"500,00"/);
    assert.match(linhas[1], /;"0,00";"120,00";"300,00";"0,00";"0,00";"0,00";"200,00";"2023-07-01";"2";"";/);
    // as colunas novas vão no fim: quadro, taxa, líquido (12 500 − 420 − 200), imposto a 25 %, anos anteriores, termo, renovação,
    // as do titular, do 6D, do 4.2A e do 4.2B, e o n.º do campo (D77) e o prejuízo (D98)
    // 2024 é antes da primeira versão das regras (D50): a taxa e o imposto vão vazios
    assert.match(linhas[1], /;="4\.1";"";"11880,00";"";"";"";"";"A";"";"";"";"";="4001";"0,00";/);
    assert.match(linhas[2], /^"2024";"nao";"Benfica";"";"2023-06-01";"T1 Benfica"/);
    assert.match(linhas[2], /"1200,00";"0,00"/);
    /* KAN-126-5: depois dos contratos, o que não é linha do Anexo F vem em secções, cada uma
       depois de uma linha vazia e com o título na primeira coluna: os avisos e as notas */
    const vazia = linhas[0].replace(/"[^"]*"/g, '""');
    assert.equal(linhas[3], vazia, 'uma linha vazia separa os contratos dos avisos');
    assert.match(linhas[4], /^"AVISOS: o que a app encontrou para tratares antes de entregar\. Não são linhas do Anexo F\.";"";/);
    const fimAvisos = linhas.indexOf(vazia, 5);
    assert.ok(fimAvisos > 5 && linhas.slice(5, fimAvisos).every((l) => /^"2024";"a tratar \((falta|aviso|nota)\)"/.test(l)), 'na secção dos avisos, só as linhas de «A tratar»');
    assert.match(linhas[fimAvisos + 1], /^"NOTAS: as regras e o aviso\. Não são linhas do Anexo F\.";"";/, '2024 não tem regras: só as notas');
    assert.deepEqual(linhas.slice(fimAvisos + 2).map((l) => l.split(';')[1]), ['"regras"', '"aviso"']);
    // as células contam-se entre aspas: o texto de uma linha de «A tratar» pode levar «;»
    const celulas = (l) => (l.match(/=?"(?:[^"]|"")*"/g) || []).length;
    const n = celulas(linhas[0]);
    linhas.forEach((l) => assert.equal(celulas(l), n, 'todas as linhas com as mesmas colunas'));
  });

  test('o ano automático: até junho o anterior, se tiver rendas', () => {
    app.fiscoAno = '';
    const mes = Number(app.today().slice(5, 7)), Y = app.YEAR;
    const tem = (y) => app.db.transactions.some((t) => app.ehRenda(t) && String(t.date).startsWith(String(y)));
    assert.equal(app.fiscoAnoAtual(), mes <= 6 && tem(Y - 1) ? Y - 1 : Y);
    assert.equal(app.fiscoAnoAuto(), app.fiscoAnoAtual());
    app.fiscoAno = '2019';
    assert.equal(app.fiscoAnoAtual(), 2019);
    assert.equal(app.fiscoAnoAuto(), mes <= 6 && tem(Y - 1) ? Y - 1 : Y, 'o automático não muda com o escolhido');
  });

  test('o ponto do funil: só o ano, quando foi escolhido e não é o automático', () => {
    app.fiscoAno = '';
    assert.equal(app.fiscoAnaN(), 0, 'nada escolhido');
    app.fiscoAno = String(app.fiscoAnoAuto());
    assert.equal(app.fiscoAnaN(), 0, 'o ano automático escolhido à mão não acende');
    app.fiscoAno = String(app.fiscoAnoAuto() - 3);
    assert.equal(app.fiscoAnaN(), 1, 'outro ano acende o ponto: já não está à vista na barra');
    app.ownerFilter = 'ana';
    assert.equal(app.fiscoAnaN(), 1, 'um proprietário posto à mão não conta: não há titular a escolher');
    app.fiscoAnaLimpar();
    assert.equal(app.fiscoAno, '');
    assert.equal(app.fiscoAnaN(), 0, 'limpar tira o ano');
    app.ownerFilter = '';
  });
});

describe('a barra, a partilha e os cartões dos quadros', () => {
  test('a barra não repete o ano, que está no painel do funil, e não há titular a escolher em lado nenhum', () => {
    for (const eu of ['', 'ana']) {
      app.CW = eu ? { user: { id: eu } } : undefined;
      const html = app.vFisco();
      const barra = html.slice(html.indexOf('<div class="ana-barra">'), html.indexOf('<div class="grid fis-kpis">'));
      assert.ok(barra.length > 0, 'há barra');
      assert.doesNotMatch(barra, /fis-titular|Titular|quota-parte|Todos · por inteiro|class="chip|fiscoAnoSel|sel_/, 'só as ações');
      assert.doesNotMatch(html, /id="ownerSel"/, 'nem o titular no painel');
      assert.match(html, /id="fiscoSel"/, 'o ano escolhe-se no painel');
    }
    assert.equal(typeof app.onFiscoAnoBarra, 'undefined', 'o seletor da barra saiu');
  });

  test('sem o «Partilhar resumo»: a partilha em texto saiu', () => {
    assert.equal(typeof app.fiscoPartilhar, 'undefined');
    assert.doesNotMatch(app.vFisco(), /Partilhar resumo/);
  });

  test('no quadro, cada contrato é um cartão sem tabela, sem total com uma linha só, e o NIF não parte entre linhas', () => {
    const html = app.vFisco();
    const q = html.slice(html.indexOf('Quadro 4.1 · sem redução pela duração'));
    assert.doesNotMatch(q.slice(0, q.indexOf('</section>')), /<table/, 'o quadro já não é uma tabela larga');
    /* D8 (maqueta 6): com uma linha só no quadro, o total repetia-a; volta com duas ou mais */
    assert.doesNotMatch(q.slice(0, q.indexOf('</section>')), /Total do quadro 4\.1/);
    /* o NIF numa caixa que não parte entre linhas (os grupos de algarismos por dentro são da página) */
    const m = html.match(/<dt>NIF do inquilino<span class="small">Tiago<\/span><\/dt><dd><span class="u-ws-nowrap">(.*?)<\/dd>/);
    assert.ok(m, 'o NIF do inquilino está numa caixa que não parte');
    assert.equal(m[1].replace(/<[^>]+>/g, '').replace(/\s/g, ''), '123456789');
  });
});

describe('o separador e o registo', () => {
  test('o IRS (id fisco) está em TABS, no fim do grupo Análise com a Avaliação e as Projeções, e a subpágina irs existe', () => {
    const t = app.TABS.find((x) => x.id === 'fisco');
    assert.ok(t, 'TABS tem fisco');
    assert.equal(t.label, 'IRS', 'só «IRS» desde o KAN-153: a página tem mais anexos do que o F (o J, a categoria B)');
    assert.ok(t.icon && app.ic(t.icon).indexOf('<path') > -1, 'o ícone existe no ic()');
    const g = app.NAV_GROUPS.find((x) => x.ids.indexOf('fisco') > -1);
    assert.ok(g, 'um NAV_GROUP contém-no');
    assert.equal(g.label, 'Análise');
    assert.equal(g.ids[g.ids.length - 1], 'fisco');
    assert.equal(app.NAV_GROUPS.find((x) => x.ids.indexOf('reports') > -1).label, 'Análise');
    assert.equal(app.SUBPAGE.irs.label, 'IRS e dedução');
  });

  test('a vista está nos mapas do render e o painel de análise conta só o ano', () => {
    app.tab = 'fisco';
    app.fiscoAno = '';
    assert.equal(app.ANA_N(), 0);
    app.fiscoAno = '2020';
    assert.equal(app.ANA_N(), 1);
    app.render = () => {};
    app.anaClear();
    assert.equal(app.fiscoAno, '', 'o Limpar repõe o ano automático');
    assert.equal(app.ANA_N(), 0);
    app.tab = 'dashboard';
  });

  test('quem só colabora sem finanças não vê o separador', () => {
    app.window.CW = { user: { id: 'eu' }, cargos: { v1: { dono: false, perms: ['visit.view'] }, v2: { dono: false, perms: ['visit.view'] } } };
    const fora = Array.from(app.separadoresEscondidos());
    assert.ok(fora.includes('fisco'));
    assert.ok(fora.includes('reports'));
    delete app.window.CW;
  });
});
