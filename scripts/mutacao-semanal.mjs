// A mutação semanal (KAN-473): mede, grupo a grupo, quantos estragos os testes
// apanham na lógica onde um erro custa dinheiro ou mostra dados a quem não
// devia, e compara com a semana anterior. Corre no mutacao.yml; aqui, um grupo
// de cada vez, com o npm run test:mutacao -- --grupo <nome>.
//
//   node scripts/mutacao-semanal.mjs correr --grupo <nome> --para <pasta>
//   node scripts/mutacao-semanal.mjs comparar --agora <pasta> --antes <pasta>
//
// O «comparar» sai com 1 quando a pontuação desce, face à semana anterior ou ao
// limiar do grupo, e quando um grupo ficou por medir: o workflow fica vermelho,
// e o GitHub avisa por si. Os sobreviventes novos saem no resumo da corrida,
// escritos como um cartão. Não escreve no kanban.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { acharStryker, chave, correrStryker, lerRelatorio, linhaDoSobrevivente, STRYKER } from './mutacao-do-diff.mjs';

/* O que se mede. Os testes de um módulo do worker são os que o importam; os do
   web/, que se carrega inteiro, dizem-se pelo nome. O limiar é a pontuação
   abaixo da qual o grupo falha, mesmo que na semana anterior já lá estivesse.
   Os 50 são um chão de partida, de antes da primeira corrida inteira: sobem-se
   para o número que ela der, arredondado para baixo. */
export const GRUPOS = {
  permissoes: { ficheiros: ['permissoes', 'papeis', 'servicos', 'autorizacao-equipa'].map((n) => 'worker/src/lib/' + n + '.js'), limiar: 50 },
  irs: {
    ficheiros: ['web/app/irs.js', 'web/app/irs-papeis.js'],
    testes: /^testes\/irs(\d?-motor.*|-duracao-20-anos|-prazos-at|-papeis|-anos|-renda-abaixo|-titulares)\.test\.js$/,
    limiar: 50,
  },
  simuladores: { ficheiros: ['simulador-irs', 'simulador-mais-valias', 'coeficientes-mais-valias', 'irs-regras'].map((n) => 'worker/src/lib/' + n + '.js'), limiar: 50 },
  limites: { ficheiros: ['limites', 'medidas', 'termos', 'tipos-dos-campos'].map((n) => 'worker/src/lib/' + n + '.js'), limiar: 50 },
  avisos: { ficheiros: ['avisos-atraso', 'calendario-ics'].map((n) => 'worker/src/lib/' + n + '.js'), limiar: 50 },
};

// Uma descida menor do que isto não conta: um só estrago a mais num grupo de
// 500 são 0,2 pontos, e um limite de tempo apertado muda um ou dois por corrida.
const FOLGA = 0.5;
const NO_RESUMO = 40;

/* Os testes de um grupo.
   Recebe: grupo — uma linha de GRUPOS; textos — {ficheiro de testes: texto}.
   Devolve: os nomes, por ordem. */
export function testesDoGrupo(grupo, textos) {
  const nomes = Object.keys(textos).sort();
  if (grupo.testes) return nomes.filter((t) => grupo.testes.test(t));
  return nomes.filter((t) => grupo.ficheiros.some((f) => textos[t].includes("'../" + f + "'")));
}

/* A pontuação: quantos em cada cem foram apanhados, com uma casa decimal.
   Recebe: mortos e total. Devolve: o número, ou null se não houve nenhum. */
export const pontos = (mortos, total) => (total ? Math.round(mortos / total * 1000) / 10 : null);

/* O que fica de um grupo, de uma semana para a outra.
   Recebe: nome — o do grupo; lido — o de lerRelatorio; fora — os testes que
   falharam sem estrago.
   Devolve: {grupo, mortos, total, pontos, fora, sobreviventes}; as frases do
   ecrã não entram na conta. */
