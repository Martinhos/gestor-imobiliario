// As páginas públicas dentro da APK (KAN-223, KAN-218): a montra, os guias,
// os documentos legais e a entrada de teste ficavam com o cabeçalho debaixo
// da barra de estado, porque dentro da APK o env(safe-area-inset-*) vale 0
// (as barras descem a zero até à WebView) e só a app e o back office
// recebiam as margens (pelo window.__setInsets, que estas páginas sem
// JavaScript não têm). A APK passa a escrever as quatro --inset-* no <html>
// de qualquer página (MainActivity.java:INSETS_JS) e ainda chama o
// __setInsets quando existe; as páginas leem as --inset-*, com o env() por
// omissão no :root, e nenhuma lê o env() direto. A pílula do QA nas páginas
// herda-as da página. O JavaScript da APK corre aqui numa página de
// faz-de-conta; a função que o escreve corre com o java, quando há um à mão.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

import { CSS_LANDING } from '../worker/src/landing.js';
import { CSS_GUIA } from '../worker/src/guia-vista.js';
import { CSS_LEGAL } from '../worker/src/legal-vista.js';
import { CSS_TESTE } from '../worker/src/teste.js';
import { CSS_QA_PAGINAS } from '../worker/src/equipa-qa.js';

const RAIZ = new URL('../', import.meta.url);
// Recebe: p — caminho a partir da raiz. Devolve: o texto, com os fins de linha em \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');
const JAVA = ler('android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java');
const GRADLE = ler('android/app/build.gradle');

const CSS = { montra: CSS_LANDING, guia: CSS_GUIA, legais: CSS_LEGAL, 'entrada de teste': CSS_TESTE };
const LADOS = ['top', 'bottom', 'left', 'right'];

/* O modelo do JavaScript da APK, os literais do INSETS_JS juntos.
   Devolve: o texto, ainda com os quatro %.1f. */
function modeloDaApk() {
  const m = /static final String INSETS_JS =\s*((?:"(?:\\.|[^"\\])*"\s*\+?\s*)+);/.exec(JAVA);
  assert.ok(m, 'a MainActivity tem o INSETS_JS');
  return [...m[1].matchAll(/"((?:\\.|[^"\\])*)"/g)].map((x) => JSON.parse('"' + x[1] + '"')).join('');
}

/* Corre o JavaScript da APK numa página de faz-de-conta.
   Recebe: js — o texto; comSetInsets — se a página tem o window.__setInsets.
   Devolve: {estilo, chamadas} — as variáveis escritas no <html> e as
   chamadas ao __setInsets. */
function correr(js, comSetInsets) {
  const estilo = {}, chamadas = [];
  const janela = comSetInsets ? { __setInsets: (...a) => chamadas.push(a) } : {};
  const documento = { documentElement: { style: { setProperty: (k, v) => { estilo[k] = v; } } } };
  vm.runInContext(js, vm.createContext({ window: janela, document: documento }));
  return { estilo, chamadas };
}

