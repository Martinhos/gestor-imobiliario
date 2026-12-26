// O que se lê ao partilhar imóveis com outra conta, do código à saída: o
// código de partilha, as contas ligadas, a ligação que se envia, os convites,
// as quotas por confirmar, as recusas do servidor e a janela de apagar a
// conta. Cada texto lê-se de quem o escreve: a função do ecrã, ou a rota.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor, limpar } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { ambiente, conta, pedir, resp, estado, casa, registo, comproprietario, cargo, convidar } from './lib/api.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import { readFileSync } from 'node:fs';

const app = carregarTudo();
afterEach(() => repor(app));

const espera = () => new Promise((r) => setTimeout(r, 5));

/* O texto que se lê de um pedaço de HTML: sem etiquetas, com os espaços juntos.
   Recebe: h — o HTML.
   Devolve: o texto. */
const ler = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/* A app com sessão, com o estado do servidor dado na base e em CW.state, sem
   rede: as janelas, os avisos e os pedidos à API ficam em listas.
   Recebe: extra (opcional) — o que muda no estado.
   Devolve: {janelas, avisos, pedidos}. */
function entrar(extra) {
  limpar(app);
  const st = Object.assign({
    me: { id: 'EU' },
    houses: [
      { id: 'H1', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU', 'RUI'], updatedAt: 1, data: { id: 'H1', name: 'T2 Arroios' } },
      { id: 'H2', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU'], updatedAt: 1, data: { id: 'H2', name: 'T1 Graça' } },
    ],
    records: [], userRecords: [], people: [], proposals: [],
    profiles: [{ userId: 'EU', name: 'Eu', data: null }, { userId: 'RUI', name: 'Rui', data: null }],
    connections: [{ id: 'K1', status: 'accepted', incoming: false, peer: { id: 'RUI', name: 'Rui' }, myShares: ['H1'], peerShares: [] }],
    roles: [], collaborators: [], invites: [], shareLink: null, shareRequests: { incoming: [], outgoing: [] },
  }, extra);
  const avisos = [], pedidos = [];
  const janelas = janelasFalsas(app, 'render', 'setSyncBadge', 'subirPendentes');
  app.modalStack.length = 0;
  app.toast = (t) => { avisos.push(t); };
  app.pullNow = () => Promise.resolve();
  app.api = (m, p, b) => { pedidos.push(m + ' ' + p); return Promise.resolve({}); };
  app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt' };
  app.CW._pulled = 1;
  app.CW._esperaFim = 1;
  app.CW.state = st;
  app.db = app.rebuildDb(st);
  return { janelas, avisos, pedidos };
}

describe('KAN-399: o código de cada conta é o «código de partilha», e nunca «id»', () => {
  test('o cartão dos Proprietários, a pergunta frequente e a apresentação', () => {
    entrar({ connections: [{ id: 'K2', status: 'pending', incoming: false, peer: { id: 'A7KQ2MPX', name: 'Zé' }, myShares: [], peerShares: [] }] });
    const t = ler(app.comproprietariosHtml());
    assert.match(t, /O teu código de partilha EU Copiar O código do outro utilizador \* Ligar/);
    assert.match(t, /Escreve o código da pessoa com quem queres partilhar\. Cada conta tem o seu em Casas → Pessoas → Proprietários\./);
    assert.match(t, /Zé À espera que aceite o convite\. código A7KQ2MPX/);
    const faq = ler(app.PERGUNTAS_FREQUENTES.find((q) => q.id === 'partilha').resposta);
    assert.match(faq, /cada um tem o seu código de partilha, com «Copiar»/);
    const apr = ler(app.aprCDonosLigar());
    assert.match(apr, /O teu código de partilha/);
    for (const x of [t, faq, apr]) assert.doesNotMatch(x, /\bids?\b/i);
  });

  test('copiar o código e deixar o campo vazio dizem o que fazer', async () => {
    const { avisos } = entrar();
    app.navigator.clipboard = { writeText: () => Promise.resolve() };
    app.CW.copyId();
    await espera();
    delete app.navigator.clipboard;
    app.CW.copyId();
    assert.deepEqual(avisos, ['Código copiado. Envia-o à pessoa com quem queres partilhar: é com ele que se liga à tua conta.',
      'Não foi possível copiar. O teu código de partilha é EU.']);
    const falhas = [];
    app.falhaCampo = (c, m) => { falhas.push([c, m]); };
    app.CW.addConn();
    assert.deepEqual(falhas, [['cw_peer', 'Escreve o código que a outra pessoa te deu.']]);
  });

  test('as recusas do servidor, com o mesmo estado de sempre; um código certo continua a convidar', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    const ligar = async (peerId) => { const r = await resp(pedir(env, ana, '/api/connections', 'POST', { peerId })); return [r.status, r.error]; };
    assert.deepEqual(await ligar(''), [400, 'Escreve o código que a outra pessoa te deu.']);
    assert.deepEqual(await ligar(ana.id), [400, 'Esse código é o teu. Escreve o da pessoa com quem queres partilhar.']);
    assert.deepEqual(await ligar('NAOEXIST'), [404, 'Não há nenhuma conta com esse código. Confirma-o com a outra pessoa.']);
    assert.deepEqual(await ligar(rui.id), ['pending', undefined], 'o convite segue');
  });
});

describe('KAN-398: «ligação» é só o endereço que se envia; as contas estão ou não «ligadas»', () => {
  test('o cartão da ligação por criar diz «Por criar», e nunca «Sem ligação», que se lia como falta de rede', () => {
    entrar({ connections: [] });
    const t = ler(app.comproprietariosHtml());
    assert.match(t, /A minha ligação de partilha Por criar/);
    assert.match(t, /Ainda não tens contas ligadas\./);
    assert.doesNotMatch(t, /Sem ligação|não tens ligações/);
    assert.doesNotMatch(ler(app.aprCDonosLigar()), /Sem ligação/);
    app.CW.state.shareLink = { ativo: true, uses: 0 };
    assert.match(ler(app.ligacaoCard()), /A minha ligação de partilha Ativa/, 'a que existe continua «Ativa»');
  });

  test('remover alguém das contas ligadas: a pergunta, o botão e o aviso', async () => {
    const { janelas, avisos, pedidos } = entrar();
    assert.match(ler(app.connCard(app.CW.state.connections[0])), /Remover das contas ligadas/);
    app.CW.delConn('K1');
    assert.equal(janelas[0].t, 'Remover Rui das contas ligadas');
    assert.equal(ler(janelas[0].b), 'Deixas de partilhar 1 casa com Rui. Os dados de cada um não são apagados.');
    assert.equal(ler(janelas[0].f), 'Cancelar Remover');
    assert.equal(pedidos.length, 0, 'só depois de confirmar');
    app._ok();
    await espera();
    assert.deepEqual(pedidos, ['DELETE /api/connections/K1']);
    assert.deepEqual(avisos, ['As contas deixaram de estar ligadas.']);
  });

  test('o servidor diz o mesmo, e só as duas contas mexem na ligação entre elas', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui'), ze = await conta(env, 'Zé');
    const fazer = async (quem, m, p, b) => { const r = await pedir(env, quem, p, m, b); return [r.status, (await r.json()).error]; };
    const { id } = await resp(pedir(env, ana, '/api/connections', 'POST', { peerId: rui.id }));
    assert.deepEqual(await fazer(ana, 'POST', '/api/connections', { peerId: rui.id }), [409, 'Essa conta já está ligada à tua, ou tem um convite por aceitar.']);
    assert.deepEqual(await fazer(ana, 'PUT', '/api/connections/' + id + '/shares', { houseIds: [] }),
      [400, 'A outra pessoa ainda não aceitou o convite. Só depois podes partilhar casas com ela.']);
    assert.deepEqual(await fazer(ze, 'POST', '/api/connections/' + id + '/accept'), [404, 'Este convite já não existe. Pede à outra pessoa que te envie outro.']);
    assert.deepEqual(await fazer(ze, 'DELETE', '/api/connections/' + id), [404, 'As contas já não estão ligadas.']);
    assert.equal((await fazer(ana, 'POST', '/api/connections/' + id + '/accept'))[0], 403, 'quem convida não aceita por si');
    assert.deepEqual(await fazer(rui, 'POST', '/api/connections/' + id + '/accept'), [200, undefined]);
    assert.deepEqual(await fazer(rui, 'DELETE', '/api/connections/' + id), [200, undefined]);
  });
});

