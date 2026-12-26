// O que o IRS pergunta a um contrato e a um movimento, no formulário e na
// ficha: o estado do contrato perante a AT (por indicar, declarado, não
// declarado — o terceiro é uma escolha, sem aviso), os campos do declarado, e
// numa renda o mês, a retenção na fonte e o recibo eletrónico; numa despesa a
// coluna do Anexo F.
//
// O DOM do arnês lembra-se de cada elemento pelo id, mas cada um nasce vazio:
// o collectCt/collectTx leriam campos em branco. Onde interessa ler, troca-se
// o getElementById por um mapa de valores (domCom), e repõe-se no fim.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, igual, repor } from './arnes.js';

const app = carregarApp();
afterEach(() => repor(app));
const ANO = new Date().getFullYear();

/* um imóvel de arrendamento, um dono, uma inquilina e um contrato em vigor
   Recebe: fisco (opcional) — o bloco fiscal do contrato; extra (opcional) — outros campos do contrato.
   Devolve: o contrato guardado em db.contracts. */
function monta(fisco, extra) {
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Lisboa', use: 'investimento', ownerIds: ['O1'] })];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', propertyId: 'P1', tenantIds: ['T1'], rent: 800, start: (ANO - 1) + '-01-01', fisco: fisco || null }, extra || {}))];
  app.foldState = {};
  return app.db.contracts[0];
}

/* um DOM que só conhece os ids do mapa: val() e chk() leem daqui, e o resto
   dos campos não existe (getElementById devolve null, como no browser quando
   o campo não está no ecrã). true no mapa é uma checkbox marcada.
   Recebe: valores — {id: valor}.
   Devolve: uma função que repõe o getElementById original. */
function domCom(valores) {
  const doc = app.document, original = doc.getElementById;
  doc.getElementById = (id) => (id in valores
    ? { value: valores[id] === true ? 'on' : String(valores[id]), checked: valores[id] === true,
        classList: { add() {}, remove() {} }, addEventListener() {}, focus() {}, scrollIntoView() {} }
    : null);
  return () => { doc.getElementById = original; };
}

// o HTML só do grupo do formulário onde vive a situação perante a AT (o
// desenho de 2026-10: um grupo .sect aberto, e não uma dobra fechada)
const dobraFisco = (html) => {
  const a = html.indexOf('id="ct_fisco"'), b = html.indexOf('id="ct_contactos"');
  assert.ok(a > -1 && b > a, 'o grupo da AT existe e vem antes dos Contactos');
  return html.slice(a, b);
};

