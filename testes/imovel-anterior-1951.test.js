// O prédio anterior a 1951 (KAN-348): uma seleção na ficha do imóvel, por
// baixo da licença de utilização, em vez de um «Não exigível» que era preciso
// adivinhar. Quem já o escreveu continua servido: a ficha mostra a seleção
// ligada. Uma licença a sério ganha sempre, e a seleção não a apaga. O campo só
// existe numa casa onde alguém o ligou: abrir a app com uma casa de antes não
// envia nada, e a escolha chega a quem colabora só a ver a ficha. As frases do
// PDF estão em contrato-pdf-estilo.test.js.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, casa, comproprietario, cargo, darCargo } from './lib/api.js';
import { carregarTudo, limpar, repor, elementos } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarTudo({ hoje: '2026-12-25' });
const el = elementos(app);
afterEach(() => repor(app));

const tem = (o) => Object.prototype.hasOwnProperty.call(o, 'anterior1951');

/* Sem nuvem: a Ana com o imóvel P1, as janelas numa pilha observável.
   Recebe: campos — os do imóvel, a juntar.
   Devolve: nada — mexe na db. */
function local(campos) {
  limpar(app);
  app.CW.user = null;
  janelasFalsas(app, 'paintThumbs', 'render', 'buildNav', 'save', 'syncPropRecs', 'syncAllLoanRecs', 'toast');
  app.crescerEmAltura = (q, f) => f();
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Ana' })];
  app.db.properties = [app.normProp(Object.assign({ id: 'P1', name: 'T2 Arroios', ownerIds: ['O1'] }, campos || {}))];
}

/* A seleção no formulário de um imóvel.
   Recebe: campos — os do imóvel.
   Devolve: {html, ligada} — ligada é null quando a seleção não aparece. */
function selecao(campos) {
  app._imvForaPT = null;
  app.pForm = app.normProp(Object.assign({ id: 'N1', name: 'Casa' }, campos));
  app.imvForaIniciar('p', app.pForm.comproprietariosFora);
  const html = app.propBody(), m = /<input type="checkbox" role="switch" id="p_anterior1951"( checked)?/.exec(html);
  return { html, ligada: m ? !!m[1] : null };
}

/* Abre o formulário do P1 com o que ele tem, muda o que se pede e guarda.
   Recebe: v — {licence, ligada}; o que falta fica como o formulário o abre.
   Devolve: o imóvel gravado. */
function guardar(v) {
  const antes = app.prop('P1');
  app.propModal('P1');
  el.p_name.value = 'T2 Arroios';
  el.p_licence.value = antes.licence;
  el.p_anterior1951.checked = app.imvAnterior1951(antes);
  if ('licence' in v) el.p_licence.value = v.licence;
  if ('ligada' in v) { el.p_anterior1951.checked = v.ligada; app.imvAnterior1951Mudou(); }
  app.onSave();
  return app.prop('P1');
}

describe('a seleção na ficha do imóvel', () => {
  test('aparece por baixo da licença, desligada, com a data da lei na ajuda', () => {
    local();
    const { html, ligada } = selecao({});
    assert.equal(ligada, false);
    assert.ok(html.indexOf('id="p_licence"') < html.indexOf('id="p_anterior1951"') && html.indexOf('id="p_anterior1951"') < html.indexOf('id="p_energyCert"'), 'junto à licença');
    assert.match(html, /> O prédio é anterior a 1951<\/label>\s*<div class="hint[^"]*" id="p_anterior1951_dica">Liga se foi construído antes de 7 de agosto de 1951: para habitação, a lei não exige a licença[^<]*Junta-lhe um documento autêntico, como uma certidão, com a data da construção\./);
  });

  test('ligada pelo campo ou pelo «Não exigível» de antes; uma licença a sério fica à vista com ela', () => {
    local();
    assert.equal(selecao({ anterior1951: true }).ligada, true);
    for (const licence of ['Não exigível', 'não é exigivel (prédio de 1940)']) assert.equal(selecao({ licence }).ligada, true, licence);
    const { html, ligada } = selecao({ anterior1951: true, licence: 'Alvará n.º 26/2013' });
    assert.equal(ligada, true);
    assert.match(html, /id="p_licence" value="Alvará n\.º 26\/2013"/);
    assert.equal(selecao({ licence: 'Alvará n.º 26/2013' }).ligada, false);
  });

  test('fora de Portugal não se pergunta, a não ser que já esteja ligada', () => {
    local();
    assert.equal(selecao({ pais: 'Espanha' }).ligada, null);
    assert.equal(selecao({ pais: 'Espanha', anterior1951: true }).ligada, true);
  });

  test('a ficha diz «prédio anterior a 1951»', () => {
    local({ anterior1951: true });
    assert.match(app.propFicha('P1'), /prédio anterior a 1951/);
    local({ licence: 'Alvará n.º 26/2013' });
    assert.doesNotMatch(app.propFicha('P1'), /anterior a 1951/);
  });
});

