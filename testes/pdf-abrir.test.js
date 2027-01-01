// O contrato e o acordo em PDF abrem no aparelho, em vez de descarregar logo
// (KAN-578, KAN-585): na APK pela ponte abrirPdf, num browser com visor num
// separador aberto no próprio toque, e no resto descarregam como dantes. O
// botão diz o que vai acontecer. A parte da APK lê-se nos ficheiros: sem SDK
// nesta máquina, o Gradle só corre no CI.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { carregarApp, repor } from './arnes.js';

const RAIZ = new URL('../', import.meta.url);
// Recebe: p — caminho relativo à raiz. Devolve: o texto, com os fins de linha em \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const app = carregarApp();
app.btoa = (x) => Buffer.from(x, 'latin1').toString('base64');   // o do browser; o arnês não o traz
const ANDROID = app.window.Android, VISOR = app.navigator.pdfViewerEnabled, INSTALADA = app.navigator.standalone;
const ABRIR = app.window.open, CRIAR = app.URL.createObjectURL, LARGAR = app.URL.revokeObjectURL;

/* Um aparelho a fingir: o que o browser e a APK têm, e o registo do que se
   passou por ordem.
   Recebe: o — {ponte: os métodos da window.Android; visor; instalada; travado:
   o window.open devolve null}. Devolve: o registo ([[o quê, …]]). */
function aparelho(o = {}) {
  const log = [];
  app.window.Android = o.ponte ? Object.fromEntries(o.ponte.map((k) => [k, (...a) => log.push([k, ...a])])) : undefined;
  app.navigator.pdfViewerEnabled = o.visor; app.navigator.standalone = o.instalada;
  app.window.open = (url, alvo) => {
    log.push(['separador', url, alvo]);
    if (o.travado) return null;
    const w = { closed: false, document: { title: '', body: {} }, close() { w.closed = true; log.push(['fechou']); }, location: { replace: (u) => log.push(['mostra', u]) } };
    log.janela = w; return w;
  };
  app.downloadBytes = (nome, mime, b) => log.push(['descarrega', nome, mime, b]);
  app.toast = (t) => log.push(['diz', t]);
  let n = 0; app.URL.createObjectURL = (b) => { log.blob = b; return 'blob:' + (++n); }; app.URL.revokeObjectURL = (u) => log.push(['larga', u]);
  return log;
}
// o repor devolve as funções da app; o que é do browser a fingir volta à mão
afterEach(() => repor(app));
afterEach(() => {
  app.window.Android = ANDROID; app.window.open = ABRIR; app.navigator.pdfViewerEnabled = VISOR; app.navigator.standalone = INSTALADA;
  app.URL.createObjectURL = CRIAR; app.URL.revokeObjectURL = LARGAR;
});
const BYTES = '%PDF-1.4\n\xe9';
const nomes = (log) => log.map((l) => l[0]);

