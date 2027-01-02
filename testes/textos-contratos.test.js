// O que se lê nos Contratos, nas Visitas e no contrato em PDF: os selos dizem
// o que tem de acontecer e a quem, as frases acabam, e cada aviso diz o que
// falta e como se resolve (a auditoria de textos de 2026-12-10).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor, igual } from './arnes.js';
import { camposComTipoErrado, fraseTipoErrado } from '../worker/src/lib/tipos-dos-campos.js';

const HOJE = '2026-12-10';
const app = carregarApp({ hoje: HOJE }), APP = app;
afterEach(() => repor(app));

/* o texto que se lê num HTML: sem etiquetas, com os espaços normais */
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/* Uma base com o imóvel P1, o inquilino T1 e o contrato C1, e o que pinta e
   grava calado. Os avisos ficam em app.__avisos.
   Recebe: ct — os campos do contrato que mudam; casa — os do imóvel; app
   (opcional) — outra app, com outro dia no relógio.
   Devolve: o contrato que ficou na base. */
function monta(ct, casa, app = APP) {
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui Alves' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana Rodrigues' })];
  app.db.properties = [app.normProp(Object.assign({ id: 'P1', name: 'T1 Graça', ownerIds: ['O1'], use: 'investimento' }, casa))];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', propertyId: 'P1', tenantIds: ['T1'], rent: 800, active: true, start: '2026-01-01', end: '2027-12-31' }, ct))];
  app.__avisos = [];
  ['render', 'save'].forEach((n) => { app[n] = () => {}; });
  app.toast = (m) => { app.__avisos.push(m); };
  return app.db.contracts[0];
}

describe('KAN-411: os selos da lista dos contratos dizem o que fazer', () => {
  /* o selo de um prazo, com os dias que faltam */
  const selo = (tipo, dias, evento) => app.ctTextoDoPrazo({ tipo, dias, evento, alvo: '2027-01-31', chave: tipo + ':C1' });

  test('a data da oposição e a do aumento são as da chegada do aviso, e não as do envio', () => {
    assert.equal(selo('oposicao', 20), 'Aviso de não renovação tem de chegar até 31/01');
    assert.equal(selo('aumento', 20), 'Aviso do aumento tem de chegar até 31/01');
    for (const t of ['oposicao', 'aumento']) assert.doesNotMatch(selo(t, 20), /avisar até|enviar até/i);
  });

  test('o que se comunica diz «às Finanças», sem o nome do formulário', () => {
    assert.equal(selo('modelo2', 20), 'Comunicar às Finanças até 31/01');
    assert.equal(selo('modelo2', -3), 'Comunicação às Finanças em atraso');
    assert.equal(selo('elementos', 0), 'Registar nas Finanças');
  });

  test('o contrato declarado sem número diz que número falta; com ele, nada', () => {
    const c = monta({ fisco: { estado: 'declarado', finalidade: 'hp' } });
    const avisos = () => Array.from(app.ctAvisos(c, app.prop('P1'), { pz: {} }), (x) => x.txt);
    igual(avisos(), ['Falta o n.º do contrato']);
    c.fisco.numero = '123456';
    igual(avisos(), []);
  });

  test('a frase do formulário também conta pela chegada', () => {
    const c = monta();
    assert.match(app.ctFraseDoPrazo(c), /Para não renovar, o aviso ao inquilino tem de chegar até 02\/09\/2027 \(120 dias\)/);
  });
});

