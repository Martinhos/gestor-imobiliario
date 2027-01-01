// A atualização a partir da versão publicada (KAN-489).
//
// O teste a sério corre num browser (testes/ui/atualizacao.mjs, no
// interface.yml). Aqui guarda-se o que o mantém capaz de chumbar: as avarias
// que ele repõe ainda encontram o que trocar, e a versão da árvore
// sobe mesmo quando é igual à que está em produção.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { AVARIAS, reporAvaria } from './ui/atualizacao.mjs';
import { subirVersao, versaoDe } from './ui/servidores.mjs';

const web = (f) => new URL('../web/' + f, import.meta.url);

const MEXIDOS = ['web/sw.js', 'web/avisos.js', 'web/versao.json', 'worker/src/auth.js'];

/* Uma pasta com os ficheiros que a atualização mexe.
   Recebe: f — o que fazer com ela. Devolve: o que o f devolver. */
function numaCopia(f) {
  const d = mkdtempSync(join(tmpdir(), 'atualizacao-teste-'));
  try {
    for (const n of MEXIDOS) { mkdirSync(dirname(join(d, n)), { recursive: true }); copyFileSync(web('../' + n), join(d, n)); }
    return f(d);
  } finally { rmSync(d, { recursive: true, force: true }); }
}

/* Corre a instalação de um sw.js com a cache desta versão já cheia.
   Recebe: texto — o sw.js.
   Devolve: promessa de {reescrita, assumiu} — se encheu a cache outra vez, e se passou à frente sozinho. */
async function instalar(texto) {
  const fez = { reescrita: false, assumiu: false }, ouvintes = {};
  let espera = null;
  const self = { location: { hostname: 'app.localhost', origin: 'http://app.localhost' }, addEventListener: (n, f) => { ouvintes[n] = f; }, skipWaiting: () => { fez.assumiu = true; } };
  vm.runInNewContext(texto, { self, URL, Promise, importScripts() {}, VERSAO: 7, caches: { open: async () => ({ keys: async () => [1], addAll: async () => { fez.reescrita = true; } }) } });
  ouvintes.install({ waitUntil: (p) => { espera = p; } });
  await espera;
  return fez;
}

describe('KAN-489: a atualização a partir da versão publicada', () => {
  test('cada avaria ainda encontra o que trocar, e o sw.js continua a correr', () => {
    for (const nome of Object.keys(AVARIAS)) numaCopia((d) => {
      reporAvaria(d, nome);
      const t = readFileSync(join(d, 'web/sw.js'), 'utf8');
      assert.ok(MEXIDOS.some((n) => readFileSync(join(d, n), 'utf8') !== readFileSync(web('../' + n), 'utf8')), nome);
      assert.doesNotThrow(() => new vm.Script(t), nome);
    });
    assert.throws(() => numaCopia((d) => { writeFileSync(join(d, 'web/sw.js'), 'outro'); reporAvaria(d, 'cache-reescrita'); }), /já não tem/);
    assert.throws(() => reporAvaria('.', 'inventada'), /não há a avaria/);
  });

  test('o sw.js espera e não reescreve a concha; com as avarias da v31 reposta uma a uma, fá-lo', async () => {
    const bom = readFileSync(web('sw.js'), 'utf8');
    assert.deepEqual(await instalar(bom), { reescrita: false, assumiu: false });
    const com = (nome) => numaCopia((d) => { reporAvaria(d, nome); return readFileSync(join(d, 'web/sw.js'), 'utf8'); });
    assert.deepEqual(await instalar(com('cache-reescrita')), { reescrita: true, assumiu: false });
    assert.deepEqual(await instalar(com('assume-sozinho')), { reescrita: false, assumiu: true });
  });

  test('uma versão igual à publicada sobe, no avisos.js e no versao.json', () => {
    numaCopia((d) => {
      const nova = versaoDe(d) + 1, antes = JSON.parse(readFileSync(web('versao.json'), 'utf8'));
      subirVersao(d, nova);
      const c = vm.createContext({});
      vm.runInContext(readFileSync(join(d, 'web/avisos.js'), 'utf8'), c);
      assert.equal(c.VERSAO, nova);
      assert.deepEqual(JSON.parse(readFileSync(join(d, 'web/versao.json'), 'utf8')), { ...antes, versao: nova }, 'e a mínima fica');
    });
  });

  test('o workflow corre-a, com a etiqueta do que está em produção', () => {
    const yml = readFileSync(new URL('../.github/workflows/interface.yml', import.meta.url), 'utf8');
    assert.match(yml, /partes='[^']*"atualizacao"/);
    assert.match(yml, /refs\/tags\/publicado:refs\/tags\/publicado\n\s+node testes\/ui\/atualizacao\.mjs\n/);
  });
});
