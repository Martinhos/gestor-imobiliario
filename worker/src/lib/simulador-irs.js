/* A conta do simulador do IRS das rendas (KAN-197), sem HTML.
   ---------------------------------------
   Uma função pura (simularIrsDasRendas) recebe o que a pessoa escreveu e as
   regras do ano (lidas do web/app/irs-2026.js por lib/irs-regras.js, nunca
   copiadas) e devolve, em números, o IRS das rendas de 2026 em cada opção:
   - a renda do contrato inteiro e a quota de quem declara: a renda moderada
     mede-se pela renda inteira do contrato (DL 97/2026, art. 3.º n.º 1, «a
     totalidade do valor pago»), e o imposto é o da parte de cada
     comproprietário (CIRS art. 22.º n.º 2 b), «na proporção das respetivas
     quotas»);
   - sem englobar, a taxa especial que a lei aplica, que é sempre a mais baixa
     das que cabem (CIRS art. 72.º n.os 1 e) e 2; EBF art. 45.º-C n.º 1,
     «salvo quando seja aplicável uma taxa mais favorável»): a geral (25 %
     na habitação, 28 % no resto), a redução pela duração (n.os 3 a 5, só na
     habitação permanente) e os 10 % da renda moderada (habitação, renda até
     2,5 vezes a retribuição mínima de 2026, 2 300 € por mês);
   - o RSAA, que isenta (DL 97/2026, anexo III, art. 6.º), só como
     possibilidade: depende de condições que a conta não conhece (o limite do
     concelho, o envio ao IHRU);
   - com englobamento, uma estimativa: as rendas líquidas somam-se ao
     rendimento coletável dos salários e das pensões (cada um menos a dedução
     específica de 8,54 vezes o IAS, CIRS arts. 25.º n.º 1 a) e 53.º n.os 1 e
     2), com as taxas do art. 68.º (pelas parcelas da app, que dão a coluna B
     da lei: testes/irs-escaloes-2026.test.js), a taxa adicional de
     solidariedade do art. 68.º-A e, em conjunto, o quociente conjugal do
     art. 69.º; o IRS das rendas é o que o imposto sobe por causa delas.
   A redução pela duração segue a mesma cadeia da app (web/app/irs.js:
   irsCadeia e irsPassoDaCadeia, com os regimes de 2019 e de 2023 da versão
   e a renovação contada «ab initio» do ofício-circulado 20268/2024, pontos 7
   e 8), sobre os períodos que a conta tira do início e do prazo: o contrato
   renova-se sempre, pelo mesmo prazo ou por três anos se o prazo for mais
   curto (Código Civil, art. 1096.º n.º 1; num contrato de antes de 13 de
   fevereiro de 2019, pelo mesmo prazo, periodosDoContrato). Um ano com uma renovação a meio
   parte-se em troços, cada um com a sua taxa (os troços da app,
   irs.js:irsSegmentosDoAno), e as rendas repartem-se pelos meses a que
   respeitam, não pelos dias: a AT tributa o «rendimento respeitante» a cada
   período (OC 20217/2020, ponto III), e a app dá cada renda à taxa do troço
   do mês dela (fisco-resumo.js:fiscoTrocoDaRenda: o último troço que toca o
   mês). Os n.os 23 e 24 do art. 72.º (a renda acima
   de 150 % do limite do concelho e o bónus da renda mais baixa) não entram:
   a conta não conhece o concelho nem a renda anterior, e o guia di-lo.
   Fica aqui, e não no guia, para o servidor MCP (KAN-214) a poder chamar. */

// @ts-check
/* O que entra e o que sai da conta, para o tsc conferir (tsconfig.tipos.json).
   As regras são as da app: o tipo RegrasIrs está no web/app/irs.js. */
/** @typedef {{rendaMensal:number, quota?:number|null, meses?:number|null, despesas?:number|null, finalidade:string,
  inicio?:string|null, prazo?:number|null, conjunta?:boolean, outros?:number|null, outros2?:number|null}} DadosDasRendas */
/** @typedef {{inicio:string, fim:string}} Periodo */
/** @typedef {Periodo & {meses:number, taxa:number|null}} PeriodoComTaxa */
/** @typedef {{de:string, ate:string, dias:number, taxa:number|null, mesesNoAno?:any, motivo?:string,
  inicioDoPeriodo?:string, fimDoPeriodo?:string, meses?:number}} TrocoDoAno */

