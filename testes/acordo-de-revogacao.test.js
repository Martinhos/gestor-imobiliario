// O acordo para acabar o contrato, em PDF (web/app/acordo.js): o texto do
// documento, com um e com vários de cada lado, com e sem caução, fiador e
// cônjuge, e com dados em falta; o que a folha pergunta; onde a ação aparece
// (o menu da ficha e a folha do «Terminar») e onde não; e que ninguém lê no
// papel o que não pode ver na app.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor, igual, elementos } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarApp({ hoje: '2026-12-31' });
const CW = app.window.CW;
afterEach(() => repor(app));
// o repor não sabe da pilha das janelas nem da sessão: são do lado da app
afterEach(() => { app.modalStack.length = 0; app.window.CW = CW; });

const NADA = { dia: '', caucao: '', caucaoDia: '', caucaoValor: null, contas: '', contasDia: '', contasValor: null, entrega: 'fim', entregaDia: '', conjuge: false, fiadores: [] };
const PESSOAS = {
  ana: { id: 'ana', name: 'Ana Simões', gender: 'f', cc: '123456789ZZ1', nif: '123456789', taxAddress: 'Rua A, 1\n1000-001 Lisboa' },
  bruno: { id: 'bruno', name: 'Bruno Araújo', gender: 'm', cc: '223456789ZZ1', nif: '234567890', taxAddress: 'Rua C, 3, Porto' },
  rui: { id: 'rui', name: 'Rui Gonçalves', gender: 'm', marital: 'Casado(a)', cc: '323456789ZZ1', nif: '345678901', taxAddress: 'Rua B, 2, Lisboa' },
  joana: { id: 'joana', name: 'Joana Pereira', gender: 'f', marital: 'Solteiro(a)', cc: '423456789ZZ1', nif: '456789012', taxAddress: 'Rua B, 2, Lisboa' },
};
/* Uma base com um contrato.
   Recebe: donos, inquilinos — as chaves de PESSOAS; ct, casa — o que muda no contrato e no imóvel.
   Devolve: o contrato. */
function semear(donos, inquilinos, ct, casa) {
  limpar(app);
  app.db.owners = donos.map((k) => app.normPerson(PESSOAS[k]));
  app.db.tenants = inquilinos.map((k) => app.normPerson(PESSOAS[k]));
  app.db.properties = [app.normProp(Object.assign({ id: 'P1', name: 'T2 Arroios', use: 'investimento', ownerIds: donos, street: 'Rua B', doorNumber: '2', postalCode: '1000-001', locality: 'Lisboa', matrix: '4651' }, casa))];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', propertyId: 'P1', tenantIds: inquilinos, rent: 900, deposit: 1800, start: '2025-02-01', end: '2028-01-31' }, ct))];
  return app.contract('C1');
}
const documento = (c, r) => JSON.parse(JSON.stringify(app.acordoDocumento(c, Object.assign({}, NADA, r))).replace(/[\u00a0\u202f]/g, ' '));
/* Tudo o que o documento diz, num texto só, com os espaços normais. */
const tudo = (d) => [d.titulo, d.imovel.nome, d.imovel.morada, ...d.partes.map((x) => x.texto), ...d.contrato.map((x) => x.campo + ': ' + x.valor),
  ...d.clausulas.map((x) => x.titulo + '. ' + x.texto), ...d.assinaturas.map((x) => x.nome + ' (' + x.papel + ')')].join('\n');
const LINHA = '____ de ________________ de ________';
// uma conta de colaborador, com as permissões dadas
const comCargo = (...perms) => { app.window.CW = { cargos: { P1: { dono: false, nome: 'Cargo', perms } } }; };

