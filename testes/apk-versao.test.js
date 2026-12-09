// A versão da APK nas Definições, dentro da app Android (KAN-193): o
// /versao.json diz a APK publicada (o versionName do build.gradle, pelo
// scripts/versao.js); a página guarda-a ao lê-lo (novidades.js:verificarVersao)
// e o cartão «App para Android» mostra a instalada (Android.versaoApk) e, com
// uma mais nova, o botão — a ponte de descarregar da APK 28.0 (o gestor de
// transferências do Android, com a sessão), ou, numa anterior, a ligação do
// domínio raiz em produção, e nada no dev, onde o APK está atrás da porta. O
// ficheiro chama-se Rendorium.apk, e o caminho antigo leva a ele.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import worker from '../worker/src/index.js';
import { ambiente } from './lib/api.js';
import { carregarTudo, repor } from './arnes.js';

const require = createRequire(import.meta.url);
const RAIZ = new URL('../', import.meta.url);
// Recebe: p — caminho a partir da raiz. Devolve: o texto, com os fins de linha em \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const GRADLE = ler('android/app/build.gradle');
const VERSAO_APK = /versionName "(\d+\.\d+)"/.exec(GRADLE)[1];

describe('o /versao.json diz a APK publicada', () => {
  const { apkDoGradle, conteudoDe } = require('../scripts/versao.js');

  test('o versionName do build.gradle, e rebenta sem ele', () => {
    assert.equal(apkDoGradle(), VERSAO_APK);
    assert.equal(apkDoGradle('    versionCode 9\r\n    versionName "31.2"\r\n'), '31.2', 'com CRLF também');
    assert.throws(() => apkDoGradle('versionName "x"'), /versionName/);
    assert.throws(() => apkDoGradle(''), /versionName/);
  });

  test('o versao.json desta árvore leva-a, ao lado da versão da página', () => {
    const json = JSON.parse(ler('web/versao.json'));
    assert.equal(json.apk, VERSAO_APK, 'correr: node scripts/versao.js');
    const avisos = require('../web/avisos.js');
    assert.equal(JSON.parse(conteudoDe(avisos, '40.1')).apk, '40.1');
    assert.equal(JSON.parse(conteudoDe(avisos)).versao, avisos.VERSAO);
    assert.equal('apk' in JSON.parse(conteudoDe(avisos, null)), false, 'numa árvore sem a app Android, o campo fica de fora');
  });

  test('a APK que esta árvore publica é a 28.0 ou mais (a da ponte de descarregar)', () => {
    const m = /versionCode (\d+)\n\s*versionName "(\d+)\.\d+"/.exec(GRADLE);
    assert.ok(m && Number(m[1]) >= 24 && Number(m[2]) >= 28);
  });
});

/* ------------------------------ na app ---------------------------------- */

const app = carregarTudo();
const ctx = app.__ctx;
afterEach(() => repor(app));
// o que se põe direto no contexto e no CW, que o repor não conhece
const fetchDeAntes = ctx.fetch;
afterEach(() => { ctx.Android = undefined; ctx.fetch = fetchDeAntes; app.CW.apkPublicada = undefined; app.CW.ambiente = undefined; });

/* A ponte da APK de faz-de-conta.
   Recebe: o — {versao, descarregar: true para a 28.0, lanca}.
   Devolve: {ponte, pedidos}. */
function ponte(o) {
  const op = o || {};
  const pedidos = [];
  const p = { toast() {}, entrarComGoogle() {} };
  if (op.versao !== undefined) p.versaoApk = () => op.versao;
  if (op.descarregar) p.descarregarApk = () => { if (op.lanca) throw new Error('sem gestor'); pedidos.push('descarregar'); };
  return { ponte: p, pedidos };
}

/* O cartão como a raiz das Definições o desenha, dentro da APK.
   Recebe: p — o window.Android; publicada — o apk do /versao.json (ou undefined); amb — o ambiente.
   Devolve: o HTML. */