// o ano dos rendimentos que o simulador conta (a declaração de 2027)
export const ANO_DO_SIMULADOR = 2026;

/* CIRS art. 25.º n.º 1 a) e art. 53.º n.os 1 e 2: a dedução específica dos
   salários e das pensões, por titular, é 8,54 vezes o IAS (o IAS vem das
   regras do ano). Não está no irs-2026.js, que a app não precisa dela. */
export const DEDUCAO_ESPECIFICA_EM_IAS = 8.54;

/* CIRS art. 70.º n.º 1: o valor de referência do mínimo de existência é o
   maior entre 12 880 € e 1,5 × 14 × IAS. A conta não o aplica (o guia di-lo
   em «O que a estimativa deixa de fora»); serve só para avisar quem ganha
   até ele. */
export const MINIMO_DE_EXISTENCIA_EUROS = 12880;

/* CIRS art. 78.º-B n.º 1: o limite global da dedução das despesas gerais
   familiares, 250 € por sujeito passivo. Entra no L do mínimo de existência
   (art. 70.º n.os 3 e 5 c)); não está no irs-2026.js. */
export const LIMITE_DESPESAS_GERAIS_EUROS = 250;

/* CIRS art. 70.º n.º 4 a): sem mínimo de existência quando os rendimentos
   brutos de todos passam 2,2 × 14 × IAS por sujeito passivo. */
export const MINIMO_TETO_DO_AGREGADO_EM_IAS = 2.2 * 14;

/* As rendas de um ano contam no ano em que se recebem (CIRS art. 8.º n.º 1,
   «pagas ou colocadas à disposição»; a D22 da app): as adiantadas na
   assinatura (Código Civil, arts. 1075.º n.º 2 e 1076.º n.º 1) e as em
   atraso de anos antes também. O simulador não limita os meses de renda
   pelos do contrato (KAN-421); este teto é só o do campo, contra um número
   escrito mal. */
export const MAXIMO_DE_RENDAS_NO_ANO = 24;

/** @param {number} v @returns {number} */
/* Arredonda ao cêntimo, sem o 1,005 a descer.
   Recebe: v — o valor. Devolve: o valor ao cêntimo. */
