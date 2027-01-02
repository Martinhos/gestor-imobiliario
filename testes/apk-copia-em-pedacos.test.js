// A cópia com os anexos na app para Android (KAN-603): a ponte que a página usa
// (web/app/copias-anexos.js) existe no Java com os nomes e os tipos certos, uma
// cópia parada não deixa um ficheiro incompleto, e um ficheiro grande de mais
// no caminho antigo não fecha a app. Sem o SDK nesta máquina, o Java lê-se; a
// escrita em si corre-se à parte.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const PASTA = '../android/app/src/main/java/pt/gestorimobiliario/app/';
const ler = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const MAIN = ler(PASTA + 'MainActivity.java'), COPIA = ler(PASTA + 'CopiaEmPedacos.java');

// Recebe: fonte; ini — o começo do método. Devolve: o método, até à chaveta que o fecha.
function metodo(fonte, ini) {
  const i = fonte.indexOf(ini);
  assert.ok(i > 0, 'há o ' + ini);
  let n = 0, j = fonte.indexOf('{', i);
  for (; j < fonte.length; j++) { if (fonte[j] === '{') n++; else if (fonte[j] === '}' && --n === 0) break; }
  return fonte.slice(i, j + 1);
}

describe('KAN-603: a ponte da cópia em pedaços', () => {
  test('a página só chama métodos que a ponte tem, e a vista da equipa cala-os todos', () => {
    const pagina = ler('../web/app/copias-anexos.js'), vista = ler('../web/app/leitura.js');
    const chamados = new Set([...pagina.matchAll(/\bA\.(copia\w+)\(/g)].map((m) => m[1]));
    assert.deepEqual([...chamados].sort(), ['copiaAbrir', 'copiaEscrever', 'copiaFechar']);
    for (const m of chamados) {
      assert.match(MAIN, new RegExp('@JavascriptInterface\\n\\s+public (void|boolean) ' + m + '\\(final '), m);
      assert.match(vista, new RegExp("PONTE = \\[[^\\]]*'" + m + "'"), m);
    }
  });

  test('o seletor responde sempre à página, também quando a pessoa desiste ou não há app de ficheiros', () => {
    assert.match(metodo(MAIN, 'public void copiaAbrir('), /ActivityNotFoundException e\) \{[\s\S]*destinoDaCopia\(false\)/);
    assert.match(metodo(MAIN, 'if (req == REQ_COPIA)'), /destinoDaCopia\(res == RESULT_OK[\s\S]*&& copia\.abrir\(/);
  });

  test('com a app recriada, ninguém espera pelo ficheiro: fecha-se e apaga-se', () => {
    const m = metodo(MAIN, 'private void destinoDaCopia(');
    assert.match(m, /window\.__copiaDestino\?\(window\.__copiaDestino\(" \+ aberto \+ "\),1\):0/);
    assert.match(m, /if \(aberto && !"1"\.equals\(r\)\) copia\.fechar\(getContentResolver\(\), false\)/);
  });

  test('uma cópia que não acabou apaga-se, também se a app fechar a meio', () => {
    assert.match(metodo(COPIA, 'synchronized boolean fechar('), /if \(!bem\) \{[\s\S]*deleteDocument\(r, destino\)/);
    assert.match(metodo(MAIN, 'protected void onDestroy('), /copia\.fechar\(getContentResolver\(\), false\)/);
  });

  test('sem memória para o pedaço ou para o ficheiro antigo, diz que falhou em vez de fechar a app', () => {
    assert.match(metodo(MAIN, 'public void saveAs('), /catch \(Exception \| OutOfMemoryError e\)/);
    assert.match(metodo(MAIN, 'public boolean copiaEscrever('), /catch \(Exception \| OutOfMemoryError e\) \{\s*return false;/);
  });
});
