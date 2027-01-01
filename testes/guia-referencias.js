// As referências dos guias públicos (worker/src/guia-vista.js e worker/src/guias/, KAN-164).
//
// O ticket do Martinho: cada referência a uma fonte é uma ligação no próprio
// texto; a legislação liga sempre ao Diário da República, e o que é da AT
// (ofícios-circulados, informações vinculativas, instruções, folhetos, o
// Portal) liga à AT. Desde os guias de 2026-12-02 também valem as outras
// fontes oficiais que eles citam: o INE (os índices de preços), o Portal da
// Habitação do IHRU e o Parlamento (as propostas de lei); desde o KAN-282, a
// Presidência da República (a promulgação de uma lei); desde o KAN-224, a
// entrada do Portal das Finanças, a que leva o passo de entrar num serviço. Este módulo diz o
// que conta como referência e onde cada ligação pode levar; usa-o o
// testes/guia-ligacoes.test.js, em todos os guias. Não é um teste (não acaba
// em .test.js): o npm test não o corre sozinho.

export const DOMINIO_DR = 'diariodarepublica.pt';
export const DOMINIOS_AT = ['info.portaldasfinancas.gov.pt', 'irs.portaldasfinancas.gov.pt'];
// as outras fontes oficiais, cada uma com os endereços que pode ter
export const DOMINIOS_INE = ['www.ine.pt', 'ine.pt'];
export const DOMINIOS_IHRU = ['www.portaldahabitacao.pt', 'portaldahabitacao.pt'];
export const DOMINIOS_PARLAMENTO = ['www.parlamento.pt', 'parlamento.pt', 'app.parlamento.pt'];
export const DOMINIOS_PRESIDENCIA = ['www.presidencia.pt', 'presidencia.pt'];
// a entrada do Portal das Finanças, a que leva um passo dos guias (KAN-224): o «Iniciar Sessão» da página inicial do
// Portal, que pede a entrada (acesso.gov.pt) e abre a área pessoal; o passo diz o caminho no menu e o que escrever na
// pesquisa do Portal. As ligações diretas aos serviços (imoveis. e oa.portaldasfinancas.gov.pt) davam uma página de
// erro depois da entrada (o Martinho, 2026-12-07), e já não são fontes dos guias
export const DOMINIOS_PORTAL = ['sitfiscal.portaldasfinancas.gov.pt'];
// os serviços que pedem a entrada e que um guia já não liga
export const DOMINIOS_DOS_SERVICOS = ['imoveis.portaldasfinancas.gov.pt', 'oa.portaldasfinancas.gov.pt'];

/* O que, no texto, é uma referência a uma fonte: um artigo, um número ou uma
   alínea, um diploma, um código, o EBF, o NRAU, um ofício-circulado, um
   processo ou uma informação vinculativa, umas instruções, o folheto, a
   posição expressa da AT. */
export const PADROES = [
  /\bartigos?\s+\d/i,
  /\bn\.(?:º|os)\s*\d/,
  /\bal[ií]nea\s+[a-z]\)/,
  /\b(?:Decreto-Lei|Lei|Portaria|Decreto)\s+n\.º/,
  /\bof[ií]cio-circulado/i,
  /\bprocessos?\s+\d/,
  /\binforma[çc](?:ão|ões)\s+vinculativas?/i,
  /\binstru[çc]ões/i,
  /C[óo]digo do (?:IRS|IMI|IVA|Imposto)/,
  /Estatuto dos Benef[íi]cios Fiscais/,
  /Regime do Arrendamento Urbano/,
  /\bfolheto\b/i,
  /posi[çc]ão expressa da AT/,
];

/* As menções que não são referências a uma fonte, cada uma com a razão. São
   tiradas do texto, à letra, antes de se procurar o que ficou sem ligação. */
export const EXCECOES = [
  ['«Sem retenção, nos termos do n.º 1 do artigo 101.º-B do Código do IRS.»', 'o texto que se escreve no recibo, à letra'],
  ['e as informações vinculativas da AT', 'a doutrina da AT em geral, na introdução da parte 4'],
  ['Pelas informações vinculativas mais recentes da AT (', 'os dois processos vêm logo a seguir, cada um em ligação'],
  ['(informações vinculativas, ', 'os dois processos vêm logo a seguir, cada um em ligação'],
  ['ou uma informação vinculativa', 'pedir uma à AT, não citar uma'],
  ['As informações vinculativas que a AT publica', 'a nota de segurança, em geral'],
  ['uma informação vinculativa pedida por ti', 'a nota de segurança, em geral'],
  ['antes do Regime do Arrendamento Urbano (o RAU, do ', 'o decreto-lei do RAU vem logo a seguir, em ligação'],
  ['nas instruções do modelo do teu ano','o modelo de um ano que ainda não saiu'],
  ['nas instruções dele', 'o modelo de um ano que ainda não saiu'],
];