export function aoCentimo(v) {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

/** @param {string} iso @param {number} anos @param {number} dias @returns {string} */
/* Uma data a n anos e d dias de outra, no calendário (sem horas).
   Recebe: iso — 'AAAA-MM-DD'; anos — inteiro; dias — inteiro (pode ser negativo).
   Devolve: 'AAAA-MM-DD'. */
function somaData(iso, anos, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  const x = new Date(Date.UTC(a + anos, m - 1, d + dias));
  return x.toISOString().slice(0, 10);
}

/** @param {string} de @param {string} ate @returns {number} */
/* Os dias entre duas datas, com as duas incluídas.
   Recebe: de, ate — 'AAAA-MM-DD'. Devolve: o número de dias (0 se ate < de). */
function diasEntre(de, ate) {
  const ms = Date.parse(ate + 'T00:00:00Z') - Date.parse(de + 'T00:00:00Z');
  return ms < 0 ? 0 : Math.round(ms / 86400000) + 1;
}

/** @param {string} ini @param {string} fim @returns {number} */
/* Meses entre duas datas com o fim incluído, como a app os conta
   (irs.js:irsMeses: 1 de janeiro a 31 de dezembro são 12).
   Recebe: ini, fim — 'AAAA-MM-DD'. Devolve: os meses inteiros. */
export function mesesEntre(ini, fim) {
  const s = ini.split('-').map(Number);
  const e = somaData(fim, 0, 1).split('-').map(Number);
  return Math.max(0, (e[0] - s[0]) * 12 + (e[1] - s[1]) - (e[2] < s[2] ? 1 : 0));
}

/* O dia em que entrou em vigor a Lei n.º 13/2019, que deu ao art. 1096.º
   n.º 1 do Código Civil os três anos mínimos da renovação; um contrato
   celebrado antes renova-se pelo mesmo prazo, como dizia a lei quando se
   celebrou (decisão do Martinho, KAN-233, igual à da app:
   web/app/contrato.js:CT_LEI_13_2019). */
export const LEI_13_2019 = '2019-02-13';

/** @param {string} inicio @param {number} prazo @param {number} ano @returns {Periodo[]} */
/* Os períodos de um contrato até ao fim de um ano: o inicial, com o prazo
   escrito, e as renovações automáticas, pelo mesmo prazo ou por três anos
   se ele for mais curto (Código Civil, art. 1096.º n.º 1); num contrato que
   começou antes de 13 de fevereiro de 2019 (LEI_13_2019), sempre pelo mesmo
   prazo. O início faz de celebração: o simulador não pergunta outra.
   Recebe: inicio — 'AAAA-MM-DD'; prazo — anos (inteiro ≥ 1); ano — o último ano.
   Devolve: [{inicio, fim}] pela ordem, o último a começar até 31 de dezembro do ano. */
export function periodosDoContrato(inicio, prazo, ano) {
  const fimDoAno = ano + '-12-31';
  const renova = prazo >= 3 || inicio < LEI_13_2019 ? prazo : 3;
  const ps = [{ inicio, fim: somaData(inicio, prazo, -1) }];
  while (ps.length < 200) {
    const de = somaData(ps[ps.length - 1].fim, 0, 1);
    if (de > fimDoAno) break;
    ps.push({ inicio: de, fim: somaData(de, renova, -1) });
  }
  return ps;
}

/** @param {RegimeIrs} reg @param {number} meses @param {number|null} ant @returns {{taxa:number}|null} */
/* O passo da cadeia num período, igual ao da app (irs.js:irsPassoDaCadeia):
   o escalão da duração no regime e a taxa, a descer porRenovacao pontos a
   partir da taxa anterior até ao mínimo do escalão, nunca acima da anterior.
   Recebe: reg — o regime ({escaloes}); meses — a duração; ant — a taxa do
   período anterior com redução, ou null.
   Devolve: {taxa}, ou null quando a duração não chega a escalão nenhum. */
function passoDaCadeia(reg, meses, ant) {
  const e = (reg.escaloes || []).slice().sort((x, y) => y.meses - x.meses).find((x) => meses >= x.meses);
  if (!e) return null;
  let t = e.taxa;
  if (ant != null && e.porRenovacao) t = Math.max(Number(e.minimo) || 0, Math.min(e.taxa, ant - e.porRenovacao));
  if (ant != null && t > ant) t = ant;
  return { taxa: t };
}

/** @param {Periodo[]} ps @param {string} celebracao @param {RegrasIrs} regras @returns {PeriodoComTaxa[]} */
/* A taxa pela duração de cada período, pela cadeia da app (irs.js:irsCadeia):
   o regime do período inicial é o da celebração, o de uma renovação o do dia
   em que ela começa; uma renovação no regime de 2023 que vem de uma redução
   do de 2019 conta os períodos de antes no regime novo, desde o início (OC
   20268/2024, pontos 7 e 8: o contrato de 2019 de 5 anos renovado em 2024
   paga 13 %).
   Recebe: ps — os períodos ([{inicio, fim}]); celebracao — 'AAAA-MM-DD'; regras — as do ano.
   Devolve: [{inicio, fim, meses, taxa}] — taxa null sem redução nesse período. */
export function cadeiaDaDuracao(ps, celebracao, regras) {
  const regs = regras.taxas.duracao || [];
  const base = Number(regras.taxas.habitacional);
  const regDe = (d) => regs.find((r) => d >= r.desde && (!r.ate || d <= r.ate)) || null;
  let /** @type {number|null} */ant = null, /** @type {RegimeIrs|null} */regAnt = null, ini = 0;
  return ps.map((p, k) => {
    const /** @type {PeriodoComTaxa} */o = { inicio: p.inicio, fim: p.fim, meses: 0, taxa: null };
    const reg = regDe(k === 0 ? celebracao : p.inicio);
    if (!reg) { ant = null; regAnt = null; ini = k + 1; return o; }
    o.meses = mesesEntre(p.inicio, p.fim);
    let a = ant;
    if (a != null && regAnt && reg !== regAnt && String(reg.desde) > String(regAnt.desde) && base > a) {
      a = null;
      for (let j = ini; j < k; j++) { const x = passoDaCadeia(reg, mesesEntre(ps[j].inicio, ps[j].fim), a); a = x ? x.taxa : null; }
    }
    const x = passoDaCadeia(reg, o.meses, a);
    if (!x) { ant = null; regAnt = null; ini = k + 1; return o; }
    o.taxa = x.taxa; ant = x.taxa; regAnt = reg;
    return o;
  });
}

/** @param {number} rc @param {RegrasIrs} regras @returns {number} */
/* O imposto pelas taxas gerais do art. 68.º, com a parcela a abater de cada
   escalão das regras (as parcelas dão a taxa média da coluna B da lei no
   limite de cada escalão), e a taxa adicional de solidariedade do art.
   68.º-A sobre o que passa cada limite.
   Recebe: rc — o rendimento coletável; regras — as do ano.
   Devolve: o imposto (sem arredondar), 0 sem rendimento. */
function impostoDeUmQuociente(rc, regras) {
  if (!(rc > 0)) return 0;
  const esc = regras.englobamento.escaloes;
  const /** @type {any} */e = esc.find((x) => x.ate == null || rc <= x.ate);
  let t = rc * e.taxa / 100 - e.parcela;
  const sol = (regras.englobamento.solidariedade || []).slice().sort((x, y) => x.acima - y.acima);
  sol.forEach((s, i) => {
    const teto = i + 1 < sol.length ? sol[i + 1].acima : Infinity;
    if (rc > s.acima) t += (Math.min(rc, teto) - s.acima) * s.taxa / 100;
  });
  return t;
}

/** @param {number} rc @param {boolean} conjunta @param {RegrasIrs} regras @returns {number} */
/* A coleta das taxas gerais de um rendimento coletável: sozinho, a do
   rendimento; em conjunto, a de metade multiplicada por dois (art. 69.º n.os
   1 e 3; o mesmo na solidariedade, art. 68.º-A n.º 3).
   Recebe: rc — o rendimento coletável; conjunta — verdadeiro em conjunto; regras — as do ano.
   Devolve: a coleta (sem arredondar). */
export function coletaPelosEscaloes(rc, conjunta, regras) {
  return conjunta ? 2 * impostoDeUmQuociente(rc / 2, regras) : impostoDeUmQuociente(rc, regras);
}

/** @param {RegrasIrs} regras @returns {number} */
/* A dedução específica de um titular de salários ou pensões: 8,54 vezes o
   IAS do ano, até ao que ganhou (arts. 25.º n.º 1 a) e 53.º n.os 1 e 2).
   Recebe: regras — as do ano. Devolve: a dedução, ao cêntimo. */
export function deducaoEspecifica(regras) {
  return aoCentimo(DEDUCAO_ESPECIFICA_EM_IAS * Number(regras.ias));
}

/** @param {RegrasIrs} regras @returns {number} */
/* O valor de referência do mínimo de existência do ano (art. 70.º n.º 1).
   Recebe: regras — as do ano (o IAS). Devolve: o valor, ao cêntimo. */
export function referenciaDoMinimo(regras) {
  return aoCentimo(Math.max(MINIMO_DE_EXISTENCIA_EUROS, 1.5 * 14 * Number(regras.ias)));
}

/** @param {RegrasIrs} regras @returns {{L:number, teto:number}} */
/* Até onde o mínimo de existência ainda abate alguma coisa a um titular só
   com salários ou pensões (art. 70.º n.os 2 e 3): o L do n.º 3 (o valor de
   referência − despesas gerais / (taxa do 1.º escalão × 3,60) + limite do
   1.º escalão / 3,60, a leitura que liga as alíneas b) e c) sem salto) e,
   pela alínea c), os rendimentos brutos em que o abatimento chega a zero:
   L + (L − limite do 1.º escalão − dedução específica) / 1,35. Em 2026,
   cerca de 15 886 €.
   Recebe: regras — as do ano. Devolve: {L, teto}, ao cêntimo. */
export function tetoDoMinimo(regras) {
  const ref = referenciaDoMinimo(regras);
  const e1 = regras.englobamento.escaloes[0];
  const L = ref - LIMITE_DESPESAS_GERAIS_EUROS / (Number(e1.taxa) / 100 * 3.6) + Number(e1.ate) / 3.6;
  return { L: aoCentimo(L), teto: aoCentimo(L + (L - Number(e1.ate) - deducaoEspecifica(regras)) / 1.35) };
}

/** @param {{de:string, ate:string}[]} trocos @param {number} mesInicial @param {number} ano @returns {number[]} */
/* Os meses de 2026 que cabem a cada troço do ano: cada mês, desde o do
   início, vai para o último troço que o toca, como a app dá cada renda à
   taxa do troço do mês dela (fisco-resumo.js:fiscoTrocoDaRenda).
   Recebe: trocos — [{de, ate}] pela ordem; mesInicial — o 1.º mês (1 a 12); ano.
   Devolve: [n] — os meses de cada troço, pela mesma ordem. */
function mesesDosTrocos(trocos, mesInicial, ano) {
  const n = trocos.map(() => 0);
  for (let m = mesInicial; m <= 12; m++) {
    const mm = String(m).padStart(2, '0');
    const ini = ano + '-' + mm + '-01', fim = ano + '-' + mm + '-31';
    let k = -1;
    trocos.forEach((t, i) => { if (t.de <= fim && t.ate >= ini) k = i; });
    if (k >= 0) n[k]++;
  }
  return n;
}

/** @param {DadosDasRendas} e @param {RegrasIrs} regras */
/* O simulador: o IRS das rendas de 2026 de um contrato em cada opção.
   Recebe: e — {rendaMensal (a do contrato inteiro), quota (a parte de quem
   declara, em %, ou null: 100), meses (as rendas recebidas em 2026, de 1 a
   MAXIMO_DE_RENDAS_NO_ANO, ou null: os meses do contrato em 2026; num contrato
   que começa depois de 2026, as recebidas adiantadas, e então obrigatório),
   despesas (ou null; a parte de quem declara), finalidade 'hp'|'hnp'|'nh', inicio 'AAAA-MM-DD' (ou
   null), prazo anos (ou null), conjunta, outros (salários e pensões brutos
   do ano, teus; null: sem estimativa do englobamento), outros2 (os do
   cônjuge, em conjunto)}; regras — as do ano (lib/irs-regras.js).
   Devolve: {erro, campo} quando os dados não fecham; senão {bruto (a parte
   da quota), quota, despesas, liquido, meses, mesesDoContrato (os meses do contrato em 2026, 0 se começa
   depois), base, duracao, moderada, rsaa, semEnglobar, englobamento, compensa, diferenca} (ver os
   comentários de cada parte; os euros ao cêntimo). */
export function simularIrsDasRendas(e, regras) {
  const ano = ANO_DO_SIMULADOR, ini = ano + '-01-01', fimDoAno = ano + '-12-31';
  const T = regras.taxas;
  if (!(e.rendaMensal > 0)) return { erro: 'Escreve a renda de um mês, maior do que zero.', campo: 'renda' };
  const quota = e.quota == null ? 100 : Number(e.quota);
  if (!(quota > 0 && quota <= 100)) return { erro: 'Escreve a tua parte do imóvel, de 1 a 100 %.', campo: 'quota' };
  if (e.prazo != null && !e.inicio) return { erro: 'Para contar a duração, escreve também o início do contrato.', campo: 'inicio' };
  if (e.meses != null && !(Number.isInteger(e.meses) && e.meses >= 1 && e.meses <= MAXIMO_DE_RENDAS_NO_ANO)) {
    return { erro: 'Escreve as rendas que recebeste em 2026, de 1 a ' + MAXIMO_DE_RENDAS_NO_ANO + ' meses.', campo: 'meses' };
  }
  // um contrato que começa depois de 2026 só tem no IRS de 2026 as rendas que se receberam adiantadas (KAN-421)
  const depois = !!e.inicio && e.inicio > fimDoAno;
  if (depois && e.meses == null) {
    return { erro: 'O contrato começa depois de 2026: escreve as rendas dele que recebeste em 2026, como a primeira, se a ' +
      'recebeste na assinatura. Se não recebeste nenhuma, nem a caução, este contrato não tem rendas no IRS de 2026.', campo: 'meses' };
  }
  // os dias do contrato em 2026 (até 31 de dezembro: a conta não sabe de um fim a meio do ano)
  const /** @type {any} */vivoDe = depois ? e.inicio : e.inicio && e.inicio > ini ? e.inicio : ini;
  const mesesDoContrato = depois ? 0 : 12 - Number(vivoDe.slice(5, 7)) + 1;
  const meses = e.meses == null ? mesesDoContrato : e.meses;
  if (e.conjunta && e.outros != null && e.outros2 == null) {
    return { erro: 'Em conjunto, escreve também os salários e as pensões do cônjuge ou unido de facto (0 se não tem).', campo: 'outros2' };
  }
  // a parte de quem declara (CIRS art. 22.º n.º 2 b)); a renda moderada testa-se mais abaixo com a renda inteira
  const bruto = aoCentimo(e.rendaMensal * meses * quota / 100);
  const despesas = aoCentimo(Math.max(0, e.despesas || 0));
  const liquido = aoCentimo(Math.max(0, bruto - despesas));
  const habitacao = e.finalidade === 'hp' || e.finalidade === 'hnp';
  const base = habitacao ? Number(T.habitacional) : Number(T.naoHabitacional);

  // a redução pela duração: os períodos que vivem em 2026, cada um com a sua taxa da cadeia
  const /** @type {{aplica:boolean, motivo:string, trocos:TrocoDoAno[], taxa:number|null, imposto?:number}} */duracao = { aplica: false, motivo: '', trocos: [], taxa: null };
  if (e.finalidade !== 'hp') duracao.motivo = e.finalidade === 'hnp' ? 'nao-permanente' : 'nao-habitacional';
  else if (!e.inicio || e.prazo == null) duracao.motivo = 'sem-dados';
  else {
    const ps = periodosDoContrato(e.inicio, e.prazo, ano);
    const cad = cadeiaDaDuracao(ps, e.inicio, regras);
    // as rendas adiantadas de um contrato que começa depois de 2026 são as do período inicial
    const vivos = depois ? cad.slice(0, 1) : cad.filter((p) => p.inicio <= fimDoAno && p.fim >= vivoDe);
    duracao.trocos = vivos.map((p) => {
      const de = p.inicio > vivoDe ? p.inicio : vivoDe, ate = depois ? p.fim : p.fim < fimDoAno ? p.fim : fimDoAno;
      const reducao = p.taxa != null && p.taxa < Number(T.habitacional) ? p.taxa : null;
      return { de, ate, dias: diasEntre(de, ate), inicioDoPeriodo: p.inicio, fimDoPeriodo: p.fim, meses: p.meses, taxa: reducao };
    });
    duracao.aplica = duracao.trocos.some((t) => t.taxa != null);
    duracao.motivo = duracao.aplica ? 'aplica' : (Number(e.prazo) < 5 ? 'curto' : 'sem-reducao');
    duracao.taxa = duracao.aplica ? Math.min(...duracao.trocos.filter((t) => t.taxa != null).map(/** @param {any} t */(t) => t.taxa)) : null;
  }

  // os 10 % da renda moderada (EBF art. 45.º-C): habitação, renda do mês até ao limite, rendas até ao último ano;
  // a renda do mês é a do contrato inteiro, seja qual for a quota (DL 97/2026, art. 3.º n.º 1)
  const M = T.rendaModerada;
  const /** @type {{aplica:boolean, motivo:string, taxa:any, limite:number|null, imposto?:number|null}} */moderada = { aplica: false, motivo: '', taxa: M ? Number(M.taxa) : null, limite: M ? Number(M.limiteMensal) : null };
  if (!M || ano > Number(M.ate)) moderada.motivo = 'sem-regra';
  else if (!habitacao) moderada.motivo = 'nao-habitacional';
  else if (Math.round(e.rendaMensal * 100) > Math.round(M.limiteMensal * 100)) moderada.motivo = 'acima';
  else { moderada.aplica = true; moderada.motivo = 'aplica'; }

  // a taxa de cada troço sem englobar: a mais baixa das que cabem
  const ateDe = depois ? vivoDe : fimDoAno;
  const trocos = (duracao.trocos.length ? duracao.trocos : [{ de: vivoDe, ate: ateDe, dias: diasEntre(vivoDe, ateDe), taxa: null }]).map((t) => {
    let taxa = base, motivo = 'base';
    if (t.taxa != null && t.taxa < taxa) { taxa = t.taxa; motivo = 'duracao'; }
    if (moderada.aplica && moderada.taxa < taxa) { taxa = moderada.taxa; motivo = 'moderada'; }
    return { de: t.de, ate: t.ate, dias: t.dias, taxa, motivo };
  });
  // as rendas de cada troço: os meses a que respeitam (OC 20217/2020, ponto III), não os dias
  // (num contrato que começa depois de 2026, as rendas recebidas são todas do primeiro troço)
  const nMeses = depois ? trocos.map((t, i) => (i === 0 ? 1 : 0)) : mesesDosTrocos(trocos, Number(vivoDe.slice(5, 7)), ano);
  trocos.forEach((t, i) => { t.mesesNoAno = nMeses[i]; });
  if (duracao.trocos.length) duracao.trocos.forEach((t, i) => { t.mesesNoAno = nMeses[i]; });
  const mesesTotal = nMeses.reduce((s, n) => s + n, 0) || 1;
  const taxaMedia = trocos.reduce((s, t) => s + t.taxa * t.mesesNoAno, 0) / mesesTotal;
  const impostoA = (taxa) => aoCentimo(liquido * taxa / 100);
  const semEnglobar = {
    taxa: aoCentimo(taxaMedia), trocos,
    motivo: trocos.length === 1 ? trocos[0].motivo : 'trocos',
    imposto: aoCentimo(trocos.reduce((s, t) => s + liquido * t.mesesNoAno / mesesTotal * t.taxa / 100, 0)),
  };
  if (duracao.aplica) duracao.imposto = aoCentimo(duracao.trocos.reduce((s, t) => s + liquido * t.mesesNoAno / mesesTotal * (t.taxa != null ? t.taxa : base) / 100, 0));
  moderada.imposto = moderada.aplica ? impostoA(moderada.taxa) : null;

  // o RSAA: contratos de habitação com o prazo mínimo; num celebrado antes do início dele ('antes') a lei não diz se
  // pode entrar (DL 97/2026, art. 18.º n.º 1 c) e anexo III, art. 6.º n.os 3 e 4: KAN-428), e o guia di-lo por confirmar
  const /** @type {any} */R = (regras.isencoes || []).find((x) => x.id === 'rsaa');
  const /** @type {{possivel:boolean, motivo:string, desde:string|null, prazoMinimoMeses:number|null}} */rsaa = { possivel: false, motivo: '', desde: R ? R.desde : null, prazoMinimoMeses: null };
  if (!R) rsaa.motivo = 'sem-regra';
  else if (!habitacao) rsaa.motivo = 'nao-habitacional';
  else if (!e.inicio) rsaa.motivo = 'sem-data';
  else if (e.inicio < R.desde) rsaa.motivo = 'antes';
  else {
    const minimo = R.prazoMinimo ? Number(R.prazoMinimo[e.finalidade]) : 0;
    rsaa.prazoMinimoMeses = minimo || null;
    if (e.prazo != null && minimo && e.prazo * 12 < minimo) rsaa.motivo = 'prazo';
    else { rsaa.possivel = true; rsaa.motivo = 'possivel'; }
  }

  // o englobamento estimado: o que as rendas fazem subir o imposto dos salários e das pensões
  let /** @type {any} */englobamento = null;
  if (e.outros != null) {
    const ded = deducaoEspecifica(regras);
    const titulares = e.conjunta ? [e.outros, e.outros2 || 0] : [e.outros];
    const rcOutros = aoCentimo(titulares.reduce((s, a) => s + Math.max(0, a - ded), 0));
    const rcCom = aoCentimo(rcOutros + liquido);
    const sem = aoCentimo(coletaPelosEscaloes(rcOutros, !!e.conjunta, regras));
    const com = aoCentimo(coletaPelosEscaloes(rcCom, !!e.conjunta, regras));
    const imposto = aoCentimo(com - sem);
    englobamento = { deducao: ded, rcOutros, rcCom, impostoSem: sem, impostoCom: com, imposto, conjunta: !!e.conjunta,
      taxa: liquido > 0 ? aoCentimo(imposto / liquido * 100) : 0 };
  }

  let /** @type {string|null} */compensa = null, /** @type {number|null} */diferenca = null;
  if (englobamento) {
    diferenca = aoCentimo(Math.abs(englobamento.imposto - semEnglobar.imposto));
    compensa = diferenca < 1 ? 'igual' : englobamento.imposto < semEnglobar.imposto ? 'englobar' : 'nao-englobar';
  }
  return { ano, bruto, quota, despesas, liquido, meses, mesesDoContrato, base, duracao, moderada, rsaa, semEnglobar, englobamento, compensa, diferenca };
}
