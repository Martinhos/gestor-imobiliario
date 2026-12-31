// As notificações no telemóvel, do lado da página, depois do KAN-527-13: o
// cartão e a janela dizem a verdade («Ligadas» só com o registo feito, «A
// ligar…» a meio, «Não deu para ligar» com «Tentar outra vez» numa falha);
// uma falha relata-se ao servidor uma vez por código, sem identificadores; o
// nome é «Notificações» na página, na Política e nas Novidades; e a janela já
// não fala do Firebase, da Google nem dos Estados Unidos: liga à Política de
// Privacidade, onde isso está. A app inteira, nuvem incluída, com a ponte
// simulada.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { carregarTudo, repor } from './arnes.js';

const require = createRequire(import.meta.url);
const app = carregarTudo();
// o push.js entra no arnês com a nuvem; até lá, carrega-se aqui, no mesmo contexto
if (typeof app.avtEstado !== 'function') {
  vm.runInContext(readFileSync(new URL('../web/cloud/push.js', import.meta.url), 'utf8'), app.__ctx, { filename: 'cloud/push.js' });
}
afterEach(() => repor(app));
afterEach(() => zerarNotificacoes());

const SEM_EM_LINHA = /\sstyle=|\son[a-z]+\s*=/i;
const POLITICA = /<a href="#" data-toca="camada" data-click="CW\.readDoc\(event,'privacidade'\)">Política de Privacidade<\/a>/;

/* Devolve o push.js, a sessão e o aparelho ao estado do arranque.
   Devolve: nada. */
function zerarNotificacoes() {
  vm.runInContext('avtPerguntou=false;avtEsperaSim=false;avtViuNoArranque=false;avtContaLida="";clearTimeout(avtTempo);avtTempo=null;avtTentativas=0;' +
    'modalStack.length=0;CW.user=null;CW._pulled=false;tab="dashboard";setPage="";', app.__ctx);
  try { app.localStorage.removeItem('gi_avt_relatados'); } catch (e) { /* sem armazenamento */ }
}

/* A ponte da APK 36.0 simulada: o estado e o diagnóstico são os que o teste
   disser, e cada chamada fica registada.
   Recebe: estado — o de avisosEstado; diag — o objeto do avisosDiagnostico
   (ou um texto, dado tal e qual).
   Devolve: { chamadas, ponte }. */
function ponteNova(estado = 'desligados', diag = { codigo: '', mensagem: '' }) {
  const chamadas = [];
  const p = {
    estado, diag, perguntado: false,
    avisosEstado() { chamadas.push('estado'); return p.estado; },
    avisosPerguntado() { return p.perguntado; },
    avisosLigar() { chamadas.push('ligar'); p.perguntado = true; },
    avisosDesligar() { chamadas.push('desligar'); p.perguntado = true; },
    avisosDiagnostico() { chamadas.push('diagnostico'); return typeof p.diag === 'string' ? p.diag : JSON.stringify(p.diag); },
    versaoApk() { return '36.0-dev'; },
  };
  app.Android = p;
  return { chamadas, ponte: p };
}

/* Os avisos (toast) e os relatos de erro (reportErr) que a página faz.
   Devolve: { toasts, relatos }. */
function ouvir() {
  const toasts = [], relatos = [];
  app.toast = (m) => toasts.push(m);
  app.reportErr = (msg, detalhe) => relatos.push({ msg, detalhe });
  return { toasts, relatos };
}

/* O HTML da página «Notificações» das Definições, com o estado de agora.
   Devolve: o texto. */
const cartao = () => app.avtCartao();

