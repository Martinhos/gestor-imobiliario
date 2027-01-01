// O código de um commit, ou a árvore de agora, a correr num wrangler dev local
// à parte: é com isto que se comparam duas versões (referencia.mjs) e que se
// passa de uma para a outra (atualizacao.mjs). Cada versão vive numa pasta
// temporária e não na árvore, que pode mudar a meio; e numa base só dela.

import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WRANGLER = path.join(RAIZ, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const BASES = ['gestor-imobiliario', 'gestor-imobiliario-equipa'];
// o que é preciso para correr a app e o percurso dela (os docs e os scripts são do gerar-docs.js)
const PECAS = ['web', 'worker', 'migrations', 'migrations-equipa', 'wrangler.toml', 'package.json', 'testes', 'scripts', 'docs', '.github'];

/* Corre o git na raiz do repositório.
   Recebe: args — os argumentos.
   Devolve: o que ele escreveu, sem a última mudança de linha; rebenta se falhar. */
export const git = (...args) => execFileSync('git', ['-c', 'core.quotepath=off', ...args], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();

const dormir = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/* Põe uma versão da app numa pasta, pronta a levantar.
   Recebe: versao — um commit (ou etiqueta), ou null para a árvore de agora,
   com o que ainda não está no git; pasta — onde a pôr (apaga-se antes).
   Devolve: a pasta. */
export function trazer(versao, pasta) {
  rmSync(pasta, { recursive: true, force: true });
  mkdirSync(pasta, { recursive: true });
  if (versao) {
    const ha = git('ls-tree', '--name-only', versao).split('\n');
    const tar = path.join(pasta, 'versao.tar');
    git('-c', 'core.autocrlf=false', 'archive', '-o', tar, versao, '--', ...PECAS.filter((p) => ha.includes(p)));
    // pelo nome, a partir da pasta: o tar do Git Bash lê «C:» como uma máquina
    const r = spawnSync('tar', ['-xf', 'versao.tar'], { cwd: pasta, encoding: 'utf8' });
    if (r.status !== 0) throw new Error('o tar não abriu o código de ' + versao + ': ' + r.stderr);
    rmSync(tar);
  } else {
    for (const f of git('ls-files', '--cached', '--others', '--exclude-standard', '--', ...PECAS).split('\n')) {
      if (!existsSync(path.join(RAIZ, f))) continue;   // apagado na árvore, ainda no git
      mkdirSync(path.dirname(path.join(pasta, f)), { recursive: true });
      copyFileSync(path.join(RAIZ, f), path.join(pasta, f));
    }
  }
  symlinkSync(path.join(RAIZ, 'node_modules'), path.join(pasta, 'node_modules'), 'junction');
  // o docs-gerados.js não está no git, e o worker importa-o
  const g = spawnSync(process.execPath, ['scripts/gerar-docs.js'], { cwd: pasta, encoding: 'utf8' });
  if (!existsSync(path.join(pasta, 'worker/src/docs-gerados.js'))) throw new Error('o gerar-docs.js não escreveu o docs-gerados.js: ' + g.stdout + g.stderr);
  return pasta;
}

/* Aplica as migrações da versão a uma base local, com o servidor parado.
   Recebe: pasta — a da versão; base — a pasta da base.
   Devolve: nada — rebenta com o que o wrangler disse. */
export function migrar(pasta, base) {
  for (const b of BASES) {
    const r = spawnSync(process.execPath, [WRANGLER, 'd1', 'migrations', 'apply', b, '--local', '--persist-to', base],
      { cwd: pasta, encoding: 'utf8', env: { ...process.env, CI: '1' }, windowsHide: true });
    if (r.status !== 0) throw new Error('as migrações de ' + b + ' falharam: ' + (r.stdout + r.stderr).slice(-1500));
  }
}

/* Diz se alguém atende numa porta desta máquina.
   Recebe: porta. Devolve: promessa de true ou false. */
const atende = (porta) => new Promise((ok) => {
  const s = connect({ port: porta, host: '127.0.0.1' });
  s.once('connect', () => { s.destroy(); ok(true); });
  s.once('error', () => ok(false));
});

/* Levanta a app de uma versão e espera que responda.
   Recebe: pasta — a da versão; base — a pasta da base, já com as migrações;
   porta; entrada (opcional) — o ficheiro a correr em vez do main do
   wrangler.toml (servidor-dia-fixo.mjs).
   Devolve: {url, parar} — o parar() só acaba com a porta livre. */
export async function levantar({ pasta, base, porta, entrada }) {
  if (await atende(porta)) throw new Error('a porta ' + porta + ' já está ocupada');
  const registo = base + '.log';
  const fd = openSync(registo, 'a');
  const p = spawn(process.execPath, [WRANGLER, 'dev', ...(entrada ? [entrada] : []), '--local', '--port', String(porta),
    '--inspector-port', String(porta + 100), '--persist-to', base, '--var', 'ENV_NAME:percurso'],
  // à parte no Linux, para o sinal chegar ao workerd, que é neto deste processo
  { cwd: pasta, stdio: ['ignore', fd, fd], detached: process.platform !== 'win32', windowsHide: true });
  const matar = () => {
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true });
    else try { process.kill(-p.pid, 'SIGKILL'); } catch (e) { /* já tinha saído */ }
  };
  process.once('exit', matar);
  const parar = async () => {
    matar();
    process.removeListener('exit', matar);
    for (let i = 0; i < 100 && await atende(porta); i++) await dormir(100);
  };
  const url = 'http://127.0.0.1:' + porta;
  for (let i = 0; i < 240; i++) {
    if (p.exitCode !== null) break;
    const r = await fetch(url + '/versao.json').catch(() => null);
    if (r && r.ok) return { url, parar };
    await dormir(500);
  }
  await parar();
  throw new Error('a app não arrancou em ' + pasta + ': ' + readFileSync(registo, 'utf8').slice(-1500));
}

/* A versão que uma pasta serve.
   Recebe: pasta. Devolve: o número do versao.json. */
export const versaoDe = (pasta) => JSON.parse(readFileSync(path.join(pasta, 'web/versao.json'), 'utf8')).versao;

/* Sobe a versão de uma pasta, para haver sempre de onde e para onde ir: entre
   um promove e a primeira mudança, a árvore tem o número da produção.
   Recebe: pasta; versao — o número novo.
   Devolve: nada — muda o avisos.js e o versao.json da pasta. */
export function subirVersao(pasta, versao) {
  const a = path.join(pasta, 'web/avisos.js'), v = path.join(pasta, 'web/versao.json');
  const texto = readFileSync(a, 'utf8');
  if (!/^var VERSAO = AVISOS\[0\]\.v;$/m.test(texto)) throw new Error('o avisos.js já não tira a versão do primeiro aviso');
  writeFileSync(a, texto.replace(/^var VERSAO = AVISOS\[0\]\.v;$/m, 'AVISOS[0].v = ' + Number(versao) + ';\nvar VERSAO = AVISOS[0].v;'));
  writeFileSync(v, JSON.stringify({ ...JSON.parse(readFileSync(v, 'utf8')), versao: Number(versao) }, null, 2) + '\n');
}
