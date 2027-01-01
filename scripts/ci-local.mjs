// O workflow «Testes» corrido em casa, lido do próprio .github/workflows/testes.yml.
//
//   npm run ci                        as verificações, com a bateria em UTC e a cobertura
//   npm run ci -- --fusos             e a bateria nos outros fusos da matriz
//   npm run ci -- --sem-bateria       tudo menos a bateria (conta como não corrida)
//   npm run ci -- --commit <ref>      sobre um commit, com o testes.yml dele
//   npm run ci -- --promocao          com o guarda da chegada, como num PR para o main
//   npm run ci -- --guardar           não apaga a cópia onde correu
//
// Corre numa cópia temporária com o que o runner veria: os ficheiros que o git
// conhece (ou veria num commit), com LF, e só as dependências de produção. Os
// comandos, as versões e os limiares saem do YAML. Cada passo acaba em «passou»,
// «FALHOU», «não corre» (falta aqui um binário) ou «não se aplica». Um passo que
// este ficheiro não conhece, uma chave que não percebe ou uma linha do YAML que
// não sabe ler chumbam. O que não corre aqui nunca conta como verde: o
// veredicto é então PARCIAL.
//
// Sai com 1 quando alguma coisa falha, e com 0 quando o que correu passou.

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WORKFLOW = '.github/workflows/testes.yml';

/* ---------------------------------------------------------------- o YAML */

/* Lê o pouco de YAML que o testes.yml usa: mapas, listas, textos simples ou
   entre aspas, blocos «|» e «>-», e listas [a, b]. O que ficar de fora rebenta
   com o número da linha: uma leitura a meio dava um verde falso.
   Recebe: texto — o conteúdo do ficheiro.
   Devolve: o documento, com todos os valores em texto (ou null quando vazios). */
