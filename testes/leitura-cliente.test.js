// A janela da vista só de leitura da equipa, do lado da app (web/app/leitura.js,
// KAN-527): com o ?leitura=<id> no endereço, nada fica no aparelho (o
// localStorage e o sessionStorage em memória, sem IndexedDB, sem Cache
// Storage nem service worker), cada pedido à mesma origem leva o cabeçalho
// da vista, as escritas recusam-se antes de sair, o sendBeacon cala-se, e o
// fecho da janela manda só o «Sair» (sem cabeçalho, com o cookie). Sem o
// ?leitura não muda nada. E as peças da app que ela toca: o save repõe e diz
// «Só leitura», o envio não corre, o rasto não vê a conta, e não se
// apresenta nem se mostra novidade nenhuma.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { carregarApp } from './arnes.js';

const ler = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const FONTE = ler('web/app/leitura.js');
const ID = '0b6f3c1e-1d2a-4c3b-9e8f-7a6b5c4d3e2f';

/* Corre o leitura.js numa janela de faz-de-conta.
   Recebe: busca — o location.search; ajustar (opcional) — muda a janela
   antes de o ficheiro correr (a ponte da APK, um armazém que não se troca).
   Devolve: { janela, pedidos, beacons, ouvintes, disparar(tipo, e) } —
   pedidos são os fetch que chegaram à rede ({url, metodo, cabecalhos});
   beacons, os sendBeacon que saíram. */
function janelaCom(busca, ajustar) {
  const pedidos = [], beacons = [], ouvintes = {}, doDocumento = {};
  const guardado = { getItem: () => 'do disco', setItem() { throw new Error('não devia escrever no disco'); } };
  const navegador = { sendBeacon: (url, corpo) => { beacons.push({ url, corpo }); return true; }, serviceWorker: { register() {} } };
  const janela = {
    location: { search: busca, origin: 'https://app.x.pt', href: 'https://app.x.pt/' + busca },
    localStorage: guardado, sessionStorage: guardado, indexedDB: { open() {} }, caches: { keys: async () => [] },
    navigator: navegador,
    addEventListener: (t, f) => { (ouvintes[t] = ouvintes[t] || []).push(f); },
    fetch: async (entrada, init) => {
      const h = new Headers((init && init.headers) || undefined);
      pedidos.push({ url: String(entrada), metodo: (init && init.method) || 'GET', cabecalhos: Object.fromEntries(h), credentials: init && init.credentials });
      return new Response('{}', { status: 200 });
    },
    document: {
      documentElement: { classList: { add() {} } }, body: null, visibilityState: 'visible',
      addEventListener: (t, f) => { (doDocumento[t] = doDocumento[t] || []).push(f); },
    },
    Response, Headers, URL, JSON, Object, String, Promise, Date, Math, Number, setTimeout, clearTimeout, setInterval, clearInterval,
  };
  janela.window = janela;
  janela.self = janela;
  if (ajustar) ajustar(janela);
  const ctx = vm.createContext(janela);
  let erro = null;
  try { vm.runInContext(FONTE, ctx, { filename: 'leitura.js' }); } catch (e) { erro = e; }
  return {
    janela, pedidos, beacons, ouvintes, erro,
    disparar: (t, e) => (ouvintes[t] || []).forEach((f) => f(e || {})),
    dispararNoDocumento: (t) => (doDocumento[t] || []).forEach((f) => f({})),
  };
}

describe('sem o ?leitura no endereço', () => {
  test('não muda nada', async () => {
    const j = janelaCom('?convite=abc');
    assert.equal(j.janela.CW_LEITURA, undefined);
    assert.equal(j.janela.localStorage.getItem('x'), 'do disco');
    await j.janela.fetch('/api/state');
    assert.deepEqual(j.pedidos[0].cabecalhos, {});
    assert.deepEqual(Object.keys(j.ouvintes), []);
  });

  test('um ?leitura que não é um id também não', () => {
    assert.equal(janelaCom('?leitura=1;DROP').janela.CW_LEITURA, undefined);
  });
});