// o texto de uma ligação que diz que é da AT (é o primeiro a decidir) e o que diz que é legislação; a
// segunda de duas ligações seguidas pode ser só o número («processos 1115/2017 e 4074/2017», «artigos
// 22.º, n.º 3, e 72.º»): um número de processo sozinho é da AT, um número de artigo sozinho é lei
const DA_AT = /[Ii]nstru[çc]|[Oo]f[ií]cio|[Ii]nforma[çc]|processo|folheto|posição expressa|\bAT\b|Portal das Finanças|\bAnexo [A-Z]\b|^\d+\/\d{4}$/;
const DA_LEI = /artigo|Decreto-Lei|\bLei\b|Portaria|Código|Estatuto|Regime|\bAviso\b|^\d+\.º/;
// as outras fontes oficiais, decididas antes das duas de cima: uma proposta de lei é do Parlamento, e não do DR
const DO_PARLAMENTO = /Proposta de Lei|Projeto de Lei|Assembleia da República|\bParlamento\b/;
const DA_PRESIDENCIA = /Presidência da República/;
const DO_INE = /\bINE\b|Instituto Nacional de Estatística/;
const DO_IHRU = /\bIHRU\b|Instituto da Habitação|Portal da Habitação/;
// a entrada do Portal das Finanças, decidida antes de todos (o «Portal das Finanças» também diria AT): no texto, a
// ligação «Portal das Finanças» sozinha; na lista das fontes, «Portal das Finanças, a entrada …». Um caminho dos menus
// («Contratos › Comunicar Inicio») ou o nome de uma opção numa ligação é um serviço, que já não se liga (KAN-224)
const DO_PORTAL = /^Portal das Finanças$|^Portal das Finanças, a entrada\b/;
const DE_UM_SERVICO = /›|^(?:Comunicar|Consultar|Emitir|Preencher)\b|^Portal das Finanças, serviço «/;

/* O conteúdo da página, o <main>.
   Recebe: html — a página. Devolve: o HTML de dentro do <main>. */
function principal(html) {
  const i = html.indexOf('<main'), j = html.indexOf('</main>');
  return i >= 0 && j > i ? html.slice(i, j) : html;
}

/* O conteúdo da página sem as cartas para copiar (as minutas): uma carta
   cita a lei como uma carta a cita, sem ligações, e não é o guia a citar.
   Recebe: html — a página. Devolve: o HTML do <main>, sem as cartas. */
function principalSemCartas(html) {
  return principal(html).replace(/<div class="minuta-carta"[\s\S]*?<\/div>/g, ' ');
}

/* Recebe: h — HTML. Devolve: o texto visível, com os espaços juntos. */
const textoDe = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');

/* As ligações para fora do <main>, com o texto e os atributos.
   Recebe: html — a página. Devolve: [{href, texto, classe, target, rel}]. */
export function ligacoesParaFora(html) {
  return [...principal(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => {
    const at = (n) => (new RegExp('\\s' + n + '="([^"]*)"').exec(m[1]) || [])[1];
    return { href: at('href') || '', texto: textoDe(m[2]).trim(), classe: at('class') || '', target: at('target'),
      rel: at('rel') };
  }).filter((l) => /^https?:/.test(l.href) && !/^https:\/\/(?:app\.)?rendorium\.com\b/.test(l.href));
}

/* As referências que ficaram sem ligação: o texto do <main> sem as
   ligações, sem as cartas para copiar e sem as exceções, e o que nele ainda
   parece uma referência.
   Recebe: html — a página. Devolve: [{padrao, contexto}]. */
export function referenciasSemLigacao(html) {
  let t = textoDe(principalSemCartas(html).replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, ' [ligação] '));
  for (const [e] of EXCECOES) t = t.split(e).join(' [exceção] ');
  const achadas = [];
  for (const re of PADROES) {
    for (const m of t.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
      achadas.push({ padrao: re.source, contexto: t.slice(Math.max(0, m.index - 60), m.index + 60).trim() });
    }
  }
  return achadas;
}

/* As ligações do <main> para outro guia (KAN-225), com o texto e os atributos.
   Recebe: html — a página. Devolve: [{slug, texto, target, rel}]. */