describe('KAN-578: o texto do acordo', () => {
  test('um de cada lado, sem mais nada: as partes, o contrato, a revogação e o dia, e as duas assinaturas', () => {
    const d = documento(semear(['ana'], ['rui']), { dia: '2027-01-31' }), t = tudo(d);
    assert.equal(d.titulo, 'Acordo de revogação do contrato de arrendamento');
    assert.match(t, /SENHORIA — ANA SIMÕES, .*NIF 123 456 789, residente em Rua A, 1, 1000-001 Lisboa\./);
    assert.match(t, /INQUILINO — RUI GONÇALVES, casado, .*NIF 345 678 901/);
    assert.match(t, /Início: 1 de fevereiro de 2025\nFim do prazo: 31 de janeiro de 2028\nArtigo da matriz: 4651/);
    igual(d.clausulas.map((x) => x.texto), ['A senhoria e o inquilino acordam em revogar o contrato de arrendamento identificado acima, nos termos do artigo 1082.º do Código Civil.',
      'O contrato acaba no dia 31 de janeiro de 2027. O inquilino entrega o imóvel e todas as chaves à senhoria nesse mesmo dia, 31 de janeiro de 2027.'], 'nada que não se escolheu');
    igual(d.assinaturas, [{ nome: 'Ana Simões', papel: 'Senhoria' }, { nome: 'Rui Gonçalves', papel: 'Inquilino' }]);
  });

  test('vários de cada lado: todos identificados, os verbos no plural e todos a assinar', () => {
    const d = documento(semear(['ana', 'bruno'], ['rui', 'joana']), { dia: '2027-01-31', caucao: 'devolver', caucaoValor: 1800, caucaoDia: '2027-02-15', contas: 'divida', contasValor: 900.5, contasDia: '2027-03-31', entrega: 'outro', entregaDia: '2027-02-03' }), t = tudo(d);
    assert.match(t, /SENHORIOS — ANA SIMÕES.*; e BRUNO ARAÚJO/);
    assert.match(t, /INQUILINOS — RUI GONÇALVES.*; e JOANA PEREIRA/);
    assert.match(t, /Os senhorios devolvem aos inquilinos a caução de 1 800,00 € \(mil e oitocentos euros\), até ao dia 15 de fevereiro de 2027\./);
    assert.match(t, /os inquilinos devem aos senhorios 900,50 € \(novecentos euros e cinquenta cêntimos\) de rendas e despesas do contrato, e pagam esse valor até ao dia 31 de março de 2027\./);
    assert.match(t, /O contrato acaba no dia 31 de janeiro de 2027\. Os inquilinos entregam o imóvel e todas as chaves aos senhorios no dia 3 de fevereiro de 2027\./);
    assert.equal(d.assinaturas.length, 4);
  });

  test('a caução devolvida só em parte diz a caução e o que se devolveu; sem caução no contrato, nada', () => {
    const r = { caucao: 'devolvida', caucaoValor: 1250.5, caucaoDia: '2026-12-30' };
    assert.match(tudo(documento(semear(['bruno'], ['joana']), r)), /Da caução de 1 800,00 € \(mil e oitocentos euros\), o senhorio devolveu à inquilina 1 250,50 € \(mil duzentos e cinquenta euros e cinquenta cêntimos\), no dia 30 de dezembro de 2026\./);
    assert.doesNotMatch(tudo(documento(semear(['bruno'], ['joana'], { deposit: 0 }), r)), /caução/i);
  });

  test('as contas saldadas dão a quitação, com a ressalva do que ela não apaga', () => {
    const t = tudo(documento(semear(['ana'], ['joana']), { dia: '2027-01-31', contas: 'saldadas', entrega: 'entregue', entregaDia: '2026-12-30' }));
    assert.match(t, /não há rendas nem despesas do contrato por pagar\. Além do que fica escrito neste acordo, da caução de 1 800,00 € \(mil e oitocentos euros\) e das rendas e despesas até ao dia em que o contrato acaba, as partes nada mais têm a exigir uma à outra por causa do contrato\./);
    assert.match(t, /A inquilina entregou o imóvel e todas as chaves à senhoria no dia 30 de dezembro de 2026\./);
    assert.match(tudo(documento(semear(['ana'], ['joana']), { dia: '2026-12-31', contas: 'saldadas', caucao: 'devolvida', caucaoValor: 1800, caucaoDia: '2026-12-31' })), /Além do que fica escrito neste acordo, as partes nada mais/);
    for (const contas of ['', 'divida']) assert.doesNotMatch(tudo(documento(semear(['ana'], ['joana']), { contas })), /nada mais/, 'sem a pessoa o escolher, não há quitação');
  });

  test('o cônjuge só assina quando se escolhe, e diz que consente nesta revogação', () => {
    const c = semear(['ana'], ['rui']);
    assert.doesNotMatch(tudo(documento(c)), /cônjuge/i);
    const d = documento(c, { conjuge: true });
    assert.match(tudo(d), /O cônjuge do inquilino, que também assina, consente nesta revogação \(Código Civil, artigo 1682\.º-B, alínea b\)\)\./);
    assert.equal(d.assinaturas[2].papel, 'Cônjuge do inquilino: consente nesta revogação');
    assert.match(d.assinaturas[2].nome, /^Nome: _+$/, 'o nome do cônjuge escreve-se à mão');
  });

  test('o fiador só aparece a garantir uma dívida que o acordo deixa por pagar', () => {
    const c = semear(['ana'], ['rui']), fiadores = ['Maria Reis', 'João Reis'];
    for (const contas of ['', 'saldadas']) assert.doesNotMatch(tudo(documento(c, { contas, fiadores })), /fiança|Reis/);
    const d = documento(c, { contas: 'divida', contasValor: 900, contasDia: '2027-03-31', fiadores });
    assert.match(tudo(d), /até ao dia 31 de março de 2027\. Maria Reis e João Reis, que também assinam, prestam fiança a este pagamento, e respondem por ele se o inquilino não o fizer\./);
    igual(d.assinaturas.slice(2), fiadores.map((nome) => ({ nome, papel: 'Presta fiança ao pagamento da dívida' })));
  });

  test('nada no documento fala do IRS nem de reduções', () => {
    assert.doesNotMatch(tudo(documento(semear(['ana'], ['rui']), { caucao: 'devolver', contas: 'saldadas', conjuge: true })), /IRS|redução|taxa/i);
  });

  test('o que não se sabe fica com uma linha para escrever à mão, e nunca «undefined»', () => {
    PESSOAS.nu = { id: 'nu', name: 'Inês Falcão', nationality: '' };
    const c = semear(['nu'], ['nu'], { start: '', end: '' }, { street: '', doorNumber: '', postalCode: '', locality: '', matrix: '', address: 'Rua sem número, Évora' });
    const t = tudo(documento(c, { caucao: 'devolvida', contas: 'divida', entrega: 'entregue' }));
    assert.ok(t.includes('Início: ' + LINHA) && !t.includes('Fim do prazo'));
    assert.ok(t.includes('O contrato acaba no dia ' + LINHA + '. O inquilino entregou'));
    assert.ok(t.includes('o senhorio devolveu ao inquilino ______________ €, no dia ' + LINHA + '.'));
    assert.ok(t.includes('o inquilino deve ao senhorio ______________ € de rendas e despesas do contrato, e paga esse valor até ao dia ' + LINHA + '.'));
    assert.ok(t.includes('todas as chaves ao senhorio no dia ' + LINHA + '.'));
    assert.doesNotMatch(t, /undefined|null|NaN|NIF|residente/);
  });

  test('num quarto, o documento diz qual', () => {
    const c = semear(['ana'], ['joana'], { roomId: 'Q1' }, { rooms: [{ id: 'Q1', name: 'Quarto azul' }] });
    assert.equal(documento(c).imovel.nome, 'T2 Arroios · Quarto azul');
  });

  test('o PDF escreve-se inteiro, e as assinaturas nunca ficam sozinhas numa página', () => {
    const c = semear(['ana', 'bruno'], ['rui', 'joana']);
    const textos = (b) => b.split('/Type /Page ').length - 1;
    for (const r of [{ dia: '2027-01-31' }, { caucao: 'devolvida', contas: 'divida', entrega: 'entregue', fiadores: ['Maria Reis'] }, { caucao: 'devolver', contas: 'saldadas', conjuge: true }]) {
      const b = app.acordoPdf(app.acordoDocumento(c, Object.assign({}, NADA, r)));
      assert.ok(b.startsWith('%PDF-1.4') && b.endsWith('%%EOF'));
      assert.ok(textos(b) <= 2, 'cabe em duas páginas');
      const pag = b.split('stream\n').filter((s) => s.includes('(ASSINATURAS) Tj'));
      assert.equal(pag.length, 1);
      assert.ok(pag[0].includes('um exemplar para cada parte'));
      assert.match(pag[0], /CL\xc1USULA/, 'a última cláusula está na página das assinaturas');
      assert.ok(pag[0].includes('(Joana Pereira) Tj') && pag[0].includes('(Ana Sim\xf5es) Tj'), 'e assinam todos nela');
    }
  });
});