function cartao(p, publicada, amb) {
  ctx.Android = p;
  app.CW.apkPublicada = publicada;
  app.CW.ambiente = amb || 'producao';
  return app.cartaoDaAppNoTelemovel();
}

describe('o cartão «App para Android» dentro da APK', () => {
  test('em dia: a versão instalada, a nota da versão da página e «Tens a versão mais recente»', () => {
    const h = cartao(ponte({ versao: '28.0', descarregar: true }).ponte, '28.0');
    assert.match(h, /App para Android/);
    assert.match(h, /<span>Versão da app<\/span><b>28\.0<\/b>/);
    assert.match(h, /A «Versão» do cartão Rendorium é a da página/);
    assert.match(h, /Tens a versão mais recente\./);
    assert.doesNotMatch(h, /Descarregar/);
  });

  test('o dev com o sufixo conta como a mesma versão', () => {
    const h = cartao(ponte({ versao: '28.0-dev', descarregar: true }).ponte, '28.0', 'dev');
    assert.match(h, /<b>28\.0-dev<\/b>/);
    assert.match(h, /Tens a versão mais recente/);
  });

  test('com uma mais nova e a ponte de descarregar: o aviso e o botão que a chama', () => {
    const p = ponte({ versao: '28.0', descarregar: true });
    for (const amb of ['producao', 'dev']) {
      const h = cartao(p.ponte, '28.1', amb);
      assert.match(h, /Há uma versão nova da app: 28\.1\./, amb);
      assert.match(h, /<button type="button" class="btn primary" data-click="CW\.descarregarApk\(\)">[\s\S]*Descarregar a versão nova<\/button>/, amb);
      assert.doesNotMatch(h, /href=/, amb + ': não é uma ligação');
    }
    app.CW.descarregarApk();
    assert.deepEqual(p.pedidos, ['descarregar']);
  });

  test('a comparação é pelos números: 28.10 é mais nova do que 28.9', () => {
    assert.match(cartao(ponte({ versao: '28.9', descarregar: true }).ponte, '28.10'), /Há uma versão nova da app: 28\.10/);
    assert.match(cartao(ponte({ versao: '29.0', descarregar: true }).ponte, '28.10'), /Tens a versão mais recente/);
  });

  test('a 27.0 (sem a ponte de descarregar), em produção: a ligação do domínio raiz, que abre no browser', () => {
    const h = cartao(ponte({ versao: '27.0' }).ponte, '28.0');
    assert.match(h, /<b>27\.0<\/b>/);
    assert.match(h, /Há uma versão nova da app: 28\.0\./);
    assert.match(h, /<a class="btn primary u-td-none" href="https:\/\/rendorium\.com\/Rendorium\.apk" rel="noopener"[^>]*>[\s\S]*Descarregar a versão nova<\/a>/);
  });

  test('uma anterior à 27.0 (sem versaoApk): diz-se, e é sempre mais antiga', () => {
    const h = cartao(ponte().ponte, '28.0');
    assert.match(h, /<b>anterior à 27\.0<\/b>/);
    assert.match(h, /Há uma versão nova da app: 28\.0\./);
    assert.match(h, /https:\/\/rendorium\.com\/Rendorium\.apk/);
  });

  test('no dev, sem a ponte de descarregar: sem botão nem ligação (o APK de dev está atrás da porta)', () => {
    const h = cartao(ponte({ versao: '27.0-dev' }).ponte, '28.0', 'dev');
    assert.match(h, /Há uma versão nova da app: 28\.0\./);
    assert.match(h, /Instala-a como instalaste esta/);
    assert.doesNotMatch(h, /Descarregar|href=/);
  });

  test('sem a versão publicada (sem rede, ou um /versao.json antigo): só a instalada', () => {
    const h = cartao(ponte({ versao: '28.0', descarregar: true }).ponte, undefined);
    assert.match(h, /<b>28\.0<\/b>/);
    assert.doesNotMatch(h, /versão nova|mais recente/);
  });

  test('uma ponte que rebenta ao dizer a versão conta como anterior; uma que rebenta ao descarregar diz-se', () => {
    const p = ponte({ descarregar: true, lanca: true });
    p.ponte.versaoApk = () => { throw new Error('x'); };
    assert.match(cartao(p.ponte, '28.0'), /anterior à 27\.0/);
    const ditos = [];
    app.toast = (m) => ditos.push(m);
    app.CW.descarregarApk();
    assert.deepEqual(ditos, ['Não foi possível descarregar a versão nova.']);
  });

  test('fora da APK continua o cartão do browser, com o Rendorium.apk', () => {
    ctx.Android = undefined;
    app.CW.ambiente = 'producao';
    const h = app.cartaoDaAppNoTelemovel();
    assert.match(h, /href="\/Rendorium\.apk" download/);
    assert.doesNotMatch(h, /gestor-imobiliario\.apk/);
  });
});

