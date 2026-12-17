// Os avisos no telemóvel do lado da página (web/cloud/push.js): a janela
// «Avisos no telemóvel» abre uma vez, depois de entrar e com o ecrã livre, só
// na app para Android com os avisos (a ponte Android.avisosEstado); diz o que
// chega, que passa pela Google nos Estados Unidos e onde se desliga; «Agora
// não» (ou fechá-la) não regista nada e não volta a perguntar; «Ativar» é o
// único caminho para o registo. O cartão «Avisos no telemóvel» das
// Definições mostra o estado e liga ou desliga. A ponte só leva o estado,
// nunca o identificador. A app inteira, nuvem incluída, com a ponte simulada.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { carregarTudo, repor } from './arnes.js';

const app = carregarTudo();
// o push.js entra no arnês com a nuvem; até lá, carrega-se aqui, no mesmo contexto
if (typeof app.avtEstado !== 'function') {
  vm.runInContext(readFileSync(new URL('../web/cloud/push.js', import.meta.url), 'utf8'), app.__ctx, { filename: 'cloud/push.js' });
}
afterEach(() => repor(app));
afterEach(() => zerar());

const SEM_EM_LINHA = /\sstyle=|\son[a-z]+\s*=/i;

/* Devolve o push.js e a sessão ao estado do arranque.
   Devolve: nada. */
function zerar() {
  vm.runInContext('avtPerguntou=false;avtEsperaSim=false;clearTimeout(avtTempo);avtTempo=null;avtTentativas=0;' +
    'modalStack.length=0;CW.user=null;CW._pulled=false;tab="dashboard";setPage="";', app.__ctx);
}

/* Uma conta com sessão e o estado lido, e o ecrã livre aos olhos das regras
   do rasto (a apresentação, as novidades, os portões).
   Devolve: nada. */
function comSessaoEEcraLivre() {
  app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' };
  app.CW._pulled = true;
  app.document.querySelector = (s) => (s === 'body' ? {} : null);
  app.aprEcraOcupado = () => '';
  app.aprOcupaOEcra = () => false;
  app.aprQueAbrir = () => '';
  app.ecraLivre = () => true;
}

/* A ponte da APK simulada: o estado e a pergunta feita são os que o teste
   disser, e cada chamada fica registada.
   Recebe: estado — o de avisosEstado; perguntado — o de avisosPerguntado.
   Devolve: { chamadas, ponte }. */
function ponte(estado = 'desligados', perguntado = false) {
  const chamadas = [];
  const p = {
    estado, perguntado,
    avisosEstado() { chamadas.push('estado'); return p.estado; },
    avisosPerguntado() { chamadas.push('perguntado'); return p.perguntado; },
    avisosLigar() { chamadas.push('ligar'); p.perguntado = true; },
    avisosDesligar() { chamadas.push('desligar'); p.perguntado = true; },
  };
  app.Android = p;
  return { chamadas, ponte: p };
}

/* As janelas abrem e fecham numa pilha observável, por baixo dos embrulhos
   do rasto (o openModal e o closeModal de antes deles).
   Devolve: o array das camadas abertas. */
function janelas() {
  const abertas = [];
  app.rstOpenModalDeAntes = (t, b, f) => {
    const L = { t, b, f, el: { classList: { add() {} }, getAttribute: () => null, querySelector: () => null } };
    app.modalStack.push(L); abertas.push(L);
    return L;
  };
  app.rstCloseModalDeAntes = (origem) => {
    const L = app.modalStack.pop();
    if (L && typeof L.aoFechar === 'function') L.aoFechar(typeof origem === 'string' ? origem : '');
  };
  return abertas;
}

/* Os avisos (toast) que a app mostra.
   Devolve: o array dos textos. */
function avisos() {
  const lista = [];
  app.toast = (m) => lista.push(m);
  return lista;
}

