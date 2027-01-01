/* A conta do simulador das mais-valias de uma casa vendida em 2026 (KAN-203), sem HTML.
   ---------------------------------------
   Uma função pura (simularMaisValia) recebe o que a pessoa escreveu e as
   regras do IRS do ano (lidas do web/app/irs-2026.js por lib/irs-regras.js,
   nunca copiadas) e devolve, em números, a mais-valia e o IRS que ela pode
   custar, pela ordem do Código do IRS:
   - o valor de realização é o preço; o valor patrimonial tributário, se for
     maior, prevalece (art. 44.º n.º 2), salvo prova do contrário (n.º 5);
   - o valor de aquisição é o que serviu ao IMT da compra (art. 46.º n.º 1)
     ou, numa casa herdada, o do imposto do selo, que é o valor patrimonial à
     data do óbito (art. 45.º n.º 1; Código do Imposto do Selo, art. 13.º
     n.º 1); a data de aquisição de uma herança é a do óbito (AT, informações
     vinculativas 30544 e 30430, pela Circular n.º 21/92);
   - o valor de aquisição corrige-se pelo coeficiente da portaria do ano da
     venda quando passaram mais de 24 meses (art. 50.º n.º 1;
     lib/coeficientes-mais-valias.js, a Portaria n.º 457/2026/1);
   - ao valor de aquisição somam-se as despesas da compra e da venda e as
     obras de valorização dos últimos 12 anos (art. 51.º n.º 1 a));
   - a mais-valia (ou a menos-valia) de uma casa conta em 50 % (art. 43.º
     n.º 2 b)); uma menos-valia não paga, e os 50 % dela reportam-se aos
     cinco anos seguintes (art. 55.º n.º 1 c));
   - uma casa adquirida antes de 1 de janeiro de 1989 não paga (Decreto-Lei
     n.º 442-A/88, art. 5.º n.º 1, e art. 2.º: o Código entrou em vigor
     nesse dia; AT, informação vinculativa 30430, ponto 1);
   - os 50 % englobam-se com os outros rendimentos (art. 22.º n.os 1 e 3; o
     art. 72.º já não tem taxa especial para elas): a estimativa do imposto
     soma-os ao rendimento coletável dos salários e das pensões e conta a
     coleta com e sem eles, com a mesma conta do simulador do IRS das rendas
     (lib/simulador-irs.js: coletaPelosEscaloes, deducaoEspecifica), a mesma
     dedução específica, os escalões do art. 68.º, a solidariedade do art.
     68.º-A e o quociente conjugal do art. 69.º;
   - em conjunto, o casal declara as quotas dos dois na mesma declaração (as
     instruções do Anexo G, quadro 4: o titular «B = Sujeito Passivo B (no
     caso de sujeitos passivos casados ou unidos de facto que optem pela
     tributação conjunta dos seus rendimentos)»): a parte que entra é a do
     casal, a soma das quotas dos dois (verificação do KAN-203, achado M-1);
   - o mínimo de existência (art. 70.º) entra nas duas coletas, como a lei o
     faz (achado M-2): é um abatimento ao rendimento coletável de cada
     titular com os rendimentos brutos predominantemente de salários ou de
     pensões (n.os 2 e 3); a mais-valia conta nos rendimentos brutos (n.º 5
     a): «o saldo apurado entre as mais e as menos-valias, quando
     positivo», o saldo do art. 43.º n.º 1, por inteiro: os 50 % do n.º 2
     dizem só como o saldo «é considerado» na tributação); e, acima de 2,2 ×
     14 × IAS de rendimentos brutos por sujeito passivo, não há abatimento
     para nenhum (n.º 4 a)). Quem, sem a venda, não pagava IRS pelo mínimo
     perde-o com ela: o IRS da venda é a coleta com a venda (sem o mínimo,
     ou com o que dele resta) menos a coleta sem ela (com o mínimo). Em
     conjunto, o mínimo conta-se titular a titular (n.º 2), e a mais-valia
     entra nos rendimentos brutos de quem é dono (n.º 5 a); o Anexo G pede o
     titular de cada venda, no quadro 4): numa casa só de um, toda nele;
     numa casa dos dois, em metades, porque a conta não sabe a quota de cada
     um (KAN-419). O n.º 4 b) (os rendimentos tributados a taxas
     liberatórias) não entra: a conta não os conhece.
   O reinvestimento (art. 10.º n.os 5, 7 e 10) não entra na conta: depende do
   que se faz depois da venda, e o guia explica-o. A venda ao Estado e às
   autarquias (EBF, art. 71.º-A n.º 7) também não. Fica aqui, e não no guia,
   para o servidor MCP a poder chamar. */