describe('a página guarda a APK publicada do /versao.json', () => {
  test('guarda-a e, dentro da APK com a raiz das Definições à vista, redesenha', () => {
    ctx.Android = ponte({ versao: '28.0' }).ponte;
    const desenhos = [];
    app.render = () => desenhos.push(1);
    app.tab = 'settings';
    app.setPage = '';
    app.guardarApkPublicada('28.1');
    assert.equal(app.CW.apkPublicada, '28.1');
    assert.equal(desenhos.length, 1);
    app.guardarApkPublicada('28.1');
    assert.equal(desenhos.length, 1, 'a mesma não redesenha');
    app.setPage = 'tema';
    app.guardarApkPublicada('28.2');
    assert.equal(desenhos.length, 1, 'noutra página das Definições não');
  });

  test('um valor que não é uma versão não entra', () => {
    for (const v of [undefined, null, 28, '28', 'x.y', '28.0-dev', '<b>1.0</b>']) {
      app.CW.apkPublicada = undefined;
      app.guardarApkPublicada(v);
      assert.equal(app.CW.apkPublicada, undefined, String(v));
    }
  });

  test('o verificarVersao chama-a com o que o /versao.json traz', async () => {
    const vistos = [];
    app.guardarApkPublicada = (v) => vistos.push(v);
    ctx.fetch = async () => ({ ok: true, json: async () => ({ versao: app.VERSAO, minima: 1, apk: '29.0' }) });
    await app.CW.verificarVersao();
    assert.deepEqual(vistos, ['29.0']);
  });
});

/* ---------------------------- no servidor ------------------------------- */

/* Os assets fingidos: só o Rendorium.apk.
   Devolve: {pedidos, fetch}. */
function assets() {
  const pedidos = [];
  return {
    pedidos,
    fetch: async (request) => {
      pedidos.push(new URL(request.url).pathname);
      return new URL(request.url).pathname === '/Rendorium.apk'
        ? new Response('PK', { status: 200, headers: { 'Content-Type': 'application/vnd.android.package-archive' } })
        : new Response('não há', { status: 404 });
    },
  };
}

/* Um pedido ao worker inteiro, sem sessão.
   Recebe: env; url. Devolve: a promessa da Response. */
