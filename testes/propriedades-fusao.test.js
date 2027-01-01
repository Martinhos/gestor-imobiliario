// Propriedades da fusão a três e da sincronização: o que tem de valer em
// qualquer caso, e não só nos que alguém se lembrou de escrever. Os casos
// saem do testes/lib/geradores.js, que diz como correr só um deles ou casos
// novos. Quatro partes: a fusão sozinha, na cópia do cliente e na do worker;
// dois aparelhos a sério a editar sem rede e a sincronizar por uma ordem
// qualquer; uma conta que não recebe tudo (um cargo, um serviço desligado)
// a abrir a app por cima do que é do dono; e os meses a passar com o dono
// ausente e um gestor no lugar dele.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { carregarTudo, igual, relogioFixo } from './arnes.js';
import { ambiente, conta, casa, cargo, darCargo, comproprietario, desligar, estado } from './lib/api.js';
import { propriedades, sorteio, encolher, carteira, arrendar, edicoes, editar, foco, soDeUmLado, divisao, ler, TEXTOS } from './lib/geradores.js';
import { fundirTres, fundirCasaComBase, kindsVisiveis, normalizarPerms, projetarCasa, projetarRegisto, PERMS } from '../worker/src/lib/permissoes.js';
import { prepararEscritas, aplicarOps } from '../worker/src/lib/escritas.js';
import { kindsDesligados, fechoDesligados } from '../worker/src/lib/servicos.js';
import { emAtraso } from '../worker/src/lib/avisos-atraso.js';

const FICHEIRO = 'testes/propriedades-fusao.test.js';
const HOJE = '2027-01-05';
// Os dias em que, com o dono ausente, a app se abre.
const MESES = ['2027-01-09', '2027-02-09', '2027-03-09'];
const RELOGIOS = Object.fromEntries([HOJE].concat(MESES).map((d) => [d, relogioFixo(d)]));

const copia = (v) => JSON.parse(JSON.stringify(v));
const NORMAS = { properties: 'normProp', contracts: 'normContract', transactions: 'normTx', recurring: 'normRec', tenants: 'normPerson' };
const LISTAS = Object.keys(NORMAS);

/* O que corre dentro do contexto de cada app: entrar e sair do JSON num passo
   só. Ir buscar cada nome pelo proxy, em milhares de casos, custava mais do
   que a própria sincronização. */
