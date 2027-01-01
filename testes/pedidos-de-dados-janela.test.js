// «Os meus dados» na janela «Novo pedido» (KAN-525), ao lado do rascunho dos
// outros pedidos (KAN-534): o que se escreveu não se perde sem aviso.
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
const app = carregarTudo();
afterEach(() => repor(app));
const assentar = () => new Promise((r) => setTimeout(r, 5));
function montar(respostas) {
  const janelas = janelasFalsas(app, 'render'), pedidos = [], avisos = [], campos = {};
  app.modalStack.length = 0;
  // como a closeModal verdadeira: a camada que sai corre o aoFechar
  app.closeModal = (o) => { const M = app.modalStack.pop(); if (M && M.aoFechar) M.aoFechar(typeof o === 'string' ? o : ''); };
  app.toast = (m) => avisos.push(m);
  app.goSet = () => {}; app.go = () => {};
  app.api = (m, p, d) => { pedidos.push([m, p, d]); if (m === 'GET') return new Promise(() => {}); const r = (respostas || []).shift(); return r instanceof Error ? Promise.reject(r) : typeof r === 'function' ? r() : r ? Promise.resolve(r) : new Promise(() => {}); };
  app.CW.tickets = []; app.CW.user = { id: 'U1', email: 'a@x.pt' };
  const de = app.document.getElementById;
  app.document.getElementById = (id) => /^(pm|tk)_/.test(id) ? (campos[id] = campos[id] || { id, value: '', textContent: '', innerHTML: '', hidden: false, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} } }) : de.call(app.document, id);
  return { janelas, pedidos, avisos, campos };
}
const guardado = () => JSON.parse(app.localStorage.getItem('gi_aj_rascunhos:U1') || '{}');
const caiu = () => Object.assign(new Error('Sessão inválida.'), { status: 401 });

describe('KAN-525: a janela não perde o que se escreveu', () => {
  test('escrever em «Problema», passar a «Os meus dados» e enviar não perde o texto sem aviso', async () => {
    const j = montar([{ ok: true, id: 'x' }]);
    app.CW.newTicket('problema'); j.campos.tk_s.value = 'O gráfico'; j.campos.tk_b.value = 'Uma descrição comprida.';
    app.CW.ticketTipo('dados'); app.CW.dadosEscolher('copia'); app.CW.dadosEnviar(); await assentar();
    assert.ok(app.modalStack.length > 0 || (guardado().novo || {}).texto === 'Uma descrição comprida.', 'a janela fechou e o texto não ficou em lado nenhum');
  });
  test('um rascunho por enviar de outro dia não se apaga por enviar um pedido de dados', async () => {
    const j = montar([caiu(), { ok: true, id: 'x' }]);
    app.CW.newTicket('problema'); j.campos.tk_s.value = 'Antigo'; j.campos.tk_b.value = 'O texto que ficou.';
    app.CW.sendTicket(); await assentar();
    assert.equal(guardado().novo.texto, 'O texto que ficou.');
    app.modalStack.length = 0;
    app.CW.newTicket('dados'); j.campos.tk_s.value = 'Antigo'; j.campos.tk_b.value = 'O texto que ficou.'; app.CW.dadosEscolher('copia'); app.CW.dadosEnviar(); await assentar();
    assert.equal((guardado().novo || {}).texto, 'O texto que ficou.');
  });
  test('o texto que fica leva o id do envio que já se tentou: repeti-lo não o grava outra vez', async () => {
    const j = montar([caiu(), { ok: true, id: 'x' }]);
    app.CW.newTicket('problema'); j.campos.tk_s.value = 'Antigo'; j.campos.tk_b.value = 'O texto que ficou.';
    app.CW.sendTicket(); await assentar();
    const id = guardado().novo.id; app.modalStack.length = 0;
    app.CW.newTicket('dados'); j.campos.tk_s.value = 'Antigo'; j.campos.tk_b.value = 'O texto que ficou.'; app.CW.dadosEscolher('copia'); app.CW.dadosEnviar(); await assentar();
    assert.equal(guardado().novo.id, id);
  });
  test('nem por tocar no botão que leva às Definições', async () => {
    const j = montar([caiu()]);
    app.CW.newTicket('problema'); j.campos.tk_s.value = 'Antigo'; j.campos.tk_b.value = 'O texto que ficou.';
    app.CW.sendTicket(); await assentar(); app.modalStack.length = 0;
    app.CW.newTicket('dados'); j.campos.tk_s.value = 'Antigo'; j.campos.tk_b.value = 'O texto que ficou.'; app.CW.dadosEscolher('copia'); app.CW.dadosIr('dados');
    assert.equal((guardado().novo || {}).texto, 'O texto que ficou.');
  });
  test('fechar a janela a meio do envio e o envio falhar: a pessoa fica a saber', async () => {
    let falhar; const j = montar([() => new Promise((_, mau) => { falhar = mau; })]);
    app.CW.newTicket('dados'); app.CW.dadosEscolher('apagar'); app.CW.dadosEnviar();
    app.closeModal('x'); falhar(new Error('Sem rede.')); await assentar();
    assert.ok(j.avisos.length > 0, 'nenhum aviso');
  });
  test('a sessão acaba a meio do envio: o texto de «Corrigir» volta ao reabrir', async () => {
    const j = montar([caiu()]);
    app.CW.newTicket('dados'); app.CW.dadosEscolher('corrigir'); j.campos.tk_dt.value = 'O meu email mudou, e mais coisas.';
    app.CW.dadosEnviar(); await assentar();
    assert.match(JSON.stringify(guardado()), /O meu email mudou/);
  });
  test('e volta escrito ao abrir «Os meus dados», com o aviso de que ficou por enviar', async () => {
    const j = montar([caiu()]);
    app.CW.newTicket('dados'); app.CW.dadosEscolher('corrigir'); j.campos.tk_dt.value = 'O meu email mudou.';
    app.CW.dadosEnviar(); await assentar(); app.modalStack.length = 0;
    j.campos.tk_dt.value = ''; j.campos.tk_dados.innerHTML = '';
    app.CW.newTicket('dados');
    assert.equal(j.campos.tk_dt.value, 'O meu email mudou.');
    assert.match(j.campos.tk_dados.innerHTML, /Este é o texto que ficou por enviar/);
    assert.equal(app.CW._tkDireito, 'corrigir');
  });
  test('dois toques em Enviar: um pedido', async () => {
    const j = montar([]);
    app.CW.newTicket('dados'); app.CW.dadosEscolher('copia'); app.CW.dadosEnviar();
    assert.equal(j.campos.tk_enviar.disabled, true);
    assert.deepEqual(j.pedidos.filter((p) => p[0] === 'POST').map((p) => p[1]), ['/api/tickets/dados']);
  });
});
