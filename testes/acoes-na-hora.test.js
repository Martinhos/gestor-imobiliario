// Nos colaboradores, na partilha entre contas e na ficha do imóvel, o ecrã
// muda quando o servidor confirma, e não quando a leitura do estado acaba
// (KAN-576, o mesmo que o KAN-574 fez nos grupos). A prova é uma leitura que
// nunca responde (esp.parado): a base, o CW.state e o ecrã já têm de ter
// mudado. O que o servidor recusa não muda nada.
//
// Depois, com dois clientes a sério contra a D1 de teste: sair de um imóvel
// não manda apagar nada no envio seguinte, e o que se põe à mão é o mesmo
// que a leitura traz.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { carregarTudo, repor } from './arnes.js';
import { ambiente, conta, casa, comproprietario, registo } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const app = carregarTudo();
afterEach(() => repor(app));
const espera = () => new Promise((r) => setTimeout(r, 5));
const simples = (x) => JSON.parse(JSON.stringify(x));

/* O estado do servidor. Minhas: a Minha (H1), partilhada com o Rui (60/40)
   pela ligação K1, onde a Clara colabora como Contabilista (C1); a Segunda
   (H5), só minha, com a Clara como Visitas (C2). Do Rui: a Partilhada (H2),
   pela mesma ligação, a Colab (H3), onde colaboro pela linha C9, e a Do grupo
   (H4), que me chega pela ligação e pelo grupo G1. */