const MAOS = `(function(){
  let n=0;const engano={};
  return {
    /* o que não se vê num teste sem ecrã fica quieto, e os ids saem por ordem */
    calar(){
      uid=()=>'u'+(++n);
      ['toast','avisoComAjuda','setSyncBadge','render','buildNav','subirPendentes','closeAllModals','applyLocalTheme','scheduleReminders',
        'avisoComVer','comDesfazer','recFecharFicha','schedulePush','saveSnap','saveBases','rawSet','ligou','tentarLigar','save','seloDaLeitura'].forEach(k=>{globalThis[k]=()=>{}});
    },
    /* o que se repete em cada leitura e não é o que aqui se prova: as
       definições, metade do que se exporta, ficam quase vazias; o retrato
       compara o texto em vez do resumo dele; e a cópia sem as marcas faz-se
       sem passar pelo JSON */
    leve(){
      blank.settings={growth:2,cats:{},catsIn:{},tags:[]};fillCats=()=>{};
      resumoDeTexto=s=>s;
      const copia=v=>{
        if(!v||typeof v!=='object')return v;
        if(Array.isArray(v))return v.map(copia);
        const c={};for(const k in v)if(v[k]!==undefined)c[k]=copia(v[k]);return c};
      strip=o=>{const c={};for(const k in o)if(k[0]!=='_'&&o[k]!==undefined)c[k]=copia(o[k]);return c};
    },
    zerar(quem,letra){
      db=JSON.parse(JSON.stringify(blank));fillCats(db.settings);n=0;uid=()=>letra+'u'+(++n);
      snap={};bases={};basesPorEnviar={};pushing=false;pushAgain=false;
      localStorage.removeItem(LS_OWNER);
      CW.user=JSON.parse(quem);CW.state={};CW._pulled=0;CW.cargos={};CW.pessoas={};
      definirServicosDesligados([]);
    },
    norma(nome,x){const N={normProp,normContract,normTx,normRec,normPerson};return JSON.stringify(N[nome](JSON.parse(x)))},
    /* a carteira do dono, normalizada, com os planeados que a app deriva e o
       que a pessoa lhes juntou; devolve a base e o que sobe dela */
    dono(d,extras,eu){
      d=JSON.parse(d);extras=JSON.parse(extras);
      Object.assign(db,{properties:d.properties.map(normProp),tenants:d.tenants.map(normPerson),contracts:d.contracts.map(normContract),
        transactions:d.transactions.map(normTx),recurring:d.recurring.map(normRec)});
      this.derivar();
      db.recurring=db.recurring.map((r,i)=>{const x=extras[i];if(!x)return r;
        r.tx.notes=x.notes;r.tx.paidBy=eu;r.tx.split=x.split?{mode:'percent',parts:{[eu]:100}}:null;return normRec(r)});
      const ents=exportEntities(),d2={};
      ['properties','tenants','contracts','transactions','recurring'].forEach(l=>{d2[l]=db[l]});
      return JSON.stringify({d:d2,ents});
    },
    fundir(b,c,s){const v=x=>x===undefined?undefined:JSON.parse(x);return JSON.stringify(fundirTres(v(b),v(c),v(s)))},
    parcial(b,c){return JSON.stringify(baseParcial(JSON.parse(b),JSON.parse(c)))},
    mudar(fazer){fazer(db)},
    db(){return JSON.stringify({properties:db.properties,tenants:db.tenants,contracts:db.contracts,transactions:db.transactions,recurring:db.recurring})},
    derivar(){if(servicoLigado('recurring')){syncAllContractRecs();syncAllLoanRecs();syncAllPropRecs()}},
    /* as rendas automáticas que a app pede: 'id mês' */
    pede(){return recPending().filter(r=>r.auto&&r.tx.contractId).map(r=>r.id+' '+r.next.slice(0,7))},
    /* confirma uma das que o cargo deixa, com as perguntas já respondidas */
    confirmar(i){
      const l=recPending().filter(r=>r.auto&&r.tx.contractId&&!recusaConfirmar(r));if(!servicoLigado('recurring')||!l.length)return '';
      const r=l[i%l.length],qual=r.id+' '+r.next.slice(0,7),n=db.transactions.length;
      quickConfirmRec(r.id,{dia:today(),duas:true,ret:false,abaixo:false});
      return db.transactions.length>n?qual:''},
    /* o que a pessoa faz num contrato, pelas funções dos botões */
    faz(cid,o){
      const c=contract(cid);if(!c)return;
      const mes=today().slice(0,7),n=db.transactions.length;
      if(o==='confirma'||o==='engana-se'){
        const r=recPending().find(x=>x.auto&&x.tx.contractId===cid);engano[cid]='';if(!r)return;
        quickConfirmRec(r.id,{dia:today(),duas:true,ret:false,abaixo:false});
        if(db.transactions.length>n)engano[cid]=db.transactions[n].id;
      }
      else if(o==='regista'&&!db.transactions.some(t=>t.contractId===cid&&mesDaRenda(t)===mes))db.transactions.push(normTx({id:uid(),kind:'income',label:'Renda',category:'Rendas',sub:'Renda mensal',propertyId:c.propertyId,contractId:cid,amount:c.rent,date:today(),periodo:mes}));
      else if(o==='renova'&&c.end){c.end=String(Number(c.end.slice(0,4))+1)+c.end.slice(4);syncContractRec(c)}
      else if(o==='aumenta'){c.rent=r2(c.rent+50);syncContractRec(c)}
      else if(o==='termina'){c.active=false;c.fisco=Object.assign({},c.fisco,{cessacao:{data:addDays(today(),-1),motivo:''}});syncContractRec(c)}
      else if(o==='apaga'&&engano[cid])delTx(engano[cid]);
    },
    exportar(){return JSON.stringify(exportEntities())},
    ler(st){applyState(JSON.parse(st))},
    enviar(){return pushNow()},
    enviaPor(f){api=(m,rota,corpo)=>f(JSON.stringify(corpo.ops)).then(r=>({results:JSON.parse(r)}))},
  };
})()`;

/* Põe a app e o servidor no mesmo dia. O servidor corre neste processo e lê a
   data dele: com a verdadeira, um contrato acabado para a app estava por acabar
   para o servidor, e o resultado mudava com o dia em que os testes correm.
   Recebe: maos — as mãos da app; d — HOJE ou um dos MESES.
   Devolve: nada. */
function dia(maos, d) { maos.dia(d); globalThis.Date = RELOGIOS[d]; }

/* As mãos de uma app acabada de carregar, já calada. Os testes não mexem na
   app: quem a usa são os casos, e cada um começa por a esvaziar (zerar).
   Devolve: o objeto de MAOS, com o dia(d) que lhe muda o relógio. */
function maosDeUmaApp() {
  const ctx = carregarTudo({ hoje: HOJE }).__ctx, x = vm.runInContext(MAOS, ctx);
  x.dia = (d) => { ctx.Date = RELOGIOS[d]; };
  x.calar();
  return x;
}

/* Sem os campos que só o aparelho ou o servidor escrevem (os que começam por
   «_»), e os registos por ordem do id: o que duas contas têm de ver igual.
   Recebe: d — {lista: [registos]}.
   Devolve: {lista: {id: registo}}. */
