// A mutação só nas linhas que mudaram desde um commit (KAN-474): o Stryker
// estraga cada uma de propósito (troca um < por <=, apaga um ramo, inverte uma
// condição) e diz quais dos estragos nenhum teste apanhou. É a prova de que os
// testes de uma mudança a verificam, e não só passam por lá.
//
//   node scripts/mutacao-do-diff.mjs --desde <commit>
//     --testes a,b          os testes a correr; sem isto, os que mudaram no diff
//     --so a,b              só estes ficheiros do diff
//     --aceites <ficheiro>  os sobreviventes aceites, cada um com a sua razão
//     --guardar <ficheiro>  escreve os sobreviventes nesse formato, por preencher
//     --vagas <n>           quantos correm ao mesmo tempo (2)
//     --parte <i>/<n>       só um bloco do trabalho, para não prender a máquina
//
// Sai com 0 se não sobrou nenhum por explicar, 1 se sobrou, 2 se não se mediu.
// Mede a árvore de trabalho, com o que ainda não está num commit.
//
// O Stryker não está no package.json e este script não o instala: usa o do
// node_modules, ou o da pasta que a variável STRYKER_DIR disser.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// a versão que o mutacao.yml instala; a 9 é a que se sabe ler
export const STRYKER = '9.6.1';

// o que se pode mutar: o código da app, do worker e dos scripts
const ALVO = /^(web\/(app|cloud)\/[^/]+|web\/[^/]+|worker\/src\/.+|scripts\/[^/]+)\.m?js$/;
const NUNCA = /^(worker\/src\/docs-gerados\.js|web\/(versao|avisos)\.js)$|\.min\.js$/;

/* O que corre antes de cada ficheiro de testes. O Stryker liga o estrago pelo
   process.env, e a app carrega-se nos testes dentro de um contexto de vm
   (testes/arnes.js), onde não há process: sem isto, nenhum estrago no web/ se
   ligava e sobreviviam todos. Cada contexto novo passa a ver o mesmo objeto.
   E ao primeiro teste que apanha o estrago, o ficheiro acaba ali: o resto dele
   já não dizia nada, e o Stryker não o sabe parar no Windows.
   O Stryker escolhe os testes ao ficheiro: um de 50 testes corria inteiro por
   cada estrago. A corrida sem estragos aponta que testes passam em cada um
   (na pasta MUTACAO_TESTES), e com ele ligado os outros saltam-se. O que corre
   fora de um teste, ao carregar ou num before, faz correr todos. Dois testes em
   que o segundo precisa do que o primeiro deixou davam um apanhado a mais. */
