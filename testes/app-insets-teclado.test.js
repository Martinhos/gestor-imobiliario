// O teclado na APK (KAN-192): a MainActivity desenha de bordo a bordo, e o
// teclado só chega como inset ime. O ouvinte dos insets vive numa raiz à volta
// da WebView, e não na WebView: um ouvinte posto nela toma o lugar do
// tratamento dela, e ela nunca via o teclado — uma caixa de texto no fundo
// ficava por baixo dele. As barras e o recorte vão à página (__setInsets) e
// descem a zero, sem CONSUMED; o ime desce até a WebView M139+, que encolhe a
// janela visível; numa mais antiga, a raiz encolhe pelo fundo. A função pura
// que decide corre com o java, quando há um à mão.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const RAIZ = new URL('../', import.meta.url);
// Recebe: p — caminho a partir da raiz. Devolve: o texto, com os fins de linha em \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const JAVA = ler('android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java');
const MANIFESTO = ler('android/app/src/main/AndroidManifest.xml');
const GRADLE = ler('android/app/build.gradle');

/* O corpo do onCreate, para as asserções não apanharem outro sítio.
   Devolve: o texto do método. */
function onCreate() {
  const i = JAVA.indexOf('protected void onCreate(Bundle state)');
  assert.ok(i > 0, 'o onCreate');
  return JAVA.slice(i, JAVA.indexOf('\n    }\n', i));
}

describe('o teclado chega à WebView', () => {
  test('a WebView vive numa raiz, e é a raiz que ouve os insets (nunca a própria WebView)', () => {
    const c = onCreate();
    assert.match(c, /final FrameLayout raiz = new FrameLayout\(this\);/);
    assert.match(c, /raiz\.addView\(web, new FrameLayout\.LayoutParams\(\s*ViewGroup\.LayoutParams\.MATCH_PARENT, ViewGroup\.LayoutParams\.MATCH_PARENT\)\);/);
    assert.match(c, /setContentView\(raiz\);/);
    assert.doesNotMatch(c, /setContentView\(web\)/);
    assert.match(c, /ViewCompat\.setOnApplyWindowInsetsListener\(raiz, /);
    assert.doesNotMatch(JAVA, /setOnApplyWindowInsetsListener\(web\b/, 'um ouvinte na WebView tira-lhe o teclado');
    assert.match(c, /WindowCompat\.setDecorFitsSystemWindows\(getWindow\(\), false\);/, 'continua de bordo a bordo');
    for (const imp of ['android.widget.FrameLayout', 'android.view.ViewGroup', 'android.content.pm.PackageInfo', 'androidx.webkit.WebViewCompat',
      'androidx.core.graphics.Insets', 'androidx.core.view.WindowInsetsCompat']) {
      assert.ok(JAVA.includes('import ' + imp + ';'), imp);
    }
  });

  test('as barras e o recorte vão à página e descem a zero, sem CONSUMED; o ime só a zero quando a raiz encolhe', () => {
    const c = onCreate();
    assert.match(c, /int daPagina = WindowInsetsCompat\.Type\.systemBars\(\) \| WindowInsetsCompat\.Type\.displayCutout\(\);/);
    // o JavaScript das margens (MainActivity.java:jsDasMargens, KAN-223): as --inset-* no <html> e o __setInsets
    assert.match(c, /insetsJs = jsDasMargens\(bars\.top \/ d, fundo \/ d, bars\.left \/ d, bars\.right \/ d\);/);
    assert.match(c, /new WindowInsetsCompat\.Builder\(windowInsets\)\s*\.setInsets\(daPagina, Insets\.NONE\);/);
    assert.match(c, /if \(!webViewTrataTeclado\) resto\.setInsets\(WindowInsetsCompat\.Type\.ime\(\), Insets\.NONE\);/);
    assert.match(c, /return resto\.build\(\);/);
    assert.doesNotMatch(c, /WindowInsets(Compat)?\.CONSUMED/, 'consumir deixa a WebView sem saber das mudanças');
  });

  test('numa WebView antiga, a raiz encolhe pelo teclado e o fundo da página desconta-o', () => {
    const c = onCreate();
    assert.match(c, /final boolean webViewTrataTeclado = webViewTrataOTeclado\(versaoDaWebView\(\)\);/);
    assert.match(c, /int teclado = webViewTrataTeclado \? 0\s*: windowInsets\.getInsets\(WindowInsetsCompat\.Type\.ime\(\)\)\.bottom;/);
    assert.match(c, /v\.setPadding\(0, 0, 0, teclado\);/);
    assert.match(c, /int fundo = Math\.max\(0, bars\.bottom - teclado\);/);
    assert.match(JAVA, /PackageInfo p = WebViewCompat\.getCurrentWebViewPackage\(this\);\s*return p == null \? null : p\.versionName;/);
  });

  test('o manifesto continua com o adjustResize, e a APK sobe para a 26.0 ou mais', () => {
    assert.match(MANIFESTO, /android:windowSoftInputMode="adjustResize"/, 'abaixo do Android 11 o ime só chega com ele');
    const ver = GRADLE.match(/versionCode (\d+)\n\s*versionName "(\d+)\.\d+"/);
    assert.ok(ver && Number(ver[1]) >= 22 && Number(ver[2]) >= 26, 'a correção vem na 26.0');
  });
});

/* O java para correr a função pura: o do JAVA_HOME, o do PATH, ou o JDK 17
   da Adoptium desta máquina.
   Devolve: o caminho do executável, ou null. */
function javaAMao() {
  const exe = process.platform === 'win32' ? 'java.exe' : 'java';
  const candidatos = [];
  if (process.env.JAVA_HOME) candidatos.push(path.join(process.env.JAVA_HOME, 'bin', exe));
  if (process.platform === 'win32') candidatos.push('C:\\Program Files\\Eclipse Adoptium\\jdk-17.0.16.8-hotspot\\bin\\java.exe');
  for (const c of candidatos) if (existsSync(c)) return c;
  const r = spawnSync(exe, ['-version'], { encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? exe : null;
}
const JAVA_EXE = javaAMao();

describe('a função pura, corrida', () => {
  test('a WebView trata o teclado da M139 para cima', { skip: JAVA_EXE ? false : 'sem um java à mão' }, () => {
    const i = JAVA.indexOf('static boolean webViewTrataOTeclado(');
    assert.ok(i > 0);
    const metodo = '    ' + JAVA.slice(i, JAVA.indexOf('\n    }\n', i) + 6);
    const casos = ['158.0.8127.46', '139.0.0.1', '139', '138.0.7204.0', '96.0.4664.104', '', 'abc', '1234567.0', ' 158.0'];
    const fonte = 'public class Arnes {\n' + metodo +
      '\n    public static void main(String[] a) {\n' +
      casos.map((c) => '        System.out.println(webViewTrataOTeclado("' + c + '"));\n').join('') +
      '        System.out.println(webViewTrataOTeclado(null));\n' +
      '    }\n}\n';
    const pasta = mkdtempSync(path.join(tmpdir(), 'insets-teclado-'));
    writeFileSync(path.join(pasta, 'Arnes.java'), fonte);
    const r = spawnSync(JAVA_EXE, [path.join(pasta, 'Arnes.java')], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.trim().split(/\r?\n/), ['true', 'true', 'true', 'false', 'false', 'false', 'false', 'false', 'false', 'false']);
  });
});
