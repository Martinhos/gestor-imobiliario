// «Terminar sessão» pergunta se o aparelho é de quem sai (KAN-452). Num
// computador partilhado, a base que ficava depois de sair (imóveis,
// inquilinos com email, telefone e NIF, movimentos) lia-a quem viesse a
// seguir. A janela tem três saídas: Cancelar; «Sim, é meu», que sai como
// sempre e deixa os dados; e «Não, apagar os dados daqui», que leva também a
// base, o retrato, as tarefas por enviar, as chaves da conta e os anexos.
// Com alguma coisa por enviar, envia-se primeiro; o que ficar diz-se, e só se
// apaga com a escolha de quem viu a lista.
// A app inteira com a nuvem por cima, com o fetch, o toast e as janelas
// trocados por espiões, e um estado do servidor aplicado (o retrato cheio).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const assenta = async () => { for (let i = 0; i < 25; i++) await new Promise((r) => setImmediate(r)); };
const texto = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/* Um armazenamento como o do browser, com a lista das chaves (key, length),
   para a varredura das chaves da conta.
   Devolve: o objeto. */
function armazenamento() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    chaves: () => [...m.keys()],
  };
}

/* O estado de GET /api/state de uma conta com um imóvel, um inquilino com
   dados pessoais e um movimento.
   Devolve: o estado (objeto novo). */
function ESTADO() {
  return {
    me: { id: 'EU', email: 'eu@x.pt', name: 'Eu' },
    servicos: { desligados: [] },
    profiles: [{ userId: 'EU', name: 'Eu', data: { id: 'EU', name: 'Eu' } }],
    people: [{ id: 'EU', name: 'Eu', kind: 'owner' }],
    proposals: [],
    houses: [{ id: 'H1', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU'], collaborators: [], updatedAt: 1,
      data: { id: 'H1', name: 'T2 Lisboa', rooms: [] } }],
    records: [
      { houseId: 'H1', kind: 'tx', id: 'T1', updatedAt: 1, author: 'EU', createdBy: 'EU',
        data: { id: 'T1', propertyId: 'H1', label: 'Renda', amount: 500, kind: 'income', date: '2026-01-05' } },
      { houseId: 'H1', kind: 'tenant', id: 'P1', updatedAt: 1, author: 'EU', createdBy: 'EU',
        data: { id: 'P1', name: 'Ana Inquilina', propertyId: 'H1', email: 'ana@x.pt', phone: '912345678', nif: '123456789' } },
    ],
    userRecords: [
      { kind: 'settings', id: 'main', updatedAt: 1, data: { catsV: 2, irsMapaV: 3 } },
      { kind: 'profile', id: 'main', updatedAt: 1, data: { id: 'EU', name: 'Eu' } },
    ],
    roles: [], collaborators: [], invites: [], shareLink: null,
    shareRequests: { incoming: [], outgoing: [] }, connections: [],
  };
}

/* A app com sessão, o estado aplicado e o aparelho com as chaves da conta.
   esp.sync decide a resposta do /api/sync ('ok', 'sem-rede'); esp.pedidos
   guarda os pedidos; as janelas são falsas (abertas guarda-as).
   Devolve: {app, esp, ls, abertas}. */
function montar() {
  const app = carregarTudo();
  const ls = armazenamento();
  app.localStorage = ls;
  const esp = { pedidos: [], toasts: [], sync: 'ok' };
  app.fetch = (url, opts) => {
    opts = opts || {};
    const body = opts.body ? JSON.parse(opts.body) : null;
    esp.pedidos.push({ method: opts.method || 'GET', url, body });
    if (url === '/api/sync' && esp.sync === 'sem-rede') return Promise.reject(new TypeError('Failed to fetch'));
    const json = url === '/api/sync' ? { results: ((body || {}).ops || []).map(() => ({ ok: true })) } : {};
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => null }, json: () => Promise.resolve(json), text: () => Promise.resolve(JSON.stringify(json)) });
  };
  app.toast = (m) => { esp.toasts.push(String(m)); };
  const abertas = janelasFalsas(app, 'render', 'buildNav', 'setSyncBadge', 'subirPendentes', 'showAuth');
  app.setModal = (t, b, f) => {
    const L = app.modalStack[app.modalStack.length - 1];
    L.t = t; L.b = b; L.f = f;
    return L;
  };
  app.setInterval = () => 0;
  app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@x.pt' };
  app.applyState(ESTADO());
  app.clearTimeout(app.pushTimer);
  app.pushTimer = null;
  ls.setItem('gi_cloud_user', JSON.stringify(app.CW.user));
  ls.setItem('gi_cal_ligacao:EU', JSON.stringify({ endereco: 'https://x/c/segredo', criadaEm: 1 }));
  ls.setItem('gi_ligacao_url_grupo_G1_EU', 'https://x/g/segredo');
  ls.setItem('gi_v12', JSON.stringify({ properties: [{ id: 'velho' }] }));
  ls.setItem('gi_theme', 'dark');
  ls.setItem('gi_cal_ligacao:OUTRA', 'de outra conta');
  return { app, esp, ls, abertas };
}

