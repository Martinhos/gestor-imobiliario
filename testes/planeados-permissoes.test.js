// O planeado da renda de um contrato que o cargo não mostra (KAN-588): um
// colaborador com «Adicionar e confirmar planeados» e sem «Ver contratos»
// recebe a renda planeada sem o contrato dela. Abrir a app tomava-a por órfã e
// apagava-a ao dono, com a divisão e as notas. Aqui corre o cliente a sério
// contra as rotas do worker, com a app de agora e com a derivação que as apps
// já instaladas (até à v156) trazem. A promessa maior: abrir a app, com
// qualquer cargo, não muda nenhum planeado do dono. E a outra metade: com o dono sem
// abrir a app, quem recebe tudo continua a fazer a conta das rendas, e o
// servidor aceita o que bate com o que está na base.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { carregarTudo } from './arnes.js';
import { ambiente, conta, casa, registo, cargo, darCargo, comproprietario, sync, pedir } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { podeApagarPlaneado, podeCriarPlaneado, planeadoAceite, planeadoSemRazao, planeadoRepetido, arrumarOrigens } from '../worker/src/lib/permissoes.js';
import { emAtraso, atrasosPorPessoa } from '../worker/src/lib/avisos-atraso.js';

const HOJE = '2027-01-05';

/* As derivações do arranque como as apps até à v156 as têm: só olham para os
   serviços, e não para o que o cargo mostra. */
const DERIVACAO_ANTIGA = `
syncAllContractRecs=function(){
  if(!servicoLigado('contracts'))return;
  (db.recurring||[]).slice().forEach(r=>{if(r.auto&&!(r.tx||{}).loanId&&!(r.tx||{}).propRec&&!recLoanId(r)&&(!r.tx.contractId||!db.contracts.some(c=>c.id===r.tx.contractId)))db.recurring=db.recurring.filter(x=>x.id!==r.id)});
  db.contracts.forEach(syncContractRec);
};
syncAllLoanRecs=function(){
  const live=id=>db.properties.some(p=>(p.loans||[]).some(l=>l.id===id));
  (db.recurring||[]).slice().forEach(r=>{if(r.auto&&(r.tx||{}).loanId&&!live(r.tx.loanId))db.recurring=db.recurring.filter(x=>x.id!==r.id)});
  db.properties.forEach(p=>(p.loans||[]).forEach(l=>syncLoanRec(p,l)));
};
recPassarUma=function(r){
  r.next=nextDate(r.next,r.every);r.until='';
  if(r.end&&r.next>r.end){db.recurring=db.recurring.filter(x=>x.id!==r.id);return false}
  return true;
};
recRefaco=function(){return true};
recTalvezRenda=function(){return false};
`;

/* A app de uma conta, com o estado do servidor lido.
   Recebe: env — o ambiente do worker; quem — a conta; antiga (opcional) —
   true para a derivação das apps já instaladas; hoje (opcional) — o dia.
   Devolve: a app; em __ops, as operações que mandou. */
async function aparelho(env, quem, antiga, hoje = HOJE) {
  const app = carregarTudo({ hoje });
  if (antiga) vm.runInContext(DERIVACAO_ANTIGA, app.__ctx);
  app.__ops = [];
  app.fetch = (url, o) => {
    if (url === '/api/sync') app.__ops.push(...JSON.parse(o.body).ops);
    return handleApi(new Request('https://app.exemplo.pt' + url, { method: (o && o.method) || 'GET', headers: o && o.headers, body: o && o.body }), env, { waitUntil() {} });
  };
  for (const n of ['toast', 'avisoComAjuda', 'setSyncBadge', 'render', 'buildNav', 'subirPendentes', 'closeAllModals']) app[n] = () => {};
  app.CW.user = { id: quem.id, name: quem.name, email: quem.email, token: quem.token };
  await ler(app);
  return app;
}

/* Lê o estado do servidor, sem deixar um envio agendado.
   Recebe: app. Devolve: promessa de nada. */
async function ler(app) { await app.pullNow(true); app.clearTimeout(app.pushTimer); }

/* Envia o que houver, sem esperar pelo temporizador.
   Recebe: app. Devolve: promessa das operações que este envio mandou. */
async function enviar(app) {
  const n = app.__ops.length;
  app.clearTimeout(app.pushTimer); await app.pushNow(); app.clearTimeout(app.pushTimer);
  return app.__ops.slice(n);
}

/* O que a app faz ao abrir, com o estado já lido (arranque.js:derivarDoArranque).
   Recebe: app. Devolve: promessa das operações enviadas. */
function abrir(app) {
  app.syncAllContractRecs(); app.syncAllLoanRecs(); app.syncAllPropRecs(); app.save();
  return enviar(app);
}

/* As operações que apagam planeados.
   Recebe: ops. Devolve: as que são «del» de um 'rec'. */
const apagares = (ops) => ops.filter((o) => o.op === 'del' && o.kind === 'rec');

/* A linha de um planeado na base.
   Recebe: env; id. Devolve: promessa de { apagado, dados }. */
async function naBase(env, id) {
  const r = await env.DB.prepare("SELECT deleted, data FROM records WHERE kind = 'rec' AND id = ?").bind(id).first();
  return r && { apagado: !!r.deleted, dados: JSON.parse(r.data) };
}

/* Uma casa da Ana com um contrato que acaba a 20 de janeiro, a renda dele
   planeada (com a divisão, quem paga e as notas dela) e a prestação de uma
   hipoteca; e o Bruno com um cargo nela.
   Recebe: perms — as permissões do cargo; o (opcional) — campos a mudar no
   planeado da renda; x (opcional) — o que muda no resto: { ct — campos do
   contrato, casa — campos da ficha, pagas — false para não haver rendas
   registadas, tx — campos das rendas }. Devolve: promessa de { env, ana, bruno }. */
