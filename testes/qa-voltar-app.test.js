// O «Voltar à app» do back office abre a app para Android instalada (KAN-564).
//
// O ticket: «O botão voltar à app abre a app no back office. Deve abrir a
// aplicação da app. Como a app faz para o back office». O botão navegava para
// a app dentro da janela do back office. Num browser de Android passa a usar
// um intent:// com o esquema e o pacote da app desse ambiente, os mesmos do
// regresso da entrada com o Google (web/entrar/google.js), e com a app na web
// como queda. Nos outros sítios vai para onde ia.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { carregarTudo, repor } from './arnes.js';

const app = carregarTudo();
afterEach(() => repor(app));

const SAMSUNG = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/31.0 Chrome/138.0.0.0 Mobile Safari/537.36';
const COMPUTADOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

/* Carrega no «Voltar à app» num sítio e num browser dados.
   Recebe: onde — {equipa: a origem da app, ou undefined; paginas: true nas
   páginas públicas}; agente — o userAgent; apk — true dentro da WebView da APK.
   Devolve: para onde o botão navegou (texto). */
function voltar({ equipa, paginas }, agente, apk = false) {
  const antes = app.location.href, nav = app.navigator;
  const agenteDeAntes = Object.getOwnPropertyDescriptor(nav, 'userAgent');
  vm.runInContext(paginas ? 'globalThis.QA_PAGINAS={ambiente:"dev"}' : 'globalThis.QA_EQUIPA=' + JSON.stringify({ ambiente: 'dev', app: true, appUrl: equipa }), app.__ctx);
  Object.defineProperty(nav, 'userAgent', { value: agente, configurable: true, writable: true });
  if (apk) app.Android = {};
  try {
    app.qaVoltarApp();
    return app.location.href;
  } finally {
    vm.runInContext('delete globalThis.QA_PAGINAS; delete globalThis.QA_EQUIPA; delete globalThis.Android;', app.__ctx);
    if (agenteDeAntes) Object.defineProperty(nav, 'userAgent', agenteDeAntes); else delete nav.userAgent;
    app.location.href = antes;
  }
}

// A página da entrada com o Google, que já devolve a app à frente.
function paginaDoGoogle() {
  const janela = { document: { getElementById: () => null }, URLSearchParams, setTimeout };
  janela.window = janela;
  vm.runInNewContext(readFileSync(new URL('../web/entrar/google.js', import.meta.url), 'utf8'), janela);
  return janela.EntrarGoogle;
}

describe('o «Voltar à app» do back office', () => {
  test('no Android abre a app instalada, com a app na web como queda', () => {
    assert.equal(voltar({ equipa: 'https://dev.rendorium.com' }, SAMSUNG),
      'intent://google#Intent;scheme=rendorium-dev;package=pt.gestorimobiliario.app.dev;S.browser_fallback_url=https%3A%2F%2Fdev.rendorium.com%2F;end');
  });

  test('o esquema e o pacote são os do regresso da entrada com o Google, em cada ambiente', () => {
    for (const host of ['dev.rendorium.com', 'app.rendorium.com']) {
      const a = paginaDoGoogle().appDoHost(host);
      assert.ok(voltar({ equipa: 'https://' + host }, SAMSUNG).startsWith('intent://google#Intent;scheme=' + a.esquema + ';package=' + a.pacote + ';'), host);
    }
  });

  test('sem código no endereço: a app só vem à frente (o codigoDoRegresso pede um de 64 hex)', () => {
    assert.doesNotMatch(voltar({ equipa: 'https://dev.rendorium.com' }, SAMSUNG), /codigo/);
    const java = readFileSync(new URL('../android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java', import.meta.url), 'utf8');
    assert.match(java, /return c != null && c\.matches\("\[a-f0-9\]\{64\}"\) \? c : null;/);
  });

  test('no computador, no iPhone, dentro da APK e num servidor local, vai para onde ia', () => {
    const dev = 'https://dev.rendorium.com';
    assert.equal(voltar({ equipa: dev }, COMPUTADOR), dev + '/');
    assert.equal(voltar({ equipa: dev }, IPHONE), dev + '/');
    assert.equal(voltar({ equipa: dev }, SAMSUNG, true), dev + '/');
    assert.equal(voltar({ equipa: 'http://localhost:8788' }, SAMSUNG), 'http://localhost:8788/');
    assert.equal(voltar({}, SAMSUNG), '/');
  });

  test('nas páginas públicas continua no mesmo separador', () => {
    assert.equal(voltar({ paginas: true }, SAMSUNG), '/');
  });
});
