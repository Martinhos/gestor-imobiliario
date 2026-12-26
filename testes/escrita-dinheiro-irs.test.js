// As palavras do dinheiro e do IRS: cada coisa tem um nome só e escreve-se da
// mesma maneira nos Movimentos, nos Planeados, nos Créditos, na Análise, nas
// Definições, no IRS e nas notificações do telemóvel. Cada teste chama a
// função que escreve o texto e confere o que a pessoa lê (a auditoria de
// textos de 2026-12-10).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const HOJE = '2026-12-10';
const app = carregarApp({ hoje: HOJE });
afterEach(() => repor(app));

/* O que se lê de um pedaço de HTML: sem etiquetas e com os espaços juntos.
   Recebe: html — o HTML. Devolve: o texto. */
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();

/* Uma base com o imóvel P1 da Ana, e o que pinta e grava calado.
   Devolve: {avisos, perguntas, janelas} — o que os toasts disseram, as
   confirmações pedidas ({txt, sim}) e as janelas abertas ({t, b, gravar}). */
function monta() {
  limpar(app);
  app.modalStack.length = 0;
  app.localStorage.clear();
  app.db.owners = [app.normPerson({ id: 'ana', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Arroios', ownerIds: ['ana'], use: 'investimento' })];
  const o = { avisos: [], perguntas: [], janelas: [] };
  for (const n of ['render', 'buildNav', 'save', 'closeModal', 'closeAllModals']) app[n] = () => {};
  app.toast = (m) => { o.avisos.push(m); };
  app.confirmModal = (t, h, sim) => { o.perguntas.push({ txt: lido(h), sim }); };
  app.openModal = (t, b, f, gravar) => { o.janelas.push({ t, b: lido(b), gravar }); };
  return o;
}

/* Os lembretes que a app entrega ao telemóvel.
   Devolve: a lista de {title, text}. */
function lembretes() {
  let lista = null;
  app.setTimeout = (f) => { f(); return 1; };
  app.clearTimeout = () => {};
  app.window.Android = { scheduleReminders: (j) => { lista = JSON.parse(j); } };
  try { app.scheduleReminders(); } finally { delete app.window.Android; }
  return [...lista];
}

describe('KAN-287: as aspas são as angulares, «…»', () => {
  test('nas notificações de um planeado', () => {
    monta();
    app.db.recurring = [app.normRec({ id: 'R1', name: 'Condomínio', every: 'month', next: '2099-01-08', tx: { kind: 'expense', amount: 40, propertyId: 'P1' } })];
    assert.deepEqual(lembretes().map((x) => lido(x.text)), [
      '«Condomínio» (40,00 €) entrou hoje para os movimentos por confirmar.',
      '«Condomínio» (40,00 €) passou o prazo sem confirmação.']);
  });

  test('ao apagar um grupo e um modelo, e na conta dos saldos', () => {
    const o = monta();
    app.db.groups = [app.normGroup({ id: 'G1', name: 'Família', type: 'owner', memberIds: ['ana'] })];
    app.db.templates = [app.normTpl({ id: 'M1', name: 'Limpeza', kind: 'expense' })];
    app.delGroup('G1');
    app.delTpl('M1');
    assert.match(o.perguntas[0].txt, /^Apagar o grupo «Família»\?/);
    assert.equal(o.perguntas[1].txt, 'Apagar o modelo «Limpeza»?');
  });
});