describe('KAN-397: trocar uma ligação e apagar um convite dizem o que acontece, sem «rodar» nem «revogar»', () => {
  test('o convite por usar apaga-se, com o botão a dizer «Apagar»', async () => {
    const { janelas, avisos, pedidos } = entrar({ invites: [{ id: 'C1', roleName: 'Visitas', houses: [{ id: 'H1', name: 'T2 Arroios' }], expiresAt: Date.now() + 5 * 86400000 }] });
    assert.match(ler(app.convitesCard()), /Visitas T2 Arroios · expira a .* Apagar$/);
    app.CW.revogarConvite('C1');
    assert.equal(janelas[0].t, 'Apagar o convite');
    assert.equal(ler(janelas[0].f), 'Cancelar Apagar');
    assert.equal(pedidos.length, 0);
    app._ok();
    await espera();
    assert.deepEqual([pedidos, avisos], [['DELETE /api/collab-invites/C1'], ['Convite apagado.']]);
    assert.match(ler(app.corpoDoConvitePronto('https://x/?convite=1', 'Visitas', ['H1'], Date.now())), /Se a perderes, apaga o convite e cria outro\./);
  });

  test('alterar a ligação diz que a de agora deixa de funcionar e que vem uma nova', () => {
    const { janelas } = entrar();
    app.CW.ligacaoRodar();
    app.CW.grupoLigacaoRodar('G1');
    assert.equal(ler(janelas[0].b), 'A ligação de agora deixa de funcionar e é trocada por uma nova, para enviares. Quem já pediu continua à espera da tua resposta.');
    assert.equal(ler(janelas[1].b), 'A ligação de agora deixa de funcionar e é trocada por uma nova, que vale 7 dias. Quem já entrou fica no grupo.');
  });

  test('com 20 convites por usar o servidor diz para apagar um, e só quem os criou os apaga', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'H1', { name: 'T2' });
    await cargo(env, ana, 'Visitas', ['visit.view'], 'R1');
    const inv = await convidar(env, ana, 'R1', ['H1']);
    const l = await env.DB.prepare('SELECT * FROM collab_invites').first();
    const nomes = Object.keys(l);
    for (let i = 0; i < 19; i++) {
      await env.DB.prepare(`INSERT INTO collab_invites (${nomes.join(',')}) VALUES (${nomes.map(() => '?').join(',')})`)
        .bind(...nomes.map((k) => (k === 'id' || k === 'token_hash' ? 'x' + i : l[k]))).run();
    }
    const r = await pedir(env, ana, '/api/collab-invites', 'POST', { roleId: 'R1', houseIds: ['H1'] });
    assert.deepEqual([r.status, (await r.json()).error], [429, 'Tens 20 convites por usar. Apaga um para criares outro.']);
    assert.equal((await pedir(env, rui, '/api/collab-invites/' + inv.id, 'DELETE')).status, 404);
    assert.equal((await pedir(env, ana, '/api/collab-invites/' + inv.id, 'DELETE')).status, 200);
  });
});

