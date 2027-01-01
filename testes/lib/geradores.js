// Os geradores dos testes de propriedades: em vez de um caso escrito à mão,
// uma regra que tem de valer sempre, corrida em centenas de casos tirados à
// sorte. Sem dependências: o sorteio é um mulberry32 com semente, e cada
// escolha fica numa fita de números de 0 a 1. Um número mais perto de 0 dá
// sempre a escolha mais simples (a lista vazia, o primeiro valor, «não»), e é
// por isso que encolher um caso é cortar e baixar números da fita e voltar a
// gerar: o que sai é sempre um caso que o gerador podia ter feito.
//
// A bateria corre sementes fixas, para não ser verde num dia e vermelha no
// outro. À mão, por variáveis de ambiente:
//   SEMENTE=17:4 node --test testes/propriedades-fusao.test.js   só esse caso
//   SEMENTE_BASE=nova CASOS=5000 node --test …                   casos novos
// No PowerShell, a variável põe-se antes: $env:SEMENTE='17:4'; node --test …
//
// Os estados são os que a app grava: datas que existem, nada antes da compra,
// quotas que somam 100, ids únicos. Quem os usa passa-os pelas normalizações
// da app (dados.js:normTx e as outras) antes de os dar por bons.

import { describe, test } from 'node:test';

// Quantos casos corre cada regra, e a partir de que semente.
const CASOS = Math.max(1, Number(process.env.CASOS) || 1000);
const BASE = process.env.SEMENTE_BASE === 'nova' ? Date.now() % 1e9 : Number(process.env.SEMENTE_BASE) || 1;

// O tamanho do maior caso. Os primeiros da corrida são os mais pequenos, e há
// mais pequenos do que grandes: correm depressa e acham quase tudo.
const TAMANHO_MAX = 8;

// Em que parte dos casos uma regra tem de ter o que conferir: abaixo disto
// passa sem provar nada, e é o gerador que tem de mudar.
const MINIMO_CONFERIDO = 0.05;

// Quantas vezes se volta a gerar e a correr um caso para o encolher.
const PASSOS_DE_ENCOLHER = 600;

/* O sorteio de um caso: cada pedido tira um número da fita, ou da semente
   quando não há fita, e junta-o à fita que fica.
   Recebe: semente — um inteiro; tamanho — até onde crescem as listas; fita
   (opcional) — os números a repetir (acabada, saem zeros).
   Devolve: {tamanho, fita, num, int, sim, de, vezes, lista}. */
