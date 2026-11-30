// A coluna do Anexo F em vários movimentos de uma vez (KAN-188): a janela
// «Mudar a categoria de N movimentos» e a «Editar N movimentos» têm o
// seletor «Coluna no Anexo F» quando a seleção tem despesas que a levam —
// «— não mexer —», «Pela categoria» e as colunas pelos nomes de
// dados.js:IRS_COLUNAS. O Aplicar escreve-a nas despesas marcadas (e nas
// partes de cada lote marcado) que posso alterar; as receitas, o AIMI, as
// despesas que não vão ao Anexo F e as de outra pessoa ficam, e a janela e o
// aviso dizem quantas e porquê. A categoria e a coluna na mesma janela
// aplicam-se as duas, e a coluna escolhida manda. O «Anular» repõe tudo.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, limpar, igual, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarTudo({ hoje: '2026-09-06' });
afterEach(() => repor(app));

let abertas, esp;

/* Uma despesa (por omissão: obras de 200 € no T2, que a categoria deixa «a
   confirmar») na base.
   Recebe: extra — os campos que mudam.
   Devolve: o movimento. */
function mov(extra) {
  const t = app.normTx(Object.assign({ kind: 'expense', label: 'Obras', amount: 200, date: '2026-03-12', propertyId: 'casa',
    category: 'Obras e benfeitorias', sub: 'Remodelação' }, extra));
  app.db.transactions.push(t);
  return t;
}

/* As partes de um lote de despesas, uma por imóvel, com o lote igual em todas.
   Recebe: id — o id do lote; pids — os imóveis.
   Devolve: as partes. */
function lote(id, pids) {
  const L = { id, n: pids.length, total: 100 * pids.length, alvo: 'g:G', modo: 'equal', partes: {} };
  return pids.map((pid) => {
    const t = app.normTx({ id: id + '_' + pid, kind: 'expense', label: 'Condomínio', amount: 100, date: '2026-03-10', propertyId: pid,
      category: 'Obras e benfeitorias', sub: 'Remodelação', lote: L });
    if (!t.lote) t.lote = L;
    app.db.transactions.push(t);
    return t;
  });
}

// o valor de um seletor da janela, como o selPick o deixa no input escondido
const escolher = (id, v) => { app.document.getElementById(id).value = v; };
// a janela de cima, a que o openModal acabou de abrir
const janela = () => abertas[abertas.length - 1];

beforeEach(() => {
  limpar(app);
  app.db.properties.push(app.normProp({ id: 'casa', name: 'T2' }), app.normProp({ id: 'casa2', name: 'T3' }));
  app.db.groups.push(app.normGroup({ id: 'G', name: 'Bloco', kind: 'prop', ids: ['casa', 'casa2'] }));
  app.tab = 'transactions';
  app.CW.selReset();
  abertas = janelasFalsas(app, 'render', 'save', 'buildNav');
  esp = { toasts: [], desfazer: null };
  app.toast = (m) => { esp.toasts.push(m); };
  app.comDesfazer = (msg, restaurar) => { esp.desfazer = { msg, restaurar }; };
});