describe('o formulário do contrato: a secção Fisco', () => {
  beforeEach(() => { monta(); });

  test('oferece os três estados como escolha, e por indicar explica para que serve marcar', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800 });
    const html = app.ctBody();
    const dobra = dobraFisco(html);
    for (const v of ['', 'declarado', 'naoDeclarado']) assert.match(dobra, new RegExp("setFiscoEstado\\('" + v + "'\\)"), 'o botão «' + v + '»');
    // o segmentado da casa (role radio), com a escolha ligada
    assert.match(dobra, /<div class="segm ct-at-segm" role="radiogroup" aria-labelledby="c_fiscoRot">/);
    // as três respostas respondem à pergunta do grupo (N061, D8 e)
    assert.match(dobra, /<span class="flabel" id="c_fiscoRot">Já o comunicaste às Finanças\?<\/span>/);
    assert.match(dobra, /role="radio" aria-checked="true" class="on" data-toca="rascunho" data-click="setFiscoEstado\(''\)">Ainda não</);
    assert.match(dobra, /aria-checked="false"[^>]*>Sim, tem n\.º</);
    assert.match(dobra, /aria-checked="false"[^>]*>Não vou declarar</);
    // a explicação vive no «?» da pergunta (KAN-161) e lê-se do contrato no toque
    assert.match(dobra, /id="c_aj_at"[^>]*aria-label="Explicar: Já o comunicaste às Finanças\?"/);
    assert.match(app.ctAjudaTexto('at', app.cForm), /Com «Ainda não», as rendas contam no resumo do Anexo F e a app lembra-te o prazo do Modelo 2\./);
    assert.doesNotMatch(dobra, /Com «Ainda não», as rendas contam/, 'por baixo fica só o caso');
    assert.doesNotMatch(dobra, /id="c_fnum"/, 'sem estado, nenhum campo do declarado');
    // o grupo vem logo a seguir ao do prazo
    assert.ok(html.indexOf('id="ct_prazo"') < html.indexOf('id="ct_fisco"'));
  });

  test('por indicar, com o início escrito, diz até quando se entrega o Modelo 2 (no passado, se já passou)', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800, start: (ANO + 1) + '-03-10' });
    assert.match(dobraFisco(app.ctBody()), new RegExp('O prazo é 30/04/' + (ANO + 1) + ', o fim do mês seguinte ao início\\.'));
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800, start: (ANO - 1) + '-03-10' });
    assert.match(dobraFisco(app.ctBody()), new RegExp('O prazo era 30/04/' + (ANO - 1) + ', o fim do mês seguinte ao início: comunica-o quanto antes\\.'));
  });

  test('declarado: pede o número da AT, a finalidade, a celebração e as renovações; o «Renovável» saiu', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800,
      fisco: { estado: 'declarado', numero: '1234567', finalidade: 'hnp', renovacoes: [{ id: 'R1', inicio: '2025-01-01', fim: '2025-12-31' }] } });
    const dobra = dobraFisco(app.ctBody());
    for (const id of ['c_fnum', 'c_ffin', 'c_fcel', 'c_aj_num', 'c_aj_cel']) assert.match(dobra, new RegExp('id="' + id + '"'), id);
    assert.doesNotMatch(dobra, /c_fcelOutro|Foi assinado noutro dia/, 'o interruptor da celebração saiu (KAN-160)');
    assert.doesNotMatch(dobra, /id="c_fren"/, 'nada no IRS lê o «Renovável» (N060)');
    assert.match(dobra, /id="c_fnum"[^>]*inputmode="numeric"[^>]*value="1234567"/);
    assert.match(app.ctAjudaTexto('num', app.cForm), /Vem no comprovativo do Modelo 2/);
    for (const [, rotulo] of app.FISCO_FINALIDADES) assert.match(dobra, new RegExp(rotulo), 'a finalidade «' + rotulo + '»');
    assert.match(dobra, /id="c_ffin" value="hnp"/, 'a finalidade guardada vem escolhida');
    assert.match(dobra, /Não sei/);
    assert.match(dobra, /id="c_rini_R1"[^>]*value="2025-01-01"/);
    assert.match(dobra, /id="c_rfim_R1"[^>]*value="2025-12-31"/);
    assert.match(dobra, /delRenov\('R1'\)/);
    assert.match(dobra, /addRenov\(\)/);
    assert.match(dobra, /Adicionar renovação/);
    assert.match(app.ctAjudaTexto('renov', app.cForm), /quadro 4\.2A/);
    assert.match(dobra, /aria-checked="true" class="on"[^>]*>Sim, tem n\.º</, 'o segmentado diz o estado');
    assert.doesNotMatch(dobra, /id="c_fces"/, 'sem fim nem inatividade não há cessação');
  });

  test('o dia em que acabou e o motivo só num contrato terminado, em qualquer estado perante a AT; o texto livre antigo já não se pede', () => {
    const base = { propertyId: 'P1', tenantIds: ['T1'], rent: 800, fisco: { estado: 'declarado' } };
    app.cForm = app.normContract(Object.assign({ end: (ANO + 1) + '-06-30' }, base));
    assert.doesNotMatch(dobraFisco(app.ctBody()), /id="c_cesData"|id="c_fces"/, 'em vigor, mesmo com fim, não há cessação');
    app.cForm = app.normContract(Object.assign({}, base, { active: false, fisco: { estado: 'declarado', cessacao: { data: (ANO - 1) + '-05-31', motivo: '02' } } }));
    const d = dobraFisco(app.ctBody());
    assert.match(d, new RegExp('<label>Acabou a<input id="c_cesData" type="date" value="' + (ANO - 1) + '-05-31"'));
    assert.match(d, /<input type="hidden" id="c_cesMot" value="02">/);
    assert.doesNotMatch(d, /id="c_fces"/);
    app.cForm = app.normContract(Object.assign({}, base, { active: false, fisco: { estado: 'naoDeclarado' } }));
    assert.match(dobraFisco(app.ctBody()), /id="c_cesData"/, 'também no não declarado: o dia em que acabou é do contrato');
  });

  test('não declarado: nenhum campo, uma frase neutra, sem cor de aviso', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800, fisco: { estado: 'naoDeclarado', numero: '999' } });
    const dobra = dobraFisco(app.ctBody());
    assert.doesNotMatch(dobra, /id="c_fnum"/);
    assert.doesNotMatch(dobra, /id="c_ffin"|id="c_fcel"|id="c_fren"|id="c_fces"/);
    assert.match(dobra, /fica fora do resumo do Anexo F e dos prazos das Finanças\./);
    assert.match(app.ctAjudaTexto('at', app.cForm), /fica fora do resumo do Anexo F e dos prazos das Finanças\. Podes mudar isto quando quiseres\./);
    assert.doesNotMatch(dobra, /class="[^"]*\b(danger|neg|amber|warn|late)\b/, 'sem cor de perigo nem de aviso');
    assert.doesNotMatch(dobra, /ilegal|obrigat|coima|multa|risco/i, 'sem ameaça');
    assert.match(dobra, /aria-checked="true" class="on"[^>]*>Não vou declarar</);
  });

  test('a dica da taxa reduzida: só no declarado, e só em habitação permanente', () => {
    const longo = { propertyId: 'P1', tenantIds: ['T1'], rent: 800, start: ANO + '-01-01', end: (ANO + 6) + '-12-31' };
    assert.ok(app.irsRate(longo) < 25, 'sete anos dão taxa reduzida');
    app.cForm = app.normContract(Object.assign({ fisco: { estado: 'declarado' } }, longo));
    assert.match(dobraFisco(app.ctBody()), /Taxa reduzida pela duração[^<]*quadro 4\.2 do Anexo F\./);
    assert.match(app.ctAjudaTexto('reduzida', app.cForm), /Taxa reduzida pela duração[^<]*15 de fevereiro/, 'o resto no «?»');
    app.cForm = app.normContract(Object.assign({ fisco: { estado: 'declarado', finalidade: 'hp' } }, longo));
    assert.match(dobraFisco(app.ctBody()), /Taxa reduzida pela duração/);
    app.cForm = app.normContract(Object.assign({ fisco: { estado: 'declarado', finalidade: 'nh' } }, longo));
    assert.doesNotMatch(dobraFisco(app.ctBody()), /Taxa reduzida/, 'não habitacional não tem taxa reduzida');
    app.cForm = app.normContract(Object.assign({ fisco: { estado: '' } }, longo));
    assert.doesNotMatch(dobraFisco(app.ctBody()), /Taxa reduzida/, 'por indicar não a tem');
    app.cForm = app.normContract(Object.assign({ fisco: { estado: 'declarado' } }, longo, { end: (ANO + 1) + '-12-31' }));
    assert.doesNotMatch(dobraFisco(app.ctBody()), /Taxa reduzida/, 'um contrato curto não a tem');
  });
});

