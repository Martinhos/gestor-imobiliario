// Propriedades do Anexo F: o que tem de valer no resumo de qualquer ano de
// arrendamento, com contratos declarados ou não, quotas que mudam a meio do
// ano, donos sem conta, retenções, devoluções e despesas de várias colunas.
// As contas do que entrou e de quanto cabe a cada pessoa fazem-se aqui outra
// vez, a partir dos movimentos e das quotas (parteDe), sem chamar as da app:
// comparar a app com ela própria não via um erro que estivesse nas duas.
// As regras de cada caso da lei têm os seus testes em testes/fisco.test.js.
// Como correr só uma semente ou casos novos: testes/lib/geradores.js.

import vm from 'node:vm';
import assert from 'node:assert/strict';
import { carregarApp, igual } from './arnes.js';
import { propriedades, anoFiscal } from './lib/geradores.js';

const FICHEIRO = 'testes/propriedades-irs.test.js';
const ANO = 2024, HOJE = '2025-03-15';
const COLUNAS = ['conservacao', 'condominio', 'imi', 'selo', 'taxas', 'outros'];

/* O que corre dentro da app, para não atravessar o contexto em cada passo.
   resumos: põe o caso na base e faz o resumo por inteiro, o da Ana, o da Bia,
   o por inteiro outra vez e o dos movimentos pela ordem contrária. Dois deles
   vão sem os extras (os avisos e o que vem dos anos anteriores), que são
   metade do tempo e não entram no que se compara. */
const MAOS = `({
  resumos(caso,ano){
    const c=JSON.parse(caso),T=JSON.stringify;
    Object.assign(db,{owners:[normPerson({id:'ana',name:'Ana'}),normPerson({id:'bia',name:'Bia'})],tenants:[],recurring:[],
      properties:c.properties.map(normProp),contracts:c.contracts.map(normContract),transactions:c.transactions.map(normTx)});
    fiscoAno=String(ano);
    const antes=T(db),r={inteiro:resumoFiscal(ano,''),ana:resumoFiscal(ano,'ana'),bia:resumoFiscal(ano,'bia',{semExtras:true})};
    r.outraVez=resumoFiscal(ano,'');
    r.mexeu=T(db)!==antes;
    db.transactions.reverse();
    r.aoContrario=resumoFiscal(ano,'',{semExtras:true});
    const maus=[];
    const ve=(v,onde)=>{
      if(typeof v==='number'){if(!isFinite(v))maus.push(onde+' = '+v)}
      else if(v&&typeof v==='object')Object.keys(v).forEach(k=>ve(v[k],onde+'.'+k))};
    ['inteiro','ana','bia'].forEach(k=>ve(r[k],k));
    return T(Object.assign(r,{maus}));
  },
})`;

let app = null, maos = null;

/* Carrega a app, uma vez.
   Devolve: nada. */
function antes() {
  if (maos) return;
  app = carregarApp({ hoje: HOJE });
  maos = vm.runInContext(MAOS, app.__ctx);
}

/* A fração da casa inteira que cabe a uma pessoa num dia, contada à parte da app.
   Recebe: p — o imóvel do caso; quem — o id, ou '' para todos os que têm
   conta; data — 'AAAA-MM-DD'.
   Devolve: um número de 0 a 1. */
function parteDe(p, quem, data) {
  const velho = p.quotasHist.find((e) => data <= e.ate), fora = velho ? velho.fora : p.comproprietariosFora;
  const e = velho || p, resto = 1 - (fora || []).reduce((n, f) => n + f.quota, 0) / 100;
  if (quem === '') return resto;
  if (!e.ownerIds.includes(quem)) return 0;
  const escritas = Object.keys(e.ownerShares).length > 0;
  return resto * (escritas ? e.ownerShares[quem] / 100 : 1 / e.ownerIds.length);
}

/* O dia por cuja quota conta uma receita: uma renda de um mês anterior é de
   quem era dono nesse mês.
   Recebe: t — o movimento. Devolve: 'AAAA-MM-DD'. */
function diaDaQuota(t) {
  const renda = t.category === 'Rendas' && /^Renda /.test(t.sub);
  return renda && t.periodo && t.periodo < t.date.slice(0, 7) ? t.periodo + '-01' : t.date;
}

const doAno = (c, kind) => c.transactions.filter((t) => t.kind === kind && t.date.startsWith(ANO + '-'));
const casaDe = (c, t) => c.properties.find((p) => p.id === t.propertyId);
const contratoDe = (c, t) => c.contracts.find((x) => x.id === t.contractId) || null;
const soma = (l) => l.reduce((n, x) => n + x, 0);
const cent = (n) => 0.005 * n + 1e-6;   // cada valor arredondado ao cêntimo afasta-se até meio