function limpo(d) {
  const out = {};
  LISTAS.forEach((l) => {
    out[l] = {};
    (d[l] || []).slice().sort((a, b) => (a.id < b.id ? -1 : 1)).forEach((x) => {
      const y = out[l][x.id] = {};
      Object.keys(x).filter((k) => k[0] !== '_').sort().forEach((k) => { y[k] = x[k]; });
    });
  });
  return out;
}

/* O que não pode estar num registo guardado: um número que não é número vai a
   null no JSON, e por isso vê-se antes de lá passar.
   Recebe: v — o valor; onde — o caminho até ele, para a mensagem.
   Devolve: nada; lança com o caminho. */
function semLixo(v, onde) {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), onde + ' não é um número: ' + v);
  else if (v && typeof v === 'object') Object.keys(v).forEach((k) => semLixo(v[k], onde + '.' + k));
}

/* ---- a fusão sozinha ---- */

let m = null;
propriedades('a fusão a três de um registo', FICHEIRO, {
  antes() { m = m || maosDeUmaApp(); },
  gerar(g) {
    const d = carteira(g, HOJE, ['ana', 'bia']), lista = g.de(LISTAS.filter((l) => d[l].length)), so = { [lista]: [g.de(d[lista])] }, f = foco(g, [lista]);
    const lado = (quem) => edicoes(g, so, quem, HOJE, { registos: false, foco: f });
    return { lista, base: so[lista][0], meu: lado('A'), dele: lado('B'), tira: g.sim(0.2) ? g.de(['notes', 'name']) : '' };
  },
  correr(c) {
    const b = JSON.parse(m.norma(NORMAS[c.lista], JSON.stringify(c.base)));
    const faz = (es) => editar({ [c.lista]: [copia(b)] }, es)[c.lista][0], meu = faz(c.meu), dele = faz(c.dele);
    if (c.tira) delete meu[c.tira];
    return { b, meu, dele, f: copia(fundirTres(b, meu, dele)) };
  },
  regras: {
    'fundir com a mesma base não muda nada': (c, { b, meu, dele }) => {
      igual(fundirTres(b, b, dele), dele, 'sem nada mudado aqui, fica o do servidor');
      igual(fundirTres(b, meu, b), meu, 'com o servidor na base, fica o que chega');
      igual(fundirTres(b, meu, meu), meu, 'os dois iguais');
    },
    'repetir o envio não muda nada': (c, { b, meu, f }) => igual(fundirTres(b, meu, f), f),
    'o que só um lado mudou fica, dos dois lados': (c, { b, f }) => {
      conferirEdicoes(soDeUmLado(c.meu, c.dele).filter((e) => e.campo !== c.tira), { [c.lista]: [f] }, 'daqui');
      conferirEdicoes(soDeUmLado(c.dele, c.meu).filter((e) => e.campo !== c.tira), { [c.lista]: [f] }, 'do servidor');
      if (c.tira && b[c.tira] != null) assert.ok(!(c.tira in f), 'um campo tirado aqui sai');
    },
    'nenhum item que os dois têm se perde, nem aparece duas vezes': (c, { b, meu, dele, f }) => {
      ['tarefas.itens', 'tarefas.seccoes', 'photos', 'rooms', 'loans', 'inventory', 'keys'].forEach((campo) => {
        const ids = (x) => (ler(x, campo) || []).map((y) => y.id), F = ids(f), D = ids(dele), M = ids(meu), B = ids(b);
        assert.equal(new Set(F).size, F.length, campo + ' com um id repetido: ' + F);
        M.filter((i) => D.includes(i)).forEach((i) => assert.ok(F.includes(i), campo + ' perdeu ' + i));
        M.concat(D).filter((i) => !B.includes(i)).forEach((i) => assert.ok(F.includes(i), campo + ' perdeu o que se juntou: ' + i));
        F.forEach((i) => assert.ok(M.includes(i) || D.includes(i), campo + ' ganhou ' + i));
      });
    },
    'o cliente e o servidor dão a mesma fusão': (c, { b, meu, dele, f }) => {
      const t = JSON.stringify;
      igual(JSON.parse(m.fundir(t(b), t(meu), t(dele))), f, 'com base');
      igual(JSON.parse(m.fundir(undefined, t(meu), t(dele))), fundirTres(undefined, meu, dele), 'sem base');
      igual(fundirCasaComBase(t(dele), meu, JSON.parse(m.parcial(t(b), t(meu)))), f, 'com a base que o envio leva');
    },
    'sem base, nada sai': (c, { meu, dele }) => {
      const f = fundirTres(undefined, meu, dele);
      Object.keys(dele).forEach((k) => assert.ok(k in f, 'perdeu o campo ' + k));
      ['tarefas.itens', 'photos', 'rooms', 'loans', 'inventory', 'keys'].forEach((campo) =>
        (ler(dele, campo) || []).forEach((x) => assert.ok(ler(f, campo).some((y) => y.id === x.id), campo + ' perdeu ' + x.id)));
    },
  },
});

