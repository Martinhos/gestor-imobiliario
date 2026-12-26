// Os textos que uma pessoa pode ler num ficheiro de JavaScript: as cadeias e
// os bocados dos modelos entre acentos graves, fora dos comentários e das
// expressões regulares. Serve os testes que varrem a escrita da app inteira:
// procurar numa linha com uma expressão regular apanhava os comentários e
// perdia as cadeias com aspas de outro tipo lá dentro.

/* Depois disto, uma «/» começa uma expressão regular, e não uma divisão. */
const ANTES_DE_REGEX = /(?:^|[([{,;=:!&|?+\-*%~^<>}]|\b(?:return|typeof|case|in|of|void|delete|throw|new|do|else))\s*$/;
const ESCAPES = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0' };

/* O valor de um escape de uma cadeia.
   Recebe: src — o código; i — a posição a seguir à barra invertida.
   Devolve: [texto, fim] — o que o escape vale e a posição a seguir a ele. */
function escape(src, i) {
  const c = src[i];
  if (c === 'x') return [String.fromCharCode(parseInt(src.slice(i + 1, i + 3), 16)), i + 3];
  if (c === 'u' && src[i + 1] === '{') {
    const f = src.indexOf('}', i);
    return [String.fromCodePoint(parseInt(src.slice(i + 2, f), 16)), f + 1];
  }
  if (c === 'u') return [String.fromCharCode(parseInt(src.slice(i + 1, i + 5), 16)), i + 5];
  if (c === '\r' && src[i + 1] === '\n') return ['', i + 2];
  if (c === '\n') return ['', i + 1];
  return [ESCAPES[c] ?? c, i + 1];
}

/* As cadeias de um ficheiro, pela ordem.
   Recebe: src — o código.
   Devolve: [{ linha, texto }] — a linha onde a cadeia começa e o valor dela,
   com os escapes resolvidos; de um modelo sai um texto por cada bocado entre
   os ${…}. */
export function textosDe(src) {
  const out = [];
  const pilha = []; // as chavetas abertas dentro de cada ${…}
  let i = 0, linha = 1, codigo = '';
  const andar = (ate) => { for (; i < ate; i++) if (src[i] === '\n') linha++; };
  const modelo = () => {
    const l = linha;
    let t = '';
    for (;;) {
      if (i >= src.length) return;
      if (src[i] === '`') { andar(i + 1); out.push({ linha: l, texto: t }); codigo = 'x'; return; }
      if (src[i] === '$' && src[i + 1] === '{') { andar(i + 2); out.push({ linha: l, texto: t }); pilha.push(0); codigo = '{'; return; }
      if (src[i] === '\\') { const [v, f] = escape(src, i + 1); t += v; andar(f); } else { t += src[i]; andar(i + 1); }
    }
  };
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const f = src.indexOf('\n', i); andar(f < 0 ? src.length : f); continue; }
    if (c === '/' && d === '*') { const f = src.indexOf('*/', i + 2); andar(f < 0 ? src.length : f + 2); continue; }
    if (c === '/' && ANTES_DE_REGEX.test(codigo)) {
      let classe = false, j = i + 1;
      for (; j < src.length && (classe || src[j] !== '/'); j++) {
        if (src[j] === '\\') j++; else if (src[j] === '[') classe = true; else if (src[j] === ']') classe = false;
      }
      andar(j + 1); codigo = 'x'; continue;
    }
    if (c === "'" || c === '"') {
      const l = linha;
      let t = '';
      andar(i + 1);
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\') { const [v, f] = escape(src, i + 1); t += v; andar(f); } else { t += src[i]; andar(i + 1); }
      }
      andar(i + 1); out.push({ linha: l, texto: t }); codigo = 'x'; continue;
    }
    if (c === '`') { andar(i + 1); modelo(); continue; }
    if (pilha.length && c === '{') pilha[pilha.length - 1]++;
    if (pilha.length && c === '}') {
      if (pilha[pilha.length - 1] === 0) { pilha.pop(); andar(i + 1); modelo(); continue; }
      pilha[pilha.length - 1]--;
    }
    codigo = (codigo + c).slice(-24);
    andar(i + 1);
  }
  return out;
}
