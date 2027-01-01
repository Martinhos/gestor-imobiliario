// O que mudou no ecrã desde a última versão aceite, e se alguém o disse.
// ----------------------------------------------------------------------
//   node testes/ui/referencia.mjs                   a árvore de agora contra o HEAD
//   node testes/ui/referencia.mjs --contra <commit>
//   node testes/ui/referencia.mjs --ci              o que o interface.yml corre
//
// A referência é um commit, e não imagens guardadas: levantam-se as duas
// versões na mesma máquina, no mesmo dia (relogio.js) e com o mesmo browser,
// e comparam-se as capturas (percorrer.js:DA_REFERENCIA). O repositório não
// engorda, e uma letra desenhada de outra maneira noutro sistema não conta.
//
// MUDAR UM ECRÃ DE PROPÓSITO é dizê-lo no corpo do commit que o muda:
//
//   Ecras: vista-dashboard, modal-*
//
// ou «Ecras: todos» (uma cor, uma letra). Em casa este comando imprime a linha
// pronta a colar. No CI a referência é o antepassado mais próximo com o
// Interface verde, e contam as linhas de todos os commits desde ele: um push
// vermelho não obriga o seguinte a repetir a linha. Se a linha ficou por
// escrever e a mudança está certa, aceita-se sem commit nenhum:
//
//   gh workflow run interface.yml --ref dev -f aceitar_ecras=true
//
// Sem referência com que comparar, diz-se e passa: nunca chumba por isso.

import { spawn } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAIZ, git, levantar, migrar, trazer } from './servidores.mjs';
import { comparar } from './pixeis.mjs';

const ENTRADA = 'testes/ui/servidor-dia-fixo.mjs';
const SAIDA = path.join(RAIZ, 'testes/ui/relatorio/comparacao');

/* O que as mensagens dos commits dizem que mudou de propósito.
   Recebe: texto — as mensagens, seguidas.
   Devolve: os nomes dos estados, como vêm escritos (podem levar *). */
export function ecrasDitos(texto) {
  return [...String(texto).matchAll(/^Ecr[aã]s:[ \t]*(.+)$/gim)].flatMap((m) => m[1].split(',')).map((s) => s.trim().replace(/\.$/, '')).filter(Boolean);
}

/* Diz se uma captura está entre as que mudaram de propósito.
   Recebe: nome — «telemovel__vista-dashboard»; ditos — o que o ecrasDitos devolve.
   Devolve: true quando um deles a apanha, pelo estado ou pelo nome inteiro. */
export function foiDito(nome, ditos) {
  const estado = nome.slice(nome.indexOf('__') + 2);
  return ditos.some((d) => {
    if (d.toLowerCase() === 'todos') return true;
    const re = new RegExp('^' + d.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i');
    return re.test(estado) || re.test(nome);
  });
}

/* Escolhe a referência: o commit verde mais perto, dos que são antepassados.
   Recebe: verdes — os commits com o Interface verde, o mais novo primeiro;
   distancia — função que dá quantos commits vão de um até agora, ou null se
   não for antepassado (ou já não existir).
   Devolve: {sha, aviso} — sha null quando não há nenhum; o aviso diz porque
   não é o último verde, ou porque não há com que comparar. */
export function escolherReferencia(verdes, distancia) {
  const servem = verdes.map((sha) => ({ sha, n: distancia(sha) })).filter((v) => v.n !== null).sort((a, b) => a.n - b.n);
  if (!servem.length) return { sha: null, aviso: verdes.length ? 'nenhum dos commits com o Interface verde é antepassado deste' : 'não há nenhuma corrida verde do Interface' };
  const ultimo = verdes[0];
  return { sha: servem[0].sha, aviso: distancia(ultimo) === null ? 'o último Interface verde (' + ultimo.slice(0, 8) + ') não é antepassado deste commit: compara-se com o verde mais próximo que é' : '' };
}

/* Compara as capturas de duas pastas.
   Recebe: antes, depois — as pastas; saida — onde deixar o antes, o depois e a
   diferença de cada captura que mudou (opcional).
   Devolve: {mudadas: [{nome, dif, caixa}], novas: [nome], saidas: [nome], iguais} —
   saidas são as que só a versão anterior tinha; iguais é quantas. */
export function compararPastas(antes, depois, saida) {
  const de = (p) => readdirSync(p).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)).sort();
  const a = de(antes), d = de(depois), mudadas = [];
  if (saida) mkdirSync(saida, { recursive: true });
  for (const nome of d.filter((n) => a.includes(n))) {
    const pa = path.join(antes, nome + '.png'), pd = path.join(depois, nome + '.png');
    const r = comparar(pa, pd, saida && path.join(saida, nome + '__diferenca.png'));
    if (!r.dif) continue;
    mudadas.push({ nome, ...r });
    if (saida) { copyFileSync(pa, path.join(saida, nome + '__antes.png')); copyFileSync(pd, path.join(saida, nome + '__depois.png')); }
  }
  return { mudadas, novas: d.filter((n) => !a.includes(n)), saidas: a.filter((n) => !d.includes(n)), iguais: d.filter((n) => a.includes(n)).length - mudadas.length };
}

/* A linha a escrever no commit, com os estados que mudaram.
   Recebe: nomes — as capturas. Devolve: «Ecras: a, b». */
export const linhaDoCommit = (nomes) => 'Ecras: ' + [...new Set(nomes.map((n) => n.slice(n.indexOf('__') + 2)))].join(', ');

/* Tira as capturas de uma versão com o percurso dela, que sabe entrar nela.
   Recebe: pasta — a da versão; base — a pasta da base, com as migrações;
   porta; fotos — onde as deixar.
   Devolve: '' quando as tirou todas no dia fixo; senão, o que falhou. As
   regras do percurso não se julgam aqui: são do job dos motores. */