async function montar(perms, o, x = {}) {
  const env = ambiente();
  const ana = await conta(env, 'Ana', { plano: 'pro' }), bruno = await conta(env, 'Bruno', { plano: 'pro' });
  await casa(env, ana, 'H1', Object.assign({ id: 'H1', name: 'Casa', use: 'investimento',
    loans: [{ id: 'L1', name: 'Aquisição', outstanding: 50000, capitalInicio: 50000, years: 20, rate: 3, start: '2020-01-08' }] }, x.casa));
  await registo(env, 'H1', 'contract', 'C1', Object.assign({ id: 'C1', propertyId: 'H1', rent: 500, start: '2026-01-01', end: '2027-01-20', payDay: 1, active: true, autoRec: true }, x.ct), ana.id);
  for (let m = 1; m <= 12 && x.pagas !== false; m++) {
    const mes = '2026-' + String(m).padStart(2, '0');
    await registo(env, 'H1', 'tx', 'T' + m, Object.assign({ id: 'T' + m, kind: 'income', category: 'Rendas', sub: 'Renda mensal', propertyId: 'H1', contractId: 'C1', amount: 500, date: mes + '-02', periodo: mes }, x.tx), ana.id);
  }
  await registo(env, 'H1', 'rec', 'R1', Object.assign({ id: 'R1', auto: true, name: 'Renda', autoName: 'Renda', every: 'month', next: '2027-01-01', until: '', end: '2027-01-20',
    tx: { kind: 'income', label: 'Renda', category: 'Rendas', sub: 'Renda mensal', amount: 500, propertyId: 'H1', contractId: 'C1', paidBy: ana.id,
      notes: 'Paga por transferência', split: { mode: 'percent', parts: { [ana.id]: 100 } } } }, o || {}), ana.id);
  await registo(env, 'H1', 'rec', 'R2', { id: 'R2', auto: true, name: 'Prestação', autoName: 'Prestação', every: 'month', next: '2027-01-08', until: '', end: '',
    tx: { kind: 'loan', label: 'Prestação', amount: 300, propertyId: 'H1', loanId: 'L1', notes: 'Débito direto' } }, ana.id);
  if (perms) { await cargo(env, ana, 'Cargo', perms, 'G1'); await darCargo(env, ana, bruno, 'G1', ['H1']); }
  return { env, ana, bruno };
}

/* Todas as permissões que a conta da renda pede, e as de gravar. */
const TUDO = ['contract.view', 'contract.add', 'tx.view', 'tx.add', 'report.view', 'loan.view', 'rec.add', 'house.edit'];
const SEM_CONTRATOS = [['rec.add'], ['rec.add', 'tx.add'], ['rec.add', 'house.edit'], ['rec.add', 'tx.add', 'house.edit']];

describe('KAN-588: abrir a app não apaga ao dono a renda de um contrato que o cargo não mostra', () => {
  for (const perms of SEM_CONTRATOS) {
    test('a app de agora, com ' + perms.join(' + ') + ', fica com os planeados e não manda apagar nada', async () => {
      const { env, ana, bruno } = await montar(perms);
      const b = await aparelho(env, bruno), antes = await naBase(env, 'R1');
      assert.equal(b.db.contracts.length, 0, 'o contrato não vem neste cargo');
      assert.deepEqual(apagares(await abrir(b)), []);
      assert.deepEqual([...b.db.recurring.map((r) => r.id)].sort(), ['R1', 'R2'], 'continua a ver a renda e a prestação');
      assert.deepEqual(await naBase(env, 'R1'), antes);
      assert.deepEqual([...b.recPending().map((r) => r.id)], ['R1'], 'e a renda pede confirmação, como antes');
      const a = await aparelho(env, ana); await abrir(a);
      const r = a.db.recurring.find((x) => x.id === 'R1');
      assert.equal(r.tx.notes, 'Paga por transferência');
      assert.equal(r.tx.split.parts[ana.id], 100);
      assert.equal(r.tx.paidBy, ana.id);
    });
    test('uma app antiga, com ' + perms.join(' + ') + ', manda apagar e o servidor recusa', async () => {
      const { env, bruno } = await montar(perms);
      const b = await aparelho(env, bruno, true), antes = await naBase(env, 'R1');
      const ops = await abrir(b);
      assert.ok(!b.db.recurring.some((r) => r.id === 'R1'), 'a derivação antiga tira-a do aparelho');
      if (perms.includes('house.edit')) assert.deepEqual(apagares(ops).map((o) => o.id), ['R1'], 'e com a ficha no cargo o «del» sai');
      assert.deepEqual(await naBase(env, 'R1'), antes, 'o planeado do dono fica como estava');
      assert.deepEqual(apagares(await enviar(b)), [], 'o envio seguinte não repete o «del»');
      await ler(b);
      assert.ok(b.db.recurring.some((r) => r.id === 'R1'), 'e a leitura seguinte devolve-a ao aparelho');
      assert.deepEqual(await enviar(b), [], 'sem nada por enviar');
    });
  }

  test('sem rede, com o cargo por chegar, abrir a app também não apaga nada', async () => {
    const { env, bruno } = await montar(['rec.add', 'house.edit']);
    const b = await aparelho(env, bruno);
    b.CW.cargos = {};
    assert.ok(b.recCargoPorSaber('H1'));
    b.syncAllContractRecs(); b.syncAllLoanRecs(); b.syncAllPropRecs();
    assert.deepEqual([...b.db.recurring.map((r) => [r.id, r.next])], [['R1', '2027-01-01'], ['R2', '2027-01-08']].sort());
  });

  test('a prestação de uma hipoteca que o cargo não mostra fica, e o servidor não a deixa apagar', async () => {
    const { env, bruno } = await montar(['rec.add']);
    const b = await aparelho(env, bruno);
    assert.equal((b.db.properties[0].loans || []).length, 0);
    await abrir(b);
    assert.ok(b.db.recurring.some((r) => r.id === 'R2'));
    assert.equal((await sync(env, bruno, [{ op: 'del', scope: 'record', houseId: 'H1', kind: 'rec', id: 'R2' }]))[0].status, 403);
  });

  test('um planeado do próprio, de quando o cargo mostrava os contratos, também não se apaga às escuras', async () => {
    const { env, bruno } = await montar(['rec.add', 'house.edit'], { end: '' });
    await env.DB.prepare("UPDATE records SET created_by = ? WHERE id = 'R1'").bind(bruno.id).run();
    const b = await aparelho(env, bruno, true);
    assert.equal(apagares(await abrir(b)).length, 1);
    assert.equal((await naBase(env, 'R1')).apagado, false);
  });
});