const ESTADO = () => ({
  me: { id: 'EU' },
  houses: [
    { id: 'H1', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU', 'RUI'], updatedAt: 1,
      data: { id: 'H1', name: 'Minha', ownerShares: { EU: 60, RUI: 40 }, comproprietariosFora: [] },
      collaborators: [{ id: 'C1', userId: 'CLARA', name: 'Clara', roleName: 'Contabilista' }] },
    { id: 'H5', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU'], updatedAt: 1,
      data: { id: 'H5', name: 'Segunda', comproprietariosFora: null },
      collaborators: [{ id: 'C2', userId: 'CLARA', name: 'Clara', roleName: 'Visitas' }] },
    { id: 'H2', ownerId: 'RUI', ownerName: 'Rui', mine: false, participants: ['RUI', 'EU'], updatedAt: 1, data: { id: 'H2', name: 'Partilhada' }, collaborators: [] },
    { id: 'H3', ownerId: 'RUI', ownerName: 'Rui', mine: false, participants: ['RUI'], updatedAt: 1, data: { id: 'H3', name: 'Colab' },
      collab: { id: 'C9', roleId: 'RX', roleName: 'Contabilista', perms: ['tx.view', 'tx.add', 'tenant.view'] } },
    { id: 'H4', ownerId: 'RUI', ownerName: 'Rui', mine: false, participants: ['RUI', 'EU'], updatedAt: 1, data: { id: 'H4', name: 'Do grupo' }, collaborators: [] },
  ],
  records: [
    { houseId: 'H1', kind: 'tx', id: 'T1', updatedAt: 1, data: { id: 'T1', kind: 'income', label: 'Renda', amount: 500, date: '2026-01-02', propertyId: 'H1' } },
    { houseId: 'H2', kind: 'contract', id: 'K2', updatedAt: 1, data: { id: 'K2', propertyId: 'H2', rent: 400, tenantIds: ['P2'] } },
    { houseId: 'H2', kind: 'tx', id: 'T2', updatedAt: 1, data: { id: 'T2', kind: 'income', label: 'Renda', amount: 400, date: '2026-01-02', propertyId: 'H2' } },
    { houseId: 'H2', kind: 'rec', id: 'R2', updatedAt: 1, data: { id: 'R2', every: 'month', next: '2027-01-02', tx: { kind: 'income', label: 'Renda', amount: 400, propertyId: 'H2' } } },
    { houseId: 'H2', kind: 'visit', id: 'V2', updatedAt: 1, data: { id: 'V2', nomes: 'Ana', propertyId: 'H2', date: '2026-01-01' } },
    { houseId: 'H2', kind: 'tenant', id: 'P2', updatedAt: 1, createdBy: 'EU', data: { id: 'P2', name: 'Inquilina' } },
  ],
  userRecords: [],
  profiles: [{ userId: 'RUI', name: 'Rui', data: null }],
  connections: [
    { id: 'K1', status: 'accepted', incoming: false, peer: { id: 'RUI', name: 'Rui', email: 'rui@exemplo.pt' }, myShares: ['H1'], peerShares: ['H2', 'H4'] },
    { id: 'K7', status: 'pending', incoming: true, peer: { id: 'NUNO', name: 'Nuno', email: 'nuno@exemplo.pt' }, myShares: [], peerShares: [] },
  ],
  roles: [
    { id: 'R1', name: 'Contabilista', perms: ['tx.view', 'tx.add'], n: 1 },
    { id: 'R2', name: 'Visitas', perms: ['visit.view'], n: 1 },
    { id: 'R3', name: 'Por usar', perms: ['visit.view'], n: 0 },
  ],
  collaborators: [
    { id: 'C1', userId: 'CLARA', name: 'Clara', roleId: 'R1', roleName: 'Contabilista', houses: [{ id: 'H1', name: 'Minha' }] },
    { id: 'C2', userId: 'CLARA', name: 'Clara', roleId: 'R2', roleName: 'Visitas', houses: [{ id: 'H5', name: 'Segunda' }] },
  ],
  invites: [
    { id: 'I1', label: '', roleId: 'R3', roleName: 'Por usar', houses: [{ id: 'H1', name: 'Minha' }], createdAt: 1, expiresAt: 9e12 },
    { id: 'I2', label: '', roleId: 'R1', roleName: 'Contabilista', houses: [{ id: 'H1', name: 'Minha' }], createdAt: 1, expiresAt: 9e12 },
  ],
  people: [{ id: 'CLARA', name: 'Clara', kind: 'collab', roleName: 'Contabilista' }],
  shareLink: { ativo: true, uses: 4, createdAt: 1 },
  shareRequests: {
    incoming: [{ id: 'Q1', fromId: 'RUI', fromName: 'Rui', houseId: 'H9', houseName: 'Nova do Rui', createdAt: 1 }],
    outgoing: [{ id: 'Q2', toId: 'RUI', toName: 'Rui', houseId: 'H5', houseName: 'Segunda', createdAt: 1 }],
  },
  sharedGroupRequests: { incoming: [], outgoing: [] },
  sharedGroups: [{ id: 'G1', name: 'Família', ownerId: 'RUI', ownerName: 'Rui', mine: false, members: [{ id: 'RUI', name: 'Rui' }, { id: 'EU', name: 'Eu' }], houses: [{ id: 'H4' }], link: null }],
  proposals: [{ houseId: 'H1', proposedBy: 'RUI', proposedByName: 'Rui', shares: { EU: 50, RUI: 50 }, approvals: ['RUI'], createdAt: 1, desde: '2026-12-01' }],
  transfers: {
    incoming: [{ lote: 'L1', from: { id: 'RUI', name: 'Rui' }, to: { id: 'EU', name: 'Eu' }, porResponder: true, at: 1,
      houses: [{ id: 'H2', name: 'Partilhada', aceitaram: [], faltam: [{ id: 'EU', name: 'Eu' }], euAceitei: false },
        { id: 'H4', name: 'Do grupo', aceitaram: [], faltam: [{ id: 'EU', name: 'Eu' }, { id: 'ANA', name: 'Ana' }], euAceitei: false }] }],
    outgoing: [],
  },
});

/* A app com o estado, a sessão e os espiões. A leitura do estado nunca
   responde (esp.parado): o que se vê é o que a app pôs à mão.
   Devolve: esp — api (as chamadas), toasts, renders, leituras, modais (os
   títulos), resposta(m, p, b) e falha (o caminho que o servidor recusa). */