describe('o que acontece ao gerar um PDF, por aparelho', () => {
  test('na APK com o abrirPdf, abre pela ponte, sem o «guardar em» nem separador', async () => {
    const log = aparelho({ ponte: ['abrirPdf', 'saveAs'] });
    assert.equal(app.pdfRotulo(), 'Abrir PDF');
    assert.equal(await app.pdfGerar('a.pdf', async () => BYTES, 'Acordo'), 'aberto');
    assert.deepEqual(nomes(log), ['abrirPdf', 'diz']);
    assert.equal(log[0][1], 'a.pdf'); assert.equal(Buffer.from(log[0][2], 'base64').toString('latin1'), BYTES, 'os bytes chegam tal e qual');
    assert.equal(log[1][1], 'Acordo gerado.');
  });

  test('numa APK anterior, o botão diz «Descarregar PDF» e fica o «guardar em»', async () => {
    const log = aparelho({ ponte: ['saveAs'], visor: true });
    assert.equal(app.pdfRotulo(), 'Descarregar PDF', 'o visor da WebView não conta');
    assert.equal(await app.pdfGerar('a.pdf', () => BYTES, 'Contrato'), 'descarregado');
    assert.deepEqual(nomes(log), ['saveAs', 'diz']); assert.equal(log[0][2], 'application/pdf');
  });

  test('num browser com visor, o separador abre no toque e só depois se gera', async () => {
    const log = aparelho({ visor: true });
    assert.equal(app.pdfRotulo(), 'Abrir PDF');
    let acaba; const p = app.pdfGerar('a.pdf', () => { log.push(['gera']); return new Promise((r) => { acaba = r; }); }, 'Contrato');
    assert.deepEqual(nomes(log), ['separador', 'gera'], 'abriu antes de gerar, ainda no toque'); assert.deepEqual(log[0], ['separador', '', '_blank']);
    assert.match(log.janela.document.body.textContent, /A preparar o PDF/);
    acaba(BYTES); assert.equal(await p, 'aberto');
    assert.deepEqual(nomes(log), ['separador', 'gera', 'mostra', 'diz']);
    assert.equal(log.blob.type, 'application/pdf');
  });

  test('o endereço do PDF aberto só se larga ao abrir o seguinte', async () => {
    const log = aparelho({ visor: true });
    await app.pdfGerar('a.pdf', () => BYTES, 'Acordo'); const antes = log.filter((l) => l[0] === 'mostra').pop()[1];
    log.length = 0; await app.pdfGerar('b.pdf', () => BYTES, 'Acordo');
    assert.deepEqual(log.filter((l) => l[0] === 'larga'), [['larga', antes]]);
  });

  test('com o separador travado, ou fechado entretanto, descarrega', async () => {
    let log = aparelho({ visor: true, travado: true });
    assert.equal(await app.pdfGerar('a.pdf', () => BYTES, 'Acordo'), 'descarregado'); assert.deepEqual(nomes(log), ['separador', 'descarrega', 'diz']);
    log = aparelho({ visor: true });
    assert.equal(await app.pdfGerar('a.pdf', () => { log.janela.closed = true; return BYTES; }, 'Acordo'), 'descarregado');
    assert.deepEqual(nomes(log), ['separador', 'descarrega', 'diz']);
  });

  test('sem visor, e na app instalada no iPhone, descarrega sem abrir separador e o botão di-lo', async () => {
    for (const o of [{ visor: false }, {}, { visor: true, instalada: true }]) {
      const log = aparelho(o);
      assert.equal(app.pdfRotulo(), 'Descarregar PDF');
      assert.equal(await app.pdfGerar('a.pdf', () => BYTES, 'Acordo'), 'descarregado'); assert.deepEqual(nomes(log), ['descarrega', 'diz']);
    }
  });

  test('se a geração falhar, o separador vazio fecha-se e o erro segue', async () => {
    const log = aparelho({ visor: true });
    await assert.rejects(app.pdfGerar('a.pdf', () => { throw new Error('partiu'); }, 'Acordo'), /partiu/);
    assert.deepEqual(nomes(log), ['separador', 'fechou']);
  });

  test('numa vista da equipa não abre separador nem gera', async () => {
    const log = aparelho({ visor: true }); app.soLeituraSemFicheiro = () => true;
    assert.equal(await app.pdfGerar('a.pdf', () => { log.push(['gera']); return BYTES; }, 'Acordo'), null); assert.deepEqual(log.slice(), []);
    assert.match(ler('web/app/leitura.js'), /var PONTE = \[[^\]]*'abrirPdf'/, 'e a ponte cala-se com as outras');
  });
});