// A base local como o aparelho a guarda, decomposta.
const baseLocal = (ls) => JSON.parse(ls.getItem('gi_v13') || '{}');
// As ações das linhas de uma janela (o data-click de cada botão do corpo).
const acoes = (h) => [...String(h).matchAll(/<button[^>]*data-click="([^"]+)"/g)].map((m) => m[1]);

describe('«Terminar sessão» pergunta se o aparelho é teu', () => {
  test('a janela tem a pergunta, as duas respostas e o Cancelar, e não sai nada antes da resposta', () => {
    const { app, ls, abertas } = montar();
    app.CW.logout();
    assert.equal(abertas.length, 1, 'uma janela');
    const L = abertas[0];
    assert.equal(L.t, 'Terminar sessão');
    assert.match(texto(L.b), /Este aparelho é teu\?/);
    assert.deepEqual(acoes(L.b), ["CW.logout('manter')", "CW.logout('apagar')"], 'as duas respostas, pela ordem');
    assert.match(L.b, /<button[^>]*data-risco="destroi"[^>]*data-click="CW\.logout\('apagar'\)"/, 'o apagar declara o risco');
    assert.match(L.b, /class="pt-linha pt-perigo"/, 'e é a linha vermelha');
    assert.ok(!/dispositivo/.test(L.b), 'a palavra é «aparelho»');
    assert.match(L.f, /data-click="closeModal\(\)">Cancelar</, 'Cancelar no rodapé');
    assert.ok(app.CW.user, 'a sessão continua até responder');
    assert.equal(baseLocal(ls).properties.length, 1);
  });

  test('«Sim, é meu»: sai como sempre, e a base, o retrato e as chaves da conta ficam', () => {
    const { app, ls } = montar();
    app.CW.logout();
    app.CW.logout('manter');
    assert.equal(app.CW.user, null, 'a sessão saiu');
    assert.equal(ls.getItem('gi_cloud_user'), null);
    const d = baseLocal(ls);
    assert.equal(d.properties.length, 1, 'o imóvel fica');
    assert.equal(d.tenants[0].nif, '123456789', 'o inquilino fica');
    assert.ok(ls.getItem('gi_cloud_snap_EU'), 'o retrato fica');
    assert.equal(ls.getItem('gi_cloud_owner'), 'EU', 'e o dono da base');
    assert.ok(ls.getItem('gi_cal_ligacao:EU'));
  });

  test('«Não, apagar os dados daqui», sem nada por enviar: sai a base, o retrato, as chaves da conta e as cópias velhas', () => {
    const { app, ls, esp } = montar();
    ls.setItem('gi_tf_rascunhos:EU', '{}');
    app.CW.logout();
    app.CW.logout('apagar');
    assert.equal(app.CW.user, null, 'a sessão saiu');
    const d = baseLocal(ls);
    assert.equal((d.properties || []).length, 0, 'sem imóveis');
    assert.equal((d.tenants || []).length, 0, 'sem inquilinos');
    assert.equal((d.transactions || []).length, 0, 'sem movimentos');
    for (const k of ['gi_cloud_snap_EU', 'gi_cloud_base_EU', 'gi_cloud_owner', 'gi_cal_ligacao:EU', 'gi_ligacao_url_grupo_G1_EU', 'gi_v12', 'gi_tf_rascunhos:EU']) {
      assert.equal(ls.getItem(k), null, k + ' saiu');
    }
    assert.equal(ls.getItem('gi_theme'), 'dark', 'as preferências do aparelho ficam');
    assert.equal(ls.getItem('gi_cal_ligacao:OUTRA'), 'de outra conta', 'as chaves de outra conta ficam');
    assert.ok(esp.pedidos.some((p) => p.url === '/api/auth/logout'), 'o servidor apaga o cookie');
    assert.equal(app.modalStack.length, 0, 'a janela fechou');
  });
});