/* Confere no fim o que um lado fez sozinho.
   Recebe: es — as edições (geradores.js:soDeUmLado); d — a base no fim; quem.
   Devolve: nada; lança com a edição que se perdeu. */
function conferirEdicoes(es, d, quem) {
  es.forEach((e) => {
    const diz = ' (' + quem + ': ' + JSON.stringify(e) + ')', l = d[e.lista];
    if (e.faz === 'juntar') { assert.ok(l.some((x) => x.id === e.valor.id), 'perdeu-se o que se juntou' + diz); return; }
    const x = l.find((y) => y.id === e.id);
    if (e.faz === 'apagar') { assert.ok(!x, 'voltou o que se apagou' + diz); return; }
    assert.ok(x, 'perdeu-se o registo' + diz);
    const v = ler(x, e.campo);
    if (e.faz === 'mudar') { igual(v, e.valor, 'perdeu-se a mudança' + diz); return; }
    const it = v.find((y) => y.id === (e.item || e.valor.id));
    if (e.faz === 'apagar item') assert.ok(!it, 'voltou o item apagado' + diz);
    else if (e.faz === 'juntar item') assert.ok(it, 'perdeu-se o item' + diz);
    else assert.equal(it && it[e.sub], e.valor, 'perdeu-se a mudança do item' + diz);
  });
}

/* ---- dois aparelhos ---- */

/* O servidor dos casos: uma base SQLite a sério, com as mesmas contas em
   todos, esvaziada entre eles. */
const S = { env: null, ana: null, bia: null, rui: null, versao: 0 };

/* Esvazia a base e escreve a carteira de um dono, como o export da app a dá.
   Recebe: ents — o resultado do exportEntities; dono — a conta.
   Devolve: nada. */
function semear(ents, dono) {
  const db = S.env.DB._db, t = Date.now();
  if (!S.por) {
    S.por = { casa: db.prepare('INSERT INTO houses (id, owner_id, data, updated_at, deleted) VALUES (?, ?, ?, ?, 0)'),
      registo: db.prepare('INSERT INTO records (house_id, kind, id, data, updated_at, deleted, author, created_by) VALUES (?, ?, ?, ?, ?, 0, ?, ?)') };
  }
  db.exec('BEGIN; DELETE FROM houses; DELETE FROM records; DELETE FROM user_records; DELETE FROM shares;');
  for (const k of Object.keys(ents)) {
    const e = ents[k];
    if (e.scope === 'house') S.por.casa.run(e.houseId, dono.id, JSON.stringify(e.data), t);
    else if (e.scope === 'record') S.por.registo.run(e.houseId, e.kind, e.id, JSON.stringify(e.data), t, dono.id, dono.id);
  }
  db.exec('COMMIT');
  S.versao++;
}

/* O que o GET /api/state manda a uma conta das casas e dos registos, lido
   direto da base: a rota inteira faz umas vinte consultas, e não cabia em
   milhares de casos. Um teste em baixo confere que dá o mesmo que ela.
   Recebe: quem — a conta; casas — {id: {participants, collab?}}; off — os serviços desligados.
   Devolve: promessa do estado, em JSON. */
async function estadoDaBase(quem, casas, off) {
  const fora = kindsDesligados(off || []), todas = (q) => S.env.DB._db.prepare(q).all();
  const houses = todas('SELECT id, owner_id, data, updated_at FROM houses WHERE deleted = 0').map((h) => {
    const c = casas[h.id] || casas['*'];
    return Object.assign({ id: h.id, ownerId: h.owner_id, ownerName: 'Ana', mine: h.owner_id === quem.id, participants: c.participants, updatedAt: h.updated_at,
      data: c.collab ? projetarCasa(JSON.parse(h.data), c.collab.perms) : JSON.parse(h.data) }, c.collab ? { collab: c.collab } : { collaborators: [] });
  });
  const records = [];
  todas('SELECT house_id, kind, id, data, updated_at, author, created_by FROM records WHERE deleted = 0').forEach((r) => {
    const c = casas[r.house_id] || casas['*'];
    if (fora.has(r.kind) || (c.collab && !kindsVisiveis(c.collab.perms).includes(r.kind))) return;
    const data = c.collab ? projetarRegisto(r.kind, JSON.parse(r.data), c.collab.perms) : JSON.parse(r.data);
    if (data) records.push({ houseId: r.house_id, kind: r.kind, id: r.id, updatedAt: r.updated_at, author: r.author, createdBy: r.created_by, data });
  });
  const userRecords = S.env.DB._db.prepare('SELECT kind, id, data, updated_at FROM user_records WHERE deleted = 0 AND user_id = ?').all(quem.id)
    .map((r) => ({ kind: r.kind, id: r.id, updatedAt: r.updated_at, data: JSON.parse(r.data) }));
  return JSON.stringify({ me: { id: quem.id, email: quem.email, name: quem.name }, servicos: { desligados: off || [] }, houses, records, userRecords });
}