describe('guardar', () => {
  test('ligar grava, e não toca numa licença a sério', () => {
    local({ licence: 'Alvará n.º 26/2013' });
    const p = guardar({ ligada: true });
    assert.equal(p.anterior1951, true);
    assert.equal(p.licence, 'Alvará n.º 26/2013');
    assert.equal(app.ctPdfLicencaNaoExigivel(p), false, 'a licença escrita ganha no contrato');
    assert.equal(guardar({ ligada: false }).licence, 'Alvará n.º 26/2013', 'desligar também não');
  });

  test('desligar grava false; com o «Não exigível» de antes, o texto sai com ela', () => {
    local({ anterior1951: true });
    assert.equal(guardar({ ligada: false }).anterior1951, false);
    local({ licence: 'Não exigível' });
    const p = guardar({ ligada: false });
    assert.equal(p.licence, '');
    assert.equal(app.imvAnterior1951(p), false, 'e não volta a ligar-se');
  });

  test('mexer noutra coisa não dá o campo a uma casa que não o tem, nem ligar e desligar antes de guardar', () => {
    local();
    assert.equal(tem(guardar({ licence: 'Alvará n.º 1/2020' })), false);
    app.propModal('P1');
    el.p_name.value = 'T2 Arroios';
    el.p_anterior1951.checked = true; app.imvAnterior1951Mudou();
    assert.equal(app.pForm.anterior1951, true);
    el.p_anterior1951.checked = false; app.imvAnterior1951Mudou();
    app.onSave();
    assert.equal(tem(app.prop('P1')), false);
  });
});

/* ------------------------------------------------------------- a nuvem */

/* Um aparelho com a app inteira ligada ao servidor de teste.
   Recebe: env; quem — a conta com sessão.
   Devolve: {app, casas} — casas são as operações às fichas enviadas. */
function aparelho(env, quem) {
  const a = carregarTudo({ hoje: '2026-12-25' }), casas = [];
  a.fetch = async (url, opts) => {
    opts = opts || {};
    const corpo = opts.body ? JSON.parse(opts.body) : undefined;
    if (url === '/api/sync') casas.push(...corpo.ops.filter((o) => o.scope === 'house' && (!o.kind || o.kind === 'house')));
    return pedir(env, { token: quem.token }, url, opts.method || 'GET', corpo);
  };
  for (const n of ['toast', 'setSyncBadge', 'render', 'buildNav', 'closeAllModals', 'subirPendentes']) a[n] = () => {};
  a.CW.user = { id: quem.id, name: quem.name, email: quem.email, token: quem.token };
  return { app: a, casas };
}
const ler = async (a) => { await a.pullNow(true); a.clearTimeout(a.pushTimer); };
const enviar = async (a) => { a.clearTimeout(a.pushTimer); await a.pushNow(); a.clearTimeout(a.pushTimer); };
const naBase = async (env) => JSON.parse((await env.DB.prepare('SELECT data FROM houses WHERE id = ?').bind('H1').first()).data);
/* Liga ou desliga a seleção da H1 como o formulário a grava. */
const escolher = (a, v) => { const i = a.db.properties.findIndex((p) => p.id === 'H1'); a.db.properties[i] = a.normProp(Object.assign({}, JSON.parse(JSON.stringify(a.db.properties[i])), { anterior1951: v })); };