describe('a página diz a verdade: «Ligadas» só com o registo feito', () => {
  test('«a-ligar» é «A ligar…», com «Desligar»', () => {
    ponteNova('a-ligar');
    const h = cartao();
    assert.match(h, /A ligar…/);
    assert.doesNotMatch(h, /Ligadas:/);
    assert.match(h, /data-click="avtMudarNasDefinicoes\(\)">Desligar</);
  });

  test('«falhou» é «Não deu para ligar», com «Tentar outra vez» e «Desligar»', () => {
    ponteNova('falhou', { codigo: 'registo-falhou', mensagem: 'x' });
    ouvir();
    const h = cartao();
    assert.match(h, /Não deu para ligar/);
    assert.doesNotMatch(h, /Ligadas:/);
    assert.match(h, /class="btn primary" data-toca="dados" data-click="avtMudarNasDefinicoes\(\)">Tentar outra vez</);
    assert.match(h, /class="btn" data-toca="dados" data-click="avtMudarNasDefinicoes\('desligar'\)">Desligar</);
    assert.ok(!SEM_EM_LINHA.test(h));
  });

  test('só «ligados» diz «Ligadas»', () => {
    const { ponte: p } = ponteNova('ligados');
    assert.match(cartao(), /Ligadas: a app avisa-te neste telemóvel/);
    for (const e of ['a-ligar', 'falhou', 'desligados', 'sem-permissao']) {
      p.estado = e;
      assert.doesNotMatch(cartao(), /Ligadas:/, e);
    }
  });

  test('«Tentar outra vez» volta a chamar o ligar; o «Desligar» de uma falha desliga', () => {
    const { chamadas } = ponteNova('falhou');
    ouvir();
    assert.equal(app.avtMudarNasDefinicoes(), true);
    assert.equal(app.avtMudarNasDefinicoes('desligar'), true);
    assert.deepEqual(chamadas.filter((c) => c === 'ligar' || c === 'desligar'), ['ligar', 'desligar']);
  });

  test('o «Ativar» só diz que ficou ligado quando o registo se fez; numa falha diz que não deu', () => {
    const { ponte: p } = ponteNova('desligados');
    const { toasts } = ouvir();
    app.avtLigar();
    p.estado = 'a-ligar';
    app.__avisosTelemovel('a-ligar');
    assert.deepEqual(toasts, [], 'a ligar ainda não é ligado');
    p.estado = 'ligados';
    app.__avisosTelemovel('ligados');
    assert.deepEqual(toasts, ['Notificações ativadas neste telemóvel.']);
    app.avtLigar();
    p.estado = 'falhou';
    p.diag = { codigo: 'servidor-401', mensagem: '' };
    app.__avisosTelemovel('falhou');
    assert.deepEqual(toasts.slice(1), ['Não deu para ligar as notificações. Tenta outra vez em Definições → Notificações.']);
  });

  test('a ponte aceita os estados novos e só esses', () => {
    const { ponte: p } = ponteNova();
    for (const e of ['ligados', 'a-ligar', 'falhou', 'desligados', 'sem-permissao']) { p.estado = e; assert.equal(app.avtEstado(), e); }
    p.estado = 'ligadas';
    assert.equal(app.avtEstado(), 'indisponivel');
  });
});

describe('uma falha relata-se ao servidor, uma vez por código, sem identificadores', () => {
  test('o código e a mensagem limpa vão no relato, com a versão da APK', () => {
    ponteNova('falhou', { codigo: 'instalacao-falhou', mensagem: 'FirebaseInstallationsException: API key not valid. Please pass a valid API key.' });
    const { relatos } = ouvir();
    app.__avisosTelemovel('falhou');
    assert.equal(relatos.length, 1);
    assert.equal(relatos[0].msg, 'push: instalacao-falhou (FirebaseInstallationsException: API key not valid. Please pass a valid API key.)');
    assert.match(relatos[0].detalhe, /^APK 36\.0-dev\nestado: falhou\ncódigo: instalacao-falhou\nmensagem: /);
  });

  test('nunca o identificador, a sessão, a chave nem um JWT, mesmo que a ponte os mande', () => {
    const fid = 'dAbCdEfGhIjKlMnOpQrStU';
    const sessao = 'f0'.repeat(32);
    const chave = 'AIzaSy' + 'Q'.repeat(33);
    ponteNova('falhou', { codigo: 'registo-falhou', mensagem: 'IOException ' + fid + ' gi_session=' + sessao + ' key=' + chave + ' eyJhbGciOi.eyJzdWIi.sig' });
    const { relatos } = ouvir();
    app.__avisosTelemovel('falhou');
    assert.equal(relatos.length, 1);
    const tudo = relatos[0].msg + '\n' + relatos[0].detalhe;
    for (const s of [fid, sessao, chave, 'eyJhbGciOi', 'eyJzdWIi']) assert.ok(!tudo.includes(s), 'saiu: ' + s);
    assert.match(tudo, /^push: registo-falhou \(IOException \(\.\.\.\) \(\.\.\.\) \(\.\.\.\) \(\.\.\.\)\)\n/, 'a classe fica; o resto sai');
  });

  test('uma vez por código: a mesma falha não volta, outra relata-se, e depois de ligar volta a contar', () => {
    const { ponte: p } = ponteNova('falhou', { codigo: 'sem-sessao', mensagem: '' });
    const { relatos } = ouvir();
    app.__avisosTelemovel('falhou');
    app.__avisosTelemovel('falhou');
    assert.deepEqual(relatos.map((r) => r.msg), ['push: sem-sessao']);
    p.diag = { codigo: 'servidor-401', mensagem: '' };
    app.__avisosTelemovel('falhou');
    assert.deepEqual(relatos.map((r) => r.msg), ['push: sem-sessao', 'push: servidor-401']);
    p.estado = 'ligados';
    app.__avisosTelemovel('ligados');
    p.estado = 'falhou';
    app.__avisosTelemovel('falhou');
    assert.equal(relatos.length, 3, 'ligou entretanto: a falha nova relata-se');
  });

  test('sem falha não relata; e um diagnóstico estranho, ou a APK 35.0 sem ele, não relata', () => {
    const { ponte: p } = ponteNova('a-ligar', { codigo: 'a-pedir-id', mensagem: '' });
    const { relatos } = ouvir();
    app.__avisosTelemovel('a-ligar');
    p.estado = 'ligados';
    app.__avisosTelemovel('ligados');
    p.estado = 'falhou';
    p.diag = '<script>';
    app.__avisosTelemovel('falhou');
    p.diag = { codigo: 'Com Espaços', mensagem: 'x' };
    app.__avisosTelemovel('falhou');
    delete p.avisosDiagnostico;
    app.__avisosTelemovel('falhou');
    assert.deepEqual(relatos, []);
  });

  test('a falha que a APK já tinha guardada relata-se no primeiro render com sessão', () => {
    ponteNova('falhou', { codigo: 'sem-firebase', mensagem: '' });
    const { relatos } = ouvir();
    app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' };
    app.avtCartao();
    assert.equal(relatos.length, 0, 'pintar a página não relata');
    vm.runInContext('render()', app.__ctx);
    vm.runInContext('render()', app.__ctx);
    assert.deepEqual(relatos.map((r) => r.msg), ['push: sem-firebase']);
  });
});

