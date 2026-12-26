/* O guia «Simulador do IRS das rendas», em público (/guias/simulador-irs-rendas, KAN-197).
   ---------------------------------------
   Um senhorio que pesquisa «simulador irs com rendas», «simulador
   englobamento», «simulador rendimentos prediais» ou «renda moderada
   simulador» chega aqui (estudo SEO de 2026-12-02, ../Rendorium-guias-seo.md,
   proposta 1: nenhum concorrente tem um). O guia é o simulador primeiro: a
   pessoa escreve a renda, as despesas, o contrato e os salários e pensões, e
   vê o IRS das rendas de 2026 em cada opção, lado a lado, em euros, e qual
   compensa; depois, como se lê o resultado, cada opção explicada, três
   exemplos com as contas feitas, o que a estimativa deixa de fora e quando
   falar com um contabilista — e as fontes oficiais no fim.

   A conta é do servidor, sem JavaScript (o formulário POST da calculadora do
   guia-vista.js), e vive numa função pura (lib/simulador-irs.js:
   simularIrsDasRendas) com as regras lidas do web/app/irs-2026.js (lib/
   irs-regras.js), as mesmas da app: nada de taxas nem escalões copiados
   aqui. As taxas e os limites que o texto diz saem das regras: 25 % e 28 %,
   os 10 % e os 2 300 € da renda moderada, as taxas pela duração (15 % e as
   renovações até 5 %, 10 % e 5 %), os escalões de 12,2 % a 48 %, a
   solidariedade (2,5 % acima de 80 000 €, 5 % acima de 250 000 €), a dedução
   específica e o mínimo de existência; o testes/simulador-irs-rendas.test.js
   confere-o. Ficam escritos à mão só os números que não são regras do ano:
   os 920 € da retribuição mínima (DL 139/2025, que o irs-2026.js não tem),
   o exemplo do OC 20268/2024 (13 %, à letra do ofício), os 30 % dos Açores
   (DLR 2/99/A, art. 4.º, como a app os diz em fisco.js) e a tabela dos
   três exemplos, que o teste refaz com a conta. A conta não guarda o que se escreve: o rasto da visita leva o
   caminho sem a consulta (lib/rasto.js:soCaminho).

   O englobamento estimado é uma decisão do Martinho (2026-12-03, «Com
   englobamento estimado»): o simulador pede os salários e as pensões (o que
   a pessoa sabe dizer, o bruto do ano, e não o rendimento coletável) e
   estima o imposto com os escalões de 2026, dizendo que é uma estimativa e o
   que deixa de fora. Não contradiz a de novembro (KAN-73), que tirou da
   Declaração da app a simulação do englobamento porque pedia os rendimentos
   do agregado e dava um veredito que não se percebia: aqui pergunta-se só o
   bruto de cada um, e o resultado é o imposto de cada opção em euros, com a
   diferença, e a app continua sem simular o englobamento (as chamadas à app
   não o prometem).

   As regras saem só de fontes oficiais, abertas e lidas a 2026-12-07 (scope
   kanban-12-07, folha 2.1; as citações à letra em
   .unlazy/kanban-12-07/folha-2.1/pesquisa.md): o Código do IRS consolidado
   no DR (arts. 12.º-B, 22.º, 25.º, 41.º, 53.º, 68.º, 68.º-A, 69.º, 70.º, 72.º
   e 78.º), o EBF (art. 45.º-C), o Decreto-Lei n.º 97/2026 (arts. 2.º, 3.º e o
   anexo III), o Decreto-Lei n.º 139/2025 (a retribuição mínima de 2026), a
   Portaria n.º 480-A/2025/1 (o IAS de 2026), a Lei n.º 3/2019 (as reduções de
   2019), o Código Civil (art. 1096.º, a renovação) e o Ofício-Circulado
   n.º 20268/2024 da AT (a passagem das regras de 2019 para as de 2023); e,
   da verificação (folha 3.1): o DL 97/2026, art. 15.º (o Programa de Apoio
   ao Arrendamento), o Ofício-Circulado n.º 20217/2020 (as rendas de um ano
   com uma renovação, pelos meses) e os decretos legislativos regionais dos
   Açores (DLR 15-A/2021/A, art. 47.º) e da Madeira (DLR 17/2026/M).
   Nenhuma regra fiscal se acrescenta aqui sem passar pelo Martinho. */

import { regrasIrs } from '../lib/irs-regras.js';
import { simularIrsDasRendas, ANO_DO_SIMULADOR, deducaoEspecifica, tetoDoMinimo, DEDUCAO_ESPECIFICA_EM_IAS,
  MINIMO_TETO_DO_AGREGADO_EM_IAS, MAXIMO_DE_RENDAS_NO_ANO } from '../lib/simulador-irs.js';
import { dataPorExtenso } from '../guia-vista.js';

const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CIRS = DR + 'legislacao-consolidada/lei/2014-70048167';
const EBF = DR + 'legislacao-consolidada/decreto-lei/1989-34554075';
const DL97 = DR + 'legislacao-consolidada/decreto-lei/2026-1124729375';
const CC = DR + 'legislacao-consolidada/decreto-lei/1966-34509075';
const AT_DOC = 'https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também (como
   em guia-vista.js). Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com o título do artigo e a epígrafe, como o DR os escreve, num fragmento de
   texto (o mesmo desenho do guia-vista.js:noArtigo).
   Recebe: doc — o endereço; titulo — «Artigo 72.º» (ou «Anexo III»);
   epigrafe — a epígrafe. Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}

// as regras de 2026, as da app (web/app/irs-2026.js)
const REGRAS = regrasIrs(ANO_DO_SIMULADOR);

/* Um número com a vírgula portuguesa e sem casas que não são precisas
   («25», «17,14»). Recebe: v — o número. Devolve: o texto. */
function numero(v) {
  return String(Math.round(v * 100) / 100).replace('.', ',');
}

/* Uma percentagem como a casa a escreve («13 %», «17,14 %»).
   Recebe: v — o número. Devolve: o texto. */
function pct(v) {
  return numero(v) + ' %';
}

/* Euros como a casa os escreve no texto corrido («2 300,00 €», com o espaço
   fino), para as frases do resultado (as células de dinheiro vão como
   {valor, tipo:'euros'} e o guia-vista.js formata-as).
   Recebe: v — o valor. Devolve: o texto. */
function euros(v) {
  const [i, d] = Math.abs(v).toFixed(2).split('.');
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + d + ' €';
}

/* Euros sem os cêntimos quando são zero («2 300 €»), como o texto dos guias
   escreve os limites da lei. Recebe: v — o valor. Devolve: o texto. */
function eurosRedondos(v) {
  return euros(v).replace(/,00( €)$/, '$1');
}

/* Os números do texto com o espaço fino que não quebra (U+202F): os milhares
   («2 300») e o espaço antes do € e do % («750 €», «25 %»), para um valor não
   se partir ao fim de uma linha do telemóvel (o texto escreve-se à mão com o
   espaço normal; os valores do resultado já saem de euros()). Percorre os
   textos do guia; não toca nos endereços, nas chaves, nas datas, nos valores
   das opções nem nas funções.
   Recebe: x — o guia (ou uma parte dele). Devolve: o mesmo, com os textos trocados. */
function semQuebrasNosNumeros(x) {
  const FIXOS = ['url', 'slug', 'id', 'nome', 'publicado', 'revisto', 'valor', 'metodo', 'tipo', 'grupo'];
  if (typeof x === 'string') return x.replace(/(\d) (?=\d{3}(?!\d))/g, '$1 ').replace(/(\d) (?=[€%])/g, '$1 ');
  if (Array.isArray(x)) return x.map(semQuebrasNosNumeros);
  if (x && typeof x === 'object') {
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, FIXOS.includes(k) ? v : semQuebrasNosNumeros(v)]));
  }
  return x;
}

/* A data por extenso sem o ano («1 de fevereiro»), para as frases do ano de 2026.
   Recebe: iso — 'AAAA-MM-DD'. Devolve: o texto. */