describe('a APK leva as margens a qualquer página (KAN-223)', () => {
  test('o ouvinte dos insets escreve o JavaScript com o jsDasMargens, e a página nova recebe-o ao ver-se e ao acabar', () => {
    assert.match(JAVA, /insetsJs = jsDasMargens\(bars\.top \/ d, fundo \/ d, bars\.left \/ d, bars\.right \/ d\);\s*runJs\(insetsJs\);/);
    assert.match(JAVA, /static String jsDasMargens\(float topo, float fundo, float esquerda, float direita\) \{\s*return String\.format\(Locale\.US, INSETS_JS, topo, fundo, esquerda, direita\);\s*\}/);
    assert.match(JAVA, /public void onPageCommitVisible\(WebView v, String url\) \{\s*if \(insetsJs != null\) v\.evaluateJavascript\(insetsJs, null\);\s*\}/);
    assert.match(JAVA, /public void onPageFinished\(WebView v, String url\) \{\s*v\.evaluateJavascript\(DOWNLOAD_SHIM, null\);\s*if \(insetsJs != null\) v\.evaluateJavascript\(insetsJs, null\);/);
  });

  test('numa página sem __setInsets (a montra, os guias), as quatro --inset-* vão para o <html>', () => {
    const js = modeloDaApk().replace('%.1f,%.1f,%.1f,%.1f', '37.0,24.0,0.0,0.0');
    const r = correr(js, false);
    assert.deepEqual(r.estilo, { '--inset-top': '37px', '--inset-bottom': '24px', '--inset-left': '0px', '--inset-right': '0px' });
  });

  test('na app e no back office, também chama o __setInsets, com os mesmos números', () => {
    const js = modeloDaApk().replace('%.1f,%.1f,%.1f,%.1f', '40.5,0.0,12.0,8.0');
    const r = correr(js, true);
    assert.deepEqual(r.chamadas, [[40.5, 0, 12, 8]]);
    assert.equal(r.estilo['--inset-top'], '40.5px');
    assert.equal(r.estilo['--inset-right'], '8px');
  });

  test('a APK sobe para a 29.0', () => {
    const ver = GRADLE.match(/versionCode (\d+)\n\s*versionName "(\d+)\.\d+"/);
    assert.ok(ver && Number(ver[1]) >= 25 && Number(ver[2]) >= 29, 'a correção vem na 29.0');
  });
});

describe('as páginas públicas leem as --inset-* (KAN-223)', () => {
  for (const [nome, css] of Object.entries(CSS)) {
    test(nome + ': o :root dá às --inset-* o env() por omissão, e nada mais lê o env() direto', () => {
      const root = /:root\{color-scheme:light dark;[\s\S]*?\}/.exec(css)[0];
      for (const lado of LADOS) assert.match(root, new RegExp('--inset-' + lado + ':env\\(safe-area-inset-' + lado + ',0px\\)'), lado);
      const semDefinicoes = css.replace(/--inset-(top|bottom|left|right):env\(safe-area-inset-\1,0px\)/g, '');
      assert.doesNotMatch(semDefinicoes, /env\(safe-area-inset-/);
    });
  }

  for (const [nome, css] of Object.entries({ montra: CSS_LANDING, guia: CSS_GUIA, legais: CSS_LEGAL })) {
    test(nome + ': o cabeçalho desce abaixo da barra de estado, e os lados e o rodapé ficam fora das barras', () => {
      assert.match(css, /\n\.faixa-topo\{position:sticky;top:0;z-index:20;padding-top:var\(--inset-top\);/);
      assert.match(css, /padding:0 var\(--inset-right\) 0 var\(--inset-left\)\}/, 'o body');
      assert.match(css, /\n(\.rodape|footer)\{[^}]*padding-bottom:calc\(\d+px \+ var\(--inset-bottom\)\)/, 'o rodapé acima da pega dos gestos');
      assert.doesNotMatch(css, /scroll-margin-top:\d+px[;}]/, 'as âncoras contam com a barra de estado');
    });
  }

  test('o guia: a seta do topo, a sua folga e a ligação de saltar contam com as barras', () => {
    assert.match(CSS_GUIA, /\.topo-seta\{[^}]*bottom:calc\(20px \+ var\(--inset-bottom\)\)/);
    assert.match(CSS_GUIA, /body:has\(> \.topo-seta\) \.rodape\{padding-bottom:calc\(80px \+ var\(--inset-bottom\)\)\}/);
    assert.match(CSS_GUIA, /\.saltar:focus\{top:calc\(12px \+ var\(--inset-top\)\)\}/);
  });

  test('a entrada de teste (a APK de dev abre o /t/entrar): o cartão fica entre as barras', () => {
    assert.match(CSS_TESTE, /padding:calc\(24px \+ var\(--inset-top\)\) calc\(16px \+ var\(--inset-right\)\) calc\(24px \+ var\(--inset-bottom\)\) calc\(16px \+ var\(--inset-left\)\)/);
  });

  test('a pílula do QA nas páginas não define as --inset-*: herda as da página, por cima das quais a APK escreve', () => {
    assert.doesNotMatch(CSS_QA_PAGINAS, /--inset-(top|bottom|left|right):/);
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
  test('o jsDasMargens escreve números com ponto, num telemóvel em português também, e o JavaScript corre', { skip: JAVA_EXE ? false : 'sem um java à mão' }, () => {
    const i = JAVA.indexOf('    static final String INSETS_JS =');
    const j = JAVA.indexOf('static String jsDasMargens(');
    assert.ok(i > 0 && j > i);
    const fim = JAVA.indexOf('\n    }\n', j) + 6;
    const fonte = 'import java.util.Locale;\npublic class Arnes {\n' + JAVA.slice(i, fim) +
      '\n    public static void main(String[] a) {\n' +
      '        Locale.setDefault(Locale.forLanguageTag("pt-PT"));\n' +
      '        System.out.println(jsDasMargens(37f, 24f, 0f, 0f));\n' +
      '        System.out.println(jsDasMargens(40.5f, 0f, 12f, 8f));\n' +
      '    }\n}\n';
    const pasta = mkdtempSync(path.join(tmpdir(), 'margens-apk-'));
    writeFileSync(path.join(pasta, 'Arnes.java'), fonte);
    const r = spawnSync(JAVA_EXE, [path.join(pasta, 'Arnes.java')], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    assert.equal(r.status, 0, r.stderr);
    const [um, dois] = r.stdout.trim().split(/\r?\n/);
    assert.match(um, /\)\(37\.0,24\.0,0\.0,0\.0\)$/);
    assert.deepEqual(correr(um, false).estilo, { '--inset-top': '37px', '--inset-bottom': '24px', '--inset-left': '0px', '--inset-right': '0px' });
    assert.deepEqual(correr(dois, true).chamadas, [[40.5, 0, 12, 8]]);
  });
});