export function sorteio(semente, tamanho, fita) {
  let s = semente >>> 0, i = 0;
  const g = { tamanho, fita: [] };
  g.num = () => {
    let v;
    if (fita) v = i < fita.length ? fita[i] : 0;
    else {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      v = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    i++; g.fita.push(v);
    return v;
  };
  g.int = (a, b) => a + Math.floor(g.num() * (b - a + 1));        // de a a b, os dois incluídos
  g.sim = (p = 0.5) => g.num() >= 1 - p;                          // «sim» com a probabilidade p
  g.de = (valores) => valores[g.int(0, valores.length - 1)];      // um da lista; o primeiro é o mais simples
  g.vezes = (max) => g.int(0, Math.min(max, g.tamanho));          // quantos, conforme o tamanho do caso
  g.lista = (n, fazer) => Array.from({ length: n }, (_, k) => fazer(k));
  return g;
}

/* Encolhe a fita de um caso que falha: corta blocos, põe números a zero e
   baixa-os a metade, e fica com cada passo que continua a falhar.
   Recebe: fita — a do caso; falha — função (fita) => promessa de true quando o
   caso dela ainda falha.
   Devolve: promessa da fita encolhida. */
export async function encolher(fita, falha) {
  let melhor = fita.slice(), passos = 0;
  const tenta = async (f) => {
    if (passos++ >= PASSOS_DE_ENCOLHER) return false;
    if (!(await falha(f))) return false;
    melhor = f;
    return true;
  };
  for (let mudou = true; mudou && passos < PASSOS_DE_ENCOLHER;) {
    mudou = false;
    for (let n = Math.max(1, melhor.length >> 1); n >= 1; n >>= 1) {
      for (let i = 0; i + n <= melhor.length && passos < PASSOS_DE_ENCOLHER;) {
        if (await tenta(melhor.slice(0, i).concat(melhor.slice(i + n)))) mudou = true; else i += n;
      }
    }
    for (let i = 0; i < melhor.length && passos < PASSOS_DE_ENCOLHER; i++) {
      if (!melhor[i]) continue;
      const com = (v) => melhor.slice(0, i).concat([v], melhor.slice(i + 1));
      if (await tenta(com(0)) || await tenta(com(melhor[i] / 2))) mudou = true;
    }
  }
  return melhor;
}

/* Um conjunto de regras sobre o mesmo género de caso. Cada caso gera-se e
   corre-se uma vez, e todas as regras se conferem sobre o que deu; cada regra
   é um teste com o nome dela. Uma que falha encolhe o seu caso e diz a
   semente, como a correr sozinha, e o caso.
   Recebe: nome — o do grupo; ficheiro — o do teste, para o comando; o —
   {gerar: (g) => caso (só JSON), correr: (caso) => o que se confere (ou a
   promessa), regras: {nome: (caso, resultado) => lança quando não se cumpre,
   e devolve false quando o caso não tem nada que ela confira},
   casos (opcional), antes (opcional) — corre uma vez antes dos casos}.
   Devolve: nada. */
export function propriedades(nome, ficheiro, o) {
  const so = /^(\d+):(\d+)$/.exec(process.env.SEMENTE || '');
  const casos = so ? 1 : process.env.CASOS ? CASOS : o.casos || CASOS;
  const nomes = Object.keys(o.regras), falhas = {}, conferidos = {};
  let corrida = null;

  // o que falha num caso: {regra: erro}; um erro ao gerar ou a correr é de todas
  const conferir = async (g, quais) => {
    const erros = {};
    let caso, r;
    try { caso = o.gerar(g); r = o.correr(caso); if (r && typeof r.then === 'function') r = await r; } catch (e) {
      quais.forEach((k) => { erros[k] = e; });
      return { caso, erros };
    }
    quais.forEach((k) => { try { if (o.regras[k](caso, r) !== false) conferidos[k] = (conferidos[k] || 0) + 1; } catch (e) { erros[k] = e; } });
    return { caso, erros };
  };

  const correrTudo = async () => {
    if (o.antes) await o.antes();
    for (let i = 0; i < casos; i++) {
      const vivas = nomes.filter((k) => !falhas[k]);
      if (!vivas.length) return;
      const semente = so ? Number(so[1]) : BASE + i, tamanho = so ? Number(so[2]) : 1 + Math.floor((i / casos) ** 2 * TAMANHO_MAX);
      const g = sorteio(semente, tamanho), { erros } = await conferir(g, vivas);
      for (const k of Object.keys(erros)) {
        const fita = await encolher(g.fita, async (f) => !!(await conferir(sorteio(0, tamanho, f), [k])).erros[k]);
        const fim = await conferir(sorteio(0, tamanho, fita), [k]), erro = fim.erros[k] || erros[k];
        falhas[k] = new Error('não se cumpre com a semente ' + semente + ':' + tamanho + ' (caso ' + (i + 1) + ' de ' + casos + ').\n' +
          'Só este caso: SEMENTE=' + semente + ':' + tamanho + ' node --test ' + ficheiro + '\n' +
          "No PowerShell: $env:SEMENTE='" + semente + ':' + tamanho + "'; node --test " + ficheiro + '\n' +
          'O que falhou: ' + ((erro && erro.message) || erro) + '\n' +
          'O caso, encolhido: ' + JSON.stringify(fim.caso), { cause: erro });
      }
    }
  };

  describe(nome, () => {
    nomes.forEach((k) => test(k + ' (' + casos + (casos === 1 ? ' caso' : ' casos') + ', semente ' + (so ? so[0] : BASE) + ')', async (t) => {
      await (corrida = corrida || correrTudo());
      if (falhas[k]) throw falhas[k];
      const n = conferidos[k] || 0;
      t.diagnostic('com o que conferir em ' + n + ' de ' + casos + (casos === 1 ? ' caso' : ' casos'));
      if (casos >= Math.min(200, o.casos || 200) && n < casos * MINIMO_CONFERIDO) throw new Error('a regra só teve o que conferir em ' + n + ' de ' + casos + ' casos: o gerador deixou de lá chegar');
    }));
  });
}

/* Um dia à sorte entre dois, sem passar pelo fuso do processo.
   Recebe: g — o sorteio; de, ate — 'AAAA-MM-DD' (o mais simples é o de).
   Devolve: 'AAAA-MM-DD'. */
export function dia(g, de, ate) {
  const n = (x) => Date.UTC(Number(x.slice(0, 4)), Number(x.slice(5, 7)) - 1, Number(x.slice(8, 10))) / 86400000;
  return new Date(g.int(n(de), n(ate)) * 86400000).toISOString().slice(0, 10);
}

// Os textos que uma pessoa escreve num nome, num comentário ou numa morada.
export const TEXTOS = ['Um', 'Dois', 'Rua da Prata, 12', 'çã «é»', 'constructor', '0', 'a\nb', '🏠'];

// Os valores em euros, dos redondos aos que obrigam a arredondar.
export const VALORES = [100, 1000, 0.01, 33.33, 1250.5, 0.1, 99999.99, 7];

/* As quotas de um imóvel entre os donos com conta: a partes iguais (sem
   números escritos) ou escritas e a somar 100.
   Recebe: g — o sorteio; donos — os ids.
   Devolve: {id: percentagem}, ou {} para partes iguais. */
export function quotas(g, donos) {
  if (donos.length < 2 || !g.sim(0.6)) return {};
  const out = {};
  let falta = 100;
  donos.forEach((d, i) => {
    const q = i === donos.length - 1 ? falta : g.int(0, 4) * Math.floor(falta / 4);
    out[d] = q; falta -= q;
  });
  return out;
}

/* As tarefas de um imóvel ou de um contrato, com secções.
   Recebe: g — o sorteio; pre — o que os ids levam à frente.
   Devolve: {seccoes, itens}, como o dados.js:normTarefas as guarda. */
function tarefas(g, pre) {
  const seccoes = g.lista(g.vezes(2), (k) => ({ id: pre + 's' + k, nome: g.de(TEXTOS), pai: '' }));
  return { seccoes, itens: g.lista(g.vezes(4), (k) => ({ id: pre + 't' + k, nome: g.de(TEXTOS), seccao: seccoes.length && g.sim() ? seccoes[0].id : '', feita: g.sim(0.3) })) };
}

/* Um imóvel com o que lá se guarda: fotos, tarefas, quartos e hipotecas.
   Recebe: g — o sorteio; id; donos — os ids dos donos com conta.
   Devolve: o imóvel por normalizar (dados.js:normProp). */
export function imovel(g, id, donos) {
  const quartos = g.sim(0.3);
  return {
    id, name: g.de(TEXTOS), use: 'investimento', ownerIds: donos.slice(), ownerShares: quotas(g, donos),
    purchaseDate: g.sim(0.5) ? '2020-01-01' : '', notes: g.sim(0.3) ? g.de(TEXTOS) : '', value: g.sim(0.3) ? g.de(VALORES) : 0,
    imi: g.sim(0.4) ? g.de(VALORES) : 0, condominio: g.sim(0.4) ? g.de(VALORES) : 0, seguro: g.sim(0.2) ? g.de(VALORES) : 0,
    rentalMode: quartos ? 'quartos' : 'inteiro', rooms: quartos ? g.lista(1 + g.vezes(2), (k) => ({ id: id + 'q' + k, name: 'Quarto ' + (k + 1) })) : [],
    photos: g.lista(g.vezes(3), (k) => ({ id: id + 'f' + k, name: 'foto' + k + '.jpg', size: 10 })),
    loans: g.lista(g.vezes(2), (k) => ({ id: id + 'L' + k, name: 'Hipoteca ' + (k + 1), outstanding: 50000, capitalInicio: 50000, years: 20, type: 'fixa', rate: 3,
      start: dia(g, '2020-02-01', '2026-12-01'), autoRec: !g.sim(0.15) })),
    tarefas: tarefas(g, id),
  };
}

/* Um contrato de arrendamento de um imóvel.
   Recebe: g — o sorteio; id; casa — o imóvel; hoje — 'AAAA-MM-DD'; inquilino — o id.
   Devolve: o contrato por normalizar (dados.js:normContract). */
export function contrato(g, id, casa, hoje, inquilino) {
  const ano = Number(hoje.slice(0, 4)), start = dia(g, (ano - 1) + '-01-01', (ano + 1) + '-03-01');
  return {
    id, name: g.sim(0.3) ? g.de(TEXTOS) : '', propertyId: casa.id, roomId: casa.rooms.length ? g.de(casa.rooms).id : null,
    tenantIds: [inquilino], rent: g.de([500, 750.5, 1000, 333.33]), payDay: g.de([1, 8, 28, 31]), payDayTo: g.sim(0.3) ? 31 : 0,
    start, end: g.sim(0.6) ? dia(g, start, (ano + 2) + '-12-31') : '', active: !g.sim(0.1), autoRec: !g.sim(0.1), advance: g.sim(0.2) ? 2 : 0,
    iban: g.sim(0.3) ? 'PT50' : '', inventory: g.lista(g.vezes(3), (k) => ({ id: id + 'i' + k, name: g.de(TEXTOS), qty: 1, state: 'usado' })),
    keys: g.lista(g.vezes(2), (k) => ({ id: id + 'k' + k, name: 'Porta', qty: 2 })),
  };
}

/* Como se reparte um movimento entre os donos: pelas quotas (null) ou à mão.
   Recebe: g — o sorteio; donos — os ids.
   Devolve: null ou {mode: 'percent', parts}. */
export function divisao(g, donos) {
  if (!g.sim(0.4)) return null;
  const parts = {};
  donos.forEach((d, i) => { parts[d] = donos.length === 1 ? 100 : i === 0 ? 70 : i === 1 ? 30 : 0; });
  return { mode: 'percent', parts };
}

/* Um movimento de um imóvel: uma renda de um contrato dele ou uma despesa.
   Recebe: g — o sorteio; id; casa — o imóvel; cts — os contratos dele; hoje.
   Devolve: o movimento por normalizar (dados.js:normTx). */
export function movimento(g, id, casa, cts, hoje) {
  const c = cts.length && g.sim(0.6) ? g.de(cts) : null, ano = Number(hoje.slice(0, 4));
  const data = dia(g, (ano - 1) + '-01-01', hoje);
  const cat = c ? ['Rendas', 'Renda mensal'] : g.de([['Condomínio', 'Quota mensal'], ['Impostos', 'IMI'], ['Obras e benfeitorias', 'Pintura']]);
  return {
    id, kind: c ? 'income' : 'expense', propertyId: casa.id, contractId: c ? c.id : null, amount: g.de(VALORES), date: data,
    label: g.de(TEXTOS), category: cat[0], sub: cat[1], periodo: c && g.sim() ? data.slice(0, 7) : '', notes: g.sim(0.2) ? g.de(TEXTOS) : '',
    paidBy: casa.ownerIds.length && g.sim(0.3) ? g.de(casa.ownerIds) : null, split: divisao(g, casa.ownerIds), tags: g.sim(0.2) ? ['Estimativa'] : [],
  };
}

/* Uma carteira pequena: imóveis, inquilinos, contratos, movimentos e
   planeados feitos à mão. Os automáticos saem depois, da própria app
   (planeados.js:syncAllContractRecs e as irmãs).
   Recebe: g — o sorteio; hoje — 'AAAA-MM-DD'; donos — os ids dos donos.
   Devolve: {properties, tenants, contracts, transactions, recurring}. */
export function carteira(g, hoje, donos) {
  const properties = g.lista(g.sim(0.2) ? 2 : 1, (k) => imovel(g, 'H' + k, donos));
  const tenants = [], contracts = [];
  properties.forEach((p) => g.lista(g.de([0, 1, 1, 2]), () => {
    const n = contracts.length;
    tenants.push({ id: 'I' + n, name: g.de(TEXTOS), houseId: p.id });
    contracts.push(contrato(g, 'C' + n, p, hoje, 'I' + n));
  }));
  const transactions = g.lista(g.vezes(3), (k) => { const p = g.de(properties); return movimento(g, 'T' + k, p, contracts.filter((c) => c.propertyId === p.id), hoje); });
  const recurring = g.lista(g.vezes(1), (k) => ({ id: 'M' + k, name: g.de(TEXTOS), every: g.de(['month', 'year', 'week']), next: dia(g, hoje, hoje.slice(0, 4) + '-12-31'),
    tx: Object.assign(movimento(g, '', g.de(properties), [], hoje), { date: '' }) }));
  return { properties, tenants, contracts, transactions, recurring };
}

/* Põe os contratos de uma carteira a andar, como numa casa que já se arrenda:
   as rendas de cada mês registadas até ao anterior (ou até ao de hoje), e as
   três situações em que a data da próxima renda depende do que um cargo pode
   não mostrar — a casa comprada com o inquilino lá dentro, o contrato que
   acaba antes da renda seguinte, e o que continua depois do termo.
   Recebe: g — o sorteio; d — a carteira (altera-a); hoje — 'AAAA-MM-DD'.
   Devolve: a mesma carteira. */
export function arrendar(g, d, hoje) {
  const mais = (mes, n) => { const k = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1 + n; return Math.floor(k / 12) + '-' + String(k % 12 + 1).padStart(2, '0'); };
  const este = hoje.slice(0, 7);
  d.contracts.forEach((c) => {
    const jeito = g.de(['normal', 'comprada', 'acaba', 'continua', 'por pagar']), casa = d.properties.find((p) => p.id === c.propertyId);
    if (jeito === 'por pagar') return;
    Object.assign(c, { active: true, autoRec: true, advance: 0, payDay: g.de([1, 8, 28]), payDayTo: 0 });
    let de = mais(este, -g.int(1, 12));
    c.start = de + '-01';
    c.end = jeito === 'acaba' ? este + '-28' : jeito === 'continua' ? mais(este, -1) + '-15' : g.sim() ? mais(este, 24) + '-01' : '';
    if (jeito === 'comprada') { c.start = '2015-01-01'; casa.purchaseDate = de + '-01'; }
    for (const ate = jeito === 'continua' ? este : mais(este, -1); de <= ate; de = mais(de, 1)) {
      d.transactions.push({ id: c.id + 'r' + de, kind: 'income', propertyId: c.propertyId, contractId: c.id, amount: c.rent, date: de + '-02', periodo: de,
        label: 'Renda', category: 'Rendas', sub: 'Renda mensal', notes: '', paidBy: null, split: null, tags: [] });
    }
  });
  return d;
}

// O que se muda num registo de cada lista: [campo, valores]. O campo com
// ponto vive dentro de outro (o tx de um planeado).
const CAMPOS_A_MUDAR = {
  properties: [['name', TEXTOS], ['notes', TEXTOS], ['value', VALORES], ['imi', VALORES], ['address', TEXTOS]],
  contracts: [['rent', [600, 901.25]], ['notes', TEXTOS], ['iban', ['PT50', 'PT51']], ['name', TEXTOS], ['deposit', VALORES], ['fisco.numero', ['111', '222']]],
  transactions: [['amount', VALORES], ['label', TEXTOS], ['notes', TEXTOS], ['recibo', [true, false]], ['tags', [['Obras'], [], ['Obras', 'Estimativa']]]],
  recurring: [['name', TEXTOS], ['muted', [true, false]], ['tx.notes', TEXTOS], ['tx.amount', VALORES], ['next', ['2027-02-01', '2027-03-01']]],
  tenants: [['name', TEXTOS], ['phone', ['910000000', '920000000']], ['notes', TEXTOS]],
};

// As listas com ids de cada registo, e o que se junta e muda nelas.
const QUANTOS = [1, 2, 3];
const LISTAS_DE_ITENS = {
  properties: [['tarefas.itens', { nome: TEXTOS, feita: [true, false] }], ['photos', { name: TEXTOS, size: VALORES }], ['rooms', { name: TEXTOS, notes: TEXTOS }], ['loans', { name: TEXTOS, years: QUANTOS }]],
  contracts: [['inventory', { name: TEXTOS, qty: QUANTOS }], ['keys', { name: TEXTOS, qty: QUANTOS }]],
};

/* A lista em que os dois aparelhos mexem ao mesmo tempo: é aí que a fusão
   trabalha, e à sorte entre todas quase nunca calhava a mesma aos dois.
   Recebe: g — o sorteio; listas — os nomes das listas de registos do caso.
   Devolve: {lista, campo}, ou null (cada edição escolhe a sua). */
export function foco(g, listas) {
  const com = listas.filter((l) => LISTAS_DE_ITENS[l]);
  if (!com.length || !g.sim(0.7)) return null;
  const lista = g.de(com);
  return { lista, campo: g.de(LISTAS_DE_ITENS[lista])[0] };
}

/* O valor de um campo, com pontos para os de dentro.
   Recebe: o — o objeto; campo — 'name' ou 'tarefas.itens'.
   Devolve: o valor, ou undefined. */
export const ler = (o, campo) => campo.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);