function montar() {
  const esp = { api: [], toasts: [], renders: 0, leituras: 0, modais: [], parado: true, falha: null, resposta: null, solta: null };
  app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt' };
  const st = ESTADO();
  app.db = app.rebuildDb(st);
  app.CW.state = st;
  app.CW._pulled = 1; app.CW._esperaFim = 1;
  app.CW.selL = { tipo: null, ids: {} };
  app.tab = 'properties'; app.txProp = ''; app.dashProp = '';
  app.api = (m, p, b) => {
    esp.api.push(m + ' ' + p);
    if (esp.falha && p.indexOf(esp.falha) > -1) return Promise.reject(new Error('O servidor recusou'));
    return Promise.resolve((esp.resposta && esp.resposta(m, p, b)) || { ok: true });
  };
  app.toast = (m) => { esp.toasts.push(m); };
  app.confirmModal = (t, txt, sim) => { sim(); };
  app.comDesfazer = (m) => { esp.toasts.push(m); };
  app.render = () => { esp.renders++; };
  app.pullNow = () => { esp.leituras++; return esp.parado ? new Promise((r) => { esp.solta = r; }) : Promise.resolve(); };
  app.modalStack.length = 0;
  app.openModal = (t, b, f) => { esp.modais.push({ t, b: String(b), f: String(f || '') }); const L = { title: t, onSave: null }; app.modalStack.push(L); return L; };
  app.closeModal = () => { app.modalStack.pop(); }; app.closeAllModals = () => { app.modalStack.length = 0; };
  app.save = () => {}; app.buildNav = () => {}; app.saveSnap = () => {}; app.saveBases = () => {};
  return esp;
}
const st = () => app.CW.state;
const casas = () => simples(app.db.properties.map((p) => p.id));
const nomesDosQueColaboram = (hid) => simples(app.prop(hid)._colaboradores.map((c) => c.name + ' · ' + c.roleName));

// Os campos do ecrã: um texto é o valor, true ou false uma caixa. Um que não está aqui não existe.
function campos(o) {
  app.document.getElementById = (id) => (!(id in o) ? null : typeof o[id] === 'boolean' ? { checked: o[id], value: '' } : { value: o[id], checked: false });
}

// Corre a ação, espera pela resposta do servidor e confirma que o ecrã se repintou com a leitura ainda por chegar.
async function naHora(esp, acao) {
  const antes = esp.renders;
  acao();
  await espera();
  assert.ok(esp.renders > antes, 'repintou sem esperar pela leitura');
  assert.equal(esp.leituras, 1, 'uma leitura só, por trás');
}