describe('o seletor na janela', () => {
  test('com despesas marcadas, a janela da categoria e a do Editar têm «Coluna no Anexo F» com «— não mexer —», «Pela categoria» e as colunas', () => {
    mov({ id: 'A' });
    app.CW.selEntrar('A');
    app.CW.selEditar('cat');
    const b = janela().b;
    assert.match(b, /<label>Coluna no Anexo F<div class="sel" id="sel_selCol">/);
    const opcoes = JSON.parse(JSON.stringify(app.window.__sel.selCol.options)).map((o) => o.label);
    igual(opcoes, ['— não mexer —', 'Pela categoria'].concat(JSON.parse(JSON.stringify(app.IRS_COLUNAS)).map((c) => c[1])));
    assert.equal(app.window.__sel.selCol.options[1].v, 'categoria');
    assert.match(b, /id="selColDica">Vale para uma despesa\.<\/div>/);
    assert.ok(b.indexOf('id="selSubBox"') < b.indexOf('id="sel_selCol"'), 'a coluna vem a seguir à subcategoria');
    app.CW.selEditar();
    assert.match(janela().b, /id="sel_selCol"/, 'o Editar também a tem');
    app.CW.selEditar('tags');
    assert.doesNotMatch(janela().b, /selCol/, 'a das etiquetas não');
  });

  test('sem despesas na seleção, o seletor não aparece', () => {
    mov({ id: 'R', kind: 'income', label: 'Renda', amount: 500, category: 'Rendas', sub: '' });
    app.CW.selEntrar('R');
    app.CW.selEditar('cat');
    assert.doesNotMatch(janela().b, /selCol/);
    assert.doesNotMatch(janela().b, /Anexo F/);
  });

  test('a dica diz a quantas despesas vale e porque é que as receitas não a levam; as obras antes do arrendamento deixam de fora os dias com contrato', () => {
    mov({ id: 'A' }); mov({ id: 'B', date: '2025-05-02' });
    mov({ id: 'R1', kind: 'income', label: 'Renda', amount: 500, category: 'Rendas', sub: '' });
    mov({ id: 'R2', kind: 'income', label: 'Renda', amount: 500, category: 'Rendas', sub: '' });
    app.db.contracts.push(app.normContract({ id: 'C1', propertyId: 'casa', start: '2026-01-01', rent: 500, tenantIds: [] }));
    app.CW.selEntrar('A'); app.CW.selToggle('B'); app.CW.selToggle('R1'); app.CW.selToggle('R2');
    app.CW.selEditar('cat');
    assert.match(janela().b, /id="selColDica">Vale para 2 despesas\. 2 receitas não levam coluna: numa receita, o Anexo F lê a categoria\.<\/div>/);
    escolher('selCol', 'obras24');
    app.CW.selColMudou();
    assert.equal(app.document.getElementById('selColDica').innerHTML,
      'Vale para uma despesa. 2 receitas não levam coluna: numa receita, o Anexo F lê a categoria. Uma despesa não leva as obras antes do arrendamento: é de um dia com contrato em vigor.');
  });
});