describe('KAN-578: quem não pode ver os dados não os lê no papel', () => {
  test('sem ver as fichas dos inquilinos, vai só o nome deles, e a folha di-lo', () => {
    const c = semear(['ana'], ['rui']);
    comCargo('contract.view');
    const t = tudo(documento(c, { dia: '2027-01-31' }));
    assert.match(t, /INQUILINO — RUI GONÇALVES\./);
    assert.doesNotMatch(t, /345 678 901|casado|Rua B, 2, Lisboa/);
    const h = app.acordoCorpo(c, '');
    assert.match(h, /Dos inquilinos vai só o nome: não tens permissão para ver as fichas deles\./);
    igual(app.acordoConjuge(c), { pergunta: true, ligado: false }, 'o estado civil também é da ficha: pergunta-se, sem o adiantar');
  });
  test('com a permissão, vão os dados', () => {
    const c = semear(['ana'], ['rui']);
    comCargo('contract.view', 'tenant.view');
    assert.match(tudo(documento(c)), /NIF 345 678 901/);
  });
  test('uma vista só de leitura não gera o ficheiro', async () => {
    semear(['ana'], ['rui']);
    let gerou = 0; app.downloadBytes = () => { gerou++; }; app.soLeituraSemFicheiro = () => true;
    janelasFalsas(app, 'toast');
    app.acordoJanela('C1');
    await app.acordoDescarregar();
    assert.equal(gerou, 0);
  });
});