describe('a janela «Avisos no telemóvel»', () => {
  test('abre uma vez, com sessão e o ecrã livre, com o texto e «Agora não» e «Ativar»', () => {
    comSessaoEEcraLivre();
    const { chamadas } = ponte();
    const abertas = janelas();
    const L = app.avtTentar();
    assert.ok(L, 'abre');
    assert.equal(abertas.length, 1);
    assert.equal(L.t, 'Avisos no telemóvel');
    assert.match(L.b, /como um pedido da equipa para a ver/, 'o que chega');
    assert.match(L.b, /entregues pela Google \(Firebase Cloud Messaging\), nos Estados Unidos/, 'quem entrega, e onde');
    assert.match(L.b, /nunca os dados dos teus imóveis, contratos ou inquilinos/);
    assert.match(L.b, /Desligas quando quiseres em Definições › Avisos no telemóvel/, 'onde se desliga');
    assert.doesNotMatch(L.b + L.f, /!/, 'sem pontos de exclamação');
    const botoes = [...L.f.matchAll(/<button type="button" class="([^"]+)" data-toca="dados" data-click="avtResponder\('(sim|nao)'\)">([^<]+)<\/button>/g)];
    assert.deepEqual(botoes.map((m) => [m[2], m[3]]), [['nao', 'Agora não'], ['sim', 'Ativar']]);
    assert.ok(!SEM_EM_LINHA.test(L.b + L.f));
    assert.ok(!chamadas.includes('ligar') && !chamadas.includes('desligar'), 'abrir não escolhe nada');
    app.modalStack.length = 0;
    assert.equal(app.avtTentar(), null, 'neste carregamento não volta a abrir');
    assert.equal(abertas.length, 1);
  });

  for (const [porque, montar] of [
    ['sem sessão', () => { app.CW.user = null; }],
    ['fora da app para Android', () => { app.Android = undefined; }],
    ['numa APK anterior à 35.0 (sem a ponte dos avisos)', () => { app.Android = { versaoApk: () => '34.0' }; }],
    ['sem o Firebase nesta APK', () => { ponte('indisponivel'); }],
    ['já perguntado neste telemóvel', () => { ponte('desligados', true); }],
    ['outra janela aberta', () => { app.modalStack.push({ el: null }); }],
    ['a entrada à vista', () => { app.document.querySelector = (s) => (s === 'body' ? {} : s === '#cwAuth' ? { style: { display: '' } } : null); }],
  ]) {
    test('não abre ' + porque, () => {
      comSessaoEEcraLivre();
      ponte();
      const abertas = janelas();
      montar();
      for (let i = 0; i < 5; i++) app.avtTentar();
      assert.equal(abertas.length, 0);
    });
  }

  test('«Agora não» não regista nada: só o não, que a app guarda e não volta a perguntar', () => {
    comSessaoEEcraLivre();
    const { chamadas, ponte: p } = ponte();
    janelas();
    const lista = avisos();
    app.avtTentar();
    assert.equal(app.avtResponder('nao'), true);
    assert.equal(app.modalStack.length, 0, 'a janela fechou');
    assert.ok(!chamadas.includes('ligar'), 'nunca o ligar');
    assert.equal(chamadas.filter((c) => c === 'desligar').length, 1);
    assert.deepEqual(lista, ['Não ativámos os avisos. Ativas quando quiseres em Definições › Avisos no telemóvel.']);
    assert.equal(p.perguntado, true);
    // num carregamento novo da página, com a mesma APK, não pergunta
    vm.runInContext('avtPerguntou=false;', app.__ctx);
    const abertas = janelas();
    for (let i = 0; i < 5; i++) app.avtTentar();
    assert.equal(abertas.length, 0);
  });

  test('fechar a janela sem responder conta como «Agora não»', () => {
    comSessaoEEcraLivre();
    const { chamadas } = ponte();
    janelas();
    app.avtTentar();
    app.closeModal('x');
    assert.deepEqual(chamadas.filter((c) => c === 'ligar' || c === 'desligar'), ['desligar']);
  });

  test('«Ativar» é o sim: só ele chama o ligar, e o aviso diz que ficou ligado quando a app o confirma', () => {
    comSessaoEEcraLivre();
    const { chamadas, ponte: p } = ponte();
    janelas();
    const lista = avisos();
    app.avtTentar();
    assert.equal(app.avtResponder('sim'), true);
    assert.deepEqual(chamadas.filter((c) => c === 'ligar' || c === 'desligar'), ['ligar']);
    assert.deepEqual(lista, [], 'ainda nada: a autorização do Android pode estar a ser pedida');
    p.estado = 'ligados';
    app.__avisosTelemovel('ligados');
    assert.deepEqual(lista, ['Avisos ativados neste telemóvel.']);
    assert.equal(app.avtResponder('sim'), null, 'sem a janela aberta não responde');
  });
});