describe('com o ?leitura', () => {
  test('nada fica no aparelho', () => {
    const { janela } = janelaCom('?leitura=' + ID);
    assert.equal(janela.CW_LEITURA.vistaId, ID);
    janela.localStorage.setItem('gi_cloud_user', '{"id":"U1"}');
    assert.equal(janela.localStorage.getItem('gi_cloud_user'), '{"id":"U1"}', 'em memória');
    assert.equal(janela.localStorage.length, 1);
    janela.sessionStorage.setItem('a', 1);
    assert.equal(janela.sessionStorage.getItem('a'), '1');
    assert.equal(janela.localStorage.getItem('a'), null, 'cada um o seu');
    assert.equal(janela.indexedDB, undefined);
    assert.equal(janela.caches, undefined);
    assert.equal(janela.navigator.serviceWorker, undefined);
  });

  test('os pedidos à mesma origem levam o cabeçalho; os de outra origem não', async () => {
    const { janela, pedidos } = janelaCom('?leitura=' + ID);
    await janela.fetch('/api/state', { headers: { 'If-None-Match': 'x' } });
    await janela.fetch('https://app.x.pt/api/files/abc');
    await janela.fetch('https://accounts.google.com/gsi');
    assert.equal(pedidos[0].cabecalhos['x-rendorium-leitura'], ID);
    assert.equal(pedidos[0].cabecalhos['if-none-match'], 'x', 'os outros cabeçalhos ficam');
    assert.equal(pedidos[0].credentials, 'same-origin');
    assert.equal(pedidos[1].cabecalhos['x-rendorium-leitura'], ID, 'os anexos também');
    assert.ok(!('x-rendorium-leitura' in pedidos[2].cabecalhos), 'outra origem não leva o id da vista');
  });

  test('as escritas recusam-se aqui, antes de sair: nem chegam à rede', async () => {
    const { janela, pedidos } = janelaCom('?leitura=' + ID);
    for (const metodo of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const r = await janela.fetch('/api/sync', { method: metodo, body: '{}' });
      assert.equal(r.status, 403);
      assert.deepEqual(await r.json(), { error: 'Só leitura: nesta vista não se muda nada.', erro: 'so_leitura' });
    }
    assert.equal(pedidos.length, 0);
  });

  test('o sendBeacon da app cala-se; o fecho da janela manda só o «Sair», uma vez', () => {
    const j = janelaCom('?leitura=' + ID);
    assert.equal(j.janela.navigator.sendBeacon('/api/rasto', 'x'), true);
    assert.equal(j.beacons.length, 0, 'o rasto não sai');
    j.disparar('pagehide');
    j.disparar('pagehide');
    assert.deepEqual(j.beacons.map((b) => b.url), ['/api/leitura/sair?porque=janela']);
    assert.equal(j.janela.CW_LEITURA.fechada, true);
  });

  test('o «Sair» vai sem cabeçalho, pelo fetch do browser, e o fecho da janela já não repete', async () => {
    const j = janelaCom('?leitura=' + ID);
    await j.janela.CW_LEITURA.sair();
    assert.equal(j.pedidos.length, 1);
    assert.equal(j.pedidos[0].url, '/api/leitura/sair');
    assert.equal(j.pedidos[0].metodo, 'POST');
    assert.ok(!('x-rendorium-leitura' in j.pedidos[0].cabecalhos));
    j.disparar('pagehide');
    assert.equal(j.beacons.length, 0);
  });
});

