// A ficha do imóvel só oferece adicionar fotos e documentos a quem pode
// adicionar (KAN-536).
//
// O servidor recusa a ficha de um colaborador sem «Adicionar fotos e
// documentos» (file.add) que traga fotos ou documentos novos da hipoteca
// (worker/src/lib/escritas.js:recusaDosAnexosDaFicha): a gravação inteira
// volta para trás, também o que ele mudou noutros campos. A ficha mostrava-lhe
// na mesma o «Adicionar fotos» e o «Anexar documento» de cada hipoteca.
//
// Aqui: o formulário do imóvel (propBody) e o da hipoteca nos Créditos
// (mortBody), pintados para um colaborador só com «Editar a ficha», não têm
// nenhum dos dois botões nem os <input type="file">, mas continuam a mostrar
// as fotos e os documentos (e a abri-los); o dono, um colaborador com
// file.add e uma casa nova têm os dois. O fileBlock com semAdicionar tira só
// o botão e o input.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-12-15' });
afterEach(() => repor(app));

/* Uma casa do Rui com 2 fotos e uma hipoteca com a FINE, e o meu cargo nela.
   Recebe: cargo — null para «sou dono», ou a lista das permissões do cargo.
   Devolve: nada — enche a base e o window.CW, e abre o formulário (pForm). */
function casa(cargo) {
  limpar(app);
  app.db.properties = [Object.assign(app.normProp({ id: 'P1', name: 'T2 Olivais', use: 'investimento', ownerIds: ['rui'],
    photos: [{ id: 'f1', name: 'Sala', size: 1000, added: '2026-12-01' }, { id: 'f2', name: 'Quarto', size: 1000, added: '2026-12-01' }],
    loans: [{ id: 'L1', name: 'Aquisição', outstanding: 90000, years: 20, type: 'fixa', rate: 3, start: '2020-01-10',
      files: [{ id: 'd1', name: 'FINE.pdf', size: 2000, added: '2026-12-01' }] }] }), { _sharedFrom: 'Rui', _ownerUserId: 'rui' })];
  app.db.owners = [Object.assign(app.normPerson({ id: 'rui', name: 'Rui' }), { _userId: 'rui' })];
  app.window.CW = Object.assign(app.window.CW || {}, { user: { id: 'eu' }, pessoas: {},
    cargos: { P1: cargo === null ? { dono: true, criador: true } : { dono: false, nome: 'Cargo', perms: cargo } } });
  app.foldState = {};
  app.pForm = app.normProp(JSON.parse(JSON.stringify(app.db.properties[0])));
}

/* O que o formulário oferece e mostra.
   Recebe: h — o HTML.
   Devolve: {fotos, documento, fine, inputs, miniaturas, abrirFotos, docs, abrirDocs}. */
function oferta(h) {
  return {
    fotos: /Adicionar fotos/.test(h),
    documento: /Anexar documento/.test(h),
    fine: /Ler a partir da FINE ou do contrato/.test(h) || /id="fine_in_L1"/.test(h),
    inputs: (h.match(/<input type="file" id="(p_photoin|l_filein_L1)"/g) || []).length,
    miniaturas: (h.match(/id="th_f[12]"/g) || []).length,
    abrirFotos: (h.match(/data-click="openMeta\('f[12]',true\)"/g) || []).length,
    docs: /FINE\.pdf/.test(h),
    abrirDocs: /data-click="openMeta\('d1'\)"/.test(h),
  };
}

describe('KAN-536: a ficha só oferece adicionar a quem pode', () => {
  test('um colaborador só com «Editar a ficha» não vê «Adicionar fotos» nem «Anexar documento», mas vê e abre o que lá está', () => {
    casa(['house.edit']);
    const o = oferta(app.propBody());
    assert.equal(o.fotos, false, 'sem «Adicionar fotos»');
    assert.equal(o.documento, false, 'sem «Anexar documento» na hipoteca');
    assert.equal(o.fine, false, 'sem o «Ler a partir da FINE ou do contrato», que anexa o PDF à hipoteca');
    assert.equal(o.inputs, 0, 'sem os <input type="file"> das fotos e dos documentos');
    assert.equal(o.miniaturas, 2, 'as duas fotos continuam lá');
    assert.equal(o.abrirFotos, 2, 'e abrem-se');
    assert.ok(o.docs && o.abrirDocs, 'o documento da hipoteca continua lá e abre-se');
  });

  test('o mesmo na hipoteca aberta pelos Créditos (mortBody, o mesmo loanSect)', () => {
    casa(['house.edit']);
    const o = oferta(app.mortBody('L1'));
    assert.equal(o.documento, false);
    assert.equal(o.fine, false);
    assert.equal(o.inputs, 0);
    assert.ok(o.docs && o.abrirDocs);
  });

  test('o dono, um colaborador com «Adicionar fotos e documentos» e uma casa nova veem os dois botões', () => {
    for (const [quem, cargo] of [['dono', null], ['colaborador com file.add', ['house.edit', 'file.add']]]) {
      casa(cargo);
      const o = oferta(app.propBody());
      assert.ok(o.fotos && o.documento, quem + ': os dois botões');
      assert.ok(o.fine, quem + ': o «Ler a partir da FINE ou do contrato»');
      assert.equal(o.inputs, 2, quem + ': os dois <input type="file">');
      assert.equal(o.miniaturas, 2, quem + ': as fotos');
    }
    casa(['house.edit']);
    app.pForm = app.normProp(null);
    assert.match(app.propBody(), /Adicionar fotos/, 'uma casa nova é minha: tem o «Adicionar fotos»');
  });

  test('o fileBlock com semAdicionar tira só o botão e o input; sem ele fica como era', () => {
    limpar(app);
    const lista = [{ id: 'x1', name: 'Recibo.pdf', size: 10, added: '2026-12-01' }];
    const com = app.fileBlock('Anexos', lista, 'in1', 'apanhar', 'apagar', { hint: 'Nota.' });
    const sem = app.fileBlock('Anexos', lista, 'in1', 'apanhar', 'apagar', { hint: 'Nota.', semAdicionar: true });
    assert.match(com, /<input type="file" id="in1"/);
    assert.match(com, /Adicionar ficheiro/);
    assert.doesNotMatch(sem, /type="file"|Adicionar ficheiro|abrirSeletorFicheiros/);
    for (const parte of ['Recibo.pdf', "openMeta('x1')", 'Nota.', 'Anexos']) assert.ok(sem.includes(parte), 'continua: ' + parte);
  });
});
