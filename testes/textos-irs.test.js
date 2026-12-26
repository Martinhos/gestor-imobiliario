// O que se lê na página do IRS, no PDF e na folha de cálculo do Anexo F: as
// palavras de quem nunca abriu o impresso, iguais no ecrã e no papel. Cada
// teste monta o ano, pede o texto à função que o escreve e confere o que a
// pessoa lê. Os números e os campos têm os testes deles.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { carregarApp, carregarTudo, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-03-15' });
if (typeof app.fiscoPdf !== 'function') {
  const f = new URL('../web/app/fisco-pdf.js', import.meta.url);
  vm.runInContext(fs.readFileSync(f, 'utf8'), app.__ctx, { filename: f.href });
}
const ANO = 2025;
afterEach(() => repor(app));

/* O que se lê de um pedaço de HTML: sem etiquetas e com os espaços juntos.
   Recebe: html — o HTML. Devolve: o texto. */
const lido = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/* Um movimento do ano, na base.
   Recebe: extra — os campos dele. Devolve: nada. */
const mov = (extra) => { app.db.transactions.push(app.normTx(Object.assign({ propertyId: 'v1', date: ANO + '-03-05' }, extra))); };

/* As doze rendas de um contrato no ano.
   Recebe: contractId — o contrato; valor — a renda; extra (opcional) — o que
   muda em cada uma. Devolve: nada. */
const rendas = (contractId, valor, extra) => {
  for (let i = 1; i <= 12; i++) {
    mov(Object.assign({ kind: 'income', category: 'Rendas', amount: valor, contractId, recibo: true, date: `${ANO}-${String(i).padStart(2, '0')}-05` }, extra));
  }
};

/* Um contrato no imóvel v1, com o inquilino t1.
   Recebe: extra — o que muda no contrato; fisco (opcional) — o que muda nos
   dados fiscais. Devolve: nada. */
const contrato = (extra, fisco) => {
  app.db.contracts.push(app.normContract(Object.assign({ id: 'C1', name: 'Arroios', propertyId: 'v1', tenantIds: ['t1'], rent: 1000, start: '2020-01-01', active: true,
    fisco: Object.assign({ estado: 'declarado', numero: '1234567', finalidade: 'hp' }, fisco) }, extra)));
};

/* O PDF do ano, lido à entrada do escritor.
   Recebe: r (opcional) — o resumo que o PDF lê. Devolve: {ditos (os textos
   soltos), campos ([campo, valor] de todos os cartões)}. */
async function pdf(r) {
  const out = { ditos: [], campos: [] }, original = app.PDF;
  if (r) app.resumoFiscal = () => r;
  app.PDF = function () {
    const p = original.apply(this, arguments);
    for (const k of Object.keys(p)) {
      if (typeof p[k] !== 'function') continue;
      const f = p[k];
      p[k] = function (...a) {
        for (const x of a) {
          if (typeof x === 'string') out.ditos.push(x);
          else if (k === 'cartao' && x && Array.isArray(x.itens)) out.campos.push(...x.itens.filter((i) => i.texto == null).map((i) => [i.campo, i.valor]));
        }
        return f.apply(this, a);
      };
    }
    return p;
  };
  app.downloadBytes = () => {};
  await app.fiscoPdf();
  return out;
}

/* Todo o texto da folha de cálculo, uma célula por linha.
   Recebe: r (opcional) — o resumo. Devolve: o texto. */
const folha = (r) => app.fiscoXlsxFolhas(r || app.resumoFiscal(ANO)).flatMap((f) => f.linhas.flat()).filter(Boolean).map((c) => String(c.v)).join('\n');