export function resultadoDoGrupo(nome, lido, fora) {
  const mortos = Object.values(lido.ficheiros).reduce((s, f) => s + f.mortos, 0);
  const total = mortos + lido.sobreviventes.length;
  return { grupo: nome, mortos, total, pontos: pontos(mortos, total), fora, sobreviventes: lido.sobreviventes };
}

/* A semana de agora contra a anterior.
   Recebe: agora e antes — {grupo: resultado}, antes vazio na primeira vez;
   grupos — a tabela.
   Devolve: {linhas, problemas, novos}: uma linha por grupo, o que faz falhar, e
   os sobreviventes que a semana anterior não tinha. */
export function comparar(agora, antes, grupos = GRUPOS) {
  const linhas = [], problemas = [], novos = [];
  for (const [nome, g] of Object.entries(grupos)) {
    const a = agora[nome], b = antes[nome];
    if (!a || a.pontos === null) { problemas.push(nome + ': não se mediu esta semana'); linhas.push({ nome, agora: null, antes: b ? b.pontos : null, novos: 0 }); continue; }
    if (b && b.pontos !== null && b.pontos - a.pontos >= FOLGA) problemas.push(nome + ': desceu de ' + b.pontos + ' para ' + a.pontos);
    if (a.pontos < g.limiar) problemas.push(nome + ': ' + a.pontos + ', abaixo do limiar de ' + g.limiar);
    const foraNovos = b ? a.fora.filter((t) => !b.fora.includes(t)) : [];
    if (foraNovos.length) problemas.push(nome + ': deixou de se poder correr aqui ' + foraNovos.join(', '));
    // sem semana anterior, todos seriam novos, e um cartão com centenas não serve
    const conhecidos = b && new Set(b.sobreviventes.map(chave));
    const so = conhecidos ? a.sobreviventes.filter((s) => !conhecidos.has(chave(s))) : [];
    novos.push(...so);
    linhas.push({ nome, agora: a.pontos, antes: b ? b.pontos : null, mortos: a.mortos, total: a.total, novos: so.length });
  }
  return { linhas, problemas, novos };
}

/* O resumo da corrida, em Markdown.
   Recebe: c — o de comparar. Devolve: o texto. */
