/* O guia «Vender uma casa que esteve arrendada: as mais-valias», em público (/guias/mais-valias-casa-arrendada, KAN-203).
   ---------------------------------------
   Um senhorio que pesquisa «mais valias venda casa», «mais valias
   simulador», «reinvestimento», «mais de 65 anos», «herança» ou «despesas
   dedutíveis mais-valias» chega aqui (estudo SEO de 2026-12-02,
   ../Rendorium-guias-seo.md, proposta 9: a procura é grande e disputada, e
   só vale com o simulador e o ângulo da casa arrendada). O guia é o
   simulador primeiro: a pessoa escreve a venda, a compra (ou a herança), as
   despesas e os salários e pensões, e vê a mais-valia, os 50 % que contam e
   o IRS estimado; depois, como se calcula, o quadro dos coeficientes, as
   despesas que contam, o englobamento, o reinvestimento (o da habitação
   própria, que não serve a uma casa arrendada, e o do Decreto-Lei n.º
   97/2026, que serve), os 65 anos, a herança, três exemplos com as contas, o
   que a estimativa deixa de fora e quando falar com um contabilista.

   A conta é do servidor, sem JavaScript (a calculadora do guia-vista.js, por
   POST, para os valores não ficarem no endereço), e vive numa função pura
   (lib/simulador-mais-valias.js: simularMaisValia), com os coeficientes da
   Portaria n.º 457/2026/1 como dados com a fonte
   (lib/coeficientes-mais-valias.js) e o imposto pela mesma conta do
   simulador do IRS das rendas (lib/simulador-irs.js: coletaPelosEscaloes), com
   as regras do web/app/irs-2026.js (lib/irs-regras.js): nada de escalões
   copiados aqui. O testes/simulador-mais-valias.test.js faz os três exemplos
   à mão contra a conta e contra o texto da tabela do guia.

   As regras saem só de fontes oficiais, abertas e lidas a 2026-12-07 (scope
   kanban-12-07, folha 2.2; as citações à letra em
   .unlazy/kanban-12-07/folha-2.2/pesquisa.md): o Código do IRS consolidado
   no DR (arts. 10.º, 22.º, 25.º, 43.º, 44.º, 45.º, 46.º, 50.º, 51.º, 53.º,
   55.º, 57.º, 68.º, 69.º, 70.º, 72.º e 78.º), a Portaria n.º 457/2026/1, o
   Decreto-Lei n.º 442-A/88 (art. 5.º), o Código do Imposto do Selo (arts. 6.º
   e 13.º), o Código do IMT (art. 12.º), o EBF (art. 71.º-A), o Decreto-Lei n.º
   97/2026 (arts. 2.º e 18.º), o Decreto-Lei n.º 139/2025, a Portaria n.º
   480-A/2025/1, as instruções do Anexo G e as informações vinculativas da AT
   (27810, 28229, 30373, 30430 e 30544). Nenhuma regra fiscal se acrescenta
   aqui sem passar pelo Martinho.

   A auditoria de 2026-12-10 trouxe duas, por cartões dele (lidas a
   2026-12-19): o reinvestimento em casas para arrendar indica-se na
   declaração do ano da venda e nas dos três anos seguintes (art. 57.º n.º 4
   a), KAN-426); e, em conjunto, a mais-valia conta para o mínimo de
   existência nos rendimentos brutos de quem é dono (art. 70.º n.os 2 e 5 a);
   o titular de cada venda no quadro 4 do Anexo G), por isso o simulador
   pergunta de quem é a casa (o campo dono, KAN-419). */

import { regrasIrs } from '../lib/irs-regras.js';
import { aoCentimo, deducaoEspecifica } from '../lib/simulador-irs.js';
import { simularMaisValia, tetoDoAgregadoDoMinimo, PARTE_QUE_CONTA } from '../lib/simulador-mais-valias.js';
import { COEFICIENTES, ANO_DAS_VENDAS, PORTARIA_COEFICIENTES } from '../lib/coeficientes-mais-valias.js';
import { dataPorExtenso } from '../guia-vista.js';

const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CIRS = DR + 'legislacao-consolidada/lei/2014-70048167';
const CC = DR + 'legislacao-consolidada/decreto-lei/1966-34509075';
const EBF = DR + 'legislacao-consolidada/decreto-lei/1989-34554075';
const CIS = DR + 'legislacao-consolidada/lei/1999-34540175';
const CIMT = DR + 'legislacao-consolidada/decreto-lei/2003-34499575';
const DL97 = DR + 'legislacao-consolidada/decreto-lei/2026-1124729375';
const AT_DOC = 'https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/';
const PIV = AT_DOC + 'informacoes_vinculativas/rendimento/cirs/Documents/PIV_';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também (como
   em guia-vista.js). Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com o título do artigo e a epígrafe, como o DR os escreve, num fragmento de
   texto (o mesmo desenho do guia-vista.js:noArtigo).
   Recebe: doc — o endereço; titulo — «Artigo 10.º»; epigrafe — a epígrafe.
   Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}

// as regras de 2026, as da app (web/app/irs-2026.js)
const REGRAS = regrasIrs(ANO_DAS_VENDAS);

/* Um número com a vírgula portuguesa e sem casas que não são precisas
   («50», «1,43»). Recebe: v — o número. Devolve: o texto. */
function numero(v) {
  return String(Math.round(v * 100) / 100).replace('.', ',');
}

/* Uma percentagem como a casa a escreve («50 %», «18,83 %»), com o espaço
   fino que não quebra (FINO, mais abaixo).
   Recebe: v — o número. Devolve: o texto. */
function pct(v) {
  return numero(v) + FINO + '%';
}

// o espaço fino que não quebra (U+202F), o do guia-vista.js:eurosDaPagina: «1 025,60 €» nunca se parte na linha
const FINO = ' ';

/* Euros como a casa os escreve no texto corrido («2 300,00 €», com o espaço
   fino que não quebra, como o guia-vista.js:eurosDaPagina), para as frases
   do resultado (as linhas de dinheiro vão como {valor, tipo:'euros'} e o
   guia-vista.js formata-as).
   Recebe: v — o valor. Devolve: o texto. */
function euros(v) {
  const [i, d] = Math.abs(v).toFixed(2).split('.');
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, FINO) + ',' + d + FINO + '€';
}

/* Os números do texto com o espaço fino que não quebra: os milhares
   («100 000») e o espaço antes do € e do % («6 000 €», «50 %»), para um valor
   não se partir ao fim de uma linha do telemóvel (os exemplos escrevem-se
   à mão com o espaço normal). Percorre os textos do guia; não toca nos
   endereços, nas chaves, nas datas nem nos valores das opções.
   Recebe: x — o guia (ou uma parte dele). Devolve: o mesmo, com os textos trocados. */
function semQuebrasNosNumeros(x) {
  const FIXOS = ['url', 'slug', 'id', 'nome', 'publicado', 'revisto', 'valor', 'metodo', 'tipo', 'grupo'];
  if (typeof x === 'string') return x.replace(/(\d) (?=\d{3}(?!\d))/g, '$1' + FINO).replace(/(\d) (?=[€%])/g, '$1' + FINO);
  if (Array.isArray(x)) return x.map(semQuebrasNosNumeros);
  if (x && typeof x === 'object') {
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, FIXOS.includes(k) ? v : semQuebrasNosNumeros(v)]));
  }
  return x;
}

/* Euros sem os cêntimos quando são zero («2 300 €»), como o texto dos guias
   escreve os limites da lei. Recebe: v — o valor. Devolve: o texto. */
function eurosRedondos(v) {
  return euros(v).replace(/,00( €)$/, '$1');
}

/* Um coeficiente como a portaria o escreve («1,43», «5 708,67»).
   Recebe: v — o coeficiente. Devolve: o texto. */
function coeficiente(v) {
  return euros(v).replace(FINO + '€', '');
}

const METADE = pct(PARTE_QUE_CONTA * 100);
const LIMITE_RENDA = eurosRedondos(REGRAS.taxas.rendaModerada.limiteMensal);
const DEDUCAO = euros(deducaoEspecifica(REGRAS));
// os rendimentos brutos por pessoa acima dos quais o mínimo de existência não se aplica (CIRS art. 70.º n.º 4 a)): 16 543,60 €
const TETO_DO_MINIMO = euros(tetoDoAgregadoDoMinimo(REGRAS));
const ESC = REGRAS.englobamento.escaloes;
const PORTARIA = 'Portaria n.º ' + PORTARIA_COEFICIENTES.numero;
const coefDe = (ano) => COEFICIENTES.find((l) => (l.de == null || ano >= l.de) && ano <= l.ate).coef;