/* As edições de um aparelho sobre uma base: mudar um campo, juntar ou apagar
   um registo, e juntar, mudar, apagar ou trocar a ordem dos itens de uma
   lista. São dados, para se lerem num caso que falha; aplica-as o editar.
   Recebe: g — o sorteio; d — a base de onde se parte; quem — a letra do
   aparelho (os ids do que ele junta começam por ela); hoje; o (opcional) —
   {max: quantas, no máximo; registos: false para não juntar nem apagar
   registos; foco: onde mexer de preferência (foco)}.
   Devolve: a lista das edições. */
export function edicoes(g, d, quem, hoje, o) {
  const op = Object.assign({ max: 4, registos: true }, o), out = [];
  const listas = Object.keys(CAMPOS_A_MUDAR).filter((l) => (d[l] || []).length);
  if (!listas.length) return out;
  const n = g.int(0, Math.min(op.max, g.tamanho + 1));
  for (let k = 0; k < n; k++) {
    const noFoco = !!op.foco && listas.includes(op.foco.lista) && g.sim(0.7), lista = noFoco ? op.foco.lista : g.de(listas);
    const x = noFoco ? d[lista][0] : g.de(d[lista]), campos = LISTAS_DE_ITENS[lista], modo = noFoco ? 1 : g.num();
    if (modo >= 0.5 && campos) {
      const [campo, subs] = noFoco ? campos.find((c) => c[0] === op.foco.campo) : g.de(campos), sub = g.de(Object.keys(subs)), nome = Object.keys(subs)[0], itens = ler(x, campo) || [], jeito = itens.length ? g.int(0, 3) : 1;
      const it = itens.length ? g.de(itens).id : '';
      if (jeito === 0) out.push({ faz: 'mudar item', lista, id: x.id, campo, item: it, sub, valor: sub === nome ? g.de(TEXTOS) + quem : g.de(subs[sub]) });
      else if (jeito === 1) out.push({ faz: 'juntar item', lista, id: x.id, campo, valor: Object.assign({ id: quem + k, [nome]: g.de(TEXTOS) }, campo === 'loans' ? { outstanding: 1000, capitalInicio: 1000 } : {}) });
      else if (jeito === 2) out.push({ faz: 'apagar item', lista, id: x.id, campo, item: it });
      else out.push({ faz: 'trocar a ordem', lista, id: x.id, campo });
    } else if (modo >= 0.35 && op.registos) {
      if (g.sim() && lista !== 'properties' && lista !== 'tenants') out.push({ faz: 'apagar', lista, id: x.id });
      else out.push({ faz: 'juntar', lista: 'transactions', valor: movimento(g, quem + 'T' + k, d.properties[0], [], hoje) });
    } else {
      const [campo, valores] = g.de(CAMPOS_A_MUDAR[lista]);
      out.push({ faz: 'mudar', lista, id: x.id, campo, valor: g.de(valores) });
    }
  }
  return out;
}