/* Um aparelho de uma conta: a app dela, e o servidor do outro lado.
   Recebe: a — as mãos da app (maosDeUmaApp); quem — a conta; letra — para os ids;
   casas — o que esta conta é em cada casa (estadoDaBase); off — os serviços desligados.
   Devolve: {ler, enviar, editar, abrir, pede, confirmar, db}; enviar dá as operações que mandou. */
function aparelho(a, quem, letra, casas, off) {
  let mandou = [], lida = -1;
  a.zerar(JSON.stringify(quem), letra);
  a.enviaPor(async (ops) => {
    const l = JSON.parse(ops);
    mandou.push(...l);
    const r = await aplicarOps(await prepararEscritas(S.env, quem), l);
    r.forEach((x) => { if (x._erro) throw x._erro; });
    S.versao++; lida = -1;
    return JSON.stringify(r);
  });
  return {
    /* sem nada novo no servidor nem enviado daqui, a leitura é um 304 e a app
       não a aplica (nucleo.js:pullNow) */
    async ler(outraVez) { if (lida === S.versao && !outraVez) return; a.ler(await estadoDaBase(quem, casas, off)); lida = S.versao; },
    async enviar() { mandou = []; await a.enviar(); return mandou; },
    editar(es) { a.mudar((d) => editar(d, es)); },
    abrir() { a.derivar(); },   // o que o arranque faz com o estado lido (arranque.js:derivarDoArranque)
    pede: () => Array.from(a.pede()),
    confirmar: (i) => a.confirmar(i),
    db: () => JSON.parse(a.db()),
  };
}

/* A carteira de um caso como a app do dono a guarda, com os planeados que ela
   deriva e o que a pessoa lhes junta (os comentários, a divisão, quem paga).
   Recebe: a — as mãos da app; c — {d, extras}; dono — a conta.
   Devolve: {d, ents} — a base e o export dela. */
function doDono(a, c, dono) {
  const nomes = { ana: dono.id, bia: S.bia.id }, d = JSON.stringify(c.d).replace(/"(ana|bia)"/g, (x, n) => '"' + nomes[n] + '"');
  a.zerar(JSON.stringify(dono), 'D');
  return JSON.parse(a.dono(d, JSON.stringify(c.extras || []), dono.id));
}

/* O que se junta aos planeados de um caso.
   Recebe: g — o sorteio.
   Devolve: lista de {notes, split}, pela ordem dos planeados. */
const extras = (g) => g.lista(4, () => ({ notes: g.sim(0.5) ? g.de(TEXTOS) : '', split: divisao(g, ['ana']) }));

// as apps dos dois aparelhos; a m é a de quem gravou tudo primeiro
let p = null, q = null;
/* Monta o servidor e as apps, uma vez por ficheiro.
   Devolve: promessa de nada. */
async function montar() {
  if (S.env) return;
  m = m || maosDeUmaApp(); p = maosDeUmaApp(); q = maosDeUmaApp();
  p.leve(); q.leve();
  dia(p, HOJE);
  S.env = ambiente();
  S.ana = await conta(S.env, 'Ana', { plano: 'pro' }); S.bia = await conta(S.env, 'Bia', { plano: 'pro' }); S.rui = await conta(S.env, 'Rui', { plano: 'pro' });
}