describe('KAN-409: a ficha diz qual das duas taxas de IRS se paga', () => {
  /* o texto da ficha do contrato, sem etiquetas e com os espaços normais */
  const ficha = (ct, a = app) => { monta(Object.assign({ start: '2026-01-01', end: '2031-12-31', fisco: { estado: 'declarado', finalidade: 'hp', numero: '1' } }, ct), null, a); return lido(a.ctFicha('C1')); };

  test('com renda moderada, a dela, por ser mais baixa, e o que continua a ser preciso', () => {
    const t = ficha({ rent: 800 });
    assert.match(t, /tem direito à taxa reduzida de 15%/);
    assert.match(t, /Em 2026, com a renda até 2 300 € por mês, paga a taxa de 10% das rendas moderadas, que é mais baixa do que a da duração\. Comunica a duração na mesma: é ela que te dá a taxa da duração nos anos em que a de 10% não se aplicar\. O Anexo F das rendas de 2026 ainda não saiu: antes de entregar, confirma nas instruções dele em que quadro entram as rendas a 10%\./);
    assert.doesNotMatch(t, /ficam por serem/);
  });

  test('acima do limite das rendas moderadas, só a da duração', () => {
    const t = ficha({ rent: 3000 });
    assert.match(t, /tem direito à taxa reduzida de 15%/);
    assert.doesNotMatch(t, /rendas moderadas/);
  });

  test('num ano sem regras próprias não se promete a taxa: diz-se de que ano ela é', () => {
    const em2027 = carregarApp({ hoje: '2027-01-02' });
    assert.equal(em2027.irsAno(2027).exato, false, 'ainda não há irs-2027.js; quando houver, este teste muda de ano');
    const AVISO = 'A taxa de 10% das rendas moderadas vale para as rendas de 2026. O Orçamento do Estado para 2027 acaba com ela: não contes com ela nas rendas de 2027 sem confirmar a lei publicada.';
    // com a redução pela duração, e num contrato curto, que não a tem
    for (const end of ['2031-12-31', '2027-12-31']) {
      const t = ficha({ rent: 800, end }, em2027);
      assert.ok(t.includes(AVISO), end);
      assert.doesNotMatch(t, /Em 2027, com a renda|as rendas de 2027 pagam|paga a taxa de 10/, end);
    }
    assert.ok(!ficha({ rent: 3000 }, em2027).includes(AVISO), 'acima do limite não há o que avisar');
    assert.ok(!ficha({ rent: 800 }).includes(AVISO), 'em 2026 a taxa vale');
  });
});

describe('KAN-380: os anexos do contrato dizem onde ficam e quem os vê', () => {
  /* o texto do formulário do contrato, com ou sem sessão */
  const form = (user) => { monta(); if (user) app.CW = { user }; app.cForm = app.normContract(app.db.contracts[0]); const t = lido(app.ctBody()); app.CW = null; return t; };

  test('com sessão, na conta e nos outros aparelhos', () => {
    const t = form({ id: 'O1', token: 't' });
    assert.match(t, /Ficam guardados na tua conta e aparecem nos teus outros aparelhos\. Quem tem acesso aos documentos deste imóvel também os vê\. Podes levá-los na cópia de segurança\./);
    assert.doesNotMatch(t, /dispositivo|JSON|só neste aparelho/);
  });

  test('sem sessão, só no aparelho', () => {
    const t = form(null);
    assert.match(t, /Ficam só neste aparelho\. Podes levá-los na cópia de segurança\./);
    assert.doesNotMatch(t, /na tua conta/);
  });
});

describe('KAN-316: o fecho do contrato em PDF diz quantos exemplares há', () => {
  test('tantos quantas as pessoas que o assinam', () => {
    const c = monta({ start: '2026-03-05', fisco: { estado: '', celebracao: '2026-03-05' } }, { locality: 'Lisboa' });
    const fecho = /<p>(Celebrado em [^<]*)<\/p>/.exec(app.CONTRACT_XML)[1];
    assert.equal(app.fillTpl(fecho, app.contractData(c)), 'Celebrado em Lisboa, no dia 5 de março de 2026, em tantos exemplares quantas as pessoas que o assinam, ficando um com cada uma.');
  });
});

/* Uma visita marcada para 20/12/2026 no imóvel P1.
   Devolve: a visita que ficou na base. */
function visita() {
  monta();
  app.db.visits = [app.normVisit({ id: 'V1', nomes: 'Bruno', propertyId: 'P1', date: '2026-12-20', start: '10:00' })];
  return app.db.visits[0];
}

describe('KAN-315: as ações de uma visita dizem o que marcam', () => {
  test('os rótulos, e o aviso de cada uma', () => {
    const v = visita(), op = Array.from(app.visOpcoes(v, true)), marcar = op.filter((o) => /^Marcar/.test(o.label));
    igual(marcar.map((o) => o.label), ['Marcar como realizada', 'Marcar que faltou']);
    marcar[0].act();
    assert.equal(v.estado, 'realizada');
    v.estado = 'agendada';
    marcar[1].act();
    assert.equal(v.estado, 'faltou');
    igual(app.__avisos, ['Visita marcada como realizada. Preenche o desfecho quando souberes.', 'Visita marcada como falta.']);
  });
});

describe('KAN-330: sem visitas, cada pessoa lê o que pode fazer', () => {
  test('sem imóveis, o caminho é adicionar um', () => {
    monta();
    app.db.contracts = []; app.db.properties = [];
    const h = app.vVisits();
    assert.match(lido(h), /^Adiciona primeiro um imóvel Uma visita marca-se num imóvel\./);
    assert.match(h, /data-click="go\('properties'\)">Adicionar imóvel</);
    assert.doesNotMatch(h, /onde colaboras/);
  });

  test('com um imóvel meu, marcar a primeira', () => {
    monta();
    const h = app.vVisits();
    assert.match(lido(h), /Ainda não há visitas Marca a primeira/);
    assert.match(h, />Marcar visita</);
  });

  test('a quem só colabora e não pode marcar, a frase de quem colabora, sem botão', () => {
    monta();
    const casas = app.casasComo;
    app.casasComo = () => [];
    const h = app.vVisits();
    app.casasComo = casas;
    assert.match(lido(h), /As visitas aos imóveis onde colaboras aparecem aqui\.$/);
    assert.doesNotMatch(h, /<button/);
  });
});