describe('KAN-401: uma ligação que já não serve diz o que se passou e a quem pedir outra', () => {
  const FRASE = 'Esta ligação expirou, foi trocada ou foi desativada. Pede uma nova a quem ta enviou.';
  const abrir = async (env, p) => { const r = await pedir(env, null, p); const j = await r.json(); return [r.status, j.error]; };

  test('a de partilha: a que serve abre, a trocada e a desativada dão a mesma frase, sem dizer qual das duas', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    const criar = async () => (await resp(pedir(env, ana, '/api/share-link', 'POST'))).url.split('ligar=')[1];
    const um = await criar();
    assert.deepEqual(await abrir(env, '/api/ligar/' + um), [200, undefined]);
    const dois = await criar();
    assert.deepEqual(await abrir(env, '/api/ligar/' + um), [404, FRASE], 'trocada');
    assert.deepEqual(await abrir(env, '/api/ligar/' + dois), [200, undefined]);
    await pedir(env, ana, '/api/share-link', 'DELETE');
    assert.deepEqual(await abrir(env, '/api/ligar/' + dois), [404, FRASE], 'desativada');
    assert.deepEqual(await abrir(env, '/api/ligar/' + 'a'.repeat(64)), [404, FRASE], 'inventada');
  });

  test('a de um grupo: a que serve abre, a que passou dos 7 dias dá a frase', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    await pedir(env, ana, '/api/shared-groups/G1', 'PUT', { name: 'Família' });
    const t = (await resp(pedir(env, ana, '/api/shared-groups/G1/link', 'POST'))).url.split('grupo=')[1];
    assert.deepEqual(await abrir(env, '/api/grupo/' + t), [200, undefined]);
    await env.DB.prepare('UPDATE shared_group_links SET expires_at = ?').bind(Date.now() - 1000).run();
    assert.deepEqual(await abrir(env, '/api/grupo/' + t), [404, FRASE]);
  });
});

describe('KAN-396: uma conta apagada lê-se «Conta apagada», e nunca «[deleted]»', () => {
  test('quem fica lê o nome novo nos registos, também das contas apagadas antes de hoje', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'H1', { name: 'T2' });
    await comproprietario(env, ana, rui, ['H1']);
    await registo(env, 'H1', 'tx', 'T1', { id: 'T1', label: 'Obras', propertyId: 'H1', amount: 40, kind: 'expense', date: '2026-02-01', paidBy: rui.id }, ana);
    const nome = async () => (await estado(env, ana)).people.find((p) => p.id === rui.id).name;
    assert.equal(await nome(), 'Rui');
    await purgeAccount(env, rui.id);
    assert.equal((await env.DB.prepare('SELECT name FROM users WHERE id = ?').bind(rui.id).first()).name, 'Conta apagada');
    assert.equal(await nome(), 'Conta apagada');
    // uma lápide de antes: na base continua o nome antigo, e nada o migra
    await env.DB.prepare("UPDATE users SET name = '[deleted]' WHERE id = ?").bind(rui.id).run();
    const st = await estado(env, ana);
    assert.doesNotMatch(JSON.stringify(st), /\[deleted\]/);
    entrar();
    const d = app.rebuildDb(JSON.parse(JSON.stringify(st)));
    assert.equal(d.owners.find((o) => o.id === rui.id).name, 'Conta apagada');
  });

  test('a janela de apagar a conta e a pergunta frequente dizem o mesmo', () => {
    const { janelas } = entrar();
    app.CW.deleteAccount();
    const j = ler(janelas[0].b);
    assert.match(j, /Onde o teu nome ficou num registo das casas de outras pessoas \(um movimento pago por ti, por exemplo\), passa a ler-se Conta apagada\s?\./);
    assert.match(j, /Deixas de ver as casas que outras pessoas partilharam contigo, e os dados dessas pessoas não são apagados\./);
    const faq = ler(app.PERGUNTAS_FREQUENTES.find((q) => q.id === 'conta').resposta);
    assert.match(faq, /quem as partilhava contigo passa a ler «Conta apagada» no lugar do teu nome\./);
    assert.doesNotMatch(j + faq, /deleted|registado/);
  });
});