describe('KAN-576 · os colaboradores mudam logo', () => {
  let esp;
  beforeEach(() => { esp = montar(); });

  test('um cargo guardado muda de nome em todo o lado: na lista, em quem o tem, nos convites e no imóvel', async () => {
    app.CW._cargoId = 'R1';
    campos({ cg_nome: 'Contas' });
    app.document.querySelectorAll = (s) => (s === 'input[data-perm]' ? [{ checked: true, dataset: { perm: 'tx.view' } }] : []);
    esp.resposta = () => ({ ok: true, role: { id: 'R1', name: 'Contas', perms: ['tx.view'] } });
    await naHora(esp, () => app.CW.guardarCargo());
    assert.deepEqual(simples(st().roles[0]), { id: 'R1', name: 'Contas', perms: ['tx.view'], n: 1 });
    assert.equal(st().collaborators[0].roleName, 'Contas');
    assert.equal(st().invites[1].roleName, 'Contas');
    assert.deepEqual(nomesDosQueColaboram('H1'), ['Clara · Contas']);
  });

  test('um cargo novo entra no fim da lista', async () => {
    app.CW._cargoId = '';
    campos({ cg_nome: 'Obras' });
    app.document.querySelectorAll = (s) => (s === 'input[data-perm]' ? [{ checked: true, dataset: { perm: 'tx.view' } }] : []);
    await naHora(esp, () => app.CW.guardarCargo());
    assert.equal(st().roles.length, 4);
    assert.equal(st().roles[3].name, 'Obras');
    assert.ok(st().roles[3].id, 'com o id que nasceu aqui');
  });

  test('um cargo apagado sai, com os convites por usar que o levavam', async () => {
    await naHora(esp, () => app.CW.apagarCargo('R3'));
    assert.deepEqual(simples(st().roles.map((r) => r.id)), ['R1', 'R2']);
    assert.deepEqual(simples(st().invites.map((i) => i.id)), ['I2']);
  });

  test('o que o servidor recusa não muda nada', async () => {
    const antes = JSON.stringify(st());
    esp.falha = '/api/';
    app.CW.apagarCargo('R3'); app.CW.revogarConvite('I1'); app.CW.removerColaborador('C1'); app.CW.pedidoRecusar('Q1');
    app.CW.sairDeImovel('C9'); app.CW.delConn('K1'); app.CW.acceptConn('K7'); app.CW.ligacaoDesativar(); app.imvSair('H2');
    app.CW.answerProposal('H1', 1); app.notifTransfAceitar('L1');
    await espera();
    assert.equal(JSON.stringify(st()), antes);
    assert.deepEqual(casas(), ['H1', 'H5', 'H2', 'H3', 'H4']);
    assert.equal(esp.toasts.length, 11, 'e cada uma diz porquê');
  });

  test('um convite criado aparece nos por usar, e um apagado sai', async () => {
    campos({ cw_inv_cargo: 'R1', cw_inv_label: 'Contas da Clara', cw_inv_h_H1: true });
    esp.resposta = () => ({ id: 'I9', token: 'x', url: 'https://exemplo.pt/?convite=x', expiresAt: 123 });
    await naHora(esp, () => app.CW.criarConvite());
    const i = simples(st().invites[0]);
    assert.ok(i.createdAt > 1); delete i.createdAt;
    assert.deepEqual(i, { id: 'I9', label: 'Contas da Clara', roleId: 'R1', roleName: 'Contabilista', houses: [{ id: 'H1', name: 'Minha' }], expiresAt: 123 });
    esp.leituras = 0; esp.resposta = null;
    await naHora(esp, () => app.CW.revogarConvite('I9'));
    assert.deepEqual(simples(st().invites.map((x) => x.id)), ['I1', 'I2']);
  });

  test('mudar o cargo de quem já tem outro com esse nome junta as duas linhas, com os imóveis escolhidos', async () => {
    app.CW.mudarColaborador('C1');
    campos({ cw_col_cargo: 'R2', cw_col_h_H1: true, cw_col_h_H5: true });
    esp.resposta = () => ({ ok: true, id: 'C2' });
    await naHora(esp, () => app.onSave());
    assert.deepEqual(simples(st().collaborators), [{ id: 'C2', userId: 'CLARA', name: 'Clara', roleId: 'R2', roleName: 'Visitas', houses: [{ id: 'H1', name: 'Minha' }, { id: 'H5', name: 'Segunda' }] }]);
    assert.deepEqual(nomesDosQueColaboram('H1'), ['Clara · Visitas']);
  });

  test('dar um imóvel a um cargo tira-o do outro cargo da mesma pessoa, e a linha sem imóveis sai', async () => {
    app.CW.mudarColaborador('C1');
    campos({ cw_col_cargo: 'R1', cw_col_h_H1: false, cw_col_h_H5: true });
    esp.resposta = () => ({ ok: true, id: 'C1' });
    await naHora(esp, () => app.onSave());
    assert.deepEqual(simples(st().collaborators.map((c) => [c.id, c.houses.map((h) => h.id)])), [['C1', ['H5']]]);
    assert.deepEqual(nomesDosQueColaboram('H1'), []);
    assert.deepEqual(nomesDosQueColaboram('H5'), ['Clara · Contabilista']);
  });

  test('um colaborador removido sai da lista e do imóvel', async () => {
    await naHora(esp, () => app.CW.removerColaborador('C1'));
    assert.deepEqual(simples(st().collaborators.map((c) => c.id)), ['C2']);
    assert.deepEqual(nomesDosQueColaboram('H1'), []);
  });

  test('deixar de colaborar tira os imóveis dessa linha', async () => {
    await naHora(esp, () => app.CW.sairDeImovel('C9'));
    assert.deepEqual(casas(), ['H1', 'H5', 'H2', 'H4']);
  });

  test('a ligação de partilha: a nova fica ativa e a zeros, e a desativada deixa de estar ativa', async () => {
    esp.resposta = () => ({ url: 'https://exemplo.pt/?ligar=x' });
    await naHora(esp, () => app.CW.ligacaoRodar());
    assert.equal(st().shareLink.ativo, true);
    assert.equal(st().shareLink.uses, 0);
    esp.leituras = 0; esp.resposta = null;
    await naHora(esp, () => app.CW.ligacaoDesativar());
    assert.equal(st().shareLink.ativo, false);
  });

  test('um pedido aceite, recusado ou cancelado sai da lista; a janela das quotas de quem entra espera pela leitura', async () => {
    const janelas = [];
    app.abrirJanelasDaEntrada = (h, q) => { janelas.push(simples([h, q])); };
    await naHora(esp, () => app.CW.pedidoAceitar('Q1'));
    assert.deepEqual(simples(st().shareRequests.incoming), []);
    assert.deepEqual(janelas, [], 'ainda não: o período das quotas vem na leitura');
    esp.solta(); await espera();
    assert.deepEqual(janelas, [[['H9'], ['EU']]]);
    esp.leituras = 0;
    await naHora(esp, () => app.CW.pedidoCancelar('Q2'));
    assert.deepEqual(simples(st().shareRequests.outgoing), []);
  });

  test('aceitar um convite diz logo com quem colaboras, e «Ver os imóveis» espera por eles', async () => {
    esp.resposta = () => ({ ownerId: 'RUI', ownerName: 'Rui', roleName: 'Contabilista', houses: [{ id: 'H8', name: 'T3' }], saltadas: [] });
    let foi = '';
    app.go = (t) => { foi = t; };
    app.CW.aceitarConvite('a'.repeat(64));
    await espera();
    assert.equal(esp.modais.at(-1).t, 'Agora colaboras com Rui', 'sem esperar pela leitura');
    assert.match(esp.modais.at(-1).f, /data-click="CW\.verOndeColaboro\(this\)"/);
    const at = {}, botao = { textContent: 'Ver os imóveis', innerHTML: '', setAttribute: (k, v) => { at[k] = v; } };
    app.CW.verOndeColaboro(botao);
    await espera();
    assert.equal(foi, '', 'a lista ainda não os tem');
    assert.equal(at['aria-busy'], 'true');
    assert.equal(at['data-rotulo'], 'Ver os imóveis', 'com o rótulo guardado, lê-se como ocupado e não como desativado');
    assert.match(botao.innerHTML, /A trazer os imóveis…/);
    esp.solta(); await espera();
    assert.equal(foi, 'properties');
  });
});