async function fotografar({ pasta, base, porta, fotos }) {
  rmSync(fotos, { recursive: true, force: true });
  const s = await levantar({ pasta, base, porta, entrada: ENTRADA });
  try {
    const dito = await new Promise((fim) => {
      const p = spawn(process.execPath, [path.join(pasta, 'testes/ui/percorrer.js'), s.url, '--referencia', '--saida', fotos], { cwd: RAIZ, windowsHide: true });
      let t = '';
      p.stdout.on('data', (b) => { t += b; }); p.stderr.on('data', (b) => { t += b; });
      p.on('close', () => fim(t));
    });
    const resumo = path.join(fotos, 'resumo.json');
    if (!existsSync(resumo)) return 'o percurso não chegou ao fim: ' + dito.slice(-800);
    return JSON.parse(readFileSync(resumo, 'utf8')).diaFixo ? '' : 'o servidor não aceitou o dia fixo';
  } finally { await s.parar(); }
}

/* Escreve no registo e, no CI, no resumo da corrida.
   Recebe: texto. Devolve: nada. */
function dizer(texto) {
  console.log(texto);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, texto + '\n\n');
}

/* A comparação inteira.
   Devolve: promessa do código de saída: 1 quando um ecrã mudou sem ninguém o
   ter dito, ou quando a versão nova não se deixa fotografar. */
async function correr() {
  const ci = process.argv.includes('--ci'), i = process.argv.indexOf('--contra'), porta = Number(process.env.PORTA_REFERENCIA || 8790);
  let sha = i > 0 ? git('rev-parse', process.argv[i + 1] + '^{commit}') : git('rev-parse', 'HEAD'), ditos = [];
  if (ci) {
    const distancia = (c) => { try { git('merge-base', '--is-ancestor', c, 'HEAD'); return Number(git('rev-list', '--count', c + '..HEAD')); } catch (e) { return null; } };
    const r = escolherReferencia((process.env.VERDES || '').split(/\s+/).filter(Boolean), distancia);
    if (!r.sha) { dizer('Ecrãs: não se comparou, ' + r.aviso + '.'); return 0; }
    if (r.aviso) dizer('Ecrãs: ' + r.aviso + '.');
    sha = r.sha;
    if (sha === git('rev-parse', 'HEAD')) { dizer('Ecrãs: este commit já tem um Interface verde, não há o que comparar.'); return 0; }
    ditos = process.env.ACEITAR_ECRAS === 'true' ? ['todos'] : ecrasDitos(git('log', '--format=%B', sha + '..HEAD'));
  }
  if (!git('ls-tree', '-r', '--name-only', sha, '--', ENTRADA)) { dizer('Ecrãs: não se comparou, o ' + sha.slice(0, 8) + ' é de antes do dia fixo.'); return 0; }

  const tmp = mkdtempSync(path.join(tmpdir(), 'referencia-')), em = (n) => path.join(tmp, n);
  try {
    const antes = { pasta: trazer(sha, em('antes')), base: em('base-antes'), porta, fotos: em('fotos-antes') };
    const depois = { pasta: trazer(null, em('depois')), base: em('base-depois'), porta: porta + 1, fotos: em('fotos-depois') };
    migrar(antes.pasta, antes.base);
    await cp(antes.base, depois.base, { recursive: true });   // só faltam as migrações que a versão nova traz
    migrar(depois.pasta, depois.base);
    // no CI os dois a par; em casa um de cada vez, que são dois servidores e dois browsers
    const tirar = async () => {
      if (ci) return Promise.all([fotografar(antes), fotografar(depois)]);
      return [await fotografar(antes), await fotografar(depois)];
    };
    const [maAntes, maDepois] = await tirar();
    if (maDepois) { dizer('Ecrãs: a versão nova não se deixou fotografar: ' + maDepois); return 1; }
    if (maAntes) { dizer('Ecrãs: não se comparou, a referência (' + sha.slice(0, 8) + ') não se deixou fotografar: ' + maAntes); return 0; }

    rmSync(SAIDA, { recursive: true, force: true });
    const r = compararPastas(antes.fotos, depois.fotos, SAIDA);
    dizer('Ecrãs contra o ' + sha.slice(0, 8) + ': ' + r.iguais + ' iguais, ' + r.mudadas.length + ' diferentes' +
      (r.novas.length ? ', ' + r.novas.length + ' novos (' + r.novas.join(', ') + ')' : '') + (r.saidas.length ? ', ' + r.saidas.length + ' que já não há (' + r.saidas.join(', ') + ')' : '') + '.');
    for (const m of r.mudadas) console.log('  ' + (foiDito(m.nome, ditos) ? 'dito      ' : 'POR DIZER ') + m.nome + ' · ' + m.dif + ' px em ' + m.caixa.join(','));
    const porDizer = r.mudadas.filter((m) => !foiDito(m.nome, ditos)).map((m) => m.nome);
    if (!porDizer.length) return 0;
    if (!ci) { dizer('As imagens estão em ' + SAIDA + '. Se é de propósito, a linha do commit:\n\n' + linhaDoCommit(porDizer)); return 1; }
    dizer('::error::Mudaram ecrãs que nenhum commit disse: ' + porDizer.join(', '));
    dizer('O antes, o depois e a diferença estão no artefacto. Se é de propósito, a linha vai no corpo de um commit:\n\n' + linhaDoCommit(porDizer) +
      '\n\nou aceita-se sem commit: gh workflow run interface.yml --ref ' + (process.env.GITHUB_REF_NAME || 'dev') + ' -f aceitar_ecras=true');
    return 1;
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  correr().then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
}