describe('setFiscoEstado, addRenov, delRenov e collectCt', () => {
  let desfazerDom = null;
  beforeEach(() => { monta(); });
  afterEach(() => { if (desfazerDom) desfazerDom(); desfazerDom = null; });

  test('setFiscoEstado muda o estado e guarda os ids das renovações', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800,
      fisco: { estado: 'declarado', renovacoes: [{ id: 'R1', inicio: '2025-01-01', fim: '2025-12-31' }] } });
    app.setFiscoEstado('naoDeclarado');
    assert.equal(app.cForm.fisco.estado, 'naoDeclarado');
    assert.equal(app.cForm.fisco.renovacoes.length, 1);
    assert.equal(app.cForm.fisco.renovacoes[0].id, 'R1', 'o normFisco não inventa ids novos');
    app.setFiscoEstado('declarado');
    assert.equal(app.cForm.fisco.estado, 'declarado');
    app.setFiscoEstado('');
    assert.equal(app.cForm.fisco.estado, '');
    app.setFiscoEstado('inventado');
    assert.equal(app.cForm.fisco.estado, '', 'um estado fora de FISCO_ESTADOS cai em por indicar');
  });

  test('addRenov acrescenta uma linha com id, o formulário mostra-a, delRenov tira-a', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800, fisco: { estado: 'declarado' } });
    app.addRenov();
    assert.equal(app.cForm.fisco.renovacoes.length, 1);
    const id = app.cForm.fisco.renovacoes[0].id;
    assert.ok(id, 'com id, para os campos se encontrarem no repaint');
    const dobra = dobraFisco(app.ctBody());
    assert.match(dobra, new RegExp('id="c_rini_' + id + '"'));
    assert.match(dobra, new RegExp('id="c_rfim_' + id + '"'));
    app.addRenov();
    assert.equal(app.cForm.fisco.renovacoes.length, 2);
    app.delRenov(id);
    assert.equal(app.cForm.fisco.renovacoes.length, 1);
    assert.notEqual(app.cForm.fisco.renovacoes[0].id, id);
  });

  test('collectCt lê os campos do declarado e grava no formato do normFisco', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800, fisco: { estado: 'declarado' } });
    // a linha por preencher entra como a do addRenov: um contrato guardado não tem renovações sem início
    app.cForm.fisco.renovacoes.push({ id: 'R1', inicio: '', fim: '' });
    desfazerDom = domCom({ c_fnum: ' 1234567 ', c_ffin: 'hp', c_fcel: '2024-03-01', c_fren: '1',
      c_rini_R1: '2025-03-01', c_rfim_R1: '2026-02-28', c_fces: 'fim do prazo', c_cesData: '2026-01-31', c_cesMot: '02', c_rent: '800', c_active: true });
    app.collectCt();
    const f = app.cForm.fisco;
    assert.equal(f.estado, 'declarado', 'o estado não vem de um campo: só dos botões');
    assert.equal(f.numero, '1234567', 'aparado');
    assert.equal(f.finalidade, 'hp');
    assert.equal(f.celebracao, '2024-03-01');
    assert.equal(f.renovavel, null, 'o «Renovável» já não se lê do ecrã (N060)');
    igual(f.renovacoes, [{ id: 'R1', inicio: '2025-03-01', fim: '2026-02-28' }]);
    assert.equal(f.cessacaoMotivo, '', 'o texto livre antigo do motivo já não se escreve');
    igual(f.cessacao, { data: '', motivo: '' }, 'em vigor, a cessação não se lê');
    assert.equal(app.cForm.rent, 800, 'o resto do formulário continua a ser lido');
    // terminado: o dia em que acabou e o motivo leem-se
    desfazerDom(); desfazerDom = domCom({ c_rent: '800', c_cesData: '2026-01-31', c_cesMot: '02' });
    app.collectCt();
    assert.equal(app.cForm.active, false);
    igual(app.cForm.fisco.cessacao, { data: '2026-01-31', motivo: '02' });
  });

  test('collectCt: «Não» é false, «Não sei» é null, e o que não é válido cai', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800, fisco: { estado: 'declarado', renovavel: true, finalidade: 'hp', obrasSemOutroUso: true } });
    desfazerDom = domCom({ c_fobras: '0', c_ffin: 'inventada', c_fcel: 'ontem', c_rent: '800' });
    app.collectCt();
    assert.equal(app.cForm.fisco.obrasSemOutroUso, false);
    assert.equal(app.cForm.fisco.finalidade, '', 'uma finalidade fora de FISCO_FINALIDADES não se guarda');
    assert.equal(app.cForm.fisco.celebracao, '', 'só datas ISO');
    assert.equal(app.cForm.fisco.renovavel, true, 'o «Renovável» antigo fica como estava: já não se pergunta (N060)');
    desfazerDom(); desfazerDom = domCom({ c_fobras: '', c_rent: '800' });
    app.collectCt();
    assert.equal(app.cForm.fisco.obrasSemOutroUso, null);
  });

  test('collectCt sem os campos no ecrã (contrato não declarado) não toca no bloco', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800,
      fisco: { estado: 'naoDeclarado', numero: '1234567', finalidade: 'hp', renovavel: true } });
    desfazerDom = domCom({ c_rent: '800' });
    app.collectCt();
    /* a forma é a do normFisco (os campos que ele vier a ganhar entram sozinhos) */
    igual(app.cForm.fisco, JSON.parse(JSON.stringify(app.normFisco({ estado: 'naoDeclarado', numero: '1234567', finalidade: 'hp', renovavel: true, comunicacoesV: 2 }))));
    for (const [k, v] of [['ihru', ''], ['nrau3536', null], ['alRegistado2022', null], ['consumosIncluidos', false], ['obrasSemOutroUso', null], ['extrasMensais', 0], ['atualizacao2023', '']])
      assert.equal(app.cForm.fisco[k], v, k);
  });
});

