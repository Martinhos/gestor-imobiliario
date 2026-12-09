/* A pesquisa e os destaques dos guias
   -----------------------------------
   O pedido do Martinho (2026-12-09, KAN-254): a /guias mostra os guias mais
   relevantes, a /guias/todos mostra todos, e pesquisa-se por nome, data e
   tema em todas as páginas dos guias, enquanto se escreve. As decisões dele:
   relevantes pela época do ano (fora dela, os fixos), quatro em destaque.

   Este módulo é o núcleo que o servidor e o cliente partilham. O servidor
   chama-o para desenhar as páginas (e para a pesquisa sem JavaScript, por
   GET); o script das páginas (guias/pesquisa-cliente.js) leva as funções
   marcadas «serializável» com .toString(), para dar exatamente o mesmo
   resultado a cada letra. Por isso essas funções não importam nada, não
   leem constantes do módulo e só se chamam umas às outras pelo nome.

   O que se pesquisa (textoDaPesquisa): o título e o nome curto, o tema (o
   chapéu sem o «Guia · »), a descrição, o parágrafo de baixo, para quem é,
   os títulos das partes, as perguntas frequentes, e as datas de publicação e
   de verificação em ISO e por extenso («3 de dezembro de 2026»). O corpo dos
   guias fica de fora, para o índice do cliente ser pequeno. Como na app
   (vistas.js:lfHit): palavras e frases entre aspas, sem ligar a acentos nem
   a maiúsculas, e todas têm de aparecer. */

/* Os meses em que cada guia mais importa (1 a 12), tirados do texto e das
   fontes do próprio guia; um guia sem época é [] (vale o ano todo). Um guia
   novo entra aqui, com a época ou com [] (o testes/guias-pesquisa.test.js
   obriga): a época é uma decisão, nunca uma omissão. */
export const EPOCAS = {
  // a declaração entrega-se de 1 de abril a 30 de junho (artigo 60.º do Código do IRS)
  'declarar-rendas': [4, 5, 6],
  'simulador-irs-rendas': [4, 5, 6],
  'renda-moderada-e-rsaa': [4, 5, 6],
  'mais-valias-casa-arrendada': [4, 5, 6],
  // as notas do IMI chegam de fevereiro a abril e paga-se em maio, agosto e
  // novembro; a nota do AIMI chega em agosto e paga-se em setembro
  'imi-e-aimi': [4, 5, 8, 9, 11],
  // o coeficiente do ano seguinte publica-se em outubro (o aviso do INE)
  'atualizar-a-renda': [10, 11, 12, 1],
  // a declaração anual dos recibos (Modelo 44) vai até ao fim de fevereiro
  'recibos-de-renda': [1, 2],
  // a comunicação de 15 de fevereiro dos contratos (Portaria n.º 110/2019)
  'comunicar-o-contrato': [1, 2],
  // quartos a estudantes: o ano letivo começa em setembro
  'arrendar-quartos': [7, 8, 9],
  'acabar-o-contrato': [],
  'renda-em-atraso': [],
};

/* Os fixos: a ordem dos guias fora de época, e entre os da mesma época. Por
   omissão a do registo (guias/indice.js), com o do IRS primeiro, que é o que
   mais se procura; muda-se aqui. Um guia que não esteja na lista vai depois
   dos que estão, pela ordem do registo. */
export const FIXOS = ['declarar-rendas', 'atualizar-a-renda', 'renda-moderada-e-rsaa', 'renda-em-atraso',
  'recibos-de-renda', 'comunicar-o-contrato', 'acabar-o-contrato', 'arrendar-quartos', 'imi-e-aimi',
  'simulador-irs-rendas', 'mais-valias-casa-arrendada'];

// quantos guias a /guias mostra em destaque (a decisão do Martinho)
export const DESTAQUES = 4;

// as ordens da /guias/todos, pelo valor do parâmetro «ordem»
export const ORDENS = ['relevancia', 'recentes', 'az'];

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
  'outubro', 'novembro', 'dezembro'];

/* Um texto como a pesquisa o compara: minúsculas, sem acentos, e os espaços
   seguidos num só. Serializável.
   Recebe: t — qualquer valor (null e undefined contam como texto vazio).
   Devolve: o texto normalizado. */
export function normalizar(t) {
  return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/\s+/g, ' ').trim();
}

/* Os termos de uma pesquisa, como na app (vistas.js:lfHit): cada frase entre
   aspas é um termo inteiro, e cada palavra fora delas é outro. Serializável.
   Recebe: q — o que a pessoa escreveu (texto, ou nada).
   Devolve: a lista dos termos já normalizados, sem vazios. */
