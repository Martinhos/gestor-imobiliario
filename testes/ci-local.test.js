// O «npm run ci» (scripts/ci-local.mjs) lê o .github/workflows/testes.yml e dá o
// veredicto dele: conhece todos os passos que lá estão, chumba o que não
// conhece, tira de lá as versões e os limiares, e nunca conta como verde o que
// não correu nesta máquina. E a bateria corre em três fusos, com o check
// «testes» (o que o main exige) a juntar os três.
//
// A máquina dos testes é de faz-de-conta: regista os comandos em vez de os
// correr. Só a cópia da árvore, as dependências, o fuso e o passo que junta os
// jobs correm a sério, numa pasta temporária.

import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { argumentosDoNode, copiarArvore, copiarDependencias, correrPlano, lerYaml, linhaDe, maquina, planear, resumoDaBateria, veredicto } from '../scripts/ci-local.mjs';

const YML = readFileSync(new URL('../.github/workflows/testes.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const WF = lerYaml(YML);
// Recebe: re — o que procurar no testes.yml. Devolve: o primeiro grupo.
const doYml = (re) => re.exec(YML)[1];

const PASTA = mkdtempSync(path.join(tmpdir(), 'ci-local-'));
after(() => rmSync(PASTA, { recursive: true, force: true }));

/* Uma máquina que tem tudo o que o CI usa e que não corre nada.
   Recebe: troca (opcional) — o que esta máquina tem de diferente.
   Devolve: {amb, corridos} — corridos são os comandos pedidos, pela ordem. */
function maquinaFalsa(troca = {}) {
  const corridos = [];
  const amb = Object.assign({
    plataforma: 'linux', versaoNode: doYml(/node-version: ([\d.]+)/), node: 'node', bash: 'bash', env: {},
    executar: (cmd, args, opcoes = {}) => {
      corridos.push({ cmd, args, env: opcoes.env, cwd: opcoes.cwd });
      if (args[0] === '-p') return { status: 0, saida: opcoes.env.TZ + '\n' };
      return { status: 0, saida: '# web                            |\n' };
    },
    copiarDependencias: () => ({ ok: true, saida: '' }),
    pastaDoLint: (pacotes) => { amb.pacotes = (amb.pacotes || []).concat(pacotes); return path.join(PASTA, 'lint'); },
    versaoDe: (nome) => ({
      gitleaks: doYml(/GITLEAKS_VERSAO=([\d.]+)/), actionlint: doYml(/ACTIONLINT_VERSAO=([\d.]+)/), shellcheck: '0.10.0',
    }[nome] || null),
    temImagem: () => true,
  }, troca);
  return { amb, corridos };
}

/* O plano e a corrida de um testes.yml numa máquina de faz-de-conta.
   Recebe: yml — o texto; troca — da máquina; opcoes — as da linha de comandos.
   Devolve: {plano, resultados, v, corridos, amb}. */
function correr(yml = YML, { troca, opcoes = {} } = {}) {
  const { amb, corridos } = maquinaFalsa(troca);
  const plano = planear(lerYaml(yml), { amb, opcoes, arvore: path.join(PASTA, 'arvore'), raiz: PASTA });
  const resultados = correrPlano(plano);
  return { plano, resultados, v: veredicto(resultados), corridos, amb };
}

/* O testes.yml com uma troca.
   Recebe: de — o texto que lá está; para — o novo.
   Devolve: o texto trocado; rebenta se o «de» não estiver lá, para o teste não provar o vazio. */
function com(de, para) {
  assert.ok(YML.includes(de), 'o testes.yml já não tem: ' + de);
  return YML.replace(de, () => para);
}

const ANTES_DAS_MIGRACOES = '      - name: Validar as migrações da base de dados\n';
// Recebe: passo — as linhas de um passo novo. Devolve: o testes.yml com ele no job das verificações.
const comPasso = (passo) => com(ANTES_DAS_MIGRACOES, passo + '\n' + ANTES_DAS_MIGRACOES);
// Recebe: resultados. Devolve: as razões dos passos que falharam.
const falhas = (resultados) => resultados.filter((r) => r.estado === 'falhou').map((r) => r.nome + ': ' + (r.razao || r.saida || ''));

describe('KAN-481: o testes.yml corrido em casa', () => {
  test('conhece todos os passos do testes.yml de agora, e numa máquina com tudo dá VERDE', () => {
    const { plano, resultados, v } = correr(YML, { opcoes: { fusos: true } });
    assert.deepEqual(plano.filter((p) => p.tipo === 'desconhecido'), []);
    assert.deepEqual(falhas(resultados), []);
    assert.equal(v.estado, 'VERDE', v.texto);
    // um item por passo e por volta da matriz: nenhum passo fica fora do relatório
    const esperados = Object.values(WF.jobs).reduce((n, j) => n + j.steps.length * (j.strategy ? j.strategy.matrix.fuso.length : 1), 0);
    assert.equal(plano.length, esperados);
  });

  test('um passo inventado chumba', () => {
    const { resultados, v } = correr(comPasso('      - name: Contar os botões\n        run: node scripts/botoes.js\n'));
    assert.equal(v.estado, 'VERMELHO');
    assert.deepEqual(falhas(resultados), ['Contar os botões: um passo do testes.yml que o ci-local.mjs não conhece']);
    // e uma action nova, sem nome, também
    const outra = correr(comPasso('      - uses: actions/cache@0000000000000000000000000000000000000000\n'));
    assert.equal(outra.v.estado, 'VERMELHO');
    assert.equal(outra.v.falhas[0].nome, 'actions/cache');
  });

  test('um passo conhecido que mudou de forma chumba, em vez de correr outra coisa', () => {
    const mudancas = [
      ['o npm ci', com('run: npm ci --omit=dev', 'run: npm install --omit=dev')],
      ['uma linha nova no lint', com('          ln -sfn /tmp/lint', '          npx prettier --check .\n          ln -sfn /tmp/lint')],
      ['uma verificação metida no passo dos downloads', com('          mkdir -p /tmp/bin && cd /tmp/bin\n', '          mkdir -p /tmp/bin && cd /tmp/bin\n          node scripts/outra.js\n')],
      ['o tsc sobre outra configuração', com('tsc -p tsconfig.tipos.json', 'tsc -p outra.json')],
      ['uma linha nova nos tipos', com('          node --test testes/tipos.test.js\n', '          node --test testes/tipos.test.js\n          node scripts/outra.js\n')],
      ['um continue-on-error', com('        run: gitleaks dir .', '        continue-on-error: true\n        run: gitleaks dir .')],
      ['um «if:» num passo', com('        run: node scripts/versao.js --check', "        if: github.ref == 'refs/heads/main'\n        run: node scripts/versao.js --check")],
      ['uma chave nova num job', com('    runs-on: ubuntu-latest\n', '    runs-on: ubuntu-latest\n    services: base\n')],
      ['uma chave nova no workflow', com('jobs:\n', 'env:\n  TZ: Europe/Lisbon\njobs:\n')],
    ];
    for (const [nome, yml] of mudancas) assert.equal(correr(yml).v.estado, 'VERMELHO', nome);
  });

  test('as versões do lint e os limiares da cobertura saem do YAML', () => {
    const eslint = doYml(/eslint@([\d.]+) globals/);
    const limiar = doYml(/--test-coverage-functions=(\d+)/);
    const { amb, corridos } = correr(com('--test-coverage-functions=' + limiar, '--test-coverage-functions=99')
      .replace('no-fund eslint@' + eslint, 'no-fund eslint@99.9.9'));
    assert.ok(amb.pacotes.includes('eslint@99.9.9'), 'pediu ' + amb.pacotes);
    assert.ok(amb.pacotes.some((p) => p.startsWith('globals@')), 'e o globals da mesma linha');
    const bateria = corridos.find((c) => c.args.includes('--experimental-test-coverage'));
    assert.ok(bateria.args.includes('--test-coverage-functions=99'), bateria.args.join(' '));
    assert.ok(bateria.args.includes('testes/*.test.js') && bateria.args.includes('--test-coverage-exclude=testes/**'), 'sem as aspas, como a bash os daria');
  });

  test('o tsc corre na versão do YAML, sobre a cópia da árvore, e a prova dele recebe-o', () => {
    const { amb, corridos } = correr();
    assert.ok(amb.pacotes.includes('typescript@' + doYml(/typescript@([\d.]+)/)), 'pediu ' + amb.pacotes);
    const tsc = corridos.find((c) => c.args.includes('tsconfig.tipos.json'));
    assert.equal(tsc.args[0], path.join(PASTA, 'lint', 'node_modules', 'typescript', 'bin', 'tsc'));
    assert.equal(tsc.cwd, path.join(PASTA, 'arvore'));
    const prova = corridos.find((c) => c.args.includes('testes/tipos.test.js'));
    assert.equal(prova.env.TSC, tsc.args[0], 'sem ele, a prova saltava-se');
    // e um erro de tipos dá vermelho
    const mau = (cmd, args, opcoes) => (args[0] === '-p' ? { status: 0, saida: opcoes.env.TZ }
      : { status: args.includes('tsconfig.tipos.json') ? 2 : 0, saida: '# web |\n' });
    assert.deepEqual(correr(YML, { troca: { executar: mau } }).v.falhas.map((r) => r.nome), ['Conferir os tipos (tsc)']);
  });

  test('o que não corre aqui diz-se, e nunca conta como verde', () => {
    const { resultados, v } = correr(YML, { troca: { versaoDe: () => null, temImagem: () => false }, opcoes: { fusos: true } });
    assert.deepEqual(falhas(resultados), []);
    assert.equal(v.estado, 'PARCIAL');
    assert.deepEqual(v.porCorrer.map((r) => r.nome), ['Procurar segredos na árvore', 'Análise estática de segurança (Semgrep)', 'Verificar os workflows']);
    for (const r of v.porCorrer) assert.ok(r.razao, r.nome + ' diz porquê');
    assert.match(v.texto, /3 passos não correm aqui/);
    // outra versão do binário não é o mesmo passo
    const velha = correr(YML, { troca: { versaoDe: () => '1.0.0' }, opcoes: { fusos: true } });
    assert.match(velha.v.porCorrer[0].razao, /há aqui o gitleaks 1\.0\.0, e o CI usa o \d/);
    // e o --sem-bateria também não dá verde
    assert.equal(correr(YML, { opcoes: { fusos: true, semBateria: true } }).v.estado, 'PARCIAL');
  });

  test('um comando que falha dá VERMELHO, e a linha dele mostra a saída', () => {
    const partido = (cmd, args, opcoes) => (args[0] === '-p' ? { status: 0, saida: opcoes.env.TZ }
      : { status: args.includes('scripts/versao.js') ? 1 : 0, saida: args.includes('scripts/versao.js') ? 'desatualizado' : '# web |\n' });
    const { resultados, v } = correr(YML, { troca: { executar: partido } });
    assert.equal(v.estado, 'VERMELHO');
    const mau = resultados.find((r) => r.estado === 'falhou');
    assert.equal(mau.nome, 'Confirmar que a versao publicada esta em dia');
    assert.match(linhaDe(mau), /^FALHOU[\s\S]*desatualizado/);
  });

  test('uma cobertura sem o web/ não se dá por igual à do CI', () => {
    const semWeb = (cmd, args, opcoes) => ({ status: 0, saida: args[0] === '-p' ? opcoes.env.TZ : '# all files |  99.00 | 99.00 | 99.00 |\n' });
    const { resultados } = correr(YML, { troca: { executar: semWeb } });
    assert.deepEqual(resultados.filter((r) => r.estado === 'falhou').map((r) => r.nome), ['Correr os testes']);
  });

  test('sem bash, ou com o bash do Windows a perder o fuso, o passo não corre', () => {
    const { resultados, v } = correr(YML, { troca: { bash: null } });
    assert.equal(v.estado, 'PARCIAL');
    const migracoes = resultados.find((r) => r.nome === 'Validar as migrações da base de dados');
    assert.equal(migracoes.estado, 'nao-corre');
    // o primeiro job num fuso que não é UTC, tenha ele ou não já um env: com o TZ
    const emLisboa = YML.replace('    env:\n      TZ: UTC\n', '').replace('    steps:\n', '    env:\n      TZ: Europe/Lisbon\n    steps:\n');
    const win = correr(emLisboa, { troca: { plataforma: 'win32' } }).resultados.find((r) => r.nome === migracoes.nome);
    assert.match(win.razao, /perde o TZ=Europe\/Lisbon/);
  });

  test('o guarda da chegada só corre numa promoção, sem o git fetch', () => {
    const nome = 'Confirmar que esta promoção chega a quem tem a app';
    const sem = correr();
    assert.equal(sem.resultados.find((r) => r.nome === nome).estado, 'nao-se-aplica');
    const na = correr(YML, { opcoes: { promocao: true } });
    assert.equal(na.resultados.find((r) => r.nome === nome).estado, 'passou');
    const chegada = na.corridos.filter((c) => c.args[0] === 'scripts/chegada.js');
    assert.deepEqual(chegada.map((c) => [c.args, c.cwd]), [[['scripts/chegada.js', 'origin/main'], PASTA]], 'corre no repositório, que tem o git');
    assert.equal(na.corridos.some((c) => c.args.join(' ').includes('git fetch')), false);
  });

  test('o leitor do YAML entende o que o ficheiro usa e rebenta com o resto', () => {
    const lido = lerYaml('a:\n  - name: X # fora\n    run: |\n      um\n\n      # dentro\n      dois\n  - run: >-\n      três\n      quatro\nb: [main, dev]\nc: "d: e"\nf:\n');
    assert.deepEqual(lido, { a: [{ name: 'X', run: 'um\n\n# dentro\ndois\n' }, { run: 'três quatro' }], b: ['main', 'dev'], c: 'd: e', f: null });
    assert.equal(Object.values(WF.jobs)[0].steps[0].uses.split('@')[0], 'actions/checkout');
    for (const mau of ['a: &x 1\n', 'a: {b: 1}\n', 'a: *x\n', 'a: b: c\n', 'a: 1\n  b: 2\n', '\ta: 1\n', 'a: 1\na: 2\n', 'a: >\n  um\n\n  dois\n', '- a\nb: 1\n', 'a: um\n  dois\n']) {
      assert.throws(() => lerYaml(mau), /YAML, linha \d+/, JSON.stringify(mau));
    }
  });

  test('um run: que é só um node corre sem shell, o resto vai ao bash', () => {
    assert.deepEqual(argumentosDoNode('node --test "testes/*.test.js"\n'), ['--test', 'testes/*.test.js']);
    for (const s of ['node a.js && node b.js', 'node a.js "$X"x > f', "node -e '\n1'", 'set -e\nnode a.js', 'actionlint -color']) {
      assert.equal(argumentosDoNode(s), null, s);
    }
  });

  test('o resumo da bateria traz os totais, a cobertura e os testes que falharam', () => {
    const tap = ['# tests 3', 'not ok 2 - a renda', "  location: 'x.test.js:4:1'", '# tests 9', '# pass 8', '# fail 1', '# skipped 0',
      '# all files      |  96.60 |    83.73 |   91.90 | ', '# Error: 91.90% function coverage does not meet threshold of 99%.'].join('\n');
    assert.deepEqual(resumoDaBateria(tap), [
      'tests 9 · pass 8 · fail 1 · skipped 0',
      'cobertura (linhas, ramos, funções): 96.60 / 83.73 / 91.90',
      'Error: 91.90% function coverage does not meet threshold of 99%.',
      "not ok 2 - a renda  location: 'x.test.js:4:1'",
    ]);
  });

  test('a cópia leva o que o git veria, com LF, e as dependências de produção', () => {
    const raiz = path.join(PASTA, 'repositório');
    const destino = path.join(PASTA, 'cópia');
    mkdirSync(path.join(raiz, 'node_modules', 'pacote', 'sub'), { recursive: true });
    const escrever = (f, t) => writeFileSync(path.join(raiz, f), t);
    const git = (...a) => assert.equal(spawnSync('git', a, { cwd: raiz }).status, 0, 'git ' + a.join(' '));
    git('init', '-q');
    escrever('.gitignore', 'node_modules/\nsegredo.txt\n');
    escrever('seguido.js', 'um\r\ndois\r\n');
    escrever('apagado.js', 'x\n');
    escrever('janela.bat', 'x\r\n');
    git('-c', 'core.autocrlf=false', 'add', '.');
    unlinkSync(path.join(raiz, 'apagado.js'));
    escrever('novo.js', 'novo\n');
    escrever('segredo.txt', 'x\n');
    assert.equal(copiarArvore(raiz, destino), 4);
    assert.equal(readFileSync(path.join(destino, 'seguido.js'), 'utf8'), 'um\ndois\n');
    assert.equal(readFileSync(path.join(destino, 'janela.bat'), 'utf8'), 'x\r\n');
    assert.deepEqual(['novo.js', 'segredo.txt', 'apagado.js', 'node_modules'].map((f) => existsSync(path.join(destino, f))), [true, false, false, false]);

    const lock = (versao) => writeFileSync(path.join(destino, 'package-lock.json'), JSON.stringify({ packages: {
      '': {}, 'node_modules/pacote': { version: versao }, 'node_modules/ferramenta': { version: '9.0.0', dev: true },
    } }));
    escrever('node_modules/pacote/package.json', '{"version":"1.0.0"}');
    escrever('node_modules/pacote/sub/a.js', 'a\n');
    lock('1.0.0');
    assert.deepEqual(copiarDependencias(raiz, destino), { ok: true, saida: '1 pacotes de produção' });
    assert.equal(readFileSync(path.join(destino, 'node_modules', 'pacote', 'sub', 'a.js'), 'utf8'), 'a\n');
    lock('2.0.0');
    assert.match(copiarDependencias(raiz, destino).saida, /está na 1\.0\.0 e o package-lock\.json pede a 2\.0\.0/);
  });

  test('o npm run ci corre este script', () => {
    const pj = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    assert.equal(pj.scripts.ci, 'node scripts/ci-local.mjs');
  });
});

describe('KAN-487: a bateria em três fusos', () => {
  const FUSOS = ['Atlantic/Azores', 'Europe/Lisbon', 'UTC'];
  // Recebe: corridos — os comandos pedidos. Devolve: os das baterias.
  const baterias = (corridos) => corridos.filter((c) => c.args.includes('--test') && c.args.includes('testes/*.test.js'));

  test('corre em UTC, Lisboa e Açores, e a cobertura só numa', () => {
    const { corridos, resultados } = correr(YML, { opcoes: { fusos: true } });
    assert.deepEqual(baterias(corridos).map((c) => c.env.TZ).sort(), FUSOS);
    assert.deepEqual(baterias(corridos).filter((c) => c.args.includes('--experimental-test-coverage')).map((c) => c.env.TZ), ['UTC']);
    // o que não depende do relógio não se repete
    assert.equal(corridos.filter((c) => c.args.includes('scripts/gerar-docs.js')).length, 1);
    assert.equal(resultados.filter((r) => r.estado === 'falhou').length, 0);
  });

  test('sem --fusos, os outros dois contam como não corridos', () => {
    const { corridos, v } = correr();
    assert.deepEqual(baterias(corridos).map((c) => c.env.TZ), ['UTC']);
    assert.equal(v.estado, 'PARCIAL');
    assert.match(v.porCorrer[0].nome, /Europe\/Lisbon, Atlantic\/Azores/);
    assert.match(v.porCorrer[0].razao, /--fusos/);
  });

  test('um fuso que o node não aceitou chumba, em vez de correr no da máquina', () => {
    const teimosa = (cmd, args) => ({ status: 0, saida: args[0] === '-p' ? 'Europe/Lisbon\n' : '# web |\n' });
    const { resultados } = correr(YML, { troca: { executar: teimosa }, opcoes: { fusos: true } });
    const maus = resultados.filter((r) => r.estado === 'falhou');
    assert.deepEqual(maus.map((r) => r.fuso || 'UTC').sort(), ['Atlantic/Azores', 'UTC']);
    assert.match(maus[0].saida, /o fuso não pegou/);
  });

  test('o node lançado por este script vê o fuso pedido', () => {
    const amb = maquina();
    for (const tz of FUSOS) {
      const r = amb.executar(amb.node, ['-p', 'Intl.DateTimeFormat().resolvedOptions().timeZone'], { env: Object.assign({}, amb.env, { TZ: tz }) });
      assert.equal(r.saida.trim(), tz);
    }
  });

  test('o check «testes» continua a existir, com esse nome, e junta todos os outros jobs', () => {
    const junta = WF.jobs.testes;
    assert.ok(junta, 'o job «testes», que a regra do main exige');
    assert.equal(junta.name, undefined, 'um name: mudava o nome do check');
    assert.equal(junta.strategy, undefined, 'uma matriz fazia dele «testes (…)»');
    assert.equal(junta.if, '${{ always() }}', 'sem isto, um job falhado deixava-o saltado, que conta como verde');
    assert.deepEqual(junta.needs.slice().sort(), Object.keys(WF.jobs).filter((j) => j !== 'testes').sort());
    const passo = junta.steps[0];
    assert.deepEqual(Object.values(passo.env).sort(), junta.needs.map((j) => '${{ needs.' + j + '.result }}').sort());
  });

  const bash = maquina().bash;
  test('o passo que junta só fica verde quando as verificações e os fusos ficaram', { skip: bash ? false : 'sem bash' }, () => {
    const passo = WF.jobs.testes.steps[0];
    // Recebe: verificacoes, fusos — o resultado de cada job. Devolve: o código de saída do passo.
    const saida = (verificacoes, fusos) => spawnSync(bash, ['-e', '-c', passo.run], {
      env: Object.assign({}, process.env, { VERIFICACOES: verificacoes, FUSOS: fusos }),
    }).status;
    assert.equal(saida('success', 'success'), 0);
    for (const [a, b] of [['success', 'failure'], ['failure', 'success'], ['success', 'cancelled'], ['skipped', 'success'], ['success', 'skipped']]) {
      assert.notEqual(saida(a, b), 0, a + ' · ' + b);
    }
  });
});