describe('KAN-588: quem vê o contrato continua a poder apagar', () => {
  const del = [{ op: 'del', scope: 'record', houseId: 'H1', kind: 'rec', id: 'R1' }];
  test('o dono, um comproprietário e um colaborador com «Ver contratos»', async () => {
    const { env, ana } = await montar();
    const carla = await conta(env, 'Carla', { plano: 'pro' });
    await comproprietario(env, ana, carla, ['H1']);
    assert.equal((await sync(env, carla, del))[0].ok, true);
    assert.equal((await naBase(env, 'R1')).apagado, true);
    const x = await montar(['contract.view', 'tx.view', 'rec.add']);
    assert.equal((await sync(x.env, x.bruno, del))[0].ok, true);
    assert.equal((await naBase(x.env, 'R1')).apagado, true);
    const y = await montar();
    assert.equal((await sync(y.env, y.ana, del))[0].ok, true);
  });
  test('um contrato que já não existe leva o planeado, na app de quem recebe tudo e na do dono', async () => {
    for (const [perms, sai] of [[TUDO, true], [['contract.view', 'tx.view', 'rec.add'], false], [null, true]]) {
      const { env, ana, bruno } = await montar(perms);
      await env.DB.prepare("UPDATE records SET deleted = 1 WHERE kind = 'contract'").run();
      assert.deepEqual(apagares(await abrir(await aparelho(env, perms ? bruno : ana))).map((o) => o.id), sai ? ['R1'] : []);
      assert.equal((await naBase(env, 'R1')).apagado, sai, 'sem «Ver avaliação» fica para quem recebe tudo');
    }
  });
  test('terminar o contrato, ou desligar o automático, é um gesto e tira o planeado também a quem colabora', async () => {
    for (const muda of [{ status: 'terminado', endedAt: '2026-12-31', active: false }, { autoRec: false }, { rent: 0 }]) {
      const { env, bruno } = await montar(TUDO);
      const b = await aparelho(env, bruno), c = b.db.contracts[0];
      Object.assign(c, muda); b.syncContractRec(c); b.save();
      assert.equal(b.db.recurring.some((r) => r.id === 'R1'), false, JSON.stringify(muda));
    }
  });
  test('um planeado feito à mão que termina continua a confirmar-se sem ver contratos', async () => {
    const { env, bruno } = await montar(['rec.add'], { auto: false, every: 'once' });
    assert.equal((await sync(env, bruno, del))[0].ok, true);
  });
  test('o DELETE de um registo tem a mesma regra', async () => {
    const { env, ana, bruno } = await montar(['rec.add', 'house.edit']);
    const r = await pedir(env, bruno, '/api/houses/H1/records/rec/R1', 'DELETE');
    assert.equal(r.status, 403);
    assert.match((await r.json()).error, /contrato/);
    assert.equal((await pedir(env, ana, '/api/houses/H1/records/rec/R1', 'DELETE')).status, 200);
  });
});

describe('KAN-588: confirmar ou recusar a última renda, sem ver o contrato', () => {
  const PERMS = ['rec.add', 'tx.add', 'house.edit'];
  test('numa app antiga a renda entra, e o planeado fica: volta a pedir-se até o dono abrir a app', async () => {
    const { env, ana, bruno } = await montar(PERMS);
    const b = await aparelho(env, bruno, true);
    b.quickConfirmRec('R1', { dia: '2027-01-04' });
    const ops = await enviar(b);
    assert.ok(ops.some((o) => o.op === 'put' && o.kind === 'tx' && o.data.periodo === '2027-01'));
    assert.equal(apagares(ops).length, 1);
    assert.equal((await naBase(env, 'R1')).apagado, false);
    assert.deepEqual(apagares(await abrir(await aparelho(env, ana))).map((o) => o.id), ['R1'], 'o dono vê a renda e tira-o');
  });
  test('a app de agora não apaga: o planeado fica para lá do fim, calado, e a app do dono tira-o', async () => {
    for (const acao of ['confirmar', 'recusar']) {
      const { env, ana, bruno } = await montar(PERMS);
      const b = await aparelho(env, bruno);
      if (acao === 'confirmar') b.quickConfirmRec('R1', { dia: '2027-01-04' });
      else { b.confirmModal = (t, h, sim) => sim(); b.CW.rejectRec('R1'); }
      assert.deepEqual(apagares(await enviar(b)), [], acao);
      assert.equal((await naBase(env, 'R1')).dados.next, '2027-02-01', acao);
      await ler(b); await abrir(b);
      const r = b.db.recurring.find((x) => x.id === 'R1');
      assert.ok(b.recJaAcabou(r) && b.recAcabouNaVenda(r), acao);
      assert.equal(b.recPodeConfirmarJa(r), false, acao + ': não se confirma outra vez');
      assert.equal(b.recPorConfirmar(Object.assign({}, r, { next: '2027-01-03', end: '2027-01-02' })), false);
      const a = await aparelho(env, ana);
      assert.equal(a.recPending().length, 0, acao);
      assert.deepEqual(apagares(await abrir(a)).map((o) => o.id), ['R1'], acao + ': o dono, que vê o contrato, tira-o');
      assert.equal(a.db.recurring.some((x) => x.tx.contractId === 'C1'), false);
    }
  });
  test('quem vê o contrato e não edita a ficha confirma-a, e ela fica confirmada depois de reabrir', async () => {
    const { env, ana, bruno } = await montar(['tx.view', 'tx.add', 'rec.add', 'contract.view', 'loan.view', 'report.view']);
    const b = await aparelho(env, bruno);
    b.quickConfirmRec('R1', { dia: '2027-01-04' });
    await enviar(b); await ler(b); await abrir(b); await ler(b);
    assert.equal(b.recPending().some((r) => r.id === 'R1'), false);
    assert.equal((await naBase(env, 'R1')).dados.next, '2027-02-01');
    assert.deepEqual([...((await atrasosPorPessoa(env, '2027-01-06')).get(ana.id) || new Map()).values()].filter((x) => /Renda/.test(x.linha.descricao)), []);
  });
  test('e em fevereiro ninguém é avisado de uma renda que não existe', async () => {
    const { env, ana, bruno } = await montar(['rec.add', 'tx.add']);
    const b = await aparelho(env, bruno);
    b.quickConfirmRec('R1', { dia: '2027-01-04' }); await enviar(b);
    const email = [...((await atrasosPorPessoa(env, '2027-02-05')).get(ana.id) || new Map()).values()].map((x) => x.linha.descricao);
    assert.deepEqual(email.filter((x) => /Renda/.test(x)), []);
    assert.ok(email.length, 'a prestação, essa, está em atraso');
    const n = await aparelho(env, bruno, false, '2027-02-05');
    assert.equal(n.recPending().some((r) => r.id === 'R1'), false);
    assert.deepEqual([...n.datasEmFalta(n.db.recurring.find((r) => r.id === 'R1'))], []);
    assert.match(n.recSelo(n.db.recurring.find((r) => r.id === 'R1')), />Terminado</);
    const r = { auto: true, next: '2027-02-01', until: '', end: '2027-01-20' };
    assert.equal(emAtraso(r, '2027-02-05'), false);
    assert.equal(emAtraso(Object.assign({}, r, { end: '2027-02-01' }), '2027-02-05'), true, 'no próprio dia do fim ainda se pede');
    assert.equal(emAtraso(Object.assign({}, r, { end: '' }), '2027-02-05'), true);
  });
  test('uma renda no mesmo pedido, gravada ou inventada, não deixa apagar o planeado', async () => {
    const renda = { id: 'N1', kind: 'income', category: 'Rendas', sub: 'Renda mensal', propertyId: 'H1', contractId: 'C1', amount: 500, date: '2027-01-04', periodo: '2027-01' };
    const put = (x) => Object.assign({ op: 'put', scope: 'record', houseId: 'H1', kind: 'tx', id: 'N1', data: renda }, x);
    const del = (kind, id) => ({ op: 'del', scope: 'record', houseId: 'H1', kind, id });
    for (const antes of [[put()], [put({ base: renda })], [put(), del('tx', 'N1')], [put(), del('rec', 'R1')]]) {
      const { env, bruno } = await montar(PERMS);
      const r = await sync(env, bruno, [...antes, del('rec', 'R1')]);
      assert.equal(r[r.length - 1].status, 403);
      assert.equal((await naBase(env, 'R1')).apagado, false);
    }
  });
  test('levar a data ao último mês e pedir para apagar também não', async () => {
    const { env, bruno } = await montar(PERMS, { end: '2029-06-30' }, { ct: { end: '2029-06-30' } });
    const dados = Object.assign({}, (await naBase(env, 'R1')).dados, { next: '2029-06-01' });
    await sync(env, bruno, [{ op: 'put', scope: 'record', houseId: 'H1', kind: 'rec', id: 'R1', data: dados }]);
    assert.equal((await sync(env, bruno, [{ op: 'del', scope: 'record', houseId: 'H1', kind: 'rec', id: 'R1' }]))[0].status, 403);
  });
});