export function ligacoesParaGuias(html) {
  return [...principal(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => {
    const at = (n) => (new RegExp('\\s' + n + '="([^"]*)"').exec(m[1]) || [])[1];
    const slug = (/^\/guias\/([a-z0-9-]+)$/.exec(at('href') || '') || [])[1];
    return { slug, texto: textoDe(m[2]).trim(), target: at('target'), rel: at('rel') };
  }).filter((l) => l.slug);
}

/* Os nomes de guias citados no texto sem a ligação para o guia (KAN-225):
   o nome curto ou o título de um guia do registo entre aspas («…»), fora de
   uma ligação. O próprio guia não conta (o nome dele no caminho do topo não
   leva aspas, e citar-se a si próprio liga-se a uma parte, {texto|#id}).
   Recebe: html — a página; guias — o registo; proprio — o slug do guia da
   página. Devolve: [{nome, contexto}]. */
export function guiasSemLigacao(html, guias, proprio) {
  const t = textoDe(principalSemCartas(html).replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, ' [ligação] '));
  const achadas = [];
  for (const g of guias.filter((x) => x.slug !== proprio)) {
    for (const nome of new Set([g.nomeCurto, g.h1])) {
      let i = t.indexOf('«' + nome + '»');
      while (i >= 0) {
        achadas.push({ nome, contexto: t.slice(Math.max(0, i - 60), i + nome.length + 60).trim() });
        i = t.indexOf('«' + nome + '»', i + 1);
      }
    }
  }
  return achadas;
}

/* O sítio a que uma ligação tem de levar, pelo texto dela.
   Recebe: texto — o texto da ligação.
   Devolve: 'portal', 'servico', 'presidencia', 'parlamento', 'ine', 'ihru', 'at', 'dr' ou null (não se sabe). */
export function tipoDaLigacao(texto) {
  if (DO_PORTAL.test(texto)) return 'portal';
  if (DE_UM_SERVICO.test(texto)) return 'servico';
  if (DA_PRESIDENCIA.test(texto)) return 'presidencia';
  if (DO_PARLAMENTO.test(texto)) return 'parlamento';
  if (DO_INE.test(texto)) return 'ine';
  if (DO_IHRU.test(texto)) return 'ihru';
  if (DA_AT.test(texto)) return 'at';
  if (DA_LEI.test(texto)) return 'dr';
  return null;
}

// os domínios onde cada tipo de fonte pode estar
const DOMINIOS_DO_TIPO = { dr: [DOMINIO_DR], at: DOMINIOS_AT, ine: DOMINIOS_INE, ihru: DOMINIOS_IHRU, parlamento: DOMINIOS_PARLAMENTO, presidencia: DOMINIOS_PRESIDENCIA,
  portal: DOMINIOS_PORTAL, servico: [] };
const NOME_DO_TIPO = { dr: 'legislação fora do Diário da República', at: 'da AT fora da AT', ine: 'do INE fora do INE',
  ihru: 'do IHRU fora do Portal da Habitação', parlamento: 'do Parlamento fora do Parlamento', presidencia: 'da Presidência da República fora dela',
  portal: 'a entrada do Portal das Finanças fora da entrada do Portal',
  servico: 'um serviço do Portal das Finanças ligado (o passo leva à entrada do Portal e diz o caminho)' };

/* Tudo o que está errado nas ligações para fora: um domínio que não é de
   uma fonte oficial (o DR, a AT, o INE, o Portal da Habitação ou o
   Parlamento, ou a entrada do Portal das Finanças), uma fonte no sítio que não é o dela (a legislação fora do DR,
   o da AT fora da AT, …), uma ligação a um serviço do Portal (KAN-224), uma ligação sem tipo, e o padrão das ligações para
   fora (outra aba, noopener noreferrer).
   Recebe: html — a página. Devolve: [texto de cada problema]. */
export function problemasDasLigacoes(html) {
  const p = [];
  const oficiais = Object.values(DOMINIOS_DO_TIPO).flat();
  for (const l of ligacoesParaFora(html)) {
    let host = '';
    try { host = new URL(l.href).host; } catch { p.push('endereço inválido: ' + l.href); continue; }
    if (!oficiais.includes(host)) p.push('fora das fontes oficiais: «' + l.texto + '» → ' + l.href);
    const tipo = tipoDaLigacao(l.texto);
    if (tipo && !DOMINIOS_DO_TIPO[tipo].includes(host)) p.push(NOME_DO_TIPO[tipo] + ': «' + l.texto + '» → ' + l.href);
    if (!tipo) p.push('ligação sem tipo (nem lei, nem AT, nem outra fonte oficial): «' + l.texto + '» → ' + l.href);
    if (l.target !== '_blank' || l.rel !== 'noopener noreferrer') p.push('sem o padrão das ligações para fora: «' + l.texto + '»');
  }
  return p;
}