describe('KAN-578: a folha', () => {
  test('diz para que serve o papel e o que se faz nas Finanças, e só pergunta o que a app não sabe', () => {
    const h = app.acordoCorpo(semear(['ana'], ['rui']), '2027-01-31');
    assert.match(h, /Não se entrega nas Finanças: o senhorio comunica o fim do contrato no Portal das Finanças, até ao fim do mês seguinte àquele em que acabou\./);
    assert.match(h, /id="ac_dia" type="date" value="2027-01-31" min="2025-02-01"/);
    assert.match(h, /<label>Devolução da caução</); assert.doesNotMatch(h, /Caução de/, 'o valor não vai no título');
    assert.match(h, /id="ac_caucaoValor"[^>]*value="1800"/, 'vem escrito no campo');
    assert.match(h, /id="ac_caucao" value=""/); assert.match(h, /id="ac_contas" value=""/); assert.match(h, /id="ac_entrega" value="fim"/, 'a entrega nunca fica por dizer');
    assert.match(h, /se há caução ou contas a acertar, a lei pede-o por escrito\./);
    assert.match(h, /É uma minuta genérica: lê-a com atenção antes de assinar\./, 'a frase do contrato em PDF');
    assert.doesNotMatch(app.acordoCorpo(semear(['ana'], ['rui'], { deposit: 0 }), ''), /ac_caucao/, 'sem caução não se pergunta');
  });
  test('o cônjuge: vem ligado com um inquilino casado, pergunta-se sem o estado civil, e não se pergunta aos outros nem fora da habitação permanente', () => {
    const pergunta = (inq, fisco) => JSON.parse(JSON.stringify(app.acordoConjuge(semear(['ana'], inq, { fisco: fisco || {} }))));
    igual(pergunta(['rui']), { pergunta: true, ligado: true });
    igual(pergunta(['rui', 'joana']), { pergunta: true, ligado: false });
    igual(pergunta(['joana']), { pergunta: false, ligado: false });
    igual(pergunta(['bruno']), { pergunta: true, ligado: false });
    igual(pergunta(['rui'], { finalidade: 'nh' }), { pergunta: false, ligado: false });
  });
  test('diz o que falta nas fichas e fica de fora', () => {
    PESSOAS.semNif = { id: 'semNif', name: 'Inês Falcão', cc: '123456789ZZ1' };
    assert.match(app.acordoCorpo(semear(['ana'], ['semNif']), ''), /Fica de fora o que não está nas fichas: Inês Falcão sem NIF e morada fiscal\./);
  });
  test('o dia vem do fim já escrito no contrato, e nunca do fim do prazo', () => {
    assert.equal(app.acordoDia(semear(['ana'], ['rui'])), '');
    assert.equal(app.acordoDia(semear(['ana'], ['rui'], { fisco: { cessacao: { data: '2027-03-31', motivo: '' } } })), '2027-03-31');
    assert.equal(app.acordoDia(semear(['ana'], ['rui'], { active: false, end: '2026-06-30' })), '2026-06-30');
  });
  test('um dia antes do início e uma devolução acima da caução dizem-se no campo; em branco passa', () => {
    const c = semear(['ana'], ['rui']), erro = (r) => { const e = app.acordoErro(c, Object.assign({}, NADA, r)); return e && e.id; };
    assert.equal(erro({}), null);
    assert.equal(erro({ dia: '2025-01-31' }), 'ac_dia');
    assert.equal(erro({ entrega: 'outro', entregaDia: '2025-01-31' }), 'ac_entregaDia');
    assert.equal(erro({ caucao: 'devolvida', caucaoValor: 1800.5 }), 'ac_caucaoValor');
    assert.equal(erro({ caucao: 'devolvida', caucaoValor: 0 }), 'ac_caucaoValor');
    assert.equal(erro({ caucao: 'devolvida' }), null);
    assert.equal(erro({ contas: 'divida', contasValor: 0 }), 'ac_contasValor');
  });
  test('descarrega o PDF com o que se respondeu, e o nome do ficheiro diz o imóvel', async () => {
    semear(['ana'], ['rui']);
    const abertas = janelasFalsas(app, 'toast'), el = elementos(app);
    app.pdfLetras = async () => {};
    let saiu = null; app.downloadBytes = (nome, mime, b) => { saiu = { nome, b }; };
    app.acordoJanela('C1', '2027-01-31');
    assert.equal(abertas[0].t, 'Acordo para acabar o contrato');
    el.ac_dia.value = '2027-01-31'; el.ac_entrega.value = 'fim'; el.ac_contas.value = 'divida'; el.ac_fiadores.value = 'Maria Reis, João Reis';
    await app.acordoDescarregar();
    assert.equal(saiu.nome, 'acordo-t2-arroios-2026-12-31.pdf');
    assert.ok(saiu.b.includes('31\xa0de\xa0janeiro\xa0de\xa02027') && saiu.b.includes('(Maria Reis) Tj') && saiu.b.includes('(Jo\xe3o Reis) Tj') && saiu.b.includes('ENTREGA DA CASA'));
    assert.equal(app.modalStack.length, 0, 'a folha fecha-se');
  });
  test('sem a morada do imóvel não sai, e diz porquê', async () => {
    semear(['ana'], ['rui'], {}, { street: '', doorNumber: '', postalCode: '', locality: '', address: '' });
    janelasFalsas(app); let disse = '', gerou = 0; app.toast = (t) => { disse = t; }; app.downloadBytes = () => { gerou++; };
    app.acordoJanela('C1');
    await app.acordoDescarregar();
    assert.equal(disse, 'Falta a morada do imóvel.'); assert.equal(gerou, 0); assert.equal(app.modalStack.length, 1);
  });
});