/* Aplica as edições a uma base. O que já lá não está salta-se: o outro lado
   pode tê-lo apagado entretanto.
   Recebe: d — a base (muda-se); es — as edições.
   Devolve: d. */
export function editar(d, es) {
  const copia = (v) => JSON.parse(JSON.stringify(v));
  es.forEach((e) => {
    const l = d[e.lista];
    if (e.faz === 'juntar') { l.push(copia(e.valor)); return; }
    const x = l.find((y) => y.id === e.id);
    if (!x) return;
    if (e.faz === 'apagar') { d[e.lista] = l.filter((y) => y !== x); return; }
    const passos = e.campo.split('.'), fim = passos.pop(), pai = passos.reduce((v, k) => v[k], x);
    if (e.faz === 'mudar') { pai[fim] = copia(e.valor); return; }
    const itens = pai[fim];
    if (e.faz === 'juntar item') itens.push(copia(e.valor));
    else if (e.faz === 'trocar a ordem') itens.reverse();
    else if (e.faz === 'apagar item') pai[fim] = itens.filter((y) => y.id !== e.item);
    else itens.filter((y) => y.id === e.item).forEach((y) => { y[e.sub] = e.valor; });
  });
  return d;
}

/* O que um lado fez e o outro não tocou, lido das edições: é o que tem de
   estar no fim, qualquer que seja a ordem em que os dois sincronizam.
   Recebe: minhas, outras — as edições de um lado e do outro.
   Devolve: lista de {faz, lista, id, campo?, item?, sub?, valor?}, só com a
   última palavra de quem editou. */
