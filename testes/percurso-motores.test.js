// O percurso da interface nos três motores (KAN-488).
//
// O interface.yml corre-o no Chromium, no WebKit e no Firefox, cada um na sua
// máquina. A ruleset do main pede um check só, «percurso»: é o job do fim, e
// aqui corre-se o bash dele com cada resultado possível. O ruído de consola de
// um motor só vale nele, e só vindo de onde se sabe.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const YML = readFileSync(new URL('../.github/workflows/interface.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const { MOTORES, RUIDO_DO_MOTOR, veredicto } = createRequire(import.meta.url)('./ui/percorrer.js');
const PARTES = YML.slice(YML.indexOf('\n  partes:\n'), YML.indexOf('\n  percurso:\n'));
const PERCURSO = YML.slice(YML.indexOf('\n  percurso:\n'));

// O bash de um passo, sem o recuo do YAML.
const bashDe = (texto) => texto.slice(texto.indexOf('run: |\n') + 7).split('\n').filter((l) => l === '' || /^ {10}/.test(l)).map((l) => l.slice(10)).join('\n');
const BASH = (process.platform === 'win32' ? [join(process.env.ProgramFiles || 'C:\\Program Files', 'Git', 'bin', 'bash.exe'), 'bash'] : ['bash'])
  .find((b) => spawnSync(b, ['-c', 'true']).status === 0);

describe('KAN-488: o percurso nos três motores', () => {
  test('o workflow corre cada motor, com o browser dele e a cache dele', () => {
    const lista = YML.match(/partes='([^']+)'/)[1];
    for (const m of MOTORES) assert.ok(JSON.parse('[' + lista + ']').includes(m), m + ' em falta nas partes');
    assert.match(PARTES, /fail-fast: false/, 'um motor que falha não esconde os outros');
    assert.match(PARTES, /key: playwright-\$\{\{ runner\.os \}\}-\$\{\{ env\.BROWSER \}\}-/);
    assert.match(PARTES, /playwright install --with-deps "\$BROWSER"/);
    assert.match(PARTES, /run: node testes\/ui\/percorrer\.js "\$APP" --browser "\$BROWSER"/);
  });

  test('o WebKit vai por https, e os outros por http', { skip: BASH ? false : 'sem um bash à mão' }, () => {
    const decide = PARTES.match(/^ +protocolo=http\n.*\n/m)[0];
    for (const [motor, protocolo] of [['webkit', 'https'], ['chromium', 'http'], ['firefox', 'http']]) {
      assert.equal(spawnSync(BASH, ['-c', decide + 'echo "$protocolo"'], { encoding: 'utf8', env: { ...process.env, BROWSER: motor } }).stdout.trim(), protocolo, motor);
    }
    assert.match(PARTES, /--local-protocol "\$protocolo"/);
  });

  test('o check só fica verde com todas as partes, ou sem nada para provar', { skip: BASH ? false : 'sem um bash à mão' }, () => {
    assert.match(PERCURSO, /^ {4}needs: \[caminhos, partes\]\n {4}if: always\(\)$/m);
    const sai = (CAMINHOS, CORRER, PARTES_) => spawnSync(BASH, ['-eo', 'pipefail', '-c', bashDe(PERCURSO)],
      { encoding: 'utf8', env: { ...process.env, CAMINHOS, CORRER, PARTES: PARTES_ } }).status;
    assert.equal(sai('success', 'sim', 'success'), 0);
    assert.equal(sai('success', 'nao', 'skipped'), 0, 'o PR não mexe na app');
    for (const mau of ['failure', 'cancelled', 'skipped']) assert.equal(sai('success', 'sim', mau), 1, 'partes: ' + mau);
    assert.equal(sai('failure', '', 'skipped'), 1, 'sem decisão não há verde');
    assert.equal(sai('cancelled', '', 'skipped'), 1);
  });

  test('o ruído do Google noutras palavras é ruído só no motor que as diz', () => {
    const erro = { ecra: 'telemovel', onde: 'entrada', consola: 'Refused to apply a stylesheet because of its hash', url: 'https://accounts.google.com/gsi/client' };
    for (const m of ['webkit', 'firefox']) {
      const r = veredicto([], [erro], [], m);
      assert.equal(r.falhas.length, 0, m);
      assert.match(r.ruido[0].porque, /Google/);
    }
    assert.equal(veredicto([], [erro], [], 'chromium').falhas.length, 1, 'no Chromium as frases conhecem-se, e esta não é nenhuma delas');
  });

  test('a <style> vazia da fotografia só se desculpa no WebKit, e só na página da app', () => {
    const erro = (url) => ({ ecra: 'telemovel', onde: 'vista-dashboard', url, consola: "Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' does not appear in the style-src directive of the Content Security Policy." });
    const pagina = 'https://127.0.0.1:8788/';
    assert.equal(veredicto([], [erro(pagina)], [], 'webkit').falhas.length, 0);
    for (const m of ['chromium', 'firefox']) assert.equal(veredicto([], [erro(pagina)], [], m).falhas.length, 1, m);
    assert.equal(veredicto([], [erro(pagina + 'guias/declarar-rendas')], [], 'webkit').falhas.length, 1, 'noutra página é uma folha a sério');
  });

  test('um erro da app, uma cena partida e uma regra quebrada chumbam em qualquer motor', () => {
    for (const m of MOTORES) {
      const r = veredicto([{ ecra: 'telemovel', estado: 'vista-dashboard', falhas: [{ regra: 'nada transborda', detalhe: 'x' }] }], [
        { ecra: 'telemovel', onde: 'vista-dashboard', consola: 'TypeError: x is undefined', url: 'http://127.0.0.1:8788/cloud/nucleo.js' },
        { ecra: 'telemovel', onde: 'vista-dashboard', consola: 'sem endereço nenhum', url: '' },
        { ecra: 'telemovel', onde: 'tutorial', cena: 'tutorial', erro: 'não abriu' }], [], m);
      assert.equal(r.falhas.length, 4, m);
      assert.ok(RUIDO_DO_MOTOR[m].every((x) => x.porque && !x.url.test('https://127.0.0.1:8788/api/state')), m + ': cada ruído tem a razão, e nenhum é da app');
    }
  });
});
