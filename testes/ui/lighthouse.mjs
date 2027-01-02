// As páginas públicas medidas pelo Lighthouse (KAN-472): a montra, a lista dos
// guias, um guia e a 404, com o telemóvel e a rede lenta que ele finge.
//
//   node testes/ui/lighthouse.mjs --lighthouse <pasta do pacote> [--url http://127.0.0.1:8788] [--voltas 3] [--saida <pasta>] [--medir]
//
// Precisa do servidor levantado pelo servidor-da-montra.mjs, que responde como
// o rendorium.com. O Lighthouse não é dependência do produto: instala-se só no
// runner, à versão (interface.yml). Compara com o lighthouse-limites.js; o
// --medir diz os números e a proposta de limites, e não chumba.

import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const LIMITES = require('./lighthouse-limites.js');
const PAGINAS = { montra: '/', guias: '/guias', guia: '/guias/declarar-rendas', 404: '/uma-pagina-que-nao-existe' };
const NOTAS = { desempenho: 'performance', acessibilidade: 'accessibility', 'boas práticas': 'best-practices', pesquisa: 'seo' };
const PORTA = 9322;

const mediana = (v) => v.toSorted((a, b) => a - b)[v.length >> 1];

/* O que se aproveita de um relatório.
   Recebe: lhr — o do Lighthouse.
   Devolve: {minimos, maximos} — as notas e os tamanhos, pelo nome dos limites;
   o que ele não mediu vem a null. Rebenta se ele não leu a página. */
export function ler(lhr) {
  if (lhr.runtimeError) throw new Error('o Lighthouse não leu a página: ' + lhr.runtimeError.message);
  const nota = (c) => (typeof lhr.categories[c]?.score === 'number' ? Math.round(lhr.categories[c].score * 100) : null);
  const valor = (a, conta) => (typeof lhr.audits[a]?.numericValue === 'number' ? conta(lhr.audits[a].numericValue) : null);
  return {
    minimos: Object.fromEntries(Object.entries(NOTAS).map(([nome, c]) => [nome, nota(c)])),
    maximos: {
      'LCP (ms)': valor('largest-contentful-paint', Math.round),
      CLS: valor('cumulative-layout-shift', (v) => Math.round(v * 1000) / 1000),
      'peso (KB)': valor('total-byte-weight', (v) => Math.round(v / 1024)),
    },
  };
}

/* Confere as voltas de cada página com os limites.
   Recebe: voltas — {página: [o que o ler() deu, uma por volta]}; limites — os
   do lighthouse-limites.js.
   Devolve: {falhas, porMedir, linhas} — as falhas e o que ainda não tem limite,
   em frases, e as linhas da tabela [página, medida, valores, limite]. Uma
   página ou uma medida que falte de um dos lados é uma falha. */
export function conferir(voltas, limites) {
  const falhas = [], porMedir = [], linhas = [];
  for (const pagina of new Set([...Object.keys(limites), ...Object.keys(voltas)])) {
    if (!limites[pagina] || !(voltas[pagina] || []).length) { falhas.push(pagina + ': ' + (limites[pagina] ? 'não se mediu' : 'sem limites escritos')); continue; }
    for (const tipo of ['minimos', 'maximos']) {
      for (const [nome, limite] of Object.entries(limites[pagina][tipo])) {
        const valores = voltas[pagina].map((v) => v[tipo][nome]), frase = pagina + ' · ' + nome + ': ';
        linhas.push([pagina, nome, valores.join(', '), limite === null ? 'por medir' : (tipo === 'minimos' ? '≥ ' : '≤ ') + limite]);
        if (valores.some((v) => typeof v !== 'number')) { falhas.push(frase + 'não se mediu'); continue; }
        if (limite === null) { porMedir.push(pagina + ' · ' + nome); continue; }
        const m = mediana(valores);
        if (tipo === 'minimos' ? m < limite : m > limite) falhas.push(frase + m + ', e o limite é ' + limite);
      }
    }
  }
  return { falhas, porMedir, linhas };
}

/* Os limites que uma medida sugere: a pior nota menos 5, e o pior tamanho mais um quarto (o CLS nunca abaixo de 0,1, que é o «bom» do Google).
   Recebe: voltas e limites — como no conferir. Devolve: {página: {minimos, maximos}}, com as medidas que os limites têm. */
export function proposta(voltas, limites) {
  const de = (pagina, tipo, junta) => Object.fromEntries(Object.keys(limites[pagina][tipo]).map((n) => [n, junta(voltas[pagina].map((x) => x[tipo][n]), n)]));
  return Object.fromEntries(Object.keys(voltas).map((pagina) => [pagina, {
    minimos: de(pagina, 'minimos', (n) => Math.max(0, Math.min(...n) - 5)),
    maximos: de(pagina, 'maximos', (n, nome) => (nome === 'CLS' ? Math.max(0.1, ...n) : Math.ceil(Math.max(...n) * 1.25))),
  }]));
}

async function principal() {
  const opcao = (nome, omissao) => { const i = process.argv.indexOf(nome); return i > 0 ? process.argv[i + 1] : omissao; };
  const SO_MEDIR = process.argv.includes('--medir');
  const pacote = opcao('--lighthouse'), url = opcao('--url', 'http://127.0.0.1:8788');
  if (!pacote) throw new Error('falta o --lighthouse <pasta do pacote>');
  const saida = path.resolve(opcao('--saida', path.join(path.dirname(fileURLToPath(import.meta.url)), 'relatorio')));
  mkdirSync(saida, { recursive: true });
  const { default: lighthouse } = await import(pathToFileURL(path.resolve(pacote, 'core/index.js')).href);
  const { chromium } = await import('playwright');
  const b = await chromium.launch({ args: ['--remote-debugging-port=' + PORTA] });
  const voltas = {};
  try {
    for (const [pagina, caminho] of Object.entries(PAGINAS)) {
      voltas[pagina] = [];
      for (let v = 1; v <= Number(opcao('--voltas', '3')); v++) {
        // o ignoreStatusCode é pela 404, que de outra maneira ele não mede
        const r = await lighthouse(url + caminho, { port: PORTA, output: 'html', logLevel: 'error', onlyCategories: Object.values(NOTAS), ignoreStatusCode: true });
        writeFileSync(path.join(saida, 'lighthouse-' + pagina + '-' + v + '.html'), r.report);
        voltas[pagina].push(ler(r.lhr));
      }
    }
  } finally { await b.close(); }

  const { falhas, porMedir, linhas } = conferir(voltas, LIMITES);
  const todas = [['página', 'medida', 'voltas', 'limite'], ...linhas], larguras = [0, 1, 2, 3].map((i) => Math.max(...todas.map((l) => l[i].length)));
  console.log(todas.map((l) => l.map((c, i) => c.padEnd(larguras[i])).join('  ').trimEnd()).join('\n'));
  if (porMedir.length) console.log('\n::warning::' + porMedir.length + ' medidas do Lighthouse ainda sem limite (testes/ui/lighthouse-limites.js)');
  if (SO_MEDIR) console.log('\nproposta de limites:\n' + JSON.stringify(proposta(voltas, LIMITES), null, 1));
  falhas.forEach((f) => console.error('\n' + f));
  if (falhas.length && !SO_MEDIR) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(e); process.exit(1); });