/* O ecrã com um portão da conta à frente (o #cwTerms ou o #cwEmail), ou sem ele.
   Recebe: id — o do portão, ou '' para nenhum.
   Devolve: nada. */
const acharNoEcra = app.document.getElementById;
function portao(id) {
  app.document.getElementById = (x) => (x !== 'cwTerms' && x !== 'cwEmail' ? acharNoEcra.call(app.document, x)
    : x === id ? { remove() { portao(''); } } : null);
}

describe('os Termos por aceitar não são uma falha das notificações (KAN-567)', () => {
  const RECUSA = { codigo: 'servidor-403', mensagem: '' };
  const comSessao = () => { app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' }; };

  test('antes de se saber da conta, e com o portão à frente, a recusa não se relata', () => {
    for (const id of ['cwTerms', 'cwEmail']) {
      zerarNotificacoes();
      const { chamadas } = ponteNova('falhou', RECUSA);
      const { relatos } = ouvir();
      comSessao(); portao('');
      vm.runInContext('render()', app.__ctx);
      app.__avisosTelemovel('falhou');
      assert.deepEqual(relatos, [], 'o /api/me ainda não respondeu');
      portao(id);
      app.avtContaPronta();
      app.__avisosTelemovel('falhou');
      assert.deepEqual(relatos, [], id);
      assert.ok(!chamadas.includes('ligar'), 'e com o portão à frente não se insiste');
    }
  });

  test('aceitar os Termos volta a pedir o registo, calado; e ligou', async () => {
    const { chamadas, ponte: p } = ponteNova('falhou', RECUSA);
    const { relatos, toasts } = ouvir();
    comSessao(); portao('cwTerms');
    app.avtContaPronta();
    app.lockScroll = () => {};
    app.api = () => Promise.resolve({});
    app.CW.acceptTerms();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(chamadas.filter((c) => c === 'ligar').length, 1);
    p.estado = 'ligados'; p.diag = { codigo: 'registado', mensagem: '' };
    app.__avisosTelemovel('ligados');
    assert.deepEqual(relatos, []);
    assert.deepEqual(toasts, ['Termos aceites.'], 'sem um aviso que a pessoa não pediu');
  });

  test('confirmar o email também', () => {
    const { chamadas } = ponteNova('falhou', RECUSA);
    ouvir(); comSessao(); portao('cwEmail');
    app.avtContaPronta();
    app.syncCycle = () => {}; app.lockScroll = () => {};
    app.largarEmailPorConfirmar = () => portao('');
    app.pintarEmailPorConfirmar({ emailConfirmado: true });
    assert.equal(chamadas.filter((c) => c === 'ligar').length, 1);
  });

  test('sem portão nenhum, a recusa pede-se outra vez uma vez, e se voltar relata-se', () => {
    const { chamadas } = ponteNova('falhou', RECUSA);
    const { relatos } = ouvir();
    comSessao(); portao('');
    assert.equal(app.avtContaPronta(), true);
    assert.deepEqual(relatos, []);
    app.__avisosTelemovel('falhou');
    app.__avisosTelemovel('falhou');
    assert.deepEqual(relatos.map((r) => r.msg), ['push: servidor-403']);
    assert.equal(chamadas.filter((c) => c === 'ligar').length, 1);
  });

  test('nunca liga sem o sim: desligadas, sem permissão ou com outra falha, não pede nada', () => {
    for (const [e, codigo] of [['desligados', ''], ['sem-permissao', ''], ['ligados', 'registado'], ['falhou', 'sem-rede']]) {
      const { chamadas } = ponteNova(e, { codigo, mensagem: '' });
      ouvir(); comSessao(); portao('');
      assert.equal(app.avtContaPronta(), false, e);
      assert.ok(!chamadas.includes('ligar'), e);
    }
  });
});

describe('a janela e o cartão sem o Firebase nem a Google, com a ligação à Política', () => {
  test('a janela: o que chega, onde se desliga e a Política; nada do Firebase, da Google nem dos Estados Unidos', () => {
    ponteNova();
    const abertas = [];
    app.rstOpenModalDeAntes = (t, b, f) => { const L = { t, b, f, el: { classList: { add() {} }, getAttribute: () => null, querySelector: () => null } }; app.modalStack.push(L); abertas.push(L); return L; };
    app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' };
    const L = app.avtPerguntar();
    assert.ok(L);
    assert.equal(L.t, 'Notificações');
    assert.doesNotMatch(L.b + L.f, /Firebase|Google|Estados Unidos|EUA/i);
    assert.match(L.b, /como um pedido da equipa para a ver/, 'o que chega');
    assert.match(L.b, /Desligas quando quiseres em Definições → Notificações/, 'onde se desliga');
    assert.match(L.b, POLITICA, 'quem quiser saber mais, tem a Política');
    assert.doesNotMatch(L.b + L.f, /!/);
    assert.ok(!SEM_EM_LINHA.test(L.b + L.f));
  });

  test('o cartão: o mesmo, sem o Firebase nem a Google, com a Política', () => {
    for (const e of ['ligados', 'a-ligar', 'falhou', 'desligados', 'sem-permissao']) {
      ponteNova(e);
      ouvir();
      const h = cartao();
      assert.doesNotMatch(h, /Firebase|Google|Estados Unidos/, e);
      assert.match(h, POLITICA, e);
    }
  });
});

describe('o nome é «Notificações» (KAN-527-13)', () => {
  test('na página: o título, o caminho das Definições e os avisos', () => {
    const t = app.avtTextos;
    assert.equal(t.titulo, 'Notificações');
    for (const [k, v] of Object.entries(t)) {
      assert.doesNotMatch(v, /\bavisos?\b|Avisos? no telemóvel/i, k + ': ' + v);
    }
    for (const k of ['desligar', 'avisoNao', 'avisoNaoLigou']) assert.match(t[k], /Definições → Notificações/, k);
    ponteNova('desligados');
    assert.equal(app.SUBPAGE.notificacoes.label, 'Notificações', 'o cabeçalho da página');
    assert.match(cartao(), /class="title">Neste telemóvel</);
  });

  test('na Política: o nome e o caminho das Definições; o resto do texto legal fica', () => {
    const janela = {};
    new Function('window', readFileSync(new URL('../web/legal.js', import.meta.url), 'utf8'))(janela);
    const P = janela.LEGAL.privacidade.replace(/<[^>]+>/g, '');
    assert.doesNotMatch(P, /Avisos no telemóvel|avisos no telemóvel|avisos para o telemóvel/);
    assert.match(P, /Notificações no telemóvel, só se usares a app para Android/);
    assert.match(P, /Desligas quando quiseres em Definições → Notificações, na app, ou nas definições de notificações do Android/);
    assert.match(P, /Firebase Cloud Messaging/, 'quem entrega continua na Política');
  });

  test('nas Novidades da v123', () => {
    const { AVISOS } = require('../web/avisos.js');
    const v123 = AVISOS.find((a) => a.v === 123);
    assert.ok(v123);
    assert.equal(v123.titulo, 'Notificações');
    assert.equal(v123.seccoes[0].titulo, 'Notificações');
    const texto = JSON.stringify(v123);
    assert.doesNotMatch(texto, /Avisos no telemóvel/);
    assert.match(texto, /Definições › Notificações/);
  });
});