describe('KAN-576 · as contas ligadas e as casas partilhadas mudam logo', () => {
  let esp;
  beforeEach(() => { esp = montar(); });

  test('um convite enviado fica à espera, e um aceite passa a conta ligada, com a pessoa nos proprietários', async () => {
    campos({ cw_peer: 'zeca01' });
    esp.resposta = () => ({ id: 'K8', status: 'pending', peer: { id: 'ZECA01', name: 'Zeca' } });
    await naHora(esp, () => app.CW.addConn());
    const c = st().connections.find((x) => x.id === 'K8');
    assert.deepEqual(simples(c), { id: 'K8', status: 'pending', incoming: false, peer: { id: 'ZECA01', name: 'Zeca', email: '' }, myShares: [], peerShares: [] });
    esp.leituras = 0; esp.resposta = null;
    assert.ok(!app.donosComPartilha().some((o) => o.id === 'NUNO'));
    await naHora(esp, () => app.CW.acceptConn('K7'));
    assert.equal(st().connections.find((x) => x.id === 'K7').status, 'accepted');
    assert.ok(app.donosComPartilha().some((o) => o.id === 'NUNO' && o.name === 'Nuno'));
  });

  test('remover uma conta ligada: a ligação sai, as casas dela também, e a minha deixa de ser partilhada', async () => {
    await naHora(esp, () => app.CW.delConn('K1'));
    assert.deepEqual(simples(st().connections.map((c) => c.id)), ['K7']);
    assert.deepEqual(casas(), ['H1', 'H5', 'H3', 'H4'], 'a que também chega por um grupo fica');
    assert.deepEqual(simples(app.prop('H1').ownerIds), ['EU']);
  });

  test('as casas partilhadas: marcar e desmarcar vê-se logo, e lê-se uma vez só', async () => {
    let gravar = null;
    app.CW.sharesModal('K1');
    gravar = app.onSave;
    campos({ cw_sh_H5: true, cw_sh_H1: false });
    app.divisaoEscrita = () => ({ q: { shares: { EU: 70, RUI: 30 } }, quem: [] });
    esp.resposta = (m, p) => (/proposal$/.test(p) ? { ok: true, applied: false } : { ok: true });
    await naHora(esp, () => gravar());
    assert.deepEqual(esp.api, ['PUT /api/connections/K1/shares', 'POST /api/houses/H5/proposal']);
    assert.deepEqual(simples(st().connections[0].myShares), ['H5']);
    assert.deepEqual(simples(app.prop('H5').ownerIds), ['EU', 'RUI']);
    assert.deepEqual(simples(app.prop('H1').ownerIds), ['EU']);
    const pr = st().proposals.find((x) => x.houseId === 'H5');
    assert.deepEqual(simples([pr.proposedBy, pr.shares, pr.approvals, pr.desde]), ['EU', { EU: 70, RUI: 30 }, ['EU'], 'sempre']);
    assert.match(esp.toasts.at(-1), /^Partilha atualizada\. A proposta de divisão seguiu/);
  });
});