// @ts-check
/* O que entra na conta, para o tsc conferir (tsconfig.tipos.json). */
/** @typedef {{valorVenda:number, dataVenda?:string|null, vptVenda?:any, despesasVenda?:number|null, origem?:string,
  dataAquisicao?:string|null, valorAquisicao:number, despesasCompra?:number|null, obras?:number|null, parte?:number|null,
  conjunta?:boolean, dono?:string|null, outros?:number|null, outros2?:number|null}} DadosDaVenda */
/** @typedef {{salarios:number, outros:number}} Titular */

import { aoCentimo, coletaPelosEscaloes, deducaoEspecifica, referenciaDoMinimo, tetoDoMinimo, LIMITE_DESPESAS_GERAIS_EUROS,
  MINIMO_TETO_DO_AGREGADO_EM_IAS } from './simulador-irs.js';
import { ANO_DAS_VENDAS, coeficienteDoAno } from './coeficientes-mais-valias.js';

// a parte da mais-valia (ou da menos-valia) de um imóvel que conta (CIRS art. 43.º n.º 2 b))
export const PARTE_QUE_CONTA = 0.5;
// o dia em que o Código do IRS entrou em vigor (DL 442-A/88, art. 2.º): o que se adquiriu antes não paga (art. 5.º)
export const INICIO_DO_IRS = '1989-01-01';
// os meses a partir dos quais o valor de aquisição se corrige (CIRS art. 50.º n.º 1: «mais de 24 meses»)
export const MESES_DA_CORRECAO = 24;
// os anos das obras de valorização que contam (CIRS art. 51.º n.º 1 a): «nos últimos 12 anos»)
export const ANOS_DAS_OBRAS = 12;
// os anos seguintes para onde se reporta a menos-valia (CIRS art. 55.º n.º 1 c))
export const ANOS_DO_REPORTE = 5;

/** @param {string} iso @param {number} meses @returns {string} */
/* Uma data a n meses de outra, no calendário (o dia que não existe passa ao
   seguinte, como o Date: 29 de fevereiro mais 24 meses é 1 de março).
   Recebe: iso — 'AAAA-MM-DD'; meses — inteiro. Devolve: 'AAAA-MM-DD'. */
export function somaMeses(iso, meses) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 + meses, d)).toISOString().slice(0, 10);
}

/** @param {string} aquisicao @param {string} venda @returns {boolean} */
/* Passaram mais de 24 meses entre a aquisição e a venda? (CIRS art. 50.º
   n.º 1). A venda no próprio dia dos 24 meses ainda não passou.
   Recebe: aquisicao, venda — 'AAAA-MM-DD'. Devolve: verdadeiro ou falso. */
export function passouDos24Meses(aquisicao, venda) {
  return venda > somaMeses(aquisicao, MESES_DA_CORRECAO);
}

/** @param {RegrasIrs} regras @returns {number} */
/* Os rendimentos brutos por sujeito passivo acima dos quais o mínimo de
   existência não se aplica a nenhum titular (CIRS art. 70.º n.º 4 a): «2,2 x
   14 x IAS multiplicado pelo número de sujeitos passivos»). Em 2026, com o
   IAS de 537,13 € (Portaria n.º 480-A/2025/1), 16 543,60 €.
   Recebe: regras — as do ano. Devolve: o valor, ao cêntimo. */
export function tetoDoAgregadoDoMinimo(regras) {
  return aoCentimo(MINIMO_TETO_DO_AGREGADO_EM_IAS * Number(regras.ias));
}