export function soDeUmLado(minhas, outras) {
  const mesmo = (a, b) => a.lista === b.lista && a.id === b.id;
  const apaga = (es, e) => es.some((x) => x.faz === 'apagar' && mesmo(x, e));
  return minhas.filter((e, i) => {
    const depois = minhas.slice(i + 1);
    if (e.faz === 'trocar a ordem') return false;
    if (e.faz === 'juntar') return true;
    if (e.faz === 'apagar') return !outras.some((x) => mesmo(x, e));
    if (apaga(minhas, e) || apaga(outras, e)) return false;
    const toca = (x) => mesmo(x, e) && x.campo === e.campo && (e.faz === 'mudar' || (!!x.item && x.item === e.item && (x.faz !== e.faz || x.sub === e.sub)));
    return !depois.some(toca) && !minhas.slice(0, i).some((x) => toca(x) && x.faz === 'apagar item') && !outras.some(toca);
  });
}

// As receitas e as despesas que o Anexo F lê, pelo nome de origem; as
// primeiras são as mais comuns. O terceiro valor é a coluna das despesas que
// se deduzem (irs-papeis.js:irsColunaDe), ou o que elas são.
export const RECEITAS = [['Rendas', 'Renda mensal'], ['Rendas', 'Renda em atraso'], ['Rendas', 'Caução'], ['Rendas', 'Indemnização'],
  ['Rendas', 'Outras receitas prediais'], ['Reembolsos', 'Inquilino'], ['Outras receitas', ''], ['Reembolsos', 'Seguro']];