describe('nada da conta sai para o aparelho', () => {
  /* Uma ponte da APK de faz-de-conta, que conta as chamadas.
     Devolve: { ponte, chamadas }. */
  const ponteFalsa = () => {
    const chamadas = [];
    const ponte = {};
    for (const k of ['saveAs', 'openFile', 'shareText', 'scheduleReminders', 'toast']) ponte[k] = (...a) => { chamadas.push(k); };
    return { ponte, chamadas };
  };

  test('a ponte da APK sai da janela; a folha de partilha e a área de transferência também', () => {
    const { ponte, chamadas } = ponteFalsa();
    const j = janelaCom('?leitura=' + ID, (w) => { w.Android = ponte; w.navigator.share = () => chamadas.push('share'); w.navigator.clipboard = { writeText() { chamadas.push('clip'); } }; });
    assert.equal(j.erro, null);
    assert.equal(j.janela.Android, undefined);
    assert.equal(j.janela.navigator.share, undefined);
    assert.equal(j.janela.navigator.clipboard, undefined);
    assert.deepEqual(chamadas, []);
  });

  test('uma ponte que não se deixa tirar fica muda, método a método', () => {
    const { ponte, chamadas } = ponteFalsa();
    const j = janelaCom('?leitura=' + ID, (w) => { Object.defineProperty(w, 'Android', { value: ponte, configurable: false, writable: false, enumerable: true }); });
    assert.equal(j.erro, null);
    j.janela.Android.saveAs('copia.json', 'application/json', 'e30=');
    j.janela.Android.scheduleReminders('[{"title":"Em atraso: Renda"}]');
    j.janela.Android.shareText('x', 'y');
    assert.deepEqual(chamadas, [], 'nenhuma chamada chegou à APK');
  });

  test('um <a download> não descarrega, nem pelo clique de código', () => {
    let descarregou = 0;
    class Ancora { constructor(d) { this.d = d; } hasAttribute(n) { return n === 'download' && this.d; } click() { descarregou++; } }
    const j = janelaCom('?leitura=' + ID, (w) => { w.HTMLAnchorElement = Ancora; });
    new Ancora(true).click();
    assert.equal(descarregou, 0, 'com download, não');
    new Ancora(false).click();
    assert.equal(descarregou, 1, 'uma ligação normal continua');
    // e o dedo num <a download> também não
    let parou = false;
    const a = { closest: (sel) => (sel === 'a[download]' ? a : null) };
    j.disparar('click', { target: a, preventDefault() { parou = true; }, stopImmediatePropagation() {} });
    assert.ok(parou);
  });

  test('se o armazenamento não ficar isolado, a janela fecha a vista e pára antes do resto', () => {
    const guardado = { getItem: () => null, setItem() {} };
    const j = janelaCom('?leitura=' + ID, (w) => {
      Object.defineProperty(w, 'localStorage', { value: guardado, configurable: false, writable: false });
      w.stop = () => { w.parou = true; };
    });
    assert.ok(j.erro, 'lança, para nenhum script a seguir correr sem isolamento');
    assert.equal(j.janela.parou, true);
    assert.equal(j.janela.CW_LEITURA.bloqueada, true);
    assert.deepEqual(j.beacons.map((b) => b.url), ['/api/leitura/sair?porque=janela'], 'a vista fecha no servidor');
    assert.equal(j.pedidos.length, 0);
  });

  test('as funções da app que descarregam, partilham ou gravam pela APK não geram nada na vista', async () => {
    const app = carregarApp();
    const { ponte, chamadas } = ponteFalsa();
    let avisos = 0, blobs = 0;
    app.window.Android = ponte;
    app.window.CW_LEITURA = { vistaId: ID, semFicheiro: () => { avisos++; } };
    const criar = app.URL.createObjectURL;
    app.URL.createObjectURL = () => { blobs++; return 'blob:x'; };
    try {
      app.driveSave();
      app.download('a.xlsx', 'application/octet-stream', 'x');
      app.descarregarBlob(new Blob(['x']), 'a.txt');
      app.downloadMeta('qualquer');
      app.shareReport();
      await app.generateContractPdf('qualquer');
      await app.fiscoPdf();
      app.scheduleReminders();
      await new Promise((r) => setTimeout(r, 450));
    } finally {
      app.URL.createObjectURL = criar;
    }
    assert.deepEqual(chamadas, [], 'nenhuma chamada à ponte da APK');
    assert.equal(blobs, 0, 'nenhum ficheiro nasceu');
    assert.equal(avisos, 7, 'cada gesto diz «Só leitura»; os lembretes, que são da app, calam-se');
  });
});

describe('remover a autorização tira os dados do ecrã depressa', () => {
  test('pergunta a cada 15 segundos, e logo ao voltar à janela', () => {
    const j = janelaCom('?leitura=' + ID);
    const perguntas = [];
    j.janela.api = (m, c) => { perguntas.push(m + ' ' + c); return Promise.resolve({}); };
    assert.equal(j.janela.CW_LEITURA.cicloMs, 15000);
    j.disparar('focus');
    assert.equal(perguntas.length, 0, 'antes de arrancar, nada');
    j.janela.CW_LEITURA.arrancada = true;
    j.dispararNoDocumento('visibilitychange');
    j.disparar('focus');
    assert.deepEqual(perguntas, ['GET /api/me'], 'a visibilidade e o foco juntos dão uma pergunta só');
  });
});