/** @param {number} brutos @param {number} deducoes @param {RegrasIrs} regras @returns {number} */
/* O abatimento do mínimo de existência de um titular (CIRS art. 70.º n.º 2,
   alíneas a) a d), com o L do n.º 3 de lib/simulador-irs.js:tetoDoMinimo,
   a leitura que liga as alíneas sem salto): a taxa do 1.º escalão entra em
   decimal (12,2 % = 0,122), e o «Limite despesas gerais/Taxa 1.º escalão»
   é 250 € / 0,122. Sem salto entre as alíneas: no valor de referência a a)
   e a b) dão o mesmo, e em L a b) e a c) também (a um cêntimo).
   Recebe: brutos — os rendimentos brutos do titular (n.º 5 a), com a
   mais-valia, se a houver); deducoes — as deduções específicas dele (n.º 5
   b): a dos salários e das pensões); regras — as do ano.
   Devolve: o abatimento, ao cêntimo (de 0 a brutos − deduções, alínea d)). */
export function abatimentoDoMinimo(brutos, deducoes, regras) {
  const ref = referenciaDoMinimo(regras);
  const { L } = tetoDoMinimo(regras);
  const e1 = regras.englobamento.escaloes[0];
  const despesasGerais = LIMITE_DESPESAS_GERAIS_EUROS / (Number(e1.taxa) / 100);
  let a;
  if (brutos <= ref) a = ref - (deducoes + despesasGerais); // alínea a)
  else if (brutos <= L) a = ref - 2.6 * (brutos - ref) - (deducoes + despesasGerais); // alínea b)
  else a = L - Number(e1.ate) - 1.35 * (brutos - L) - deducoes; // alínea c)
  return aoCentimo(Math.max(0, Math.min(a, brutos - deducoes))); // alínea d)
}

/** @param {Titular[]} titulares @param {RegrasIrs} regras @returns {{abatimento:number, porTitular:number[], motivo:string}} */
/* O mínimo de existência de uma declaração, titular a titular (CIRS art.
   70.º): só para quem tem os rendimentos brutos predominantemente de
   salários ou de pensões (n.º 2: mais de metade), e para nenhum quando a
   soma dos rendimentos brutos de todos passa o teto do n.º 4 a).
   Recebe: titulares — [{salarios, outros}] (os salários e as pensões
   brutos de cada um e os outros rendimentos brutos dele, aqui a parte da
   mais-valia); regras — as do ano.
   Devolve: {abatimento (a soma), porTitular, motivo: 'aplica' | 'teto'
   (n.º 4 a)) | 'predominancia' (n.º 2) | 'nenhum' (a fórmula dá zero)}. */
export function minimoDeExistencia(titulares, regras) {
  const brutos = titulares.map((t) => Math.max(0, t.salarios || 0) + Math.max(0, t.outros || 0));
  const soma = brutos.reduce((s, b) => s + b, 0);
  if (soma > tetoDoAgregadoDoMinimo(regras) * titulares.length) {
    return { abatimento: 0, porTitular: titulares.map(() => 0), motivo: 'teto' };
  }
  const ded = deducaoEspecifica(regras);
  let semPredominancia = false;
  const porTitular = titulares.map((t, i) => {
    const salarios = Math.max(0, t.salarios || 0);
    if (!(salarios > 0)) return 0;
    if (!(salarios > brutos[i] / 2)) { semPredominancia = true; return 0; }
    return abatimentoDoMinimo(brutos[i], Math.min(ded, salarios), regras);
  });
  const abatimento = aoCentimo(porTitular.reduce((s, a) => s + a, 0));
  return { abatimento, porTitular, motivo: abatimento > 0 ? 'aplica' : semPredominancia ? 'predominancia' : 'nenhum' };
}