describe('KAN-576 · as quotas, sair e transferir o controlo mudam logo', () => {
  let esp;
  beforeEach(() => { esp = montar(); });

  test('confirmar a última resposta põe a divisão nova em vigor, com o período de antes fechado na véspera', async () => {
    esp.resposta = () => ({ ok: true, applied: true });
    await naHora(esp, () => app.CW.answerProposal('H1', 1));
    const p = app.prop('H1');
    assert.deepEqual(simples(p.ownerShares), { EU: 50, RUI: 50 });
    assert.deepEqual(simples(p.quotasHist), [{ ate: '2026-11-30', ownerIds: ['EU', 'RUI'], ownerShares: { EU: 60, RUI: 40 }, fora: [] }]);
    assert.deepEqual(simples(st().proposals), []);
    assert.equal(esp.toasts.at(-1), 'A nova divisão de Minha está em vigor. A tua quota é de 50%.');
  });

  test('confirmar com outros por responder junta o meu sim; rejeitar tira a proposta', async () => {
    esp.resposta = () => ({ ok: true, applied: false });
    await naHora(esp, () => app.CW.answerProposal('H1', 1));
    assert.deepEqual(simples(st().proposals[0].approvals), ['RUI', 'EU']);
    assert.deepEqual(simples(app.prop('H1').ownerShares), { EU: 60, RUI: 40 }, 'nada muda até todos');
    esp.leituras = 0;
    await naHora(esp, () => app.CW.answerProposal('H1', 0));
    assert.deepEqual(simples(st().proposals), []);
  });

  test('«É só meu»: a resposta fica dada, e os botões voltam ao que eram', async () => {
    esp.resposta = () => ({ ok: true, applied: true });
    app.prop('H5').quotasHist = [{ ate: '2025-01-01', ownerIds: ['EU'], ownerShares: {}, fora: null }];
    await naHora(esp, () => { app.imvSoMeu('H5'); });
    assert.deepEqual(simples(app.prop('H5').comproprietariosFora), []);
    assert.deepEqual(simples(app.prop('H5').quotasHist[0].fora), []);
    assert.equal(app.imvAcaoACaminho("imvSoMeu('H5')"), false);
  });

  test('uma proposta enviada da ficha aparece por confirmar', async () => {
    app.CW.proposeShares('H1');
    campos({ cw_pp_EU: '80', cw_pp_RUI: '20', cwq_desde: '2026-12-15' });
    esp.resposta = () => ({ ok: true, applied: false });
    app.onSave();
    assert.equal(esp.modais.at(-1).t, 'Movimentos antigos', 'há um movimento de antes: pergunta primeiro');
    await naHora(esp, () => app.onSave());
    const pr = st().proposals.find((x) => x.houseId === 'H1');
    assert.deepEqual(simples([st().proposals.length, pr.proposedBy, pr.shares, pr.approvals, pr.desde, pr.movimentos]), [1, 'EU', { EU: 80, RUI: 20 }, ['EU'], '2026-12-15', 'antigas']);
  });

  test('sair de um imóvel tira-o da lista, com tudo o que é dele', async () => {
    app.dashProp = 'H2';
    await naHora(esp, () => app.imvSair('H2'));
    assert.deepEqual(casas(), ['H1', 'H5', 'H3', 'H4']);
    for (const [k, v] of [['contracts', []], ['transactions', ['T1']], ['recurring', []], ['visits', []], ['tenants', []]]) {
      assert.deepEqual(simples(app.db[k].map((x) => x.id)), v, k);
    }
    assert.equal(app.dashProp, '');
    assert.deepEqual(simples(st().connections[0].peerShares), ['H4']);
    assert.deepEqual(simples(st().transfers.incoming[0].houses.map((h) => h.id)), ['H4'], 'e o pedido de transferência fica só com a outra');
  });

  test('sair de vários de uma vez, a partir da seleção', async () => {
    app.CW.selLSair = () => {};
    await naHora(esp, () => app.selLApagarImoveis(['H2', 'H3']));
    assert.deepEqual(casas(), ['H1', 'H5', 'H4']);
  });

  test('pedir para transferir o controlo mostra o pendente, e cancelar tira-o', async () => {
    st().transfers.outgoing = [];
    esp.resposta = () => ({ ok: true, lote: 'L5' });
    app.imvTrfAbrir ? app.imvTrfAbrir(['H1']) : app.imvTransferir(['H1']);
    await espera(); esp.leituras = 0;
    await naHora(esp, () => app.imvTrfPedir());
    const t = simples(st().transfers.outgoing[0]);
    assert.ok(t.at > 1); delete t.at;
    assert.deepEqual(t, { lote: 'L5', to: { id: 'RUI', name: 'Rui' }, houses: [{ id: 'H1', name: 'Minha', aceitaram: [], faltam: [{ id: 'RUI', name: 'Rui' }] }] });
    esp.leituras = 0; esp.resposta = null;
    await naHora(esp, () => { app.notifTransfCancelar('L5'); });
    assert.deepEqual(simples(st().transfers.outgoing), []);
  });

  test('aceitar: o que passou é já meu, e o que espera pelos outros diz por quem', async () => {
    esp.resposta = () => ({ ok: true, aceites: ['H2'], aguardam: [{ houseId: 'H4', faltam: [{ id: 'ANA', name: 'Ana' }] }], falhadas: [] });
    assert.equal(app.souCriador('H2'), false);
    await naHora(esp, () => { app.notifTransfAceitar('L1'); });
    assert.equal(app.souCriador('H2'), true);
    assert.equal(app.prop('H2')._sharedFrom, undefined);
    const t = simples(st().transfers.incoming[0]);
    assert.equal(t.porResponder, false);
    assert.deepEqual(t.houses, [{ id: 'H4', name: 'Do grupo', aceitaram: [{ id: 'EU', name: 'Eu' }], faltam: [{ id: 'ANA', name: 'Ana' }], euAceitei: true }]);
  });

  test('recusar tira o pedido', async () => {
    await naHora(esp, () => { app.notifTransfRecusar('L1'); });
    assert.deepEqual(simples(st().transfers.incoming), []);
  });
});