/* O quadro dos coeficientes da portaria, dos anos do IRS (1989 em diante:
   o que se adquiriu antes não paga), linha a linha como a portaria os junta.
   Devolve: as linhas da tabela [ano, coeficiente]. */
function linhasDosCoeficientes() {
  return COEFICIENTES.filter((l) => l.de != null && l.de >= 1989)
    .map((l) => [l.de === l.ate ? String(l.de) : l.de + ' a ' + l.ate, coeficiente(l.coef)]);
}

/* Euros com o sinal de menos quando são negativos («−4 587,09 €»), como o
   guia-vista.js:eurosDaPagina escreve as linhas do resultado, para as
   tabelas dos exemplos. Recebe: v — o valor. Devolve: o texto. */
function eurosComSinal(v) {
  return (v < 0 ? '−' : '') + euros(v);
}

/* O mínimo de existência que a conta abateu de facto, sem e com a venda: o
   rendimento dos salários e das pensões antes dele (menos a dedução, e com
   os 50 % da venda) menos o coletável. É o abatimento do art. 70.º até onde
   havia rendimento para abater, e faz a conta dos passos fechar ao cêntimo.
   Recebe: r — o resultado de simularMaisValia, com o englobamento.
   Devolve: {antesDoMinimo, minimoSem, minimoCom}. */
function minimosAbatidos(r) {
  const e = r.englobamento;
  const antesDoMinimo = aoCentimo(e.salarios - e.deducoes);
  return { antesDoMinimo, minimoSem: aoCentimo(antesDoMinimo - e.rcOutros), minimoCom: aoCentimo(antesDoMinimo + r.tributavel - e.rcCom) };
}

/* A estimativa do IRS de uma venda em passos (KAN-203: «Não se percebe bem a
   estimativa do IRS. Está texto corrido.»), cada número a dizer de onde vem:
   sem a venda, os salários e as pensões brutos, a dedução específica, o
   mínimo de existência quando entra, o rendimento coletável e o IRS; com a
   venda, o mesmo rendimento antes do mínimo, mais os 50 %, menos o mínimo que
   resta, o rendimento coletável e o IRS; e a diferença, que é o IRS da venda.
   O mínimo que se mostra é o que a conta abateu de facto (o rendimento antes
   dele menos o coletável), para cada coluna de passos fechar ao cêntimo; sem
   mínimo em nenhum dos lados, a venda soma-se logo ao rendimento sem ela. As
   mesmas linhas servem o resultado do simulador e os exemplos à mão.
   Recebe: r — o resultado de simularMaisValia, com o englobamento.
   Devolve: [[rotulo, valor]] — o valor em euros (número), pela ordem da
   conta; a última linha é o IRS desta venda. */
function passosDoImposto(r) {
  const e = r.englobamento;
  const { antesDoMinimo, minimoSem, minimoCom } = minimosAbatidos(r);
  const comMinimo = minimoSem > 0 || minimoCom > 0;
  const passos = [
    [e.conjunta ? 'Salários e pensões brutos dos dois' : 'Salários e pensões brutos', e.salarios],
    ['Menos a dedução específica' + (e.conjunta ? ' de cada um' : '') + ' ({artigos 25.º|cirs25} e {53.º|cirs53})', -e.deducoes],
  ];
  if (comMinimo) passos.push(['Menos o mínimo de existência ({artigo 70.º|cirs70})', -minimoSem]);
  passos.push(['Rendimento coletável sem a venda', e.rcOutros], ['IRS sem a venda', e.impostoSem]);
  if (comMinimo) passos.push(['Com a venda: os salários e as pensões menos a dedução', antesDoMinimo]);
  passos.push([(comMinimo ? 'Mais ' : 'Com a venda: mais ') + METADE + ' da mais-valia ({artigo 43.º, n.º 2|cirs43})', r.tributavel]);
  if (comMinimo) passos.push(['Menos o mínimo de existência com a venda ({artigo 70.º, n.os 4 e 5|cirs70})', -minimoCom]);
  passos.push(['Rendimento coletável com a venda', e.rcCom], ['IRS com a venda', e.impostoCom],
    ['IRS desta venda, a diferença', e.imposto]);
  return passos;
}

/* A frase que diz como se chega a cada IRS dos passos (passosDoImposto):
   as taxas dos escalões e a de solidariedade, e, em conjunto, a metade do
   rendimento vezes dois. Recebe: conjunta — verdadeiro em conjunto.
   Devolve: o texto, com as referências. */
function comoSeContaOImposto(conjunta) {
  return 'Cada IRS paga as taxas dos escalões ({artigo 68.º do Código do IRS|cirs68}) e, acima de ' +
    eurosRedondos(REGRAS.englobamento.solidariedade.reduce((m, s) => Math.min(m, s.acima), Infinity)) +
    ', a taxa adicional de solidariedade ({artigo 68.º-A|cirs68a})' +
    (conjunta ? '; em conjunto, as taxas são as de metade do rendimento, e o imposto multiplica-se por dois ({artigo 69.º|cirs69}).' : '.');
}

/* A conta do simulador a partir dos campos do formulário, em linhas e
   notas, para o guia-vista.js desenhar.
   Recebe: v — {venda, datavenda, vpt, despvenda, origem, dataaquisicao,
   aquisicao, despcompra, obras, parte, declaracao, dono, outros, outros2}, cada um
   já lido (números, a data 'AAAA-MM-DD', o valor da escolha) ou null.
   Devolve: {erro, campo} ou {titulo, linhas, tabela (a estimativa do IRS
   passo a passo, passosDoImposto; só com os salários e as pensões), notas}. */