describe('a ficha do contrato diz o estado fiscal', () => {
  // o cartão «Finanças» da ficha (o desenho de 2026-10): o título com o selo do estado
  const cab = (h) => (/<div class="ct-sec-cab"><h3>Finanças<\/h3>(<span class="badge[^"]*">[^<]*<\/span>)<\/div>/.exec(h) || [])[1] || '';

  test('por indicar: o selo cobalto e a frase do que muda ao indicar', () => {
    monta();
    const h = app.ctFicha('C1');
    assert.equal(cab(h), '<span class="badge">Por indicar</span>');
    assert.match(h, /Comunicaste este contrato às Finanças \(Modelo 2\)\?/);
  });

  test('declarado, com o número e a finalidade quando existem', () => {
    monta({ estado: 'declarado', numero: '1234567', finalidade: 'hp' });
    let h = app.ctFicha('C1');
    assert.equal(cab(h), '<span class="badge in">Declarado</span>', 'declarado a verde');
    assert.match(h, /<div class="ct-kv"><span>N\.º do contrato<\/span><b>1234567<\/b><\/div>/);
    assert.match(h, /<div class="ct-kv"><span>Finalidade<\/span><b>Habitação permanente<\/b><\/div>/);
    assert.match(h, /<span>Anexo F<\/span><b>quadro 4\.1 · /);
    monta({ estado: 'declarado', numero: '1234567' });
    h = app.ctFicha('C1');
    assert.match(h, /<b>1234567<\/b>/);
    assert.doesNotMatch(h, /<span>Finalidade<\/span>/, 'o que não se sabe não aparece');
    monta({ estado: 'declarado', finalidade: 'nh' });
    h = app.ctFicha('C1');
    assert.match(h, /<span>N\.º do contrato<\/span><b><span class="badge red">Falta o n\.º<\/span><\/b>/, 'sem número, o selo vermelho');
    assert.match(h, /<b>Não habitacional<\/b>/);
    monta({ estado: 'declarado', numero: '<b>' });
    assert.match(app.ctFicha('C1'), /<b>&lt;b&gt;<\/b>/, 'o número é escapado');
  });

  test('declarado: os recibos eletrónicos das rendas do ano, pela marca de cada renda', () => {
    monta({ estado: 'declarado', numero: '1' });
    const renda = (data, recibo) => app.normTx({ kind: 'income', category: 'Rendas', amount: 800, date: data, propertyId: 'P1', contractId: 'C1', recibo });
    app.db.transactions = [renda(ANO + '-01-08', true), renda(ANO + '-02-08', false), renda((ANO - 1) + '-12-08', false)];
    assert.match(app.ctFicha('C1'), new RegExp('<span>Recibos eletrónicos</span><b>1 de 2 por emitir em ' + ANO + '</b>'), 'só as do ano contam');
    app.db.transactions[1].recibo = true;
    assert.match(app.ctFicha('C1'), new RegExp('<b>todos emitidos em ' + ANO + '</b>'));
    app.db.settings.irs = { dispensaRecibos: true };
    assert.match(app.ctFicha('C1'), /<span>Recibos eletrónicos<\/span><b>com dispensa · Modelo 44<\/b>/);
  });

  test('não declarado: um selo cinzento como os outros, sem cor de aviso nem nota', () => {
    monta({ estado: 'naoDeclarado' });
    const h = app.ctFicha('C1');
    assert.equal(cab(h), '<span class="badge grey">Não declarado</span>');
    assert.doesNotMatch(h, /fora da declaração|ilegal|coima|risco/i);
    assert.doesNotMatch(h, /N\.º do contrato|Anexo F<\/span>/, 'nenhum campo do declarado');
  });

  test('a nota da taxa reduzida: no declarado de habitação com duração, e só aí', () => {
    const longo = { start: ANO + '-01-01', end: (ANO + 6) + '-12-31' };
    monta({ estado: 'declarado' }, longo);
    const h = app.ctFicha('C1');
    assert.match(h, /taxa reduzida de 15%/);
    assert.match(h, /quadro 4\.2 do Anexo F/);
    assert.match(h, /15 de fevereiro/);
    monta({ estado: 'declarado', finalidade: 'nh' }, longo);
    assert.doesNotMatch(app.ctFicha('C1'), /taxa reduzida/);
    monta({ estado: 'naoDeclarado' }, longo);
    assert.doesNotMatch(app.ctFicha('C1'), /taxa reduzida/);
    monta({ estado: '' }, longo);
    assert.doesNotMatch(app.ctFicha('C1'), /taxa reduzida/);
    monta({ estado: 'declarado' });
    assert.doesNotMatch(app.ctFicha('C1'), /taxa reduzida/, 'sem fim, a taxa é 25 %');
  });
});

describe('o formulário do movimento', () => {
  let desfazerDom = null;
  beforeEach(() => { monta(); });
  afterEach(() => { if (desfazerDom) desfazerDom(); desfazerDom = null; });

  test('uma renda pede o mês e a retenção; o recibo só com contrato declarado', () => {
    app.tForm = app.normTx({ kind: 'income', propertyId: 'P1', contractId: 'C1', date: ANO + '-09-05', periodo: ANO + '-09', retencao: 12.5 });
    let html = app.txBody();
    assert.match(html, new RegExp('id="t_periodo" type="month" value="' + ANO + '-09"'));
    assert.match(html, /id="t_retencao"[^>]*inputmode="decimal"[^>]*value="12,5"/);
    assert.match(html, /O montante é a renda do recibo menos o retido na fonte\. No retido entra só o IRS que o inquilino reteve e entregou às Finanças por ti/);
    assert.doesNotMatch(html, /id="t_recibo"/, 'por indicar: sem recibo');
    // e vem logo a seguir ao contrato
    assert.ok(html.indexOf('id="t_ct"') < html.indexOf('id="t_periodo"'));
    assert.ok(html.indexOf('id="t_periodo"') < html.indexOf('id="fold_cat"'));
    app.db.contracts[0].fisco.estado = 'declarado';
    app.tForm.recibo = true;
    html = app.txBody();
    // a linha de interruptor que se toca inteira, e não a caixa pequena (KAN-134)
    assert.match(html, /<label class="ct-sw-linha mov-recibo"><span class="ct-sw-txt"><b>Recibo eletrónico emitido<\/b>/);
    assert.match(html, /<input type="checkbox" role="switch" class="ct-sw" id="t_recibo" checked>/);
    assert.match(html, /ligado, o aviso cala-se/);
    app.tForm.recibo = false;
    assert.match(app.txBody(), /class="ct-sw" id="t_recibo">/, 'por emitir: desligado');
    app.db.contracts[0].fisco.estado = 'naoDeclarado';
    assert.doesNotMatch(app.txBody(), /id="t_recibo"/, 'não declarado: sem recibo');
  });

  test('num modelo ou numa recorrência fica só a retenção: o mês e o recibo são de cada renda', () => {
    app.db.contracts[0].fisco.estado = 'declarado';
    /* o modo do formulário vive no txModo (movimento.js), à parte do movimento */
    for (const modo of [{ modo: 'tpl' }, { modo: 'tpl', tplId: 'X' }, { modo: 'rec' }, { modo: 'rec', recId: 'X' }]) {
      // a retenção só tem o campo quando conta (a maqueta 2 do movimento): aqui já tem valor
      app.tForm = app.normTx({ kind: 'income', propertyId: 'P1', contractId: 'C1', retencao: 25 });
      app.txModo = modo;
      const nome = modo.modo + (modo.tplId || modo.recId ? ' a alterar' : ' novo');
      const html = app.txBody();
      assert.match(html, /id="t_retencao"/, nome + ': a retenção repete-se');
      assert.doesNotMatch(html, /id="t_periodo"|id="t_recibo"/, nome + ': sem campos que não gravam');
    }
    app.txModo = { modo: 'tx' };
  });

  test('uma receita sem contrato nem categoria Rendas não tem os campos; com a categoria tem', () => {
    app.tForm = app.normTx({ kind: 'income', propertyId: 'P1' });
    assert.doesNotMatch(app.txBody(), /id="t_periodo"|id="t_retencao"/);
    app.tForm = app.normTx({ kind: 'income', propertyId: 'P1', category: 'Rendas' });
    assert.match(app.txBody(), /id="t_periodo"/);
    app.tForm = app.normTx({ kind: 'expense', propertyId: 'P1', contractId: 'C1' });
    assert.doesNotMatch(app.txBody(), /id="t_periodo"|id="t_retencao"/, 'uma despesa não é uma renda');
  });

  test('uma despesa escolhe a coluna do Anexo F, com a regra da categoria à cabeça', () => {
    // o seletor está sempre lá, com a regra da categoria na primeira opção (KAN-181:
    // a linha de leitura com «Mudar» da maqueta 3 saiu)
    app.tForm = app.normTx({ kind: 'expense', propertyId: 'P1', category: 'Impostos', sub: 'IMI' });
    assert.match(app.txBody(), /id="t_irscol"/);
    assert.doesNotMatch(app.txBody(), /txMudarColuna/);
    const aberta = (x) => app.normTx(x);
    app.tForm = aberta({ kind: 'expense', propertyId: 'P1', category: 'Impostos', sub: 'IMI' });
    let html = app.txBody();
    assert.match(html, /id="t_irscol"/);
    assert.match(html, /Pela categoria: IMI/);
    for (const [, rotulo] of app.IRS_COLUNAS) assert.ok(html.includes(app.esc(rotulo)), 'a coluna «' + rotulo + '»');
    assert.match(html, /Só o que pagaste para obter a renda entra/);
    // a primeira opção segue a categoria e a subcategoria (os «Impostos» sem subcategoria
    // passaram a «a confirmar» na vaga 1 do IRS, dados.js:IRS_MAPA0; o condomínio não mudou)
    app.tForm = aberta({ kind: 'expense', propertyId: 'P1', category: 'Condomínio' });
    assert.match(app.txBody(), /Pela categoria: Condomínio/);
    app.tForm = aberta({ kind: 'expense', propertyId: 'P1', category: 'Impostos', sub: 'Taxas municipais' });
    assert.match(app.txBody(), /Pela categoria: Taxas autárquicas/);
    app.tForm = aberta({ kind: 'expense', propertyId: 'P1', category: 'Manutenção e reparações', sub: 'Pragas' });
    assert.match(app.txBody(), /Pela categoria: Conservação e manutenção/);
    // a regra que depende do caso, e a omissão, dizem «A confirmar» — e não «Pela categoria: » vazio
    // (o texto exato é do movimento.js: «a confirmar — escolhe a coluna», desde a vaga 2)
    app.tForm = aberta({ kind: 'expense', propertyId: 'P1', category: 'Outros' });
    assert.match(app.txBody(), /Pela categoria: [Aa] confirmar\b/);
    assert.doesNotMatch(app.txBody(), /Pela categoria: </);
    app.tForm = aberta({ kind: 'expense', propertyId: 'P1', category: 'Categoria da Ana' });
    assert.match(app.txBody(), /Pela categoria: [Aa] confirmar\b/);
    // com uma coluna escolhida à mão, a primeira opção continua a dizer a regra — e a escolha fica marcada
    app.tForm = aberta({ kind: 'expense', propertyId: 'P1', category: 'Impostos', sub: 'IMI', irsCol: 'obras24' });
    html = app.txBody();
    assert.match(html, /Pela categoria: IMI/);
    assert.match(html, /id="t_irscol" value="obras24"/);
    // uma receita não tem coluna
    app.tForm = app.normTx({ kind: 'income', propertyId: 'P1', contractId: 'C1' });
    assert.doesNotMatch(app.txBody(), /id="t_irscol"/);
  });

  test('prefill: o mês da renda só se sugere a partir do planeado dela (movimento.js:txSugereMesDaRenda), nunca da data, e nunca por cima do escrito', () => {
    const novo = (extra) => { app.tForm = app.normTx(Object.assign({ kind: 'income', propertyId: 'P1', contractId: 'C1', date: ANO + '-09-05' }, extra || {})); app.tForm._edit = false; app.prefill(); return app.tForm; };
    assert.equal(novo().periodo, '', 'sem planeado da renda vencido fica em branco, que é o da data');
    assert.equal(novo({ periodo: ANO + '-08' }).periodo, ANO + '-08', 'um mês já escrito fica');
    assert.equal(novo({ contractId: null }).periodo, '', 'sem contrato não se adivinha');
    assert.equal(novo({ kind: 'expense' }).periodo, '');
    app.tForm = app.normTx({ kind: 'income', propertyId: 'P1', contractId: 'C1', date: ANO + '-09-05' });
    app.tForm._edit = true; app.prefill();
    assert.equal(app.tForm.periodo, '', 'a editar, um mês vazio é uma decisão de quem gravou');
  });

  test('collectTx lê o mês, a retenção, o recibo e a coluna, no formato do normTx', () => {
    app.db.contracts[0].fisco.estado = 'declarado';
    app.tForm = app.normTx({ kind: 'income', propertyId: 'P1', contractId: 'C1' });
    desfazerDom = domCom({ t_label: 'Renda', t_amount: '800', t_date: ANO + '-09-05', t_periodo: ANO + '-08', t_retencao: '200,5', t_recibo: true });
    app.collectTx();
    assert.equal(app.tForm.periodo, ANO + '-08');
    assert.equal(app.tForm.retencao, 200.5);
    assert.equal(app.tForm.recibo, true);
    assert.equal(app.tForm.irsCol, '', 'sem o campo no ecrã, não se toca');
    desfazerDom(); desfazerDom = domCom({ t_label: 'Renda', t_amount: '800', t_periodo: '8/' + ANO, t_retencao: '-5', t_recibo: false });
    app.collectTx();
    assert.equal(app.tForm.periodo, ANO + '-08', 'MM/AAAA, onde o browser dá o mês como texto');
    assert.equal(app.tForm.retencao, 0, 'nunca negativa');
    assert.equal(app.tForm.recibo, false);
    desfazerDom(); desfazerDom = domCom({ t_label: 'Renda', t_amount: '800', t_periodo: 'lixo' });
    app.collectTx();
    assert.equal(app.tForm.periodo, '', 'o que não é um mês fica vazio');
    app.tForm = app.normTx({ kind: 'expense', propertyId: 'P1', category: 'Impostos' });
    desfazerDom(); desfazerDom = domCom({ t_label: 'IMI', t_amount: '300', t_irscol: 'imi' });
    app.collectTx();
    assert.equal(app.tForm.irsCol, 'imi');
    assert.equal(app.normTx(app.tForm).irsCol, 'imi', 'o que se grava sobrevive ao normTx');
  });

  test('onIrsCol guarda a coluna escolhida; vazio é pela categoria', () => {
    app.tForm = app.normTx({ kind: 'expense', propertyId: 'P1', category: 'Impostos' });
    desfazerDom = domCom({ t_label: 'IMI', t_amount: '300', t_irscol: 'selo' });
    app.onIrsCol();
    assert.equal(app.tForm.irsCol, 'selo');
    desfazerDom(); desfazerDom = domCom({ t_label: 'IMI', t_amount: '300', t_irscol: '' });
    app.onIrsCol();
    assert.equal(app.tForm.irsCol, '');
  });

  test('mudar a subcategoria numa despesa repinta, para a regra da coluna acompanhar', () => {
    let pintado = 0;
    const original = app.repaintTx;
    app.repaintTx = () => { pintado++; };
    try {
      app.tForm = app.normTx({ kind: 'expense', propertyId: 'P1', category: 'Impostos' });
      desfazerDom = domCom({ t_label: 'IMI', t_amount: '300', t_sub: 'IMI' });
      app.onSubChange();
      assert.equal(app.tForm.sub, 'IMI');
      assert.equal(pintado, 1);
      app.tForm = app.normTx({ kind: 'income', propertyId: 'P1', category: 'Rendas' });
      desfazerDom(); desfazerDom = domCom({ t_label: 'Renda', t_amount: '800', t_sub: 'Renda mensal' });
      app.onSubChange();
      assert.equal(pintado, 2, 'numa receita também: a «Renda em atraso» pede o mês (movimento.js:onSubChange)');
    } finally { app.repaintTx = original; }
  });
});

describe('a ficha do movimento', () => {
  const renda = (extra) => {
    app.db.transactions = [app.normTx(Object.assign({ id: 'T1', kind: 'income', label: 'Renda', amount: 800, propertyId: 'P1', contractId: 'C1', date: ANO + '-09-05' }, extra || {}))];
    return app.txFicha('T1');
  };

  test('uma renda com retenção mostra o retido, a renda bruta e o mês', () => {
    monta({ estado: 'declarado' });
    const h = renda({ retencao: 250, periodo: ANO + '-08' });
    assert.match(h, new RegExp('<span>Retido na fonte</span><b>' + app.euro2(250).replace(/\s/g, '\\s') + '</b>'));
    assert.match(h, new RegExp('<span>Renda bruta</span><b>' + app.euro2(1050).replace(/\s/g, '\\s') + '</b>'));
    assert.match(h, new RegExp('<span>Mês da renda</span><b>ago ' + ANO + '</b>'));
    assert.match(h, /<span>Recibo eletrónico<\/span><b>Por emitir<\/b>/);
    assert.match(renda({ recibo: true }), /<span>Recibo eletrónico<\/span><b>Emitido<\/b>/);
  });

  test('sem retenção nem contrato declarado, nada disso aparece', () => {
    monta();
    const h = renda({ periodo: ANO + '-09' });
    assert.doesNotMatch(h, /Retido na fonte|Renda bruta/);
    assert.doesNotMatch(h, /Recibo eletrónico/, 'por indicar: a AT não espera recibo');
    assert.match(h, /Mês da renda/);
    monta({ estado: 'naoDeclarado' });
    assert.doesNotMatch(renda({ periodo: ANO + '-09', recibo: true }), /Recibo eletrónico/);
    monta({ estado: 'declarado' });
    const caucao = renda({ periodo: ANO + '-09', category: 'Rendas', sub: 'Caução' });
    assert.doesNotMatch(caucao, /Mês da renda/, 'uma caução não é a renda de um mês');
    assert.match(caucao, /<span>Recibo eletrónico<\/span><b>Por emitir<\/b>/, 'mas é renda do ano no Anexo F e pede recibo (D03), como o resumo conta');
    assert.match(renda({ category: 'Reembolsos', sub: 'Inquilino' }), /<span>Recibo eletrónico<\/span><b>Por emitir<\/b>/, 'o reembolso do inquilino também');
    assert.doesNotMatch(renda({ kind: 'expense', category: 'Impostos', retencao: 250 }), /Retido na fonte/);
  });

  test('uma despesa diz a coluna do Anexo F e de onde veio a decisão', () => {
    monta();
    // a linha lê a do resumo (a despesa só vai à Declaração num ano com rendas do imóvel): uma renda do C1 no ano
    const rendaDoAno = app.normTx({ id: 'RA', kind: 'income', label: 'Renda', amount: 800, propertyId: 'P1', contractId: 'C1', category: 'Rendas', sub: 'Renda mensal', date: ANO + '-02-08' });
    const despesa = (extra) => {
      app.db.transactions = [rendaDoAno, app.normTx(Object.assign({ id: 'D1', kind: 'expense', label: 'Gasto', amount: 100, propertyId: 'P1', date: ANO + '-03-01' }, extra || {}))];
      return app.txFicha('D1');
    };
    // o font-weight:400 da origem passou à classe utilitária: o atributo é class="small u-fw-400"
    const linha = (h) => { const m = /<span>Anexo F<\/span><b>([^<]*)(?:<span class="small(?: [^"]*)?"[^>]*>([^<]*)<\/span>)?<\/b>/.exec(h); assert.ok(m, 'a linha Anexo F'); return [m[1].trim(), m[2] || '']; };
    igual(linha(despesa({ category: 'Impostos', sub: 'IMI' })), ['IMI', 'pela subcategoria']);
    igual(linha(despesa({ category: 'Condomínio' })), ['Condomínio', 'pela categoria']);
    igual(linha(despesa({ category: 'Impostos', sub: 'IMI', irsCol: 'obras24' })), ['Obras antes do arrendamento (24 meses)', 'escolhida neste movimento']);
    // sem regra fica a confirmar (irs-papeis.js:irsColunaDe, D61); o texto da origem é do
    // movimento.js (a folha do formulário do movimento muda-o), por isso só se confere a coluna
    assert.equal(linha(despesa({ category: 'Categoria inventada' }))[0], 'A confirmar');
    // o AIMI é «não dedutível» fixo, mesmo com outra coluna escolhida no movimento (D66)
    assert.equal(linha(despesa({ category: 'Impostos', sub: 'AIMI', irsCol: 'outros' }))[0], 'Não dedutível');
    app.db.settings.exclude = { 'cats:Fora': true };
    igual(linha(despesa({ category: 'Fora' })), ['Não dedutível', 'não conta: categoria fora dos totais']);
    // uma renda não tem coluna de gastos (a linha dela, se a ficha a disser, é a do contrato)
    assert.doesNotMatch(renda(), /pela (sub)?categoria|escolhida neste movimento/, 'uma renda não tem coluna');
  });
});

// KAN-459: o contrato em PDF sai com o modelo da finalidade, por isso a
// finalidade pergunta-se também num contrato por declarar («Ainda não»), e na
// habitação não permanente o motivo da transitoriedade é obrigatório (DL
// 160/2006, art. 2.º d)). Junto das datas, o «No fim do prazo» grava se o
// contrato se renova (fisco.renovavel), e na habitação não permanente fica
// desativado: sem estipulação, não se renova (CC art. 1096.º n.º 2).
describe('a finalidade, o motivo e o «No fim do prazo» (KAN-459)', () => {
  let desfazerDom = null;
  beforeEach(() => { monta(); });
  afterEach(() => { if (desfazerDom) desfazerDom(); desfazerDom = null; });
  const LONGO = { propertyId: 'P1', tenantIds: ['T1'], rent: 800, start: '2027-01-01', end: '2029-12-31' };
  const prazo = (html) => html.slice(html.indexOf('id="ct_prazo"'), html.indexOf('id="ct_fisco"'));

  test('«Ainda não»: a finalidade pergunta-se, e com a habitação não permanente o motivo obrigatório', () => {
    app.cForm = app.normContract(Object.assign({ fisco: { estado: '' } }, LONGO));
    let dobra = dobraFisco(app.ctBody());
    assert.match(dobra, /<label>Finalidade<div class="sel" id="sel_c_ffin">/);
    assert.equal(app.__sel.c_ffin.onchange, 'ctFinalidadeMudou');
    assert.doesNotMatch(dobra, /c_fmot/, 'o motivo só na habitação não permanente');
    app.cForm = app.normContract(Object.assign({ fisco: { estado: '', finalidade: 'hnp' } }, LONGO));
    dobra = dobraFisco(app.ctBody());
    assert.match(dobra, /<label>Motivo da transitoriedade <span class="req">\*<\/span><input id="c_fmot" type="text" maxlength="300" value="" placeholder="Ex: [^"]+"/);
    assert.match(dobra, /Vai escrito no contrato em PDF\. A lei pede-o num arrendamento para habitação não permanente \(DL 160\/2006, art\. 2\.º d\)\)/);
  });

  test('declarado também tem o motivo; «Não vou declarar» e fora de Portugal ficam como estavam', () => {
    app.cForm = app.normContract(Object.assign({ fisco: { estado: 'declarado', finalidade: 'hnp', motivoTransitoriedade: 'Erasmus' } }, LONGO));
    assert.match(dobraFisco(app.ctBody()), /id="c_fmot"[^>]*value="Erasmus"/);
    app.cForm = app.normContract(Object.assign({ fisco: { estado: 'naoDeclarado', finalidade: 'hnp' } }, LONGO));
    assert.doesNotMatch(dobraFisco(app.ctBody()), /c_ffin|c_fmot/);
    app.prop('P1').pais = 'Espanha';
    app.cForm = app.normContract(Object.assign({ fisco: { estado: '', finalidade: 'hnp' } }, LONGO));
    const html = app.ctBody();
    assert.doesNotMatch(dobraFisco(html), /c_ffin|c_fmot/);
    assert.doesNotMatch(html, /c_renovW/, 'fora de Portugal não há «No fim do prazo»: a lei é a do país');
  });

  test('o motivo grava-se em fisco, aparado, e sem ele a habitação não permanente não grava', () => {
    app.cForm = app.normContract(Object.assign({ fisco: { estado: '' } }, LONGO));
    desfazerDom = domCom({ c_rent: '800', c_ffin: 'hnp', c_fmot: '  Erasmus em Lisboa  ', c_renovW: '' });
    app.collectCt();
    assert.equal(app.cForm.fisco.motivoTransitoriedade, 'Erasmus em Lisboa');
    assert.equal(app.normFisco(app.cForm.fisco).motivoTransitoriedade, 'Erasmus em Lisboa', 'o normFisco guarda-o');
    assert.equal(app.ctFiscoErro(app.cForm), null);
    desfazerDom(); desfazerDom = domCom({ c_rent: '800', c_ffin: 'hnp', c_fmot: '   ' });
    app.collectCt();
    igual(app.ctFiscoErro(app.cForm), { id: 'c_fmot', msg: 'Indica o motivo da transitoriedade: a lei pede-o num contrato de habitação não permanente.' });
    // noutra finalidade o motivo grava-se em branco
    desfazerDom(); desfazerDom = domCom({ c_rent: '800', c_ffin: 'hp' });
    app.cForm.fisco.motivoTransitoriedade = 'antigo';
    app.collectCt();
    assert.equal(app.cForm.fisco.motivoTransitoriedade, '');
    assert.equal(app.ctFiscoErro(app.cForm), null);
    // os contratos de sempre não ganham o campo
    assert.equal('motivoTransitoriedade' in app.normFisco({ finalidade: 'hp' }), false);
  });

  test('«No fim do prazo»: «Renova-se» por omissão, grava true ou false, e diz o efeito', () => {
    app.cForm = app.normContract(Object.assign({ fisco: { estado: '' } }, LONGO));
    let g = prazo(app.ctBody());
    assert.match(g, /<div id="c_renovW"><div class="ct-campo"><span class="flabel" id="c_renovRot">No fim do prazo<\/span>/);
    assert.match(g, /role="radio" aria-checked="true" class="on" data-toca="rascunho" data-click="ctRenovaEscolhe\('1'\)">Renova-se</);
    assert.match(g, /aria-checked="false" class="" data-toca="rascunho" data-click="ctRenovaEscolhe\('0'\)">Não se renova</);
    assert.match(g, /<p class="hint ct-colado" id="c_renovEfeito">Sem oposição, o contrato renova-se no fim do prazo \(Código Civil, art\. 1096\.º\)\.<\/p>/);
    app.ctRenovaEscolhe('0');
    assert.equal(app.cForm.fisco.renovavel, false);
    g = prazo(app.ctBody());
    assert.match(g, /aria-checked="true" class="on" data-toca="rascunho" data-click="ctRenovaEscolhe\('0'\)">Não se renova</);
    assert.match(g, /id="c_renovEfeito">Acaba no fim do prazo, sem aviso de oposição\.<\/p>/);
    // gravar: com o grupo no ecrã, «Renova-se» é true e «Não se renova» false
    desfazerDom = domCom({ c_rent: '800', c_start: '2027-01-01', c_end: '2029-12-31', c_renovW: '' });
    app.collectCt();
    assert.equal(app.cForm.fisco.renovavel, false);
    app.ctRenovaEscolhe('1');
    app.collectCt();
    assert.equal(app.cForm.fisco.renovavel, true);
    // no não habitacional a renovação cita o art. 1110.º n.º 3
    app.cForm = app.normContract(Object.assign({ fisco: { estado: 'declarado', finalidade: 'nh' } }, LONGO));
    assert.match(prazo(app.ctBody()), /renova-se no fim do prazo \(Código Civil, art\. 1110\.º n\.º 3\)\./);
  });

  test('na habitação não permanente o grupo fica em «Não se renova», desativado, e grava null', () => {
    app.cForm = app.normContract(Object.assign({ fisco: { estado: '', finalidade: 'hnp', renovavel: true, motivoTransitoriedade: 'Erasmus' } }, LONGO));
    const g = prazo(app.ctBody());
    assert.match(g, /role="radiogroup" aria-labelledby="c_renovRot" aria-disabled="true">/);
    assert.match(g, /aria-checked="true" class="on" disabled>Não se renova</);
    assert.doesNotMatch(g, /ctRenovaEscolhe/);
    assert.match(g, /id="c_renovEfeito">Com o motivo da transitoriedade escrito no contrato, não se renova sozinho: acaba no fim do prazo, sem aviso de oposição \(Código Civil, art\. 1096\.º n\.º 2\)\.<\/p>/);
    desfazerDom = domCom({ c_rent: '800', c_ffin: 'hnp', c_fmot: 'Erasmus', c_start: '2027-01-01', c_end: '2029-12-31', c_renovW: '' });
    app.collectCt();
    assert.equal(app.cForm.fisco.renovavel, null, 'sem estipulação: a lei decide (prazos.js:pzRenovaSe)');
    assert.equal(app.pzRenovaSe(app.cForm), false);
  });

  test('sem fim, ou num DHD, o grupo fica escondido e o valor gravado não muda', () => {
    app.cForm = app.normContract(Object.assign({ fisco: { estado: '', renovavel: false } }, LONGO, { end: '' }));
    assert.match(prazo(app.ctBody()), /<div id="c_renovW" hidden>/);
    desfazerDom = domCom({ c_rent: '800', c_start: '2027-01-01', c_end: '', c_renovW: '' });
    app.collectCt();
    assert.equal(app.cForm.fisco.renovavel, false);
    app.cForm = app.normContract(Object.assign({ fisco: { estado: 'declarado', finalidade: 'dhd' } }, LONGO));
    assert.equal(app.ctRenovacaoVisivel(app.cForm), false);
  });

  test('o IRS lê a finalidade de um «Ainda não» como a de um declarado, e sem ela fica como estava', () => {
    const taxa = (estado, finalidade) => JSON.stringify(app.irsTaxa(app.normContract(Object.assign({ fisco: { estado, finalidade } }, LONGO, { start: '2026-01-01', end: '2035-12-31' })), 2026));
    for (const fin of ['', 'hp', 'hnp', 'nh']) assert.equal(taxa('', fin), taxa('declarado', fin), 'a finalidade ' + (fin || 'por indicar'));
    // por indicar conta como habitação permanente, como antes (a redução pela duração fica)
    assert.equal(taxa('', ''), taxa('', 'hp'));
    assert.match(taxa('', ''), /"motivo":"duracao"/);
    // e escolher outra muda a estimativa: é o que a lei pede para ela
    assert.match(taxa('', 'hnp'), /"reducao":null/);
    assert.match(taxa('', 'nh'), /"taxa":28,"motivo":"nh"/);
  });
});