export const DESPESAS = [['Condomínio', 'Quota mensal', 'condominio'], ['Impostos', 'IMI', 'imi'], ['Impostos', 'Taxas municipais', 'taxas'],
  ['Impostos', 'Imposto do selo', 'selo'], ['Gestão e mediação', 'Gestão do imóvel', 'outros'], ['Obras e benfeitorias', 'Pintura', 'conservacao'],
  ['Mobiliário e equipamento', 'Mobiliário', 'nao'], ['Impostos', 'AIMI', 'nao'], ['Seguros', '', 'confirmar'],
  ['Devoluções ao inquilino', 'Devolução da caução', 'outros'], ['Devoluções ao inquilino', 'Devolução de renda', 'renda']];

/* Um ano de arrendamento para a Declaração: imóveis com quotas (também de um
   dono sem conta, e mudadas a meio do ano), contratos declarados ou não, as
   rendas com ou sem retenção e as despesas de várias colunas.
   Recebe: g — o sorteio; ano — o dos rendimentos; hoje — 'AAAA-MM-DD', depois dele.
   Devolve: {ano, properties, contracts, transactions}, por normalizar. */
export function anoFiscal(g, ano, hoje) {
  /* metade dos anos são o caso comum, uma casa arrendada o ano todo a um
     inquilino com o contrato declarado: é nele que as contas se conferem ao cêntimo */
  const comum = g.sim(), A = ano + '-', donosDe = () => g.de([['ana'], ['ana', 'bia'], ['bia', 'ana'], ['bia']]);
  const deFora = () => (g.sim(0.25) ? [{ id: 'z', nome: 'Zé', quota: g.de([50, 25, 33.33]) }] : g.sim() ? [] : null);
  const properties = g.lista(comum ? 1 : 1 + g.vezes(2), (k) => {
    const donos = donosDe(), antes = g.sim(0.25) ? donosDe() : null, quartos = !comum && g.sim(0.2);
    return { id: 'H' + k, name: 'Casa ' + k, use: 'investimento', ownerIds: donos, ownerShares: quotas(g, donos), comproprietariosFora: deFora(),
      quotasHist: antes ? [{ ate: dia(g, A + '01-01', A + '12-30'), ownerIds: antes, ownerShares: quotas(g, antes), fora: deFora() }] : [],
      rentalMode: quartos ? 'quartos' : 'inteiro', rooms: quartos ? [{ id: 'H' + k + 'q0', name: 'Quarto 1' }, { id: 'H' + k + 'q1', name: 'Quarto 2' }] : [] };
  });
  const contracts = [], transactions = [];
  properties.forEach((p) => g.lista(comum ? 1 : g.de([1, 2, 0]), () => {
    const start = dia(g, (ano - 1) + '-01-01', comum ? A + '01-31' : A + '10-01');
    contracts.push({ id: 'C' + contracts.length, name: 'Contrato ' + contracts.length, propertyId: p.id, roomId: p.rooms.length ? g.de(p.rooms).id : null, tenantIds: [], rent: 500, active: true,
      start, end: g.sim(0.5) ? dia(g, comum ? (ano + 1) + '-01-01' : start, (ano + 4) + '-12-31') : '',
      fisco: { estado: comum ? 'declarado' : g.de(['declarado', 'declarado', '', 'naoDeclarado']), numero: '1', finalidade: g.de(['hp', 'hp', 'nh', '']), obrasSemOutroUso: g.de([null, true, false]), categoriaB: !comum && g.sim(0.1) } });
  }));
  g.lista(1 + g.vezes(8), (k) => {
    const receita = g.sim(0.6) || !k, p = g.de(properties), cts = contracts.filter((c) => c.propertyId === p.id), data = dia(g, (!comum && g.sim(0.15) ? ano - 1 : ano) + (comum ? '-02-01' : '-01-01'), A + '12-31');
    const t = { id: 'T' + k, kind: receita ? 'income' : 'expense', propertyId: p.id, amount: g.de(VALORES), date: data, contractId: cts.length && (comum ? receita : !g.sim(receita ? 0.2 : 0.7)) ? g.de(cts).id : null };
    const cat = receita ? g.de(comum || g.sim(0.6) ? RECEITAS.slice(0, 1) : RECEITAS) : g.de(comum ? DESPESAS.slice(0, 6) : DESPESAS);
    t.category = cat[0]; t.sub = cat[1];
    if (receita) {
      const mes = Number(data.slice(5, 7));
      t.recibo = g.sim(); t.retencao = g.sim(0.25) ? Math.round(t.amount * 25) / 100 : 0;
      if (cat[0] === 'Rendas' && g.sim(0.3)) t.periodo = mes > 1 ? data.slice(0, 5) + String(mes - 1).padStart(2, '0') : (Number(data.slice(0, 4)) - 1) + '-12';
    } else if (g.sim(0.1)) { t.notaPropria = true; t.paidBy = g.de(p.ownerIds.filter((o) => p.ownerShares[o] !== 0)); }   // quem tem 0 % não tem parte sua a pagar
    transactions.push(t);
  });
  return { ano, properties, contracts, transactions: transactions.filter((t) => t.date <= hoje) };
}
