// O acordo para acabar o contrato, em PDF (web/app/acordo.js): o texto do
// documento e do auto de restituição, com um e com vários de cada lado, com e
// sem caução, fiador e cônjuge, com a casa por entregar e com dados em falta; o que a folha pergunta; onde a ação aparece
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

/* As respostas com que a folha abre, com as contas pagas, a caução toda e a
   casa entregue no dia em que se assina. */
const BASE = { dia: '2026-12-31', entrega: 'fim', entregaDia: '', vistoria: 'mao', anomalias: '', contas: 'saldadas', contasDia: '', contasValor: null, fiadores: [],
  caucao: 'entrega', caucaoDia: '', caucaoValor: 1800, local: 'Lisboa', assinaDia: '2026-12-31', conjuge: false };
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
const documento = (c, r) => JSON.parse(JSON.stringify(app.acordoDocumento(c, Object.assign({}, BASE, r))).replace(/[\u00a0\u202f]/g, ' '));
/* Tudo o que o documento diz, num texto só, com os espaços normais. */
const tudo = (d) => [d.titulo, d.imovel.nome, d.imovel.morada, ...d.partes.map((x) => x.texto), d.preambulo, ...d.contrato.map((x) => x.campo + ': ' + x.valor),
  ...d.clausulas.map((x) => x.titulo + '. ' + x.texto), ...d.assinaturas.map((x) => x.nome + ' (' + x.papel + ')'), auto(d)].join('\n');
/* O auto de restituição de um documento, num texto só. */
const auto = (d) => [d.auto.titulo, ...d.auto.paragrafos.map((x) => x.texto || '[' + x.linhas + ' linhas]'), d.auto.fecho].join('\n');
/* O texto da cláusula com este título. */
const clausula = (d, titulo) => (d.clausulas.find((x) => titulo.test(x.titulo)) || { texto: '' }).texto;
const LINHA = '____ de ________________ de ________';
// uma conta de colaborador, com as permissões dadas
const comCargo = (...perms) => { app.window.CW = { cargos: { P1: { dono: false, nome: 'Cargo', perms } } }; };