function calcular(v) {
  // KAN-419: como a conta reparte a mais-valia, em conjunto, pelo mínimo de cada um (lib/simulador-mais-valias.js:daMaisValia)
  const DO_DONO = { tu: 'toda em ti', conjuge: 'toda no cônjuge ou unido de facto',
    dois: 'numa casa dos dois, metade em cada um; se as partes não são iguais, a estimativa pode afastar-se' };
  const heranca = v.origem === 'heranca';
  const r = simularMaisValia({
    valorVenda: v.venda, dataVenda: v.datavenda, vptVenda: v.vpt, despesasVenda: v.despvenda,
    origem: heranca ? 'heranca' : 'compra', dataAquisicao: v.dataaquisicao, valorAquisicao: v.aquisicao,
    despesasCompra: v.despcompra, obras: v.obras, parte: v.parte,
    conjunta: v.declaracao === 'conjunta', dono: v.dono, outros: v.outros, outros2: v.outros2,
  }, REGRAS);
  if (r.erro) return r;
  const anoAq = Number(v.dataaquisicao.slice(0, 4));
  const menos = r.maisValia < 0;
  // a estimativa do IRS passo a passo (passosDoImposto), quando há salários e pensões para a fazer
  let tabela = null;
  const linhas = [
    { rotulo: r.usouVpt ? 'Valor de realização (o valor patrimonial)' : 'Valor de realização (o preço)', valor: r.valorRealizacao, tipo: 'euros' },
    { rotulo: r.corrigido ? 'Valor de aquisição × ' + coeficiente(r.coeficiente) + ', o coeficiente de ' + anoAq
      : 'Valor de aquisição (sem correção)', valor: -r.aquisicaoCorrigida, tipo: 'euros' },
  ];
  if (r.encargos > 0) linhas.push({ rotulo: 'Despesas e obras', valor: -r.encargos, tipo: 'euros' });
  linhas.push({ rotulo: menos ? 'Menos-valia' : 'Mais-valia', valor: r.maisValia, tipo: 'euros' });
  const conjunta = v.declaracao === 'conjunta';
  if (r.parte !== 100) linhas.push({ rotulo: (conjunta ? 'A parte do casal (' : 'A tua parte (') + pct(r.parte) + ')', valor: r.minha, tipo: 'euros' });
  const notas = ['É uma estimativa com as regras de ' + ANO_DAS_VENDAS + ', e não é aconselhamento. Vê {o que a estimativa deixa de ' +
    'fora|#fora}.'];
  // em conjunto, as quotas dos dois vão na mesma declaração (Anexo G, titulares A e B): a parte é a do casal (achado M-1)
  if (conjunta && r.parte < 100) notas.push('Em conjunto, as partes dos dois vão na mesma declaração ({instruções do Anexo G|anexog}), ' +
    'e a conta usa a parte do casal: ' + pct(r.parte) + '. Se o teu cônjuge ou unido de facto também tem uma parte da casa, escreve a ' +
    'soma das duas; uma casa só do casal é 100.');

  if (r.antesDoIrs) {
    linhas.push({ rotulo: 'IRS', tipo: 'texto', valor: 'Não paga: ' + (heranca ? 'herança aberta' : 'casa adquirida') + ' antes de 1989.', destaque: true });
    notas.push('O que se adquiriu antes de 1 de janeiro de 1989 não paga mais-valias ({Decreto-Lei n.º 442-A/88, artigo ' +
      '5.º|dl442a}). Na herança, a data que conta é a do óbito, e não a da compra de quem morreu ({informação vinculativa ' +
      '30430|piv30430}).');
    return { titulo: 'A mais-valia da tua venda de ' + ANO_DAS_VENDAS, linhas, notas };
  }

  if (menos) {
    linhas.push({ rotulo: 'IRS desta venda', valor: 0, tipo: 'euros', destaque: true });
    notas.push('Uma menos-valia não paga IRS. ' + METADE + ' dela, ' + euros(r.reporte) + ', pode abater às mais-valias dos ' +
      'cinco anos seguintes ({artigo 55.º, n.º 1, alínea c), do Código do IRS|cirs55}), se a declarares no ano da venda.');
  } else {
    linhas.push({ rotulo: 'Conta para o IRS (' + METADE + ')', valor: r.tributavel, tipo: 'euros' });
    const eng = r.englobamento;
    linhas.push(eng
      ? { rotulo: 'IRS estimado desta venda', valor: eng.imposto, tipo: 'euros', destaque: true }
      : { rotulo: 'IRS estimado desta venda', tipo: 'texto', destaque: true,
        valor: r.tributavel > 0 ? 'Escreve os teus salários e pensões para o estimar.' : 'Sem mais-valia, não há IRS desta venda.' });
    if (eng) {
      // a estimativa em passos, numa tabela de duas colunas (KAN-203), em vez de uma frase com os números todos
      const passos = passosDoImposto(r);
      tabela = { colunas: ['A conta', 'Valor'], passos: true, legenda: 'O IRS desta venda, passo a passo',
        linhas: passos.map(([rotulo, valor]) => [rotulo, { valor, tipo: 'euros' }]), destaque: passos.length - 1 };
      notas.push(comoSeContaOImposto(eng.conjunta) + ' O IRS desta venda é quanto o teu imposto sobe por causa dela: ' +
        pct(eng.taxa) + ' da tua mais-valia.');
      // o mínimo de existência (art. 70.º), que a conta aplica sem e com a venda (achado M-2): numa venda, ele perde-se
      // os mínimos que a conta abateu de facto, os mesmos da tabela dos passos (minimosAbatidos)
      const abatido = minimosAbatidos(r);
      if (abatido.minimoSem > 0) {
        const comEla = abatido.minimoCom > 0
          ? 'o mínimo abate ' + euros(abatido.minimoCom) + '.'
          : eng.motivoMinimoCom === 'teto'
            ? 'os rendimentos brutos passam ' + TETO_DO_MINIMO + ' por pessoa, e o mínimo deixa de se aplicar ({n.º 4, alínea a), do artigo 70.º|cirs70}).'
            : eng.motivoMinimoCom === 'predominancia'
              ? 'os salários e as pensões deixam de ser a maior parte dos rendimentos, e o mínimo deixa de se aplicar ({n.º 2 do artigo 70.º|cirs70}).'
              : 'o mínimo já não abate nada ({n.º 2 do artigo 70.º|cirs70}).';
        notas.push('Sem a venda, o mínimo de existência abate ' + euros(abatido.minimoSem) + ' ao rendimento ({artigo 70.º do Código do ' +
          'IRS|cirs70}). A mais-valia conta nos rendimentos brutos ({n.º 5, alínea a), do artigo 70.º|cirs70})' +
          (eng.conjunta ? ' de quem é dono, titular a titular (' + (DO_DONO[v.dono] || DO_DONO.dois) + ')' : '') + ' e, com ela, ' + comEla +
          (abatido.minimoCom < abatido.minimoSem ? ' O IRS estimado já conta com isso: o que o mínimo deixa de abater também é custo da venda.'
            : ' O IRS estimado já conta com isso.'));
      }
    }
    if (r.tributavel > 0) notas.push('Se reinvestires o dinheiro da venda noutras casas para arrendar, com a renda até ' + LIMITE_RENDA +
      ' por mês, parte ou toda a mais-valia pode ficar de fora: vê {O reinvestimento|#reinvestimento}.');
  }
  if (r.usouVpt) notas.push('O valor patrimonial é maior do que o preço, e a lei conta-o como valor de realização ({artigo 44.º, ' +
    'n.º 2, do Código do IRS|cirs44}), salvo se provares, num pedido às Finanças pelo procedimento do Código do IRC que o ' +
    '{artigo 44.º, n.os 5 e 6|cirs44} prevê, que o preço foi o real.');
  notas.push(r.corrigido
    ? 'O coeficiente de ' + anoAq + ' para as vendas de ' + ANO_DAS_VENDAS + ' é ' + coeficiente(r.coeficiente) + ' ({' + PORTARIA + '|p457}).'
    : 'Entre a ' + (heranca ? 'herança' : 'compra') + ' e a venda não passaram mais de 24 meses: o valor de aquisição não se corrige ' +
      '({artigo 50.º do Código do IRS|cirs50}).');
  if (heranca) notas.push('Na herança, a data de aquisição é a do óbito, e o valor o do imposto do selo, o valor patrimonial nesse dia ' +
    '(vê {A casa herdada|#heranca}).');
  return { titulo: 'A mais-valia da tua venda de ' + ANO_DAS_VENDAS, linhas, ...(tabela ? { tabela } : {}), notas };
}

// os três exemplos do guia, os mesmos que o testes/simulador-mais-valias.test.js confere
const EX1 = simularMaisValia({ valorVenda: 220000, dataVenda: '2026-06-15', despesasVenda: 6000, origem: 'compra', dataAquisicao: '2005-03-10',
  valorAquisicao: 100000, despesasCompra: 4000, obras: 10000, outros: 30000 }, REGRAS);
const EX2 = simularMaisValia({ valorVenda: 150000, dataVenda: '2026-09-30', despesasVenda: 5000, origem: 'heranca', dataAquisicao: '2012-03-10',
  valorAquisicao: 80000, conjunta: true, outros: 25000, outros2: 20000 }, REGRAS);
const EX3 = simularMaisValia({ valorVenda: 255000, dataVenda: '2026-04-10', despesasVenda: 7000, origem: 'compra', dataAquisicao: '2022-05-20',
  valorAquisicao: 250000, despesasCompra: 12000, outros: 30000 }, REGRAS);

/* A mais-valia de um exemplo em passos (KAN-203: «aparecem 20K que não se
   percebe de onde»): o preço, o valor de aquisição vezes o coeficiente do
   ano, as despesas uma a uma e a soma delas, a mais-valia e o que conta.
   Recebe: r — o resultado de simularMaisValia; op — {preco, aquisicao, ano,
   heranca, despesas: [[valor, 'de que é']]}.
   Devolve: as linhas da tabela, [rotulo, valor em texto]. */
function passosDaMaisValia(r, op) {
  const despesas = op.despesas.map(([v, o]) => eurosRedondos(v) + ' ' + o);
  const lista = despesas.length > 1 ? despesas.slice(0, -1).join(', ') + ' e ' + despesas[despesas.length - 1] : despesas[0];
  const linhas = [
    ['Preço de venda', euros(op.preco)],
    [(op.heranca ? 'Valor patrimonial à data do óbito, ' : 'Valor de aquisição, ') + eurosRedondos(op.aquisicao) + ' × ' +
      coeficiente(r.coeficiente) + ', o coeficiente de ' + op.ano + ' ({' + PORTARIA + '|p457})', eurosComSinal(-r.aquisicaoCorrigida)],
    ['Despesas: ' + lista + ' ({artigo 51.º|cirs51})', eurosComSinal(-r.encargos)],
    [r.maisValia < 0 ? 'Menos-valia' : 'Mais-valia', eurosComSinal(r.maisValia)],
  ];
  if (r.maisValia < 0) linhas.push(['Para abater nos cinco anos seguintes: ' + METADE + ' ({artigo 55.º|cirs55})', euros(r.reporte)]);
  else linhas.push(['Conta para o IRS: ' + METADE + ' ({artigo 43.º, n.º 2|cirs43})', euros(r.tributavel)]);
  return linhas;
}

/* Os blocos de um exemplo passo a passo: o título, a mais-valia em passos
   (passosDaMaisValia) e, com uma mais-valia, o IRS em passos
   (passosDoImposto) e como se conta cada IRS, cada um numa tabela de duas
   colunas (a conta e o valor), que no telemóvel não passa a cartões.
   Recebe: titulo — o título do grupo; r — o resultado; op — o de
   passosDaMaisValia; fim — o parágrafo que fecha o exemplo.
   Devolve: o bloco `grupo`. */