const PONTE = `
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire, syncBuiltinESMExports } from 'node:module';
const ns = globalThis.__stryker__ || (globalThis.__stryker__ = {});
if (ns.activeMutant === undefined) ns.activeMutant = process.env.__STRYKER_ACTIVE_MUTANT__;
const criar = vm.createContext;
vm.createContext = (...a) => {
  const c = criar(...a);
  if (!c.__stryker__) Object.defineProperty(c, '__stryker__', { value: ns, configurable: true, writable: true });
  return c;
};
vm.runInNewContext = (codigo, alvo, o) => vm.runInContext(codigo, vm.createContext(alvo || {}), o);
const pasta = process.env.MUTACAO_TESTES;
if (pasta) {
  const nt = createRequire(path.join(process.cwd(), 'x.js'))('node:test');
  const sitio = path.join(pasta, path.basename(process.argv[1] || 'x') + '.json');
  const ligado = process.env.__STRYKER_ACTIVE_MUTANT__;
  let atual = '', so = null;
  if (ligado) {
    const nomes = fs.existsSync(sitio) && JSON.parse(fs.readFileSync(sitio, 'utf8'))[ligado];
    if (nomes && !nomes.includes('')) so = new Set(nomes);
  } else {
    const quem = {};
    ns.mutantCoverage = { perTest: {}, static: new Proxy({}, { set(o, k, v) { o[k] = v; (quem[k] = quem[k] || new Set()).add(atual); return true; } }) };
    process.on('exit', () => fs.writeFileSync(sitio, JSON.stringify(quem, (k, v) => (v instanceof Set ? [...v] : v))));
  }
  const envolver = (f) => Object.assign(function (...a) {
    const i = a.findIndex((x) => typeof x === 'function');
    if (i < 0) return f.apply(this, a);
    const fn = a[i], nome = typeof a[0] === 'string' ? a[0] : fn.name;
    const opcoes = a.slice(0, i).find((x) => x && typeof x === 'object') || {};
    if (so && !so.has(nome) && fn.length < 2) return f.call(this, nome, Object.assign({}, opcoes, { skip: true }), fn);
    if (fn.length > 1) return f.apply(this, a);
    return f.call(this, nome, opcoes, async function (t) {
      atual = nome;
      try { return await fn.call(this, t); } finally { atual = ''; }
    });
  }, f);
  nt.test = envolver(nt.test);
  nt.it = envolver(nt.it);
}
syncBuiltinESMExports();
if (process.env.__STRYKER_ACTIVE_MUTANT__) {
  const escrever = process.stdout.write;
  process.stdout.write = function (t, ...r) {
    const v = escrever.call(this, t, ...r);
    if (/^\\s*not ok (?!.*# TODO)/m.test(String(t))) {
      escrever.call(this, '\\nnot ok 1 - estrago apanhado\\n1..1\\n');
      process.exit(1);
    }
    return v;
  };
}
`;
export const PONTE_URL = 'data:text/javascript,' + encodeURIComponent(PONTE);

/* As linhas novas ou mudadas de um diff.
   Recebe: diff — o texto do «git diff -U0».
   Devolve: {ficheiro: [[primeira, última], …]}; um troço só apagado não conta. */
export function linhasDoDiff(diff) {
  const r = {};
  let f = null;
  for (const l of diff.split('\n')) {
    const nome = /^\+\+\+ (?:b\/(.+?)|\/dev\/null)\t?\r?$/.exec(l);
    if (nome) { f = nome[1] || null; continue; }
    const m = f && /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(l);
    if (!m) continue;
    const n = m[2] === undefined ? 1 : Number(m[2]);
    if (n) (r[f] = r[f] || []).push([Number(m[1]), Number(m[1]) + n - 1]);
  }
  return r;
}

/* O que se muta e com que testes.
   Recebe: linhas — o de linhasDoDiff; pedido — {so, testes}, listas ou nada.
   Devolve: {mutar: ['ficheiro:1-3', …], testes: [ficheiro, …]}. */
export function planoDoDiff(linhas, pedido = {}) {
  const nomes = Object.keys(linhas);
  const alvos = nomes.filter((f) => ALVO.test(f) && !NUNCA.test(f) && (!pedido.so || pedido.so.includes(f)));
  return {
    mutar: alvos.flatMap((f) => linhas[f].map(([a, b]) => f + ':' + a + '-' + b)),
    testes: (pedido.testes || nomes.filter((f) => /^testes\/[^/]+\.test\.js$/.test(f))).slice().sort(),
  };
}

/* Um bloco do trabalho. Corta-se só onde começa uma função ou outra coisa de
   topo: um estrago que passasse de um bloco para o outro não entrava em nenhum.
   Recebe: mutar — o de planoDoDiff; textos — {ficheiro: texto}; i e n — que
   bloco, de quantos.
   Devolve: a parte de «mutar» que lhe cabe; juntos, os blocos são a lista toda. */
export function blocoDe(mutar, textos, i, n) {
  const pedacos = [];
  for (const m of mutar) {
    const [, f, a, b] = /^(.+):(\d+)-(\d+)$/.exec(m);
    const ls = textos[f].split('\n');
    let de = Number(a);
    for (let l = de + 1; l <= Number(b); l++) {
      if (/^(export|async|function|const|let|class)\b/.test(ls[l - 1] || '')) { pedacos.push([f, de, l - 1]); de = l; }
    }
    pedacos.push([f, de, Number(b)]);
  }
  const total = pedacos.reduce((s, [, a, b]) => s + b - a + 1, 0);
  let antes = 0;
  return pedacos.filter(([, a, b]) => {
    const meio = antes + (b - a + 1) / 2;
    antes += b - a + 1;
    return Math.floor(meio / total * n) === i - 1;
  }).map(([f, a, b]) => f + ':' + a + '-' + b);
}