describe('KAN-578: o texto do acordo', () => {
  test('tem o que o exemplo do Martinho tem, pela mesma ordem', () => {
    const d = documento(semear(['ana', 'bruno'], ['rui', 'joana'], { keys: [{ id: 'k', name: 'Chave de casa', qty: 2 }, { id: 'l', name: 'Chave do correio', qty: 1 }], inventory: [{ id: 'i', name: 'Mesa', qty: 1 }], fisco: { celebracao: '2025-01-20' } }), { vistoria: 'sem', caucaoValor: 900 }), t = tudo(d);
    igual(d.clausulas.map((x) => x.titulo), ['CESSAÇÃO DO CONTRATO', 'VISTORIA, RESTITUIÇÃO DO IMÓVEL E ENTREGA DE CHAVES', 'RENDAS E OUTROS ENCARGOS', 'CAUÇÃO E ACERTO FINAL', 'QUITAÇÃO RECÍPROCA', 'FORMALIZAÇÃO']);
    assert.match(d.preambulo, /^As partes, de livre vontade e por mútuo acordo, nos termos do artigo 1082\.º do Código Civil, .* celebrado em 20 de janeiro de 2025, com início em 1 de fevereiro de 2025, relativo ao imóvel sito em Rua B/);
    for (const x of [/cessa definitivamente, por mútuo acordo, com efeitos em 31 de dezembro de 2026, sem necessidade de pré-aviso e sem serem devidas rendas relativas a períodos posteriores/,
      /vistoria conjunta do imóvel e dos bens e equipamentos constantes do inventário do contrato/, /a totalidade das chaves, conforme o auto de entrega inicial: chave de casa \(2\) e chave do correio \(1\)/,
      /todas as rendas devidas até 31 de dezembro de 2026 se encontram integralmente pagas/, /caução de 1 800,00 € \(mil e oitocentos euros\), equivalente a duas rendas/,
      /restituem aos Inquilinos 900,00 € \(novecentos euros\), correspondentes a metade da caução, na data da entrega das chaves; os restantes 900,00 € ficam definitivamente na posse dos Senhorios, a título de acerto final/,
      /não como reconhecimento de danos ou dívidas/, /dão-se reciprocamente quitação/, /direitos que legalmente não possam ser renunciados/,
      /celebrado em Lisboa, em 31 de dezembro de 2026, em dois exemplares originais .* ambos assinados pelos quatro intervenientes/]) assert.match(t, x);
    assert.equal(d.auto.titulo, 'Auto de restituição e confirmação de execução');
    for (const x of [/foi realizada vistoria conjunta .* não tendo sido detetadas anomalias/, /restituído aos Senhorios livre de pessoas e bens próprios dos Inquilinos, .* sem reservas/, /declaram ter recebido dos Inquilinos a totalidade das chaves/,
      /declaram ter recebido dos Senhorios a quantia de 900,00 €/, /o acerto final previsto no presente acordo fica integralmente cumprido/]) assert.match(auto(d), x);
    assert.equal(d.auto.juntos, true, 'entrega-se no dia em que se assina: uma assinatura só');
    igual(d.assinaturas.map((x) => x.papel), ['Senhoria', 'Senhorio', 'Inquilino', 'Inquilina']);
  });

  test('um de cada lado: no singular e no género de cada um, com os dados das fichas', () => {
    const t = tudo(documento(semear(['ana'], ['rui'])));
    assert.match(t, /SENHORIA — ANA SIMÕES, .*NIF 123 456 789, residente em Rua A, 1, 1000-001 Lisboa, doravante designada por Senhoria\./);
    assert.match(t, /INQUILINO — RUI GONÇALVES, casado, .*NIF 345 678 901/);
    assert.match(t, /Fim do prazo: 31 de janeiro de 2028\nArtigo da matriz: 4651/);
    assert.match(t, /o Inquilino restitui o imóvel livre de pessoas e bens próprios e entrega à Senhoria a totalidade das chaves entregues no início do arrendamento\./);
    assert.match(t, /A Senhoria restitui ao Inquilino a totalidade da caução, na data da entrega das chaves\./);
  });

  test('a casa entrega-se depois de assinar: o auto vai à parte, com as assinaturas dele, e não dá por feito nada do que falta', () => {
    const c = semear(['ana'], ['joana']);
    for (const vistoria of ['mao', 'sem', 'com']) {
      const d = documento(c, { dia: '2027-01-31', vistoria, anomalias: 'Vidro partido' });
      assert.equal(d.auto.juntos, false);
      igual(d.auto.assinaturas, [{ nome: 'Ana Simões', papel: 'Senhoria' }, { nome: 'Joana Pereira', papel: 'Inquilina' }]);
      assert.match(d.auto.fecho, /Feito em Lisboa, em 31 de janeiro de 2027/);
      assert.match(auto(d), /com o resultado aqui assinalado:\n\[ {4}\] sem anomalias/, 'a vistoria ainda não se fez: ' + vistoria);
      assert.doesNotMatch(tudo(d), /sem reservas|Vidro partido/);
      assert.match(clausula(d, /QUITAÇÃO/), /^Confirmados o pagamento das rendas e dos outros encargos relativos ao período até à cessação do contrato, a entrega .* sem prejuízo das situações assinaladas no auto de restituição e de direitos/);
      assert.match(clausula(d, /RENDAS/), /rendas vencidas até à data da assinatura deste acordo .* que se vencerem depois da assinatura deste acordo pagam-se nos termos do contrato\./);
      assert.doesNotMatch(auto(d), /integralmente cumprido/);
      assert.match(auto(d), /Este auto não dá quitação das rendas e dos outros encargos .*: o pagamento prova-se pelo respetivo recibo\./);
    }
  });

  test('com contas por pagar, o auto nunca diz que está tudo cumprido, mesmo com o prazo antes da entrega', () => {
    const c = semear(['ana'], ['rui']);
    for (const r of [{}, { dia: '2027-01-31', contasDia: '2027-01-15' }, { dia: '' }, { entrega: 'entregue', entregaDia: '2026-12-30', contasDia: '2026-12-31' }]) {
      const d = documento(c, Object.assign({ contas: 'divida', contasValor: 900.5 }, r));
      assert.doesNotMatch(auto(d), /cumprido\./, JSON.stringify(r));
      assert.match(auto(d), /Este auto não dá quitação do valor em dívida/);
      assert.match(clausula(d, /RENDAS/), /o Inquilino deve à Senhoria 900,50 € \(novecentos euros e cinquenta cêntimos\) de rendas e outros encargos/);
      assert.match(clausula(d, /QUITAÇÃO/), /^Confirmados o pagamento do valor em dívida/);
    }
    assert.match(auto(documento(c, { dia: '', entrega: 'entregue', entregaDia: '2026-12-30' })), /não dá quitação das rendas/, 'sem o dia do fim, ainda pode haver rendas por vencer');
  });

  test('a caução: a devolver noutro dia fica por cumprir, com o valor; já devolvida diz o dia; em branco fica a linha; sem caução no contrato, nada', () => {
    const c = semear(['bruno'], ['joana']);
    let d = documento(c, { caucao: 'devolver', caucaoDia: '2027-01-20', caucaoValor: 1250.5 });
    assert.match(clausula(d, /CAUÇÃO/), /o Senhorio restitui à Inquilina 1 250,50 € \(mil duzentos e cinquenta euros e cinquenta cêntimos\), correspondentes a parte da caução, até ao dia 20 de janeiro de 2027; os restantes 549,50 € ficam/);
    assert.match(clausula(d, /CAUÇÃO/), /Com a efetiva restituição do valor a devolver, ambas/);
    assert.match(auto(d), /Fica por cumprir, nos termos do presente acordo, a restituição de 1 250,50 € da caução\./);
    assert.doesNotMatch(auto(d), /integralmente cumprido|ter recebido do Senhorio/);
    assert.match(clausula(d, /RENDAS/), /não existem outras dívidas .*, sem prejuízo do que este acordo prevê quanto à caução/);
    d = documento(c, { caucao: 'devolvida', caucaoDia: '2026-12-30' });
    assert.match(clausula(d, /CAUÇÃO/), /O Senhorio restituiu à Inquilina a totalidade da caução, no dia 30 de dezembro de 2026\. Com essa restituição/);
    assert.doesNotMatch(clausula(d, /RENDAS/), /quanto à caução/, 'já está devolvida');
    d = documento(c, { caucaoValor: null });
    assert.match(clausula(d, /CAUÇÃO/), /restitui à Inquilina _+ €, na data da entrega das chaves; o que restar da caução fica/);
    d = documento(c, { caucaoValor: 0, contas: 'divida', contasValor: 200 });
    assert.match(clausula(d, /CAUÇÃO/), /a caução não se restitui: fica definitivamente, na totalidade, na posse do Senhorio/);
    assert.match(clausula(d, /CAUÇÃO/), /O valor em dívida que consta deste acordo já tem em conta este acerto e é devido por inteiro\.$/);
    assert.doesNotMatch(tudo(documento(semear(['bruno'], ['joana'], { deposit: 0 }))), /caução/i);
  });

  test('a vistoria com danos leva-os ao auto e ressalva-os na quitação; sem os escrever, ficam as linhas', () => {
    const c = semear(['ana'], ['rui']), d = documento(c, { vistoria: 'com', anomalias: 'Risco no chão\nVidro partido.' });
    assert.match(auto(d), /tendo sido assinaladas as seguintes situações: Risco no chão; Vidro partido\./);
    for (const x of [/RENDAS/, /QUITAÇÃO/]) assert.match(clausula(d, x), /das situações assinaladas no auto de restituição/);
    assert.match(auto(documento(c, { vistoria: 'com' })), /as seguintes situações:\n\[3 linhas\]/);
    assert.doesNotMatch(tudo(documento(c, { vistoria: 'sem' })), /situações assinaladas/);
  });

  test('uma casa entregue antes de assinar diz-se no passado, mesmo sem escolher «Já foi entregue»', () => {
    const c = semear(['ana'], ['rui']);
    for (const r of [{ entrega: 'entregue', entregaDia: '2026-12-20' }, { dia: '2026-12-20' }]) {
      const d = documento(c, r);
      assert.match(clausula(d, /VISTORIA/), /O Inquilino restituiu o imóvel no dia 20 de dezembro de 2026.* e entregou à Senhoria/);
      assert.match(clausula(d, /CAUÇÃO/), /A Senhoria restituiu ao Inquilino/);
      assert.equal(d.auto.juntos, true);
    }
  });

  test('o cônjuge só assina quando se escolhe, e diz de quem é', () => {
    const c = semear(['ana'], ['rui']);
    assert.doesNotMatch(tudo(documento(c)), /cônjuge/i);
    const d = documento(c, { conjuge: true });
    assert.match(tudo(d), /O cônjuge do Inquilino, que também assina, consente nesta revogação \(Código Civil, artigo 1682\.º-B, alínea b\)\)\./);
    assert.equal(d.assinaturas[2].papel, 'Cônjuge do Inquilino: consente nesta revogação');
    assert.match(d.assinaturas[2].nome, /^Nome: _+$/, 'o nome do cônjuge escreve-se à mão');
    assert.match(tudo(documento(semear(['ana'], ['rui', 'joana']), { conjuge: true })), /O cônjuge de Rui Gonçalves, que também assina/, 'de dois, só um é casado');
    assert.match(tudo(documento(semear(['ana'], ['rui', 'bruno']), { conjuge: true })), /O cônjuge de _+, que também assina/, 'sem se saber de qual, escreve-se à mão');
  });

  test('o fiador só aparece a garantir uma dívida que o acordo deixa por pagar', () => {
    const c = semear(['ana'], ['rui']), fiadores = ['Maria Reis', 'João Reis'];
    assert.doesNotMatch(tudo(documento(c, { fiadores })), /fiança|Reis/);
    const d = documento(c, { contas: 'divida', contasValor: 900, contasDia: '2027-03-31', fiadores });
    assert.match(tudo(d), /até ao dia 31 de março de 2027\. Maria Reis e João Reis, que também assinam, prestam fiança ao pagamento do valor em dívida, e respondem por ele se o Inquilino não o pagar\./);
    igual(d.assinaturas.slice(2), fiadores.map((nome) => ({ nome, papel: 'Presta fiança ao pagamento da dívida' })));
  });

  test('nada no documento fala do IRS nem de reduções', () => {
    assert.doesNotMatch(tudo(documento(semear(['ana'], ['rui']), { conjuge: true })), /IRS|redução|taxa/i);
  });

  test('o que não se sabe fica com uma linha para escrever à mão, e nunca «undefined»', () => {
    PESSOAS.nu = { id: 'nu', name: 'Inês Falcão', nationality: '' };
    const c = semear(['nu'], ['nu'], { start: '', end: '' }, { street: '', doorNumber: '', postalCode: '', locality: '', matrix: '', address: 'Rua sem número, Évora' });
    const t = tudo(documento(c, { dia: '', assinaDia: '', local: '', contas: 'divida', caucao: 'devolver', caucaoValor: null }));
    assert.ok(t.includes('com início em ' + LINHA) && !t.includes('Fim do prazo'));
    assert.ok(t.includes('com efeitos em ' + LINHA + ', sem necessidade'));
    assert.ok(t.includes('No dia ' + LINHA + ', data da cessação, as partes procedem'));
    assert.ok(t.includes('o Senhorio restitui ao Inquilino ______________ €, até ao dia ' + LINHA + ';'));
    assert.ok(t.includes('o Inquilino deve ao Senhorio ______________ € de rendas e outros encargos'));
    assert.match(t, /celebrado em _+, em ____ de/);
    assert.doesNotMatch(t, /undefined|null|NaN|NIF|residente/);
  });

  test('num quarto, entrega-se o quarto, e não a casa', () => {
    const d = documento(semear(['ana'], ['joana'], { roomId: 'Q1' }, { rooms: [{ id: 'Q1', name: 'Quarto azul' }] }));
    assert.equal(d.imovel.nome, 'T2 Arroios · Quarto azul');
    assert.match(d.preambulo, /relativo ao quarto «Quarto azul» do imóvel sito em/);
    assert.match(clausula(d, /RESTITUIÇÃO DO QUARTO/), /restitui o quarto arrendado livre de pessoas/);
    assert.match(auto(d), /O quarto arrendado foi restituído/);
    assert.doesNotMatch(d.clausulas.map((x) => x.texto).join(' ') + auto(d), /o imóvel livre|O imóvel foi/);
  });

  test('o PDF escreve-se inteiro, as assinaturas nunca ficam sozinhas, e o auto de outro dia tem a página e as assinaturas dele', () => {
    const c = semear(['ana', 'bruno'], ['rui', 'joana']);
    const paginas = (b) => b.split('stream\n').filter((s) => s.includes(' Tj'));
    for (const r of [{}, { entrega: 'entregue', entregaDia: '2026-12-30', contas: 'divida', fiadores: ['Maria Reis'] }, { dia: '2027-01-31', conjuge: true }, { dia: '2027-01-31', contas: 'divida', fiadores: ['Maria Reis', 'João Reis'], conjuge: true }]) {
      const b = app.acordoPdf(app.acordoDocumento(c, Object.assign({}, BASE, r))), juntos = r.dia !== '2027-01-31';
      assert.ok(b.startsWith('%PDF-1.4') && b.endsWith('%%EOF'));
      assert.ok(b.split('/Type /Page ').length - 1 <= 4, 'não passa de quatro páginas');
      const pag = paginas(b).filter((s) => /\(ASSINATURAS\) Tj/.test(s));
      assert.equal(pag.length, 1);
      assert.match(pag[0].split('(ASSINATURAS) Tj')[0], juntos ? / Tj/ : /CL\xc1USULA/, 'o texto que as antecede está na página delas');
      assert.ok(pag[0].includes('(Joana Pereira) Tj') && pag[0].includes('(Ana Sim\xf5es) Tj'), 'e assinam todos nela');
      const doAuto = paginas(b).filter((s) => s.includes('(ASSINATURAS DO AUTO) Tj'));
      assert.equal(doAuto.length, juntos ? 0 : 1);
      if (!juntos) assert.ok(doAuto[0] !== pag[0] && doAuto[0].includes('(Joana Pereira) Tj') && !doAuto[0].includes('Maria Reis'));
    }
  });
});

