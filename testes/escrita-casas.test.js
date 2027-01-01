// A escrita dos imóveis, dos contratos, das pessoas, das visitas, dos prazos
// e das notificações: uma só maneira de dizer cada coisa, lida como a app a
// mostra — as aspas, os nomes, as siglas por extenso, os verbos e os
// caminhos (a auditoria de textos de 2026-12-10).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, limpar, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const HOJE = '2026-12-10';
const app = carregarTudo({ hoje: HOJE });
afterEach(() => repor(app));

/* o texto que se lê num HTML: sem etiquetas, com os espaços normais */
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/* Uma base com o imóvel P1, o inquilino T1 e o contrato C1, e o que pinta e
   grava calado. Os avisos ficam em app.__avisos e as perguntas em app.__perguntas.
   Recebe: ct — os campos do contrato que mudam; casa — os do imóvel.
   Devolve: o contrato que ficou na base. */
function monta(ct, casa) {
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui Alves' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana Rodrigues' })];
  app.db.properties = [app.normProp(Object.assign({ id: 'P1', name: 'T1 Graça', ownerIds: ['O1'], use: 'investimento' }, casa))];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', propertyId: 'P1', tenantIds: ['T1'], rent: 800, active: true, start: '2026-01-01', end: '2027-12-31' }, ct))];
  app.__avisos = [];
  app.__perguntas = [];
  ['render', 'save'].forEach((n) => { app[n] = () => {}; });
  app.toast = (m) => { app.__avisos.push(m); };
  app.confirmModal = (t, h) => { app.__perguntas.push(lido(h)); };
  return app.db.contracts[0];
}

describe('KAN-287: a app cita sempre com «…»', () => {
  test('ao apagar um imóvel e um inquilino', () => {
    monta();
    app.delProp('P1');
    app.delPerson('tenant', 'T1');
    assert.match(app.__perguntas[0], /^Apagar «T1 Graça», o seu contrato e todos os movimentos associados\?/);
    assert.match(app.__perguntas[1], /^Apagar «Ana Rodrigues»\?/);
  });

  test('um ficheiro grande de mais', async () => {
    monta();
    await app.takeFiles({ files: [{ name: 'foto.jpg', size: 26 * 1024 * 1024, type: 'image/jpeg' }], value: '' });
    assert.deepEqual(app.__avisos, ['«foto.jpg» é demasiado grande (máx. 25 MB).']);
  });
});

describe('KAN-326: um contrato a correr está «em vigor»', () => {
  test('um contrato terminado retoma-se: o menu, a pergunta e o aviso', () => {
    const c = monta({ active: false });
    let fazer = null;
    app.confirmModal = (t, h, ok) => { app.__perguntas.push(t, lido(h)); fazer = ok; };
    assert.deepEqual(Array.from(app.ctTerminarOuReativar(c), (x) => x.label), ['Retomar contrato']);
    app.reactivateContract('C1');
    assert.equal(app.__perguntas[0], 'Retomar contrato');
    assert.match(app.__perguntas[1], /^Retomar o contrato de Ana Rodrigues\? Volta a contar para as rendas e projeções/);
    fazer();
    assert.deepEqual(app.__avisos, ['Contrato retomado.']);
    assert.equal(app.contract('C1').active, true);
  });

  test('o filtro dos inquilinos diz «Com contrato em vigor»', () => {
    monta();
    const h = app.vTenants();
    assert.match(h, /Com contrato em vigor/);
    assert.doesNotMatch(h, /contrato ativo/);
  });
});

describe('KAN-327: a entidade são «as Finanças»', () => {
  test('na ficha do contrato, no formulário e na lista', () => {
    monta({ fisco: { estado: 'naoDeclarado' } });
    const t = lido(app.ctFicha('C1'));
    assert.match(t, /Finanças Não declarado/);
    assert.match(t, /Fica fora do resumo do Anexo F e dos prazos das Finanças\./);
    assert.doesNotMatch(t, /\bAT\b/);
    monta({ fisco: { estado: 'declarado', finalidade: 'hp' } });
    app.cForm = app.contract('C1');
    assert.match(lido(app.fiscoSect()), /N\.º do contrato nas Finanças \(opcional\)/);
    assert.doesNotMatch(lido(app.vContracts()), /\bAT\b/);
  });

  test('os prazos', () => {
    monta({ fisco: {} , start: '2026-11-15' });
    const p = app.prazosDe(HOJE).find((x) => x.tipo === 'modelo2');
    assert.match(p.titulo, /^Comunicar o contrato às Finanças \(Modelo 2\) — /);
  });
});