beforeEach(() => {
  limpar(app);
  app.fiscoAno = String(ANO);
  app.toast = () => {};
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }));
  app.db.properties.push(app.normProp({ id: 'v1', name: 'T2 Arroios', ownerIds: ['ana'], freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651' }));
});

describe('KAN-404: as siglas das Finanças dizem-se por extenso', () => {
  beforeEach(() => { contrato(); rendas('C1', 1000); });

  test('sem o valor patrimonial de um imóvel, o imposto estimado diz o que falta pelo nome, e o cartão do quadro 9 também', () => {
    mov({ kind: 'expense', category: 'Impostos', sub: 'AIMI', amount: 400, date: ANO + '-09-20' });
    const t = lido(app.vFisco());
    assert.ok(t.includes('abate do adicional ao IMI (AIMI) por estimar: falta o valor patrimonial tributário (VPT) de um imóvel'), t);
    assert.ok(t.includes('Falta o valor patrimonial tributário (VPT) de T2 Arroios na ficha do imóvel'));
    assert.doesNotMatch(t, /falta um VPT/);
  });

  test('o PDF e a folha de cálculo dizem os mesmos nomes', async () => {
    app.db.properties[0].vpt = 100000;
    mov({ kind: 'expense', category: 'Impostos', sub: 'AIMI', amount: 400, date: ANO + '-09-20' });
    const p = await pdf(), campos = p.campos.map((c) => c[0]);
    for (const c of ['Depois do adicional ao IMI (AIMI), quadro 9', 'Valor patrimonial tributário (VPT) dos prédios urbanos (estimativa)']) assert.ok(campos.includes(c), c + ' em ' + campos.join(' | '));
    for (const c of ['9101 · AIMI liquidado', '9102 · valor tributável']) assert.ok(campos.includes(c), 'o nome do campo do impresso fica: ' + c);
    assert.match(p.ditos.join(' '), /o rateio pelo valor patrimonial tributário \(VPT\) ou pela área fica para quem preenche/);
    const f = folha();
    assert.match(f, /depois do adicional ao IMI \(AIMI\) /);
    assert.match(f, /Adicional ao IMI \(AIMI\) pago em 2025: /);
  });

  test('«as Finanças (AT)»: na estimativa, nas retenções e no cartão dos prazos', async () => {
    const acores = 'taxas do continente; nos Açores as Finanças (AT) aplicam menos 30 %';
    app.prazosAtivos = () => [{ tipo: 'irs', titulo: 'Entrega do IRS', sub: 'até 30/06', data: '2026-06-30', abrir: '' }];
    const t = lido(app.vFisco());
    assert.ok(t.includes(acores), 'no ecrã');
    assert.match(t, /entregaram às Finanças \(AT\) por ti/);
    assert.match(t, /Os prazos com data estão nos Prazos das Finanças \(AT\), depois dos quadros/);
    assert.ok((await pdf()).campos.some((c) => c[0] === 'Imposto estimado' && c[1].endsWith(acores)), 'no PDF');
    assert.ok(folha().includes(acores), 'na folha de cálculo');
  });

  test('o limite da dispensa dos recibos diz o que é o IAS, com o mesmo valor', () => {
    const t = app.fisAjudaTexto('dispensa', 2026).join(' ');
    assert.ok(t.includes('até ' + app.euro2(1045) + ', duas vezes o indexante dos apoios sociais (IAS) de 2025 —'), t);
  });

  test('as informações vinculativas dizem de quem são, e nenhuma sigla interna chega à pessoa', () => {
    const a = app.fiscoAvDivisoes({ ano: ANO, divisoesProprias: [{ txId: 'p1', nome: 'Pintura', valor: 1000, propertyId: 'v1', imovel: 'T2 Arroios', quota: 0.5, divisao: 1, conta: 500 }] });
    assert.equal(a.length, 1);
    assert.match(a[0].texto, /\(CIRS art\. 41\.º; informação vinculativa das Finanças 25058\)/);
    for (const ano of [2025, 2026]) {
      const b = app.irsAno(ano).beneficios.find((x) => x.quadro === '6A');
      assert.match(b.lei, /informação vinculativa das Finanças 28153$/);
      assert.doesNotMatch(JSON.stringify(app.irsAno(ano)), /\bPIV\b/);
    }
  });
});

describe('KAN-336: quem subarrenda chama-se «subarrendatário» no ecrã e no papel', () => {
  test('o cartão do quadro 5, o PDF e o resumo em texto usam a mesma palavra, e o título do quadro fica o do impresso', async () => {
    app.db.properties[0] = app.normProp(Object.assign({}, app.db.properties[0], { subarrendamento: { ativo: true, nifSenhorio: '123456789', rendaMensal: 600 } }));
    contrato(); rendas('C1', 900);
    const r = app.resumoFiscal(ANO), ecra = lido(app.fiscoQuadro5Card(r)), texto = app.fiscoTexto(r), p = await pdf();
    assert.match(ecra, /Quadro 5 · sublocação/);
    assert.match(ecra, /do subarrendatário/);
    assert.ok(p.campos.some((c) => c[0] === 'Subarrendatário' && c[1].startsWith('Tiago')), p.campos.map((c) => c[0]).join(' | '));
    assert.match(texto, /subarrendatários: Tiago \(/);
    for (const t of [ecra, texto, folha(r), p.ditos.concat(p.campos.flat()).join(' ')]) assert.doesNotMatch(t, /sublocatári/i);
  });
});

describe('KAN-307: a resposta do quadro 4.2A lê-se «Sim» ou «Não», sem maiúsculas a meio da frase', () => {
  /* um contrato longo, com redução, cuja duração se comunicava até 15/02/2025 */
  const longo = (comunicacoes) => { contrato({ start: '2024-03-01', end: '2034-02-28' }, { celebracao: '2024-02-15', comunicacoes, comunicacoesV: 2 }); rendas('C1', 1000); };
  /* tudo o que a pessoa lê do ano: a página, o PDF, a folha de cálculo e o resumo em texto */
  const tudo = async () => { const p = await pdf(); return { ecra: lido(app.vFisco()), pdf: p.ditos.concat(p.campos.flat()).join('\n'), folha: folha(), texto: app.fiscoTexto() }; };

  test('por comunicar com o prazo passado: «Não» no cartão, no aviso, no PDF e na folha de cálculo', async () => {
    longo({});
    const t = await tudo();
    assert.match(t.ecra, /por comunicar · o prazo acabou a 15\/02\/2025: no 4\.2A a resposta é «Não»/);
    assert.match(t.ecra, /com «comunicada a …» a resposta é «Sim»; com «por comunicar» ou «comunicada fora do prazo» é «Não», e arriscas a redução/);
    assert.match(t.ecra, /se não, no quadro 4\.2A do Anexo F a resposta é «Não»/);
    assert.match(t.pdf, /^Não \(por comunicar; o prazo acabou a 15\/02\/2025\)$/m);
    assert.match(t.folha, /no quadro 4\.2A do Anexo F a resposta é «Não»/);
    for (const [k, x] of Object.entries(t)) assert.doesNotMatch(x, /NÃO|\bSIM\b/, k);
  });

  test('fora do prazo é «Não»; a tempo é «Sim», e nenhum aviso o contradiz', async () => {
    longo({ 2024: '2025-03-20' });
    let t = await tudo();
    assert.match(t.ecra, /comunicada fora do prazo \(a 20\/03\/2025\): no 4\.2A a resposta é «Não»/);
    assert.match(t.pdf, /Não \(comunicada fora do prazo, a 20\/03\/2025; o prazo era 15\/02\/2025\)/);
    for (const [k, x] of Object.entries(t)) assert.doesNotMatch(x, /NÃO|\bSIM\b/, k);
    app.db.contracts.length = 0; app.db.transactions.length = 0;
    longo({ 2024: '2025-02-10' });
    t = await tudo();
    assert.match(t.pdf, /^Sim \(comunicada a 10\/02\/2025\)$/m);
    assert.doesNotMatch(t.ecra, /a resposta é «Não»/);
  });
});

describe('KAN-306: uma marca antiga é «de uma versão anterior do Rendorium», e não de outra app', () => {
  test('o cartão, a ajuda, o aviso, o PDF e a folha de cálculo dizem-no, e mandam à ficha do contrato', async () => {
    contrato({ start: '2021-06-01', end: '2026-05-31' }, { celebracao: '2021-05-20', comunicacoes: { 2025: '2026-02-10' } });
    rendas('C1', 1000);
    const ecra = lido(app.vFisco()), p = await pdf(), papel = p.ditos.concat(p.campos.flat()).join('\n'), f = folha(), texto = app.fiscoTexto();
    assert.match(ecra, /a confirmar na ficha do contrato — a marca de 10\/02\/2026 vem de uma versão anterior do Rendorium/);
    assert.match(ecra, /a marca vem de uma versão anterior do Rendorium e não diz quando comunicaste; responde na ficha do contrato\./);
    assert.match(ecra, /Em que dia\? Uma versão anterior do Rendorium pedia esta comunicação todos os anos e marcaste-a a 10\/02\/2026/);
    assert.match(papel, /A confirmar \(a marca de 10\/02\/2026 vem de uma versão anterior do Rendorium, [^\n]*Confirma o dia na ficha do contrato\)/);
    assert.match(f, /Uma versão anterior do Rendorium pedia esta comunicação/);
    for (const t of [ecra, papel, f, texto]) assert.doesNotMatch(t, /app antiga/i);
  });
});

describe('KAN-302: «falta pagar» tem o mesmo nome no cartão, na explicação e no papel', () => {
  /* um ano com AIMI a abater e com retenções; retido — o que o inquilino reteve em cada renda */
  const ano = (retido) => {
    app.db.properties[0].vpt = 100000;
    contrato(); rendas('C1', 1000, { retencao: retido });
    mov({ kind: 'expense', category: 'Impostos', sub: 'AIMI', amount: 400, date: ANO + '-09-20' });
    return app.resumoFiscal(ANO);
  };

  test('com imposto por pagar, o cartão, a explicação e o PDF dizem «falta pagar»', async () => {
    const r = ano(100), I = app.fiscoExpImpostos(r), k = lido(app.fiscoKpis(r));
    assert.ok(I.aPagar > 0 && I.abate > 0, 'controlo: há abate e falta pagar');
    assert.ok(k.includes(lido('· falta pagar ' + app.euro(I.aPagar))), k);
    assert.match(k, /O que falta pagar já conta com este abate\./);
    assert.doesNotMatch(k, /falta a pagar/);
    assert.ok((await pdf()).campos.some((c) => c[0] === 'Depois das retenções' && c[1] === 'falta pagar ' + app.fiscoPdfEuro(I.aPagar)));
    assert.ok(folha(r).includes('falta pagar ' + app.euro2(I.aPagar)));
  });

  test('quando as retenções passam o imposto, a explicação fala do valor a receber, como o cartão', () => {
    const r = ano(400), I = app.fiscoExpImpostos(r), k = lido(app.fiscoKpis(r));
    assert.ok(I.aPagar < 0, 'controlo: há a receber');
    assert.ok(k.includes(lido('· a receber ' + app.euro(-I.aPagar))), k);
    assert.match(k, /O valor a receber já conta com este abate\./);
    assert.doesNotMatch(k, /falta pagar/);
  });
});

describe('KAN-295: ao sair de vários imóveis, o botão diz o ficheiro que sai', () => {
  const tudo = carregarTudo({ hoje: '2026-11-06' });
  afterEach(() => repor(tudo));

  test('os botões são «PDF de 2026» e «Folha de cálculo de 2026», como na frase ao lado, e o segundo descarrega um .xlsx', () => {
    limpar(tudo);
    tudo.CW.user = { id: 'EU' };
    tudo.CW.cargos = { H2: { dono: true, criador: false }, H5: { dono: true, criador: false } };
    tudo.db.owners = [tudo.normPerson({ id: 'EU', name: 'Eu' })];
    tudo.db.properties = ['H2', 'H5'].map((id) => tudo.normProp({ id, name: 'Casa ' + id, ownerIds: ['RUI', 'EU'] }));
    tudo.db.transactions = [tudo.normTx({ id: 'X1', kind: 'income', category: 'Rendas', amount: 500, date: '2026-03-02', propertyId: 'H2' })];
    const h = tudo.selLSaidaFrase(tudo.db.properties);
    assert.deepEqual([...h.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]), ['PDF de 2026', 'Folha de cálculo de 2026']);
    assert.match(h, /guarda o PDF ou a folha de cálculo de 2026/);
    assert.doesNotMatch(h, />[^<]*CSV/);
    const saiu = [];
    tudo.download = (nome) => { saiu.push(nome); };
    tudo.toast = () => {};
    tudo.imvExportarAno('csv', 2026);
    assert.deepEqual(saiu, ['anexo-f-2026.xlsx']);
  });
});

describe('KAN-263: «A tratar antes de entregar» explica as duas contagens', () => {
  const aviso = (texto, nivel) => ({ texto, nivel, abrir: '', toca: '' });
  /* o que o cartão diz: o selo ao lado do título, a linha por baixo e quantos pontos lista */
  const conta = (avisos) => {
    const h = app.fiscoObrigacoesCard({ ano: ANO, avisos }, false);
    return { selo: (/A tratar antes de entregar <span class="badge amber">(\d+)<\/span>/.exec(h) || [])[1] || '', linhas: (h.match(/class="fis-ob"/g) || []).length, texto: lido(h) };
  };

  test('com 12 por tratar e 3 que só dizem, o selo é 12 e a linha explica os 15', () => {
    const c = conta([...Array.from({ length: 12 }, (_, i) => aviso('Falta ' + i, i % 2 ? 'aviso' : 'falta')), ...Array.from({ length: 3 }, (_, i) => aviso('Nota ' + i, 'info'))]);
    assert.equal(c.selo, '12');
    assert.equal(c.linhas, 15);
    assert.match(c.texto, /Em 2025: 12 por tratar · 3 para saber/);
    assert.doesNotMatch(c.texto, /15 pontos/);
  });

  test('só com um dos dois, diz só esse; sem nenhum, a frase de sempre', () => {
    assert.match(conta([aviso('Falta', 'falta')]).texto, /Em 2025: 1 por tratar(?! ·)/);
    const s = conta([aviso('Nota', 'info')]);
    assert.equal(s.selo, '');
    assert.match(s.texto, /Em 2025: 1 para saber/);
    assert.doesNotMatch(s.texto, /por tratar/);
    assert.match(conta([]).texto, /Nada encontrado em falta em 2025/);
  });

  test('um aviso com o «Já vi» sai das duas contagens do cartão; o PDF leva todos, com a mesma forma', async () => {
    contrato({ start: '2024-03-01', end: '2034-02-28' }, { celebracao: '2024-02-15', comunicacoes: {}, comunicacoesV: 2 });
    rendas('C1', 1000);
    const r = app.resumoFiscal(ANO), nota = aviso('Uma nota', 'info');
    r.avisos = [aviso('Falta isto', 'falta'), nota, aviso('Outra nota', 'info')];
    app.db.settings.avisosVistos = { [app.fiscoAvChaveVisto(ANO, nota)]: true };
    const c = conta(r.avisos);
    assert.equal(c.linhas, 2);
    assert.match(c.texto, /Em 2025: 1 por tratar · 1 para saber .*1 aviso visto/);
    const p = await pdf(r);
    assert.ok(p.ditos.includes('Em 2025: 1 por tratar · 2 para saber'), p.ditos.filter((x) => /tratar/.test(x)).join(' | '));
  });
});