function diaDoAno(iso) {
  return dataPorExtenso(iso).replace(/ de \d{4}$/, '');
}

const T = REGRAS.taxas;
const LIMITE = eurosRedondos(T.rendaModerada.limiteMensal);
const ESC = REGRAS.englobamento.escaloes;
const RSAA = REGRAS.isencoes.find((x) => x.id === 'rsaa');
const RSAA_DESDE = dataPorExtenso(RSAA.desde);
const PRAZO_IHRU = dataPorExtenso((ANO_DO_SIMULADOR + 1) + '-' + RSAA.prazoIhru);
const DEDUCAO = euros(deducaoEspecifica(REGRAS));
const DEDUCAO_EM_IAS = numero(DEDUCAO_ESPECIFICA_EM_IAS);
// até onde o mínimo de existência ainda abate (art. 70.º n.º 2 c)), por titular, e o texto redondo («perto de 16 000 €»)
const TETO_MINIMO = tetoDoMinimo(REGRAS).teto;
const TETO_MINIMO_TEXTO = eurosRedondos(Math.round(TETO_MINIMO / 1000) * 1000);
// as taxas pela duração das regras de 2023 (CIRS art. 72.º n.os 3 a 5): o escalão dos 5, dos 10 e dos 20 anos
const REG23 = T.duracao.find((r) => !r.ate);
const DUR = (m) => REG23.escaloes.find((x) => x.meses === m);
const D5 = DUR(60), D10 = DUR(120), D20 = DUR(240);
const RENOVACOES = [];
for (let t = D5.taxa - D5.porRenovacao; t >= D5.minimo; t -= D5.porRenovacao) RENOVACOES.push(pct(t));
const pontos = (e) => numero(T.habitacional - e.taxa);
const anos = (e) => numero(e.meses / 12);
// a taxa adicional de solidariedade (art. 68.º-A), pela ordem dos limites
const SOL = REGRAS.englobamento.solidariedade.slice().sort((x, y) => x.acima - y.acima);

/* A conta do simulador a partir dos campos do formulário, em linhas, numa
   tabela das opções e em notas, para o guia-vista.js desenhar.
   Recebe: v — {renda, quota, meses, despesas, fim, inicio, prazo, declaracao,
   outros, outros2}, cada um já lido (números, a data 'AAAA-MM-DD', o valor
   da escolha) ou null.
   Devolve: {erro, campo} ou {titulo, linhas, tabela, notas}. */