describe('KAN-313: o mesmo nome escreve-se sempre da mesma maneira', () => {
  test('«Cartão de Cidadão» no prazo, como na ficha da pessoa', () => {
    monta();
    app.db.tenants[0].ccValid = '2026-12-20';
    const p = Array.from(app.prazosDe(HOJE)).find((x) => x.tipo === 'cc');
    assert.equal(p.titulo, 'Cartão de Cidadão — Ana Rodrigues');
  });

  test('«imposto do selo» em minúsculas, como no resto da app', () => {
    const c = monta({ fisco: { estado: 'naoDeclarado' } });
    assert.match(app.ctNaoDeclaradoDica(c), /\(o Modelo 2\) é do imposto do selo: esta escolha só diz respeito ao IRS\./);
  });
});

describe('KAN-267: o nome do ficheiro do contrato guarda as letras', () => {
  test('o acento sai e a letra fica; o resto são hífenes, um de cada vez', () => {
    const nome = (n) => app.ctPdfNome({ name: n });
    assert.equal(nome('T1 Graça'), 'contrato-t1-graca-2026-12-10.pdf');
    assert.equal(nome('São João (2.º Dto.)'), 'contrato-sao-joao-2-dto-2026-12-10.pdf');
    assert.equal(nome('T2 Arroios'), 'contrato-t2-arroios-2026-12-10.pdf');
    assert.equal(nome(''), 'contrato-imovel-2026-12-10.pdf');
  });
});

describe('KAN-266: sem data de fim, o formulário diz que o contrato em PDF a pede', () => {
  const PDF = ' Para gerar o contrato em PDF, a data de fim é precisa.';

  test('sem fim, a frase diz as duas coisas; com fim, não fala do PDF', () => {
    const c = monta({ end: '' });
    assert.equal(app.ctFraseDoPrazo(c), 'Sem data de fim: não há oposição à renovação a avisar.' + PDF);
    assert.match(Array.from(app.ctPdfVerificar(c).falta, (x) => x.txt).join(), /Falta a data de fim do contrato/, 'e é mesmo o que a folha do PDF pede');
    c.end = '2027-12-31';
    assert.doesNotMatch(app.ctFraseDoPrazo(c), /PDF/);
  });

  test('fora de Portugal também; num direito real de habitação duradoura, que não tem PDF, não', () => {
    const fora = monta({ end: '' }, { pais: 'Espanha' });
    assert.equal(app.ctFraseDoPrazo(fora), app.PZ_LEI_DO_PAIS + PDF);
    const dhd = monta({ end: '', fisco: { estado: '', finalidade: 'dhd' } });
    assert.equal(app.ctFraseDoPrazo(dhd), 'Sem data de fim: não há oposição à renovação a avisar.');
  });
});