describe('KAN-395: a pergunta dos vários movimentos descreve a seleção que existe', () => {
  test('o que a resposta manda tocar está no ecrã, e as «caixas por mês» saíram', () => {
    const faq = ler(app.PERGUNTAS_FREQUENTES.find((q) => q.id === 'varios').resposta);
    assert.match(faq, /faz um toque longo num deles ou toca em «Selecionar vários» , no cabeçalho\. Marca um a um, ou todos com a caixa do cabeçalho, e escolhe Editar ou Apagar na barra do fundo\./);
    assert.doesNotMatch(faq, /por mês/);
    assert.match(ler(app.selBarraHtml()), /Cancelar .*Editar Apagar$/, 'a barra tem estas duas ações');
    assert.match(app.selCaixaTudoHtml(), /aria-label="Selecionar todos os movimentos à vista"/, 'e há uma caixa de tudo');
  });
});

describe('KAN-383: o campo do código também está na ficha do imóvel, por cima do dos Proprietários', () => {
  test('com os dois campos no ecrã, cada «Ligar» lê o seu e o erro aparece no seu', async () => {
    entrar();
    const doCartao = app.campoDeLigarHtml(), daCasa = app.campoDeLigarHtml('cw_peer_casa');
    assert.ok(app.comproprietariosHtml().includes(doCartao), 'nos Proprietários é o mesmo campo');
    assert.match(doCartao, /<input id="cw_peer" .*data-click="CW\.addConn\(\)">Ligar</);
    assert.match(daCasa, /<input id="cw_peer_casa" .*data-click="CW\.addConn\('cw_peer_casa'\)">Ligar</);
    assert.equal(ler(daCasa), ler(doCartao));
    const falhas = [], enviados = [];
    let recusa = null;
    app.falhaCampo = (id, msg) => { falhas.push(id + ': ' + msg); };
    app.api = (m, p, b) => { enviados.push(b.peerId); return recusa ? Promise.reject(new Error(recusa)) : Promise.resolve({}); };
    app.document.getElementById('cw_peer').value = 'aaaa1111';
    app.document.getElementById('cw_peer_casa').value = '';
    app.CW.addConn('cw_peer_casa');
    assert.deepEqual([falhas, enviados], [['cw_peer_casa: Escreve o código que a outra pessoa te deu.'], []]);
    app.document.getElementById('cw_peer_casa').value = 'bbbb2222';
    app.CW.addConn('cw_peer_casa');
    app.CW.addConn();
    assert.deepEqual(enviados, ['BBBB2222', 'AAAA1111']);
    recusa = 'Não existe.';
    app.CW.addConn('cw_peer_casa');
    await espera();
    app.CW.addConn();
    await espera();
    assert.deepEqual(falhas.slice(1), ['cw_peer_casa: Não existe.', 'cw_peer: Não existe.']);
  });
});

