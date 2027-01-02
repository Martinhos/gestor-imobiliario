// O check «percurso» em todos os PRs para o main (KAN-551).
//
// A ruleset do main pede os checks «testes» e «percurso». Com um filtro de
// caminhos no pull_request do interface.yml, um PR que só mexe em scripts/ ou
// em testes/ não disparava o workflow e ficava à espera do «percurso» para
// sempre (o PR #195 teve de ser junto com --admin). Agora o workflow corre em
// todos os PRs, e o job «caminhos» decide se o browser tem de correr.
//
// Aqui corre-se o bash desse passo num repositório a sério, com o commit de
// junção que o GitHub faz a um PR: um que mexe na app corre o percurso, um que
// não mexe passa sem ele, e na dúvida corre. E confere-se que a lista do passo
// é a do push, e que nada caro corre sem a decisão. O job do fim, que dá o nome
// ao check, está no testes/percurso-motores.test.js.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const YML = readFileSync(new URL('../.github/workflows/interface.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// Os jobs, pelo nome: {nome: o texto inteiro}.
const JOBS = Object.fromEntries(YML.slice(YML.indexOf('\njobs:\n') + 7).split(/^(?= {2}[a-z]+:$)/m)
  .filter((t) => /^ {2}[a-z]+:\n/.test(t)).map((t) => [t.match(/^ {2}([a-z]+):/)[1], t]));

/* Os passos do job que decide, cada um com o texto inteiro: [{nome, texto}],
   pela ordem; o nome é o name:, ou o uses:/run: de um passo sem nome. */
const PASSOS = JOBS.caminhos.slice(JOBS.caminhos.indexOf('\n    steps:\n') + 12).split(/^(?= {6}- )/m)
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
   semPai — se o commit não tem o destino à mão (a profundidade 1); destino —
   o ramo para onde vai (o do PR, ou o do push).
   Devolve: {status, saida, partes, stdout} — a saida é o «correr=…» que o
   passo deixou no GITHUB_OUTPUT, e as partes a lista que a matriz lê. */
function decidir(ficheiros, { evento = 'pull_request', semPai = false, destino = 'main' } = {}) {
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
      cwd: d, encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_NAME: evento, GITHUB_BASE_REF: evento === 'pull_request' ? destino : '', GITHUB_REF_NAME: evento === 'pull_request' ? '195/merge' : destino, GITHUB_OUTPUT: saida.replace(/\\/g, '/') },
    });
    const dito = Object.fromEntries(readFileSync(saida, 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
    return { status: r.status, saida: 'correr=' + dito.correr, partes: JSON.parse(dito.partes), stdout: r.stdout };
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
}

describe('o «percurso» em todos os PRs', () => {
  test('o pull_request não tem filtro de caminhos, e o job chama-se como a ruleset pede', () => {
    assert.match(YML, /^ {2}pull_request:\n {2}push:\n/m, 'um paths no pull_request deixa o check à espera para sempre');
    assert.ok(JOBS.percurso, 'o job chama-se percurso');
    assert.doesNotMatch(JOBS.percurso, /^ {4}(name|strategy):/m, 'um nome ou uma matriz mudavam o nome do check');
    assert.match(JOBS.percurso, /^ {4}if: always\(\)$/m, 'corre sempre: um check obrigatório que salta conta como cumprido');
  });

  test('a lista do passo é a do push', () => {
    const doPush = YML.match(/^ {4}paths: \[([^\]]*)\]/m)[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '').replace(/\/\*\*$/, ''));
    const doPasso = DECIDE.texto.match(/git diff --quiet HEAD\^1 HEAD -- ([^;]+);/)[1].trim().split(/\s+/);
    assert.deepEqual(doPasso.toSorted(), doPush.toSorted());
  });

  test('o checkout traz o destino do PR, e só se instala depois de decidido', () => {
    assert.match(PASSOS[0].texto, /uses: actions\/checkout@[\s\S]*fetch-depth: 2\b/);
    assert.equal(PASSOS[1], DECIDE, 'decide-se logo a seguir');
    assert.equal(PASSOS.length, 2, 'o job que decide não faz mais nada');
    // as medidas correm ao lado e não entram no percurso, mas esperam pela mesma decisão
    const medidas = ['acessibilidade', 'desempenho', 'lighthouse'];
    for (const j of ['partes', ...medidas]) assert.match(JOBS[j], /^ {4}needs: caminhos\n {4}if: needs\.caminhos\.outputs\.correr == 'sim'$/m, j);
    assert.deepEqual(Object.keys(JOBS).toSorted(), ['caminhos', 'partes', 'percurso', ...medidas].toSorted(), 'um job novo tem de esperar pela decisão, e entrar no percurso ou nas medidas');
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
    'testes/ui/percorrer.js', '.github/workflows/interface.yml', '.github/actions/levantar-a-app/action.yml', 'package.json', 'package-lock.json']) {
    test('um PR que mexe em ' + f + ' corre-o', () => {
      assert.deepEqual((({ status, saida }) => ({ status, saida }))(decidir(['scripts/x.mjs', f])), { status: 0, saida: 'correr=sim' });
    });
  }

  test('os ecrãs comparam-se no dev e nos PRs para lá, e não nos do main', () => {
    const com = (r) => r.partes.includes('ecras');
    assert.equal(com(decidir(['web/app.js'], { destino: 'main' })), false);
    assert.equal(com(decidir(['web/app.js'], { destino: 'dev' })), true);
    assert.equal(com(decidir(['web/app.js'], { evento: 'push', destino: 'dev' })), true);
    assert.equal(com(decidir(['web/app.js'], { evento: 'push', destino: 'main' })), false);
  });

  test('sem o destino à mão, na dúvida corre', () => {
    const r = decidir([], { semPai: true });
    assert.equal(r.status, 0);
    assert.equal(r.saida, 'correr=sim');
  });

  test('num push e à mão corre sempre: quem escolhe é o filtro do push', () => {
    for (const evento of ['push', 'workflow_dispatch']) assert.equal(decidir(['scripts/x.mjs'], { evento }).saida, 'correr=sim', evento);
  });
});