describe('KAN-588: sem ver os movimentos, a próxima renda não volta ao início do contrato', () => {
  const PERMS = ['contract.view', 'rec.add'];
  test('a app de agora deixa a data onde estava', async () => {
    const { env, bruno } = await montar(PERMS);
    const b = await aparelho(env, bruno);
    await abrir(b);
    assert.equal(b.db.recurring.find((r) => r.id === 'R1').next, '2027-01-01');
    assert.equal((await naBase(env, 'R1')).dados.next, '2027-01-01');
  });
  test('uma app antiga recua-a no aparelho, e o servidor fica com a de antes', async () => {
    const { env, bruno } = await montar(PERMS);
    const b = await aparelho(env, bruno, true);
    await abrir(b);
    assert.equal(b.db.recurring.find((r) => r.id === 'R1').next, '2026-01-01');
    assert.equal((await naBase(env, 'R1')).dados.next, '2027-01-01');
    await ler(b);
    assert.equal(b.db.recurring.find((r) => r.id === 'R1').next, '2027-01-01');
  });
  test('uma casa comprada com inquilino: sem «Ver avaliação» a data de compra não vem, e a renda não recua', async () => {
    for (const antiga of [false, true]) {
      const { env, bruno } = await montar(['tx.view', 'contract.view', 'rec.add'], { end: '' },
        { ct: { start: '2015-01-01', end: '' }, casa: { purchaseDate: '2026-12-15' }, pagas: false });
      const b = await aparelho(env, bruno, antiga);
      assert.ok(!b.db.properties[0].purchaseDate);
      await abrir(b);
      assert.equal((await naBase(env, 'R1')).dados.next, '2027-01-01', antiga ? 'app antiga' : 'app de agora');
    }
  });
  test('as rendas numa categoria com outro nome, que só a conta do dono conhece, também não a fazem recuar', async () => {
    const { env, bruno } = await montar(TUDO, { end: '' }, { ct: { end: '' }, tx: { category: 'Arrendamentos', sub: 'Mensal' } });
    await abrir(await aparelho(env, bruno));
    assert.equal((await naBase(env, 'R1')).dados.next, '2027-01-01');
  });
  test('gravar outra coisa no contrato não apaga a renda que continua depois do termo', async () => {
    for (const antiga of [false, true]) for (const meu of [false, true]) {
      const { env, bruno } = await montar(['contract.add', 'rec.add', 'house.edit'], { end: '' }, { ct: { end: '2026-06-30' } });
      if (meu) await env.DB.prepare("UPDATE records SET created_by = ? WHERE id = 'R1'").bind(bruno.id).run();
      const b = await aparelho(env, bruno, antiga), c = b.db.contracts[0];
      c.notes = 'telefone novo'; b.syncContractRec(c); b.save(); await enviar(b);
      const r = await naBase(env, 'R1');
      assert.deepEqual([r.apagado, r.dados.next], [false, '2027-01-01'], (antiga ? 'app antiga' : 'app de agora') + (meu ? ', planeado do próprio' : ''));
    }
  });
});

describe('KAN-588: o que quem colabora ainda acerta', () => {
  test('uma renda registada à mão passa o planeado para o mês seguinte, e só para a frente', async () => {
    const { env, bruno } = await montar(['contract.view', 'tx.view', 'tx.add', 'rec.add'], { end: '' }, { ct: { end: '' } });
    const b = await aparelho(env, bruno);
    b.db.transactions.push({ id: 'N1', kind: 'income', category: 'Rendas', sub: 'Renda mensal', propertyId: 'H1', contractId: 'C1', amount: 500, date: '2027-01-04', periodo: '2027-01' });
    await abrir(b);
    assert.equal((await naBase(env, 'R1')).dados.next, '2027-02-01');
    b.db.transactions = b.db.transactions.filter((t) => t.id !== 'N1');
    await abrir(b);
    assert.equal((await naBase(env, 'R1')).dados.next, '2027-02-01', 'sem «Ver avaliação» não sabe até onde recuar');
  });
  test('um contrato que o próprio adiciona ganha o planeado da renda', async () => {
    const { env, bruno } = await montar(['contract.add', 'rec.add'], { end: '' });
    const b = await aparelho(env, bruno);
    const c = { id: 'C2', propertyId: 'H1', rent: 400, start: '2027-01-01', end: '', payDay: 8, active: true, autoRec: true };
    b.db.contracts.push(c); b.syncContractRec(c); b.save(); await enviar(b);
    const r = b.db.recurring.find((x) => x.tx.contractId === 'C2');
    assert.equal((await naBase(env, r.id)).dados.next, '2027-01-08');
  });
});