describe('KAN-412: uma sigla diz-se por extenso da primeira vez', () => {
  const IHRU = 'Instituto da Habitação e da Reabilitação Urbana (IHRU)';
  /* um contrato do Regime Simplificado de Arrendamento Acessível, por enviar */
  const acessivel = (mais) => monta({ start: '2026-10-01', end: '2029-09-30', fisco: Object.assign({ estado: 'declarado', numero: '1', finalidade: 'hp', isencao: 'rsaa', celebracao: '2026-09-20' }, mais) });

  test('a notificação do telemóvel diz primeiro o que fazer, e o nome do instituto por extenso', () => {
    acessivel();
    const l = Array.from(app.prazosLembretes()).filter((x) => /Enviar o contrato/.test(x.title));
    assert.ok(l.length, 'há notificação do envio');
    for (const x of l) {
      assert.match(x.title, /^(Prazo|Daqui a 7 dias): Enviar o contrato ao Instituto da Habitação e da Reabilitação Urbana \(IHRU\) — /);
      assert.doesNotMatch(x.title, /RSAA/);
    }
  });

  test('o prazo, a janela de o marcar e a ficha', () => {
    const c = acessivel();
    const p = app.prazosDe(HOJE).find((x) => x.tipo === 'rsaa');
    assert.ok(p.titulo.includes(IHRU));
    assert.doesNotMatch(p.sub, /IHRU|RSAA/, 'por baixo do nome, «o instituto»');
    assert.equal(app.ctTextoDoPrazo({ tipo: 'rsaa', dias: 20, alvo: '2027-01-15' }), 'Enviar o contrato para a isenção até 15/01');
    let janela = null;
    app.openModal = (t, h) => { janela = { t, h: lido(h) }; };
    app.pzIhruPergunta('C1');
    assert.equal(janela.t, 'Envio do contrato para a isenção');
    assert.ok(janela.h.includes('vão à plataforma do ' + IHRU + ' até 15/01/2027: só assim as rendas ficam isentas de IRS.'));
    c.fisco.ihru = '2026-12-01';
    assert.ok(lido(app.ctFicha('C1')).includes('Contrato enviado ao ' + IHRU + ', a 01/12/2026'));
  });

  test('o formulário do imóvel explica o VPT no rótulo, e só depois o usa', () => {
    monta();
    const t = lido(app.imvRegistaisCampos(app.prop('P1')));
    assert.match(t, /Valor patrimonial tributário \(VPT, €\)/);
    assert.ok(t.indexOf('Valor patrimonial tributário (VPT') < t.indexOf('O VPT serve para'));
    assert.match(t, /A afetação decide o adicional ao IMI \(AIMI\)/);
  });

  test('os selos dizem «Cartão de Cidadão»', () => {
    monta();
    assert.match(app.ctSeloDoCc('2026-12-20'), />Cartão de Cidadão caduca a 20\/12\/2026</);
    assert.match(app.ctSeloDoCc('2026-12-01'), />Cartão de Cidadão caducou a 01\/12\/2026</);
  });
});

describe('KAN-416: a página chama-se IRS', () => {
  test('o prazo do IRS e a ficha de um contrato mandam à página do IRS', () => {
    monta({ start: '2025-01-01', fisco: { estado: 'declarado', numero: '1', finalidade: 'hp' } });
    app.db.transactions = [app.normTx({ id: 'R1', kind: 'income', category: 'Rendas', amount: 800, date: '2025-03-05', propertyId: 'P1', contractId: 'C1' })];
    const p = app.prazosDe('2026-05-20').find((x) => x.tipo === 'irs');
    assert.match(p.sub, /A página do IRS tem as linhas dos quadros 4\.1 e 4\.2/);
    assert.doesNotMatch(p.sub, /Declaração/);
  });

  test('com o serviço desligado lê-se «IRS»; no catálogo continua «Declaração»', () => {
    assert.match(lido(app.servicoDesligadoHtml('fisco')), /^O serviço IRS está desligado nesta conta/);
    assert.equal(app.hintServicoDesligado('fisco'), 'O serviço IRS está desligado nesta conta.');
    assert.equal(app.hintServicoDesligado('credits'), 'O serviço Créditos está desligado nesta conta.');
    assert.equal(app.nomeDoServico('fisco'), 'Declaração');
  });
});