describe('KAN-578: onde se abre', () => {
  const ITEM = /Acordo para acabar em PDF/;
  /* O menu ⋯ da ficha do contrato, em HTML. */
  function menuDaFicha() { let m = ''; app.abrirFicha = (o) => { m = o.menu(); }; app.ctView('C1'); return m; }
  test('no menu da ficha de um contrato em vigor, com o fim marcado ou terminado', () => {
    for (const ct of [{}, { end: '' }, { fisco: { cessacao: { data: '2027-03-31', motivo: '02' } } }, { active: false, fisco: { cessacao: { data: '2026-11-30', motivo: '01' } } }]) {
      semear(['ana'], ['rui'], ct);
      assert.match(menuDaFicha(), ITEM, JSON.stringify(ct));
    }
  });
  test('também a quem só vê o contrato, como o contrato em PDF', () => {
    semear(['ana'], ['rui']); comCargo('contract.view', 'tenant.view');
    const m = menuDaFicha();
    assert.match(m, ITEM); assert.doesNotMatch(m, /Terminar contrato/);
  });
  test('não num que ainda não começou, num que acabou no fim do prazo, num direito de habitação duradoura, nem fora de Portugal', () => {
    for (const [ct, casa] of [[{ start: '2027-02-01' }], [{ start: '2027-02-01', active: false }], [{ active: false, end: '2026-11-30', fisco: { cessacao: { data: '2026-11-30', motivo: '03' } } }], [{ fisco: { finalidade: 'dhd' } }], [{}, { pais: 'França' }]]) {
      semear(['ana'], ['rui'], ct, casa);
      assert.doesNotMatch(menuDaFicha(), ITEM, JSON.stringify([ct, casa]));
    }
  });
  test('na folha do «Terminar», quando acaba antes do prazo; acompanha o dia e o motivo', () => {
    const c = semear(['ana'], ['rui'], { fisco: { estado: 'declarado' } });
    const abertas = janelasFalsas(app, 'toast'), el = elementos(app);
    app.endContract('C1');
    assert.match(abertas[0].b, /<div id="c_cesAcordo"><div class="form">\s*<div class="hint">É por acordo entre senhorio e inquilino\?/);
    const mexe = (dia, motivo) => { el.c_cesData.value = dia; el.c_cesMot.value = motivo; app.ctCessacaoNota(); return !el.c_cesAcordo.hidden; };
    assert.equal(mexe('2026-12-31', '02'), true);
    assert.equal(mexe('2026-12-31', '03'), false, 'com o motivo do fim do prazo não houve acordo');
    assert.equal(mexe('2028-01-31', ''), false, 'no último dia do prazo o contrato acaba sozinho');
    assert.equal(app.acordoNoTerminar(Object.assign({}, c, { end: '' }), '2026-12-31', ''), true, 'sem prazo, só por acordo ou por aviso');
  });
  test('«Fazer o acordo em PDF» abre a folha com o dia que está escrito na do «Terminar»', () => {
    semear(['ana'], ['rui']);
    const abertas = janelasFalsas(app, 'toast'), el = elementos(app);
    app.endContract('C1'); el.c_cesData.value = '2026-12-15';
    app.acordoDoTerminar();
    assert.equal(abertas.length, 2);
    assert.match(abertas[1].b, /id="ac_dia" type="date" value="2026-12-15"/);
  });
});