export function termosDaPesquisa(q) {
  const termos = [];
  const resto = String(q == null ? '' : q).replace(/"([^"]*)"/g, (m, frase) => {
    const f = normalizar(frase);
    if (f) termos.push(f);
    return ' ';
  });
  resto.split(/\s+/).forEach((w) => {
    const p = normalizar(w.replace(/"/g, ''));
    if (p) termos.push(p);
  });
  return termos;
}

/* A pontuação de um guia para uma pesquisa: cada termo conta 3 se está no
   título ou no nome curto, 2 se está no tema, 1 se está no resto; um termo
   que não está em lado nenhum deixa o guia de fora. Serializável.
   Recebe: entrada — uma entrada do índice (indiceDaPesquisa); termos — os
   de termosDaPesquisa.
   Devolve: a pontuação (0 quando o guia não passa; sem termos, 1). */
export function pontuar(entrada, termos) {
  if (!termos || !termos.length) return 1;
  const c = entrada.campos;
  let soma = 0;
  for (const t of termos) {
    if (c.titulo.indexOf(t) > -1) soma += 3;
    else if (c.tema.indexOf(t) > -1) soma += 2;
    else if (c.resto.indexOf(t) > -1) soma += 1;
    else return 0;
  }
  return soma;
}

/* O guia está na época dele num mês? Serializável.
   Recebe: entrada — uma entrada do índice; mes — 1 a 12.
   Devolve: true ou false (um guia sem época nunca está). */
export function naEpoca(entrada, mes) {
  return Array.isArray(entrada.epocas) && entrada.epocas.indexOf(Number(mes)) > -1;
}

/* A pesquisa inteira, igual no servidor e no cliente: o tema, os termos e a
   ordem. Na «relevancia», com termos ganha a pontuação e o empate vai para a
   época e para os fixos; sem termos, os da época primeiro, pela ordem dos
   fixos, e depois os outros, pela mesma ordem — os destaques da /guias são
   os primeiros desta lista. Serializável.
   Recebe: entradas — o índice (indiceDaPesquisa); op — {q, tema, ordem,
   mes}: q o texto da pesquisa; tema o tema escolhido (texto como aparece no
   índice, ou vazio para todos); ordem uma de ORDENS (outra conta como
   'relevancia'); mes o mês de 1 a 12 para a época.
   Devolve: uma lista nova com as entradas que passam, pela ordem. */
export function procurar(entradas, op) {
  const o = op || {};
  const termos = termosDaPesquisa(o.q);
  const tema = normalizar(o.tema);
  const mes = Number(o.mes) || 0;
  const lista = [];
  for (const e of entradas) {
    if (tema && normalizar(e.tema) !== tema) continue;
    const pontos = pontuar(e, termos);
    if (pontos > 0) lista.push({ e, pontos, epoca: naEpoca(e, mes) ? 0 : 1 });
  }
  const porFixo = (a, b) => a.e.fixo - b.e.fixo;
  const porEpoca = (a, b) => (a.epoca - b.epoca) || porFixo(a, b);
  let comparar;
  if (o.ordem === 'recentes') {
    comparar = (a, b) => (b.e.revisto > a.e.revisto ? 1 : b.e.revisto < a.e.revisto ? -1 : 0) ||
      (b.e.publicado > a.e.publicado ? 1 : b.e.publicado < a.e.publicado ? -1 : 0) || porFixo(a, b);
  } else if (o.ordem === 'az') {
    comparar = (a, b) => a.e.nomeCurto.localeCompare(b.e.nomeCurto, 'pt', { sensitivity: 'base' }) || porFixo(a, b);
  } else {
    comparar = (a, b) => (b.pontos - a.pontos) || porEpoca(a, b);
  }
  return lista.sort(comparar).map((x) => x.e);
}

/* Uma data ISO por extenso, como a dos guias (guia-vista.js:dataPorExtenso,
   que um teste confere que dá o mesmo), sem a importar: o guia-vista.js vai
   importar este módulo.
   Recebe: iso — 'AAAA-MM-DD'.
   Devolve: '3 de dezembro de 2026', ou '' quando a data não se lê. */
function dataEmPalavras(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m || !MESES[Number(m[2]) - 1]) return '';
  return Number(m[3]) + ' de ' + MESES[Number(m[2]) - 1] + ' de ' + m[1];
}

/* O tema de um guia: o chapéu sem o «Guia · » do princípio.
   Recebe: g — os dados de um guia.
   Devolve: o tema («IRS do senhorio», «Arrendamento»…). */