describe('«Não sou eu» não é a pessoa da conta', () => {
  test('apaga os dados da conta, menos quando há alguma coisa por enviar', () => {
    const a = montar();
    a.app.CW.naoSouEu();
    assert.equal(a.app.CW.user, null, 'a sessão saiu');
    assert.equal((baseLocal(a.ls).properties || []).length, 0, 'sem nada por enviar, a base sai');
    assert.equal(a.ls.getItem('gi_cloud_snap_EU'), null, 'e o retrato');
    const b = montar();
    b.app.db.transactions.push(b.app.normTx({ id: 'T9', propertyId: 'H1', label: 'x', amount: 1, kind: 'expense', date: '2026-02-03' }));
    b.app.rawSet(b.app.KEY, JSON.stringify(b.app.db));
    b.app.CW.naoSouEu();
    assert.equal(baseLocal(b.ls).transactions.length, 2, 'com alguma coisa por enviar, fica');
  });
});

describe('com alguma coisa por enviar, apagar não a perde calado', () => {
  test('uma alteração por enviar sobe primeiro e, quando chega, os dados saem', async () => {
    const { app, ls, esp, abertas } = montar();
    app.db.transactions.push(app.normTx({ id: 'T9', propertyId: 'H1', label: 'Canalizador', amount: 80, kind: 'expense', date: '2026-02-03' }));
    app.rawSet(app.KEY, JSON.stringify(app.db));
    assert.equal(app.porEnviarAoSair().alteracoes, 1);
    app.CW.logout();
    app.CW.logout('apagar');
    assert.match(texto(abertas[0].b), /A enviar para a tua conta/, 'a janela diz que está a enviar');
    assert.ok(app.CW.user, 'ainda não saiu');
    await assenta();
    const ops = esp.pedidos.filter((p) => p.url === '/api/sync').flatMap((p) => p.body.ops);
    assert.ok(ops.some((o) => o.id === 'T9'), 'o movimento subiu');
    assert.equal(app.CW.user, null, 'depois saiu');
    assert.equal((baseLocal(ls).transactions || []).length, 0, 'e a base ficou vazia');
  });

  test('sem rede, nada se apaga: a janela diz o que ficou, e as três saídas', async () => {
    const { app, ls, esp, abertas } = montar();
    esp.sync = 'sem-rede';
    app.db.transactions.push(app.normTx({ id: 'T9', propertyId: 'H1', label: 'Canalizador', amount: 80, kind: 'expense', date: '2026-02-03' }));
    app.rawSet(app.KEY, JSON.stringify(app.db));
    app.CW.logout();
    app.CW.logout('apagar');
    await assenta();
    const L = abertas[0];
    assert.equal(L.t, 'Ainda há dados por enviar');
    assert.match(texto(L.b), /1 alteração aos teus dados/);
    assert.match(texto(L.b), /perdes isto/);
    assert.deepEqual(acoes(L.b), ["CW.logout('tentar')", "CW.logout('manter')", "CW.logout('apagar-mesmo')"]);
    assert.match(L.b, /data-risco="destroi"[^>]*data-click="CW\.logout\('apagar-mesmo'\)"/);
    assert.ok(app.CW.user, 'a sessão continua');
    assert.equal(baseLocal(ls).transactions.length, 2, 'o movimento por enviar continua no aparelho');
    // quem viu a lista e escolhe apagar sem enviar
    app.CW.logout('apagar-mesmo');
    assert.equal(app.CW.user, null);
    assert.equal((baseLocal(ls).transactions || []).length, 0);
  });

  test('outra janela que abre por cima a meio do envio não é um Cancelar: a resposta segue', async () => {
    const { app, esp, abertas } = montar();
    esp.sync = 'sem-rede';
    app.db.transactions.push(app.normTx({ id: 'T9', propertyId: 'H1', label: 'Canalizador', amount: 80, kind: 'expense', date: '2026-02-03' }));
    app.rawSet(app.KEY, JSON.stringify(app.db));
    app.CW.logout();
    app.CW.logout('apagar');
    app.openModal('Uma apresentação', '', '');
    await assenta();
    assert.ok(abertas.some((L) => L.t === 'Ainda há dados por enviar'), 'o que ficou diz-se na mesma');
  });

  test('Cancelar a meio do envio não apaga nada, mesmo quando o envio acaba bem', async () => {
    const { app, ls } = montar();
    app.db.transactions.push(app.normTx({ id: 'T9', propertyId: 'H1', label: 'Canalizador', amount: 80, kind: 'expense', date: '2026-02-03' }));
    app.rawSet(app.KEY, JSON.stringify(app.db));
    app.CW.logout();
    app.CW.logout('apagar');
    app.closeModal();
    await assenta();
    assert.ok(app.CW.user, 'a sessão continua');
    assert.equal(baseLocal(ls).transactions.length, 2);
  });

  test('só tarefas por guardar: diz-se logo, sem «Tentar enviar de novo» (enviar não as leva)', () => {
    const { app, ls, esp, abertas } = montar();
    ls.setItem('gi_tf_rascunhos:EU', JSON.stringify({ 'imovel:H1': { b: {}, r: {}, t: Date.now() }, 'imovel:H2': { b: {}, r: {}, t: Date.now() } }));
    app.CW.logout();
    app.CW.logout('apagar');
    const L = abertas[0];
    assert.equal(L.t, 'Ainda há dados por enviar');
    assert.match(texto(L.b), /2 listas de tarefas por guardar/);
    assert.match(texto(L.b), /guardares na lista delas/);
    assert.deepEqual(acoes(L.b), ["CW.logout('manter')", "CW.logout('apagar-mesmo')"]);
    assert.ok(!esp.pedidos.some((p) => p.url === '/api/sync'), 'nada a enviar');
    assert.ok(ls.getItem('gi_tf_rascunhos:EU'), 'as tarefas continuam');
  });

  test('um documento a meio de subir conta como por enviar', () => {
    const { app } = montar();
    app.subindo.A1 = 1;
    const r = app.porEnviarAoSair();
    assert.equal(r.anexos, 1);
    assert.equal(r.total, 1);
  });
});