function calcular(v) {
  const r = simularIrsDasRendas({
    rendaMensal: v.renda, quota: v.quota, meses: v.meses, despesas: v.despesas, finalidade: v.fim, inicio: v.inicio, prazo: v.prazo,
    conjunta: v.declaracao === 'conjunta', outros: v.outros, outros2: v.outros2,
  }, REGRAS);
  if (r.erro) return r;
  const hab = v.fim !== 'nh';
  const sem = r.semEnglobar, eng = r.englobamento;
  const linhas = [
    { rotulo: (r.quota < 100 ? 'A tua parte das rendas de 2026 (' + pct(r.quota) + ' de ' : 'Rendas de 2026 (') + r.meses +
      (r.meses === 1 ? ' mês)' : ' meses)'), valor: r.bruto, tipo: 'euros' },
  ];
  if (r.despesas > 0) linhas.push({ rotulo: 'Despesas que deduzes', valor: -r.despesas, tipo: 'euros' });
  linhas.push({ rotulo: 'Rendimento que paga IRS', valor: r.liquido, tipo: 'euros' });
  linhas.push({ rotulo: 'IRS sem englobar (' + pct(sem.taxa) + ')', valor: sem.imposto, tipo: 'euros', destaque: r.compensa !== 'englobar' });
  linhas.push(eng
    ? { rotulo: 'IRS com englobamento (estimativa)', valor: eng.imposto, tipo: 'euros', destaque: r.compensa === 'englobar' }
    : { rotulo: 'IRS com englobamento', valor: 'Escreve os teus salários e pensões para o estimar.', tipo: 'texto' });
  if (r.compensa) {
    linhas.push({ rotulo: 'O que compensa', tipo: 'texto', valor: r.compensa === 'igual' ? 'É praticamente igual.'
      : r.compensa === 'englobar' ? 'Englobar: pagas cerca de ' + euros(r.diferenca) + ' a menos, mas confirma antes.'
        : 'Não englobar: pagas ' + euros(r.diferenca) + ' a menos.' });
  }

  // a tabela das opções: a que se aplica sem englobar diz-se na última coluna
  const aplicada = sem.motivo === 'moderada' ? 2 : sem.motivo === 'base' ? 0 : 1;
  const D = r.duracao;
  const taxaDoTroco = (t) => pct(t.taxa != null ? t.taxa : r.base);
  const durTaxa = D.aplica ? (D.trocos.length > 1 ? D.trocos.map(taxaDoTroco).join(' e ') : pct(D.taxa)) : '—';
  let durTexto = {
    'nao-permanente': 'Só na habitação permanente.',
    'nao-habitacional': 'Só na habitação permanente.',
    'sem-dados': 'Escreve o início e o prazo do contrato para a contar.',
    curto: 'Não se aplica: só contratos de 5 anos ou mais, e as renovações deles.',
    'sem-reducao': 'Não se aplica: no período em curso, o contrato não dá uma taxa abaixo de ' + pct(T.habitacional) + '.',
  }[D.motivo];
  if (D.aplica && D.trocos.length > 1) {
    durTexto = 'Aplica-se: ' + taxaDoTroco(D.trocos[0]) + ' até ' + diaDoAno(D.trocos[0].ate) + ' e ' + taxaDoTroco(D.trocos[1]) +
      ' na renovação, desde ' + diaDoAno(D.trocos[1].de) + '.';
  } else if (D.aplica) {
    // as rendas adiantadas de um contrato que começa depois de 2026 são do período inicial, que ainda não começou
    durTexto = 'Aplica-se: o período ' + (r.mesesDoContrato === 0 ? 'inicial' : 'em curso') + ', de ' + dataPorExtenso(D.trocos[0].inicioDoPeriodo) + ' a ' +
      dataPorExtenso(D.trocos[0].fimDoPeriodo) + '.';
  }
  const M = r.moderada;
  // a renda moderada mede-se pela renda inteira do contrato, mesmo com uma quota (DL 97/2026, art. 3.º n.º 1)
  const doContrato = r.quota < 100 ? ' do contrato' : '';
  const modTexto = M.aplica ? 'Aplica-se: contrato de habitação com a renda' + doContrato + ' até ' + LIMITE + ' por mês.'
    : M.motivo === 'acima' ? 'Não se aplica: a renda' + doContrato + ' passa os ' + LIMITE + ' por mês.' : 'Só nos contratos de habitação.';
  const S = r.rsaa;
  const rsaaTexto = {
    possivel: 'Só se o contrato estiver no RSAA: ' + (v.fim === 'hnp' ? 'para um fim transitório, com o inquilino com residência ' +
      'fiscal noutro concelho, ' : '') + 'a renda até ao limite do concelho e o contrato enviado ao Instituto da Habitação e da Reabilitação Urbana (IHRU) até ' + PRAZO_IHRU + '.',
    // KAN-428 (2026-12-19): a lei não diz se um contrato de antes do RSAA pode entrar (o guia «Renda moderada e RSAA»)
    antes: 'Por confirmar: a lei não diz se um contrato celebrado antes de ' + RSAA_DESDE + ' pode entrar no RSAA; ' +
      'confirma com o Instituto da Habitação e da Reabilitação Urbana (IHRU) ou com as Finanças. As rendas de antes dessa data não ficam isentas. Se o contrato já estava no ' +
      'Programa de Apoio ao Arrendamento, continua isento.',
    'sem-data': 'Escreve o início do contrato: o RSAA produz efeitos desde ' + RSAA_DESDE + ', e o prazo para o enviar ao Instituto da Habitação e da Reabilitação Urbana (IHRU) conta-se ' +
      'da celebração do contrato.',
    prazo: 'Não se aplica: o RSAA pede um contrato de pelo menos ' + (S.prazoMinimoMeses >= 12 ? (S.prazoMinimoMeses / 12) + ' anos' : S.prazoMinimoMeses + ' meses') + '.',
    'nao-habitacional': 'Só nos contratos de habitação.',
    'sem-regra': 'Não se aplica.',
  }[S.motivo];
  const engTexto = eng ? 'As rendas somam-se aos teus salários e pensões e pagam as taxas dos escalões. Vale para todas as tuas rendas.' +
      (S.possivel ? ' Se o contrato estiver no RSAA, as rendas dele não pagam, mas sobem a taxa dos outros rendimentos: a estimativa não o conta.' : '')
    : 'Escreve os teus salários e pensões para o estimar.';
  // a que se aplica diz-se primeiro; uma a que o contrato tem direito mas que não ganha diz que há uma mais baixa
  const ondeAplica = (i, t) => (i === aplicada ? 'É a que se aplica: ' + t.replace(/^Aplica-se: /, '') : t.replace(/^Aplica-se: /, 'Aplica-se, mas há uma mais baixa: '));
  const tabela = {
    colunas: ['A opção', 'A taxa', 'O IRS das rendas', 'Quando conta'],
    linhas: [
      ['Taxa geral', pct(r.base), { valor: Math.round(r.liquido * r.base) / 100, tipo: 'euros' },
        aplicada === 0 ? 'É a que se aplica: ' + (hab ? 'o contrato não tem direito a nenhuma das de baixo.' : 'arrendamento não habitacional.') : 'Arrendamento para habitação, quando o contrato não tem direito a nenhuma das de baixo.'],
      ['Pela duração do contrato', durTaxa, D.aplica ? { valor: D.imposto, tipo: 'euros' } : '—', ondeAplica(1, durTexto)],
      ['Renda moderada', pct(M.taxa), M.aplica ? { valor: M.imposto, tipo: 'euros' } : '—', ondeAplica(2, modTexto)],
      ['Arrendamento acessível (RSAA)', 'Isento', S.possivel ? { valor: 0, tipo: 'euros' } : '—', rsaaTexto],
      ['Englobamento (estimativa)', eng ? pct(eng.taxa) : '—', eng ? { valor: eng.imposto, tipo: 'euros' } : '—', engTexto],
    ],
    legenda: 'Cada opção sobre o teu rendimento de ' + euros(r.liquido) + '.',
    destaque: r.compensa === 'englobar' ? 4 : aplicada,
  };

  const notas = ['É uma estimativa com as regras de 2026, e não é aconselhamento. Sem englobar, fica sempre a taxa mais ' +
    'baixa das que se aplicam ({artigo 45.º-C do Estatuto dos Benefícios Fiscais|ebf45c}). Vê {o que a estimativa deixa ' +
    'de fora|#fora}.'];
  // KAN-421 (2026-12-19): a renda conta no ano em que se recebe (a D22), também a adiantada
  if (r.meses > r.mesesDoContrato) notas.push('Contámos ' + r.meses + (r.meses === 1 ? ' renda recebida' : ' rendas recebidas') +
    ' em 2026, ' + (r.mesesDoContrato === 0 ? 'antes de o contrato começar' : 'mais do que os ' + r.mesesDoContrato +
    (r.mesesDoContrato === 1 ? ' mês' : ' meses') + ' do contrato nesse ano') + ': as rendas contam no IRS do ano em que as ' +
    'recebes, também as pagas adiantadas ({artigo 8.º, n.º 1, do Código do IRS|cirs8}).');
  if (r.liquido === 0) notas.push('As despesas chegam às rendas: não há IRS destas rendas em 2026. O guia ' +
    '«{IRS das rendas|/guias/declarar-rendas}» diz o que acontece a um resultado negativo.');
  if (D.trocos.length > 1 && D.aplica) notas.push('O contrato renova-se a ' + diaDoAno(D.trocos[1].de) + ' de 2026: cada parte ' +
    'do ano paga a taxa do seu período, e a conta reparte as rendas pelos meses de cada um ({Ofício-Circulado n.º ' +
    '20217/2020, ponto III|oc20217}).');
  if (D.motivo === 'aplica' || D.motivo === 'sem-reducao') notas.push('Contámos que o contrato se renovou sempre, pelo ' +
    'mesmo prazo, ou por três anos se o prazo for mais curto e o contrato tiver começado a 13 de fevereiro de 2019 ou depois ' +
    '({artigo 1096.º do Código Civil|cc1096}). Se o contrato diz ' +
    'outra coisa, ou se foi celebrado desde 2024 com a renda acima de 150 % do limite do concelho, a taxa pode ser outra ' +
    '(vê {Pela duração do contrato|#duracao}).');
  if (M.aplica) notas.push('Nas rendas de 2026 valem os ' + pct(M.taxa) + ': a lei em vigor dá-os às rendas de 2026 a ' +
    T.rendaModerada.ate + ' ({artigo 45.º-C do Estatuto dos Benefícios Fiscais|ebf45c}). O Parlamento aprovou o fim deles ' +
    'no Orçamento do Estado para 2027 ({votações do Parlamento de 20 de novembro de 2026|vot20}), mas a 19 de dezembro de ' +
    '2026 a lei ainda não estava publicada no Diário da República, e o texto aprovado não diz que a mudança conta para as ' +
    'rendas de 2026: vê o guia «{Renda moderada e RSAA|/guias/renda-moderada-e-rsaa}».');
  if (eng) {
    notas.push('No englobamento, a cada pessoa abatemos ' + DEDUCAO + ' aos salários e pensões, a dedução específica ' +
      '({artigos 25.º|cirs25} e {53.º do Código do IRS|cirs53}); se descontas mais do que isso para a segurança social, ' +
      'a dedução é maior e o englobamento fica um pouco mais barato.');
    // o mínimo de existência (art. 70.º): os rendimentos brutos de cada um contam o resultado das rendas (n.º 5 a));
    // só abate a quem os tem sobretudo de salários ou pensões (n.º 2), até ao teto da alínea c), e nunca acima
    // do teto do agregado (n.º 4 a)); as rendas contam-se a quem escreve
    const titulares = eng.conjunta ? [v.outros, v.outros2 || 0] : [v.outros];
    const brutos = titulares.map((a, i) => ({ a, b: a + (i === 0 ? r.liquido : 0) }));
    const tetoAgregado = MINIMO_TETO_DO_AGREGADO_EM_IAS * Number(REGRAS.ias) * titulares.length;
    const podeTer = brutos.some((x) => x.a > 0 && x.a > x.b - x.a && x.b <= TETO_MINIMO) &&
      brutos.reduce((s, x) => s + x.b, 0) <= tetoAgregado;
    if (podeTer) notas.push('Com rendimentos brutos até perto de ' + TETO_MINIMO_TEXTO + ' por pessoa, contando as rendas, ' +
      'o mínimo de existência pode baixar o teu imposto ({artigo 70.º do Código do IRS|cirs70}). Aqui não entra, e a ' +
      'estimativa do englobamento fica menos certa.');
    if (r.compensa === 'englobar') notas.push('O englobamento vale para todas as tuas rendas do ano, não só para estas ' +
      '({artigo 22.º, n.º 5, do Código do IRS|cirs22}). Antes de o escolheres, confirma com a declaração inteira, ou ' +
      'com um contabilista (vê {Quando falar com um contabilista|#contabilista}).');
  }
  notas.push('As taxas são as do continente: a quem reside nos Açores, as Finanças aplicam as taxas do IRS 30 % mais baixas, ' +
    'também as das rendas ({Decreto Legislativo Regional n.º 15-A/2021/A, artigo 47.º|dlr15a}), e na Madeira os escalões ' +
    'do englobamento são outros ({artigo 2.º do Decreto Legislativo Regional n.º 17/2026/M|dlr17m}).');
  return { titulo: 'O IRS das rendas de 2026', linhas, tabela, notas };
}