describe('KAN-384: novas quotas por confirmar chegam a quem as tem de confirmar', () => {
  const PROPOSTA = (extra) => Object.assign({ houseId: 'H1', proposedBy: 'RUI', proposedByName: 'Rui', shares: { EU: 30, RUI: 70 }, approvals: ['RUI'] }, extra);

  test('uma linha no sino e outra nos «Pedidos por responder», com «Ver»; e só para quem falta confirmar', () => {
    const { janelas } = entrar({ proposals: [PROPOSTA()] });
    assert.deepEqual(JSON.parse(JSON.stringify(app.notifPedidos())), [{ id: 'quotas:H1', tipo: 'quotas', hid: 'H1', titulo: 'Rui propôs novas quotas em T2 Arroios',
      sub: 'Vê a nova divisão antes de responder. Só entra em vigor quando todos os comproprietários confirmarem.' }]);
    assert.equal(app.notifConta(), 1);
    app.notifModal();
    assert.match(janelas[0].b, /Rui propôs novas quotas em T2 Arroios<\/b>[\s\S]*data-click="CW\.quotasVer\('H1'\)">Ver<\/button>/);
    assert.doesNotMatch(janelas[0].b, /Tudo em dia/);
    assert.match(ler(app.pedidosDashCard()), /^Pedidos por responder 1 por responder Rui propôs novas quotas em T2 Arroios .* Ver$/);
    // quem propôs já confirmou; uma que não muda nada e uma de uma casa que não é minha não pedem resposta
    for (const p of [PROPOSTA({ approvals: ['RUI', 'EU'] }), PROPOSTA({ shares: { EU: 50, RUI: 50 } }), PROPOSTA({ houseId: 'H9' })]) {
      entrar({ proposals: [p] });
      assert.equal(app.notifPedidos().length + app.pedidosParaResponder().n, 0, JSON.stringify(p));
    }
    const st = entrar({ proposals: [PROPOSTA()] });
    app.db.properties.find((p) => p.id === 'H1').ownerIds = ['RUI', 'ZE'];   // só colaboro aqui
    assert.equal(app.notifPedidos().length, 0);
    assert.ok(st);
  });

  test('«Ver» abre a divisão de agora e a nova, com Confirmar e Rejeitar; responder fecha tudo e diz o que mudou', async () => {
    for (const [sim, rota, aviso] of [[1, 'accept', 'A nova divisão de T2 Arroios está em vigor. A tua quota é de 30%.'], [0, 'reject', 'Proposta rejeitada. As quotas de T2 Arroios ficam como estavam.']]) {
      const { janelas, avisos, pedidos } = entrar({ proposals: [PROPOSTA()] });
      app.CW.quotasVer('H1');
      assert.equal(janelas[0].t, 'Novas quotas · T2 Arroios');
      assert.match(ler(janelas[0].b), /\(tu\) 50% → 30% Rui 50% → 70% Rui propôs esta nova divisão\./);
      assert.equal(ler(janelas[0].f), 'Rejeitar Confirmar');
      assert.match(janelas[0].f, new RegExp("data-click=\"CW\\.quotasResponder\\('H1'," + sim + '\\)"'));
      app.api = (m, p) => { pedidos.push(m + ' ' + p); return Promise.resolve({ applied: true }); };
      app.pullNow = () => { app.CW.state.proposals = []; if (sim) app.db.properties.find((p) => p.id === 'H1').ownerShares = { EU: 30, RUI: 70 }; return Promise.resolve(); };
      await app.CW.quotasResponder('H1', sim);
      assert.deepEqual([pedidos, avisos], [['POST /api/houses/H1/proposal/' + rota], [aviso]]);
      app.CW.quotasVer('H1');
      assert.equal(avisos[1], 'Esta proposta já não está à espera da tua resposta.');
    }
  });

  test('na ficha do imóvel, «Ver a proposta» abre a mesma janela a quem falta confirmar, e o formulário a quem já confirmou', () => {
    const botao = (extra) => {
      entrar({ proposals: [PROPOSTA(extra)] });
      const p = app.prop('H1');
      return /data-click="([^"]*)">Ver a proposta</.exec(app.imvQuotasCartao(p, app.cargoDe(p.id)))[1];
    };
    assert.equal(botao(), "CW.quotasVer('H1')");
    assert.equal(botao({ approvals: ['RUI', 'EU'] }), "propModal('H1')");
  });

  test('com as duas contas: quem propõe não a recebe, um estranho não a responde, e só o sim do outro a põe em vigor', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui'), ze = await conta(env, 'Zé');
    await casa(env, ana, 'H1', { name: 'T2 Arroios' });
    await comproprietario(env, ana, rui, ['H1']);
    const p = '/api/houses/H1/proposal';
    assert.equal((await pedir(env, ana, p, 'POST', { shares: { [ana.id]: 70, [rui.id]: 30 } })).status, 201);
    const noSino = async (quem) => {
      const st = JSON.parse(JSON.stringify(await estado(env, quem)));
      entrar();
      app.CW.user = { id: quem.id, name: quem.name };
      app.CW.state = st;
      app.db = app.rebuildDb(st);
      return app.notifPedidos().map((x) => x.titulo);
    };
    assert.deepEqual([...await noSino(ana)], []);
    assert.deepEqual([...await noSino(rui)], ['Ana propôs novas quotas em T2 Arroios']);
    assert.ok([403, 404].includes((await pedir(env, ze, p + '/accept', 'POST')).status));
    assert.equal((await resp(pedir(env, rui, p + '/accept', 'POST'))).applied, true);
    assert.deepEqual([...await noSino(rui)], []);
    assert.equal(app.imvQuotaTexto(app.imvQuotasDaCasa(app.prop('H1'))[rui.id]), '30%');
  });
});