/* Um troço de um ficheiro, pelas posições do relatório (linha e coluna desde 1).
   Recebe: texto — o ficheiro; l — {start, end}, cada um {line, column}.
   Devolve: o troço. */
function trocoDe(texto, l) {
  const ls = texto.split('\n').slice(l.start.line - 1, l.end.line);
  ls[ls.length - 1] = ls[ls.length - 1].slice(0, l.end.column - 1);
  ls[0] = ls[0].slice(l.start.column - 1);
  return ls.join('\n').replace(/\r/g, '');
}

/* Se um estrago só apagou uma frase para se ler: aí o sobrevivente diz que
   nenhum teste confere o texto, e não que a lógica anda por provar.
   Recebe: s — um sobrevivente, com mutador e de.
   Devolve: true ou false; o SQL não é uma frase. */
function eFrase(s) {
  return s.mutador === 'StringLiteral' && /\p{L}\s|\s\p{L}|</u.test(s.de) && !/\b(SELECT|INSERT|UPDATE|DELETE|WHERE|FROM|SET|AND)\b/.test(s.de);
}

/* O relatório do Stryker, reduzido ao que se decide.
   Recebe: rel — o JSON dele.
   Devolve: {ficheiros: {nome: {mortos, vivos}}, sobreviventes, frases}; cada
   sobrevivente é {ficheiro, linha, texto, mutador, de, para, coberto}. */
export function lerRelatorio(rel) {
  const r = { ficheiros: {}, sobreviventes: [], frases: 0 };
  for (const [nome, f] of Object.entries(rel.files)) {
    const ficheiro = nome.replace(/\\/g, '/');
    const conta = r.ficheiros[ficheiro] = { mortos: 0, vivos: 0 };
    const ls = f.source.split('\n');
    for (const m of f.mutants) {
      if (m.status === 'Killed' || m.status === 'Timeout') { conta.mortos++; continue; }
      if (m.status !== 'Survived' && m.status !== 'NoCoverage') continue;
      conta.vivos++;
      const s = {
        ficheiro, linha: m.location.start.line, texto: ls[m.location.start.line - 1].trim().slice(0, 200), mutador: m.mutatorName,
        de: trocoDe(f.source, m.location).slice(0, 400), para: String(m.replacement).replace(/\r/g, '').slice(0, 400), coberto: m.status === 'Survived',
      };
      if (eFrase(s)) r.frases++; else r.sobreviventes.push(s);
    }
  }
  r.sobreviventes.sort((a, b) => (a.ficheiro < b.ficheiro ? -1 : a.ficheiro > b.ficheiro ? 1 : a.linha - b.linha));
  return r;
}

/* O que identifica um sobrevivente. O número da linha fica de fora: uma linha
   nova mais acima mudava-o, e o estrago é o mesmo.
   Recebe: s — um sobrevivente. Devolve: um texto. */
export const chave = (s) => [s.ficheiro, s.texto, s.mutador, s.de, s.para].join('\u0000');

/* Separa os sobreviventes aceites dos que estão por explicar.
   Recebe: sobreviventes — os do relatório; aceites — a lista do ficheiro.
   Devolve: {porExplicar, aceites, semRazao, aMais}: semRazao são os aceites
   sem uma razão escrita, que não valem; aMais, os que já não sobrevivem. */