export const GUIA = semQuebrasNosNumeros({
  slug: 'simulador-irs-rendas',
  h1: 'Simulador do IRS das rendas de 2026',
  descricao: 'Simula o IRS das rendas de 2026: a taxa de 25 %, a redução pela duração, os 10 % da renda moderada, o ' +
    'RSAA e o englobamento, lado a lado.',
  nomeCurto: 'Simulador do IRS das rendas',
  chapeu: 'Guia · IRS do senhorio',
  sub: 'Escreve a renda, as despesas, o contrato e os teus salários e pensões. Vês o IRS das rendas de 2026 em cada ' +
    'opção, em euros, e qual compensa.',
  paraQuem: 'Senhorios residentes em Portugal que recebem as rendas em nome próprio e as declaram no IRS de 2027, as ' +
    'rendas de 2026. Só quem é residente pode escolher o englobamento ({artigo 72.º, n.º 13, do Código do IRS|cirs72}). ' +
    'Não serve para as rendas de uma empresa nem para o alojamento local. As contas usam as taxas do continente: nos ' +
    'Açores as taxas do IRS são mais baixas, também as das rendas, e o simulador não as conhece ({Decreto Legislativo ' +
    'Regional n.º 15-A/2021/A, artigo 47.º|dlr15a}).',
  publicado: '2026-12-07',
  revisto: '2026-12-07',
  intro: 'As rendas pagam uma taxa só delas, ou somam-se aos teus outros rendimentos se escolheres o englobamento ' +
    '({artigo 22.º, n.º 3, do Código do IRS|cirs22}). Este simulador faz as duas contas com as regras de 2026, as mesmas ' +
    'que a app usa, e diz o que a estimativa deixa de fora.',
  resposta: 'Sem englobamento, as rendas de habitação de 2026 pagam ' + pct(T.habitacional) + ' de IRS sobre o ' +
    'rendimento líquido, menos num contrato longo de habitação permanente ({artigo 72.º do Código do IRS|cirs72}), e ' +
    pct(T.rendaModerada.taxa) + ' se a renda não passar ' + LIMITE + ' por mês ({artigo 45.º-C do Estatuto dos ' +
    'Benefícios Fiscais|ebf45c}): fica sempre a taxa mais baixa que se aplica. Com englobamento, as rendas somam-se aos ' +
    'teus outros rendimentos e pagam as taxas dos escalões, de ' + pct(ESC[0].taxa) + ' a ' + pct(ESC[ESC.length - 1].taxa) +
    ' ({artigo 68.º do Código do IRS|cirs68}), e a escolha vale para todas as tuas rendas ({artigo 22.º, n.º 5|cirs22}). ' +
    'O simulador faz as duas contas e mostra a diferença em euros.',
  perguntas: [
    { p: 'Como simular o IRS das rendas?',
      r: 'Escreve no {simulador|#simulador} a renda de um mês, as despesas do ano, o contrato e os teus salários e ' +
        'pensões. Ele dá o IRS das rendas de 2026 sem englobar, com a taxa mais baixa que se aplica ({artigo 72.º do ' +
        'Código do IRS|cirs72}; {artigo 45.º-C do Estatuto dos Benefícios Fiscais|ebf45c}), e uma estimativa com ' +
        'englobamento, lado a lado. Para declarar, segue o guia «{IRS das rendas|/guias/declarar-rendas}».' },
    { p: 'Compensa englobar as rendas no IRS?',
      r: 'Só quando as taxas dos escalões que as rendas apanham, somadas aos teus outros rendimentos, ficam abaixo da ' +
        'taxa especial ({artigo 68.º do Código do IRS|cirs68}). Com a renda moderada a ' + pct(T.rendaModerada.taxa) +
        ' quase nunca compensa, porque o primeiro escalão já é de ' + pct(ESC[0].taxa) + '; com ' + pct(T.habitacional) +
        ' ou ' + pct(T.naoHabitacional) + ' e salários ou pensões baixos, pode compensar. E a escolha arrasta todas as ' +
        'tuas rendas do ano ({artigo 22.º, n.º 5|cirs22}): vê os {exemplos|#exemplos}.' },
    { p: 'Como funciona o englobamento dos rendimentos prediais?',
      r: [
        { p: 'Se escolheres englobar ({artigo 72.º, n.º 13, do Código do IRS|cirs72}):' },
        { info: [
          'As rendas do ano, menos as despesas que a lei deixa abater, somam-se aos teus outros rendimentos ' +
            '({artigo 41.º|cirs41}).',
          'Os salários e as pensões entram depois da dedução específica, ' + DEDUCAO + ' em 2026 em cada um, por ' +
            'pessoa ({artigos 25.º|cirs25} e {53.º|cirs53}).',
          'O total paga as taxas dos escalões ({artigo 68.º|cirs68}), e acima de ' + eurosRedondos(SOL[0].acima) + ' a taxa ' +
            'adicional de solidariedade ({artigo 68.º-A|cirs68a}).',
          'Em conjunto, as taxas são as de metade do rendimento, e o imposto multiplica-se por dois ({artigo 69.º|cirs69}).',
          'A escolha vale para todas as tuas rendas do ano ({artigo 22.º, n.º 5|cirs22}).',
        ] },
      ] },
    { p: 'Qual é a taxa de IRS das rendas em 2026?',
      r: 'Sem englobamento, ' + pct(T.habitacional) + ' nas rendas de habitação e ' + pct(T.naoHabitacional) + ' nas ' +
        'outras ({artigo 72.º, n.os 1 e 2, do Código do IRS|cirs72}). Num contrato de habitação permanente de 5 anos ou ' +
        'mais, a taxa desce com a duração e as renovações ({artigo 72.º, n.os 3 a 5|cirs72}), e um contrato só para habitação com a ' +
        'renda até ' + LIMITE + ' por mês paga ' + pct(T.rendaModerada.taxa) + ' ({artigo 45.º-C do Estatuto dos ' +
        'Benefícios Fiscais|ebf45c}). Um contrato do RSAA fica isento ({Decreto-Lei n.º 97/2026, anexo III|dl97x3}).' },
    { p: 'Como saber se a minha renda é moderada?',
      r: 'A renda é moderada se não passar 2,5 vezes a retribuição mínima mensal prevista para 2026, ' + LIMITE + ' por mês ' +
        '({Decreto-Lei n.º 97/2026, artigo 2.º|dl97a2}; {Decreto-Lei n.º 139/2025|dl139}). Conta o valor inteiro do ' +
        'contrato, com os móveis e os serviços, e a renda do mês é o valor do ano a dividir pelos meses decorridos ' +
        '({artigo 3.º|dl97a3}), mesmo que a casa seja de mais de uma pessoa. O simulador testa-a com a renda inteira do ' +
        'contrato que escreves, e calcula o imposto sobre a tua parte; os casos de fronteira estão no guia ' +
        '«{Renda moderada e RSAA|/guias/renda-moderada-e-rsaa}».' },
    { p: 'O simulador guarda o que escrevo?',
      r: 'Não. Os valores vão ao servidor só para fazer a conta, quando tocas em «Simular», e não se guardam: da visita fica ' +
        'só a página, sem os valores. Também não ficam no endereço da página nem no histórico do teu browser. As regras ' +
        'são as do ano, com a fonte de ' +
        'cada uma no fim desta página ({As fontes oficiais|#fontes}).' },
  ],
  partes: [
    { id: 'simulador', titulo: 'O simulador', blocos: [
      { p: 'Os campos com * são precisos para a conta. O contrato serve para a redução pela duração e para o Regime Simplificado de Arrendamento Acessível (RSAA); os ' +
        'salários e as pensões, para a estimativa do englobamento. Se a casa é de mais de uma pessoa e cada uma declara a ' +
        'sua parte, escreve a renda inteira do contrato e a tua quota, e só a tua parte das despesas ({artigo 22.º, n.º 2, ' +
        'do Código do IRS|cirs22}). O limite da renda moderada mede-se pela renda inteira do contrato ({artigo 3.º do ' +
        'Decreto-Lei n.º 97/2026|dl97a3}).' },
      // KAN-421 (2026-12-19): a renda conta no ano em que se recebe (a D22), e o simulador aceita-o
      { p: 'As rendas contam no IRS do ano em que as recebes ({artigo 8.º, n.º 1, do Código do IRS|cirs8}). Sem acordo em ' +
        'contrário, a primeira renda paga-se quando se assina o contrato, e cada uma das outras no mês anterior ao ' +
        'dela, e o contrato pode combinar, por escrito, pagá-las adiantadas até dois meses ({artigos 1075.º, n.º 2, e ' +
        '1076.º, n.º 1, do Código Civil|cc1075}). Por isso, num contrato que começa em 2027, a renda que recebeste em ' +
        '2026 conta no IRS de 2026: escreve-a em «Rendas recebidas em 2026».' },
      { calculadora: true },
    ] },
    { id: 'como-ler', titulo: 'Como se lê o resultado', blocos: [
      { p: 'O rendimento que paga IRS é o das rendas do ano menos as despesas que a lei deixa abater, como o IMI, o ' +
        'condomínio e as obras de conservação ({artigo 41.º do Código do IRS|cirs41}). É sobre ele que se faz cada conta.' },
      { info: [
        'Sem englobar, a lei aplica a taxa mais baixa a que o teu contrato tem direito: não escolhes entre a geral, a da ' +
          'duração e a da renda moderada ({artigo 45.º-C do Estatuto dos Benefícios Fiscais|ebf45c}: «salvo quando seja ' +
          'aplicável uma taxa mais favorável»). A tabela diz qual se aplica.',
        'O englobamento é a escolha que é tua ({artigo 72.º, n.º 13, do Código do IRS|cirs72}). O valor dele é quanto o ' +
          'teu IRS sobe por causa das rendas: o imposto dos salários e das pensões com as rendas, menos o mesmo imposto sem ' +
          'elas.',
        // KAN-350 (2026-12-19): as exceções são duas (CIRS art. 78.º, n.os 3 e 7), e estão em «O que a estimativa deixa de fora»
        'O que compensa compara as duas: a opção que dá menos IRS das rendas. As deduções à coleta, como as despesas de ' +
          'saúde, contam nas duas e, em regra, não mudam a diferença, salvo nos casos que estão em {O que a estimativa ' +
          'deixa de fora|#fora}.',
        'O RSAA não é uma escolha: isenta as rendas de um contrato que cumpra as condições dele. O simulador só diz se o ' +
          'teu contrato pode entrar nele.',
      ] },
      { app: { titulo: 'Com os teus movimentos, a app faz esta conta sozinha', texto: 'No Rendorium, a página do IRS ' +
        'junta as rendas e as despesas de cada contrato do ano, escolhe a taxa de cada um (a geral, a da duração ou a da ' +
        'renda moderada) e estima o imposto, sem englobar. A app resume; quem declara és tu, no Portal das Finanças.' } },
    ] },
    { id: 'opcoes', titulo: 'Cada opção, explicada', intro: ['As taxas de 2026, pela ordem da tabela do resultado.'], seccoes: [
      { id: 'taxa-geral', titulo: 'A taxa geral', blocos: [
        { p: 'As rendas de habitação pagam ' + pct(T.habitacional) + ' ({artigo 72.º, n.º 2, do Código do IRS|cirs72}). As ' +
          'outras, como as de uma loja ou de um escritório, pagam ' + pct(T.naoHabitacional) + ' ({artigo 72.º, n.º 1, alínea e)|cirs72}), ' +
          'e não têm a redução pela duração, a renda moderada nem o RSAA.' },
      ] },
      { id: 'duracao', titulo: 'Pela duração do contrato', blocos: [
        { p: 'Num contrato de habitação permanente, a taxa de ' + pct(T.habitacional) + ' desce com o prazo ({artigo 72.º, ' +
          'n.os 3 a 5, do Código do IRS|cirs72}):' },
        { info: [
          'De ' + anos(D5) + ' a menos de ' + anos(D10) + ' anos, ' + pontos(D5) + ' pontos: ' + pct(D5.taxa) + '. Cada ' +
            'renovação com a mesma duração desce mais ' + numero(D5.porRenovacao) + ' pontos, até ' + numero(D5.taxa - D5.minimo) +
            ' pontos pelas renovações: ' + RENOVACOES.slice(0, -1).join(', ') + ' e ' + RENOVACOES[RENOVACOES.length - 1] + '.',
          'De ' + anos(D10) + ' a menos de ' + anos(D20) + ' anos, ' + pontos(D10) + ' pontos: ' + pct(D10.taxa) + '.',
          'De ' + anos(D20) + ' anos ou mais, ' + pontos(D20) + ' pontos: ' + pct(D20.taxa) + '.',
        ] },
        { p: 'Estas são as regras dos contratos e das renovações desde 7 de outubro de 2023. Num contrato celebrado de 2019 ' +
          'a 6 de outubro de 2023, o período inicial segue as reduções de então ({Lei n.º 3/2019|lei3}); na renovação ' +
          'seguinte, a Autoridade Tributária (AT) conta a redução como se as regras novas valessem desde o início, e um contrato de 5 anos de 2019, ' +
          'renovado em 2024, paga 13 % ({Ofício-Circulado n.º 20268/2024, pontos 7 e 8|oc20268}). O simulador faz estas ' +
          'contas a partir do início e do prazo, com a regra da renovação automática: pelo mesmo prazo, ou por três anos ' +
          'se o prazo for mais curto, salvo se o contrato disser outra coisa ({artigo 1096.º do Código Civil|cc1096}); ' +
          'os três anos só valem desde 13 de fevereiro de 2019, e um contrato que começou antes renova-se pelo mesmo ' +
          'prazo.' },
        { p: 'Num ano em que o contrato se renova, cada parte do ano paga a taxa do seu período, e as rendas contam no ' +
          'período dos meses a que respeitam ({Ofício-Circulado n.º 20217/2020, ponto III|oc20217}): o simulador faz a ' +
          'conta assim.' },
        { nota: 'O que o simulador não sabe do teu contrato', texto: 'Há três casos em que a taxa pode ser outra ' +
          '({artigo 72.º do Código do IRS|cirs72}):',
          cond: [
            'Num contrato celebrado desde 1 de janeiro de 2024 com a renda acima de 150 % do limite do concelho e da ' +
              'tipologia, não há redução nenhuma ({artigo 72.º, n.º 23|cirs72}).',
            'Num contrato novo com a renda pelo menos 5 % abaixo da do contrato anterior na mesma casa, a taxa desce mais ' +
              '5 pontos ({artigo 72.º, n.º 24|cirs72}).',
            'Se o contrato acabar antes do prazo por motivo teu, perdes a redução desde o início do contrato ou da ' +
              'renovação, e pagas a diferença com juros ({artigo 72.º, n.º 20|cirs72}).',
          ] },
        { app: { titulo: 'Cada contrato com a sua taxa, renovação a renovação', texto: 'Adiciona o contrato e as ' +
          'renovações no Rendorium: a app conta a taxa pela duração de cada período, com as regras de 2019 e de 2023, e ' +
          'mostra em cada contrato a taxa do ano e o motivo.' } },
      ] },
      { id: 'renda-moderada', titulo: 'A renda moderada', blocos: [
        { p: 'Um contrato só para habitação, permanente ou não, com a renda até ' + LIMITE + ' por mês, paga ' +
          pct(T.rendaModerada.taxa) + ' nas rendas de 2026 a 2029, salvo se outra taxa der menos ({artigo 45.º-C do ' +
          'Estatuto dos Benefícios Fiscais|ebf45c}). O limite é 2,5 vezes a retribuição mínima mensal prevista para 2026 ' +
          '({Decreto-Lei n.º 97/2026, artigo 2.º|dl97a2}), que é de 920 € ({Decreto-Lei n.º 139/2025|dl139}). Conta a ' +
          'renda inteira, com os móveis e os serviços, e a renda do mês é o valor do ano a dividir pelos meses decorridos ' +
          '({artigo 3.º|dl97a3}).' },
        { p: 'O Parlamento aprovou o fim dos ' + pct(T.rendaModerada.taxa) + ' no Orçamento do Estado para 2027 ({votações do ' +
          'Parlamento de 20 de novembro de 2026|vot20}). A 19 de dezembro de 2026, a lei ainda não estava publicada no Diário ' +
          'da República, e até lá vale a lei em vigor. As condições todas, os casos de fronteira e o que pode mudar estão no ' +
          'guia «{Renda moderada e RSAA|/guias/renda-moderada-e-rsaa}».' },
      ] },
      { id: 'rsaa', titulo: 'O arrendamento acessível (RSAA)', blocos: [
        { p: 'O Regime Simplificado de Arrendamento Acessível isenta de IRS as rendas de um contrato de habitação que ' +
          'cumpra as condições dele ({Decreto-Lei n.º 97/2026, anexo III, artigo 6.º|dl97x3}). Produz efeitos desde ' +
          RSAA_DESDE + ' ({Decreto-Lei n.º 97/2026, artigo 18.º, n.º 1, alínea c)|dl97a18}): as rendas de antes desse dia ' +
          'não ficam isentas. Para um contrato celebrado antes, fora do Programa de Apoio ao Arrendamento, a lei não diz se ' +
          'pode entrar no RSAA: confirma com o Instituto da Habitação e da Reabilitação Urbana (IHRU) ou com a AT antes de contares com a isenção. Um contrato que já estava no ' +
          'Programa de Apoio ao Arrendamento mantém a isenção ({Decreto-Lei n.º 97/2026, artigo 15.º, n.º 2|dl97a15}), e o ' +
          'simulador não o sabe. O RSAA pede, entre outras coisas:' },
        { cond: [
          'A renda até ao limite da tipologia no concelho ({anexo III, artigo 4.º|dl97x3}).',
          'Pelo menos 3 anos na residência permanente, ou 3 meses na temporária, que só vale num contrato para um fim ' +
            'transitório, como o de um estudante, com o inquilino com residência fiscal noutro concelho ({anexo III, ' +
            'artigos 3.º e 5.º|dl97x3}).',
          'A cópia do contrato e o comprovativo da comunicação às Finanças na plataforma do IHRU até 15 de janeiro do ano ' +
            'seguinte ao da celebração ({anexo III, artigo 6.º, n.º 3|dl97x3}).',
        ] },
        { p: 'A lei conta o prazo do IHRU e a isenção desde a celebração do contrato ({anexo III, artigo 6.º, n.os 3 e ' +
          '4|dl97x3}), e o simulador toma o início do contrato por essa data. Não conhece o limite do teu concelho: diz só ' +
          'se o prazo do contrato chega para o RSAA, e quando a data dele deixa a entrada por confirmar.' },
      ] },
      { id: 'englobamento', titulo: 'O englobamento, estimado', blocos: [
        { p: 'Com o englobamento, as rendas líquidas somam-se ao rendimento dos teus salários e pensões, e o total paga as ' +
          'taxas dos escalões ({artigo 68.º do Código do IRS|cirs68}), de ' + pct(ESC[0].taxa) + ' até ' +
          eurosRedondos(ESC[0].ate) + ' a ' + pct(ESC[ESC.length - 1].taxa) + ' acima de ' +
          eurosRedondos(ESC[ESC.length - 2].ate) + '. A conta do simulador:' },
        { info: [
          'Aos salários e pensões de cada pessoa abate a dedução específica de 2026, ' + DEDUCAO + ': ' + DEDUCAO_EM_IAS + ' vezes o ' +
            'indexante dos apoios sociais ({artigos 25.º, n.º 1, alínea a)|cirs25}, e {53.º do Código do IRS|cirs53}; ' +
            '{Portaria n.º 480-A/2025/1|p480a}). Quem tem salário e pensão tem uma dedução em cada um; a conta abate ' +
            'só uma, e o englobamento sai um pouco mais caro do que é.',
          'Soma as rendas líquidas e aplica os escalões; acima de ' + eurosRedondos(SOL[0].acima) + ', junta a taxa adicional ' +
            'de solidariedade, de ' + pct(SOL[0].taxa) + ' e de ' + pct(SOL[1].taxa) + ' acima de ' + eurosRedondos(SOL[1].acima) +
            ' ({artigo 68.º-A|cirs68a}).',
          'Em conjunto, faz a conta a metade do rendimento e multiplica por dois ({artigo 69.º|cirs69}).',
          'O IRS das rendas é a diferença entre o imposto com as rendas e o imposto sem elas.',
        ] },
        { p: 'Pergunta-se o bruto do ano, e não o rendimento coletável, porque é o número que costumas saber.' },
        { p: 'A escolha do englobamento vale para todas as tuas rendas do ano ({artigo 22.º, n.º 5, do Código do ' +
          'IRS|cirs22}), e as taxas dos escalões sobem com o total: com mais de um contrato, somar o englobamento de cada ' +
          'um dá menos do que o real. Faz a conta sem englobar de cada contrato e soma; para o englobamento, escreve uma ' +
          'vez as rendas e as despesas de todos juntos.' },
      ] },
    ] },
    { id: 'exemplos', titulo: 'Três exemplos, com as contas', blocos: [
      { p: 'Três casos com números redondos, feitos à mão e conferidos com o simulador. O rendimento é o das rendas do ano ' +
        'menos as despesas.' },
      { tabela: {
        colunas: ['O caso', 'Sem englobar', 'Com englobamento', 'O que compensa'],
        linhas: [
          ['Casa a 750 € por mês, o ano inteiro, com 1 200 € de despesas: 7 800 €. Declaração individual, com 20 000 € de salários.',
            'Renda moderada: 7 800 € × 10 % = 780,00 €',
            'Os salários dão 15 412,91 € e 2 247,92 € de imposto; com as rendas, 23 212,91 € e 4 027,07 €: 1 779,15 €',
            'Não englobar, por 999,15 €'],
          ['Casa a 2 500 € por mês, com 2 000 € de despesas: 28 000 €. Contrato de 5 anos de 1 de fevereiro de 2019, ' +
            'renovado em 2024. Em conjunto, com 30 000 € e 25 000 € de salários.',
            'Pela duração: 28 000 € × 13 % = 3 640,00 €',
            'Os salários dão 45 825,82 € e 7 895,19 € de imposto; com as rendas, 73 825,82 € e 17 039,81 €: 9 144,62 €',
            'Não englobar, por 5 504,62 €'],
          ['Loja a 600 € por mês, com 700 € de despesas: 6 500 €. Declaração individual, com 14 000 € de pensão.',
            'Taxa geral: 6 500 € × 28 % = 1 820,00 €',
            'A pensão dá 9 412,91 € e 1 180,50 € de imposto; com as rendas, 15 912,91 € e 2 351,42 €: 1 170,92 €',
            'Englobar, por 649,08 €'],
        ],
        legenda: 'O IRS das rendas de 2026 em três casos.',
      } },
      { p: 'No primeiro, os salários ficam no 3.º escalão e as rendas sobem-nos ao 5.º, de ' + pct(ESC[4].taxa) + ': a ' +
        'renda moderada ganha. No terceiro, a loja paga ' + pct(T.naoHabitacional) + ', e com uma pensão baixa as rendas ' +
        'ficam nos escalões de ' + pct(ESC[1].taxa) + ' e ' + pct(ESC[2].taxa) + ': o englobamento ganha, se não houver ' +
        'outras rendas a arrastar.' },
    ] },
    { id: 'fora', titulo: 'O que a estimativa deixa de fora', blocos: [
      { p: 'O simulador é uma estimativa para um contrato. O IRS real pode ser outro por isto:' },
      { info: [
        'As deduções à coleta (os filhos, a saúde, a educação, as despesas gerais) não entram; contam nas duas opções, mas ' +
          'o teto de algumas delas desce quando o rendimento coletável sobe, e o englobamento pode baixá-lo ({artigo 78.º, ' +
          'n.º 7, do Código do IRS|cirs78}).',
        // KAN-350 (2026-12-19): sem o sentido da mudança nem números, que dependem do que as deduções abatem
        'As deduções à coleta só abatem até ao imposto, e o que passa perde-se: só as retenções na fonte e os ' +
          'pagamentos por conta que passam o imposto se devolvem ({artigo 78.º, n.º 3, do Código do IRS|cirs78}). Se ' +
          'as tuas deduções passarem o imposto de uma das opções, a diferença entre as duas pode mudar.',
        'O mínimo de existência não entra. Conta todos os rendimentos brutos de cada pessoa, com o resultado das rendas, ' +
          'e, se a maior parte vier de salários ou pensões, pode baixar bem o imposto até perto de ' + TETO_MINIMO_TEXTO +
          ' no ano ({artigo 70.º|cirs70}).',
        'Só entram salários e pensões, com a dedução específica mínima. Ficam de fora os outros rendimentos (de um ' +
          'trabalho independente, de juros, de mais-valias), os descontos para a segurança social acima dessa dedução e a ' +
          'isenção parcial de quem tem até 35 anos, nos primeiros anos de rendimentos ({artigo 12.º-B|cirs12b}).',
        'Só entra um contrato. Com englobamento, as rendas de todos os teus contratos vão juntas ({artigo 22.º, ' +
          'n.º 5|cirs22}).',
        'Na duração, o simulador não conhece as renovações reais do contrato, a renda acima de 150 % do limite do ' +
          'concelho nem a renda do contrato anterior (vê {Pela duração do contrato|#duracao}).',
        'No RSAA, não conhece o limite do teu concelho nem se o contrato foi enviado ao IHRU. E, se o contrato estiver no ' +
          'RSAA e escolheres o englobamento, as rendas dele não pagam imposto, mas entram na conta da taxa dos teus outros ' +
          'rendimentos ({anexo III, artigo 6.º, n.º 2|dl97x3}; {artigo 22.º, n.os 4 e 7, do Código do IRS|cirs22}): a ' +
          'estimativa do englobamento não faz essa conta.',
        'As taxas são as do continente. A quem reside numa região autónoma, a lei regional pode baixá-las: nos Açores, a ' +
          'AT aplica as taxas do IRS 30 % mais baixas, também as das rendas sem englobamento ({Decreto Legislativo Regional ' +
          'n.º 15-A/2021/A, artigo 47.º|dlr15a}); na Madeira, os escalões do englobamento são outros ({artigo 2.º do Decreto ' +
          'Legislativo Regional n.º 17/2026/M|dlr17m}). Confirma com a AT.',
        'As retenções na fonte que o inquilino fez não mudam o imposto: abatem-se a ele na declaração ' +
          '({artigo 78.º, n.º 2|cirs78}).',
        // KAN-421 (2026-12-19): a caução, para a AT, é renda do ano em que se recebe
        'A caução não entra. Para a AT, a caução que recebeste é renda do ano em que a recebes ({Ofício-Circulado ' +
          'n.º 20256, de 7 de junho de 2023, ponto 4|oc20256}): se a recebeste em 2026, soma-a às rendas na declaração. ' +
          // o verificador (2026-12-19): a devolução, pelo ponto 6 do mesmo ofício
          'Se a devolveres ao inquilino, entra como gasto no Anexo F do ano em que a devolves ({Ofício-Circulado ' +
          'n.º 20256, ponto 6|oc20256}).',
      ] },
    ] },
    { id: 'contabilista', titulo: 'Quando falar com um contabilista', blocos: [
      { p: 'O simulador não é aconselhamento fiscal. Fala com um contabilista certificado, ou confirma com a AT, antes de ' +
        'decidires, quando:' },
      { cond: [
        'O englobamento parece compensar, sobretudo com mais de um contrato.',
        'Tens outros rendimentos além de salários e pensões, ou rendimentos baixos perto do mínimo de existência.',
        'O contrato teve renovações por prazos diferentes, acabou antes do prazo, ou foi celebrado desde 2024 com uma ' +
          'renda alta para o concelho.',
        'A renda está perto dos ' + LIMITE + ' por mês, ou o contrato pode entrar no RSAA.',
        'Resides nos Açores ou na Madeira, onde as taxas do IRS são outras.',
      ] },
      { p: 'Para declarar as rendas, segue o guia «{IRS das rendas|/guias/declarar-rendas}».' },
    ] },
    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'O que este simulador é', paragrafos: [
    'Uma estimativa com as regras do IRS de 2026, lidas da lei a 7 de dezembro de 2026, com a fonte de cada regra. Não ' +
      'é aconselhamento: não conhece o teu contrato nem a tua declaração inteira.',
    'A app resume; quem declara és tu, no Portal das Finanças. Confirma cada valor antes de entregar.',
  ] },
  fecho: { titulo: 'O IRS das rendas, feito ao longo do ano', texto: 'Cria conta no Rendorium e adiciona os teus contratos ' +
    'e as rendas: a app estima a taxa de cada contrato e, no fim do ano, monta o resumo do Anexo F com o imposto ' +
    'estimado. É grátis.' },
  fontes: [
    { id: 'cirs72', nome: 'Diário da República, Código do IRS, artigo 72.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 72.º', 'Taxas especiais') },
    { id: 'cirs22', nome: 'Diário da República, Código do IRS, artigo 22.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 22.º', 'Englobamento') },
    { id: 'cirs41', nome: 'Diário da República, Código do IRS, artigo 41.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 41.º', 'Deduções') },
    { id: 'cirs68', nome: 'Diário da República, Código do IRS, artigo 68.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 68.º', 'Taxas gerais') },
    { id: 'cirs68a', nome: 'Diário da República, Código do IRS, artigo 68.º-A, versão consolidada', url: noArtigo(CIRS, 'Artigo 68.º-A', 'Taxa adicional de solidariedade') },
    // o documento consolidado mostra primeiro o texto de 2014 do artigo, com o mesmo título e a mesma epígrafe: a ligação abre no texto em vigor
    { id: 'cirs69', nome: 'Diário da República, Código do IRS, artigo 69.º, versão consolidada', url: CIRS + '#:~:text=' + noFragmento('nos casos em que haja opção pela tributação conjunta as taxas aplicáveis são as correspondentes ao rendimento coletável dividido por dois') },
    { id: 'cirs25', nome: 'Diário da República, Código do IRS, artigo 25.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 25.º', 'Rendimentos do trabalho dependente: deduções') },
    { id: 'cirs53', nome: 'Diário da República, Código do IRS, artigo 53.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 53.º', 'Pensões') },
    { id: 'cirs70', nome: 'Diário da República, Código do IRS, artigo 70.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 70.º', 'Mínimo de existência') },
    { id: 'cirs78', nome: 'Diário da República, Código do IRS, artigo 78.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 78.º', 'Deduções à coleta') },
    { id: 'cirs12b', nome: 'Diário da República, Código do IRS, artigo 12.º-B, versão consolidada', url: noArtigo(CIRS, 'Artigo 12.º-B', 'Isenção de rendimentos das categorias A e B') },
    { id: 'ebf45c', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 45.º-C, versão consolidada', url: noArtigo(EBF, 'Artigo 45.º-C', 'Rendimentos prediais no âmbito do arrendamento para habitação') },
    // KAN-354 (2026-12-19): as votações de 20 de novembro, as mesmas do guia «Renda moderada e RSAA»
    { id: 'vot20', nome: 'Assembleia da República, resultado das votações do Plenário de 20 de novembro de 2026 no Orçamento do Estado para 2027', url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?path=wbPreX3yj8FuE67BvKUN6UYawrMw5NYaeAicDLGydjBpx4IgYMOdJPR0%2b2xZik7OhTFQdCqiCDRUfr2r%2ftgE7XPs%2f%2beHgVOlWPzB1TvOW8BjWrlV1RvYRkAb89s%2f87ax32QwDrn3hM063UgQRMAyYf2udiVZFHEjSG6rP506HTDarwxg%2fNyvV5b3jUr8Rzqk4lbty3yiTB1JGN4k2HHXWyaRf28fyO28NW%2fZFOtvjD6%2bwYiffIS122U5eYW7c85Mr5ITV4ZERjM5pZIXsNaLNlcBnVT3ydsr%2f%2bDMHul374DeLt5GBUBDzYaLeN7ou7Ey9w4b7AlaSIiFqnPMZwx3yZxOMLibvqot50jNItpLB%2fwpcfA0jjox62nc4z4vUkWY4gdV%2fMQmEz7oLej5GRV5%2bQ%3d%3d&fich=Resultado+das+vota%c3%a7%c3%b5es+-+20-11-2026.pdf&Inline=true' },
    { id: 'dl97a2', nome: 'Diário da República, Decreto-Lei n.º 97/2026, de 20 de maio, artigo 2.º, versão consolidada', url: noArtigo(DL97, 'Artigo 2.º', 'Âmbito de aplicação') },
    { id: 'dl97a3', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 3.º: como se mede a renda mensal, versão consolidada', url: noArtigo(DL97, 'Artigo 3.º', 'Determinação dos valores de aquisição ou de renda mensal') },
    { id: 'dl139', nome: 'Diário da República, Decreto-Lei n.º 139/2025, de 29 de dezembro: a retribuição mínima de 2026', url: DR + 'detalhe/decreto-lei/139-2025-992879809' },
    { id: 'dl97x3', nome: 'Diário da República, Decreto-Lei n.º 97/2026, anexo III: o Regime Simplificado de Arrendamento Acessível, versão consolidada', url: noArtigo(DL97, 'Anexo III', 'Regime simplificado de arrendamento acessível') },
    { id: 'p480a', nome: 'Diário da República, Portaria n.º 480-A/2025/1, de 30 de dezembro: o indexante dos apoios sociais de 2026', url: DR + 'detalhe/portaria/480-a-2025-993056222' },
    { id: 'lei3', nome: 'Diário da República, Lei n.º 3/2019, de 9 de janeiro: as reduções pela duração de 2019', url: DR + 'detalhe/lei/3-2019-117658784' },
    { id: 'oc20268', nome: 'AT, Ofício-Circulado n.º 20268, de 12 de março de 2024: a Lei n.º 56/2023 e as rendas', url: AT_DOC + 'legislacao/instrucoes_administrativas/Documents/Oficio_circulado_20268_2024.pdf' },
    { id: 'dl97a15', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 15.º: os contratos do Programa de Apoio ao Arrendamento, versão consolidada', url: noArtigo(DL97, 'Artigo 15.º', 'Norma transitória') },
    { id: 'dl97a18', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 18.º: a produção de efeitos, versão consolidada', url: noArtigo(DL97, 'Artigo 18.º', 'Produção de efeitos') },
    { id: 'oc20217', nome: 'AT, Ofício-Circulado n.º 20217/2020: as rendas de um ano com uma renovação, período a período', url: AT_DOC + 'legislacao/instrucoes_administrativas/Documents/Oficio_Circulado_20217_2020.pdf' },
    { id: 'dlr15a', nome: 'Diário da República, Decreto Legislativo Regional n.º 15-A/2021/A, artigo 47.º: as taxas do IRS nos Açores, 30 % mais baixas', url: DR + 'detalhe/decreto-legislativo-regional/15-a-2021-164454929#:~:text=' + noFragmento('Às taxas nacionais do imposto sobre o rendimento das pessoas singulares') },
    { id: 'dlr17m', nome: 'Diário da República, Decreto Legislativo Regional n.º 17/2026/M, de 5 de novembro, artigo 2.º: os escalões do IRS na Madeira em 2026', url: DR + 'detalhe/decreto-legislativo-regional/17-2026-1191346240' },
    { id: 'cirs8', nome: 'Diário da República, Código do IRS, artigo 8.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 8.º', 'Rendimentos da categoria F') },
    { id: 'cc1075', nome: 'Diário da República, Código Civil, artigos 1075.º e 1076.º: o vencimento e a antecipação das rendas, versão consolidada', url: noArtigo(CC, 'Artigo 1075.º', 'Disposições gerais') },
    { id: 'oc20256', nome: 'AT, Ofício-Circulado n.º 20256, de 7 de junho de 2023: a tributação da caução', url: AT_DOC + 'legislacao/instrucoes_administrativas/Documents/Oficio_Circulado_20256_2023.pdf' },
    { id: 'cc1096', nome: 'Diário da República, Código Civil, artigo 1096.º, versão consolidada', url: noArtigo(CC, 'Artigo 1096.º', 'Renovação automática') },
  ],
  calculadora: {
    titulo: 'Simula o IRS das tuas rendas de 2026',
    // os salários e as pensões são dados pessoais: POST, para não ficarem no endereço (decisão do Martinho, 2026-12-07)
    metodo: 'post',
    botao: 'Simular',
    campos: [
      { nome: 'renda', grupo: 'A renda', rotulo: 'Renda por mês', tipo: 'euros', exemplo: 'Ex: 750,00',
        ajuda: 'A renda inteira do contrato, com os móveis e os serviços incluídos, mesmo que a casa seja de mais de uma pessoa.' },
      { nome: 'quota', grupo: 'A renda', rotulo: 'A tua parte do imóvel, em %', tipo: 'inteiro', min: 1, max: 100, exemplo: 'Ex: 50',
        opcional: true, ajuda: 'Em branco: 100. Se a casa é de mais de uma pessoa, a tua quota.' },
      // KAN-421 (2026-12-19): as rendas recebidas no ano, e não os meses do contrato (CIRS art. 8.º n.º 1; a D22)
      { nome: 'meses', grupo: 'A renda', rotulo: 'Rendas recebidas em 2026, em meses', tipo: 'inteiro', min: 1,
        max: MAXIMO_DE_RENDAS_NO_ANO, exemplo: 'Ex: 12', opcional: true, ajuda: 'Em branco: os meses do contrato em 2026, 12 ' +
          'se começou antes. Conta também as que recebeste adiantadas, como a primeira, na assinatura, e as em atraso que ' +
          'recebeste em 2026.' },
      { nome: 'despesas', grupo: 'A renda', rotulo: 'Despesas do ano que deduzes', tipo: 'euros', exemplo: 'Ex: 1 200,00',
        opcional: true, ajuda: 'O IMI, o condomínio, as obras de conservação e o imposto do selo pagos em 2026. Se a casa é de mais de uma pessoa, só a tua parte.' },
      { nome: 'fim', grupo: 'O contrato', rotulo: 'O arrendamento é para', tipo: 'escolha', opcoes: [
        { valor: 'hp', rotulo: 'Habitação permanente do inquilino' },
        { valor: 'hnp', rotulo: 'Habitação não permanente, como a de um estudante' },
        { valor: 'nh', rotulo: 'Loja, escritório ou outro fim' },
      ] },
      { nome: 'inicio', grupo: 'O contrato', rotulo: 'Início do contrato', tipo: 'data', exemplo: 'Ex: 01/03/2024', opcional: true,
        ajuda: 'O do contrato inicial, não o da última renovação.' },
      { nome: 'prazo', grupo: 'O contrato', rotulo: 'Prazo do contrato, em anos', tipo: 'inteiro', min: 1, max: 99, exemplo: 'Ex: 5',
        opcional: true, ajuda: 'O que o contrato diz. Em branco: sem a redução pela duração.' },
      { nome: 'declaracao', grupo: 'O englobamento', rotulo: 'Entregas o IRS', tipo: 'escolha', omissao: 'sozinho', opcoes: [
        { valor: 'sozinho', rotulo: 'Individualmente' },
        { valor: 'conjunta', rotulo: 'Em conjunto, com o cônjuge ou unido de facto' },
      ] },
      { nome: 'outros', grupo: 'O englobamento', rotulo: 'Os teus salários e pensões de 2026, brutos', tipo: 'euros',
        exemplo: 'Ex: 20 000,00', opcional: true, ajuda: 'O total do ano antes dos descontos, com os subsídios. Em branco: sem a estimativa do englobamento.' },
      { nome: 'outros2', grupo: 'O englobamento', rotulo: 'Os do cônjuge ou unido de facto, brutos', tipo: 'euros',
        exemplo: 'Ex: 15 000,00', opcional: true, ajuda: 'Só em conjunto. Escreve 0 se não tem.' },
    ],
    calcular,
  },
});