propriedades('dois aparelhos que editam sem rede e sincronizam por uma ordem qualquer', FICHEIRO, {
  antes: montar,
  gerar(g) {
    const dois = g.sim(), donos = dois ? ['ana', 'bia'] : ['ana'], d = carteira(g, HOJE, donos), f = { foco: foco(g, LISTAS.filter((l) => d[l].length)) };
    const passos = () => g.lista(g.vezes(2), () => g.de(['A envia', 'A lê', 'B envia', 'B lê']));
    return { dois, d, extras: extras(g), A: edicoes(g, d, 'A', HOJE, f), B: edicoes(g, d, 'B', HOJE, f), passos: passos(), A2: edicoes(g, d, 'AA', HOJE, { max: 2, foco: f.foco }), passos2: passos() };
  },
  async correr(c) {
    const inicio = doDono(m, c, S.ana);
    semear(inicio.ents, S.ana);
    const casas = { '*': { participants: c.dois ? [S.ana.id, S.bia.id] : [S.ana.id] } };
    if (c.dois) for (const h of inicio.d.properties) await comproprietarioDe(h.id);
    const A = aparelho(p, S.ana, 'A', casas), B = aparelho(q, c.dois ? S.bia : S.ana, 'B', casas);
    const anda = async (passos) => { for (const x of passos) { const ap = x[0] === 'A' ? A : B; await (x.endsWith('lê') ? ap.ler() : ap.enviar()); } };
    await A.ler(); await B.ler();
    A.editar(c.A); B.editar(c.B);
    await anda(c.passos);
    A.editar(c.A2);
    await anda(c.passos2);
    let voltas = 0, ops = 1;
    while (ops && voltas++ < 6) {
      ops = 0;
      for (const ap of [A, B]) ops += (await ap.enviar()).length;
      for (const ap of [A, B]) await ap.ler();
    }
    const servidor = () => S.env.DB._db.prepare('SELECT kind, id, data, deleted FROM records ORDER BY kind, id').all().concat(S.env.DB._db.prepare('SELECT id, data, deleted FROM houses ORDER BY id').all()).map((x) => JSON.stringify(x));
    const r = { voltas, inicio: inicio.d, a: A.db(), b: B.db(), antes: servidor() };
    // outra vez, com o estado inteiro lido de novo e não o 304 de quem já o tem
    await A.ler(true); r.ultimas = await A.enviar(); r.aOutraVez = A.db();
    r.depois = servidor();
    return r;
  },
  regras: {
    'ao fim de poucas voltas já não há nada a enviar': (c, r) => assert.ok(r.voltas < 6, 'ainda a enviar à ' + r.voltas + '.ª volta'),
    'os dois ficam a ver o mesmo': (c, r) => igual(limpo(r.a), limpo(r.b)),
    'sincronizar outra vez não envia nem muda nada': (c, r) => { igual(r.ultimas, []); igual(r.depois, r.antes); igual(limpo(r.aOutraVez), limpo(r.a)); },
    'o que só um dos aparelhos fez fica': (c, r) => {
      const meu = c.A.concat(c.A2);
      conferirEdicoes(soDeUmLado(meu, c.B), r.a, 'aparelho A');
      conferirEdicoes(soDeUmLado(c.B, meu), r.a, 'aparelho B');
    },
    'nenhum registo some sem alguém o apagar': (c, r) => {
      const todas = c.A.concat(c.A2, c.B);
      LISTAS.forEach((l) => r.inicio[l].forEach((x) => {
        if (todas.some((e) => e.faz === 'apagar' && e.lista === l && e.id === x.id)) return;
        assert.ok(r.a[l].some((y) => y.id === x.id), l + ' perdeu ' + x.id);
      }));
    },
    'nenhum número guardado deixa de o ser': (c, r) => { semLixo(r.a, 'A'); semLixo(r.b, 'B'); },
  },
});

/* A Bia como comproprietária de uma casa, com a ligação feita uma vez.
   Recebe: id — a casa.
   Devolve: promessa de nada. */
async function comproprietarioDe(id) {
  if (!S.ligacao) { S.ligacao = await comproprietario(S.env, S.ana, S.bia, [id]); return; }
  await S.env.DB.prepare('INSERT INTO shares (connection_id, owner_id, house_id) VALUES (?, ?, ?)').bind(S.ligacao, S.ana.id, id).run();
}

/* ---- uma conta que não recebe tudo ---- */

/* O Rui como colaborador das casas da Ana, com o cargo feito uma vez.
   Recebe: perms — as permissões deste caso; inicio — o de doDono, que volta a
   ficar na base.
   Devolve: promessa de nada. */
async function colaborador(perms, inicio) {
  const db = S.env.DB._db;
  if (!S.cargo) {
    S.cargo = 'G1';
    await cargo(S.env, S.ana, 'Cargo', ['rec.add'], 'G1');
    for (const h of ['H0', 'H1']) if (!db.prepare('SELECT 1 FROM houses WHERE id = ?').get(h)) await casa(S.env, S.ana, h, {}, 0);
    await darCargo(S.env, S.ana, S.rui, 'G1', ['H0', 'H1']);
    semear(inicio.ents, S.ana);
  }
  db.prepare('UPDATE roles SET perms = ? WHERE id = ?').run(JSON.stringify(perms), 'G1');
}

// Os serviços que, desligados numa conta, lhe tiram o que está por trás de um planeado.
const SERVICOS_A_DESLIGAR = ['contracts', 'tenants', 'transactions', 'credits'];

/* Os planeados guardados no servidor.
   Devolve: {id: {apagado, autor, dados}}. */
function planeados() {
  const out = {};
  S.env.DB._db.prepare("SELECT id, deleted, data FROM records WHERE kind = 'rec'").all()
    .forEach((x) => { out[x.id] = { apagado: !!x.deleted, dados: JSON.parse(x.data) }; });
  return out;
}

