// O check «percurso» em todos os PRs para o main (KAN-551).
//
// A ruleset do main pede os checks «testes» e «percurso». Com um filtro de
// caminhos no pull_request do interface.yml, um PR que só mexe em scripts/ ou
// em testes/ não disparava o workflow e ficava à espera do «percurso» para
// sempre (o PR #195 teve de ser junto com --admin). Agora o workflow corre em
// todos os PRs, e o primeiro passo do job decide se o browser tem de correr.
//
// Aqui corre-se o bash desse passo num repositório a sério, com o commit de
// junção que o GitHub faz a um PR: um que mexe na app corre o percurso, um que
// não mexe passa sem ele, e na dúvida corre. E confere-se que a lista do passo
// é a do push, e que nenhum passo caro ficou fora do if.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const YML = readFileSync(new URL('../.github/workflows/interface.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/* Os passos do job, cada um com o texto inteiro.
   Devolve: [{nome, texto}], pela ordem; o nome é o name:, ou o uses:/run: de
   um passo sem nome. */
const PASSOS = YML.slice(YML.indexOf('\n    steps:\n') + 12).split(/^(?= {6}- )/m)
  .filter((t) => /^ {6}- /.test(t))
  .map((t) => ({ nome: t.match(/^ {6}- (?:name|uses|run): (.+)$/m)[1].trim(), texto: t }));
const DECIDE = PASSOS.find((p) => p.nome === 'Ver se o que mudou pede o percurso');

/* O bash de um passo com «run: |».
   Recebe: texto — o passo inteiro.
   Devolve: o script, sem o recuo do YAML. */
const scriptDe = (texto) => texto.slice(texto.indexOf('run: |\n') + 7).split('\n')
  .filter((l) => l === '' || /^ {10}/.test(l)).map((l) => l.slice(10)).join('\n');

/* No Windows o «bash» do PATH pode ser o do WSL, que não vê esta pasta: usa-se
   o do Git. */
const BASH = (process.platform === 'win32'
  ? [join(process.env.ProgramFiles || 'C:\\Program Files', 'Git', 'bin', 'bash.exe'), 'bash'] : ['bash'])
  .find((b) => spawnSync(b, ['-c', 'command -v git'], { encoding: 'utf8' }).status === 0);

/* Corre o passo num repositório novo, com o commit de junção de um PR.
   Recebe: ficheiros — os caminhos que o PR muda; evento — o GITHUB_EVENT_NAME;
   semPai — se o commit não tem o destino à mão (a profundidade 1).
   Devolve: {status, saida, stdout} — a saida é o que o passo deixou no
   GITHUB_OUTPUT. */
function decidir(ficheiros, { evento = 'pull_request', semPai = false } = {}) {
  const d = mkdtempSync(join(tmpdir(), 'percurso-'));
  try {
    const git = (...a) => {
      const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@exemplo.pt', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...a], { cwd: d, encoding: 'utf8' });
      assert.equal(r.status, 0, 'git ' + a.join(' ') + ': ' + r.stderr);
    };
    const escrever = (f, t) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), t); };
    git('init', '-q', '-b', 'main');
    for (const f of ['web/app.js', 'worker/src/index.js', 'scripts/x.mjs', 'testes/x.test.js', 'package.json']) escrever(f, 'antes\n');
    git('add', '.'); git('commit', '-q', '-m', 'base');
    if (!semPai) {
      git('checkout', '-q', '-b', 'pr');
      for (const f of ficheiros) escrever(f, 'depois\n');
      git('add', '.'); git('commit', '-q', '-m', 'o PR');
      // o destino andou entretanto, e mexeu na app: não é uma mudança do PR
      git('checkout', '-q', 'main');
      escrever('web/outro.js', 'do destino\n');
      git('add', '.'); git('commit', '-q', '-m', 'o destino andou');
      git('merge', '-q', '--no-ff', '-m', 'junção', 'pr');
    }
    const saida = join(d, 'saida.txt');
    writeFileSync(saida, '');
    const r = spawnSync(BASH, ['-eo', 'pipefail', '-c', scriptDe(DECIDE.texto)], {
      cwd: d, encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_NAME: evento, GITHUB_OUTPUT: saida.replace(/\\/g, '/') },
    });
    return { status: r.status, saida: readFileSync(saida, 'utf8').trim(), stdout: r.stdout };
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
}

describe('o «percurso» em todos os PRs', () => {
  test('o pull_request não tem filtro de caminhos, e o job chama-se como a ruleset pede', () => {
    assert.match(YML, /^ {2}pull_request:\n {2}push:\n/m, 'um paths no pull_request deixa o check à espera para sempre');
    assert.match(YML, /^jobs:\n(?: *#.*\n)* {2}percurso:\n/m);
    assert.doesNotMatch(YML.slice(YML.indexOf('\n  percurso:\n'), YML.indexOf('\n    steps:\n')), /^ {4}(if|name):/m, 'o job corre sempre, com este nome');
  });

  test('a lista do passo é a do push', () => {
    const doPush = YML.match(/^ {4}paths: \[([^\]]*)\]/m)[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '').replace(/\/\*\*$/, ''));
    const doPasso = DECIDE.texto.match(/git diff --quiet HEAD\^1 HEAD -- ([^;]+);/)[1].trim().split(/\s+/);
    assert.deepEqual(doPasso.toSorted(), doPush.toSorted());
  });

  test('o checkout traz o destino do PR, e cada passo até ao percurso espera pela decisão', () => {
    assert.match(PASSOS[0].texto, /uses: actions\/checkout@[\s\S]*fetch-depth: 2\b/);
    assert.equal(PASSOS[1], DECIDE, 'decide-se antes de instalar seja o que for');
    const fim = PASSOS.findIndex((p) => p.nome === 'Percorrer e verificar');
    assert.ok(fim > 2, 'o passo do percurso existe');
    for (const p of PASSOS.slice(2, fim + 1)) {
      assert.match(p.texto, /^ {8}if: steps\.caminhos\.outputs\.correr == 'sim'( && |$)/m, p.nome + ' corre mesmo sem nada para provar');
    }
  });
});

describe('o bash da decisão, corrido', { skip: BASH ? false : 'sem um bash com o git à mão' }, () => {
  test('um PR que só mexe em scripts e testes passa sem o percurso', () => {
    const r = decidir(['scripts/x.mjs', 'testes/x.test.js']);
    assert.equal(r.status, 0);
    assert.equal(r.saida, 'correr=nao');
    assert.match(r.stdout, /não mexe na app nem no worker/, 'e diz porquê no registo');
  });

  for (const f of ['web/app.js', 'worker/src/index.js', 'migrations/0001.sql', 'migrations-equipa/0001.sql', 'wrangler.toml',
    'testes/ui/percorrer.js', '.github/workflows/interface.yml', 'package.json', 'package-lock.json']) {
    test('um PR que mexe em ' + f + ' corre-o', () => {
      assert.deepEqual((({ status, saida }) => ({ status, saida }))(decidir(['scripts/x.mjs', f])), { status: 0, saida: 'correr=sim' });
    });
  }

  test('sem o destino à mão, na dúvida corre', () => {
    const r = decidir([], { semPai: true });
    assert.equal(r.status, 0);
    assert.equal(r.saida, 'correr=sim');
  });

  test('num push e à mão corre sempre: quem escolhe é o filtro do push', () => {
    for (const evento of ['push', 'workflow_dispatch']) assert.equal(decidir(['scripts/x.mjs'], { evento }).saida, 'correr=sim', evento);
  });
});