describe('KAN-381: o convite para ligar as contas entra no sino, com Aceitar e Recusar', () => {
  const CONVITE = (extra) => ({ connections: [Object.assign({ id: 'K9', status: 'pending', incoming: true, peer: { id: 'ANA', name: 'Ana' }, myShares: [], peerShares: [] }, extra)] });

  test('quem o recebeu vê-o no sino, no número e no cartão da Visão geral, com as mesmas palavras', () => {
    const { janelas } = entrar(CONVITE());
    assert.equal(app.notifConta(), 1);
    app.notifModal();
    assert.match(ler(janelas[0].b), /Pedidos por responder 1 Ana quer ligar-se a ti Se aceitares, cada um pode escolher que casas partilha com o outro\. Aceitar Recusar$/);
    assert.match(janelas[0].b, /notifLigacaoAceitar\('K9'\)">Aceitar[\s\S]*notifLigacaoRecusar\('K9'\)">Recusar/);
    assert.match(ler(app.pedidosDashCard()), /1 por responder Ana quer ligar-se a ti Se aceitares, cada um pode escolher que casas partilha com o outro\. Aceitar Recusar$/);
    // sem o serviço Colaboradores o convite continua cá, como no cartão
    app.definirServicosDesligados(['colaboradores']);
    try { assert.equal(app.notifConta(), 1); } finally { app.definirServicosDesligados([]); }
  });

  test('quem o enviou não ganha uma linha, e só sem pedido nenhum é que o sino diz «Tudo em dia»', () => {
    for (const c of [CONVITE({ incoming: false }), CONVITE({ status: 'accepted' }), { connections: [] }]) {
      const { janelas } = entrar(c);
      assert.equal(app.notifConta(), 0, JSON.stringify(c));
      app.notifModal();
      assert.match(ler(janelas[0].b), /Tudo em dia Nada a pedir atenção: sem atrasos, prazos à porta nem pedidos por responder\./);
    }
    const { janelas } = entrar(CONVITE());
    app.notifModal();
    assert.doesNotMatch(janelas[0].b, /Tudo em dia|nem pedidos/);
  });

  test('com as duas contas: responder tira-o do sino e do cartão, sem recarregar', async () => {
    for (const sim of [true, false]) {
      const env = ambiente();
      const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
      const { id } = await resp(pedir(env, ana, '/api/connections', 'POST', { peerId: rui.id }));
      const abrir = async (quem) => {
        const { avisos } = entrar();
        app.CW.user = { id: quem.id, name: quem.name };
        const ler1 = async () => { const st = JSON.parse(JSON.stringify(await estado(env, quem))); app.CW.state = st; app.db = app.rebuildDb(st); };
        app.pullNow = ler1;
        app.api = async (m, p, b) => { const r = await pedir(env, quem, p, m, b); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
        await ler1();
        return avisos;
      };
      await abrir(ana);
      assert.equal(app.notifPedidos().length, 0, 'a Ana, que convidou, espera');
      const avisos = await abrir(rui);
      assert.equal(app.notifConta(), 1);
      app[sim ? 'notifLigacaoAceitar' : 'notifLigacaoRecusar'](id);
      for (let i = 0; i < 40 && app.notifConta(); i++) await espera();
      assert.equal(app.notifConta() + app.pedidosParaResponder().n, 0, 'saiu dos dois sítios');
      assert.equal(app.CW.state.connections.length, sim ? 1 : 0);
      if (sim) assert.ok(avisos.includes('Contas ligadas. Escolhe agora que casas queres partilhar.'));
    }
  });
});

describe('KAN-382: ao partilhar uma casa, a nota diz o que acontece mesmo, e quem a recebe fica a saber', () => {
  /* A nota da casa H2, partilhada com o Rui, com o que está escrito.
     Recebe: textos — as quotas escritas; quando — 'sempre' ou 'dia'; dados (opcional) — o que muda na casa.
     Devolve: o texto que se lê. */
  const nota = (textos, quando, dados) => {
    entrar();
    const p = Object.assign(app.prop('H2'), dados);
    return ler(app.notaDaCasaNova(p, { peer: { id: 'RUI', name: 'Rui' }, quando: { H2: quando } }, textos));
  };

  test('com a divisão de hoje, a casa fica partilhada já; com outra, espera pelo Rui', () => {
    assert.equal(nota(undefined, 'sempre'), 'A casa fica partilhada já, a meias, desde sempre: as contas da casa mudam também nos meses que já passaram.');
    assert.equal(nota({ EU: '50', RUI: '50' }, 'dia'), 'A casa fica partilhada já, a meias, desde esse dia. Até à véspera, conta como antes da partilha. O dia é o da compra, da doação ou da herança.');
    assert.equal(nota({ EU: '70', RUI: '30' }, 'sempre'), 'A divisão só entra em vigor depois de Rui confirmar. Até lá, o que já passou conta como antes e, a partir de hoje, em partes iguais. Depois de confirmada, vale também para trás.');
    assert.equal(nota({ EU: '70', RUI: '30' }, 'dia'), 'A divisão só entra em vigor depois de Rui confirmar. Até lá, o que já passou conta como antes e, a partir de hoje, em partes iguais. O dia é o da compra, da doação ou da herança.');
    // a meio de escrever ainda não é a divisão de hoje
    assert.match(nota({ EU: '50', RUI: '' }, 'sempre'), /^A divisão só entra em vigor depois/);
    // com três donos, as partes iguais escrevem-se 33,3
    assert.match(nota({ EU: '33,3', ZE: '33,3', RUI: '33,3' }, 'sempre', { ownerIds: ['EU', 'ZE'] }), /^A casa fica partilhada já, em partes iguais, desde sempre:/);
  });

  test('a nota segue o mesmo caminho do servidor: igual aplica-se logo, diferente fica à espera', async () => {
    for (const quotas of [[50, 50], [70, 30], [100, 0]]) {
      const env = ambiente();
      const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
      await casa(env, ana, 'H1', { name: 'T2 Arroios' });
      await comproprietario(env, ana, rui, ['H1']);
      const r = await resp(pedir(env, ana, '/api/houses/H1/proposal', 'POST', { shares: { [ana.id]: quotas[0], [rui.id]: quotas[1] }, desde: 'sempre' }));
      entrar();
      const p = Object.assign(app.prop('H2'), { ownerIds: [ana.id] });
      const t = app.notaDaCasaNova(p, { peer: { id: rui.id, name: 'Rui' }, quando: {} }, { [ana.id]: String(quotas[0]), [rui.id]: String(quotas[1]) });
      assert.equal(/fica partilhada já/.test(t), !!r.applied, quotas.join('/') + ': ' + t);
      assert.equal(!!r.applied, quotas[0] === 50);
    }
  });

  test('quem recebe a casa tem uma linha no sino, uma vez, e quem a partilha não', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'H1', { name: 'T2 Arroios' });
    await casa(env, ana, 'H2', { name: 'T1 Graça' });
    await comproprietario(env, ana, rui, []);
    const k = (await estado(env, ana)).connections[0].id;
    const guardar = (ids, quem) => resp(pedir(env, quem || ana, '/api/connections/' + k + '/shares', 'PUT', { houseIds: ids }));
    assert.equal((await guardar(['H1'])).status, 200);
    assert.equal((await guardar(['H1'])).status, 200);
    const dele = (await estado(env, rui)).departures.filter((d) => d.kind === 'casa.partilhada');
    assert.equal(dele.length, 1, 'guardar outra vez a mesma lista não repete o aviso');
    assert.equal(app.notifFraseDoAviso(dele[0]).titulo, 'Ana partilhou T2 Arroios contigo: passas a ver e a gerir os contratos, os movimentos e as pessoas.');
    assert.equal((await estado(env, ana)).departures.length, 0);
    // o aviso não abre nada: o Rui continua sem ver a outra casa, e não a partilha por ela
    assert.deepEqual((await estado(env, rui)).houses.map((h) => h.id), ['H1']);
    assert.equal((await guardar(['H2'], rui)).status, 403);
  });
});