describe('o Aplicar', () => {
  test('escreve a coluna nas despesas marcadas e nas partes do lote; as receitas ficam, e o aviso diz quantas e porquê, com o Anular', () => {
    const a = mov({ id: 'A' }), b = mov({ id: 'B' });
    const ps = lote('L1', ['casa', 'casa2']);
    const r = mov({ id: 'R', kind: 'income', label: 'Renda', amount: 500, category: 'Rendas', sub: '' });
    const fora = mov({ id: 'F' });
    app.CW.selEntrar('A'); app.CW.selToggle('B'); app.CW.selToggle('L1_casa'); app.CW.selToggle('R');
    app.CW.selEditar('cat');
    escolher('selCol', 'condominio');
    app.CW.selGravar();
    igual([a, b].concat(ps).map((t) => t.irsCol), ['condominio', 'condominio', 'condominio', 'condominio']);
    igual([a, b].concat(ps).map((t) => app.irsColunaDe(t)), Array(4).fill({ col: 'condominio', origem: 'movimento' }));
    assert.equal(r.irsCol, '', 'a receita fica');
    assert.equal(r.category, 'Rendas');
    assert.equal(fora.irsCol, '', 'a que não estava marcada fica');
    assert.equal(esp.desfazer.msg, '3 movimentos alterados. Uma receita não leva coluna: numa receita, o Anexo F lê a categoria.');
    assert.equal(app.CW.selMode, false, 'sai da seleção');
    igual(esp.toasts, [], 'o aviso é o do Anular');
  });

  test('«Pela categoria» tira a coluna escolhida à mão, e a despesa volta à regra da categoria', () => {
    const a = mov({ id: 'A', irsCol: 'conservacao' }), b = mov({ id: 'B', irsCol: 'nao' });
    app.CW.selEntrar('A'); app.CW.selToggle('B');
    app.CW.selEditar('cat');
    escolher('selCol', 'categoria');
    app.CW.selGravar();
    igual([a.irsCol, b.irsCol], ['', '']);
    igual(app.irsColunaDe(a), { col: 'confirmar', origem: 'sub' });
    assert.equal(esp.desfazer.msg, '2 movimentos alterados.');
  });

  test('«— não mexer —» não mexe na coluna, nem quando a categoria muda', () => {
    const a = mov({ id: 'A', irsCol: 'conservacao' }), b = mov({ id: 'B' });
    app.CW.selEntrar('A'); app.CW.selToggle('B');
    app.CW.selEditar('cat');
    escolher('selCat', 'Condomínio');
    app.CW.selGravar();
    igual([a.category, b.category], ['Condomínio', 'Condomínio']);
    igual([a.sub, b.sub], ['', '']);
    igual([a.irsCol, b.irsCol], ['conservacao', ''], 'a coluna escolhida à mão fica, como no formulário');
  });

  test('a categoria e a coluna na mesma janela aplicam-se as duas, e a coluna escolhida manda', () => {
    const a = mov({ id: 'A' });
    app.CW.selEntrar('A');
    app.CW.selEditar();
    escolher('selCat', 'Condomínio');
    escolher('selCol', 'outros');
    app.CW.selGravar();
    assert.equal(a.category, 'Condomínio');
    assert.equal(a.irsCol, 'outros');
    igual(app.irsColunaDe(a), { col: 'outros', origem: 'movimento' }, 'e não a do Condomínio');
  });

  test('o AIMI e as despesas que não vão ao Anexo F não levam coluna, e diz-se', () => {
    app.db.properties.push(app.normProp({ id: 'casa3', name: 'Casa de férias', use: 'proprio' }));
    const a = mov({ id: 'A' });
    const aimi = mov({ id: 'M', label: 'AIMI', category: 'Impostos', sub: 'AIMI' });
    const propria = mov({ id: 'P', propertyId: 'casa3' });
    app.CW.selEntrar('A'); app.CW.selToggle('M'); app.CW.selToggle('P');
    app.CW.selEditar('cat');
    escolher('selCol', 'conservacao');
    app.CW.selGravar();
    igual([a.irsCol, aimi.irsCol, propria.irsCol], ['conservacao', '', '']);
    assert.equal(esp.desfazer.msg, '1 movimento alterado. Uma despesa de AIMI não leva coluna: vai ao quadro do AIMI. ' +
      'Uma despesa não leva coluna: não vai ao Anexo F, porque não é de um imóvel arrendado nesse ano.');
  });

  test('as de outra pessoa ficam, também na categoria, e a janela e o aviso dizem-no', () => {
    app.db.properties.push(Object.assign(app.normProp({ id: 'rui', name: 'T1 Rui', ownerIds: ['rui'] }), { _sharedFrom: 'Rui', _ownerUserId: 'rui' }));
    const antes = { user: app.CW.user, cargos: app.CW.cargos };
    app.CW.user = { id: 'eu' };
    app.CW.cargos = { rui: { dono: false, nome: 'Contabilista', perms: ['tx.view', 'tx.add'] } };
    try {
      const a = mov({ id: 'A' });
      const meu = Object.assign(mov({ id: 'E', propertyId: 'rui' }), { _createdBy: 'eu', _atServidor: 3 });
      const dele = Object.assign(mov({ id: 'D', propertyId: 'rui' }), { _createdBy: 'rui', _atServidor: 3 });
      app.CW.selEntrar('A'); app.CW.selToggle('E'); app.CW.selToggle('D');
      app.CW.selEditar();
      assert.match(janela().b, /<div class="hint amber">Um movimento de outra pessoa fica como está: só quem o adicionou o altera\.<\/div>/);
      assert.match(janela().b, /id="selColDica">Vale para 2 despesas\.<\/div>/);
      escolher('selCat', 'Condomínio');
      escolher('selCol', 'condominio');
      app.CW.selGravar();
      igual([a.irsCol, meu.irsCol, dele.irsCol], ['condominio', 'condominio', '']);
      assert.equal(dele.category, 'Obras e benfeitorias', 'nem a categoria lhe mexe: o servidor recusava-a');
      assert.equal(esp.desfazer.msg, '2 movimentos alterados. Um movimento de outra pessoa fica como está: só quem o adicionou o altera.');
    } finally { app.CW.user = antes.user; app.CW.cargos = antes.cargos; }
  });

  test('sem nada que a possa levar, não há Anular: só o porquê', () => {
    app.db.properties.push(Object.assign(app.normProp({ id: 'rui', name: 'T1 Rui', ownerIds: ['rui'] }), { _sharedFrom: 'Rui', _ownerUserId: 'rui' }));
    const antes = { user: app.CW.user, cargos: app.CW.cargos };
    app.CW.user = { id: 'eu' };
    app.CW.cargos = { rui: { dono: false, nome: 'Gestor de visitas', perms: ['visit.view', 'tx.view'] } };
    try {
      const d1 = Object.assign(mov({ id: 'D1', propertyId: 'rui' }), { _createdBy: 'rui', _atServidor: 3 });
      mov({ id: 'D2', propertyId: 'rui' });
      app.CW.selEntrar('D1'); app.CW.selToggle('D2');
      app.CW.selEditar('cat');
      assert.doesNotMatch(janela().b, /selCol/, 'nenhuma despesa que eu possa alterar');
      escolher('selCol', 'condominio');
      app.CW.selGravar();
      assert.equal(d1.irsCol, '');
      assert.equal(esp.desfazer, null);
      igual(esp.toasts, ['2 movimentos ficam como estão: não tens permissão para alterar movimentos nesses imóveis.']);
    } finally { app.CW.user = antes.user; app.CW.cargos = antes.cargos; }
  });

  test('o Anular repõe a coluna, a categoria, a subcategoria e as etiquetas de cada um', () => {
    app.db.settings.tags = ['Urgente'];
    const a = mov({ id: 'A', irsCol: 'nao', tags: [] });
    const ps = lote('L1', ['casa', 'casa2']);
    app.CW.selEntrar('A'); app.CW.selToggle('L1_casa2');
    app.CW.selEditar();
    escolher('selCat', 'Condomínio');
    escolher('selCol', 'condominio');
    app.document.querySelectorAll = (s) => (s === '#selTags .on' ? [{ getAttribute: () => 'Urgente' }] : []);
    app.CW.selGravar();
    igual([a, ...ps].map((t) => [t.category, t.irsCol, t.tags]), Array(3).fill(['Condomínio', 'condominio', ['Urgente']]));
    esp.desfazer.restaurar();
    igual([a, ...ps].map((t) => [t.category, t.sub, t.irsCol, t.tags]), [
      ['Obras e benfeitorias', 'Remodelação', 'nao', []],
      ['Obras e benfeitorias', 'Remodelação', '', []],
      ['Obras e benfeitorias', 'Remodelação', '', []],
    ]);
  });

  test('uma categoria nova que é o AIMI tira a coluna, como o formulário ao gravar', () => {
    const a = mov({ id: 'A', irsCol: 'conservacao' });
    app.CW.selEntrar('A');
    app.CW.selEditar('cat');
    escolher('selCat', 'Impostos');
    escolher('selSub', 'AIMI');
    app.CW.selGravar();
    assert.equal(a.sub, 'AIMI');
    assert.equal(a.irsCol, '');
  });

  test('sem nada escolhido não grava', () => {
    const a = mov({ id: 'A', irsCol: 'conservacao' });
    app.CW.selEntrar('A');
    app.CW.selEditar('cat');
    app.CW.selGravar();
    assert.equal(a.irsCol, 'conservacao');
    igual(esp.toasts, ['Não escolheste nada para alterar.']);
  });
});