export function lerYaml(texto) {
  const linhas = String(texto).split(/\r?\n/);
  let i = 0;
  // Recebe: n — o índice da linha; porque — o que não se percebe. Devolve: nada, rebenta.
  const erro = (n, porque) => { throw new Error('YAML, linha ' + (n + 1) + ': ' + porque + '\n  ' + linhas[n]); };
  // Recebe: l — uma linha. Devolve: quantos espaços tem à frente.
  const recuo = (l) => l.length - l.trimStart().length;
  /* Salta o vazio e os comentários.
     Devolve: {n, ind, t} da próxima linha com conteúdo, ou null no fim. */
  const espreitar = () => {
    while (i < linhas.length && /^\s*(#.*)?$/.test(linhas[i])) i++;
    if (i >= linhas.length) return null;
    if (/^ *\t/.test(linhas[i])) erro(i, 'recuo com tabulação');
    return { n: i, ind: recuo(linhas[i]), t: linhas[i].trim() };
  };
  /* Um texto sem aspas, já sem o comentário do fim.
     Recebe: r — o que vem depois dos dois pontos; n — a linha.
     Devolve: o texto, ou null. */
  const simples = (r, n) => {
    const c = r.search(/\s#/);
    const v = (c >= 0 ? r.slice(0, c) : r).trim();
    if (/^[{}&*!%@`,\]?|>]/.test(v) || /^- /.test(v)) erro(n, 'uma forma de YAML que este leitor não sabe');
    if (/:(\s|$)/.test(v)) erro(n, 'um «: » num texto sem aspas');
    return v === 'null' || v === '~' ? null : v;
  };
  /* Um bloco «|» ou «>».
     Recebe: ind — o recuo da chave; estilo — '|' ou '>'; corta — '-' tira o
     fim de linha; n — a linha da chave.
     Devolve: o texto do bloco. */
  const bloco = (ind, estilo, corta, n) => {
    const corpo = [];
    let base = null;
    while (i < linhas.length) {
      const l = linhas[i];
      if (!l.trim()) { corpo.push(''); i++; continue; }
      if (recuo(l) <= ind) break;
      if (base === null) base = recuo(l);
      if (recuo(l) < base) erro(i, 'menos recuo do que o princípio do bloco');
      corpo.push(l.slice(base));
      i++;
    }
    while (corpo.length && corpo[corpo.length - 1] === '') corpo.pop();
    if (estilo === '>' && corpo.some((x) => x === '' || /^\s/.test(x))) erro(n, 'um bloco «>» com linhas em branco ou mais recuadas');
    return corpo.join(estilo === '>' ? ' ' : '\n') + (corta ? '' : '\n');
  };
  /* O valor de uma chave ou de um elemento.
     Recebe: resto — o que vem na mesma linha; ind — o recuo de quem o tem; n — a linha.
     Devolve: o texto, a lista ou o mapa. */
  const valor = (resto, ind, n) => {
    const r = resto.trim();
    if (r === '' || r.startsWith('#')) {
      const p = espreitar();
      return p && p.ind > ind ? no(p) : null;
    }
    const b = /^([|>])(-?)\s*(?:#.*)?$/.exec(r);
    if (b) return bloco(ind, b[1], b[2], n);
    if (r[0] === '[') {
      const m = /^\[([^[\]{}"']*)\]\s*(?:#.*)?$/.exec(r);
      if (!m) erro(n, 'uma lista [ ] que este leitor não sabe');
      return m[1].split(',').map((x) => x.trim()).filter(Boolean);
    }
    if (r[0] === '"' || r[0] === "'") {
      const m = r[0] === '"' ? /^"([^"\\]*)"\s*(?:#.*)?$/.exec(r) : /^'((?:[^']|'')*)'\s*(?:#.*)?$/.exec(r);
      if (!m) erro(n, 'umas aspas que este leitor não sabe');
      return r[0] === '"' ? m[1] : m[1].replace(/''/g, "'");
    }
    return simples(r, n);
  };
  /* Um mapa cujas chaves estão todas no mesmo recuo.
     Recebe: ind — o recuo. Devolve: o objeto. */
  const mapa = (ind) => {
    const o = {};
    for (;;) {
      const p = espreitar();
      if (!p || p.ind < ind) return o;
      if (p.ind > ind) erro(p.n, 'um recuo que não se esperava');
      const m = /^([A-Za-z_][\w.-]*):(?:\s+(.*))?$/.exec(p.t);
      if (!m) erro(p.n, 'não se percebe esta linha');
      if (Object.hasOwn(o, m[1])) erro(p.n, 'a chave «' + m[1] + '» repetida');
      i++;
      o[m[1]] = valor(m[2] || '', ind, p.n);
    }
  };
  /* Uma lista «- ».
     Recebe: ind — o recuo dos traços. Devolve: o array. */
  const lista = (ind) => {
    const a = [];
    for (;;) {
      const p = espreitar();
      if (!p || p.ind < ind) return a;
      if (p.ind > ind || !/^- /.test(p.t)) erro(p.n, 'esperava-se um «- » neste recuo');
      const resto = p.t.slice(2).trim();
      if (/^[A-Za-z_][\w.-]*:(\s|$)/.test(resto)) {
        // um mapa que começa na linha do traço: lê-se como se as chaves estivessem todas ali recuadas
        const coluna = p.ind + p.t.indexOf(resto);
        linhas[p.n] = ' '.repeat(coluna) + resto;
        a.push(mapa(coluna));
      } else {
        i++;
        a.push(valor(resto, ind, p.n));
      }
    }
  };
  // Recebe: p — a primeira linha do nó. Devolve: a lista ou o mapa que começa ali.
  const no = (p) => (/^- /.test(p.t) ? lista(p.ind) : mapa(p.ind));

  const p = espreitar();
  const doc = p ? no(p) : null;
  const sobra = espreitar();
  if (sobra) erro(sobra.n, 'ficou por ler');
  return doc;
}

/* ------------------------------------------------- o que se sabe correr */

/* As linhas de um run: que fazem alguma coisa.
   Recebe: script — o texto do run. Devolve: as linhas, sem as vazias nem os comentários. */
const linhasDe = (script) => String(script).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

/* Os argumentos de um run: que é um só «node …», sem nada que peça uma shell.
   Recebe: script — o texto do run.
   Devolve: os argumentos do node, ou null se precisar do bash. */
export function argumentosDoNode(script) {
  const l = String(script).trim();
  if (l.includes('\n') || !/^node\s/.test(l)) return null;
  if (/[|&;<>$`()*?{}\\']/.test(l.replace(/"[^"]*"/g, ''))) return null;
  return [...l.matchAll(/(?:[^\s"]+|"[^"]*")+/g)].slice(1).map((x) => x[0].replace(/"/g, ''));
}

// O plano de um passo que esta máquina não consegue correr (o veredicto fica PARCIAL). Recebe: razao — a frase. Devolve: {tipo, razao}.
const nao = (razao) => ({ tipo: 'nao-corre', razao });
// O plano de um passo que só faz sentido no GitHub. Recebe: razao — a frase. Devolve: {tipo, razao}.
const fora = (razao) => ({ tipo: 'nao-se-aplica', razao });
// O plano de um passo que o script não conhece (o veredicto chumba). Recebe: razao — a frase. Devolve: {tipo, razao}.
const desconhecido = (razao) => ({ tipo: 'desconhecido', razao });
// Recebe: r — o {status, saida} de um comando. Devolve: {ok, saida}.
const resultado = (r) => ({ ok: r.status === 0, saida: r.saida });

/* Um run: corrido como lá está: o node diretamente, o resto no bash, como o
   runner («bash -e»).
   Recebe: script — o texto; c — o contexto do passo ({amb, env, arvore}).
   Devolve: {tipo: 'correr', faz} ou o «não corre» com a razão. */
function comoLaEsta(script, c) {
  const args = argumentosDoNode(script);
  if (args) return { tipo: 'correr', faz: () => resultado(c.amb.executar(c.amb.node, args, { cwd: c.arvore, env: c.env })) };
  if (!c.amb.bash) return nao('não há aqui um bash que o corra');
  // o Git Bash deita fora o TZ ao lançar um programa do Windows: o comando corria no fuso da máquina
  if (c.amb.plataforma === 'win32' && c.env.TZ !== 'UTC') return nao('o bash do Windows perde o TZ=' + c.env.TZ);
  return { tipo: 'correr', faz: () => resultado(c.amb.executar(c.amb.bash, ['-e', '-c', script], { cwd: c.arvore, env: c.env })) };
}

/* O resumo de uma corrida da bateria, tirado da saída TAP do node --test.
   Recebe: saida — o texto todo.
   Devolve: as linhas a mostrar: os totais, a cobertura, os limiares falhados e os testes que falharam. */
export function resumoDaBateria(saida) {
  const linhas = String(saida).split(/\r?\n/);
  // o ÚLTIMO de cada: um teste pode correr outra bateria lá dentro, e a dele sai primeiro
  const ultimo = (re) => linhas.filter((l) => re.test(l)).pop();
  const totais = ['tests', 'pass', 'fail', 'skipped'].map((k) => ultimo(new RegExp('^# ' + k + ' \\d+'))).filter(Boolean).map((l) => l.slice(2));
  const cobertura = ultimo(/^# all files\s*\|/);
  const maus = [];
  linhas.forEach((l, n) => {
    if (!/^\s*not ok /.test(l)) return;
    const onde = linhas.slice(n, n + 8).find((x) => /location:/.test(x));
    maus.push(l.trim() + (onde ? '  ' + onde.trim() : ''));
  });
  return [totais.join(' · '), cobertura ? 'cobertura (linhas, ramos, funções): ' + cobertura.split('|').slice(1, 4).map((x) => x.trim()).join(' / ') : '']
    .concat(linhas.filter((l) => /does not meet threshold/.test(l)).map((l) => l.replace(/^# /, '')), maus.slice(0, 30))
    .filter(Boolean);
}

/* A bateria: o node diretamente, com o fuso conferido antes.
   Recebe: p — o passo; c — o contexto.
   Devolve: o plano do passo. */
function bateria(p, c) {
  const args = argumentosDoNode(p.run || '');
  if (!args || !args.includes('--test')) return desconhecido('a bateria já não é um «node --test …» que se leia');
  if (c.opcoes.semBateria) return nao('pediste --sem-bateria');
  const comCobertura = args.includes('--experimental-test-coverage');
  return {
    tipo: 'correr',
    faz: () => {
      const visto = c.amb.executar(c.amb.node, ['-p', 'Intl.DateTimeFormat().resolvedOptions().timeZone'], { cwd: c.arvore, env: c.env }).saida.trim();
      if (visto !== c.env.TZ) return { ok: false, saida: 'o fuso não pegou: pediu-se ' + c.env.TZ + ' e o node diz ' + visto };
      const r = c.amb.executar(c.amb.node, args, { cwd: c.arvore, env: c.env });
      const resumo = resumoDaBateria(r.saida);
      // os limiares foram medidos com o web/ dentro: sem ele na tabela, o número daqui media outra coisa
      if (r.status === 0 && comCobertura && !/^# +web +\|/m.test(r.saida)) {
        return { ok: false, saida: r.saida, resumo: resumo.concat('a cobertura daqui não conta o web/: não se compara com a do CI') };
      }
      return { ok: r.status === 0, saida: r.saida, resumo };
    },
  };
}

/* O lint, linha a linha. O CI instala o eslint em /tmp/lint e liga o globals
   ao node_modules; aqui instala-se numa pasta temporária fora do repositório e
   o globals resolve-se de lá, sem escrever na árvore.
   Recebe: p — o passo; c — o contexto.
   Devolve: o plano; uma linha que não se conheça é um passo desconhecido. */
function lint(p, c) {
  const feitos = [];
  let prefixo = null;
  let pacotes = null;
  for (const l of linhasDe(p.run || '')) {
    let m;
    if (l === 'set -e') continue;
    if ((m = /^npm install --prefix (\S+) --no-save --no-audit --no-fund ((?:@?[\w./-]+@\d+\.\d+\.\d+ ?)+)$/.exec(l))) {
      prefixo = m[1];
      pacotes = m[2].trim().split(' ');
    } else if (prefixo && l === 'ln -sfn ' + prefixo + '/node_modules/globals node_modules/globals') {
      continue;
    } else if (prefixo && l.startsWith(prefixo + '/node_modules/.bin/eslint ')) {
      feitos.push({ eslint: l.split(/\s+/).slice(1) });
    } else if (argumentosDoNode(l)) {
      feitos.push({ node: argumentosDoNode(l) });
    } else {
      return desconhecido('uma linha do lint que este ficheiro não conhece: ' + l);
    }
  }
  if (!pacotes || !feitos.some((f) => f.eslint)) return desconhecido('o lint já não instala e corre o eslint como este ficheiro espera');
  return {
    tipo: 'correr',
    traducao: pacotes.join(' e ') + ' numa pasta temporária; o globals resolve-se de lá em vez do ln para node_modules',
    faz: () => {
      const pasta = c.amb.pastaDoLint(pacotes);
      if (!pasta) return { ok: false, saida: 'não se conseguiu instalar ' + pacotes.join(' ') };
      const env = Object.assign({}, c.env, { NODE_OPTIONS: resolverDe(pasta, 'globals') });
      let saida = '';
      for (const f of feitos) {
        const args = f.node || [path.join(pasta, 'node_modules', 'eslint', 'bin', 'eslint.js')].concat(f.eslint);
        const r = c.amb.executar(c.amb.node, args, { cwd: c.arvore, env });
        saida += r.saida;
        if (r.status !== 0) return { ok: false, saida };
      }
      return { ok: true, saida };
    },
  };
}

/* Os tipos conferidos pelo tsc, linha a linha. O CI instala o TypeScript em
   /tmp/tipos; aqui é o de uma pasta temporária, como no lint.
   Recebe: p — o passo; c — o contexto.
   Devolve: o plano; uma linha que não se conheça é um passo desconhecido. */
function tipos(p, c) {
  const [um, instala, confere, prova, ...resto] = linhasDe(p.run || '');
  const m = /^npm install --prefix (\S+) --no-save --no-audit --no-fund (typescript@\d+\.\d+\.\d+)$/.exec(instala || '');
  const tsc = m && m[1] + '/node_modules/typescript/bin/tsc';
  if (um !== 'set -e' || !m || p.env?.TSC !== tsc || confere !== 'node ' + tsc + ' -p tsconfig.tipos.json' ||
    prova !== 'node --test testes/tipos.test.js' || resto.length) {
    return desconhecido('o passo dos tipos mudou: a tradução já não serve');
  }
  return {
    tipo: 'correr',
    traducao: m[2] + ' numa pasta temporária, em vez de ' + m[1],
    faz: () => {
      const pasta = c.amb.pastaDoLint([m[2]]);
      if (!pasta) return { ok: false, saida: 'não se conseguiu instalar o ' + m[2] };
      const daqui = path.join(pasta, 'node_modules', 'typescript', 'bin', 'tsc');
      const opcoes = { cwd: c.arvore, env: Object.assign({}, c.env, { TSC: daqui }) };
      const r = c.amb.executar(c.amb.node, [daqui, '-p', 'tsconfig.tipos.json'], opcoes);
      if (r.status !== 0) return { ok: false, saida: r.saida };
      const t = c.amb.executar(c.amb.node, argumentosDoNode(prova), opcoes);
      return { ok: t.status === 0, saida: r.saida + t.saida };
    },
  };
}

/* O NODE_OPTIONS que faz um «import» de um pacote ir buscá-lo à pasta do lint.
   Recebe: pasta — onde o pacote está instalado; pacote — o nome.
   Devolve: o texto da opção --import. */
function resolverDe(pasta, pacote) {
  // Recebe: js — o código de um módulo. Devolve: o endereço data: dele, sem espaços.
  const data = (js) => 'data:text/javascript;base64,' + Buffer.from(js).toString('base64');
  const alvo = pathToFileURL(path.join(pasta, 'node_modules', pacote, 'index.js')).href;
  const gancho = 'export async function resolve(s, c, n) { return s === ' + JSON.stringify(pacote) +
    ' ? { url: ' + JSON.stringify(alvo) + ', shortCircuit: true } : n(s, c); }';
  return '--import=' + data('import { register } from "node:module"; register(' + JSON.stringify(data(gancho)) + ');');
}

/* Um binário do CI, na versão que o passo dos downloads fixa.
   Recebe: nome — 'gitleaks' ou 'actionlint'; c — o contexto.
   Devolve: null se cá está essa versão, senão a razão para não correr. */
function faltaBinario(nome, c) {
  const pedida = c.versoes[nome];
  const ha = c.amb.versaoDe(nome);
  if (!pedida) return 'o testes.yml não diz a versão do ' + nome;
  if (!ha) return 'não há aqui o ' + nome + ' ' + pedida;
  return ha === pedida ? null : 'há aqui o ' + nome + ' ' + ha + ', e o CI usa o ' + pedida;
}

// o que as linhas do passo dos downloads podem ser
const SO_DESCARREGA = [/^set -e$/, /^[A-Z]+_(VERSAO|SHA256)=\S+$/, /^mkdir -p \S+ && cd \S+$/, /^curl -sSfL -o \S+ "https:\/\/github\.com\/[^"]+"$/,
  /^echo "\$\{[A-Z]+_SHA256\}  \S+" \| sha256sum -c -$/, /^tar -xzf \S+ \S+$/, /^echo "\S+" >> "\$GITHUB_PATH"$/];
// o passo do job «testes», que só junta o resultado dos outros
const JUNTA = 'Confirmar que os três fusos e as verificações ficaram verdes';

/* Os passos que o testes.yml pode ter, pelo nome (ou pela action). Um nome que
   não esteja aqui chumba: um passo novo no CI sem par em casa era o verde falso
   que este ficheiro existe para acabar. Cada um recebe (passo, contexto) e
   devolve o plano do passo. */
const PASSOS = {
  'actions/checkout': (p) => {
    if (Object.keys(p.with || {}).some((k) => k !== 'fetch-depth')) return desconhecido('o checkout pede agora mais do que o histórico');
    return { tipo: 'correr', umaVez: true, traducao: 'usa-se a cópia da árvore daqui', faz: () => ({ ok: true, saida: '' }) };
  },
  'actions/setup-node': (p, c) => {
    const pedida = p.with && p.with['node-version'];
    if (!pedida) return desconhecido('o setup-node já não diz a versão do node');
    const outra = pedida !== c.amb.versaoNode;
    return {
      tipo: 'correr', umaVez: true,
      traducao: 'o node desta máquina, ' + c.amb.versaoNode + (outra ? '; o CI usa o ' + pedida + ', e a cobertura pode dar outro número' : ', o mesmo do CI'),
      faz: () => ({ ok: true, saida: '' }),
    };
  },
  'Instalar as dependências do worker': (p, c) => {
    if (!/^npm ci --omit=dev( --[a-z-]+)*$/.test(String(p.run).trim())) return desconhecido('o npm ci mudou: a tradução já não serve');
    return {
      tipo: 'correr', umaVez: true, traducao: 'copiam-se do node_modules daqui as dependências de produção, às versões do package-lock.json, sem descarregar nada',
      faz: () => c.amb.copiarDependencias(c.raiz, c.arvore),
    };
  },
  'Gerar a documentação': (p, c) => Object.assign({ umaVez: true }, comoLaEsta(p.run, c)),
  'Correr os testes': bateria,
  'Correr a bateria noutro fuso': bateria,
  'Descarregar os binários de verificação': (p) => {
    // o passo só pode descarregar: uma verificação metida aqui dentro ficava por correr, calada
    const estranha = linhasDe(p.run).find((l) => !SO_DESCARREGA.some((re) => re.test(l)));
    if (estranha) return desconhecido('uma linha do passo dos downloads que este ficheiro não conhece: ' + estranha);
    return {
      tipo: 'correr', umaVez: true, traducao: 'nada se descarrega: usam-se o gitleaks e o actionlint que já houver, na versão do YAML',
      faz: () => ({ ok: true, saida: '' }),
    };
  },
  'Procurar segredos na árvore': (p, c) => {
    const falta = faltaBinario('gitleaks', c);
    return falta ? nao(falta) : comoLaEsta(p.run, c);
  },
  'Análise estática de segurança (Semgrep)': (p, c) => {
    const m = /^\s*imagem="([^"]+@sha256:[0-9a-f]{64})"/m.exec(p.run || '');
    if (!m) return desconhecido('o passo do Semgrep já não diz a imagem com o digest');
    if (!c.amb.bash) return nao('não há aqui um bash que o corra');
    if (!c.amb.temImagem(m[1])) return nao('é preciso o Docker a correr e a imagem ' + m[1].split('@')[0] + ' já puxada; este script não a descarrega');
    const temp = path.join(c.arvore, '..', 'runner-temp').replace(/\\/g, '/');
    // sem o pull, e sem o Git Bash mudar os caminhos que vão para dentro do contentor
    const antes = 'export MSYS_NO_PATHCONV=1\ndocker() { if [ "$1" = pull ]; then return 0; fi; command docker "$@"; }\nPWD="$(pwd -W 2>/dev/null || pwd)"\n';
    return {
      tipo: 'correr', traducao: 'com a imagem que já cá está, sem o docker pull',
      faz: () => {
        mkdirSync(temp, { recursive: true });
        return resultado(c.amb.executar(c.amb.bash, ['-e', '-c', antes + p.run], { cwd: c.arvore, env: Object.assign({}, c.env, { RUNNER_TEMP: temp }) }));
      },
    };
  },
  'Verificar os workflows': (p, c) => {
    const falta = faltaBinario('actionlint', c);
    if (falta) return nao(falta);
    // sem o shellcheck o actionlint salta os blocos run:, que é a maior parte do que ele vê aqui
    if (!c.amb.versaoDe('shellcheck')) return nao('não há aqui o shellcheck, que o actionlint usa nos blocos run:');
    return comoLaEsta(p.run, c);
  },
  'Verificar a sintaxe de todos os módulos': (p, c) => comoLaEsta(p.run, c),
  'Lint (no-undef e companhia)': lint,
  'Conferir os tipos (tsc)': tipos,
  'Verificar os scripts escritos dentro do HTML': (p, c) => comoLaEsta(p.run, c),
  'Confirmar que a app carrega todos os módulos': (p, c) => comoLaEsta(p.run, c),
  'Confirmar que a versao publicada esta em dia': (p, c) => comoLaEsta(p.run, c),
  'Confirmar que esta promoção chega a quem tem a app': (p, c) => {
    const linhas = linhasDe(p.run).filter((l) => l !== 'git fetch --no-tags origin main');
    if (p.if !== "github.base_ref == 'main'" || linhas.length !== 1 || !argumentosDoNode(linhas[0])) {
      return desconhecido('o guarda da chegada mudou: a tradução já não serve');
    }
    if (!c.opcoes.promocao) return fora('no CI só corre nos PR para o main (aqui: --promocao, ou um ramo promover/…)');
    if (c.opcoes.commit) return nao('precisa do git do repositório, e com --commit a árvore não o tem');
    return {
      tipo: 'correr', traducao: 'sem o git fetch: compara o HEAD com o origin/main que já cá está',
      faz: () => resultado(c.amb.executar(c.amb.node, argumentosDoNode(linhas[0]), { cwd: c.raiz, env: c.env })),
    };
  },
  'Validar as migrações da base de dados': (p, c) => comoLaEsta(p.run, c),
  [JUNTA]: (p) => {
    const linhas = linhasDe(p.run);
    if (linhas.some((l) => !/^(echo|test) /.test(l))) return desconhecido('o passo que junta os jobs faz agora mais do que conferir');
    return fora('é o veredicto no fim deste script');
  },
};

// o único «if:» de passo que se sabe avaliar é o da chegada, no handler dele
const COM_IF = 'Confirmar que esta promoção chega a quem tem a app';

/* Troca ${{ matrix.x }} pelo valor desta volta da matriz.
   Recebe: v — o texto; matriz — {x: valor}.
   Devolve: o texto, ou null se sobrar uma expressão que não se sabe avaliar. */
function comMatriz(v, matriz) {
  const t = String(v).replace(/\$\{\{\s*matrix\.([\w-]+)\s*\}\}/g, (todo, k) => (Object.hasOwn(matriz, k) ? matriz[k] : todo));
  return t.includes('${{') ? null : t;
}

/* O plano de uma corrida: um item por passo, na ordem do workflow, sem correr
   nada.
   Recebe: wf — o workflow já lido (lerYaml); ctx — {amb, opcoes, arvore, raiz},
   com amb a máquina (ver maquina()) e opcoes {fusos, semBateria, promocao, commit}.
   Devolve: [{job, nome, fuso, tipo, razao, traducao, faz}], com tipo 'correr',
   'nao-corre', 'nao-se-aplica' ou 'desconhecido'. */
export function planear(wf, ctx) {
  const plano = [];
  const jaFeitos = new Set();
  // Recebe: job, nome — onde; porque — o que não se percebe. Devolve: nada (junta o item ao plano).
  const chumba = (job, nome, porque) => plano.push({ job, nome, tipo: 'desconhecido', razao: porque });
  for (const k of Object.keys(wf || {})) {
    if (!['name', 'on', 'concurrency', 'permissions', 'jobs'].includes(k)) chumba('', 'o workflow', 'a chave «' + k + '» muda a corrida e este ficheiro não a conhece');
  }
  const jobs = Object.entries((wf && wf.jobs) || {});
  if (!jobs.length) chumba('', 'o workflow', 'sem jobs');
  // as versões dos binários, do passo que os descarrega
  const versoes = {};
  for (const [, job] of jobs) {
    for (const p of job.steps || []) {
      for (const m of String(p.run || '').matchAll(/^(GITLEAKS|ACTIONLINT)_VERSAO=([\d.]+)$/mg)) versoes[m[1].toLowerCase()] = m[2];
    }
  }
  for (const [nomeDoJob, job] of jobs) {
    for (const k of Object.keys(job)) {
      if (!['name', 'runs-on', 'env', 'steps', 'strategy', 'needs', 'if', 'timeout-minutes'].includes(k)) chumba(nomeDoJob, 'o job ' + nomeDoJob, 'a chave «' + k + '» não se conhece');
    }
    if (job.if && job.if !== '${{ always() }}') chumba(nomeDoJob, 'o job ' + nomeDoJob, 'um «if:» que não se sabe avaliar: ' + job.if);
    let voltas = [{}];
    if (job.strategy) {
      const { matrix, 'fail-fast': _semEfeito, ...resto } = job.strategy;
      const eixos = Object.entries(matrix || {});
      if (Object.keys(resto).length || !eixos.length || eixos.some(([k, v]) => !Array.isArray(v) || k === 'include' || k === 'exclude')) {
        chumba(nomeDoJob, 'o job ' + nomeDoJob, 'uma estratégia que este ficheiro não conhece');
      } else {
        for (const [k, valores] of eixos) voltas = voltas.flatMap((v) => valores.map((x) => Object.assign({}, v, { [k]: x })));
      }
    }
    const doJob = [];
    for (const matriz of voltas) {
      const envDoJob = {};
      for (const [k, v] of Object.entries(job.env || {})) {
        envDoJob[k] = comMatriz(v, matriz);
        if (envDoJob[k] === null) chumba(nomeDoJob, 'o job ' + nomeDoJob, 'um env que não se sabe avaliar: ' + k + ': ' + v);
      }
      // o runner do GitHub está em UTC: é o fuso de um job que não diga outro
      if (!envDoJob.TZ) envDoJob.TZ = 'UTC';
      for (const p of job.steps || []) {
        const chave = p.name || String(p.uses || '').split('@')[0] || 'um passo sem nome';
        const item = { job: nomeDoJob, nome: chave, fuso: job.strategy ? envDoJob.TZ : undefined };
        const estranhas = Object.keys(p).filter((k) => !['name', 'uses', 'with', 'run', 'env', 'if'].includes(k));
        const env = {};
        for (const [k, v] of Object.entries(p.env || {})) env[k] = comMatriz(v, matriz);
        let feito;
        if (!Object.hasOwn(PASSOS, chave)) feito = desconhecido('um passo do testes.yml que o ci-local.mjs não conhece');
        else if (estranhas.length) feito = desconhecido('a chave «' + estranhas[0] + '» num passo não se conhece');
        else if (p.if && chave !== COM_IF) feito = desconhecido('um «if:» que não se sabe avaliar: ' + p.if);
        else if (chave !== JUNTA && Object.values(env).includes(null)) feito = desconhecido('um env que não se sabe avaliar');
        else {
          feito = PASSOS[chave](p, {
            amb: ctx.amb, opcoes: ctx.opcoes, arvore: ctx.arvore, raiz: ctx.raiz, versoes,
            env: Object.assign({}, ctx.amb.env, envDoJob, env),
          });
        }
        const marca = chave + '\n' + (p.run || '');
        if (feito.umaVez && jaFeitos.has(marca)) feito = fora('igual ao passo de cima: não se repete');
        // só conta como feito o que vai mesmo correr: uma matriz sem --fusos não prepara nada
        else if (feito.umaVez && (!job.strategy || ctx.opcoes.fusos)) jaFeitos.add(marca);
        doJob.push(Object.assign(item, feito));
      }
    }
    if (job.strategy && !ctx.opcoes.fusos) {
      plano.push(...doJob.filter((x) => x.tipo === 'desconhecido'));
      plano.push({ job: nomeDoJob, nome: 'O job «' + nomeDoJob + '» (' + voltas.map((v) => Object.values(v).join(' ')).join(', ') + ')', tipo: 'nao-corre', razao: 'só com --fusos' });
    } else plano.push(...doJob);
  }
  return plano;
}

/* Corre o plano, pela ordem.
   Recebe: plano — o de planear; avisar (opcional) — chamada com cada item
   acabado, já com o «estado».
   Devolve: o plano com estado 'passou', 'falhou', 'nao-corre' ou 'nao-se-aplica'
   (um passo desconhecido é um «falhou»). */
export function correrPlano(plano, avisar = () => {}) {
  return plano.map((item) => {
    const t0 = Date.now();
    let r = { estado: item.tipo };
    if (item.tipo === 'desconhecido') r = { estado: 'falhou' };
    if (item.tipo === 'correr') {
      try {
        const f = item.faz();
        r = { estado: f.ok ? 'passou' : 'falhou', saida: f.saida, resumo: f.resumo };
      } catch (e) {
        r = { estado: 'falhou', saida: String((e && e.stack) || e) };
      }
      r.segundos = Math.round((Date.now() - t0) / 1000);
    }
    const feito = Object.assign({}, item, r);
    avisar(feito);
    return feito;
  });
}

/* O veredicto de uma corrida. Um passo que não correu aqui nunca dá verde.
   Recebe: resultados — os de correrPlano.
   Devolve: {estado: 'VERDE' | 'PARCIAL' | 'VERMELHO', falhas, porCorrer, texto}. */
export function veredicto(resultados) {
  const falhas = resultados.filter((r) => r.estado === 'falhou');
  const porCorrer = resultados.filter((r) => r.estado === 'nao-corre');
  // Recebe: n — quantos; um, varios — a frase no singular e no plural. Devolve: a frase com o número.
  const conta = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  const faltam = porCorrer.length ? conta(porCorrer.length, 'passo não corre aqui', 'passos não correm aqui') : '';
  if (falhas.length) {
    return { estado: 'VERMELHO', falhas, porCorrer, texto: 'VERMELHO: ' + conta(falhas.length, 'passo falhou', 'passos falharam') + (faltam ? ', e ' + faltam : '') };
  }
  if (porCorrer.length || !resultados.some((r) => r.estado === 'passou')) {
    return { estado: 'PARCIAL', falhas, porCorrer, texto: 'PARCIAL: o que correu passou, mas ' + (faltam || 'não correu passo nenhum') + '. O CI ainda pode ficar vermelho' };
  }
  return { estado: 'VERDE', falhas, porCorrer, texto: 'VERDE: todos os passos correram e passaram' };
}

/* ------------------------------------------------------------- a máquina */

/* Corre um programa e junta o que escreveu.
   Recebe: cmd — o executável; args; opcoes — as do spawnSync.
   Devolve: {status, saida}. */
function executar(cmd, args, opcoes = {}) {
  const r = spawnSync(cmd, args, Object.assign({ encoding: 'utf8', maxBuffer: 1 << 29, windowsHide: true }, opcoes));
  return { status: r.status === null || r.error ? 1 : r.status, saida: (r.stdout || '') + (r.stderr || '') + (r.error ? String(r.error) : '') };
}

/* O bash que vê esta pasta: no Windows é o do Git (o do PATH costuma ser o do WSL).
   Devolve: o caminho, ou null. */
function acharBash() {
  const candidatos = process.platform === 'win32'
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')]
      .filter(Boolean).map((d) => path.join(d, 'Git', 'bin', 'bash.exe')).filter((b) => existsSync(b))
    : ['bash'];
  return candidatos.find((b) => executar(b, ['-c', 'true']).status === 0) || null;
}

/* Copia uma pasta ficheiro a ficheiro. O fs.cpSync do Node 22 rebenta no
   Windows quando o caminho de origem tem acentos.
   Recebe: de, para — as pastas.
   Devolve: nada. */
function copiarPasta(de, para) {
  mkdirSync(para, { recursive: true });
  for (const e of readdirSync(de, { withFileTypes: true })) {
    if (e.isDirectory()) copiarPasta(path.join(de, e.name), path.join(para, e.name));
    else copyFileSync(path.join(de, e.name), path.join(para, e.name));
  }
}

/* O «npm ci --omit=dev» sem rede: as dependências de produção do
   package-lock.json da árvore, copiadas do node_modules do repositório.
   Recebe: raiz — o repositório; arvore — a cópia onde se corre.
   Devolve: {ok, saida}. */
export function copiarDependencias(raiz, arvore) {
  const lock = JSON.parse(readFileSync(path.join(arvore, 'package-lock.json'), 'utf8'));
  let n = 0;
  for (const [onde, info] of Object.entries(lock.packages || {})) {
    if (!onde.startsWith('node_modules/') || info.dev || info.devOptional) continue;
    const de = path.join(raiz, onde);
    if (!existsSync(path.join(de, 'package.json'))) {
      if (info.optional) continue;
      return { ok: false, saida: 'falta ' + onde + ' no node_modules: corre «npm ci»' };
    }
    const versao = JSON.parse(readFileSync(path.join(de, 'package.json'), 'utf8')).version;
    if (versao !== info.version) return { ok: false, saida: onde + ' está na ' + versao + ' e o package-lock.json pede a ' + info.version + ': corre «npm ci»' };
    copiarPasta(de, path.join(arvore, onde));
    n++;
  }
  return { ok: true, saida: n + ' pacotes de produção' };
}

/* A pasta temporária com os pacotes do lint às versões pedidas: uma que já
   sirva (a de UNLAZY_LINT_DIR também), ou uma nova com o npm install.
   Recebe: pacotes — ['eslint@10.10.0', …].
   Devolve: a pasta, ou null se a instalação falhar. */
function pastaDoLint(pacotes) {
  // Recebe: d — uma pasta. Devolve: true se tem todos os pacotes nas versões pedidas.
  const serve = (d) => pacotes.every((p) => {
    const corte = p.lastIndexOf('@');
    const pj = path.join(d, 'node_modules', p.slice(0, corte), 'package.json');
    return existsSync(pj) && JSON.parse(readFileSync(pj, 'utf8')).version === p.slice(corte + 1);
  });
  const nova = path.join(tmpdir(), 'rendorium-lint-' + pacotes.join('-').replace(/[^\w.@-]/g, '_'));
  const ha = [process.env.UNLAZY_LINT_DIR, path.join(tmpdir(), 'rendorium-lint'), nova].filter(Boolean).find(serve);
  if (ha) return ha;
  const win = process.platform === 'win32';
  mkdirSync(nova, { recursive: true });
  // no Windows o npm é um .cmd e pede a shell: o caminho vai entre aspas
  const r = executar(win ? 'npm.cmd' : 'npm', ['install', '--prefix', win ? '"' + nova + '"' : nova, '--no-save', '--no-audit', '--no-fund', ...pacotes], { shell: win });
  return r.status === 0 && serve(nova) ? nova : null;
}

/* A máquina onde se corre: o que há e como se corre.
   Devolve: o objeto que o planear recebe em ctx.amb. */
export function maquina() {
  const env = Object.assign({}, process.env, { CI: 'true' });
  delete env.NODE_OPTIONS;
  delete env.NODE_TEST_CONTEXT; // dentro de um «node --test», o de dentro calava-se
  // o node que corre este script é o que os comandos encontram
  const caminho = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
  env[caminho] = path.dirname(process.execPath) + path.delimiter + (env[caminho] || '');
  return {
    plataforma: process.platform,
    versaoNode: process.versions.node,
    node: process.execPath,
    bash: acharBash(),
    env,
    executar,
    copiarDependencias,
    pastaDoLint,
    versaoDe: (nome) => {
      const r = executar(nome, [nome === 'actionlint' ? '-version' : nome === 'shellcheck' ? '--version' : 'version']);
      const m = r.status === 0 && /(\d+\.\d+\.\d+)/.exec(r.saida);
      return m ? m[1] : null;
    },
    temImagem: (imagem) => executar('docker', ['image', 'inspect', '--format', '{{.Id}}', imagem]).status === 0,
  };
}

/* Escreve em destino o que o runner veria: o conteúdo de um commit, ou o da
   árvore de trabalho (o que o git segue mais o que é novo e não está no
   .gitignore), com os fins de linha em LF como o .gitattributes os deixa.
   Recebe: raiz — o repositório; destino — pasta vazia; ref (opcional) — o commit.
   Devolve: quantos ficheiros da árvore de trabalho foram, ou null num commit. */
export function copiarArvore(raiz, destino, ref) {
  mkdirSync(destino, { recursive: true });
  if (ref) {
    const a = spawnSync('git', ['archive', '--format=tar', ref], { cwd: raiz, maxBuffer: 1 << 29 });
    if (a.status !== 0) throw new Error('git archive ' + ref + ': ' + String(a.stderr).trim());
    const t = spawnSync('tar', ['-xf', '-'], { cwd: destino, input: a.stdout });
    if (t.status !== 0) throw new Error('tar: ' + String(t.stderr).trim());
    return null;
  }
  const g = spawnSync('git', ['ls-files', '-z', '-co', '--exclude-standard'], { cwd: raiz, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (g.status !== 0) throw new Error('git ls-files: ' + g.stderr);
  let n = 0;
  for (const f of g.stdout.split('\0').filter(Boolean)) {
    const de = path.join(raiz, f);
    if (!existsSync(de)) continue; // apagado e ainda não registado
    let dados = readFileSync(de);
    if (!f.endsWith('.bat') && !dados.subarray(0, 8000).includes(0)) dados = Buffer.from(dados.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
    const para = path.join(destino, f);
    mkdirSync(path.dirname(para), { recursive: true });
    writeFileSync(para, dados);
    n++;
  }
  return n;
}

const NOMES = { passou: 'passou   ', falhou: 'FALHOU   ', 'nao-corre': 'não corre', 'nao-se-aplica': 'n/a      ' };

/* Uma linha do relatório, com o que se traduziu e a razão do que não correu.
   Recebe: r — um resultado de correrPlano.
   Devolve: o texto, com os pormenores recuados por baixo. */
export function linhaDe(r) {
  const cabeca = NOMES[r.estado] + '  ' + r.nome + (r.fuso ? ' [' + r.fuso + ']' : '') + (r.segundos ? ' (' + r.segundos + ' s)' : '');
  const resto = [r.razao, r.traducao && 'traduzido: ' + r.traducao].concat(r.resumo || []).filter(Boolean);
  if (r.estado === 'falhou' && !r.resumo && r.saida) resto.push(...r.saida.trim().split('\n').slice(-30));
  return [cabeca].concat(resto.map((l) => '             ' + l)).join('\n');
}

/* A corrida inteira, da linha de comandos.
   Recebe: argv — os argumentos depois do nome do script.
   Devolve: o código de saída. */
function principal(argv) {
  const opcoes = { fusos: false, semBateria: false, promocao: false, guardar: false, commit: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--fusos') opcoes.fusos = true;
    else if (a === '--sem-bateria') opcoes.semBateria = true;
    else if (a === '--promocao') opcoes.promocao = true;
    else if (a === '--guardar') opcoes.guardar = true;
    else if (a === '--commit' && argv[i + 1]) opcoes.commit = argv[++i];
    else {
      console.error('uso: npm run ci -- [--fusos] [--sem-bateria] [--commit <ref>] [--promocao] [--guardar]');
      return 1;
    }
  }
  const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const ramo = executar('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: raiz }).saida.trim();
  if (!opcoes.commit && ramo.startsWith('promover/')) opcoes.promocao = true;
  // o caminho por extenso: com o curto do Windows (NOME~1) a cobertura não reconhecia os ficheiros
  const base = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'rendorium-ci-')));
  const arvore = path.join(base, 'arvore');
  let v;
  try {
    const n = copiarArvore(raiz, arvore, opcoes.commit);
    console.log('CI local ' + (opcoes.commit ? 'do commit ' + opcoes.commit : 'da árvore de trabalho, ' + n + ' ficheiros') + ' · ' + WORKFLOW + '\n');
    const wf = lerYaml(readFileSync(path.join(arvore, WORKFLOW), 'utf8'));
    const plano = planear(wf, { amb: maquina(), opcoes, arvore, raiz });
    let registo = 0;
    const resultados = correrPlano(plano, (r) => {
      console.log(linhaDe(r));
      if (r.saida) writeFileSync(path.join(base, 'registo-' + String(++registo).padStart(2, '0') + (r.estado === 'falhou' ? '-falhou' : '') + '.log'), r.nome + '\n\n' + r.saida);
    });
    v = veredicto(resultados);
    if (v.porCorrer.length) {
      console.log('\nNão correu aqui, e por isso não conta como verde:');
      for (const r of v.porCorrer) console.log('  · ' + r.nome + ': ' + r.razao);
    }
    console.log('\nCI LOCAL ' + v.texto);
  } finally {
    if (opcoes.guardar) console.log('Ficou em ' + base);
    else if (v && v.estado === 'VERMELHO') {
      rmSync(arvore, { recursive: true, force: true });
      console.log('Os registos ficaram em ' + base);
    } else rmSync(base, { recursive: true, force: true });
  }
  return v.estado === 'VERMELHO' ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = principal(process.argv.slice(2));
  } catch (e) {
    console.error('CI LOCAL VERMELHO: ' + e.message);
    process.exitCode = 1;
  }
}
