// «Alterar», e não «Rodar», é o que troca uma ligação de partilha por outra:
// «há pessoas que não vão saber o que é» (KAN-569, 2026-12-25). Vale na app,
// na maqueta das boas-vindas, nas Novidades e no back office. Os nomes das
// funções (CW.ligacaoRodar) e das ações guardadas (partilha.link.rodar) não
// são texto, e ficam; os do grupo e o cartão da partilha têm o seu teste em
// grupos-cloud.test.js e colaboradores-cloud.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/* a palavra sozinha, a começar um rótulo, ou o verbo com o pronome: «Rodar»,
   «Roda-a», «rodá-la», «roda ou desativa». Um nome de função (fotoRodar) e a
   roda dentada não contam. */
const JARGAO = /(?<![\wÀ-ÿ.])(Rodar|[Rr]oda-a|[Rr]odá-l[ao]|roda ou desativa)(?![\wÀ-ÿ])/;

/* Os ficheiros .js de uma pasta, com as subpastas.
   Recebe: dir — o caminho a partir da raiz. Devolve: os caminhos. */
function ficheiros(dir) {
  return fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true }).flatMap((e) => {
    const p = dir + '/' + e.name;
    return e.isDirectory() ? ficheiros(p) : e.name.endsWith('.js') && e.name !== 'docs-gerados.js' ? [p] : [];
  });
}

/* O código sem os comentários, que ninguém lê no ecrã, com as linhas no sítio.
   Recebe: s — o texto do ficheiro. Devolve: as linhas. */
function semComentarios(s) {
  return s.replace(/(^|\s)\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/^[ \t]*\/\/.*$/gm, '').split('\n');
}

test('nenhum texto diz «Rodar» uma ligação, na app nem no back office', () => {
  assert.match('<button>Rodar</button>', JARGAO, 'o padrão apanha o botão antigo');
  assert.match('podes rodá-la ou desativá-la', JARGAO);
  assert.doesNotMatch("CW.ligacaoRodar(); fotoRodar(c); 'a roda dentada'", JARGAO);
  const lidos = ['web/avisos.js', 'web/legal.js', ...ficheiros('web/app'), ...ficheiros('web/cloud'), ...ficheiros('worker/src')];
  assert.ok(lidos.length > 100, 'leu a app e o worker');
  const achados = lidos.flatMap((f) => semComentarios(fs.readFileSync(path.join(RAIZ, f), 'utf8'))
    .map((l, i) => (JARGAO.test(l) ? f + ':' + (i + 1) + ' ' + JARGAO.exec(l)[0] : '')).filter(Boolean));
  // a Novidade que explica a mudança diz o nome antigo, de propósito
  assert.deepEqual(achados.filter((a) => !/^web\/avisos\.js:\d+ Rodar$/.test(a)), []);
  assert.ok(achados.length <= 1, 'só uma Novidade o diz: ' + achados.join(', '));
});