// O não habitacional com «Não se renova» e menos de cinco anos: a linha do
// efeito diz que acaba no fim do prazo só se a cláusula valer antes dos cinco
// anos (CC art. 1110.º n.º 4, lido de duas maneiras pelos tribunais).
describe('o «No fim do prazo» no não habitacional que não se renova', () => {
  beforeEach(() => { monta(); });
  const efeito = (fisco, datas) => {
    app.cForm = app.normContract(Object.assign({ propertyId: 'P1', tenantIds: ['T1'], rent: 800, start: '2027-01-01', end: '2029-12-31', fisco }, datas || {}));
    const html = app.ctBody();
    return (/id="c_renovEfeito">([^<]*)<\/p>/.exec(html) || [])[1];
  };

  test('menos de cinco anos: «… se a cláusula de não renovação valer antes dos cinco anos»', () => {
    assert.equal(efeito({ estado: 'declarado', finalidade: 'nh', renovavel: false }), 'Acaba no fim do prazo, sem aviso de oposição, se a cláusula de não renovação valer antes dos cinco anos (Código Civil, art. 1110.º n.º 4).');
  });

  test('cinco anos ou mais, ou a habitação: a frase de sempre', () => {
    assert.equal(efeito({ estado: 'declarado', finalidade: 'nh', renovavel: false }, { end: '2032-01-01' }), 'Acaba no fim do prazo, sem aviso de oposição.');
    assert.equal(efeito({ estado: 'declarado', finalidade: 'hp', renovavel: false }), 'Acaba no fim do prazo, sem aviso de oposição.');
  });
});

// A dica do motivo da transitoriedade diz o que ele muda: só com ele escrito
// o contrato pode ter menos de um ano e não se renova sozinho (CC arts.
// 1095.º n.º 3 e 1096.º n.º 2), e o limite dos contratos turísticos (n.º 4).
describe('a dica do motivo da transitoriedade', () => {
  beforeEach(() => { monta(); });
  test('o prazo de menos de um ano, a renovação e o limite dos turísticos', () => {
    app.cForm = app.normContract({ propertyId: 'P1', tenantIds: ['T1'], rent: 800, start: '2027-01-01', end: '2027-06-30', fisco: { estado: '', finalidade: 'hnp' } });
    assert.ok(app.ctBody().includes('<div class="hint ct-colado">Vai escrito no contrato em PDF. A lei pede-o num arrendamento para habitação não permanente (DL 160/2006, art. 2.º d)). Só com ele escrito o contrato pode ter menos de um ano e não se renova sozinho (Código Civil, arts. 1095.º n.º 3 e 1096.º n.º 2). Por motivos turísticos, só um contrato por ano civil em cada imóvel (art. 1095.º n.º 4).</div>'));
  });
});
