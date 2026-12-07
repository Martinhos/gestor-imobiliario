// O véu das janelas empilhadas da app não pisca (KAN-232). Ao abrir uma
// janela por cima de outra (a ficha de um movimento e o «Editar» dela), a de
// baixo passava logo a meio véu (.modal.under .bg, rgba(…,.3)) e o véu da de
// cima nascia do zero: o ecrã clareava num frame, de .66 para .30 no escuro, e
// voltava a escurecer até .76. Ao voltar atrás, a de baixo regressava ao véu
// inteiro de uma vez, com o de cima ainda lá: o ecrã escurecia (.88) antes de
// clarear. Prova que a janela de baixo fica com o véu dela, quieto, e que é a
// de cima (.modal.empilhada) que acrescenta o resto (--veu-pilha), com o mesmo
// escuro final de antes em claro e em escuro; e, com as animações de entrada
// e de saída do véu (veuEntra, veuSai) simuladas frame a frame, que o escuro
// só sobe a abrir e só desce a fechar, com duas e com três janelas.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const comp = fs.readFileSync(new URL('../web/app/componentes.js', import.meta.url), 'utf8');

/* O alfa de uma cor rgba() escrita no CSS. Recebe: c. Devolve: número. */
const alfa = (c) => Number(/rgba\([^)]*,\s*([\d.]+)\)/.exec(c)[1]);

/* O valor de um token num bloco de tokens (:root ou :root.dark).
   Recebe: bloco — o seletor do bloco; nome — o token. Devolve: o valor. */
function token(bloco, nome) {
  // o primeiro bloco com esse seletor (o dos tokens, à cabeça do ficheiro)
  const i = css.startsWith(bloco + '{') ? 0 : css.indexOf('\n' + bloco + '{');
  assert.ok(i >= 0, 'falta o bloco ' + bloco);
  const a = css.indexOf('{', i), b = css.indexOf('}', a);
  const m = new RegExp('(?:^|[\\s;])' + nome + ':([^;}]+)').exec(css.slice(a + 1, b));
  assert.ok(m, 'falta o ' + nome + ' em ' + bloco);
  return m[1].trim();
}

/* O escuro de véus por cima uns dos outros: 1 − Π(1 − alfa).
   Recebe: alfas. Devolve: o escuro (0 a 1). */
const escuro = (...alfas) => 1 - alfas.reduce((k, a) => k * (1 - a), 1);

/* A curva de uma animação do véu: a cubic-bezier do token, em x ∈ [0,1].
   Recebe: nome do token da curva. Devolve: f(t) → progresso. */
function curva(nome) {
  const m = new RegExp(nome + ':cubic-bezier\\(([^)]*)\\)').exec(css);
  assert.ok(m, 'falta a curva ' + nome);
  const [x1, y1, x2, y2] = m[1].split(',').map(Number);
  const bz = (p1, p2, s) => 3 * p1 * s * (1 - s) ** 2 + 3 * p2 * s * s * (1 - s) + s ** 3;
  return (t) => { let lo = 0, hi = 1; for (let k = 0; k < 40; k++) { const s = (lo + hi) / 2; if (bz(x1, x2, s) < t) lo = s; else hi = s; } return bz(y1, y2, (lo + hi) / 2); };
}

describe('o véu das janelas empilhadas da app (KAN-232)', () => {
  test('a janela de baixo não muda de véu; a de cima acrescenta o --veu-pilha', () => {
    assert.doesNotMatch(css, /\.modal\.under \.bg\{/, 'a de baixo já não passa a meio véu quando outra abre');
    assert.match(css, /\n\.modal\.empilhada \.bg\{background:var\(--veu-pilha\)\}/);
    // a marca é a que o setaDaPilha põe na janela de cima com duas ou mais
    assert.match(comp, /if\(quer\)el\.classList\.add\('empilhada'\)/);
  });

  test('o --veu-pilha existe nos dois temas e dá o mesmo escuro final de antes', () => {
    for (const bloco of [':root', ':root.dark']) {
      const veu = alfa(token(bloco, '--veu')), pilha = alfa(token(bloco, '--veu-pilha'));
      // antes: a de baixo a .3 e a de cima com o --veu inteiro
      assert.ok(Math.abs(escuro(veu, pilha) - escuro(0.3, veu)) < 1e-9, bloco + ': o mesmo escuro final');
      assert.ok(escuro(veu, pilha) > veu, bloco + ': a pilha escurece mais do que uma janela só');
    }
  });

  test('frame a frame, o escuro só sobe a abrir por cima e só desce a voltar atrás ou a fechar todas', () => {
    const entra = curva('--curva-entra'), sai = curva('--curva-sai');
    for (const bloco of [':root', ':root.dark']) {
      const veu = alfa(token(bloco, '--veu')), pilha = alfa(token(bloco, '--veu-pilha'));
      // o desenho de antes, no mesmo modelo: a de baixo a .3 no frame em que a de cima nasce do zero
      assert.ok(escuro(0.3, veu * entra(0)) < veu - 0.2, bloco + ': o modelo apanha o clarão de antes');
      assert.ok(escuro(veu, veu * (1 - sai(0))) > escuro(0.3, veu) + 0.1, bloco + ': e o escurecer de antes ao voltar atrás');
      for (const n of [2, 3]) {
        // n janelas: a de baixo com o --veu, as outras (empilhadas) com o --veu-pilha
        const debaixo = [veu].concat(Array(n - 2).fill(pilha));
        const frames = 30;
        let antes = escuro(...debaixo);
        for (let f = 0; f <= frames; f++) {   // a de cima entra (veuEntra: opacidade 0 → 1)
          const agora = escuro(...debaixo, pilha * entra(f / frames));
          assert.ok(agora >= antes - 1e-9, `${bloco}, ${n} janelas, a abrir: o frame ${f} clareia (${antes} → ${agora})`);
          antes = agora;
        }
        for (let f = 0; f <= frames; f++) {   // a de cima sai (veuSai: opacidade 1 → 0)
          const agora = escuro(...debaixo, pilha * (1 - sai(f / frames)));
          assert.ok(agora <= antes + 1e-9, `${bloco}, ${n} janelas, a voltar atrás: o frame ${f} escurece (${antes} → ${agora})`);
          antes = agora;
        }
        const todas = debaixo.concat([pilha]);
        antes = escuro(...todas);
        for (let f = 0; f <= frames; f++) {   // o X: saem todas ao mesmo tempo, sem promote
          const k = 1 - sai(f / frames), agora = escuro(...todas.map((a) => a * k));
          assert.ok(agora <= antes + 1e-9, `${bloco}, ${n} janelas, o X: o frame ${f} escurece`);
          antes = agora;
        }
      }
    }
  });

  test('o véu entra e sai pelas animações de sempre, e só a janela de cima o anima', () => {
    assert.match(css, /\n\.modal\.open \.bg\{animation:veuEntra var\(--lento\) var\(--curva-entra\)\}/);
    assert.match(css, /\n\.modal\.sai \.bg\{animation:veuSai var\(--medio\) var\(--curva-sai\) both\}/);
    // a de baixo não ganha nem perde a marca ao mandá-la para baixo (demote) nem ao voltar (promote)
    const fn = (nome) => { const i = comp.indexOf('function ' + nome + '('); return comp.slice(i, comp.indexOf('\n}', i)); };
    assert.doesNotMatch(fn('demote') + fn('promote'), /empilhada/);
  });
});