describe('o cartão «Avisos no telemóvel» das Definições', () => {
  /* O cartão como a raiz das Definições o pinta: a linha da secção «sobre»
     que o push.js registou, a seguir à da app no telemóvel.
     Devolve: { linha, html } — html '' quando a linha não se mostra. */
  function cartao() {
    const linhas = vm.runInContext('linhasDaSeccao("sobre")', app.__ctx);
    const i = linhas.findIndex((l) => l.html === app.avtCartao);
    const daApp = linhas.findIndex((l) => l.html === app.cartaoDaAppNoTelemovel);
    return { i, daApp, html: i < 0 ? '' : linhas[i].html() };
  }

  test('só na app com os avisos, logo a seguir ao da app para Android', () => {
    ponte('indisponivel');
    assert.equal(cartao().i, -1, 'sem o Firebase nesta APK, não aparece');
    app.Android = undefined;
    assert.equal(cartao().i, -1, 'fora da app, não aparece');
    ponte('desligados');
    const c = cartao();
    assert.ok(c.i >= 0);
    assert.equal(c.i, c.daApp + 1, 'a seguir ao da app');
  });

  test('o estado em palavras e o botão certo, sem nada em linha', () => {
    const { ponte: p } = ponte('desligados');
    let h = cartao().html;
    assert.match(h, /Avisos no telemóvel/);
    assert.match(h, /Desligados: este telemóvel não recebe avisos/);
    assert.match(h, /class="btn primary" data-toca="dados" data-click="avtMudarNasDefinicoes\(\)">Ativar</);
    assert.match(h, /entregues pela Google \(Firebase Cloud Messaging\), nos Estados Unidos/);
    assert.ok(!SEM_EM_LINHA.test(h));
    p.estado = 'ligados';
    h = cartao().html;
    assert.match(h, /Ligados: a app avisa-te neste telemóvel/);
    assert.match(h, /data-click="avtMudarNasDefinicoes\(\)">Desligar</);
    p.estado = 'sem-permissao';
    h = cartao().html;
    assert.match(h, /as notificações da app estão desligadas no Android/);
    assert.match(h, />Ativar</);
  });

  test('«Desligar» chama o desligar (a app larga o registo, no servidor e na Google); «Ativar» chama o ligar', () => {
    const { chamadas, ponte: p } = ponte('ligados', true);
    const lista = avisos();
    assert.equal(app.avtMudarNasDefinicoes(), true);
    assert.deepEqual(chamadas.filter((c) => c === 'ligar' || c === 'desligar'), ['desligar']);
    assert.deepEqual(lista, ['Avisos desligados neste telemóvel.']);
    p.estado = 'desligados';
    app.avtMudarNasDefinicoes();
    assert.deepEqual(chamadas.filter((c) => c === 'ligar' || c === 'desligar'), ['desligar', 'ligar']);
  });

  test('a app avisa a mudança: com a raiz das Definições à vista, repinta', () => {
    ponte('ligados', true);
    let pintou = 0;
    app.render = () => { pintou++; };
    app.tab = 'settings'; app.setPage = '';
    app.__avisosTelemovel('desligados');
    assert.equal(pintou, 1);
    app.tab = 'dashboard';
    app.__avisosTelemovel('ligados');
    assert.equal(pintou, 1, 'fora das Definições não repinta');
  });

  test('a ponte só dá o estado: uma resposta estranha é «indisponivel», e nada da página fala de FID', () => {
    ponte('cAAAAAAAAAAAAAAAAAAAAA');
    assert.equal(app.avtEstado(), 'indisponivel');
    const fonte = readFileSync(new URL('../web/cloud/push.js', import.meta.url), 'utf8');
    assert.doesNotMatch(fonte.replace(/\/\*[\s\S]*?\*\//g, ''), /\bfid\b|FID|token/i, 'o código da página não trata identificadores');
  });
});