export function separarAceites(sobreviventes, aceites) {
  const comRazao = (a) => String(a.razao || '').trim().length >= 15;
  const validos = new Set(aceites.filter(comRazao).map(chave));
  const vivos = new Set(sobreviventes.map(chave));
  return {
    porExplicar: sobreviventes.filter((s) => !validos.has(chave(s))),
    aceites: sobreviventes.filter((s) => validos.has(chave(s))),
    semRazao: aceites.filter((a) => !comRazao(a)),
    aMais: aceites.filter((a) => comRazao(a) && !vivos.has(chave(a))),
  };
}

/* Um sobrevivente, para se ler.
   Recebe: s — o sobrevivente. Devolve: três linhas. */
export function linhaDoSobrevivente(s) {
  const curto = (t) => { const x = t.replace(/\s+/g, ' ').trim(); return x.length > 160 ? x.slice(0, 157) + '…' : x || '(nada)'; };
  return s.ficheiro + ':' + s.linha + '  ' + s.mutador +
    '\n    de:   ' + curto(s.de) + '\n    para: ' + curto(s.para);
}

/* A lista dos sobreviventes. Uma linha por onde nenhum teste passa diz-se uma
   vez, com quantos estragos levou: falta-lhe o teste, e não um por estrago.
   Recebe: lista — os sobreviventes. Devolve: o texto. */
export function listaDosSobreviventes(lista) {
  const semTeste = new Map();
  for (const s of lista) if (!s.coberto) semTeste.set(s.ficheiro + ':' + s.linha, (semTeste.get(s.ficheiro + ':' + s.linha) || 0) + 1);
  return lista.flatMap((s) => {
    if (s.coberto) return [linhaDoSobrevivente(s)];
    const onde = s.ficheiro + ':' + s.linha, n = semTeste.get(onde);
    semTeste.delete(onde);
    return n ? [onde + '  nenhum destes testes passa aqui (' + n + (n > 1 ? ' estragos' : ' estrago') + ')\n    ' + s.texto] : [];
  }).join('\n');
}

/* O Stryker que já houver.
   Recebe: raiz — a pasta do repositório; pasta (opcional) — onde procurar antes.
   Devolve: {bin, runner}, ou null. */
export function acharStryker(raiz, pasta) {
  for (const d of [pasta, raiz].filter(Boolean)) {
    const base = path.join(path.resolve(d), 'node_modules', '@stryker-mutator');
    const bin = path.join(base, 'core', 'bin', 'stryker.js');
    const runner = path.join(base, 'tap-runner', 'dist', 'src', 'index.js');
    if (!fs.existsSync(bin) || !fs.existsSync(runner)) continue;
    const v = JSON.parse(fs.readFileSync(path.join(base, 'core', 'package.json'), 'utf8')).version;
    if (v.split('.')[0] === STRYKER.split('.')[0]) return { bin, runner };
  }
  return null;
}

/* Os testes que falharam logo na corrida sem estragos, pelo que o Stryker diz.
   São os que leem o texto de um ficheiro, que ali está instrumentado.
   Recebe: saida — o que ele escreveu; testes — os que correram.
   Devolve: os nomes. */
export function falharamSemEstrago(saida, testes) {
  const i = saida.search(/failed (?:tests )?in the initial test run|Error running file/);
  return i < 0 ? [] : testes.filter((t) => saida.slice(i).replace(/\\/g, '/').includes(t));
}

/* Corre o Stryker. Um teste que falha sem estrago nenhum sai da lista, e diz-se.
   Recebe: o — {raiz, stryker, mutar, testes, vagas, limite (ms por
   estrago), html (onde deixar a página do relatório), correr}.
   Devolve: {relatorio, fora, saida}; relatorio é null se não se mediu. */
