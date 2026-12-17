// A APK não deixa o Android copiar a pasta da app (KAN-368): lá dentro estão
// o cookie da sessão e o localStorage da WebView, com a base do senhorio
// (inquilinos, NIF, contratos, movimentos). Com android:allowBackup a false,
// nem o adb backup (Android 10 e 11) nem a cópia automática para a nuvem a
// levam. Com conta, a app traz tudo do servidor ao entrar; sem conta, a
// cópia é a que o dono guarda nas Definições. A APK sobe para a 31.0.
//
// Sem SDK Android nesta máquina o Gradle só corre no CI: leem-se os ficheiros
// como quem os vai compilar (o manifest merger junta o do flavor dev ao main).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const RAIZ = new URL('../', import.meta.url);

// Recebe: p — caminho relativo à raiz do repositório.
// Devolve: o texto do ficheiro, com os fins de linha normalizados para \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

// Recebe: xml — o texto de um manifesto. Devolve: o mesmo sem os comentários.
const semComentarios = (xml) => xml.replace(/<!--[\s\S]*?-->/g, '');

const MAIN = semComentarios(ler('android/app/src/main/AndroidManifest.xml'));
const FLAVORS = readdirSync(new URL('android/app/src/', RAIZ))
  .map((d) => 'android/app/src/' + d + '/AndroidManifest.xml')
  .filter((p) => existsSync(new URL(p, RAIZ)));
const GRADLE = ler('android/app/build.gradle');

describe('a APK sem cópias de segurança do Android (KAN-368)', () => {
  test('o <application> do main tem android:allowBackup="false"', () => {
    const app = (/<application\b[^>]*>/.exec(MAIN) || [''])[0];
    assert.ok(app, 'há o <application>');
    assert.match(app, /\bandroid:allowBackup="false"/, 'a pasta da app não sai do aparelho');
    assert.equal((MAIN.match(/android:allowBackup=/g) || []).length, 1, 'declarado num sítio só');
  });

  test('nenhum manifesto de flavor o volta a ligar, nem traz regras que o contornem', () => {
    assert.ok(FLAVORS.length >= 2, 'leram-se o main e o dev (' + FLAVORS.join(', ') + ')');
    for (const p of FLAVORS) {
      const xml = semComentarios(ler(p));
      assert.doesNotMatch(xml, /android:allowBackup="true"/, p);
      assert.doesNotMatch(xml, /tools:replace="[^"]*allowBackup/, p + ' não substitui o do main');
      assert.doesNotMatch(xml, /android:(?:fullBackupContent|dataExtractionRules)="@/, p + ' sem regras que voltem a incluir dados');
    }
    assert.doesNotMatch(GRADLE, /allowBackup/, 'nem o build.gradle o muda por placeholder');
  });

  test('a APK sobe para a 31.0 (versionCode 27)', () => {
    const ver = GRADLE.match(/versionCode (\d+)\n\s*versionName "(\d+)\.(\d+)"/);
    assert.ok(ver, 'o versionCode e o versionName do defaultConfig');
    assert.ok(Number(ver[1]) >= 27 && Number(ver[2]) >= 31, 'a 31.0 é a primeira sem cópias (' + ver[0].replace(/\s+/g, ' ') + ')');
  });
});
