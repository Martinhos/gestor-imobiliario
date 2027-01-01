/* A acessibilidade de cada estado do percurso, medida pelo axe-core (KAN-476).
   --------------------------------------------------------------------------
   O percorrer.js chama isto com a opção --acessibilidade <axe.min.js>, num
   job à parte (interface.yml, «medidas»). O axe-core não é dependência do
   produto: instala-se só no runner, à versão.

   A página da app corre aqui sem a CSP (bypassCSP), e só aqui: o percurso
   normal continua a correr com ela.

   Um problema é a regra do axe mais o elemento, pelo nome e pelas classes: o
   mesmo botão em sessenta estados é um problema só. O que está por corrigir
   vive no acessibilidade-excecoes.js, com a razão e o cartão; o que lá não
   estiver chumba.

   O que isto não vê: o escuro que o Samsung Internet força (o axe lê as cores
   do CSS, e o browser troca-as depois), o contraste por cima de uma imagem ou
   de um gradiente (fica contado à parte, por decidir), e se o que o leitor de
   ecrã diz faz sentido. */

// Os critérios: a WCAG 2.2 até ao nível AA e as boas práticas do axe.
const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/* Corre o axe na página. Vai para lá como função, e não usa nada de fora de si.
   Recebe: etiquetas — os critérios.
   Devolve: promessa de {problemas: [{regra, impacto, alvo, html, detalhe}],
   porDecidir} — o porDecidir é em quantos elementos o axe não soube decidir. */
async function dentroDaPagina(etiquetas) {
  const nome = (e) => e.tagName.toLowerCase() + [...e.classList].sort().map((c) => '.' + c).join('');
  /* o elemento como se lê no CSS. Sem classes, com o pai à frente, até um que
     as tenha ou que tenha um id escrito à mão (sem números: os outros mudam) */
  const assinatura = (e) => {
    const partes = [];
    for (let n = e; n && n.nodeType === 1 && partes.length < 4; n = n.parentElement) {
      const comId = n.id && !/\d/.test(n.id);
      partes.unshift(comId ? n.tagName.toLowerCase() + '#' + n.id : nome(n));
      if (comId || n.classList.length || n === document.body) break;
    }
    return partes.join(' > ');
  };
  const r = await window.axe.run(document, {
    runOnly: { type: 'tag', values: etiquetas },
    resultTypes: ['violations', 'incomplete'],
    elementRef: true,
    iframes: false,   // o botão do Google, que não é nosso
  });
  // um alvo meio tapado por outra camada (a janela de cima, a pílula do QA) não é um alvo pequeno: o tamanho mede-se onde está à vista
  const tapado = (v, n) => v.id === 'target-size' && n.any.some((f) => f.data && /obscured/i.test(f.data.messageKey));
  const problemas = r.violations.flatMap((v) => v.nodes.filter((n) => !tapado(v, n)).map((n) => {
    const falhas = [...n.any, ...n.all, ...n.none];
    const cor = falhas.map((f) => f.data).find((d) => d && d.contrastRatio !== undefined);
    return {
      regra: v.id,
      impacto: v.impact,
      alvo: n.element ? assinatura(n.element) : n.target.join(' '),
      html: n.html.slice(0, 200),
      detalhe: cor ? cor.fgColor + ' em ' + cor.bgColor + ': ' + cor.contrastRatio + ' (pede ' + cor.expectedContrastRatio + ')' : falhas.map((f) => f.message).join('; ').slice(0, 300),
    };
  }));
  return { problemas, porDecidir: r.incomplete.reduce((s, v) => s + v.nodes.length, 0) };
}

/* Junta o que se mediu em todos os estados: cada problema uma vez, com os
   sítios onde apareceu.
   Recebe: resultados — os do percurso, [{ecra, estado, axe?: {problemas}}].
   Devolve: [{regra, alvo, impacto, vezes, onde: ['ecrã · estado'], html, detalhes}],
   o que aparece em mais sítios primeiro. */
function juntar(resultados) {
  const por = new Map();
  for (const r of resultados) {
    for (const p of (r.axe || { problemas: [] }).problemas) {
      const chave = p.regra + ' ' + p.alvo;
      if (!por.has(chave)) por.set(chave, { regra: p.regra, alvo: p.alvo, impacto: p.impacto, vezes: 0, onde: new Set(), html: p.html, detalhes: new Set() });
      const g = por.get(chave);
      g.vezes++; g.onde.add(r.ecra + ' · ' + r.estado); g.detalhes.add(p.detalhe);
    }
  }
  return [...por.values()].map((g) => ({ ...g, onde: [...g.onde], detalhes: [...g.detalhes].slice(0, 6) }))
    .sort((a, b) => b.onde.length - a.onde.length || (a.regra + a.alvo).localeCompare(b.regra + b.alvo));
}

/* Separa o que já se sabe do que é novo.
   Recebe: problemas — os do juntar(); excecoes — [{regra, alvo, porque, cartao}]
   (acessibilidade-excecoes.js): o alvo é o texto exato, ou uma expressão regular.
   Devolve: {novos, aceites, semUso} — o semUso são as exceções que já não
   apanharam nada, e que se apagam da lista. */
function conferir(problemas, excecoes) {
  const usadas = new Set();
  const serve = (x, p) => x.regra === p.regra && (x.alvo instanceof RegExp ? x.alvo.test(p.alvo) : x.alvo === p.alvo);
  const novos = [], aceites = [];
  for (const p of problemas) {
    const x = excecoes.find((e) => serve(e, p));
    if (x) { usadas.add(x); aceites.push(p); } else novos.push(p);
  }
  return { novos, aceites, semUso: excecoes.filter((x) => !usadas.has(x)) };
}

/* Um problema em duas linhas, para o registo.
   Recebe: p — um do juntar(). Devolve: o texto. */
const porExtenso = (p) => '[' + p.regra + '] ' + p.alvo + ' (' + (p.impacto || '?') + ', em ' + p.onde.length + ' estados: ' + p.onde.slice(0, 3).join(', ') + (p.onde.length > 3 ? '…' : '') + ')\n      ' + p.detalhes.join(' | ') + '\n      ' + p.html;

module.exports = { ETIQUETAS, dentroDaPagina, juntar, conferir, porExtenso };