/* ------------------------------------------ com o servidor de verdade */

/* Um cliente a sério: a app com a nuvem e o fetch ligado ao worker. Os ops de
   cada envio ficam em __ops; com __semEstado, a leitura do estado fica
   pendurada (o que se vê é o que a app pôs à mão).
   Recebe: env; quem — a conta.
   Devolve: o proxy da app. */
function cliente(env, quem) {
  const a = carregarTudo();
  a.__ops = [];
  a.fetch = (url, o) => {
    o = o || {};
    if (a.__semEstado && url === '/api/state') return new Promise(() => {});
    if (url === '/api/sync' && o.body) a.__ops.push(...JSON.parse(o.body).ops);
    return handleApi(new Request('https://app.x.pt' + url, { method: o.method || 'GET', headers: o.headers, body: o.body }), env, { waitUntil() {} });
  };
  for (const n of ['toast', 'setSyncBadge', 'render', 'buildNav', 'subirPendentes', 'closeAllModals', 'refreshPropModal']) a[n] = () => {};
  a.confirmModal = (t, txt, sim) => { sim(); };
  a.CW.user = { id: quem.id, name: quem.name, email: quem.email, token: quem.token };
  return a;
}
async function ler(a) { a.__semEstado = false; await a.pullNow(true); a.clearTimeout(a.pushTimer); }
async function enviar(a) { a.clearTimeout(a.pushTimer); await a.pushNow(); a.clearTimeout(a.pushTimer); }
const assenta = () => new Promise((r) => setTimeout(r, 60));