describe('KAN-588: um planeado automático só nasce de quem vê a origem', () => {
  const novo = (tx) => ({ op: 'put', scope: 'record', houseId: 'H1', kind: 'rec', id: 'X1', data: { id: 'X1', auto: true, name: 'x', every: 'month', next: '2027-06-01', tx: Object.assign({ propertyId: 'H1', amount: 1 }, tx) } });
  test('sem ver o contrato, ou a hipoteca, o servidor recusa, e o do dono fica', async () => {
    const { env, ana, bruno } = await montar(['rec.add'], { end: '' }, { ct: { end: '' } });
    for (const tx of [{ kind: 'income', contractId: 'C1' }, { kind: 'loan', loanId: 'L1' }]) {
      const r = await sync(env, bruno, [novo(tx)]);
      assert.equal(r[0].status, 403);
      assert.match(r[0].error, /só o dono/);
    }
    await abrir(await aparelho(env, ana));
    assert.equal((await naBase(env, 'R1')).apagado, false);
  });
  test('um feito à mão, com o mesmo cargo, entra', async () => {
    const { env, bruno } = await montar(['rec.add']);
    const o = novo({ kind: 'expense', category: 'Outras' }); o.data.auto = false;
    assert.equal((await sync(env, bruno, [o]))[0].ok, true);
  });
  test('a regra pura: a mesma origem grava-se, outra não', () => {
    const r = (contractId) => ({ auto: true, tx: { kind: 'income', contractId } });
    assert.equal(podeCriarPlaneado(r('C1'), r('C1'), []), true);
    assert.equal(podeCriarPlaneado(r('C1'), r('C2'), []), false);
    assert.equal(podeCriarPlaneado(null, r('C1'), []), false);
    assert.equal(podeCriarPlaneado(null, r('C1'), ['contract.view']), true);
    assert.equal(podeCriarPlaneado(null, { auto: true, tx: { propRec: 'imi' } }, []), true);
  });
});

describe('KAN-588: o que a app diz a quem não vê o contrato', () => {
  test('o «Apagar» não se oferece, e a frase diz a quem pedir', async () => {
    const { env, bruno } = await montar(['rec.add', 'tx.add']);
    const b = await aparelho(env, bruno), r = b.db.recurring.find((x) => x.id === 'R1');
    assert.match(b.recusaApagarRec(r), /vem de um contrato.*Pede ao dono/);
    assert.equal(b.recPodeApagar(['R1']).ok.length, 0);
    let dito = ''; b.avisoComAjuda = (t) => { dito = t; }; b.confirmModal = () => assert.fail('não pergunta');
    b.delRec('R1');
    assert.equal(dito, b.recusaApagarRec(r));
  });
  test('o dono apaga como sempre', async () => {
    const { env, ana } = await montar();
    const a = await aparelho(env, ana);
    assert.equal(a.recusaApagarRec(a.db.recurring.find((x) => x.id === 'R1')), '');
  });
  test('a regra pura: sem dados legíveis ou sem origem, não inventa uma recusa', () => {
    assert.equal(podeApagarPlaneado(null, []), true);
    assert.equal(podeApagarPlaneado({ auto: true, tx: { propRec: 'imi' } }, []), true);
    assert.equal(podeApagarPlaneado({ auto: true, end: '2027-01-20', every: 'month', next: '2027-01-01', tx: { contractId: 'C1' } }, []), false);
  });
});

/* Um movimento da renda do contrato de montar, como a app o regista.
   Recebe: mes — 'AAAA-MM'; x (opcional) — campos a mudar. Devolve: o movimento. */
const renda = (mes, x) => Object.assign({ id: 'N' + mes, kind: 'income', category: 'Rendas', sub: 'Renda mensal', propertyId: 'H1', contractId: 'C1', amount: 500, date: mes + '-03', periodo: mes }, x);

/* Põe registos no nome de outra conta, como se fosse ela a criá-los.
   Recebe: env; quem — a conta; kinds — os tipos. Devolve: promessa. */
const criadosPor = (env, quem, ...kinds) => env.DB.prepare('UPDATE records SET created_by = ? WHERE kind IN (SELECT value FROM json_each(?))').bind(quem.id, JSON.stringify(kinds)).run();

/* As rendas e as prestações que a app pede agora.
   Recebe: app. Devolve: array de 'origem@data'. */
const pede = (app) => [...app.recPending().map((r) => (r.tx.contractId || r.tx.loanId) + '@' + r.next)].sort();

/* Os planeados de um contrato ou de uma hipoteca vivos na base.
   Recebe: env; origem — o id. Devolve: promessa dos dados deles. */
async function vivosDe(env, origem) {
  const rs = (await env.DB.prepare("SELECT data FROM records WHERE kind = 'rec' AND deleted = 0").all()).results.map((r) => JSON.parse(r.data));
  return rs.filter((r) => r.tx.contractId === origem || r.tx.loanId === origem);
}