describe('os dois documentos passam pelo mesmo caminho', () => {
  test('o contrato e o acordo usam o pdfGerar e o pdfRotulo; nenhum entrega o ficheiro por si', () => {
    const acordo = ler('web/app/acordo.js'), contrato = ler('web/app/contrato-pdf.js');
    assert.match(acordo, /acordoDescarregar\(\)">\$\{pdfRotulo\(\)\}</); assert.match(acordo, /await pdfGerar\(nome,/);
    assert.match(contrato, /editar:\{rotulo:pdfRotulo\(\)/); assert.match(contrato, /await pdfGerar\(ctPdfNome\(p\),/);
    // fora da função comum, ninguém guarda nem descarrega
    const comum = contrato.slice(contrato.indexOf('async function pdfGerar('), contrato.indexOf('O MODELO DO CONTRATO'));
    for (const f of [acordo, contrato.replace(comum, '')]) assert.doesNotMatch(f, /\.saveAs\(|downloadBytes\(/);
  });

  test('o PDF leva o título nos metadados, com os acentos', () => {
    const pdf = app.PDF(); pdf.titulo('Acordo de revogação'); pdf.titulo('Outro'); const t = pdf.build();
    const hex = /\/Title <FEFF([0-9A-F]+)>/.exec(t)[1];
    assert.equal(hex.match(/.{4}/g).map((h) => String.fromCharCode(parseInt(h, 16))).join(''), 'Acordo de revogação', 'o primeiro título');
    const id = Number(/\/Info (\d+) 0 R/.exec(t)[1]), linhas = t.slice(t.lastIndexOf('xref\n0 ')).split('\n');
    assert.match(t.slice(Number(linhas[2 + id].slice(0, 10))), new RegExp('^' + id + ' 0 obj\n<< /Title'), 'o xref aponta para ele');
    assert.doesNotMatch(app.PDF().build(), /\/Info|DisplayDocTitle/, 'sem título, sem metadados');
  });
});

describe('a APK 38.0 abre o PDF na app de PDF do telemóvel', () => {
  const semNotas = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|\s)\/\/.*$/gm, '');
  const MAIN = semNotas(ler('android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java'));
  const FICHEIROS = semNotas(ler('android/app/src/main/java/pt/gestorimobiliario/app/FicheirosProvider.java'));
  const MANIFESTO = semNotas(ler('android/app/src/main/AndroidManifest.xml'));

  test('o abrirPdf confere que é um PDF, dá-o só a ler e, sem app de PDF, cai no «guardar em»', () => {
    const m = /@JavascriptInterface\s+public void abrirPdf\(final String name, final String base64\) \{([\s\S]*?)\n {8}\}/.exec(MAIN);
    assert.ok(m, 'o método na ponte');
    assert.match(m[1], /if \(!ePdf\(bytes\)\)/); assert.match(m[1], /Intent\.ACTION_VIEW/); assert.match(m[1], /setDataAndType\(u, "application\/pdf"\)/);
    assert.match(m[1], /addFlags\(Intent\.FLAG_GRANT_READ_URI_PERMISSION\)/); assert.doesNotMatch(m[1], /WRITE_URI|PERSISTABLE/);
    assert.match(m[1], /catch \(Exception e\) \{\s*pendingBytes = bytes;\s*pedirOndeGuardar\(name, "application\/pdf"\);/);
    assert.match(MAIN, /if \(state == null\) FicheirosProvider\.limpar\(this\);/, 'e a cache limpa-se num arranque novo');
  });

  test('o fornecedor não se exporta e só dá a pasta pdf/ da cache', () => {
    const p = /<provider\b[\s\S]*?<\/provider>/.exec(MANIFESTO)[0];
    assert.match(p, /android:name="\.FicheirosProvider"/); assert.match(p, /android:authorities="\$\{applicationId\}\.ficheiros"/);
    assert.match(p, /android:exported="false"/); assert.match(p, /android:grantUriPermissions="true"/); assert.match(p, /@xml\/ficheiros/);
    assert.deepEqual(readdirSync(new URL('android/app/src/main/res/xml/', RAIZ)), ['ficheiros.xml']);
    const caminhos = semNotas(ler('android/app/src/main/res/xml/ficheiros.xml')).match(/<[a-z-]+-path\b[^>]*>/g);
    assert.equal(caminhos.length, 1); assert.match(caminhos[0], /<cache-path\s+name="pdf"\s+path="pdf\/"/);
    assert.match(FICHEIROS, /getPackageName\(\) \+ "\.ficheiros"/, 'a mesma autoridade do manifesto');
    assert.match(FICHEIROS, /static Uri guardarPdf\([^)]*\)[^{]*\{\s*limpar\(c\);/, 'cada PDF apaga o anterior');
  });
});
