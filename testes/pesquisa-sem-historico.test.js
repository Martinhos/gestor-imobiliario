// Os campos de pesquisa e de filtro não mostram o que já se escreveu neles.
// Sem autocomplete="off", o browser guarda o que se pesquisou e sugere-o por
// baixo do campo na vez seguinte: no back office aparecia o email de uma
// pessoa procurada dias antes, e num aparelho partilhado vê-se o que outra
// pessoa pesquisou. O teste percorre os ficheiros que escrevem HTML e chumba
// um campo de pesquisa novo que venha sem o atributo.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
// o docs-gerados.js é gerado a partir dos comentários e só cita o código
const fora = new Set(['worker/src/docs-gerados.js']);

/* Os ficheiros .js e .html de uma pasta, com as subpastas.
   Recebe: pasta — o caminho absoluto.
   Devolve: a lista dos caminhos absolutos. */
function ficheiros(pasta) {
  const lista = [];
  for (const nome of readdirSync(pasta)) {
    const c = join(pasta, nome);
    if (statSync(c).isDirectory()) lista.push(...ficheiros(c));
    else if (/\.(js|html)$/.test(nome)) lista.push(c);
  }
  return lista;
}

/* Os campos de pesquisa e de filtro de um texto: cada <input até ao primeiro
   «>», que nos textos concatenados apanha também as linhas seguintes.
   Recebe: texto — o conteúdo do ficheiro.
   Devolve: a lista de {linha, tag} dos campos de pesquisa. */
function camposDePesquisa(texto) {
  const campos = [];
  const re = /<input\b/g;
  let m;
  while ((m = re.exec(texto))) {
    const fim = texto.indexOf('>', m.index);
    const tag = texto.slice(m.index, fim < 0 ? undefined : fim + 1);
    const pesquisa = /type=\\?["']search/.test(tag) ||
      /placeholder=\\?["'](Pesquisar|Procurar|Filtrar)/.test(tag) ||
      /aria-label=\\?["'](Pesquisar|Procurar|Filtrar)/.test(tag);
    if (pesquisa) campos.push({ linha: texto.slice(0, m.index).split('\n').length, tag });
  }
  return campos;
}

const todos = ['web', 'worker/src'].flatMap((p) => ficheiros(join(raiz, p)))
  .map((c) => ({ ficheiro: relative(raiz, c).replace(/\\/g, '/'), texto: readFileSync(c, 'utf8') }))
  .filter((f) => !fora.has(f.ficheiro))
  .flatMap((f) => camposDePesquisa(f.texto).map((c) => ({ ficheiro: f.ficheiro, ...c })));

test('há campos de pesquisa para conferir (o teste não passa por não encontrar nenhum)', () => {
  assert.ok(todos.length >= 10, 'só ' + todos.length + ' campos encontrados');
  for (const f of ['worker/src/equipa-guiao.js', 'worker/src/equipa-kanban-filtros.js', 'web/app/vistas.js', 'worker/src/docs-vista.js']) {
    assert.ok(todos.some((c) => c.ficheiro === f), 'nenhum campo de pesquisa em ' + f);
  }
});

test('cada campo de pesquisa e de filtro tem autocomplete="off"', () => {
  const sem = todos.filter((c) => !/autocomplete=\\?["']off/.test(c.tag)).map((c) => c.ficheiro + ':' + c.linha);
  assert.deepEqual(sem, [], 'campos de pesquisa sem autocomplete="off" (o browser sugere o que já se escreveu)');
});

test('as pesquisas de pessoas e do rasto não deixam o corretor mexer num email ou num id', () => {
  const guiao = todos.filter((c) => c.ficheiro === 'worker/src/equipa-guiao.js');
  assert.ok(guiao.length >= 4, 'esperava as quatro pesquisas do back office');
  for (const c of guiao) {
    for (const a of ['autocorrect="off"', 'autocapitalize="off"', 'spellcheck="false"']) {
      assert.ok(c.tag.includes(a), 'equipa-guiao.js:' + c.linha + ' sem ' + a);
    }
  }
});