export function correrStryker(o) {
  const pasta = fs.mkdtempSync(path.join(tmpdir(), 'mutacao-'));
  const correr = o.correr || ((args) => {
    const env = Object.assign({}, process.env, { MUTACAO_TESTES: pasta });
    const r = spawnSync(process.execPath, args, { cwd: o.raiz, env, encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true });
    return { status: r.status, saida: (r.stdout || '') + (r.stderr || '') };
  });
  let testes = o.testes.slice();
  const fora = [];
  try {
    for (;;) {
      const json = path.join(pasta, 'relatorio.json');
      const config = path.join(pasta, 'stryker.json');
      fs.writeFileSync(config, JSON.stringify({
        testRunner: 'tap',
        plugins: [pathToFileURL(o.stryker.runner).href],
        tap: { testFiles: testes, forceBail: true, nodeArgs: ['--import', PONTE_URL] },
        mutate: o.mutar,
        ignorePatterns: ['/.unlazy', '/android', '/terraform', '/testes/ui/relatorio', '/testes/mutacao', '/.wrangler', '/.claude'],
        coverageAnalysis: 'perTest',
        reporters: o.html ? ['json', 'html'] : ['json'],
        jsonReporter: { fileName: json },
        htmlReporter: o.html ? { fileName: o.html } : undefined,
        tempDirName: '.stryker-tmp',
        cleanTempDir: 'always',
        concurrency: o.vagas || 2,
        timeoutMS: o.limite || 20000,
        disableTypeChecks: false,
        allowEmpty: true,
      }));
      const r = correr([o.stryker.bin, 'run', config]);
      if (fs.existsSync(json)) return { relatorio: JSON.parse(fs.readFileSync(json, 'utf8')), fora, saida: r.saida };
      const maus = falharamSemEstrago(r.saida, testes);
      fora.push(...maus);
      testes = testes.filter((t) => !maus.includes(t));
      if (!maus.length || !testes.length) return { relatorio: null, fora, saida: r.saida };
    }
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

/* Os argumentos da linha de comandos.
   Recebe: args — os de process.argv. Devolve: {desde, testes, so, aceites, guardar, vagas, parte: [i, n]}; rebenta com um que não conheça. */
export function lerArgumentos(args) {
  const o = {};
  const nomes = ['desde', 'testes', 'so', 'aceites', 'guardar', 'vagas', 'parte'];
  for (let i = 0; i < args.length; i += 2) {
    const n = args[i].replace(/^--/, '');
    if (!args[i].startsWith('--') || !nomes.includes(n) || args[i + 1] === undefined) throw new Error('não conheço «' + args[i] + '», ou falta-lhe o valor');
    o[n] = n === 'testes' || n === 'so' ? args[i + 1].split(',').filter(Boolean) : args[i + 1];
  }
  if (!o.desde || /^-/.test(o.desde)) throw new Error('falta o --desde <commit>');
  o.vagas = Number(o.vagas || 2);
  if (!Number.isInteger(o.vagas) || o.vagas < 1) throw new Error('--vagas é um número inteiro');
  o.parte = (o.parte || '1/1').split('/').map(Number);
  if (o.parte.length !== 2 || !o.parte.every(Number.isInteger) || o.parte[0] < 1 || o.parte[0] > o.parte[1]) throw new Error('--parte é como 2/5');
  return o;
}

/* O script.
   Recebe: args — os argumentos; raiz — a pasta do repositório; amb (opcional) —
   {git, diz, stryker, correr}, trocados nos testes.
   Devolve: o código de saída. */
export function principal(args, raiz, amb = {}) {
  const diz = amb.diz || ((t) => console.log(t));
  const naoMediu = (porque) => { diz('MUTACAO NAO MEDIDA: ' + porque); return 2; };
  let o;
  try { o = lerArgumentos(args); } catch (e) { return naoMediu(e.message); }
  const git = amb.git || ((a) => {
    const r = spawnSync('git', a, { cwd: raiz, encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0' }) });
    if (r.status !== 0) throw new Error('git ' + a[0] + ': ' + (r.stderr || r.error || '').toString().trim());
    return r.stdout;
  });
  let linhas, aceites = [];
  try {
    linhas = linhasDoDiff(git(['-c', 'core.quotepath=off', 'diff', '-U0', '--no-color', '--no-ext-diff', '--no-renames', '--src-prefix=a/', '--dst-prefix=b/', o.desde, '--']));
    for (const f of git(['-c', 'core.quotepath=off', 'ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)) {
      if (ALVO.test(f) || /^testes\//.test(f)) linhas[f] = [[1, fs.readFileSync(path.join(raiz, f), 'utf8').split('\n').length]];
    }
    if (o.aceites && fs.existsSync(path.resolve(raiz, o.aceites))) aceites = JSON.parse(fs.readFileSync(path.resolve(raiz, o.aceites), 'utf8'));
  } catch (e) { return naoMediu(e.message); }

  const plano = planoDoDiff(linhas, o);
  const perdidos = (o.so || []).filter((f) => !plano.mutar.some((m) => m.startsWith(f + ':')));
  if (perdidos.length) return naoMediu('sem linhas mudadas para mutar em ' + perdidos.join(', '));
  if (!plano.mutar.length) { diz('MUTACAO OK: nenhuma linha de código mudou desde ' + o.desde); return 0; }
  if (!plano.testes.length) return naoMediu('nenhum teste mudou no diff; diz quais com --testes');
  const stryker = amb.stryker || acharStryker(raiz, process.env.STRYKER_DIR);
  if (!stryker) return naoMediu('não há aqui o Stryker ' + STRYKER.split('.')[0] + ' (node_modules ou STRYKER_DIR)');

  const textos = Object.fromEntries(plano.mutar.map((m) => m.replace(/:[\d-]+$/, '')).map((f) => [f, fs.readFileSync(path.join(raiz, f), 'utf8')]));
  const mutar = blocoDe(plano.mutar, textos, ...o.parte);
  const bloco = o.parte[1] > 1 ? ' no bloco ' + o.parte.join(' de ') : '';
  if (!mutar.length) { diz('MUTACAO OK: nada' + bloco); return 0; }
  const inicio = Date.now();
  const { relatorio, fora, saida } = correrStryker({ raiz, stryker, mutar, testes: plano.testes, vagas: o.vagas, correr: amb.correr });
  if (fora.length) diz('Fora, porque falham sem estrago nenhum (leem o texto do código?): ' + fora.join(', '));
  if (!relatorio) return naoMediu('o Stryker não chegou ao fim\n' + saida.slice(-3000));
  const lido = lerRelatorio(relatorio);
  const s = separarAceites(lido.sobreviventes, aceites);
  diz('Testes: ' + plano.testes.filter((t) => !fora.includes(t)).join(', '));
  let total = 0;
  for (const [f, c] of Object.entries(lido.ficheiros)) {
    total += c.mortos + c.vivos;
    diz(f + ': ' + c.mortos + ' apanhados em ' + (c.mortos + c.vivos));
  }
  const s1 = (Date.now() - inicio) / 1000;
  diz('Levou ' + Math.round(s1) + ' s' + bloco + (total ? ', ' + (s1 / total).toFixed(1) + ' s por estrago' : ''));
  if (lido.frases) diz('Fora da lista, ' + lido.frases + ' em que só se apagou uma frase do ecrã.');
  for (const a of s.semRazao) diz('Aceite sem razão, e por isso não vale: ' + a.ficheiro + '  ' + a.texto);
  for (const a of s.aMais) diz('Aceite que já não sobrevive, podes tirá-lo: ' + a.ficheiro + '  ' + a.texto);
  if (s.porExplicar.length) diz('\nSobreviventes por explicar:\n' + listaDosSobreviventes(s.porExplicar));
  if (o.guardar) fs.writeFileSync(path.resolve(raiz, o.guardar), JSON.stringify(s.porExplicar.map((x) => Object.assign({}, x, { razao: '' })), null, 1) + '\n');
  if (s.porExplicar.length) { diz('\nMUTACAO COM SOBREVIVENTES: ' + s.porExplicar.length + ' por explicar, ' + s.aceites.length + ' aceites, em ' + total + bloco); return 1; }
  diz('MUTACAO OK: ' + total + ' estragos, nenhum por explicar (' + s.aceites.length + ' aceites)' + bloco);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = principal(process.argv.slice(2), process.cwd());
}