export function resumo(c) {
  const n = (v) => (v === null || v === undefined ? 'sem medida' : String(v).replace('.', ','));
  const r = ['## Mutação semanal', '', '| Grupo | Esta semana | Semana anterior | Apanhados | Sobreviventes novos |', '|---|---|---|---|---|'];
  for (const l of c.linhas) r.push('| ' + [l.nome, n(l.agora), n(l.antes), l.total ? l.mortos + ' em ' + l.total : 'nenhum', l.novos].join(' | ') + ' |');
  r.push('', c.problemas.length ? '**Falhou:**' : 'A pontuação não desceu.');
  for (const p of c.problemas) r.push('- ' + p);
  if (c.novos.length) {
    r.push('', '### Para um cartão', '', 'Título: Testes que deixaram de apanhar um erro (' + c.novos.length + ')', '',
      'O código nestas linhas pode estragar-se assim sem nenhum teste dar por isso. Escrever o teste que falta, ou dizer porque não faz diferença.', '', '```text');
    for (const s of c.novos.slice(0, NO_RESUMO)) r.push(linhaDoSobrevivente(s).replace(/```/g, "'''"));
    if (c.novos.length > NO_RESUMO) r.push('e mais ' + (c.novos.length - NO_RESUMO) + ', no artefacto');
    r.push('```');
  }
  return r.join('\n') + '\n';
}

/* Os resultados guardados numa pasta, também nas de dentro: cada artefacto
   descarregado fica numa.
   Recebe: pasta — o caminho; pode não existir.
   Devolve: {grupo: resultado}. */
export function lerPasta(pasta) {
  const r = {};
  if (!pasta || !fs.existsSync(pasta)) return r;
  for (const f of fs.readdirSync(pasta, { recursive: true }).map(String).sort()) {
    if (!/(^|[\\/])grupo-[\w-]+\.json$/.test(f)) continue;
    const g = JSON.parse(fs.readFileSync(path.join(pasta, f), 'utf8'));
    r[g.grupo] = g;
  }
  return r;
}

/* Mede um grupo e guarda-o em «grupo-<nome>.json», com a página do Stryker ao lado.
   Recebe: nome — o do grupo; pasta — onde; raiz — o repositório; amb — {stryker, correr, diz}.
   Devolve: o código de saída. */
function correrGrupo(nome, pasta, raiz, amb) {
  const grupo = GRUPOS[nome];
  const textos = {};
  for (const f of fs.readdirSync(path.join(raiz, 'testes'))) if (f.endsWith('.test.js')) textos['testes/' + f] = fs.readFileSync(path.join(raiz, 'testes', f), 'utf8');
  const testes = testesDoGrupo(grupo, textos);
  const stryker = amb.stryker || acharStryker(raiz, process.env.STRYKER_DIR);
  if (!stryker) { amb.diz('não há aqui o Stryker ' + STRYKER + ' (node_modules ou STRYKER_DIR)'); return 2; }
  fs.mkdirSync(pasta, { recursive: true });
  const inicio = Date.now();
  const r = correrStryker({ raiz, stryker, mutar: grupo.ficheiros, testes, vagas: amb.vagas, html: path.join(pasta, nome + '.html'), correr: amb.correr });
  if (!r.relatorio) { amb.diz(nome + ': o Stryker não chegou ao fim\n' + r.saida.slice(-3000)); return 2; }
  const g = resultadoDoGrupo(nome, lerRelatorio(r.relatorio), r.fora);
  fs.writeFileSync(path.join(pasta, 'grupo-' + nome + '.json'), JSON.stringify(g) + '\n');
  amb.diz(nome + ': ' + g.pontos + ' (' + g.mortos + ' em ' + g.total + '), em ' + Math.round((Date.now() - inicio) / 60000) + ' min, com ' + (testes.length - r.fora.length) + ' ficheiros de testes' +
    (r.fora.length ? '; fora, porque falham sem estrago: ' + r.fora.join(', ') : ''));
  return 0;
}

/* O script.
   Recebe: args — os argumentos; raiz — o repositório; amb (opcional) — {stryker,
   correr, diz, resumoEm}, trocados nos testes.
   Devolve: o código de saída. */
export function principal(args, raiz, amb = {}) {
  amb = Object.assign({ diz: (t) => console.log(t), resumoEm: process.env.GITHUB_STEP_SUMMARY, vagas: 2 }, amb);
  const o = {};
  for (let i = 1; i < args.length; i += 2) o[args[i].replace(/^--/, '')] = args[i + 1];
  if (args[0] === 'correr') {
    if (!Object.hasOwn(GRUPOS, o.grupo || '')) { amb.diz('--grupo é um de: ' + Object.keys(GRUPOS).join(', ')); return 2; }
    if (o.vagas) amb.vagas = Number(o.vagas);
    return correrGrupo(o.grupo, path.resolve(raiz, o.para || 'testes/mutacao'), raiz, amb);
  }
  if (args[0] === 'comparar' && o.agora) {
    const c = comparar(lerPasta(path.resolve(raiz, o.agora)), o.antes ? lerPasta(path.resolve(raiz, o.antes)) : {});
    const texto = resumo(c);
    amb.diz(texto);
    if (amb.resumoEm) fs.appendFileSync(amb.resumoEm, texto);
    return c.problemas.length ? 1 : 0;
  }
  amb.diz('uso: correr --grupo <nome> --para <pasta>, ou comparar --agora <pasta> --antes <pasta>');
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = principal(process.argv.slice(2), process.cwd());
}