describe('o save na vista', () => {
  /* Prepara a janela com uma base e o toast e o render contados.
     Devolve: { j, avisos, pinturas }. */
  function comBase() {
    const j = janelaCom('?leitura=' + ID);
    const avisos = [], pinturas = [];
    j.janela.db = { properties: [{ name: 'T2 Arroios' }], settings: {} };
    j.janela.toast = (t) => avisos.push(t);
    j.janela.render = () => pinturas.push(1);
    j.janela.CW_LEITURA.guardarCopia(j.janela.db);
    return { j, avisos, pinturas };
  }

  test('logo a seguir a um toque, desfaz a alteração e diz «Só leitura»', async () => {
    const { j, avisos, pinturas } = comBase();
    j.disparar('click');
    j.janela.db.properties[0].name = 'Mudado';
    j.janela.CW_LEITURA.repor();
    assert.equal(j.janela.db.properties[0].name, 'T2 Arroios');
    assert.deepEqual(avisos, ['Só leitura: nesta vista não se muda nada.']);
    j.janela.CW_LEITURA.repor();
    assert.equal(avisos.length, 1, 'um aviso, não dois');
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(pinturas.length, 1, 'redesenha uma vez, fora do save');
  });

  test('sem toque perto, é a app a arrumar-se: fica em memória, passa a ser a cópia, sem aviso', () => {
    const { j, avisos, pinturas } = comBase();
    j.janela.db.settings.notifLidoAte = 123;
    j.janela.CW_LEITURA.repor();
    assert.equal(j.janela.db.settings.notifLidoAte, 123);
    assert.equal(JSON.parse(j.janela.CW_LEITURA.copia).settings.notifLidoAte, 123);
    assert.deepEqual(avisos, []);
    assert.deepEqual(pinturas, []);
  });
});

describe('as peças da app que a vista toca', () => {
  const nucleo = ler('web/cloud/nucleo.js');
  const entrada = ler('web/cloud/entrada.js');
  test('o save repõe, o envio não corre, a sessão que cai é a vista', () => {
    assert.match(nucleo, /save = function \(\) \{[\s\S]{0,300}?if \(window\.CW_LEITURA\) \{ window\.CW_LEITURA\.repor\(\); return; \}/);
    assert.match(nucleo, /function schedulePush\(\) \{\s*if \(!CW\.user \|\| CW\.trancado \|\| window\.CW_LEITURA\) return;/);
    assert.match(nucleo, /function pushNow\(\) \{[\s\S]{0,120}?window\.CW_LEITURA\) return Promise\.resolve\(\);/);
    assert.match(nucleo, /function sessionLost\(\) \{[\s\S]{0,200}?window\.CW_LEITURA\.acabou\(\)/);
    assert.match(nucleo, /function encerrarSessao\(o\) \{[\s\S]{0,200}?window\.CW_LEITURA\.sair\(\)/);
    assert.match(nucleo, /if \(window\.CW_LEITURA\) window\.CW_LEITURA\.guardarCopia\(db\);/);
  });
  test('o arranque é o da vista, sem service worker', () => {
    assert.match(entrada, /navigator\.serviceWorker && !window\.CW_LEITURA &&/);
    assert.match(entrada, /if \(window\.CW_LEITURA\) \{[\s\S]{0,300}?window\.CW_LEITURA\.arrancar\(\);\s*\} else if \(CW\._arranqueEmEspera\)/);
  });
  test('sem rasto, sem apresentações, sem novidades nem troca de versão', () => {
    assert.match(ler('web/cloud/rasto.js'), /function rstConta\(\) \{ return \(window\.CW && CW\.user && CW\.user\.id && !window\.CW_LEITURA\)/);
    assert.match(ler('web/cloud/apresentacao.js'), /if \(window\.CW_LEITURA \|\| aprNenhuma\(\)\) return '';/);
    const nov = ler('web/cloud/novidades.js');
    assert.match(nov, /if \(!window\.CW_LEITURA\) CW\.verificarVersao\(\);/);
    assert.match(nov, /CW\.talvezNovidades = function \(\) \{[\s\S]{0,200}?if \(window\.CW_LEITURA\) return;/);
  });
  test('sem a pílula do Lab: não é o que a pessoa vê, e o Lab escreve', () => {
    const m = /function qaDeveExistir\(\) \{[\s\S]*?\n\}/.exec(ler('web/cloud/qa.js'));
    assert.ok(m, 'o qaDeveExistir existe');
    const existe = (janela) => vm.runInNewContext(m[0] + '\nqaDeveExistir();', Object.assign({ window: janela }, janela));
    const CW = { ambiente: 'dev', user: { id: 'u1' } };
    assert.equal(existe({ CW }), true, 'fora da vista, no dev e com sessão, a pílula existe');
    assert.equal(existe({ CW, CW_LEITURA: { vistaId: ID } }), false, 'na vista só de leitura, não');
  });
  test('o leitura.js carrega antes de tudo o que lê o aparelho ou fala com o servidor', () => {
    const html = ler('web/index.html');
    const i = html.indexOf('<script src="app/leitura.js">');
    assert.ok(i > -1);
    const primeiro = html.indexOf('<script src=');
    assert.equal(i, primeiro, 'é o primeiro ficheiro');
    assert.ok(i < html.indexOf('<script src="app/dados.js">'));
  });
});