function exemploPassoAPasso(titulo, r, op, fim) {
  const blocos = [{ tabela: { colunas: ['A conta', 'Valor'], passos: true, legenda: 'A mais-valia', linhas: passosDaMaisValia(r, op),
    destaque: 3 } }];
  if (r.englobamento) {
    const passos = passosDoImposto(r);
    blocos.push({ tabela: { colunas: ['A conta', 'Valor'], passos: true, legenda: 'O IRS estimado',
      linhas: passos.map(([rotulo, v]) => [rotulo, eurosComSinal(v)]), destaque: passos.length - 1 } },
    { p: comoSeContaOImposto(r.englobamento.conjunta) });
  }
  blocos.push({ p: fim });
  return { grupo: titulo, blocos };
}

export const GUIA = semQuebrasNosNumeros({
  slug: 'mais-valias-casa-arrendada',
  h1: 'Vender uma casa arrendada: as mais-valias e o IRS',
  descricao: 'Simula o IRS da venda em 2026 de uma casa que esteve arrendada: o coeficiente, as despesas que contam, os 50 % ' +
    'e o reinvestimento que serve.',
  nomeCurto: 'Mais-valias de uma casa arrendada',
  chapeu: 'Guia · IRS do senhorio',
  sub: 'Escreve a venda, a compra ou a herança e as despesas. Vês a mais-valia, a parte que conta para o IRS e o imposto ' +
    'estimado, com as regras de 2026.',
  paraQuem: 'Quem é residente em Portugal e vende em 2026, em nome próprio, uma casa que teve arrendada, comprada ou ' +
    'herdada. Não serve para uma casa de uma empresa, para quem não é residente nem para terrenos para construção.',
  publicado: '2026-12-07',
  revisto: '2026-12-07',
  intro: 'Quando vendes uma casa por mais do que ela te custou, o ganho é uma mais-valia e paga IRS ({artigo 10.º do ' +
    'Código do IRS|cirs10}). Numa casa que esteve arrendada há duas diferenças que pesam: o reinvestimento numa casa para ' +
    'morares não serve, e há outro, desde 2026, para quem compra casas para arrendar. Este guia faz a conta contigo.',
  resposta: 'A mais-valia é o preço de venda menos o valor de aquisição corrigido pelo coeficiente da portaria do ano e ' +
    'menos as despesas da compra, da venda e as obras dos últimos 12 anos ({artigos 50.º|cirs50} e {51.º do Código do ' +
    'IRS|cirs51}). Só ' + METADE + ' dela conta, e soma-se aos teus outros rendimentos, com as taxas dos escalões, de ' +
    pct(ESC[0].taxa) + ' a ' + pct(ESC[ESC.length - 1].taxa) + ' ({artigos 43.º|cirs43} e {68.º|cirs68}). Numa casa ' +
    'arrendada, o reinvestimento da habitação própria não serve, mas desde 2026 pode servir o de casas para arrendar ' +
    '({artigo 10.º, n.º 7|cirs10}).',
  perguntas: [
    { p: 'Como se calculam as mais-valias da venda de uma casa?',
      r: [
        { p: 'Pelas regras do {Código do IRS|cirs10}, por esta ordem:' },
        { info: [
          'O valor de realização é o preço, ou o valor patrimonial se for maior ({artigo 44.º|cirs44}).',
          'O valor de aquisição é o que serviu para calcular o imposto municipal sobre as transmissões (IMT) na compra, ou o imposto do selo na herança ({artigos 45.º|cirs45} e {46.º|cirs46}).',
          'Com mais de 24 meses, o valor de aquisição multiplica-se pelo coeficiente do ano ({artigo 50.º|cirs50}; {' + PORTARIA + '|p457}).',
          'Abatem-se as despesas da compra e da venda e as obras de valorização dos últimos 12 anos ({artigo 51.º|cirs51}).',
          'Da mais-valia, conta ' + METADE + ', somada aos outros rendimentos ({artigo 43.º, n.º 2|cirs43}).',
        ] },
      ] },
    { p: 'Que despesas posso deduzir nas mais-valias?',
      r: 'As necessárias e efetivamente pagas na compra e na venda, e as obras de valorização comprovadas dos últimos 12 anos ' +
        '({artigo 51.º do Código do IRS|cirs51}). A AT aceita a escritura, os registos, o IMT e o imposto do selo, a comissão da ' +
        'imobiliária expressa na escritura e o certificado energético, com o IVA ({informação vinculativa 27810|piv27810}). ' +
        'O distrate da hipoteca não conta ({informação vinculativa 30373|piv30373}).' },
    { p: 'O reinvestimento evita o IRS na venda de uma casa arrendada?',
      r: 'O da habitação própria e permanente, não: pede que a casa vendida tenha sido a tua morada nos 12 meses antes da ' +
        'venda, ou antes da compra da nova casa, se foi primeiro ({artigo 10.º, n.º 5, alínea e), do Código do IRS|cirs10}). Mas nas vendas de 2026 a 2029 há outro: o dinheiro ' +
        'reinvestido noutras casas em Portugal, arrendadas para habitação com a renda até ' + LIMITE_RENDA + ' por mês, deixa ' +
        'a mais-valia fora do IRS, com condições durante cinco anos ({artigo 10.º, n.os 7 e 8|cirs10}; {Decreto-Lei n.º 97/2026, ' +
        'artigo 18.º|dl97a18}). Vê {as condições, e o que declaras no ano da venda e nos três seguintes|#reinvestimento}.' },
    { p: 'Com mais de 65 anos pago mais-valias na venda de uma casa?',
      r: 'Numa casa arrendada, a idade não muda nada. A exclusão de quem tem 65 anos ou é reformado, com o dinheiro aplicado num seguro financeiro ' +
        'do ramo vida, num fundo de pensões aberto, no regime público de capitalização ou num PEPP, só vale para os ganhos da casa ' +
        'onde morava ({artigo 10.º, n.º 10, do Código do IRS|cirs10}, que fala dos ganhos previstos no {n.º 5 do artigo 10.º|cirs10}).' },
    { p: 'Como se calculam as mais-valias de uma casa herdada?',
      r: 'O valor de aquisição é o que serviu, ou serviria, ao imposto do selo da herança ({artigo 45.º do Código do IRS|cirs45}), ' +
        'que é o valor patrimonial à data do óbito ({artigo 13.º do Código do Imposto do Selo|cis13}), e a data é a do óbito ' +
        '({informação vinculativa 30544|piv30544}). O coeficiente é o do ano do óbito, e cada herdeiro declara a sua parte.' },
    { p: 'Há um simulador de mais-valias para a venda de uma casa?',
      r: 'Este. Escreve no {simulador|#simulador} o preço e a data da venda, a compra ou a herança, as despesas e, se quiseres, ' +
        'os teus salários e pensões. Ele aplica o coeficiente da {' + PORTARIA + '|p457}, abate as despesas, conta os ' + METADE +
        ' e estima o imposto com os escalões de ' + ANO_DAS_VENDAS + '.' },
    { p: 'O simulador guarda o que escrevo?',
      r: 'Não. A conta faz-se no servidor quando envias o formulário, e da visita fica só a página, sem os valores. As regras ' +
        'são as do ano, com a fonte de cada uma no fim desta página ({As fontes oficiais|#fontes}).' },
  ],
  partes: [
    { id: 'simulador', titulo: 'O simulador', blocos: [
      { p: 'Os campos com * são precisos para a conta. Os salários e as pensões servem para estimar o imposto. Se a casa é de ' +
        'mais de uma pessoa, escreve os valores da casa inteira e a tua parte: cada dono declara a sua quota ({artigo 22.º, ' +
        'n.º 2, do Código do IRS|cirs22}). Em conjunto, o casal declara as quotas dos dois na mesma declaração ({instruções ' +
        'do Anexo G|anexog}): a parte é a do casal, e uma casa só dos dois é 100. Para o mínimo de existência, a mais-valia ' +
        'conta nos rendimentos brutos de quem é dono, titular a titular ({artigo 70.º, n.os 2 e 5, do Código do IRS|cirs70}; ' +
        'no Anexo G, cada venda leva o seu titular, {instruções do Anexo G, quadro 4|anexog}): por isso, em conjunto, o ' +
        'simulador pergunta de quem é a casa. Numa casa dos dois, conta metade em cada um; se as partes não são iguais, a ' +
        'estimativa pode afastar-se.' },
      { calculadora: true },
    ] },
    { id: 'como-se-calcula', titulo: 'Como se calcula a mais-valia', blocos: [
      { p: 'A mais-valia é a diferença entre o valor de realização e o valor de aquisição ({artigo 10.º, n.º 4, do Código do ' +
        'IRS|cirs10}). A lei diz o que conta em cada um:' },
      { info: [
        'O valor de realização é o preço da venda. Se o valor patrimonial tributário da casa for maior, conta esse ({artigo ' +
          '44.º, n.º 2|cirs44}), salvo se provares que o preço foi o real, num pedido às Finanças (a Autoridade Tributária, AT) pelo procedimento do Código do IRC ' +
          'que o {artigo 44.º, n.os 5 e 6|cirs44} prevê.',
        'O valor de aquisição de uma casa comprada é o que serviu ao IMT ({artigo 46.º, n.º 1|cirs46}): o preço da escritura, ' +
          'ou o valor patrimonial, se foi maior ({artigo 12.º do Código do IMT|cimt12}).',
        'Se passaram mais de 24 meses entre a compra e a venda, o valor de aquisição multiplica-se pelo coeficiente de ' +
          'desvalorização da moeda do ano da compra ({artigo 50.º|cirs50}), aprovado todos os anos por portaria. Para as vendas ' +
          'de ' + ANO_DAS_VENDAS + ' é a {' + PORTARIA + '|p457}.',
        'Ao valor de aquisição somam-se as despesas da compra e da venda e as obras de valorização dos últimos 12 anos ' +
          '({artigo 51.º|cirs51}), sem coeficiente: vê {As despesas que contam|#despesas}.',
        'A data da venda é a da escritura, ou a do contrato-promessa se já entregaste a casa ({artigo 10.º, n.º 3|cirs10}; ' +
          '{instruções do Anexo G|anexog}).',
      ] },
      { p: 'O coeficiente corrige a inflação desde a compra: uma casa comprada em 2005 por 100 000 € conta como ' +
        eurosRedondos(100000 * coefDe(2005)) + ' numa venda de ' + ANO_DAS_VENDAS + '. Os coeficientes da portaria, pelo ano da ' +
        'compra (ou do óbito, na herança):' },
      { tabela: {
        colunas: ['Ano da compra ou do óbito', 'Coeficiente'],
        linhas: linhasDosCoeficientes(),
        legenda: 'Os coeficientes das vendas de ' + ANO_DAS_VENDAS + ' ({' + PORTARIA + '|p457}).',
      } },
      { nota: 'Quando a venda não paga', texto: 'Há três casos em que a mais-valia de uma casa fica fora do IRS:',
        cond: [
          'A casa foi adquirida antes de 1 de janeiro de 1989, quando o {Código do IRS|dl442a} entrou em vigor ({Decreto-Lei n.º ' +
            '442-A/88, artigos 2.º e 5.º|dl442a}). Numa herança conta a data do óbito ({informação vinculativa 30430|piv30430}).',
          'Vendes ao Estado, às regiões autónomas, às entidades públicas empresariais da habitação ou às autarquias, salvo por ' +
            'direito de preferência ({artigo 71.º-A, n.º 7, do Estatuto dos Benefícios Fiscais|ebf71a}). O ganho fica isento, ' +
            'mas conta para a taxa dos teus outros rendimentos ({n.º 8 do artigo 71.º-A|ebf71a}).',
          'Reinvestes nas condições da lei: vê {O reinvestimento|#reinvestimento}.',
        ] },
      { app: { titulo: 'A mais-valia em bruto, à vista', texto: 'No Rendorium, cada casa guarda o valor e a data de aquisição e ' +
        'o valor de mercado. No computador, a Visão geral mostra as possíveis mais-valias das tuas casas: o mercado menos a ' +
        'aquisição, ainda sem o coeficiente nem as despesas. Para a conta do IRS, usa o simulador.' } },
    ] },
    { id: 'despesas', titulo: 'As despesas que contam', blocos: [
      { p: 'Somam-se ao valor de aquisição «os encargos com a valorização dos bens, comprovadamente realizados nos últimos 12 ' +
        'anos, e as despesas necessárias e efetivamente praticadas, inerentes à aquisição e alienação» ({artigo 51.º, n.º 1, ' +
        'alínea a), do Código do IRS|cirs51}). A AT diz quais aceita:' },
      { sim: [
        'A escritura e os registos da compra, o IMT e o imposto do selo ({informação vinculativa 27810|piv27810}).',
        'A comissão da imobiliária, desde que esteja expressa na escritura, e o certificado energético; o IVA dessas despesas ' +
          'também conta ({informação vinculativa 27810|piv27810}).',
        'A licença de utilização e as certidões do registo, se tiverem uma relação inequívoca com a casa vendida ' +
          '({informação vinculativa 28229|piv28229}).',
        'As obras de valorização dos últimos 12 anos, comprovadas e da casa vendida, «seja numa perspetiva de preservação, ' +
          'ou de acrescento» ({informação vinculativa 28229|piv28229}).',
      ] },
      { nao: [
        'O que pagas ao banco para liquidar o empréstimo e o distrate da hipoteca: são do empréstimo, não da venda ' +
          '({informação vinculativa 30373|piv30373}).',
        'As obras com mais de 12 anos ({artigo 51.º, n.º 1, alínea a)|cirs51}).',
      ] },
      { nota: 'Uma obra que já abateste às rendas', texto: 'As obras de conservação de uma casa arrendada abatem às rendas, no ' +
        'Anexo F ({artigo 41.º do Código do IRS|cirs41}). Não encontrámos regra nem informação da AT que diga se a mesma ' +
        'despesa pode contar outra vez na mais-valia. Na dúvida, não a contes duas vezes, e confirma com a AT ou com um ' +
        'contabilista.' },
      { p: 'Guarda as faturas e a escritura: a lei pede despesas comprovadas, e a AT pede a relação com a casa vendida.' },
      { app: { titulo: 'As despesas da compra e as obras, guardadas a tempo', texto: 'No Rendorium, o IMT, o imposto do selo da ' +
        'compra e as obras ficam nos movimentos de cada casa, cada um com a data e a categoria. Quando venderes, o que pagaste ' +
        'está lá, casa a casa.' } },
    ] },
    { id: 'englobamento', titulo: 'Os 50 % e o englobamento', blocos: [
      { p: 'O saldo das mais-valias e das menos-valias de imóveis do ano conta só em ' + METADE + ' ({artigo 43.º, n.º 2, alínea b), ' +
        'do Código do IRS|cirs43}). Ao contrário das rendas, não há uma taxa especial (fixa, fora dos escalões) nem escolha: o artigo das taxas especiais ' +
        'não as inclui ({artigo 72.º, n.º 1|cirs72}), e somam-se aos teus outros rendimentos ({artigo 22.º, n.os 1 e 3|cirs22}).' },
      { info: [
        'O total paga as taxas dos escalões, de ' + pct(ESC[0].taxa) + ' até ' + eurosRedondos(ESC[0].ate) + ' a ' +
          pct(ESC[ESC.length - 1].taxa) + ' acima de ' + eurosRedondos(ESC[ESC.length - 2].ate) + ' ({artigo 68.º|cirs68}), e acima de ' +
          '80 000 € a taxa adicional de solidariedade ({artigo 68.º-A|cirs68a}).',
        'Em conjunto, as taxas são as de metade do rendimento, e o imposto multiplica-se por dois ({artigo 69.º|cirs69}).',
        'O simulador abate aos salários e às pensões de cada pessoa a dedução específica de ' + ANO_DAS_VENDAS + ', ' + DEDUCAO +
          ': 8,54 vezes o indexante dos apoios sociais ({artigos 25.º|cirs25} e {53.º|cirs53}; {Portaria n.º ' +
          '480-A/2025/1|p480a}).',
        'Com salários ou pensões baixos, o mínimo de existência abate ao rendimento ({artigo 70.º, n.º 2|cirs70}), e o ' +
          'simulador aplica-o sem e com a venda. A mais-valia conta nos rendimentos brutos ({n.º 5, alínea a), do artigo 70.º|cirs70}) ' +
          'de quem é dono, titular a titular; em conjunto, o simulador pergunta de quem é a casa, e numa casa dos dois conta ' +
          'metade em cada um. E, ' +
          'acima de ' + TETO_DO_MINIMO + ' de rendimentos brutos por pessoa, o mínimo deixa de se aplicar ({n.º 4, alínea ' +
          'a), do artigo 70.º|cirs70}): quem não pagava IRS sem a venda pode pagar, com ela, mais do que a taxa dos escalões sobre os ' + METADE + '.',
        'Uma menos-valia não paga; ' + METADE + ' dela pode abater às mais-valias dos cinco anos seguintes ({artigo 55.º, n.º 1, ' +
          'alínea c)|cirs55}).',
        'A venda declara-se no Anexo G do IRS do ano seguinte, a declaração dos rendimentos do ano anterior ({artigo 57.º|cirs57}; ' +
          '{instruções do Anexo G|anexog}).',
      ] },
      { nota: 'Dois casos com outras regras', texto: 'A conta do simulador não serve:',
        cond: [
          'Se a casa teve um apoio público não reembolsável de mais de 30 % do valor patrimonial e a vendes antes de 10 anos: ' +
            'o saldo conta por inteiro ({artigo 43.º, n.º 2, alínea a)|cirs43}).',
          'Se não és residente em Portugal: a mais-valia também se engloba, mas a taxa conta os teus rendimentos de fora ' +
            '({artigo 22.º, n.os 3 e 10|cirs22}). Fala com um contabilista.',
        ] },
    ] },
    { id: 'reinvestimento', titulo: 'O reinvestimento numa casa arrendada', blocos: [
      { p: 'O reinvestimento que toda a gente conhece é o da habitação própria e permanente ({artigo 10.º, n.º 5, do Código do ' +
        'IRS|cirs10}): a mais-valia fica de fora se o dinheiro da venda, menos o empréstimo da casa que amortizas, for para ' +
        'outra casa para morares, entre 24 meses antes e 36 meses depois da venda. Mas só vale se a casa vendida foi a tua ' +
        'morada, comprovada pelo domicílio fiscal, nos 12 meses antes da venda, ou antes da compra da nova casa, se a ' +
        'compraste primeiro ({alínea e) do n.º 5 do artigo 10.º|cirs10}). Numa casa que esteve arrendada nesse período, não se aplica.' },
      { cond: [
        'Moraste lá e depois arrendaste: se a arrendaste nos 12 meses antes da venda (ou da compra da nova casa, se foi ' +
          'antes), já não se aplica, salvo as circunstâncias do {n.º 26 do artigo 10.º|cirs10}.',
        'Estava arrendada e depois passaste a morar lá: pode aplicar-se, com o domicílio fiscal na casa nos 12 meses antes da ' +
          'venda e as outras condições do {n.º 5 do artigo 10.º|cirs10}.',
        'Um casamento, uma união de facto, um divórcio ou mais um dependente podem dispensar os 12 meses ({artigo 10.º, ' +
          'n.º 26|cirs10}).',
      ] },
      { p: 'Desde 2026 há outro reinvestimento, que serve a uma casa arrendada. Nas vendas de 2026 a 2029 ({Decreto-Lei n.º ' +
        '97/2026, artigo 18.º, n.º 3|dl97a18}), a mais-valia de uma casa de habitação fica de fora se o dinheiro da venda, ' +
        'menos o empréstimo da casa que amortizas, for para comprar outras casas em Portugal para arrendar para habitação, ' +
        'com a renda até ' + LIMITE_RENDA + ' por mês ({artigo 10.º, n.º 7, do Código do IRS|cirs10}). O limite é 2,5 vezes a ' +
        'retribuição mínima mensal prevista para 2026 ({Decreto-Lei n.º 97/2026, artigo 2.º|dl97a2}), que é de 920 € ' +
        '({Decreto-Lei n.º 139/2025|dl139}), e pode ser atualizado por portaria. As condições:' },
      { cond: [
        'Compras entre 24 meses antes e 36 meses depois da venda, e dizes na declaração do ano da venda quanto queres ' +
          'reinvestir ({artigo 10.º, n.º 7, alíneas b) e c)|cirs10}). As compras que fazes, indica-las nessa declaração ' +
          'e nas dos três anos seguintes ({artigo 57.º, n.º 4, alínea a), do Código do IRS|cirs57}).',
        'Arrendas para habitação nos seis meses seguintes à compra (ou à venda, se for depois), com a renda dentro do limite, ' +
          'durante pelo menos 36 meses nos primeiros cinco anos, e não vendes nem doas a casa nesses cinco anos ({artigo 10.º, ' +
          'n.º 8|cirs10}).',
        'Se falhares uma, a mais-valia paga IRS no ano que a lei fixa para cada caso, com juros compensatórios desde o ano ' +
          'da venda ({artigo 10.º, n.os 9 e 31|cirs10}).',
        'Se reinvestires só uma parte, fica de fora só a parte proporcional do ganho ({artigo 10.º, n.º 12|cirs10}).',
      ] },
      { p: 'O simulador não faz a conta do reinvestimento, que depende do que fazes depois da venda. Antes de vender, confirma ' +
        'as condições com um contabilista.' },
    ] },
    { id: 'mais-de-65', titulo: 'Com 65 anos ou mais', blocos: [
      { p: 'Quem tem 65 anos ou mais, ou está reformado (ou tem o cônjuge ou unido de facto nessa situação), tem uma terceira ' +
        'saída: a mais-valia fica de fora se o dinheiro da venda for aplicado, nos seis meses seguintes, num seguro financeiro ' +
        'do ramo vida, num fundo de pensões aberto, no regime público de capitalização ou num Produto Individual de Poupança ' +
        'Pan-Europeu (PEPP); no seguro e no fundo de pensões, com uma prestação regular durante pelo menos 10 anos, de no ' +
        'máximo 7,5 % do valor investido por ano ({artigo 10.º, n.º 10, do Código do IRS|cirs10}). A lei não fala em PPR: só conta um destes quatro produtos.' },
      { p: 'Numa casa arrendada não serve: o {n.º 10 do artigo 10.º|cirs10} aplica-se aos ganhos previstos no {n.º 5 do artigo 10.º|cirs10}, os da venda da habitação própria ' +
        'e permanente. Para a casa arrendada fica o reinvestimento de cima, em casas para arrendar.' },
    ] },
    { id: 'heranca', titulo: 'A casa herdada', blocos: [
      { p: 'Numa casa herdada, o valor de aquisição é o que serviu ao imposto do selo da herança, ou o que serviria, se não ' +
        'houve imposto ({artigo 45.º, n.º 1, do Código do IRS|cirs45}). O cônjuge ou unido de facto, os descendentes e os ascendentes estão isentos do selo ' +
        '({artigo 6.º, n.º 1, alínea e), do Código do Imposto do Selo|cis6}), mas o valor conta na mesma: o valor patrimonial ' +
        'tributário da casa à data do óbito ({artigo 13.º, n.º 1|cis13}).' },
      { info: [
        'A data de aquisição é a do óbito, e é o ano dele que dá o coeficiente ({informação vinculativa 30544|piv30544}).',
        'Uma herança aberta antes de 1989 não paga mais-valias; uma aberta depois paga, mesmo que quem morreu tenha comprado a ' +
          'casa antes de 1989 ({informação vinculativa 30430|piv30430}).',
        'Cada herdeiro declara a sua quota-parte do ganho ({informação vinculativa 30544|piv30544}).',
        'Vender a casa, todos os herdeiros juntos, paga mais-valias; vender o quinhão da herança, o direito à herança como um ' +
          'todo, não paga ({informação vinculativa 30544|piv30544}).',
      ] },
      { p: 'Uma parte comprada e outra herdada, ou partes herdadas em datas diferentes, têm cada uma a sua data e o seu valor ' +
        '({instruções do Anexo G|anexog}): faz uma conta por parte, com a tua percentagem de cada uma.' },
    ] },
    { id: 'exemplos', titulo: 'Três exemplos, com as contas', blocos: [
      { p: 'Três vendas de ' + ANO_DAS_VENDAS + ' com números redondos, feitas à mão e conferidas com o simulador.' },
      { tabela: {
        colunas: ['O caso', 'A mais-valia', 'O que conta', 'O IRS estimado'],
        linhas: [
          ['Casa comprada em 2005 por 100 000 €, com 4 000 € de IMT, selo e escritura, arrendada, 10 000 € de obras em 2018, ' +
            'vendida por 220 000 € com 6 000 € de comissão. Declaração individual, com 30 000 € de salários.',
          euros(EX1.maisValia),
          METADE + ': ' + euros(EX1.tributavel),
          euros(EX1.englobamento.imposto)],
          ['Casa herdada num óbito de 2012, com o valor patrimonial de 80 000 €, vendida por 150 000 € com 5 000 € de comissão. ' +
            'Em conjunto, com 25 000 € de salários e 20 000 € de pensão.',
          euros(EX2.maisValia),
          METADE + ': ' + euros(EX2.tributavel),
          euros(EX2.englobamento.imposto)],
          ['Casa comprada em maio de 2022 por 250 000 €, com 12 000 € de IMT, selo e escritura, vendida em abril de 2026 por ' +
            '255 000 € com 7 000 € de comissão.',
          eurosComSinal(EX3.maisValia) + ', uma menos-valia',
          'Nada; ' + euros(EX3.reporte) + ' para os cinco anos seguintes',
          '0,00 €'],
        ],
        legenda: 'A mais-valia e o IRS de três vendas de ' + ANO_DAS_VENDAS + '.',
      } },
      { p: 'Cada um, passo a passo, com a origem de cada número:' },
      exemploPassoAPasso('O primeiro: a casa comprada em 2005', EX1,
        { preco: 220000, aquisicao: 100000, ano: 2005, despesas: [[4000, 'de IMT, selo e escritura'], [6000, 'de comissão da venda'],
          [10000, 'de obras em 2018']] },
        'A venda sobe o rendimento do 5.º escalão ao 8.º, de ' + pct(ESC[7].taxa) + ': o IRS é ' + pct(EX1.englobamento.taxa) +
          ' da mais-valia.'),
      exemploPassoAPasso('O segundo: a casa herdada, em conjunto', EX2,
        { preco: 150000, aquisicao: 80000, ano: 2012, heranca: true, despesas: [[5000, 'de comissão da venda']] },
        'Na herança, o valor de aquisição é o valor patrimonial à data do óbito, e o coeficiente é o do ano do óbito ' +
          '({informação vinculativa 30544|piv30544}). Em conjunto, a dedução específica abate-se a cada um: ' +
          euros(EX2.englobamento.deducoes) + ' são duas de ' + DEDUCAO + '.'),
      exemploPassoAPasso('O terceiro: a venda com prejuízo', EX3,
        { preco: 255000, aquisicao: 250000, ano: 2022, despesas: [[12000, 'de IMT, selo e escritura'], [7000, 'de comissão da venda']] },
        'O coeficiente faz de um ganho de 5 000 € no preço uma menos-valia: a casa custou ' + eurosRedondos(EX3.aquisicaoCorrigida) +
          ' em dinheiro de hoje. Uma menos-valia não paga IRS, e ' + METADE + ' dela pode abater às mais-valias dos cinco anos ' +
          'seguintes, se a declarares no ano da venda ({artigo 55.º, n.º 1, alínea c)|cirs55}).'),
    ] },
    { id: 'fora', titulo: 'O que a estimativa deixa de fora', blocos: [
      { p: 'O simulador é uma estimativa para uma venda. O IRS real pode ser outro por isto:' },
      { info: [
        'As deduções à coleta (os filhos, a saúde, a educação, as despesas gerais) não entram ({artigo 78.º do Código do ' +
          'IRS|cirs78}).',
        'O mínimo de existência entra só com os salários e as pensões que escreves e com a mais-valia ({artigo 70.º|cirs70}). ' +
          'Outros rendimentos teus mudam-no, e deixas de o ter com os que pagam taxas liberatórias, em que o imposto fica logo retido ' +
          'na fonte, se não os englobares e se, somados aos dos teus dependentes, passarem 14 vezes o indexante dos apoios ' +
          'sociais por contribuinte (os dependentes não contam para o limite) ({n.º 4, alínea b), do artigo 70.º|cirs70}).',
        'Só entram os salários e as pensões, com a dedução específica mínima. Ficam de fora as rendas que englobes, os outros ' +
          'rendimentos e os descontos para a segurança social acima dessa dedução.',
        'Só entra uma venda. As mais-valias e as menos-valias de imóveis do mesmo ano somam-se antes dos ' + METADE +
          ' ({artigo 43.º, n.º 1|cirs43}).',
        'O reinvestimento, a venda ao Estado e o apoio público não entram (vê {O reinvestimento|#reinvestimento}).',
        'O simulador não sabe se as despesas que escreves estão comprovadas, nem se as obras são dos últimos 12 anos.',
      ] },
    ] },
    { id: 'contabilista', titulo: 'Quando falar com um contabilista', blocos: [
      { p: 'O simulador não é aconselhamento fiscal. Fala com um contabilista certificado, ou confirma com a AT, antes de ' +
        'vender ou de declarar, quando:' },
      { cond: [
        'Pensas reinvestir, sobretudo no reinvestimento em casas para arrendar, que é novo.',
        'A casa foi a tua morada há pouco tempo, ou passou de arrendada a morada.',
        'Há partes compradas e herdadas, várias datas de aquisição ou uma herança por partilhar.',
        'O valor patrimonial é maior do que o preço, ou fizeste obras grandes que também abateste às rendas.',
        'Não és residente em Portugal, ou a casa teve um apoio público.',
      ] },
      { p: 'Para as rendas da casa até à venda, segue o guia «{IRS das rendas|/guias/declarar-rendas}».' },
    ] },
    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'O que este simulador é', paragrafos: [
    'Uma estimativa com as regras do IRS de ' + ANO_DAS_VENDAS + ' e os coeficientes da {' + PORTARIA + '|p457}, lidos da lei a ' +
      dataPorExtenso('2026-12-07') + ', com a fonte de cada regra. Não é aconselhamento: não conhece a tua casa nem a tua ' +
      'declaração inteira.',
    'Quem declara és tu, no Portal das Finanças. Confirma cada valor antes de entregar.',
  ] },
  fecho: { titulo: 'O que a casa te custou, guardado desde o primeiro dia', texto: 'Cria conta no Rendorium e adiciona as tuas ' +
    'casas, com o valor e a data de aquisição, e as despesas de cada uma: quando venderes, o que pagaste está registado. ' +
    'É grátis.' },
  fontes: [
    { id: 'cirs10', nome: 'Diário da República, Código do IRS, artigo 10.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 10.º', 'Mais-valias') },
    { id: 'cirs43', nome: 'Diário da República, Código do IRS, artigo 43.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 43.º', 'Mais-valias') },
    { id: 'cirs44', nome: 'Diário da República, Código do IRS, artigo 44.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 44.º', 'Valor de realização') },
    { id: 'cirs45', nome: 'Diário da República, Código do IRS, artigo 45.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 45.º', 'Valor de aquisição a título gratuito') },
    { id: 'cirs46', nome: 'Diário da República, Código do IRS, artigo 46.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 46.º', 'Valor de aquisição a título oneroso de bens imóveis') },
    { id: 'cirs50', nome: 'Diário da República, Código do IRS, artigo 50.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 50.º', 'Correção monetária') },
    { id: 'cirs51', nome: 'Diário da República, Código do IRS, artigo 51.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 51.º', 'Despesas e encargos') },
    { id: 'cirs55', nome: 'Diário da República, Código do IRS, artigo 55.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 55.º', 'Dedução de perdas') },
    { id: 'cirs22', nome: 'Diário da República, Código do IRS, artigo 22.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 22.º', 'Englobamento') },
    { id: 'cirs72', nome: 'Diário da República, Código do IRS, artigo 72.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 72.º', 'Taxas especiais') },
    { id: 'cirs68', nome: 'Diário da República, Código do IRS, artigo 68.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 68.º', 'Taxas gerais') },
    { id: 'cirs68a', nome: 'Diário da República, Código do IRS, artigo 68.º-A, versão consolidada', url: noArtigo(CIRS, 'Artigo 68.º-A', 'Taxa adicional de solidariedade') },
    // o documento consolidado mostra primeiro o texto de 2014 do artigo, com o mesmo título e a mesma epígrafe: a ligação abre no texto em vigor
    { id: 'cirs69', nome: 'Diário da República, Código do IRS, artigo 69.º, versão consolidada', url: CIRS + '#:~:text=' + noFragmento('nos casos em que haja opção pela tributação conjunta as taxas aplicáveis são as correspondentes ao rendimento coletável dividido por dois') },
    { id: 'cirs25', nome: 'Diário da República, Código do IRS, artigo 25.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 25.º', 'Rendimentos do trabalho dependente: deduções') },
    { id: 'cirs53', nome: 'Diário da República, Código do IRS, artigo 53.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 53.º', 'Pensões') },
    { id: 'cc1724', nome: 'Diário da República, Código Civil, artigo 1724.º: os bens que fazem parte da comunhão, versão consolidada', url: noArtigo(CC, 'Artigo 1724.º', '(Bens integrados na comunhão)') },
    { id: 'cirs57', nome: 'Diário da República, Código do IRS, artigo 57.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 57.º', 'Declaração de rendimentos') },
    { id: 'cirs70', nome: 'Diário da República, Código do IRS, artigo 70.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 70.º', 'Mínimo de existência') },
    { id: 'cirs78', nome: 'Diário da República, Código do IRS, artigo 78.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 78.º', 'Deduções à coleta') },
    { id: 'cirs41', nome: 'Diário da República, Código do IRS, artigo 41.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 41.º', 'Deduções') },
    { id: 'p457', nome: 'Diário da República, Portaria n.º 457/2026/1, de 15 de outubro: os coeficientes das vendas de 2026', url: PORTARIA_COEFICIENTES.url },
    { id: 'dl442a', nome: 'Diário da República, Decreto-Lei n.º 442-A/88, de 30 de novembro: o regime transitório das mais-valias', url: DR + 'detalhe/decreto-lei/442-a-1988-518992' },
    { id: 'cimt12', nome: 'Diário da República, Código do IMT, artigo 12.º, versão consolidada', url: noArtigo(CIMT, 'Artigo 12.º', 'Valor tributável') },
    { id: 'cis6', nome: 'Diário da República, Código do Imposto do Selo, artigo 6.º, versão consolidada', url: noArtigo(CIS, 'Artigo 6.º', 'Isenções subjectivas') },
    { id: 'cis13', nome: 'Diário da República, Código do Imposto do Selo, artigo 13.º, versão consolidada', url: noArtigo(CIS, 'Artigo 13.º', 'Valor tributável dos bens imóveis') },
    { id: 'ebf71a', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 71.º-A, versão consolidada', url: noArtigo(EBF, 'Artigo 71.º-A', 'Incentivos ao arrendamento habitacional a custos acessíveis e à venda de imóveis ao Estado') },
    { id: 'dl97a2', nome: 'Diário da República, Decreto-Lei n.º 97/2026, de 20 de maio, artigo 2.º, versão consolidada', url: noArtigo(DL97, 'Artigo 2.º', 'Âmbito de aplicação') },
    { id: 'dl97a18', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 18.º: a produção de efeitos, versão consolidada', url: noArtigo(DL97, 'Artigo 18.º', 'Produção de efeitos') },
    { id: 'dl139', nome: 'Diário da República, Decreto-Lei n.º 139/2025, de 29 de dezembro: a retribuição mínima de 2026', url: DR + 'detalhe/decreto-lei/139-2025-992879809' },
    { id: 'p480a', nome: 'Diário da República, Portaria n.º 480-A/2025/1, de 30 de dezembro: o indexante dos apoios sociais de 2026', url: DR + 'detalhe/portaria/480-a-2025-993056222' },
    { id: 'anexog', nome: 'AT, instruções de preenchimento do Anexo G da declaração Modelo 3 do IRS', url: 'https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/modelos_formularios/irs/Documents/Mod_3_anexo_G.pdf' },
    { id: 'piv27810', nome: 'AT, informação vinculativa 27810, de 12 de fevereiro de 2025: as despesas da compra e da venda', url: PIV + '27810.pdf' },
    { id: 'piv28229', nome: 'AT, informação vinculativa 28229, de 27 de novembro de 2026: as despesas e as obras de valorização', url: AT_DOC + 'informacoes_vinculativas/CIRS/PIV_28229.pdf' },
    { id: 'piv30373', nome: 'AT, informação vinculativa 30373, de 20 de julho de 2026: o distrate da hipoteca', url: PIV + '30373.pdf' },
    { id: 'piv30430', nome: 'AT, informação vinculativa 30430, de 7 de maio de 2026: a herança e os imóveis anteriores a 1989', url: PIV + '30430.pdf' },
    { id: 'piv30544', nome: 'AT, informação vinculativa 30544, de 25 de junho de 2026: a venda de uma casa de uma herança indivisa', url: PIV + '30544.pdf' },
  ],
  calculadora: {
    titulo: 'Simula a mais-valia da tua venda de ' + ANO_DAS_VENDAS,
    botao: 'Simular',
    metodo: 'post',
    campos: [
      { nome: 'venda', grupo: 'A venda', rotulo: 'Preço de venda', tipo: 'euros', exemplo: 'Ex: 220 000,00',
        ajuda: 'O da escritura, da casa inteira.' },
      { nome: 'datavenda', grupo: 'A venda', rotulo: 'Data da venda', tipo: 'data', exemplo: 'Ex: 15/06/2026',
        ajuda: 'A da escritura, em ' + ANO_DAS_VENDAS + '; se entregaste a casa antes, por contrato-promessa, a dessa entrega.' },
      { nome: 'vpt', grupo: 'A venda', rotulo: 'Valor patrimonial tributário da casa', tipo: 'euros', exemplo: 'Ex: 95 000,00',
        opcional: true, ajuda: 'O da caderneta predial à data da venda. Se for maior do que o preço, conta ele.' },
      { nome: 'despvenda', grupo: 'A venda', rotulo: 'Despesas da venda', tipo: 'euros', exemplo: 'Ex: 6 000,00', opcional: true,
        ajuda: 'A comissão da imobiliária expressa na escritura e o certificado energético, com o IVA.' },
      { nome: 'origem', grupo: 'A compra ou a herança', rotulo: 'Como ficaste com a casa', tipo: 'escolha', omissao: 'compra', opcoes: [
        { valor: 'compra', rotulo: 'Comprei a casa' },
        { valor: 'heranca', rotulo: 'Herdei a casa' },
      ] },
      { nome: 'dataaquisicao', grupo: 'A compra ou a herança', rotulo: 'Data da compra ou do óbito', tipo: 'data', exemplo: 'Ex: 10/03/2005',
        ajuda: 'Na compra, a da escritura. Na herança, a do óbito.' },
      { nome: 'aquisicao', grupo: 'A compra ou a herança', rotulo: 'Valor de aquisição', tipo: 'euros', exemplo: 'Ex: 100 000,00',
        ajuda: 'Na compra, o valor da casa que serviu para calcular o imposto municipal sobre as transmissões (IMT), e não o imposto que pagaste: o preço da ' +
          'escritura ou o valor patrimonial, se foi maior. Na herança, o valor ' +
          'patrimonial à data do óbito.' },
      { nome: 'despcompra', grupo: 'A compra ou a herança', rotulo: 'Despesas da compra', tipo: 'euros', exemplo: 'Ex: 4 000,00',
        opcional: true, ajuda: 'O IMT, o imposto do selo, a escritura e os registos.' },
      { nome: 'obras', grupo: 'A compra ou a herança', rotulo: 'Obras de valorização dos últimos 12 anos', tipo: 'euros',
        exemplo: 'Ex: 10 000,00', opcional: true, ajuda: 'Só as comprovadas. Vê {as despesas que contam|#despesas}.' },
      { nome: 'parte', grupo: 'A compra ou a herança', rotulo: 'A tua parte da casa (em conjunto, a do casal), em %', tipo: 'inteiro',
        min: 1, max: 100, exemplo: 'Ex: 50', opcional: true, ajuda: 'Em branco: a casa toda. Em conjunto, a soma das partes dos ' +
          'dois: uma casa só do casal é 100.' },
      { nome: 'declaracao', grupo: 'O teu IRS', rotulo: 'Entregas o IRS', tipo: 'escolha', omissao: 'sozinho', opcoes: [
        { valor: 'sozinho', rotulo: 'Individualmente' },
        { valor: 'conjunta', rotulo: 'Em conjunto, com o cônjuge ou unido de facto' },
      ] },
      // KAN-419 (2026-12-19): em conjunto, a mais-valia conta nos rendimentos brutos de quem é dono, para o mínimo de
      // existência (art. 70.º n.os 2 e 5 a)); opcional, e sem ele (um formulário antigo, um POST sem o campo) é dos dois
      { nome: 'dono', grupo: 'O teu IRS', rotulo: 'Em conjunto, de quem é a casa', tipo: 'escolha', omissao: 'dois', opcional: true,
        opcoes: [
          { valor: 'dois', rotulo: 'Dos dois' },
          { valor: 'tu', rotulo: 'Só minha' },
          { valor: 'conjuge', rotulo: 'Só do cônjuge ou unido de facto' },
        ],
        // a correção do verificador (2026-12-19): na comunhão, a escritura com um só nome não faz a casa só de um
        ajuda: 'Só em conjunto. Conta para o mínimo de existência de cada um. Num casamento com comunhão de bens, uma casa ' +
          'comprada depois do casamento é, na regra, dos dois, mesmo com um só nome na escritura ({artigo 1724.º, alínea ' +
          'b), do Código Civil|cc1724}).' },
      { nome: 'outros', grupo: 'O teu IRS', rotulo: 'Os teus salários e pensões de ' + ANO_DAS_VENDAS + ', brutos', tipo: 'euros',
        exemplo: 'Ex: 30 000,00', opcional: true, ajuda: 'O total do ano antes dos descontos, com os subsídios. Em branco: sem a ' +
          'estimativa do imposto.' },
      { nome: 'outros2', grupo: 'O teu IRS', rotulo: 'Os do cônjuge ou unido de facto, brutos', tipo: 'euros',
        exemplo: 'Ex: 20 000,00', opcional: true, ajuda: 'Só em conjunto. Escreve 0 se não tem.' },
    ],
    calcular,
  },
});