describe('KAN-576 · o que se põe à mão não sobe, e é o que a leitura traz', () => {
  test('sair de um imóvel partilhado: o envio seguinte não manda nada, e o imóvel fica inteiro para o dono', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    await casa(env, A, 'H1', { name: 'Soure', address: '' });
    await comproprietario(env, A, B, ['H1']);
    await registo(env, 'H1', 'tx', 'T1', { kind: 'income', label: 'Renda', amount: 500, propertyId: 'H1', date: '2026-01-02' }, A);
    await registo(env, 'H1', 'tenant', 'P1', { name: 'Inquilina' }, B);
    const b = cliente(env, B);
    await ler(b); await enviar(b); await ler(b);
    assert.ok(b.prop('H1') && b.db.tenants.some((t) => t.id === 'P1'), 'controlo: o Bruno vê a casa e a ficha');
    b.__ops.length = 0; b.__semEstado = true;
    b.imvSair('H1'); await assenta();
    assert.equal(b.prop('H1'), undefined, 'saiu com a leitura parada');
    assert.equal(b.db.tenants.length, 0);
    await enviar(b);
    assert.deepEqual(b.__ops, [], 'nem um apagar, nem a ficha a subir como minha');
    b.__semEstado = false; await ler(b); await enviar(b);
    assert.equal(b.prop('H1'), undefined);
    assert.deepEqual(b.__ops, []);
    const vivos = await env.DB.prepare('SELECT COUNT(*) AS n FROM records WHERE house_id = ? AND deleted = 0').bind('H1').first();
    assert.equal(vivos.n, 2);
  });

  test('uma divisão nova aplicada à mão é a que o servidor gravou, e não sobe', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    await casa(env, A, 'H1', { name: 'Soure', address: '', ownerShares: { [A.id]: 60, [B.id]: 40 }, comproprietariosFora: [] });
    await comproprietario(env, A, B, ['H1']);
    const a = cliente(env, A), b = cliente(env, B);
    await ler(a); await a.enviarProposta('H1', { [A.id]: 50, [B.id]: 50 }, { desde: '2026-12-01' });
    await ler(b); await enviar(b); await ler(b);
    b.__ops.length = 0; b.__semEstado = true;
    b.CW.answerProposal('H1', 1); await assenta();
    const campos = (x) => { const p = x.prop('H1'); return simples([p.ownerIds, p.ownerShares, p.comproprietariosFora, p.quotasHist]); };
    const aMao = campos(b);
    assert.deepEqual(aMao[1], { [A.id]: 50, [B.id]: 50 });
    await enviar(b);
    assert.deepEqual(b.__ops, [], 'as quotas são do servidor: não sobem');
    await ler(b);
    assert.deepEqual(aMao, campos(b), 'o que se pôs à mão é o que a leitura trouxe');
  });

  test('remover a conta ligada e juntar cargos dão o mesmo que a leitura', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    await casa(env, A, 'H1', { name: 'Soure', address: '' });
    await casa(env, B, 'H2', { name: 'Tomar', address: '' });
    await comproprietario(env, A, B, ['H1']);
    const a = cliente(env, A);
    await ler(a);
    const k = a.CW.state.connections[0].id;
    a.__semEstado = true;
    a.CW.delConn(k); await assenta();
    const ver = () => simples([a.db.properties.map((p) => [p.id, p.ownerIds]), a.CW.state.connections, a.donosComPartilha().map((o) => o.id)]);
    const aMao = ver();
    assert.deepEqual(aMao, [[['H1', [A.id]]], [], []]);
    await enviar(a);
    await ler(a);
    assert.deepEqual(aMao, ver());
  });
});
