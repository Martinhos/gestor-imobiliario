// O ecrã «Confirma o teu email» deixa proteger a conta (KAN-537): passados
// os 7 dias sem confirmar, quem desconfia que alguém lhe entrou na conta
// termina as sessões nos outros aparelhos e muda a palavra-passe dali, sem
// confirmar o email. As janelas são as de sempre das Definições
// (partilha.js:CW.revokeSessions e CW.passwordModal), abertas por cima do
// ecrã; o desfecho diz-se no próprio ecrã, e o ecrã fica a tapar a app. Uma
// conta sem palavra-passe só tem o primeiro botão. Dentro dos 7 dias, ou com
// o email confirmado, nada disto aparece, e nas Definições o desfecho
// continua num aviso.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarTudo } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const CSS = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const depois = () => new Promise((r) => setImmediate(r));
const DIA = 86400000;

/* A app com a nuvem, uma sessão, e um DOM que só conhece o que se juntou ao
   body (o do arnês inventa um elemento para cada id, e o ecrã do email
   pensava que já estava aberto). Ao juntar o #cwEmail, os ids de dentro dele
   de que a app precisa passam a existir; remover tira-os. As chamadas à API
   e os avisos ficam registados.
   Recebe: respostas (opcional) — {'MÉTODO caminho': objeto} do que a API devolve.
   Devolve: {a, porId, chamadas, avisos}. */
function nuvemComPortao(respostas) {
  const a = carregarTudo();
  a.document.documentElement.style.removeProperty = () => {};
  a.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt' };
  const chamadas = [], avisos = [];
  a.api = (m, rota, corpo) => {
    chamadas.push([m, rota, corpo]);
    return Promise.resolve((respostas || {})[m + ' ' + rota] || { ok: true });
  };
  a.toast = (t) => { avisos.push(t); };
  a.pullNow = () => Promise.resolve();
  const porId = new Map();
  const doc = a.document;
  const criar = doc.createElement;
  const DENTRO = ['cweEndereco', 'cweProteger', 'cwe_info', 'cwe_err'];
  doc.createElement = (t) => {
    const el = criar(t);
    el.remove = () => {
      if (porId.get(el.id) !== el) return;
      porId.delete(el.id);
      if (el.id === 'cwEmail') DENTRO.forEach((id) => porId.delete(id));
    };
    return el;
  };
  doc.body.appendChild = (el) => {
    if (el.id) porId.set(el.id, el);
    if (el.id === 'cwEmail') DENTRO.forEach((id) => porId.set(id, criar('div')));
    return el;
  };
  doc.getElementById = (id) => porId.get(id) || null;
  return { a, porId, chamadas, avisos };
}

/* As janelas numa pilha observável (lib/dom.js:janelasFalsas), cada uma com
   as classes que a app lhe juntar.
   Recebe: a — a app.
   Devolve: as camadas abertas, pela ordem (cada uma com .classes, um Set). */
function janelasComClasses(a) {
  const abertas = janelasFalsas(a);
  const abre = a.openModal;
  a.openModal = (...x) => {
    const L = abre(...x);
    L.classes = new Set();
    L.el.classList = { add: (c) => L.classes.add(c), remove: (c) => L.classes.delete(c), contains: (c) => L.classes.has(c) };
    return L;
  };
  return abertas;
}

// o /api/me de uma conta por confirmar há 8 dias
const passados = (temPalavraPasse) => ({ id: 'EU', email: 'eu@exemplo.pt', emailConfirmado: false, confirmarAte: Date.now() - DIA, temPalavraPasse });