describe('a sincronização de um campo novo', () => {
  test('uma casa de antes não ganha o campo ao normalizar; o que não for true é false', () => {
    assert.equal(tem(app.normProp({ id: 'x' })), false);
    assert.equal(tem(app.normProp({ id: 'x', licence: 'Não exigível' })), false);
    assert.equal(app.normProp({ id: 'x', anterior1951: true }).anterior1951, true);
    for (const lixo of [false, null, 'sim', 1, { a: 1 }]) assert.equal(app.normProp({ id: 'x', anterior1951: lixo }).anterior1951, false, JSON.stringify(lixo));
  });

  test('abrir a app com casas de antes não envia a ficha, nem ao ler nem no arranque seguinte', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await casa(env, A, 'H1', { name: 'T2', address: 'Rua A', licence: 'Não exigível' });
    await casa(env, A, 'H2', { name: 'T3', address: 'Rua B' });
    const { app: a, casas } = aparelho(env, A);
    await ler(a); await enviar(a);
    a.loadSnap();                         // a app reabre: o retrato e as bases vêm do aparelho
    await enviar(a); await ler(a); await enviar(a);
    assert.deepEqual(casas, []);
    // o controlo: uma mudança a sério sobe, e só a dessa casa
    escolher(a, true); await enviar(a);
    assert.equal(casas.length, 1);
    assert.equal((await naBase(env)).anterior1951, true);
    assert.equal((await naBase(env)).licence, 'Não exigível');
  });

  test('ligar num aparelho não apaga o que outra conta mudou na mesma casa; o desligar chega aos dois', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bia');
    await casa(env, A, 'H1', { name: 'T2', address: 'Rua A' });
    await comproprietario(env, A, B, ['H1']);
    const a = aparelho(env, A), b = aparelho(env, B);
    await ler(a.app); await ler(b.app);
    b.app.db.properties[0].notes = 'da Bia'; await enviar(b.app);
    escolher(a.app, true); await enviar(a.app);
    let d = await naBase(env);
    assert.deepEqual([d.anterior1951, d.notes], [true, 'da Bia']);
    await ler(b.app);
    assert.equal(b.app.db.properties[0].anterior1951, true);
    escolher(b.app, false); await enviar(b.app); await ler(a.app);
    assert.equal(a.app.imvAnterior1951(a.app.db.properties[0]), false);
  });

  test('um colaborador que só vê a ficha recebe a escolha; um com «Editar a ficha» liga e desliga', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), V = await conta(env, 'Vera'), E = await conta(env, 'Eva');
    await casa(env, A, 'H1', { name: 'T2', address: 'Rua A', anterior1951: true });
    await darCargo(env, A, V, await cargo(env, A, 'Só ver', ['visit.view'], 'r-ver'), ['H1']);
    await darCargo(env, A, E, await cargo(env, A, 'Ficha', ['house.edit'], 'r-ficha'), ['H1']);
    const st = await resp(pedir(env, V, '/api/state'));
    assert.match(JSON.stringify(st), /"anterior1951":true/, 'o servidor manda-o a quem só vê');
    const v = aparelho(env, V), e = aparelho(env, E);
    await ler(v.app); await ler(e.app);
    assert.match(v.app.propFicha('H1'), /prédio anterior a 1951/);
    escolher(e.app, false); await enviar(e.app);
    assert.equal((await naBase(env)).anterior1951, false, 'desligar chega ao servidor');
    escolher(e.app, true); await enviar(e.app);
    assert.equal((await naBase(env)).anterior1951, true);
  });
});