describe('KAN-561: a atividade de um contrato não habitacional', () => {
  const NH = { estado: 'declarado', finalidade: 'nh', numero: '1' };
  const HOJE_NH = 'O imóvel destina-se exclusivamente a fim não habitacional, compatível com a utilização para que se encontra licenciado ou autorizado.';
  const LONGO = { start: '2026-01-01', end: '2031-12-31' };
  /* as frases do fim do imóvel que saem no PDF deste contrato, já preenchidas */
  const doPdf = (c) => {
    const d = app.contractData(c), saem = [];
    if (d['contrato.modelo'] !== 'nh') return saem;   // as duas cláusulas são do modelo não habitacional (ctPdfDoModelo)
    for (const m of app.CONTRACT_XML.matchAll(/<n modelo="nh" opcional="(contrato\.(?:a|semA)tividade)">([^<]*)<\/n>/g)) if (d[m[1]]) saem.push(app.fillTpl(m[2], d));
    return saem;
  };
  /* o documento de faz de conta com estes campos do formulário */
  const comCampos = (campos, faz) => {
    const antes = app.document.getElementById;
    app.document.getElementById = (id) => (id in campos ? { value: campos[id], checked: false, classList: { contains: () => false, toggle() {}, add() {}, remove() {} }, style: {}, querySelector: () => null, querySelectorAll: () => [] } : null);
    try { return faz(); } finally { app.document.getElementById = antes; }
  };

  test('o campo só existe no não habitacional, é opcional e diz para que serve', () => {
    monta(LONGO);
    app.cForm = app.normContract({ id: 'C9', propertyId: 'P1', fisco: Object.assign({ atividade: 'café' }, NH) });
    const h = app.ctFinalidadeCampos(app.cForm);
    assert.match(h, /<label>Atividade \(opcional\)<input id="c_fativ" type="text" maxlength="300" value="café" placeholder="Ex: comércio de vestuário"/);
    assert.match(h, /menos habitação e alojamento local \(Código Civil, arts\. 1027\.º e 1067\.º, n\.º 2\)/);
    for (const fin of ['', 'hp', 'hnp', 'dhd']) { app.cForm.fisco.finalidade = fin; assert.doesNotMatch(app.ctFinalidadeCampos(app.cForm), /c_fativ/, fin || 'por indicar'); }
  });

  test('grava-se aparada; noutra finalidade fica em branco; um contrato antigo não ganha o campo', () => {
    monta(LONGO);
    app.cForm = app.normContract(Object.assign({ id: 'C9', propertyId: 'P1', tenantIds: ['T1'], rent: 800, fisco: { estado: '' } }, LONGO));
    comCampos({ c_rent: '800', c_ffin: 'nh', c_fativ: '  restauração  ' }, () => app.collectCt());
    assert.equal(app.cForm.fisco.atividade, 'restauração');
    assert.equal(app.normContract(JSON.parse(JSON.stringify(app.cForm))).fisco.atividade, 'restauração', 'sobrevive a ser guardada e lida outra vez');
    comCampos({ c_rent: '800', c_ffin: 'hp' }, () => app.collectCt());
    assert.equal(app.cForm.fisco.atividade, '');
    const antigo = app.normContract(Object.assign({ id: 'C8', propertyId: 'P1', tenantIds: ['T1'], rent: 800, fisco: { estado: '', finalidade: 'nh' } }, LONGO));
    app.cForm = antigo;
    comCampos({ c_rent: '800', c_ffin: 'nh', c_fativ: '' }, () => app.collectCt());
    assert.equal('atividade' in app.cForm.fisco, false);
  });

  test('no PDF, a atividade na cláusula do fim; sem ela, a frase de sempre', () => {
    igual(doPdf(monta(Object.assign({ fisco: NH }, LONGO))), [HOJE_NH]);
    igual(doPdf(monta(Object.assign({ fisco: Object.assign({ atividade: '  comércio   de vestuário. ' }, NH) }, LONGO))),
      ['O imóvel destina-se exclusivamente ao exercício da atividade de comércio de vestuário, compatível com a utilização para que se encontra licenciado ou autorizado.']);
    igual(doPdf(monta(Object.assign({ fisco: { estado: 'declarado', finalidade: 'hp', atividade: 'café' } }, LONGO))), [], 'numa habitação não se escreve');
  });

  test('a folha do PDF avisa sem a atividade, e não impede; com ela, cala-se', () => {
    const avisos = (f) => { const r = app.ctPdfVerificar(monta(Object.assign({ fisco: f }, LONGO))); return Array.from(r.avisos, (x) => x.txt); };
    assert.ok(avisos(NH).includes('Sem a atividade'));
    assert.ok(!avisos(Object.assign({ atividade: 'café' }, NH)).includes('Sem a atividade'));
    assert.ok(!avisos({ estado: 'declarado', finalidade: 'hp' }).includes('Sem a atividade'));
  });

  test('a ficha mostra-a, com o texto escapado', () => {
    monta(Object.assign({ fisco: Object.assign({ atividade: '<b>café</b>' }, NH) }, LONGO));
    const h = app.ctFicha('C1');
    assert.match(h, /Atividade/);
    assert.match(h, /&lt;b&gt;café&lt;\/b&gt;/);
  });

  test('o servidor aceita um texto até 300 letras e recusa o resto', () => {
    const mal = (v) => camposComTipoErrado('contract', { fisco: { atividade: v } });
    for (const v of [undefined, null, '', 'café', 'a'.repeat(300)]) assert.deepEqual(mal(v), []);
    for (const v of [5, true, ['café'], { a: 1 }, 'a'.repeat(301)]) assert.deepEqual(mal(v), ['fisco.atividade']);
    assert.equal(fraseTipoErrado(['fisco.atividade']), 'A atividade do contrato tem de ser um texto até 300 letras.');
    assert.match(fraseTipoErrado(['payDay', 'fisco.atividade']), /^O registo traz texto onde se espera um número/);
  });
});