describe('o ecrã «Confirma o teu email» deixa proteger a conta', () => {
  test('passados os 7 dias, o ecrã tem os dois botões, numa secção com a frase, e os quatro de antes', () => {
    const { a, porId } = nuvemComPortao();
    a.pintarEmailPorConfirmar(passados(true));
    const ecra = porId.get('cwEmail');
    assert.ok(ecra, 'o ecrã abriu');
    const h = ecra.innerHTML;
    assert.match(h, /<section id="cweProteger" class="email-proteger" aria-label="Proteger a conta"><p class="email-proteger-txt">Achas que alguém entrou na tua conta\? Podes protegê-la já, sem confirmar o email\.<\/p>/);
    assert.ok(h.includes('data-click="CW.protegerNoPortao(\'sessoes\')">Terminar sessão nos outros aparelhos</button>'), 'terminar as sessões');
    assert.ok(h.includes('data-click="CW.protegerNoPortao(\'palavra\')">Mudar a palavra-passe</button>'), 'mudar a palavra-passe');
    for (const c of ['CW.reenviarConfirmacao()', 'CW.jaConfirmei()', 'CW.sairSemConfirmar()', 'CW.pedirAjudaSemConfirmar(event)']) {
      assert.ok(h.includes('data-click="' + c + '"'), 'continua lá: ' + c);
    }
    assert.doesNotMatch(h, /\sstyle=|\son[a-z]+=/, 'sem style= nem on…= (a CSP)');
  });

  test('uma conta sem palavra-passe (só Google, de teste) só tem o terminar as sessões', () => {
    const { a, porId } = nuvemComPortao();
    a.pintarEmailPorConfirmar(passados(false));
    const h = porId.get('cwEmail').innerHTML;
    assert.ok(h.includes('Terminar sessão nos outros aparelhos'));
    assert.ok(!h.includes('Mudar a palavra-passe'), 'sem palavra-passe, sem o botão');
  });

  test('aberto por um 403, pergunta ao /api/me se há palavra-passe e junta o botão', async () => {
    const { a, porId, chamadas } = nuvemComPortao({ 'GET /api/me': passados(true) });
    a.emailPorConfirmar();
    assert.ok(!porId.get('cwEmail').innerHTML.includes('Mudar a palavra-passe'), 'ainda sem saber, só o terminar as sessões');
    await depois();
    assert.deepEqual(chamadas.map((c) => c[0] + ' ' + c[1]), ['GET /api/me']);
    assert.ok(porId.get('cweProteger').innerHTML.includes('CW.protegerNoPortao(\'palavra\')'), 'a secção ganhou o botão');
  });

  test('terminar as sessões: a confirmação de sempre por cima do ecrã, o DELETE /api/me/sessions, o desfecho no ecrã, e o ecrã fica', async () => {
    const { a, porId, chamadas, avisos } = nuvemComPortao();
    a.pintarEmailPorConfirmar(passados(true));
    const abertas = janelasComClasses(a);
    a.CW.protegerNoPortao('sessoes');
    assert.equal(abertas.length, 1);
    assert.equal(abertas[0].t, 'Terminar as outras sessões', 'a janela do CW.revokeSessions');
    assert.ok(abertas[0].classes.has('sobre-email'), 'marcada para ficar por cima do ecrã');
    a._ok();
    await depois();
    assert.deepEqual(chamadas.map((c) => c[0] + ' ' + c[1]), ['DELETE /api/me/sessions']);
    assert.equal(porId.get('cwe_info').textContent, 'Sessões terminadas nos outros aparelhos.');
    assert.deepEqual(avisos, [], 'nenhum aviso por trás do ecrã');
    assert.ok(porId.get('cwEmail'), 'a conta continua no ecrã');
    assert.ok(a.CW.emailPorConfirmar, 'e continua por confirmar');
  });

  test('mudar a palavra-passe: a janela de sempre por cima do ecrã, o POST /api/me/password com a atual e a nova, o desfecho no ecrã, e o ecrã fica', async () => {
    const { a, porId, chamadas, avisos } = nuvemComPortao();
    a.pintarEmailPorConfirmar(passados(true));
    const abertas = janelasComClasses(a);
    a.CW.protegerNoPortao('palavra');
    assert.equal(abertas.length, 1);
    assert.equal(abertas[0].t, 'Mudar palavra-passe', 'a janela do CW.passwordModal');
    assert.ok(abertas[0].classes.has('sobre-email'));
    const campo = (id, v) => { const el = a.document.createElement('input'); el.id = id; el.value = v; porId.set(id, el); };
    campo('cw_pw_cur', 'Antiga-Chave-1!'); campo('cw_pw_new', 'Nova-Chave-2026#'); campo('cw_pw_new2', 'Nova-Chave-2026#'); campo('cw_pw_err', '');
    a.CW.savePassword();
    await depois();
    assert.deepEqual(JSON.parse(JSON.stringify(chamadas)), [['POST', '/api/me/password', { current: 'Antiga-Chave-1!', next: 'Nova-Chave-2026#' }]]);
    assert.equal(porId.get('cwe_info').textContent, 'Palavra-passe alterada. Os outros aparelhos têm de entrar de novo.');
    assert.deepEqual(avisos, [], 'nenhum aviso por trás do ecrã');
    assert.equal(abertas.length && a.modalStack.length, 0, 'a janela fechou');
    assert.ok(porId.get('cwEmail'), 'a conta continua no ecrã');
  });

  test('sem o ecrã aberto, os botões não fazem nada', () => {
    const { a } = nuvemComPortao();
    const abertas = janelasComClasses(a);
    a.CW.protegerNoPortao('sessoes');
    a.CW.protegerNoPortao('palavra');
    assert.equal(abertas.length, 0);
  });

  test('as janelas do proteger ficam entre o ecrã (198) e a entrada (200), e a que abre por cima delas também', () => {
    const ecra = Number((/\n\.email-portao\{[^}]*z-index:(\d+)/.exec(CSS) || [])[1]);
    const regra = /\.modal\.sobre-email,\.modal\.sobre-email~\.modal\{z-index:(\d+)\}/.exec(CSS);
    assert.equal(ecra, 198, 'o ecrã do email');
    assert.ok(regra, 'a regra das janelas por cima do ecrã');
    assert.ok(Number(regra[1]) > ecra && Number(regra[1]) < 200, 'acima do ecrã e abaixo da entrada: ' + regra[1]);
  });
});

describe('o controlo: o que não muda', () => {
  test('dentro dos 7 dias: a faixa, sem ecrã e sem os botões novos', () => {
    const { a, porId } = nuvemComPortao();
    const faixas = [];
    const ancora = a.document.createElement('div');
    ancora.parentNode = { insertBefore: (el) => { faixas.push(el); } };
    porId.set('hdrSync', ancora);
    a.pintarEmailPorConfirmar({ id: 'EU', email: 'eu@exemplo.pt', emailConfirmado: false, confirmarAte: Date.now() + 2 * DIA, temPalavraPasse: true });
    assert.ok(!porId.get('cwEmail'), 'sem ecrã');
    assert.equal(faixas.length, 1, 'a faixa');
    assert.ok(!faixas[0].innerHTML.includes('protegerNoPortao'), 'a faixa não ganha os botões');
  });

  test('confirmada: nem ecrã nem faixa', () => {
    const { a, porId } = nuvemComPortao();
    a.pintarEmailPorConfirmar({ id: 'EU', email: 'eu@exemplo.pt', emailConfirmado: true, confirmarAte: null, temPalavraPasse: true });
    assert.ok(!porId.get('cwEmail') && !porId.get('faixaEmail'));
  });

  test('nas Definições (sem o ecrã), o desfecho continua num aviso', async () => {
    const { a, avisos } = nuvemComPortao();
    janelasComClasses(a);
    a.CW.revokeSessions();
    a._ok();
    await depois();
    assert.deepEqual(avisos, ['Sessões terminadas nos outros aparelhos.']);
  });
});
