// A app de dev deixa-se inspecionar pelo adb (o chrome://inspect), para medir
// no próprio telemóvel o que o PC não mostra (KAN-247, pedido pelo KAN-245): a
// depuração da WebView liga-se só com o BuildConfig.INSPECIONAVEL, que só o
// flavor dev tem a true, e antes de a WebView nascer (depois não vale). A de
// produção nunca se deixa inspecionar. A APK sobe para a 30.0, e o versao.json
// publica-a (o cartão «App para Android» oferece-a).
//
// Sem SDK Android nesta máquina o Gradle só corre no CI: leem-se os ficheiros
// como quem os vai compilar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const RAIZ = new URL('../', import.meta.url);

// Recebe: p — caminho relativo à raiz do repositório.
// Devolve: o texto do ficheiro, com os fins de linha normalizados para \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const GRADLE = ler('android/app/build.gradle');
const JAVA = ler('android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java');

// Recebe: nome — o flavor ('producao' ou 'dev').
// Devolve: o texto do bloco dele dentro do productFlavors (os signingConfigs
// também têm um «dev», por isso procura-se só depois do productFlavors).
function flavor(nome) {
  const ini = GRADLE.indexOf('productFlavors {');
  assert.ok(ini > 0, 'há o productFlavors');
  const m = new RegExp('\\n {8}' + nome + ' \\{\\n([\\s\\S]*?)\\n {8}\\}').exec(GRADLE.slice(ini));
  assert.ok(m, 'o flavor ' + nome + ' existe');
  return m[1];
}

describe('a app de dev inspecionável (KAN-247)', () => {
  test('só o flavor dev liga o INSPECIONAVEL', () => {
    assert.match(flavor('dev'), /buildConfigField 'boolean', 'INSPECIONAVEL', 'true'/);
    assert.match(flavor('producao'), /buildConfigField 'boolean', 'INSPECIONAVEL', 'false'/);
    assert.equal((GRADLE.match(/INSPECIONAVEL', 'true'/g) || []).length, 1, 'mais nenhum sítio o liga');
  });

  test('a MainActivity liga a depuração só com ele, antes de criar a WebView', () => {
    const liga = JAVA.indexOf('if (BuildConfig.INSPECIONAVEL) WebView.setWebContentsDebuggingEnabled(true);');
    const nasce = JAVA.indexOf('web = new WebView(this);');
    assert.ok(liga > 0, 'liga-se com o BuildConfig.INSPECIONAVEL');
    assert.ok(nasce > liga, 'antes da WebView nascer');
    assert.equal((JAVA.match(/setWebContentsDebuggingEnabled/g) || []).length, 1, 'num sítio só, e nunca sem condição');
  });

  test('a APK sobe para a 30.0, e o versao.json publica-a', () => {
    const ver = GRADLE.match(/versionCode (\d+)\n\s*versionName "(\d+)\.(\d+)"/);
    assert.ok(ver && Number(ver[1]) >= 26 && Number(ver[2]) >= 30, 'a inspeção vem na 30.0');
    const publicada = JSON.parse(ler('web/versao.json')).apk;
    assert.equal(publicada, ver[2] + '.' + ver[3], 'o versao.json diz a do build.gradle');
  });

  test('o README do Android diz como se inspeciona', () => {
    const md = ler('android/README.md');
    assert.match(md, /## Inspecionar a app de dev \(só no dev\)/);
    assert.match(md, /adb pair/);
    assert.match(md, /webview_devtools_remote/);
    assert.match(md, /`BuildConfig\.INSPECIONAVEL`\) \| desligada \| ligada/);
  });
});