describe('KAN-312: sem sessão, o separador Colaboradores diz o que são e o que falta', () => {
  test('o que é um colaborador, e que é preciso uma conta', () => {
    limpar(app);
    app.paginaDosColaboradores = undefined;   // sem a nuvem
    const t = ler(app.vColabTab());
    assert.equal(t, 'Precisas de uma conta Os colaboradores são pessoas que te ajudam a gerir os imóveis na app, com um cargo que escolhes. Para os convidares, entra na tua conta ou cria uma. Criar conta ou entrar');
  });
  test('com a nuvem e sem sessão, a explicação é a mesma', () => {
    const src = readFileSync(new URL('../web/cloud/colaboradores.js', import.meta.url), 'utf8');
    assert.ok(src.includes('<b>Precisas de uma conta</b>Os colaboradores são pessoas que te ajudam a gerir os imóveis na app, com um cargo que escolhes.'));
    assert.ok(!src.includes('Convidar quem ajuda a gerir precisa de conta'));
  });
});

describe('KAN-290: o limite de pedidos de partilha diz quantos ainda se podem escolher', () => {
  test('nenhum feito, quatro feitos e os cinco feitos', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    for (let i = 1; i <= 7; i++) await casa(env, rui, 'HR' + i, { name: 'R' + i });
    const t = /ligar=(\w+)/.exec((await resp(pedir(env, ana, '/api/share-link', 'POST', {}))).url)[1];
    const pede = (...ids) => resp(pedir(env, rui, '/api/ligar/' + t + '/pedir', 'POST', { houseIds: ids }));
    const recusa = async (frase, ...ids) => { const r = await pede(...ids); assert.equal(r.status, 429); assert.equal(r.error, frase); };
    await recusa('Só podes pedir 5 imóveis em 24 horas. Escolhe até 5 agora, ou tenta amanhã.', 'HR1', 'HR2', 'HR3', 'HR4', 'HR5', 'HR6');
    assert.equal((await estado(env, ana)).shareRequests.incoming.length, 0, 'passar do limite não envia nenhum');
    assert.equal((await pede('HR1', 'HR2', 'HR3', 'HR4')).pedidos, 4);
    await recusa('Só podes pedir 5 imóveis em 24 horas. Escolhe só um agora, ou tenta amanhã.', 'HR5', 'HR6');
    assert.equal((await pede('HR5')).pedidos, 1);
    await recusa('Já pediste 5 imóveis nas últimas 24 horas. Tenta amanhã.', 'HR6');
    assert.equal((await estado(env, ana)).shareRequests.incoming.length, 5);
  });
});

describe('KAN-286: a janela de partilhar um grupo diz onde se cria um grupo partilhado', () => {
  test('num grupo sem imóveis, o caminho é Casas → Grupos, e o botão existe', () => {
    const { janelas } = entrar();
    app.explicarGrupoVazio({ id: 'G1', name: 'Lisboa' });
    const t = ler(janelas[0].b);
    assert.match(t, /Para começar um grupo partilhado do zero, toca no \+, em «Grupo» e em «Partilhado»\.$/);
    assert.doesNotMatch(t, /imóveis dos Grupos|passam a comproprietários/);
  });
});

describe('KAN-289: a app para Android sem «APK», «app nativa» nem «cascatas»', () => {
  test('o cartão das Definições e as duas perguntas frequentes', () => {
    entrar();
    const cartao = ler(app.cartaoDaAppNoTelemovel());
    assert.match(cartao, /Instala a app no telemóvel: tem o mesmo que vês aqui, e ainda as notificações/);
    assert.match(cartao, /Ao abrires o ficheiro que descarregaste, o Android pede para autorizares/);
    assert.match(cartao, /Descarregar a app para Android$/);
    assert.match(app.cartaoDaAppNoTelemovel(), /href="\/Rendorium\.apk" download/, 'o ficheiro é o mesmo');
    const faq = (id) => ler(app.PERGUNTAS_FREQUENTES.find((q) => q.id === id).resposta);
    assert.match(faq('instalar'), /toca em «Descarregar a app para Android»/);
    assert.match(faq('apagar'), /repõe tudo, também os contratos e os movimentos que iam com um imóvel\./);
    for (const t of [cartao, faq('instalar'), faq('apagar')]) assert.doesNotMatch(t, /APK|nativa|cascata/);
  });
});