describe('KAN-588: com o dono sem abrir a app, quem recebe tudo mantém as rendas', () => {
  test('o contrato passa o termo, a pessoa continua a pagar, e o mês seguinte pede-se', async () => {
    for (const perms of [TUDO, ['contract.view', 'tx.view', 'tx.add', 'rec.add']]) {
      const { env, ana, bruno } = await montar(perms);
      let b = await aparelho(env, bruno);
      b.quickConfirmRec('R1', { dia: '2027-01-05' }); await enviar(b);
      b = await aparelho(env, bruno, false, '2027-02-05'); await abrir(b);
      b.db.transactions.push(b.normTx(renda('2027-02'))); b.save(); await enviar(b);
      b = await aparelho(env, bruno, false, '2027-03-05'); await abrir(b); await ler(b);
      assert.ok(pede(b).includes('C1@2027-03-01'), perms.length + ': ' + pede(b));
      const email = [...((await atrasosPorPessoa(env, '2027-03-06')).get(ana.id) || new Map()).values()].map((x) => x.linha.data);
      assert.ok(email.includes('2027-03-01'), 'e o email do dono também a diz');
      assert.equal((await vivosDe(env, 'C1')).length, 1);
    }
  });
  test('renovar o contrato leva o fim ao planeado que o dono criou, com a divisão e as notas dele', async () => {
    const { env, bruno } = await montar(TUDO);
    await criadosPor(env, bruno, 'contract');
    let b = await aparelho(env, bruno);
    b.quickConfirmRec('R1', { dia: '2027-01-05' }); await enviar(b); await ler(b);
    const c = b.db.contracts[0]; c.end = '2028-01-20'; c.rent = 550; b.syncContractRec(c); b.save(); await enviar(b);
    const r = await naBase(env, 'R1');
    assert.deepEqual([r.apagado, r.dados.next, r.dados.end, r.dados.tx.amount, r.dados.tx.notes], [false, '2027-02-01', '2028-01-20', 550, 'Paga por transferência']);
    b = await aparelho(env, bruno, false, '2027-02-05'); await abrir(b);
    assert.ok(pede(b).includes('C1@2027-02-01'));
  });
  test('uma renda confirmada por engano e apagada volta a pedir-se, também a última', async () => {
    for (const fim of ['', '2027-01-20']) {
      const { env, bruno } = await montar(TUDO, { end: fim }, { ct: { end: fim } });
      let b = await aparelho(env, bruno);
      b.quickConfirmRec('R1', { dia: '2027-01-05' }); await enviar(b); await ler(b);
      b.delTx(b.db.transactions.find((t) => t.periodo === '2027-01').id); await enviar(b);
      b = await aparelho(env, bruno); await abrir(b);
      assert.ok(pede(b).includes('C1@2027-01-01'), fim);
      assert.equal((await naBase(env, 'R1')).dados.next, '2027-01-01', fim);
    }
  });
  test('terminar o contrato sem ver os movimentos tira a renda, e ela não volta', async () => {
    const { env, bruno } = await montar(['contract.view', 'contract.add', 'rec.add', 'house.edit']);
    await criadosPor(env, bruno, 'contract');
    const b = await aparelho(env, bruno), c = b.db.contracts[0];
    c.active = false; c.fisco = Object.assign({}, c.fisco, { cessacao: { data: '2026-12-31', motivo: '' } });
    b.syncContractRec(c); b.save(); await enviar(b); await ler(b); await abrir(b);
    assert.equal((await naBase(env, 'R1')).apagado, true);
    assert.deepEqual(pede(b), []);
  });
  test('a hipoteca mexida por quem edita a ficha leva a prestação planeada com ela', async () => {
    for (const perms of [TUDO, ['rec.add', 'house.edit', 'loan.view']]) {
      const { env, bruno } = await montar(perms);
      const b = await aparelho(env, bruno), l = b.prop('H1').loans[0];
      b.prop('H1').loans.push(Object.assign(JSON.parse(JSON.stringify(l)), { id: 'L2', name: 'Obras', outstanding: 9000, start: '2026-12-10' }));
      b.syncAllLoanRecs(); b.save(); await enviar(b);
      assert.equal((await vivosDe(env, 'L2')).length, 1, 'uma nova ganha a dela');
      const antes = (await naBase(env, 'R2')).dados.tx.amount;
      b.prop('H1').loans[0].rate = 6; b.syncAllLoanRecs(); b.save(); await enviar(b);
      const depois = (await naBase(env, 'R2')).dados.tx;
      if (perms === TUDO) assert.ok(depois.amount > antes, 'a taxa muda o valor'); else assert.equal(depois.amount, antes, 'sem ver as pagas, o valor fica');
      assert.equal(depois.notes, 'Débito direto');
      b.prop('H1').loans = []; b.syncAllLoanRecs(); b.save(); await enviar(b);
      assert.equal((await naBase(env, 'R2')).apagado, true, 'e apagá-la apaga-a');
    }
  });
  test('recuar à mão a data de um planeado, sem «Ver avaliação», fica', async () => {
    const { env, bruno } = await montar(['contract.view', 'tx.view', 'tx.add', 'rec.add'], { end: '', next: '2027-02-01' }, { ct: { end: '' } });
    await criadosPor(env, bruno, 'rec');
    const b = await aparelho(env, bruno);
    b.db.recurring.find((r) => r.id === 'R1').next = '2027-01-01'; b.save(); await enviar(b); await ler(b);
    assert.equal(b.db.recurring.find((r) => r.id === 'R1').next, '2027-01-01');
    assert.equal((await naBase(env, 'R1')).dados.next, '2027-01-01');
  });
  test('um planeado feito à mão com o «Até» antes da data continua à vista', async () => {
    const { env, ana } = await montar();
    await registo(env, 'H1', 'rec', 'M1', { id: 'M1', name: 'Jardineiro', every: 'month', next: '2027-01-03', until: '', end: '2026-12-31', tx: { kind: 'expense', label: 'Jardineiro', amount: 40, propertyId: 'H1', category: 'Outras' } }, ana.id);
    const a = await aparelho(env, ana), r = a.db.recurring.find((x) => x.id === 'M1');
    assert.match(a.vRecurring(), /Jardineiro/);
    assert.deepEqual([a.recJaAcabou(r), a.recPorConfirmar(r), emAtraso(r, '2027-01-05')], [false, true, true]);
  });
});