describe('confirmar a divisão de uma casa que outro criou diz que o perfil abre a quem a criou (KAN-463)', () => {
  /* A casa H1 partilhada com o Rui, com uma nova divisão proposta por ele
     e por confirmar por mim; criador diz se fui eu que a criei.
     Devolve: a app. */
  function comProposta(criador) {
    const { app } = montar();
    const p = app.db.properties.find((x) => x.id === 'H1');
    p.ownerIds = ['RUI', 'EU'];
    p.ownerShares = { RUI: 70, EU: 30 };
    app.CW.cargos = { H1: { dono: true, criador } };
    app.CW.state.proposals = [{ houseId: 'H1', shares: { RUI: 50, EU: 50 }, approvals: ['RUI'], proposedBy: 'RUI', proposedByName: 'Rui' }];
    return app;
  }
  const FRASE = /Ao confirmares, quem criou o imóvel passa a ver o teu perfil \(NIF, Cartão de Cidadão e morada fiscal\), que entra nos contratos\./;

  test('na partilha (Pessoas › Proprietários) e no formulário do imóvel, a quem não a criou', () => {
    const app = comProposta(false);
    const h = app.quotasDaCasaHtml('H1');
    assert.match(h, /Confirmar nova divisão/);
    assert.match(texto(h), FRASE);
    app.pForm = app.db.properties.find((x) => x.id === 'H1');
    const f = app.cwOwnersBlock();
    assert.match(f, /Confirmar nova divisão/);
    assert.match(texto(f), FRASE);
  });

  test('a quem a criou não se diz nada', () => {
    const app = comProposta(true);
    assert.doesNotMatch(texto(app.quotasDaCasaHtml('H1')), /teu perfil/);
    app.pForm = app.db.properties.find((x) => x.id === 'H1');
    assert.doesNotMatch(texto(app.cwOwnersBlock()), /teu perfil/);
  });
});

describe('aceitar um pedido de partilha diz que o perfil abre a quem criou o imóvel (KAN-463)', () => {
  test('a linha do pedido recebido diz-o, junto ao Aceitar', () => {
    const { app } = montar();
    const h = app.pedidoRecebidoHtml({ id: 'R1', fromName: 'Rui', houseName: 'T3 Porto' });
    assert.match(h, /CW\.pedidoAceitar\('R1'\)/);
    assert.match(texto(h), /Quem criou o imóvel passa a ver o teu perfil \(NIF, Cartão de Cidadão e morada fiscal\), que entra nos contratos\./);
  });
});