describe('KAN-393: a app não presume o género de quem lê', () => {
  test('o imóvel reabilitado e o subarrendamento', () => {
    monta();
    const p = app.normProp({ id: 'P2', name: 'Loja', use: 'investimento', reabilitacao: { tipo: 'aru', inicio: '2020-01-01', conclusao: '2021-01-01' } });
    assert.match(app.imvReabErro(p).msg, /^Indica a data de aquisição: o 6A só vale se o imóvel já era teu/);
    const t = lido(app.imvSubSect(app.prop('P1')));
    assert.match(t, /O imóvel não é meu: arrendo-o ao senhorio e subarrendo-o/);
    assert.doesNotMatch(t, /Não sou dono/);
  });
});

describe('KAN-324: adicionar e remover, nunca pôr e tirar', () => {
  test('os encargos que o inquilino paga', () => {
    const c = monta();
    const t = lido(app.ctEncargosCampos(c));
    assert.match(t, /Os que o contrato deixa a cargo do inquilino\./);
    assert.doesNotMatch(t, /põe|pôr|tirar/);
  });
});

describe('KAN-323: um registo novo é «adicionado»; ao editar, «guardado»', () => {
  test('o imóvel e a visita: a mesma função dá o aviso da ação que se fez', () => {
    monta();
    app.modalStack.length = 0;
    janelasFalsas(app, 'paintThumbs', 'buildNav', 'refreshDetail');
    ['perguntarPrestacoesEmFalta', 'collectProp', 'visColhe'].forEach((n) => { app[n] = () => {}; });
    app.avisoComVer = (m) => { app.__avisos.push(m); };
    app.propModal();
    app.pForm.name = 'T2 Faro';
    app.onSave();
    app.propModal('P1');
    app.onSave();
    app.visitModal();
    Object.assign(app.visForm, { nomes: 'Rita', propertyId: 'P1', date: '2026-12-12' });
    app.onSave();
    app.visitModal(app.db.visits[0].id);
    app.onSave();
    assert.deepEqual(app.__avisos, ['Imóvel adicionado.', 'Imóvel guardado.', 'Visita adicionada.', 'Visita guardada.']);
  });

  test('sem imóveis, pede-se que se adicione o primeiro', () => {
    monta();
    app.db.properties = [];
    app.ctModal(null);
    assert.deepEqual(app.__avisos.map(String), ['Adiciona primeiro um imóvel.']);
  });
});

describe('KAN-294: o caminho vai completo, com o grupo da barra', () => {
  test('o aumento por omissão de um contrato, e os nomes que o caminho cita', () => {
    monta();
    app.modalStack.length = 0;
    const abertas = janelasFalsas(app);
    app.ctModal('C1');
    assert.match(lido(abertas.at(-1).b), /\(o de Definições → Valores por omissão\)/);
    assert.equal(app.SUBPAGE.defaults.label, 'Valores por omissão');
    assert.equal(app.SUBPAGE.calendario.label, 'Calendário do telemóvel');
    assert.equal(app.TABS.find((t) => t.id === 'owners').label, 'Proprietários');
    assert.ok(Array.from(app.AREAS.casas.ids).includes('pessoas'));
  });
});

describe('KAN-308: a percentagem escreve-se sem espaço, como no resto da app', () => {
  test('o formulário do contrato', () => {
    monta();
    app.modalStack.length = 0;
    const abertas = janelasFalsas(app);
    app.ctModal('C1');
    const h = lido(abertas.at(-1).b);
    assert.match(h, /Aumento em branco: \d+(,\d+)?% ao ano nas projeções/);
    assert.doesNotMatch(h, /\d\s%/);
  });
});