describe('KAN-588: o servidor julga o planeado de quem colabora pelo que está na base', () => {
  const HOJE_LA = '2027-01-05';
  const c = (x) => Object.assign({ id: 'C1', rent: 500, start: '2026-01-01', end: '2027-01-20', payDay: 1, active: true }, x);
  const r = (x) => Object.assign({ auto: true, every: 'month', next: '2027-01-01', until: '', end: '2027-01-20', tx: { kind: 'income', contractId: 'C1', amount: 500 } }, x);
  const pagos = (...meses) => meses.map((mes) => ({ tipo: 'tx', house_id: 'H1', id: 'C1', data: JSON.stringify({ mes, category: 'Rendas', sub: 'Renda mensal' }) }));
  const origens = (ct, txs = [], recs = {}) => arrumarOrigens([
    ...(ct ? [{ tipo: 'contract', house_id: 'H1', id: 'C1', data: JSON.stringify(ct) }] : []), ...txs,
    ...Object.entries(recs).map(([id, d]) => ({ tipo: 'rec', house_id: 'H1', id, data: JSON.stringify(d) })),
  ], ['H1']).get('H1');
  const sem = (rec, b, ficha = {}) => planeadoSemRazao(rec, 'R1', b, ficha, HOJE_LA);

  test('o que já não tem razão de ser: sem contrato, terminado, ou para lá do fim com a última renda registada', () => {
    assert.equal(sem(r(), origens(null)), true);
    assert.equal(sem(r(), origens(c())), false);
    for (const x of [{ active: false }, { rent: 0 }, { autoRec: false }, { fisco: { cessacao: { data: '2027-01-04' } } }]) assert.equal(sem(r(), origens(c(x))), true, JSON.stringify(x));
    assert.equal(sem(r(), origens(c({ fisco: { cessacao: { data: '2027-01-15' } } }))), false, 'o fim marcado ainda não chegou');
    const passou = r({ next: '2027-02-01' });
    assert.equal(sem(passou, origens(c())), false, 'falta a renda de janeiro');
    assert.equal(sem(passou, origens(c(), pagos('2027-01'))), true);
    assert.equal(sem(passou, origens(c({ end: '2026-12-20' }), pagos('2026-12', '2027-01'))), false, 'continua depois do termo');
    assert.equal(sem(r({ next: '2026-10-01' }), origens(c({ end: '2026-12-20' }))), true, 'o termo passou, e a app do dono já não a pede');
    assert.equal(sem(r({ next: '2026-10-01' }), origens(c({ end: '2026-12-20', fisco: { renovacoes: [{ fim: '2027-12-20' }] } }))), false, 'o termo passou, mas está renovado');
    assert.equal(sem(r({ next: '2027-02-01', desde: '2027-02-01' }), origens(c())), true, 'recusada desta vez');
    assert.equal(sem(r({ next: '2029-07-01', desde: '2029-07-01' }), origens(c({ end: '2029-06-30' }))), false, 'um «desde» de daqui a anos não conta');
    assert.equal(sem(passou, origens(c({ fisco: { renovacoes: [{ fim: '2028-01-20' }] } }), pagos('2027-01'))), false, 'renovado');
  });
  test('numa hipoteca: apagada, paga, ou com o automático desligado', () => {
    const p = r({ end: '', tx: { kind: 'loan', loanId: 'L1', amount: 300 } }), b = origens(c());
    assert.equal(sem(p, b, { loans: [{ id: 'L1', outstanding: 10 }] }), false);
    for (const loans of [[], [{ id: 'L1', outstanding: 0 }], [{ id: 'L1', outstanding: 10, autoRec: false }]]) assert.equal(sem(p, b, { loans }), true);
    assert.equal(sem({ auto: true, next: '2027-01-01', tx: { kind: 'income' } }, b), false, 'sem origem escrita não se sabe');
    assert.equal(sem({ next: '2027-01-01', tx: { contractId: 'C9' } }, b), false, 'nem num feito à mão');
  });
  test('a próxima renda recua até ao início do contrato, à compra ou ao «desde», e nunca para um mês com renda', () => {
    const recua = (para, { ct, txs, compra, antes, perms = ['rec.add'] } = {}) => {
      const a = r(Object.assign({ next: '2027-03-01', until: '2027-03-08', end: '' }, antes)), d = Object.assign({}, a, { next: para, until: '' });
      return planeadoAceite(a, d, d, origens(c(Object.assign({ end: '' }, ct)), txs), { purchaseDate: compra }, perms).next;
    };
    assert.equal(recua('2027-02-01'), '2027-02-01');
    assert.equal(recua('2026-01-01'), '2026-01-01');
    assert.equal(recua('2025-12-01'), '2027-03-01', 'antes do início');
    assert.equal(recua('2026-02-01', { ct: { advance: 2 } }), '2027-03-01', 'nas rendas antecipadas');
    assert.equal(recua('2026-01-01', { ct: { start: '2026-01-10' } }), '2027-03-01', 'começa depois do dia de pagamento');
    assert.equal(recua('2026-06-01', { compra: '2026-06-15' }), '2027-03-01', 'antes da compra');
    assert.equal(recua('2026-07-01', { compra: '2026-06-15' }), '2026-07-01');
    assert.equal(recua('2027-01-01', { antes: { desde: '2027-02-01' } }), '2027-03-01', 'antes do «Começar a partir de hoje»');
    assert.equal(recua('2027-02-01', { txs: pagos('2027-02') }), '2027-03-01', 'já tem renda');
    assert.equal(recua('2027-01-01', { txs: pagos('2027-02') }), '2027-03-01', 'às cegas, por trás de um mês com renda');
    assert.equal(recua('2027-01-01', { txs: pagos('2027-02'), perms: ['rec.add', 'tx.view'] }), '2027-01-01', 'o Anular de quem vê os movimentos');
    assert.equal(recua('2027-02-01', { txs: [{ tipo: 'tx', house_id: 'H1', id: 'C1', data: '{"mes":"2027-02","category":"Arrendamentos","sub":""}' }] }), '2027-03-01', 'na dúvida, não');
    assert.equal(recua('2027-02-01', { txs: [{ tipo: 'tx', house_id: 'H1', id: 'C1', data: '{"mes":"2027-02","category":"Rendas","sub":"Caução"}' }] }), '2027-02-01', 'a caução não paga mês nenhum');
    const m = { next: '2027-03-01', tx: { kind: 'expense' } }, d = { next: '2026-01-01', tx: m.tx };
    assert.equal(planeadoAceite(m, d, d, origens(c()), {}, []).next, '2026-01-01', 'um feito à mão recua à vontade');
  });
  test('o fim e o valor entram quando são os do contrato, e mais nada', () => {
    const grava = (x, tx, ct, txs) => {
      const a = r(), chega = Object.assign({}, a, x, { tx: Object.assign({}, a.tx, tx) });
      const o = planeadoAceite(a, chega, a, origens(c(ct), txs), {}, ['rec.add']);
      return [o.end, o.tx.amount];
    };
    assert.deepEqual(grava({ end: '2028-01-20' }, {}, { end: '2028-01-20' }), ['2028-01-20', 500]);
    assert.deepEqual(grava({ end: '2030-01-20' }, {}, {}), ['2027-01-20', 500]);
    assert.deepEqual(grava({ end: '' }, {}, {}), ['2027-01-20', 500]);
    assert.deepEqual(grava({ end: '' }, {}, { end: '' }), ['', 500]);
    assert.deepEqual(grava({ end: '' }, {}, {}, pagos('2027-02')), ['', 500], 'continua depois do termo');
    assert.deepEqual(grava({}, { amount: 550 }, { rent: 550 }), ['2027-01-20', 550]);
    assert.deepEqual(grava({}, { amount: 1 }, {}), ['2027-01-20', 500]);
  });
  test('um segundo planeado do mesmo contrato não entra, nem de quem o vê', async () => {
    const b = origens(c(), [], { R1: r() });
    assert.equal(planeadoRepetido(null, r(), 'X1', b), true);
    assert.equal(planeadoRepetido(null, r(), 'R1', b), false);
    assert.equal(planeadoRepetido(r(), r(), 'X1', b), false, 'um que já lá estava grava-se');
    const { env, ana, bruno } = await montar(TUDO, { end: '' }, { ct: { end: '' } });
    const x = { op: 'put', scope: 'record', houseId: 'H1', kind: 'rec', id: 'X1', data: { id: 'X1', auto: true, every: 'month', next: '2027-06-01', tx: { kind: 'income', propertyId: 'H1', contractId: 'C1', amount: 1 } } };
    const res = await sync(env, bruno, [x]);
    assert.equal(res[0].status, 403); assert.match(res[0].error, /já tem um planeado/);
    await abrir(await aparelho(env, ana));
    assert.equal((await naBase(env, 'R1')).apagado, false);
    const del = { op: 'del', scope: 'record', houseId: 'H1', kind: 'rec', id: 'R1' };
    await criadosPor(env, bruno, 'rec');
    assert.deepEqual((await sync(env, bruno, [x, del])).map((y) => y.ok), [true, true], 'trocar um por outro no mesmo pedido, sim');
  });
  test('uma leitura da base por pedido, e não por planeado', async () => {
    const conta1 = async (n) => {
      const { env, bruno } = await montar(['rec.add']);
      let lidas = 0; const prepare = env.DB.prepare.bind(env.DB);
      env.DB.prepare = (sql) => { if (/^\s*(SELECT|WITH)/i.test(sql)) lidas++; return prepare(sql); };
      const ops = Array.from({ length: n }, (_, i) => ({ op: 'put', scope: 'record', houseId: 'H1', kind: 'rec', id: 'M' + i, data: { id: 'M' + i, name: 'x', every: 'month', next: '2027-01-01', tx: { kind: 'expense', propertyId: 'H1', amount: 1 } } }));
      assert.ok((await sync(env, bruno, ops)).every((y) => y.ok));
      return lidas;
    };
    assert.equal(await conta1(150), await conta1(1));
  });
});