describe('KAN-260: a janela de apagar a conta conta os imóveis com o plural certo', () => {
  test('nenhum, um e dois', () => {
    const casas = (n) => ['H1', 'H2'].slice(0, n).map((id) => ({ id, ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU'], updatedAt: 1, data: { id, name: id } }));
    const frase = (n) => { const { janelas } = entrar({ houses: casas(n) }); app.CW.deleteAccount(); return ler(janelas[0].b); };
    assert.match(frase(0), /^Isto não se pode desfazer\. Não tens imóveis teus\. Vais apagar os teus dados, e deixas de ter contas ligadas à tua\./);
    assert.match(frase(1), /Vais apagar 1 imóvel, com os contratos, os movimentos e as pessoas que lhe pertencem, e deixas de ter/);
    assert.match(frase(2), /Vais apagar 2 imóveis, com os contratos, os movimentos e as pessoas que lhes pertencem, e deixas de ter/);
    for (const n of [0, 1, 2]) assert.doesNotMatch(frase(n), /imóvelis/);
  });
});

describe('KAN-259: apagar a conta pede a palavra-passe só a quem a tem', () => {
  test('o servidor não apaga sem ela: vazia, errada e certa', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana', { pass: 'Certa-palavra-1' });
    assert.equal((await resp(pedir(env, ana, '/api/me'))).temPalavraPasse, true);
    const apagar = (corpo) => resp(pedir(env, ana, '/api/me', 'DELETE', corpo));
    for (const [corpo, erro] of [[{ confirm: 'APAGAR' }, 'Escreve a tua palavra-passe.'], [{ confirm: 'APAGAR', password: '' }, 'Escreve a tua palavra-passe.'],
      [{ confirm: 'APAGAR', password: 'Outra-palavra-1' }, 'Palavra-passe errada.']]) {
      const r = await apagar(corpo);
      assert.equal(r.status, 401);
      assert.equal(r.error, erro);
      assert.equal((await resp(pedir(env, ana, '/api/me'))).status, 200, 'a conta continua cá');
    }
    assert.equal((await apagar({ confirm: 'APAGAR', password: 'Certa-palavra-1' })).status, 200);
    assert.equal((await resp(pedir(env, ana, '/api/me'))).status, 401, 'só com a certa se apaga');
  });

  test('a janela segue o /api/me: obrigatório com palavra-passe, sem campo só com o Google, e como estava sem resposta', async () => {
    for (const [tem, espero] of [[true, 'obrigatório'], [false, 'sem campo'], [null, 'como estava']]) {
      const { janelas } = entrar();
      const els = {};
      for (const id of ['cw_del_pl', 'cw_del_ph', 'cw_del_pr', 'cw_del_p']) els[id] = { id, hidden: true, placeholder: 'Opcional', value: 'já escrita', remove() { delete els[id]; }, removeAttribute(a) { delete this[a]; } };
      const antes = app.document.getElementById;
      app.document.getElementById = (id) => (id.startsWith('cw_del_') ? els[id] || null : antes(id));
      app.api = (m, p) => { assert.equal(m + ' ' + p, 'GET /api/me'); return tem === null ? Promise.reject(new Error('sem rede')) : Promise.resolve({ temPalavraPasse: tem }); };
      try {
        app.CW.deleteAccount();
        assert.match(ler(janelas[0].b), /Palavra-passe \* Só fica vazia se entras com o Google\.$/, 'a janela abre sem esperar');
        await espera();
        if (espero === 'obrigatório') {
          assert.equal(els.cw_del_pr.hidden, false, 'o asterisco');
          assert.equal(els.cw_del_p.placeholder, undefined, 'sem «Opcional»');
          assert.equal(els.cw_del_p.value, 'já escrita');
          assert.ok(!els.cw_del_ph, 'a nota do Google sai');
        } else if (espero === 'sem campo') assert.ok(!els.cw_del_pl && !els.cw_del_ph);
        else assert.ok(els.cw_del_pl && els.cw_del_ph && els.cw_del_pr.hidden);
      } finally { app.document.getElementById = antes; }
    }
  });
});

describe('KAN-258: partilhar uma casa que ainda não está na conta', () => {
  test('a recusa diz o que fazer, sem o código da casa, e nada fica partilhado', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'H1', { name: 'T2 Arroios' });
    await casa(env, rui, 'HR', { name: 'Do Rui' });
    await comproprietario(env, ana, rui, []);
    const k = (await estado(env, ana)).connections[0].id;
    for (const alheia of ['3f2a9c1e-0000-4000-8000-000000000000', 'HR']) {
      const r = await resp(pedir(env, ana, '/api/connections/' + k + '/shares', 'PUT', { houseIds: ['H1', alheia] }));
      assert.equal(r.status, 403);
      assert.equal(r.error, 'Uma das casas não está guardada na tua conta. Espera uns segundos e abre a partilha outra vez.');
    }
    assert.deepEqual((await estado(env, rui)).houses.map((h) => h.id), ['HR']);
  });

  test('o que falta enviar vai antes da partilha, e só quando falta', async () => {
    for (const falta of [1, 0]) {
      const { janelas, pedidos } = entrar();
      if (falta) app.db.properties.push(app.normProp({ id: 'HN', name: 'Nova', ownerIds: ['EU'] }));
      app.pushNow = () => { pedidos.push('envio'); return Promise.resolve(); };
      app.CW.sharesModal('K1');
      app.document.getElementById('cw_sh_H1').checked = true;
      if (falta) { app.document.getElementById('cw_sh_HN').checked = true; app.CW.shareCasaMudou('HN'); app.document.getElementById('cw_q_HN_EU').value = '50'; app.document.getElementById('cw_q_HN_RUI').value = '50'; }
      await janelas[0].onSave();
      await espera();
      assert.deepEqual(pedidos.slice(0, falta + 1), falta ? ['envio', 'PUT /api/connections/K1/shares'] : ['PUT /api/connections/K1/shares']);
    }
  });
});