propriedades('uma conta que não recebe tudo abre a app', FICHEIRO, {
  antes: montar,
  gerar(g) {
    const colabora = !g.sim(0.25);
    return { d: arrendar(g, carteira(g, HOJE, ['ana']), HOJE), extras: extras(g), colabora, confirma: g.int(0, 3),
      perms: colabora ? normalizarPerms(['rec.add'].concat(PERMS.filter((x) => x !== 'rec.add' && g.sim(x === 'tx.add' ? 0.6 : 0.35)))) : [],
      off: !colabora || g.sim(0.15) ? SERVICOS_A_DESLIGAR.filter(() => g.sim(0.4)) : [] };
  },
  async correr(c) {
    const inicio = doDono(m, c, S.ana), quem = c.colabora ? S.rui : S.ana, off = fechoDesligados(c.off);
    semear(inicio.ents, S.ana);
    const db = S.env.DB._db;
    await colaborador(c.perms, inicio);
    db.prepare('DELETE FROM user_services').run();
    off.forEach((s) => db.prepare('INSERT INTO user_services (user_id, service, enabled, updated_at) VALUES (?, ?, 0, 1)').run(quem.id, s));
    const participants = [S.ana.id], antes = planeados();
    const X = aparelho(p, quem, 'X', { '*': c.colabora ? { participants, collab: { id: 'x', roleId: 'G1', roleName: 'Cargo', perms: c.perms } } : { participants } }, off);
    await X.ler();
    const recebeu = X.db().recurring.map((x) => x.id);
    X.abrir();
    const noAparelho = X.db().recurring.map((x) => x.id);
    const ops = (await X.enviar()).slice();
    await X.ler(); X.abrir(); ops.push(...await X.enviar());
    const depois = planeados();
    // e confirma uma renda, fecha a app e volta a abri-la
    const confirmou = X.confirmar(c.confirma);
    let pede = [];
    if (confirmou) { await X.enviar(); await X.ler(); X.abrir(); await X.enviar(); await X.ler(true); pede = X.pede(); }
    return { antes, depois, recebeu, noAparelho, ops, confirmou, pede, noFim: planeados() };
  },
  regras: {
    'nenhum planeado some do aparelho por faltar o que está por trás dele': (c, r) => igual(r.recebeu.filter((id) => !r.noAparelho.includes(id)), []),
    'não manda apagar nada': (c, r) => igual(r.ops.filter((o) => o.op === 'del'), []),
    'no servidor nenhum planeado se apaga nem muda': (c, r) => igual(r.depois, r.antes),
    'uma renda confirmada não volta a pedir-se ao reabrir, nem por email depois do fim': (c, r) => {
      if (!r.confirmou) return false;
      assert.ok(!r.pede.includes(r.confirmou), 'voltou a pedir ' + r.confirmou);
      const x = r.noFim[r.confirmou.split(' ')[0]];
      if (x && !x.apagado && x.dados.end && emAtraso(x.dados, '2030-01-01')) assert.ok(x.dados.next <= x.dados.end, 'um email de ' + x.dados.next + ', num contrato que acaba a ' + x.dados.end);
    },
  },
});

/* ---- o dono ausente ---- */

// O que se faz num contrato em cada um dos MESES.
const GESTOS = ['confirma', 'regista', 'nada', 'engana-se', 'renova', 'aumenta', 'termina'];

/* As rendas que a app pede, pelo contrato: os ids dos planeados são de cada app.
   Recebe: ap — o aparelho; d — a base dele.
   Devolve: lista de 'contrato mês valor', por ordem. */
function rendasPedidas(ap, d) {
  return ap.pede().map((x) => { const [id, mes] = x.split(' '), r = d.recurring.find((y) => y.id === id); return [r.tx.contractId, mes, r.tx.amount].join(' '); }).sort();
}

/* Os meses a passar com uma pessoa só a abrir a app: abre, faz o que o caso
   diz, e volta a abrir. Um engano é uma renda confirmada que se apaga a seguir.
   Recebe: c — o caso; ap — o aparelho dela; maos — as mãos da app.
   Devolve: promessa das rendas pedidas em cada mês, depois de tudo feito. */
async function passarOsMeses(c, ap, maos) {
  const pedidas = [], acertar = async () => { await ap.enviar(); await ap.ler(); ap.abrir(); await ap.enviar(); };
  for (const [i, hoje] of MESES.entries()) {
    dia(maos, hoje);
    // o que o arranque muda sai logo, antes de a pessoa chegar a um botão
    await ap.ler(); ap.abrir(); await ap.enviar(); await ap.ler();
    for (const [cid, gestos] of Object.entries(c.gestos)) maos.faz(cid, gestos[i]);
    await acertar();
    if (Object.values(c.gestos).some((gestos) => gestos[i] === 'engana-se')) {
      for (const [cid, gestos] of Object.entries(c.gestos)) if (gestos[i] === 'engana-se') maos.faz(cid, 'apaga');
      await acertar();
    }
    await ap.ler();
    pedidas.push(hoje.slice(0, 7) + ': ' + rendasPedidas(ap, ap.db()).join(', '));
  }
  return pedidas;
}