describe('KAN-578: quem não pode ver os dados não os lê no papel', () => {
  test('sem ver as fichas dos inquilinos, vai só o nome deles, e a folha di-lo', () => {
    const c = semear(['ana'], ['rui']);
    comCargo('contract.view');
    const t = tudo(documento(c, { dia: '2027-01-31' }));
    assert.match(t, /INQUILINO — RUI GONÇALVES, doravante designado por Inquilino\./);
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
    assert.match(h, /id="ac_dia" type="date" data-change="acordoMudou\(\)" value="2027-01-31" min="2025-02-01"/);
    assert.match(h, /<label>Devolução da caução</); assert.doesNotMatch(h, /Caução de/, 'o valor não vai no título');
    assert.match(h, /id="ac_caucaoValor"[^>]*value="1800"/, 'vem escrito no campo');
    assert.match(h, /id="ac_caucao" value="entrega"/); assert.match(h, /id="ac_entrega" value="fim"/); assert.match(h, /id="ac_vistoria" value="mao"/);
    assert.match(h, /Rendas e despesas <span class="req">\*<\/span>/); assert.match(h, /id="ac_contas" value=""/, 'se está tudo pago, só quem assina o pode dizer');
    assert.match(h, /id="ac_local"[^>]*value="Lisboa"/); assert.match(h, /id="ac_assinaDia"[^>]*value="2026-12-31"/);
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
  test('a vistoria só se pergunta quando a casa se entrega até ao dia da assinatura', () => {
    const c = semear(['ana'], ['rui']), escondido = (h, id) => new RegExp('id="' + id + '"[^>]* hidden>').test(h);
    for (const [dia, pergunta] of [['2026-12-31', true], ['2026-12-20', true], ['2027-01-31', false], ['', false]]) {
      const h = app.acordoCorpo(c, dia);
      assert.equal(escondido(h, 'ac_vistoriaSel'), !pergunta, dia); assert.equal(escondido(h, 'ac_vistoriaDepois'), pergunta, dia);
    }
    const el = elementos(app);
    janelasFalsas(app, 'toast'); app.acordoJanela('C1', '2026-12-31');
    const mexe = (v) => { for (const [id, x] of Object.entries(v)) el[id].value = x; app.acordoMudou(); return [!el.ac_vistoriaSel.hidden, !el.ac_vistoriaBox.hidden]; };
    igual(mexe({ ac_dia: '2026-12-31', ac_assinaDia: '2026-12-31', ac_entrega: 'fim', ac_vistoria: 'com' }), [true, true]);
    igual(mexe({ ac_entrega: 'outro', ac_entregaDia: '2027-01-10' }), [false, false]);
    igual(mexe({ ac_assinaDia: '2027-01-10' }), [true, true]);
  });
  test('o que está mal diz-se no campo; em branco passa, menos as contas', () => {
    const c = semear(['ana'], ['rui']), erro = (r) => { const e = app.acordoErro(c, Object.assign({}, BASE, r)); return e && e.id; };
    assert.equal(erro({}), null);
    assert.equal(erro({ contas: '' }), 'ac_contas');
    assert.equal(erro({ dia: '2025-01-31' }), 'ac_dia');
    assert.equal(erro({ entrega: 'outro', entregaDia: '2025-01-31' }), 'ac_entregaDia');
    assert.equal(erro({ caucaoValor: 1800.5 }), 'ac_caucaoValor');
    assert.equal(erro({ caucaoValor: -1 }), 'ac_caucaoValor'); assert.equal(erro({ caucaoValor: NaN }), 'ac_caucaoValor');
    assert.equal(erro({ caucaoValor: 0 }), null, 'zero é não devolver nada');
    assert.equal(erro({ dia: '', caucaoValor: null, caucao: 'devolver', local: '', assinaDia: '', contas: 'divida' }), null);
    assert.equal(erro({ contas: 'divida', contasValor: 0 }), 'ac_contasValor');
  });
  test('nada se dá por feito depois do dia em que se assina, nem se promete para antes dele', () => {
    const c = semear(['ana'], ['rui']), erro = (r) => { const e = app.acordoErro(c, Object.assign({}, BASE, r)); return e && e.id; };
    assert.equal(erro({ entrega: 'entregue', entregaDia: '2027-01-02' }), 'ac_entregaDia');
    assert.equal(erro({ entrega: 'entregue', entregaDia: '2026-12-31' }), null);
    assert.equal(erro({ caucao: 'devolvida', caucaoDia: '2027-01-02' }), 'ac_caucaoDia');
    assert.equal(erro({ caucao: 'devolver', caucaoDia: '2026-12-30' }), 'ac_caucaoDia');
    assert.equal(erro({ contas: 'divida', contasDia: '2026-12-30' }), 'ac_contasDia');
    assert.equal(erro({ contas: 'divida', contasDia: '2026-12-30', assinaDia: '' }), null, 'sem o dia em que se assina, não se sabe');
  });
  test('descarrega o PDF com o que se respondeu, e o nome do ficheiro diz o imóvel', async () => {
    semear(['ana'], ['rui']);
    const abertas = janelasFalsas(app, 'toast'), el = elementos(app);
    app.pdfLetras = async () => {};
    let saiu = null; app.downloadBytes = (nome, mime, b) => { saiu = { nome, b }; };
    app.acordoJanela('C1', '2027-01-31');
    assert.equal(abertas[0].t, 'Acordo para acabar o contrato');
    el.ac_dia.value = '2027-01-31'; el.ac_entrega.value = 'fim'; el.ac_contas.value = 'divida'; el.ac_fiadores.value = 'Maria Reis, João Reis';
    el.ac_contas.value = '';
    await app.acordoDescarregar();
    assert.equal(saiu, null, 'sem dizer como ficam as contas, não sai');
    el.ac_contas.value = 'divida';
    await app.acordoDescarregar();
    assert.equal(saiu.nome, 'acordo-t2-arroios-2026-12-31.pdf');
    assert.ok(saiu.b.includes('31\xa0de\xa0janeiro\xa0de\xa02027') && saiu.b.includes('(Maria Reis) Tj') && saiu.b.includes('(Jo\xe3o Reis) Tj') && saiu.b.includes('ENTREGA DE CHAVES'));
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
    assert.match(abertas[1].b, /id="ac_dia" type="date" data-change="acordoMudou\(\)" value="2026-12-15"/);
  });
});
