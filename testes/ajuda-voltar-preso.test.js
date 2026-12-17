// O Voltar preso das subpáginas das Definições (definicoes.js:cabecaDaSubpagina)
// por cima das filas que deslizam de lado na Ajuda (.aj-tutoriais, «Como se
// faz» e «Apresentações»). No telemóvel a fila encosta às bordas do ecrã, com
// margem negativa; a barra ficava só na largura do conteúdo, e os cartões que
// passavam por baixo dela viam-se nos 16px de cada lado (KAN-547). A barra
// tem de ir de ponta a ponta como a fila, com o fundo dela, e a regra tem de
// ganhar aos utilitários de margem e de enchimento que a barra traz no HTML.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const folha = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8');
const definicoes = readFileSync(new URL('../web/app/definicoes.js', import.meta.url), 'utf8');

/* As regras da folha, cada uma com o seletor, as declarações e as @media
   em que está.
   Recebe: css — o texto da folha.
   Devolve: [{ sel, media, decl: { propriedade: valor } }]. */
function regras(css) {
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const pilha = [], out = [];
  let buf = '';
  for (const ch of limpo) {
    if (ch === '{') { pilha.push(buf.trim()); buf = ''; } else if (ch === '}') {
      const sel = pilha.pop() || '';
      if (!sel.startsWith('@')) {
        const decl = {};
        buf.split(';').forEach((d) => { const i = d.indexOf(':'); if (i > 0) decl[d.slice(0, i).trim()] = d.slice(i + 1).trim().replace(/\s+/g, ' '); });
        out.push({ sel, media: pilha.filter((s) => s.startsWith('@')).join(' '), decl });
      }
      buf = '';
    } else buf += ch;
  }
  return out;
}

/* Os quatro lados de uma abreviada (margin, padding), sem partir os calc().
   Recebe: v — o valor.
   Devolve: [cima, direita, baixo, esquerda]. */
function lados(v) {
  const p = [];
  let fundo = 0, cur = '';
  for (const ch of (v || '')) {
    if (ch === '(') fundo++;
    if (ch === ')') fundo--;
    if (/\s/.test(ch) && !fundo) { if (cur) p.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) p.push(cur);
  return [p[0], p[1] ?? p[0], p[2] ?? p[0], p[3] ?? p[1] ?? p[0]];
}

const todas = regras(folha);
const noTelemovel = (r) => /max-width:\s*900px/.test(r.media);
const classesDaBarra = ((definicoes.match(/class="([^"]*\bdef-voltar\b[^"]*)"/) || [])[1] || '').split(/\s+/);

test('a barra e a fila acham-se', () => {
  assert.ok(classesDaBarra.includes('u-pos-sticky'), 'o Voltar das subpáginas fica preso');
  assert.ok(classesDaBarra.includes('u-bg-v-bg'), 'o Voltar tem fundo próprio, que tapa o que passa por baixo');
  assert.ok(todas.some((r) => noTelemovel(r) && /(^|,)\s*\.aj-tutoriais\s*$/.test(r.sel)), 'a fila da Ajuda tem a regra do telemóvel');
});

test('no telemóvel, o Voltar preso vai de ponta a ponta, como a fila que desliza por baixo dele', () => {
  const fila = todas.find((r) => noTelemovel(r) && /(^|,)\s*\.aj-tutoriais\s*$/.test(r.sel)).decl;
  const [, filaDir, , filaEsq] = lados(fila.margin);
  assert.match(filaEsq, /^calc\(-/, 'a fila sangra para a esquerda (' + filaEsq + ')');
  const barra = todas.filter((r) => noTelemovel(r) && /\.def-voltar\b/.test(r.sel));
  const certa = barra.find((r) => r.decl['margin-left'] === filaEsq && r.decl['margin-right'] === filaDir);
  assert.ok(certa, 'nenhuma regra do telemóvel dá ao .def-voltar a margem da fila (' + filaEsq + ' / ' + filaDir + '): os cartões veem-se ao lado da barra');
  assert.equal(certa.decl['padding-left'], fila['padding-left'], 'o enchimento da esquerda devolve o botão ao sítio');
  assert.equal(certa.decl['padding-right'], fila['padding-right'], 'o enchimento da direita também');
});

test('a regra ganha aos utilitários de margem e enchimento que a barra traz', () => {
  const utilitarios = classesDaBarra.filter((c) => /^u-(m|p)-/.test(c));
  const certa = todas.find((r) => noTelemovel(r) && /\.def-voltar\b/.test(r.sel) && r.decl['margin-left']);
  assert.ok(certa, 'há a regra do telemóvel da barra');
  const ids = (certa.sel.match(/#[\w-]+/g) || []).length;
  const classes = (certa.sel.match(/\.[\w-]+/g) || []).length;
  // os utilitários são «#raiz#raiz .u-…», (2,1,0)
  if (utilitarios.length) assert.ok(ids > 2 || (ids === 2 && classes >= 2), 'o seletor «' + certa.sel + '» perde para ' + utilitarios.join(', '));
});
