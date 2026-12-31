// As notificações no telemóvel do lado da página (web/cloud/push.js): a janela
// «Notificações» abre uma vez, depois de entrar e com o ecrã livre, só na app
// para Android com as notificações (a ponte Android.avisosEstado); diz o que
// chega e onde se desliga, e liga à Política de Privacidade; «Agora não» (ou
// fechá-la) não regista nada e não volta a perguntar; «Ativar» é o único
// caminho para o registo. O cartão «Notificações» das Definições mostra o
// estado e liga ou desliga. A ponte só leva o estado,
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

describe('a janela «Notificações»', () => {
  test('abre uma vez, com sessão e o ecrã livre, com o texto e «Agora não» e «Ativar»', () => {
    comSessaoEEcraLivre();
    const { chamadas } = ponte();
    const abertas = janelas();
    const L = app.avtTentar();
    assert.ok(L, 'abre');
    assert.equal(abertas.length, 1);
    assert.equal(L.t, 'Notificações');
    assert.match(L.b, /como um pedido da equipa para a ver/, 'o que chega');
    assert.match(L.b, /data-click="CW\.readDoc\(event,'privacidade'\)">Política de Privacidade<\/a>/, 'quem entrega, e onde: na Política');
    assert.match(L.b, /Desligas quando quiseres em Definições → Notificações/, 'onde se desliga');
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
    assert.deepEqual(lista, ['As notificações ficam desligadas. Ativas quando quiseres em Definições → Notificações.']);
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
    assert.deepEqual(lista, ['Notificações ativadas neste telemóvel.']);
    assert.equal(app.avtResponder('sim'), null, 'sem a janela aberta não responde');
  });
});

describe('as «Notificações» nas Definições (KAN-583)', () => {
  /* A página «Notificações», como as Definições a pintam.
     Devolve: o HTML (texto). */
  function pagina() { app.setPage = 'notificacoes'; return app.vSettings(); }
  /* A linha da secção «Comunicações» que o push.js registou.
     Devolve: a linha, ou undefined quando não se mostra. */
  const linha = () => vm.runInContext('linhasDaSeccao("comunicacoes")', app.__ctx).find((l) => l.page === 'notificacoes');

  test('a linha existe com sessão, na app ou fora dela, e diz o estado', () => {
    app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' };
    const { ponte: p } = ponte('desligados');
    for (const [estado, frase] of [['desligados', /^Desligadas/], ['a-ligar', /^A ligar/], ['ligados', /^Ligadas/], ['falhou', /^Não deu/],
      ['sem-permissao', /^Ativaste/], ['indisponivel', /ainda não as tem$/]]) {
      p.estado = estado;
      assert.match(linha().sub(), frase, estado);
    }
    app.Android = undefined;
    assert.equal(linha().sub(), 'Só na app para Android');
    app.CW.user = null;
    assert.equal(linha(), undefined, 'sem sessão não aparece');
  });

  test('o estado em palavras e o botão certo, sem nada em linha', () => {
    const { ponte: p } = ponte('desligados');
    let h = pagina();
    assert.match(h, /Desligadas: este telemóvel não recebe notificações/);
    assert.match(h, /class="btn primary" data-toca="dados" data-click="avtMudarNasDefinicoes\(\)">Ativar</);
    assert.match(h, />Política de Privacidade<\/a>/);
    assert.ok(!SEM_EM_LINHA.test(h));
    p.estado = 'ligados';
    h = pagina();
    assert.match(h, /Ligadas: a app avisa-te neste telemóvel/);
    assert.match(h, /data-click="avtMudarNasDefinicoes\(\)">Desligar</);
    p.estado = 'sem-permissao';
    h = pagina();
    assert.match(h, /as notificações da app estão desligadas no Android/);
    assert.match(h, />Ativar</);
  });

  test('«Desligar» chama o desligar (a app larga o registo, no servidor e na Google); «Ativar» chama o ligar', () => {
    const { chamadas, ponte: p } = ponte('ligados', true);
    const lista = avisos();
    assert.equal(app.avtMudarNasDefinicoes(), true);
    assert.deepEqual(chamadas.filter((c) => c === 'ligar' || c === 'desligar'), ['desligar']);
    assert.deepEqual(lista, ['Notificações desligadas neste telemóvel.']);
    p.estado = 'desligados';
    app.avtMudarNasDefinicoes();
    assert.deepEqual(chamadas.filter((c) => c === 'ligar' || c === 'desligar'), ['desligar', 'ligar']);
  });

  test('a app avisa a mudança: com a raiz das Definições ou a página à vista, repinta', () => {
    ponte('ligados', true);
    let pintou = 0;
    app.render = () => { pintou++; };
    app.tab = 'settings'; app.setPage = '';
    app.__avisosTelemovel('desligados');
    assert.equal(pintou, 1);
    app.setPage = 'notificacoes';
    app.__avisosTelemovel('ligados');
    assert.equal(pintou, 2, 'e com a página delas');
    app.setPage = 'tema';
    app.__avisosTelemovel('ligados');
    app.tab = 'dashboard'; app.setPage = '';
    app.__avisosTelemovel('ligados');
    assert.equal(pintou, 2, 'noutra página, ou fora das Definições, não repinta');
  });

  test('a ponte só dá o estado: uma resposta estranha é «indisponivel», e nada da página fala de FID', () => {
    ponte('cAAAAAAAAAAAAAAAAAAAAA');
    assert.equal(app.avtEstado(), 'indisponivel');
    const fonte = readFileSync(new URL('../web/cloud/push.js', import.meta.url), 'utf8');
    assert.doesNotMatch(fonte.replace(/\/\*[\s\S]*?\*\//g, ''), /\bfid\b|FID|token/i, 'o código da página não trata identificadores');
  });
});