/** @param {number} minha @param {number} titulares @param {string|null} [dono] @returns {number[]} */
/* A mais-valia nos rendimentos brutos de cada titular, para o mínimo de
   existência (art. 70.º n.os 2 e 5 a)): toda no único titular; em conjunto,
   toda no dono de uma casa só dele, ou em metades numa casa dos dois.
   Recebe: minha — a mais-valia (a do casal, em conjunto); titulares — 1 ou
   2; dono — 'tu', 'conjuge' ou outra coisa (dos dois).
   Devolve: [a do primeiro, a do segundo] (ou [a do único]). */
export function daMaisValia(minha, titulares, dono) {
  if (titulares < 2) return [minha];
  if (dono === 'tu') return [minha, 0];
  if (dono === 'conjuge') return [0, minha];
  return [minha / 2, minha / 2];
}

/** @param {DadosDaVenda} e @param {RegrasIrs} regras */
/* O simulador: a mais-valia de uma casa vendida em 2026 e o IRS estimado.
   Recebe: e — {valorVenda, dataVenda 'AAAA-MM-DD', vptVenda (ou null),
   despesasVenda (ou null), origem 'compra'|'heranca', dataAquisicao,
   valorAquisicao, despesasCompra (ou null), obras (ou null), parte (a tua
   parte da casa, em %, ou null: 100; em conjunto, a do casal, a soma das
   quotas dos dois), conjunta, dono (em conjunto, de quem é a casa: 'dois'
   ou null, dos dois, a mais-valia em metades; 'tu', só tua; 'conjuge', só do
   cônjuge ou unido de facto; KAN-419), outros (salários e pensões brutos
   do ano, teus; null: sem estimativa do imposto), outros2 (os do cônjuge,
   em conjunto)}; regras — as do ano (lib/irs-regras.js).
   Devolve: {erro, campo} quando os dados não fecham; senão {ano,
   antesDoIrs, valorRealizacao, usouVpt, coeficiente, corrigido,
   aquisicaoCorrigida, encargos, maisValia (a da casa inteira), parte,
   minha (a tua parte; em conjunto, a do casal), tributavel (os 50 % de uma
   mais-valia; 0 numa menos-valia), reporte (os 50 % de uma menos-valia, 0
   sem ela), englobamento ({deducao (a de uma pessoa), salarios (os
   salários e as pensões brutos, somados), deducoes (as deduções
   específicas que se abateram, somadas: salarios − deducoes é o rendimento
   dos salários e das pensões, antes do mínimo; KAN-203, para o guia mostrar
   a conta passo a passo), rcOutros, rcCom (os rendimentos
   coletáveis sem e com a venda, já sem o mínimo de existência), minimoSem,
   minimoCom (o abatimento do mínimo sem e com a venda), motivoMinimoCom
   (minimoDeExistencia), impostoSem, impostoCom, imposto, taxa, conjunta},
   ou null)} — os euros ao cêntimo. */