async function aoWorker(env, url) {
  const fundo = [];
  const r = await worker.fetch(new Request(url), env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}

describe('o caminho antigo do APK', () => {
  test('em produção (e no percurso) leva ao Rendorium.apk do mesmo host, com um 301 sem cache', async () => {
    for (const [ENV_NAME, host] of [[undefined, 'https://app.rendorium.com'], [undefined, 'https://rendorium.com'], ['percurso', 'http://127.0.0.1:8788']]) {
      const env = ambiente({ ENV_NAME, ASSETS: assets() });
      const r = await aoWorker(env, host + '/gestor-imobiliario.apk');
      assert.equal(r.status, 301, host);
      assert.equal(r.headers.get('Location'), host + '/Rendorium.apk', host);
      assert.equal(r.headers.get('Cache-Control'), 'no-store');
      assert.ok(r.headers.get('X-Content-Type-Options'), 'vestido pelo harden');
      assert.deepEqual(env.ASSETS.pedidos, [], 'nem chega aos assets');
    }
  });

  test('no dev fechado, sem sessão nem passe, é o 404 seco da porta, antes do redirecionamento', async () => {
    const env = ambiente({ ENV_NAME: 'dev', PORTA_DEV: 'fechada', TESTE_CHAVE: 'chave', ASSETS: assets() });
    for (const c of ['/gestor-imobiliario.apk', '/Rendorium.apk']) {
      const r = await aoWorker(env, 'https://dev.rendorium.com' + c);
      assert.equal(r.status, 404, c);
      assert.equal(r.headers.get('Location'), null, c);
    }
    assert.deepEqual(env.ASSETS.pedidos, []);
  });

  test('o Rendorium.apk em si segue para os assets', async () => {
    const env = ambiente({ ENV_NAME: undefined, ASSETS: assets() });
    const r = await aoWorker(env, 'https://app.rendorium.com/Rendorium.apk');
    assert.equal(r.status, 200);
    assert.deepEqual(env.ASSETS.pedidos, ['/Rendorium.apk']);
  });
});

/* ------------------------------- na APK --------------------------------- */

describe('a APK 28.0 e o deploy', () => {
  const JAVA = ler('android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java');

  test('a ponte de descarregar: o APK deste host, com os cookies da WebView, para as Transferências, com a notificação ao acabar', () => {
    assert.match(JAVA, /private static final String NOME_APK = "Rendorium\.apk";/);
    assert.match(JAVA, /private static final String CAMINHO_APK = "\/" \+ NOME_APK;/);
    assert.match(JAVA, /@JavascriptInterface\s+public void descarregarApk\(\)/);
    assert.match(JAVA, /String url = "https:\/\/" \+ HOST \+ CAMINHO_APK;/, 'só o APK do próprio host');
    assert.match(JAVA, /String cookies = CookieManager\.getInstance\(\)\.getCookie\(url\);\s*if \(cookies != null && !cookies\.isEmpty\(\)\) pedido\.addRequestHeader\("Cookie", cookies\);/, 'a sessão e o passe, que a porta do dev pede');
    assert.match(JAVA, /\.setNotificationVisibility\(DownloadManager\.Request\.VISIBILITY_VISIBLE_NOTIFY_COMPLETED\)/);
    assert.match(JAVA, /\.setDestinationInExternalPublicDir\(Environment\.DIRECTORY_DOWNLOADS, NOME_APK\)/);
    assert.match(JAVA, /\.setMimeType\("application\/vnd\.android\.package-archive"\)/);
    assert.match(JAVA, /gestor\.enqueue\(pedido\);/);
    for (const imp of ['android.app.DownloadManager', 'android.os.Environment', 'android.webkit.CookieManager']) {
      assert.ok(JAVA.includes('import ' + imp + ';'), imp);
    }
    assert.doesNotMatch(JAVA, /\bLog\.[a-z]\(|System\.out/, 'nada vai para o registo (os cookies muito menos)');
  });

  test('o deploy copia o APK dos dois flavors para web/Rendorium.apk, e o nome antigo só fica num comentário', () => {
    const yml = ler('.github/workflows/deploy.yml');
    assert.match(yml, /app-producao-release\.apk \.\.\/web\/Rendorium\.apk/);
    assert.match(yml, /app-dev-release\.apk \.\.\/web\/Rendorium\.apk/);
    // em produção só o assetlinks o lê: o passo da SHA-1 é do KAN-189, que ficou no dev no promove de 2026-12-09
    assert.equal((yml.match(/APK=web\/Rendorium\.apk/g) || []).length, 1, 'o assetlinks lê o ficheiro novo');
    assert.doesNotMatch(yml, /\.\.\/web\/gestor-imobiliario\.apk|APK=web\/gestor-imobiliario\.apk/);
    assert.match(ler('.gitignore'), /^web\/Rendorium\.apk$/m);
    assert.doesNotMatch(ler('web/cloud/entrada.js') + ler('web/cloud/partilha.js'), /gestor-imobiliario\.apk/);
  });
});