propriedades('o dono não abre a app, e um gestor com o cargo todo faz o que ele faria', FICHEIRO, {
  // cada caso são três meses vividos duas vezes, e custa quatro dos outros: CASOS=1000 corre mais
  casos: 100,
  antes: montar,
  gerar(g) {
    const d = arrendar(g, carteira(g, HOJE, ['ana']), HOJE);
    return { d, extras: extras(g), gestos: Object.fromEntries(d.contracts.map((c) => [c.id, MESES.map(() => g.de(GESTOS))])) };
  },
  async correr(c) {
    if (!c.d.contracts.length) return null;
    const inicio = doDono(m, c, S.ana), participants = [S.ana.id], db = S.env.DB._db;
    const perms = normalizarPerms(PERMS);
    db.prepare('DELETE FROM user_services').run();   // os que o grupo anterior desligou
    semear(inicio.ents, S.ana);
    const doDonoSo = await passarOsMeses(c, aparelho(p, S.ana, 'X', { '*': { participants } }), p);
    // o mesmo, com o gestor: os contratos são dele, para os poder renovar; os planeados são do dono
    dia(p, HOJE);
    await colaborador(perms, inicio);
    semear(inicio.ents, S.ana);
    db.prepare("UPDATE records SET created_by = ? WHERE kind = 'contract'").run(S.rui.id);
    const comGestor = await passarOsMeses(c, aparelho(p, S.rui, 'X', { '*': { participants, collab: { id: 'x', roleId: 'G1', roleName: 'Cargo', perms } } }), p);
    // e no fim o dono abre a app dele
    const A = aparelho(p, S.ana, 'Y', { '*': { participants } });
    await A.ler(); const antes = rendasPedidas(A, A.db());
    A.abrir(); await A.enviar(); await A.ler(true);
    const depois = rendasPedidas(A, A.db());
    dia(p, HOJE);
    return { doDonoSo, comGestor, antes, depois };
  },
  regras: {
    'as rendas pedidas em cada mês são as mesmas': (c, r) => (r ? igual(r.comGestor, r.doDonoSo) : false),
    'e o dono, ao voltar, não tem nada a acertar': (c, r) => (r ? igual(r.depois, r.antes) : false),
  },
});

/* ---- as próprias ferramentas ---- */

describe('os geradores', () => {
  test('a mesma semente dá sempre o mesmo caso, e a fita dele também', () => {
    const faz = (g) => { const d = carteira(g, HOJE, ['ana', 'bia']); return { d, es: edicoes(g, d, 'A', HOJE) }; };
    const g = sorteio(7, 5), c = faz(g);
    igual(faz(sorteio(7, 5)), c);
    igual(faz(sorteio(0, 5, g.fita)), c);
    assert.notDeepEqual(copia(faz(sorteio(8, 5))), copia(c));
  });

  test('um caso que falha encolhe até ao mais simples que ainda falha', async () => {
    const faz = (fita) => { const g = sorteio(0, 8, fita); return g.lista(g.vezes(8), () => g.int(0, 100)); };
    const falha = (l) => l.some((x) => x >= 40), g = sorteio(3, 8);
    g.lista(g.vezes(8), () => g.int(0, 100));
    assert.ok(falha(faz(g.fita)));
    const fim = faz(await encolher(g.fita, async (f) => falha(faz(f))));
    assert.equal(fim.length, 1);
    assert.ok(fim[0] >= 40 && fim[0] < 80, String(fim[0]));
  });

  test('o estado lido da base é o que a rota do estado manda', async () => {
    await montar();
    const limpa = (st) => ({ off: st.servicos.desligados, houses: st.houses.map((h) => ({ id: h.id, mine: h.mine, ownerId: h.ownerId, participants: h.participants.slice().sort(), perms: (h.collab && h.collab.perms) || null, data: h.data })).sort((a, b) => (a.id < b.id ? -1 : 1)),
      records: st.records.map((x) => ({ k: x.houseId + x.kind + x.id, autor: x.author, criou: x.createdBy, data: x.data })).sort((a, b) => (a.k < b.k ? -1 : 1)) });
    const env = S.env;
    for (let i = 1; i <= 6; i++) {
      const g = sorteio(i, 6), e = S.env = ambiente();
      const ana = await conta(e, 'Ana', { plano: 'pro' }), rui = await conta(e, 'Rui', { plano: 'pro' }), perms = normalizarPerms(PERMS.filter(() => g.sim(0.4)));
      S.por = null;
      semear(doDono(m, { d: carteira(g, HOJE, ['ana']) }, ana).ents, ana);
      const casas = e.DB._db.prepare('SELECT id FROM houses').all().map((x) => x.id);
      await cargo(e, ana, 'Cargo', perms.length ? perms : ['visit.view'], 'G');
      await darCargo(e, ana, rui, 'G', casas);
      if (i % 2) await desligar(e, i % 3 ? rui : ana, 'contracts');
      for (const [quem, collab] of [[ana, null], [rui, { perms: perms.length ? perms : ['visit.view'] }]]) {
        const real = await estado(e, quem), c = { participants: [ana.id] };
        if (collab) c.collab = collab;
        igual(limpa(JSON.parse(await estadoDaBase(quem, { '*': c }, real.servicos.desligados))), limpa(real));
      }
    }
    S.env = env; S.por = null;
  });
});