describe('KAN-588: o planeado que sai e volta, e o que o servidor não conhece', () => {
  const op = (o, id, data, houseId = 'H1') => Object.assign({ op: o, scope: 'record', houseId, kind: 'rec', id }, data ? { data: Object.assign({ id }, data) } : {});
  const auto = (x, tx) => Object.assign({ auto: true, name: 'Renda', every: 'month', next: '2027-01-01', until: '', end: '2027-01-20', tx: Object.assign({ kind: 'income', propertyId: 'H1', contractId: 'C1', amount: 500 }, tx) }, x);

  test('uma renda paga só em parte depois do termo diz que o contrato continua, e a app antiga não o apaga', async () => {
    const { env, ana, bruno } = await montar(['rec.add', 'house.edit'], { end: '', next: '2026-12-01' }, { ct: { end: '2026-11-20' } });
    await env.DB.prepare("DELETE FROM records WHERE id = 'T12'").run();
    await registo(env, 'H1', 'tx', 'TP', renda('2026-12', { id: 'TP', amount: 300, parcial: true }), ana.id);
    const ops = await abrir(await aparelho(env, bruno, true));
    assert.equal(apagares(ops).length, 1, 'a app de antes ainda o manda apagar');
    const r = await naBase(env, 'R1');
    assert.deepEqual([r.apagado, r.dados.tx.notes], [false, 'Paga por transferência']);
    await env.DB.prepare("UPDATE records SET deleted = 1 WHERE id = 'TP'").run();
    assert.equal((await sync(env, bruno, [op('del', 'R1')]))[0].ok, true, 'sem ela o contrato acabou no termo, e já não tem razão de ser');
  });
  test('«Terminar» e «Apagar» o contrato com «Anular» devolvem o planeado do dono como ele o tinha', async () => {
    const gestos = {
      terminar: (b) => b.ctTerminar('C1', '2027-01-04', '', {}),
      apagar: (b) => { b.confirmModal = (t, m, f) => f(); b.delContract('C1'); },
    };
    for (const [nome, fazer] of Object.entries(gestos)) {
      const { env, ana, bruno } = await montar([...TUDO, 'tenant.view']);
      await criadosPor(env, bruno, 'contract');
      const b = await aparelho(env, bruno); let anular; b.comDesfazer = (t, g) => { anular = g; };
      fazer(b); await enviar(b);
      assert.equal((await naBase(env, 'R1')).apagado, true, nome);
      anular(); b.save(); await enviar(b);
      const vivos = await vivosDe(env, 'C1');
      assert.deepEqual(vivos.map((r) => [r.id, r.next, r.tx.notes, r.tx.split.parts[ana.id]]), [['R1', '2027-01-01', 'Paga por transferência', 100]], nome);
    }
  });
  test('repor o do dono pede o mesmo que criar um, e volta com o que ele lá tinha', async () => {
    const morto = async (perms, x, antes) => {
      const { env, ana, bruno } = await montar(perms, {}, x);
      if (antes) await antes(env, ana);
      await env.DB.prepare("UPDATE records SET deleted = 1 WHERE id = 'R1'").run();
      const res = (await sync(env, bruno, [op('put', 'R1', auto({ next: '2027-01-01' }, { amount: 1, notes: 'minhas' }))]))[0];
      return { res, r: await naBase(env, 'R1') };
    };
    const bom = await morto(['rec.add', 'contract.view']);
    assert.deepEqual([bom.res.ok, bom.r.apagado, bom.r.dados.tx.amount, bom.r.dados.tx.notes], [true, false, 500, 'Paga por transferência']);
    for (const [nome, perms, x, antes] of [
      ['sem ver o contrato', ['rec.add']],
      ['com o contrato terminado', ['rec.add', 'contract.view'], { ct: { active: false } }],
      ['com o automático desligado', ['rec.add', 'contract.view'], { ct: { autoRec: false } }],
      ['com outro já no lugar dele', ['rec.add', 'contract.view'], {}, (env, ana) => registo(env, 'H1', 'rec', 'R9', Object.assign({ id: 'R9' }, auto()), ana.id)],
    ]) {
      const { res, r } = await morto(perms, x, antes);
      assert.deepEqual([res.status, r.apagado], [403, true], nome);
    }
  });
  test('um planeado com o contrato de outra casa, ou com o contrato escondido num pagamento, não entra', async () => {
    const { env, ana, bruno } = await montar(['rec.add', 'contract.view', 'loan.view'], { end: '' }, { ct: { end: '' } });
    await casa(env, ana, 'H2', { id: 'H2', name: 'Outra', loans: [{ id: 'L9', outstanding: 10 }] });
    await registo(env, 'H2', 'contract', 'C9', { id: 'C9', propertyId: 'H2', rent: 700, start: '2026-01-01', end: '', payDay: 1, active: true }, ana.id);
    const res = await sync(env, bruno, [
      op('put', 'X1', auto({}, { contractId: 'C9' })), op('put', 'X2', auto({}, { kind: 'loan', contractId: '', loanId: 'L9' })),
      op('put', 'X3', auto({}, { kind: 'loan' })), op('put', 'X4', auto({ auto: false }, { contractId: 'C9' })),
    ]);
    assert.deepEqual(res.map((y) => y.status || 'ok'), [403, 403, 403, 'ok'], 'e um feito à mão entra');
  });
});