export function temaDoGuia(g) {
  return String(g.chapeu || '').replace(/^\s*Guia\s*·\s*/, '').trim();
}

/* Os títulos das partes de um guia e das secções dentro delas, para a
   pesquisa (as partes sem título não contam).
   Recebe: g — os dados de um guia.
   Devolve: a lista dos títulos. */
function titulosDasPartes(g) {
  const t = [];
  for (const p of g.partes || []) {
    if (p && p.titulo) t.push(p.titulo);
    for (const s of (p && p.seccoes) || []) if (s && s.titulo) t.push(s.titulo);
  }
  return t;
}

/* O texto que se pesquisa num guia, separado pelos pesos da pontuação, já
   normalizado. As marcas das ligações dos guias ({texto|alvo}) ficam só com o
   texto.
   Recebe: g — os dados de um guia.
   Devolve: {titulo, tema, resto}, três textos normalizados. */
export function textoDaPesquisa(g) {
  const limpo = (t) => String(t == null ? '' : t).replace(/\{([^{}|]*)\|[^{}]*\}/g, '$1');
  const datas = [g.publicado, g.revisto].filter(Boolean);
  const resto = [g.descricao, g.sub, g.paraQuem, ...titulosDasPartes(g),
    ...(g.perguntas || []).map((p) => p && p.p),
    ...datas, ...datas.map(dataEmPalavras)].map(limpo);
  return {
    titulo: normalizar([g.h1, g.nomeCurto].map(limpo).join(' ')),
    tema: normalizar(temaDoGuia(g)),
    resto: normalizar(resto.join(' ')),
  };
}

/* O índice da pesquisa: uma entrada por guia, com o que as páginas mostram
   num cartão e o que a pesquisa compara. É também o que o cliente recebe em
   /paginas/guias.json (sem o corpo dos guias).
   Recebe: guias — os dados dos guias, pela ordem do registo (o GUIAS do
   indice.js).
   Devolve: a lista das entradas {slug, h1, nomeCurto, tema, descricao,
   publicado, revisto, epocas, fixo, campos}; fixo é a posição nos FIXOS (os
   que lá não estão vão depois, pela ordem do registo). */
export function indiceDaPesquisa(guias) {
  return guias.map((g, i) => {
    const f = FIXOS.indexOf(g.slug);
    return {
      slug: g.slug,
      h1: g.h1,
      nomeCurto: g.nomeCurto,
      tema: temaDoGuia(g),
      descricao: g.descricao,
      publicado: g.publicado,
      revisto: g.revisto,
      epocas: Array.isArray(EPOCAS[g.slug]) ? EPOCAS[g.slug].slice() : [],
      fixo: f > -1 ? f : FIXOS.length + i,
      campos: textoDaPesquisa(g),
    };
  });
}

/* O mês de uma data na hora de Lisboa (a época muda à meia-noite de cá,
   não à de Greenwich).
   Recebe: data — uma Date (por omissão, agora).
   Devolve: o mês, de 1 a 12. */
export function mesEmLisboa(data = new Date()) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', month: 'numeric' }).format(data));
}

/* Os guias em destaque na /guias: os primeiros da pesquisa sem termos, pela
   relevância (os da época primeiro, depois os fixos).
   Recebe: guias — os dados dos guias, pela ordem do registo; data — a Date
   de agora (os testes passam outra); n — quantos (por omissão DESTAQUES).
   Devolve: os dados dos guias escolhidos, pela ordem em que aparecem. */
export function guiasEmDestaque(guias, data = new Date(), n = DESTAQUES) {
  const porSlug = new Map(guias.map((g) => [g.slug, g]));
  return procurar(indiceDaPesquisa(guias), { ordem: 'relevancia', mes: mesEmLisboa(data) })
    .slice(0, n).map((e) => porSlug.get(e.slug));
}

/* Os temas dos guias, pela ordem em que aparecem pela primeira vez no
   registo, com quantos guias tem cada um (para os chips da /guias/todos).
   Recebe: entradas — o índice (indiceDaPesquisa).
   Devolve: a lista [{tema, n}]. */
export function temasDosGuias(entradas) {
  const conta = new Map();
  for (const e of entradas) conta.set(e.tema, (conta.get(e.tema) || 0) + 1);
  return [...conta].map(([tema, n]) => ({ tema, n }));
}

/* As funções que o cliente leva com .toString() (guias/pesquisa-cliente.js),
   pela ordem em que o script as declara: só se chamam umas às outras. */
export const FUNCOES_DO_CLIENTE = [normalizar, termosDaPesquisa, pontuar, naEpoca, procurar];