export function simularMaisValia(e, regras) {
  const ano = ANO_DAS_VENDAS;
  if (!(e.valorVenda > 0)) return { erro: 'Escreve o preço de venda, maior do que zero.', campo: 'venda' };
  if (!e.dataVenda) return { erro: 'Escreve a data da venda.', campo: 'datavenda' };
  if (Number(e.dataVenda.slice(0, 4)) !== ano) {
    return { erro: 'O simulador conta as vendas de ' + ano + ', com os coeficientes desse ano. Escreve uma data de ' + ano + '.', campo: 'datavenda' };
  }
  if (!e.dataAquisicao) return { erro: e.origem === 'heranca' ? 'Escreve a data do óbito.' : 'Escreve a data da compra.', campo: 'dataaquisicao' };
  if (e.dataAquisicao > e.dataVenda) {
    return { erro: 'A data ' + (e.origem === 'heranca' ? 'do óbito' : 'da compra') + ' tem de ser anterior à da venda.', campo: 'dataaquisicao' };
  }
  if (!(e.valorAquisicao > 0)) return { erro: 'Escreve o valor de aquisição, maior do que zero.', campo: 'aquisicao' };
  if (e.conjunta && e.outros != null && e.outros2 == null) {
    return { erro: 'Em conjunto, escreve também os salários e as pensões do cônjuge ou unido de facto (0 se não tem).', campo: 'outros2' };
  }
  const parte = e.parte == null ? 100 : Number(e.parte);
  const antesDoIrs = e.dataAquisicao < INICIO_DO_IRS;

  // o valor de realização: o preço, ou o valor patrimonial se for maior (art. 44.º n.º 2)
  const usouVpt = e.vptVenda != null && e.vptVenda > e.valorVenda;
  const valorRealizacao = aoCentimo(usouVpt ? e.vptVenda : e.valorVenda);
  // o valor de aquisição corrigido pelo coeficiente do ano, só com mais de 24 meses (art. 50.º n.º 1)
  const corrigido = passouDos24Meses(e.dataAquisicao, e.dataVenda);
  const coeficiente = corrigido ? coeficienteDoAno(Number(e.dataAquisicao.slice(0, 4))) || 1 : 1;
  const aquisicaoCorrigida = aoCentimo(e.valorAquisicao * coeficiente);
  // as despesas e os encargos (art. 51.º n.º 1 a)): somam-se ao valor de aquisição, sem coeficiente
  const encargos = aoCentimo(['despesasCompra', 'despesasVenda', 'obras'].reduce((s, k) => s + Math.max(0, Number(e[k]) || 0), 0));
  const maisValia = aoCentimo(valorRealizacao - aquisicaoCorrigida - encargos);
  const minha = aoCentimo(maisValia * parte / 100);
  const base = { ano, antesDoIrs, valorRealizacao, usouVpt, coeficiente, corrigido, aquisicaoCorrigida, encargos, maisValia, parte, minha };
  if (antesDoIrs) return { ...base, tributavel: 0, reporte: 0, englobamento: null };

  const tributavel = minha > 0 ? aoCentimo(minha * PARTE_QUE_CONTA) : 0;
  const reporte = minha < 0 ? aoCentimo(-minha * PARTE_QUE_CONTA) : 0;

  // a estimativa do imposto: quanto a coleta sobe com os 50 % somados aos salários e às pensões,
  // cada coleta com o mínimo de existência que lhe cabe (art. 70.º)
  let /** @type {any} */englobamento = null;
  if (e.outros != null && tributavel > 0) {
    const ded = deducaoEspecifica(regras);
    const salarios = e.conjunta ? [e.outros, e.outros2 || 0] : [e.outros];
    const brutos = aoCentimo(salarios.reduce((s, a) => s + Math.max(0, a), 0));
    const rcSalarios = aoCentimo(salarios.reduce((s, a) => s + Math.max(0, a - ded), 0));
    // sem a venda, só os salários e as pensões; com ela, a mais-valia por inteiro nos rendimentos
    // brutos (n.º 5 a)) de quem é dono: em conjunto, toda no titular de uma casa só dele, ou em
    // metades numa casa dos dois (KAN-419)
    const minSem = minimoDeExistencia(salarios.map((s) => ({ salarios: s, outros: 0 })), regras);
    const minCom = minimoDeExistencia(salarios.map((s, i) => ({ salarios: s, outros: daMaisValia(minha, salarios.length, e.dono)[i] })), regras);
    const rcOutros = aoCentimo(Math.max(0, rcSalarios - minSem.abatimento));
    const rcCom = aoCentimo(Math.max(0, rcSalarios + tributavel - minCom.abatimento));
    const impostoSem = aoCentimo(coletaPelosEscaloes(rcOutros, !!e.conjunta, regras));
    const impostoCom = aoCentimo(coletaPelosEscaloes(rcCom, !!e.conjunta, regras));
    const imposto = aoCentimo(impostoCom - impostoSem);
    englobamento = { deducao: ded, salarios: brutos, deducoes: aoCentimo(brutos - rcSalarios), rcOutros, rcCom,
      minimoSem: minSem.abatimento, minimoCom: minCom.abatimento,
      motivoMinimoCom: minCom.motivo, impostoSem, impostoCom, imposto, conjunta: !!e.conjunta,
      taxa: minha > 0 ? aoCentimo(imposto / minha * 100) : 0 };
  }
  return { ...base, tributavel, reporte, englobamento };
}