// As receitas que são rendimento do arrendamento (as outras só se apontam, para a pessoa classificar).
const ehRendimento = (t) => t.category === 'Rendas' || (t.category === 'Reembolsos' && t.sub === 'Inquilino');
const ehDevolucao = (t) => t.sub === 'Devolução de renda';

/* Compara dois valores em euros com a folga dos arredondamentos.
   Recebe: a, b — os valores; n — quantos arredondamentos há pelo meio; onde — o que são.
   Devolve: nada; lança quando diferem. */
function bate(a, b, n, onde) {
  assert.ok(Math.abs(a - b) <= cent(n), onde + ': ' + a + ' ≠ ' + b);
}

const PESSOAS = [['inteiro', ''], ['ana', 'ana'], ['bia', 'bia']];

propriedades('o resumo do Anexo F', FICHEIRO, {
  antes,
  gerar: (g) => anoFiscal(g, ANO, HOJE),
  correr: (c) => JSON.parse(maos.resumos(JSON.stringify(c), ANO)),
  regras: {
    'os totais são a soma das linhas': (c, r) => {
      for (const [k] of PESSOAS) {
        const { linhas: L, totais: T } = r[k], n = L.length + 1;
        bate(T.rendas, soma(L.map((l) => l.rendas)), n, k + ', rendas');
        bate(T.retencoes, soma(L.map((l) => l.retencoes)), n, k + ', retenções');
        bate(T.obras24, soma(L.map((l) => l.obras24.valor)), n, k + ', obras');
        bate(T.imposto, soma(L.map((l) => l.imposto)), n, k + ', imposto');
        bate(T.liquido, soma(L.map((l) => l.liquido)), n, k + ', líquido');
        COLUNAS.forEach((x) => bate(T.gastos[x], soma(L.map((l) => l.gastos[x])), n, k + ', ' + x));
        L.forEach((l) => bate(l.liquido, l.rendas - soma(COLUNAS.map((x) => l.gastos[x])) - l.obras24.valor, 1, k + ', líquido de ' + l.nome));
      }
    },
    'as rendas e as retenções são as dos movimentos que entram, na quota de cada pessoa': (c, r) => {
      const ts = doAno(c, 'income').filter(ehRendimento), devolveu = doAno(c, 'expense').some(ehDevolucao);
      for (const [k, quem] of PESSOAS) {
        const R = r[k], n = R.linhas.length + R.fora.length + R.semContrato.length + R.categoriaB.length + 2;
        const parte = (t) => parteDe(casaDe(c, t), quem, diaDaQuota(t));
        const todas = soma(ts.map((t) => (t.amount + t.retencao) * parte(t)));
        const sitios = [R.linhas, R.fora, R.semContrato, R.categoriaB].map((l) => soma(l.map((x) => x.rendas)));
        if (devolveu) assert.ok(soma(sitios) <= todas + cent(n), k + ', rendas: ' + soma(sitios) + ' > ' + todas);
        else bate(soma(sitios), todas, n, k + ', rendas');
        // as retenções só contam nas linhas: as das rendas que não vão ao Anexo F ficam com elas
        const nasLinhas = ts.filter((t) => { const x = contratoDe(c, t); return x ? x.fisco.estado !== 'naoDeclarado' && !x.fisco.categoriaB : t.sub === 'Outras receitas prediais'; });
        bate(R.totais.retencoes, soma(nasLinhas.map((t) => t.retencao * parte(t))), n, k + ', retenções');
      }
    },
    'um contrato não declarado não tem linha, e as rendas dele dizem-se à parte': (c, r) => {
      const nao = c.contracts.filter((x) => x.fisco.estado === 'naoDeclarado').map((x) => x.id);
      if (!nao.length) return false;
      for (const [k] of PESSOAS) {
        igual(r[k].linhas.filter((l) => nao.includes(l.contratoId)), []);
        igual(r[k].fora.filter((f) => !nao.includes(f.contratoId)), []);
      }
    },
    'nenhuma despesa se deduz acima do que se pagou': (c, r) => {
      for (const [k, quem] of PESSOAS) {
        // a quota mais alta do ano serve de teto; «é só a minha parte» conta inteira a quem pagou
        const teto = (t) => { const p = casaDe(c, t); return t.notaPropria ? 1 : Math.max(parteDe(p, quem, t.date), parteDe(p, quem, (ANO - 1) + '-12-31')); };
        const ds = c.transactions.filter((t) => t.kind === 'expense' && !ehDevolucao(t)), T = r[k].totais;
        bate(0, Math.max(0, soma(COLUNAS.map((x) => T.gastos[x])) + T.obras24 - soma(ds.map((t) => t.amount * teto(t)))), COLUNAS.length * (r[k].linhas.length + 1), k + ', gastos a mais');
      }
    },
    'com um só contrato na casa, cada despesa do período vai inteira à coluna dela': (c, r) => {
      const COL = { 'Quota mensal': 'condominio', IMI: 'imi', 'Taxas municipais': 'taxas', 'Imposto do selo': 'selo', 'Gestão do imóvel': 'outros' };
      let conferi = false;
      c.properties.forEach((p) => {
        const cts = c.contracts.filter((x) => x.propertyId === p.id), x = cts[0], meus = (l) => l.filter((t) => t.propertyId === p.id);
        if (cts.length !== 1 || p.rooms.length || x.fisco.estado === 'naoDeclarado' || x.fisco.categoriaB) return;
        const rs = meus(doAno(c, 'income')).filter(ehRendimento), ds = meus(doAno(c, 'expense'));
        if (!rs.length || rs.some((t) => t.contractId !== x.id || !/^Renda /.test(t.sub)) || ds.some((t) => ehDevolucao(t) || t.sub === 'Devolução da caução')) return;
        for (const [k, quem] of PESSOAS) {
          const l = r[k].linhas.find((y) => y.contratoId === x.id);
          if (!l || !(l.rendas > 0)) continue;
          Object.keys(COL).forEach((sub) => {
            const daqui = ds.filter((t) => t.sub === sub), certas = daqui.filter((t) => t.date >= x.start && (!x.end || t.date <= x.end));
            if (certas.length !== daqui.length) return;
            if (daqui.length) conferi = true;
            const conta = (t) => t.amount * (t.notaPropria ? (!quem || t.paidBy === quem ? 1 : 0) : parteDe(p, quem, sub === 'IMI' ? (ANO - 1) + '-12-31' : t.date));
            bate(l.gastos[COL[sub]], soma(daqui.map(conta)), 1, k + ', ' + sub + ' de ' + p.name);
          });
        }
      });
      return conferi;
    },
    'a parte de cada pessoa soma o resumo por inteiro': (c, r) => {
      const n = r.ana.linhas.length + r.bia.linhas.length + r.inteiro.linhas.length + 3, T = (k) => r[k].totais;
      bate(T('ana').retencoes + T('bia').retencoes, T('inteiro').retencoes, n, 'retenções');
      if (doAno(c, 'expense').some(ehDevolucao)) return;      // uma devolução não desce abaixo de zero a linha de cada pessoa
      bate(T('ana').rendas + T('bia').rendas, T('inteiro').rendas, n, 'rendas');
      if (c.properties.some((p) => p.quotasHist.length)) return;   // quem já não é dono não tem rendas a que juntar uma despesa
      COLUNAS.forEach((x) => bate(T('ana').gastos[x] + T('bia').gastos[x], T('inteiro').gastos[x], n, x));
      bate(T('ana').obras24 + T('bia').obras24, T('inteiro').obras24, n, 'obras');
    },
    'nenhum valor é impossível': (c, r) => {
      igual(r.maus, []);
      for (const [k] of PESSOAS) {
        const { linhas, totais } = r[k];
        linhas.forEach((l) => {
          const vs = { rendas: l.rendas, retencoes: l.retencoes, obras24: l.obras24.valor, imposto: l.imposto, prejuizo: l.prejuizo, caucao: l.caucao };
          COLUNAS.forEach((x) => { vs[x] = l.gastos[x]; });
          Object.keys(vs).forEach((x) => assert.ok(vs[x] >= 0, k + ', ' + x + ' de ' + l.nome + ': ' + vs[x]));
          assert.ok(l.taxa > 0 && l.taxa <= 28, k + ', taxa: ' + l.taxa);
        });
        // a taxa mais alta é a de 28 %
        assert.ok(totais.imposto >= 0 && totais.imposto <= totais.rendas * 0.28 + cent(linhas.length + 1), k + ', imposto: ' + totais.imposto + ' sobre ' + totais.rendas);
      }
    },
    'fazer o resumo outra vez dá o mesmo e não muda nada na base': (c, r) => {
      igual(r.outraVez, r.inteiro);
      assert.equal(r.mexeu, false);
    },
    'a ordem dos movimentos não muda os totais': (c, r) => {
      // uma soma a meio do cêntimo arredonda para um lado ou para o outro conforme a ordem das parcelas
      const folga = 0.01 * (r.inteiro.linhas.length + 1) + 1e-6;
      const ve = (a, b, onde) => {
        if (typeof a === 'number' && typeof b === 'number') assert.ok(Math.abs(a - b) <= folga, onde + ': ' + a + ' ≠ ' + b);
        else if (a && b && typeof a === 'object') { igual(Object.keys(a).sort(), Object.keys(b).sort()); Object.keys(a).filter((k) => k !== 'impostoDepoisDoReporte').forEach((k) => ve(a[k], b[k], onde + '.' + k)); }
        else assert.equal(a, b, onde);
      };
      ve(r.aoContrario.totais, r.inteiro.totais, 'totais');
    },
  },
});
