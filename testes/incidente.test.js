// A faixa de incidente (KAN-526): ligar, mudar e desligar no back office, a
// rota pública que a app lê, e a faixa na app — quando aparece, quando espera,
// quando se fecha e quando acaba sozinha.

import { test, describe, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import worker from '../worker/src/index.js';
import { ONDE, MAX_TEXTO, MAX_MS, conferirIncidente, podeNoIncidente, CLIENTE_INCIDENTE } from '../worker/src/equipa-incidente.js';
import { baseDeTeste } from './lib/bd.js';
import { MASTER, ADMIN, SUPORTE, DEV, ADMIN_E_DEV, SEM_CARGO, chamar, corpoDe } from './lib/equipa.js';
import { carregarTudo, limpar, repor, elementos, igual } from './arnes.js';

const HORA = 3600000;
const ROTA = '/api/equipa/incidente';
const novoEnv = () => ({ DB: baseDeTeste() });
const pedido = (mais) => ({ acao: 'ligar', texto: 'A entrada com a Google está a falhar.', onde: 'toda', ate: Date.now() + 4 * HORA, ...mais });
const faz = async (env, eu, corpo) => corpoDe(await chamar(env, eu, 'POST', ROTA, corpo));
const le = async (env, eu = MASTER) => corpoDe(await chamar(env, eu, 'GET', ROTA));
const publica = (env, o) => worker.fetch(new Request('https://app.rendorium.com/api/incidente', o), env, { waitUntil() {} });
const naApp = async (env) => (await (await publica(env)).json()).incidente;
const auditadas = (env) => env.DB._db.prepare("SELECT acao, quem, detalhe FROM audit_log WHERE acao LIKE 'incidente.%' ORDER BY id").all().map((l) => ({ ...l }));

afterEach(() => { mock.restoreAll(); mock.timers.reset(); });

describe('KAN-526: ligar, mudar e desligar no back office', () => {
  test('ligado, a app lê o texto, onde e até quando, e nada de quem o ligou', async () => {
    const env = novoEnv(), p = pedido();
    const r = await faz(env, MASTER, p);
    assert.equal(r.status, 200);
    assert.deepEqual(await naApp(env), { id: r.id, texto: p.texto, onde: 'toda', ate: p.ate });
    const i = (await le(env)).incidente;
    assert.equal(i.ligadoNome, 'Mestre');
    assert.equal(i.mudadoEm, i.ligadoEm);
  });

  test('mudado, a app lê o novo com o mesmo id, e o back office diz quem ligou e quem mudou', async () => {
    const env = novoEnv();
    const { id } = await faz(env, MASTER, pedido());
    const { mudadoEm } = (await le(env)).incidente;
    const ate = Date.now() + 2 * HORA;
    assert.equal((await faz(env, ADMIN, { acao: 'mudar', id, mudadoEm, texto: 'Os gráficos não abrem.', onde: 'reports', ate })).status, 200);
    assert.deepEqual(await naApp(env), { id, texto: 'Os gráficos não abrem.', onde: 'reports', ate });
    const i = (await le(env)).incidente;
    assert.deepEqual([i.ligadoNome, i.mudadoNome], ['Mestre', 'Ana']);
    assert.ok(i.mudadoEm > mudadoEm);
  });

  test('duas mudanças no mesmo milissegundo contam como duas: a segunda precisa da versão da primeira', async () => {
    const env = novoEnv();
    mock.timers.enable({ apis: ['Date'], now: Date.UTC(2027, 0, 2, 10) });
    const { id } = await faz(env, MASTER, pedido());
    const versoes = [(await le(env)).incidente.mudadoEm];
    for (const texto of ['Um.', 'Dois.']) {
      const r = await faz(env, MASTER, pedido({ acao: 'mudar', id, mudadoEm: versoes.at(-1), texto }));
      assert.deepEqual([r.status, r.ok, r.id], [200, true, id]);
      versoes.push((await le(env)).incidente.mudadoEm);
    }
    assert.deepEqual(versoes, [0, 1, 2].map((n) => Date.now() + n));
  });

  test('o back office recebe os sítios que pode escolher e os limites; quem não tem nome fica sem nome', async () => {
    const env = novoEnv();
    const r = await faz(env, { ...MASTER, nome: undefined }, pedido());
    assert.equal(r.ok, true);
    const d = await le(env);
    assert.deepEqual(d.ondes, ONDE.map(([valor, rotulo]) => ({ valor, rotulo })));
    assert.deepEqual([d.maxTexto, d.maxMs], [140, 7 * 24 * HORA]);
    assert.deepEqual([d.incidente.ligadoNome, d.incidente.mudadoNome], ['', '']);
  });

  test('desligado, a app deixa de o ler, e pode ligar-se outro com outro id', async () => {
    const env = novoEnv();
    const { id } = await faz(env, MASTER, pedido());
    const r = await faz(env, ADMIN, { acao: 'desligar', id });
    assert.deepEqual([r.status, r.ok], [200, true]);
    assert.equal(await naApp(env), null);
    assert.equal((await le(env)).incidente, null);
    const outro = await faz(env, MASTER, pedido());
    assert.equal(outro.status, 200);
    assert.notEqual(outro.id, id);
  });

  test('há um de cada vez: o segundo é recusado e não mexe no primeiro', async () => {
    const env = novoEnv();
    await faz(env, MASTER, pedido());
    const r = await faz(env, ADMIN, pedido({ texto: 'Outro.' }));
    assert.equal(r.status, 409);
    assert.match(r.error, /Já há um incidente ligado/);
    assert.equal(auditadas(env).length, 1, 'e a recusa não fica na auditoria como se tivesse ligado');
    assert.equal((await naApp(env)).texto, 'A entrada com a Google está a falhar.');
  });

  test('duas pessoas a ligar ao mesmo tempo: fica uma só', async () => {
    const env = novoEnv();
    const rs = await Promise.all([faz(env, MASTER, pedido({ texto: 'Um.' })), faz(env, ADMIN, pedido({ texto: 'Dois.' }))]);
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await naApp(env)).id, rs.find((r) => r.status === 200).id);
  });

  test('mudar por cima do que outra pessoa mudou é recusado', async () => {
    const env = novoEnv();
    const { id } = await faz(env, MASTER, pedido());
    const { mudadoEm } = (await le(env)).incidente;
    await faz(env, ADMIN, pedido({ acao: 'mudar', id, mudadoEm, texto: 'Da Ana.' }));
    const r = await faz(env, MASTER, pedido({ acao: 'mudar', id, mudadoEm, texto: 'Do Mestre.' }));
    assert.equal(r.status, 409);
    assert.equal((await naApp(env)).texto, 'Da Ana.');
  });

  test('duas mudanças ao mesmo tempo, a partir do mesmo ecrã: fica uma só', async () => {
    const env = novoEnv();
    const { id } = await faz(env, MASTER, pedido());
    const { mudadoEm } = (await le(env)).incidente;
    const rs = await Promise.all(['Um.', 'Dois.'].map((texto) => faz(env, MASTER, pedido({ acao: 'mudar', id, mudadoEm, texto }))));
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
  });

  test('mudar ou desligar um que já não está ligado diz que já não está', async () => {
    const env = novoEnv();
    for (const acao of ['mudar', 'desligar']) assert.equal((await faz(env, MASTER, pedido({ acao, id: 'x', mudadoEm: 1 }))).status, 404, acao);
    const { id } = await faz(env, MASTER, pedido());
    for (const acao of ['mudar', 'desligar']) assert.equal((await faz(env, MASTER, pedido({ acao, id: 'x', mudadoEm: 1 }))).status, 404, acao + ' outro');
    assert.equal((await naApp(env)).id, id);
  });

  test('uma ação ou um método que não existem são recusados', async () => {
    const env = novoEnv();
    assert.equal((await faz(env, MASTER, pedido({ acao: 'apagar' }))).status, 400);
    assert.equal((await chamar(env, MASTER, 'DELETE', ROTA)).status, 405);
    assert.equal((await chamar(env, MASTER, 'POST', ROTA)).status, 400);
  });
});

describe('KAN-526: o fim à hora marcada', () => {
  test('passada a hora, a app deixa de o ler sem ninguém o desligar, e dá lugar ao seguinte', async () => {
    const env = novoEnv();
    mock.timers.enable({ apis: ['Date'], now: Date.UTC(2027, 0, 2, 10) });
    await faz(env, MASTER, pedido({ ate: Date.now() + HORA }));
    mock.timers.setTime(Date.UTC(2027, 0, 2, 11) - 1);
    assert.ok(await naApp(env), 'um milissegundo antes ainda está');
    mock.timers.setTime(Date.UTC(2027, 0, 2, 11));
    assert.equal(await naApp(env), null);
    assert.equal((await le(env)).incidente, null);
    const r = await faz(env, ADMIN, pedido({ texto: 'O seguinte.', ate: Date.now() + HORA }));
    assert.equal(r.status, 200);
    const i = (await le(env)).incidente;
    assert.deepEqual([i.texto, i.ligadoNome, i.mudadoNome, i.ligadoEm], ['O seguinte.', 'Ana', 'Ana', Date.now()]);
  });

  test('o texto, o sítio e a hora conferem-se no servidor', () => {
    const agora = 1000, bom = { texto: 'Um aviso.', onde: 'toda', ate: agora + HORA };
    assert.deepEqual(conferirIncidente(bom, agora), bom);
    assert.equal(conferirIncidente({ ...bom, texto: '  dois \n espaços ' }, agora).texto, 'dois espaços');
    assert.equal(conferirIncidente({ ...bom, texto: 'a'.repeat(MAX_TEXTO) }, agora).erro, undefined);
    assert.equal(conferirIncidente({ ...bom, ate: agora + MAX_MS }, agora).erro, undefined, 'sete dias certos');
    assert.equal(conferirIncidente({ ...bom, ate: agora + 1 }, agora).erro, undefined);
    const recusas = [
      [{ texto: ' \n ' }, /Escreve o que se passa/], [{ texto: undefined }, /Escreve o que se passa/],
      [{ texto: 'a'.repeat(MAX_TEXTO + 1) }, /tem 141 caracteres, e cabem 140\.$/],
      [{ onde: 'nenhum' }, /onde aparece/], [{ onde: undefined }, /onde aparece/],
      [{ ate: undefined }, /até quando/], [{ ate: '2027-01-02' }, /até quando/], [{ ate: NaN }, /até quando/], [{ ate: Infinity }, /até quando/],
      [{ ate: agora }, /já passou/], [{ ate: agora + MAX_MS + 1 }, /até sete dias/],
    ];
    for (const [mais, frase] of recusas) assert.match(conferirIncidente({ ...bom, ...mais }, agora).erro || '', frase, JSON.stringify(mais));
  });

  test('uma recusa não liga nada', async () => {
    const env = novoEnv();
    assert.equal((await faz(env, MASTER, pedido({ ate: Date.now() + MAX_MS + HORA }))).status, 400);
    assert.equal(await naApp(env), null);
    assert.deepEqual(auditadas(env), []);
  });
});

describe('KAN-526: quem pode, e o rasto', () => {
  test('só o master e o admin, também para ler; quem tem os dois cargos pode', async () => {
    const env = novoEnv();
    assert.deepEqual([{ papel: 'admin' }, { papel: 'master' }, { papel: 'dev' }, {}].map(podeNoIncidente), [true, true, false, false], 'uma sessão antiga, só com o papel');
    for (const eu of [SUPORTE, DEV, SEM_CARGO]) {
      assert.equal((await faz(env, eu, pedido())).status, 403, eu.nome);
      assert.equal((await le(env, eu)).status, 403, eu.nome);
    }
    assert.equal(await naApp(env), null);
    assert.equal((await faz(env, ADMIN_E_DEV, pedido())).status, 200);
    const { id } = await naApp(env);
    assert.equal((await faz(env, DEV, { acao: 'desligar', id })).status, 403);
    assert.ok(await naApp(env));
  });

  test('sem sessão de equipa a rota não abre', async () => {
    const env = { ...novoEnv(), SESSIONS: { get: async () => null } };
    const r = await worker.fetch(new Request('https://app.rendorium.com' + ROTA, { headers: { 'X-Rendorium-Equipa': '1' } }), env, { waitUntil() {} });
    assert.equal(r.status, 401);
  });

  test('ligar, mudar e desligar ficam na auditoria, com o que se leu na app', async () => {
    const env = novoEnv(), ate = Date.now() + HORA;
    const { id } = await faz(env, MASTER, pedido({ ate }));
    await faz(env, ADMIN, pedido({ acao: 'mudar', id, mudadoEm: (await le(env)).incidente.mudadoEm, texto: 'Outro.', onde: 'fisco', ate }));
    await faz(env, MASTER, { acao: 'desligar', id });
    const fim = ' · até ' + new Date(ate).toISOString();
    assert.deepEqual(auditadas(env), [
      { acao: 'incidente.ligar', quem: 'm1', detalhe: '«A entrada com a Google está a falhar.» · Toda a app' + fim },
      { acao: 'incidente.mudar', quem: 'a1', detalhe: '«Outro.» · IRS' + fim },
      { acao: 'incidente.desligar', quem: 'm1', detalhe: '«Outro.» · IRS' + fim },
    ]);
  });

  test('sem auditoria não se liga, não se muda e não se desliga', async () => {
    const env = novoEnv();
    const { id } = await faz(env, MASTER, pedido());
    const antes = await naApp(env), { mudadoEm } = (await le(env)).incidente;
    env.DB._db.exec('DROP TABLE audit_log');
    assert.equal((await faz(env, MASTER, pedido({ acao: 'mudar', id, mudadoEm, texto: 'Outro.' }))).status, 500);
    assert.equal((await faz(env, MASTER, { acao: 'desligar', id })).status, 500);
    assert.deepEqual(await naApp(env), antes);
    env.DB._db.exec('DELETE FROM incidente');
    assert.equal((await faz(env, MASTER, pedido())).status, 500);
    assert.equal(await naApp(env), null);
  });
});

describe('KAN-526: a rota que a app lê', () => {
  test('sem incidente responde vazio, com um minuto de cache, sem cookies e sem sessão', async () => {
    const r = await publica(novoEnv());
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('Cache-Control'), 'public, max-age=60');
    assert.equal(r.headers.get('Set-Cookie'), null);
    assert.ok(r.headers.get('Content-Security-Policy'), 'vestida como as outras');
    const d = await r.json();
    assert.equal(d.incidente, null);
    assert.ok(Math.abs(d.agora - Date.now()) < 5000);
  });

  test('não lê a sessão de quem pede, nem no KV nem na base', async () => {
    const env = novoEnv(), vistos = [], prepara = env.DB.prepare;
    env.DB.prepare = (sql) => { vistos.push(sql); return prepara(sql); };
    env.SESSIONS = new Proxy({}, { get() { throw new Error('leu o KV'); } });
    assert.equal((await publica(env, { headers: { Authorization: 'Bearer abc', Cookie: '__Host-gi=abc' } })).status, 200);
    assert.equal(vistos.length, 1);
    assert.match(vistos[0], /FROM incidente /);
  });

  test('com a base em baixo é um 503 sem cache de um minuto, e não um «não há incidente»', async () => {
    mock.method(console, 'error', () => {});
    const r = await publica({ DB: { prepare() { throw new Error('D1_ERROR'); } } });
    assert.equal(r.status, 503);
    assert.doesNotMatch(r.headers.get('Cache-Control') || '', /max-age/);
    assert.deepEqual(await r.json(), { error: 'Não foi possível ler o incidente.' });
  });

  test('só lê: um POST não chega a esta rota', async () => {
    const env = { ...novoEnv(), SESSIONS: { get: async () => null } };
    assert.equal((await publica(env, { method: 'POST', body: '{}' })).status, 401);
  });
});

/* ------------------------------ a faixa na app ------------------------------ */

describe('KAN-526: a faixa na app', () => {
  const app = carregarTudo({ antes: (j) => { j.scrollY = 0; } });
  afterEach(() => repor(app));

  const i = (mais) => ({ id: 'i1', texto: 'A entrada com a Google está a falhar.', onde: 'toda', ate: Date.now() + HORA, ...mais });
  /* A app limpa, parada e num separador.
     Devolve: os elementos por id. */
  function pronta(tab = 'dashboard') {
    limpar(app); app.localStorage.clear();
    app.tab = tab; app.setPage = ''; app.modalStack.length = 0; app.scrollY = 0;
    app.incMexeuEm = 0; app.incDedo = false; app.incLidoEm = 0; app.incSitioAntes = '';
    app.setTimeout = () => 0;
    return elementos(app);
  }
  /* O servidor de faz-de-conta.
     Recebe: d — o corpo, ou um número (o estado de uma falha), ou null (sem rede).
     Devolve: a lista dos pedidos feitos. */
  function servidor(d) {
    const pedidos = [];
    app.fetch = async (rota, o) => {
      pedidos.push([rota, o]);
      if (d === null) throw new TypeError('Failed to fetch');
      return typeof d === 'number' ? { ok: false, status: d, json: async () => ({}) } : { ok: true, json: async () => JSON.parse(JSON.stringify(d)) };
    };
    return pedidos;
  }
  const guarda = (x) => app.localStorage.setItem('gi_incidente', JSON.stringify(x));
  const topo = (els) => els.hdrIncidente.innerHTML;

  test('o que o servidor diz aparece no topo, com a frase de sempre e o «Fechar»', async () => {
    const els = pronta(), pedidos = servidor({ incidente: i(), agora: Date.now() });
    await app.incLer();
    assert.equal(pedidos[0][0], '/api/incidente');
    assert.match(topo(els), /<b>A entrada com a Google está a falhar\.<\/b> <span>Já se sabe e está a ser tratado\.<\/span>/);
    assert.match(topo(els), /aria-label="Fechar"[^>]*data-click="CW\.incidenteFechar\(\)"/);
  });

  test('um texto com marcas de HTML entra como texto, no topo, na entrada e no pedido de ajuda', async () => {
    const els = pronta();
    guarda(i({ texto: '<img src=x onerror=alert(1)> & "aspas"' }));
    app.incAcertar(true);
    for (const h of [topo(els), els.entIncidente.innerHTML, app.incidenteNoPedido()]) {
      assert.doesNotMatch(h, /<img/);
      assert.match(h, /&lt;img src=x onerror=alert\(1\)&gt; &amp;/);
    }
  });

  test('desligado no servidor, a faixa sai e o aparelho esquece-o', async () => {
    const els = pronta();
    guarda(i()); app.incAcertar(true);
    assert.notEqual(topo(els), '');
    servidor({ incidente: null, agora: Date.now() });
    await app.incLer();
    assert.equal(topo(els), '');
    assert.equal(app.localStorage.getItem('gi_incidente'), null);
  });

  test('sem rede, ou com a base em baixo, a app segue: sem faixa se não sabia de nada, com ela se já sabia', async () => {
    for (const falha of [null, 503]) {
      const els = pronta(); servidor(falha);
      await app.incLer();
      assert.equal(topo(els), '', 'sem saber de nada');
      guarda(i()); app.incAcertar(true); app.incLidoEm = 0;
      await app.incLer();
      assert.match(topo(els), /Google/, 'já sabia');
    }
  });

  test('uma resposta que não é a desta rota não apaga o que o aparelho já sabia', async () => {
    const els = pronta();
    guarda(i()); app.incAcertar(true); servidor({});
    await app.incLer();
    assert.match(topo(els), /Google/);
    assert.ok(app.incAtual());
  });

  test('à hora marcada sai sozinha, com a app aberta e sem pedir nada', () => {
    const els = pronta(), marcados = [], pedidos = servidor(null);
    app.setTimeout = (f, ms) => { marcados.push({ f, ms }); return marcados.length; };
    const fim = Date.now() + HORA;
    guarda(i({ ate: fim })); app.incAcertar(true);
    const t = marcados.find((m) => m.ms > HORA - 5000 && m.ms <= HORA + 50);
    assert.ok(t, 'o temporizador do fim: ' + marcados.map((m) => m.ms));
    app.Date = class extends Date { static now() { return fim; } };
    t.f();
    assert.equal(topo(els), '');
    assert.equal(pedidos.length, 0);
  });

  test('um incidente guardado que já passou da hora não aparece ao abrir a app', () => {
    const els = pronta();
    guarda(i({ ate: Date.now() - 1 })); app.incAcertar(true);
    assert.equal(topo(els), '');
    assert.equal(app.incidenteNoPedido(), '');
  });

  test('o que está estragado no aparelho não é um incidente, e a app segue', () => {
    const ate = Date.now() + HORA;
    for (const mau of ['{', 'null', '7', JSON.stringify({ texto: 'Sem id.', onde: 'toda', ate }), JSON.stringify({ id: 'i1', onde: 'toda', ate }), JSON.stringify({ id: 'i1', texto: 5, onde: 'toda', ate }), JSON.stringify({ id: 'i1', texto: '', onde: 'toda', ate })]) {
      const els = pronta();
      app.localStorage.setItem('gi_incidente', mau); app.incAcertar(true);
      assert.equal(app.incAtual(), null, mau);
      assert.equal(topo(els), '', mau);
    }
  });

  test('um aparelho com a hora errada acaba à hora do servidor; um desvio pequeno não conta', async () => {
    pronta();
    const agora = Date.now() - 3 * HORA;   // o aparelho está três horas adiantado
    servidor({ incidente: i({ ate: agora + HORA }), agora });
    await app.incLer();
    const ate = app.incAtual().ate;
    assert.ok(Math.abs(ate - (Date.now() + HORA)) < 5000, 'falta uma hora');
    const fim = Date.now() + HORA;
    servidor({ incidente: i({ ate: fim }), agora: Date.now() - 60000 });   // a resposta veio da cache
    await app.incLer();
    assert.equal(app.incAtual().ate, fim);
  });

  test('fechada, fica fechada até o texto mudar ou haver outro incidente', () => {
    const els = pronta();
    guarda(i()); app.incAcertar(true);
    app.CW.incidenteFechar();
    assert.equal(topo(els), '');
    guarda(i({ ate: Date.now() + 2 * HORA, onde: 'dashboard' })); app.incAcertar(true);
    assert.equal(topo(els), '', 'só a hora e o separador mudaram');
    guarda(i({ texto: 'Já voltou para alguns.' })); app.incAcertar(true);
    assert.match(topo(els), /Já voltou/);
    app.CW.incidenteFechar();
    guarda(i({ id: 'i2', texto: 'Já voltou para alguns.' })); app.incAcertar(true);
    assert.match(topo(els), /Já voltou/, 'outro incidente com o mesmo texto');
  });

  test('o de um separador só se vê nele e na Ajuda, que diz de onde é; na entrada, não', () => {
    const els = pronta('transactions');
    guarda(i({ onde: 'transactions' })); app.incAcertar(true);
    assert.match(topo(els), /Google/);
    assert.doesNotMatch(topo(els), /No separador/);
    assert.equal(els.entIncidente.innerHTML || '', '');
    app.tab = 'properties'; app.incAcertar(true);
    assert.equal(topo(els), '');
    app.tab = 'settings'; app.incAcertar(true);
    assert.equal(topo(els), '', 'nas Definições, fora da Ajuda');
    app.setPage = 'ajuda'; app.incAcertar(true);
    assert.match(topo(els), /No separador Movimentos\. Já se sabe/);
    app.tab = 'properties'; app.incAcertar(true);
    assert.equal(topo(els), '', 'noutro separador, mesmo que a última página das Definições tenha sido a Ajuda');
  });

  test('no pedido de ajuda aparece por cima do formulário, mesmo fechada no topo', () => {
    pronta();
    guarda(i({ onde: 'transactions' }));
    app.CW.incidenteFechar();
    let corpo = '';
    app.openModal = (t, b) => { corpo = b; return { el: null }; };
    app.capturasDaJanela = () => ({});
    app.CW.newTicket('problema');
    const faixa = corpo.indexOf('faixa-inc'), assunto = corpo.indexOf('id="tk_s"');
    assert.ok(faixa > -1 && faixa < assunto);
    assert.match(corpo, /No separador Movimentos\. Já se sabe e está a ser tratado\. Se é isto, não precisas de enviar um pedido\./);
    // desligado com o formulário aberto: sai dele
    const els = elementos(app);
    els.tkIncidente._inc = app.incidenteNoPedido(); els.tkIncidente.innerHTML = els.tkIncidente._inc;
    app.localStorage.removeItem('gi_incidente'); app.incAcertar();
    assert.equal(els.tkIncidente.innerHTML, '');
    app.CW.newTicket('problema');
    assert.doesNotMatch(corpo, /faixa-inc/);
  });

  test('só entra com a página parada: com o dedo em baixo, a rolar, a escrever, rolada ou com uma janela, espera', () => {
    const els = pronta();
    guarda(i());
    const casos = {
      'dedo em baixo': [() => { app.incDedo = true; }, () => { app.incDedo = false; }],
      'acabou de mexer': [() => { app.incMexeuEm = Date.now(); }, () => { app.incMexeuEm = 0; }],
      'página rolada': [() => { app.scrollY = 300; }, () => { app.scrollY = 0; }],
      'janela aberta': [() => { app.modalStack.push({}); }, () => { app.modalStack.length = 0; }],
      'a escrever': [() => { app.document.activeElement = { tagName: 'TEXTAREA' }; }, () => { app.document.activeElement = null; }],
    };
    for (const [nome, [poe, tira]] of Object.entries(casos)) {
      els.hdrIncidente._inc = ''; els.hdrIncidente.innerHTML = '';
      poe(); app.incAcertar();
      assert.equal(topo(els), '', nome);
      tira(); app.incAcertar();
      assert.match(topo(els), /Google/, nome + ', depois de parar');
    }
    // trocar de ecrã não espera
    els.hdrIncidente._inc = ''; els.hdrIncidente.innerHTML = '';
    app.incDedo = true; app.incAcertar(true);
    assert.match(topo(els), /Google/);
  });

  test('mudar de separador acerta a faixa logo; o vizinho que o carrossel pinta à parte não mexe nela', () => {
    const els = pronta(); servidor(null);
    guarda(i({ onde: 'transactions' }));
    app.incDedo = true; app.incLidoEm = Date.now();
    app.tab = 'transactions'; app.render();
    assert.match(topo(els), /Google/, 'com o dedo ainda em baixo');
    app._pintarAParte = true;
    try { app.tab = 'recurring'; app.render(); } finally { app._pintarAParte = false; }
    assert.match(topo(els), /Google/, 'o vizinho pintou-se, e o ecrã é o mesmo');
    app.render();
    assert.equal(topo(els), '', 'nos Planeados');
  });

  test('o que ficou à espera entra quando a pessoa larga, e uma página quieta não fica a perguntar', () => {
    const els = pronta(); let marcado = null;
    app.setTimeout = (f, ms) => { if (ms < 1000) marcado = f; return 1; };
    guarda(i());
    app.incMexeu({ type: 'pointerdown' }); app.incAcertar();
    app.incMexeu({ type: 'pointerup' });
    app.incMexeuEm = 0; marcado();
    assert.match(topo(els), /Google/);
    marcado = null; app.incMexeu({ type: 'scroll' });
    assert.equal(marcado, null, 'já entrou: um gesto não marca nada');
    app.incMexeuEm = 0; els.hdrIncidente._inc = ''; els.hdrIncidente.innerHTML = '';
    marcado = null; app.scrollY = 300; app.incAcertar();
    assert.equal(marcado, null, 'rolada e parada: espera pelo próximo gesto');
    app.incMexeu({ type: 'scroll' });
    assert.ok(marcado, 'o gesto volta a marcar');
  });

  test('a mesma faixa não se escreve outra vez: o leitor de ecrã não a repete', () => {
    const els = pronta();
    guarda(i()); app.incAcertar(true);
    els.hdrIncidente.innerHTML = 'intacta';
    app.incAcertar(true); app.incAcertar();
    assert.equal(topo(els), 'intacta');
  });

  test('não há um pedido por minuto: cinco minutos entre leituras, um ao entrar na Ajuda', async () => {
    pronta(); const pedidos = servidor({ incidente: null, agora: Date.now() });
    await app.incLer(app.INC.espaco); await app.incLer(app.INC.espaco);
    assert.equal(pedidos.length, 1);
    app.incLidoEm = Date.now() - 4 * 60000; await app.incLer(app.INC.espaco);
    assert.equal(pedidos.length, 1, 'aos quatro minutos');
    app.incLidoEm = Date.now() - 6 * 60000; await app.incLer(app.INC.espaco);
    assert.equal(pedidos.length, 2, 'aos seis');
    app.incLidoEm = Date.now() - 2 * 60000;
    app.tab = 'settings'; app.setPage = 'ajuda'; app.render();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(pedidos.filter((p) => p[0] === '/api/incidente').length, 3, 'ao entrar na Ajuda');
    app.incLidoEm = Date.now() - 2 * 60000; app.render();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(pedidos.filter((p) => p[0] === '/api/incidente').length, 3, 'redesenhar a Ajuda não pergunta');
  });

  test('a vista só de leitura da equipa não pergunta nem mostra', async () => {
    const els = pronta(), pedidos = servidor({ incidente: i(), agora: Date.now() });
    guarda(i()); app.CW_LEITURA = {};
    await app.incLer(); app.incAcertar(true);
    assert.equal(pedidos.length, 0);
    assert.equal(topo(els), '');
  });
});

describe('KAN-526: o back office e a app dizem o mesmo', () => {
  test('os sítios que se escolhem são os separadores da app, com o nome que ela lhes dá', () => {
    const app = carregarTudo();
    igual(app.TABS.map((t) => [t.id, t.label]), ONDE.slice(1));
    assert.equal(ONDE[0][0], 'toda');
  });

  test('o sítio da faixa está no index.html antes de haver faixa, abaixo do cabeçalho e anunciado sem roubar o foco', () => {
    const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
    assert.match(html, /<div id="hdrIncidente" role="status" aria-live="polite"><\/div>/);
    assert.ok(html.indexOf('id="hdrSync"') < html.indexOf('id="hdrIncidente"') && html.indexOf('id="hdrIncidente"') < html.indexOf('id="abasArea"'));
  });
});

/* ------------------------------ o back office ------------------------------ */

describe('KAN-526: o cartão e a janela na Operação', () => {
  /* O lado do browser do incidente, com as peças do guião a fingir.
     Recebe: d — a resposta do GET.
     Devolve: {ctx, els, forms, enviados}. */
  function guiao(d) {
    const els = {}, forms = [], enviados = [];
    const ctx = vm.createContext({
      ACOES: {}, Date, Promise, encodeURIComponent, document: {},
      el: (id) => els[id] || (els[id] = { innerHTML: '' }),
      esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => '&#' + m.charCodeAt(0) + ';'),
      dois: (n) => (n < 10 ? '0' : '') + n, data: (t) => 'D' + t, badge: (t, h) => '[' + h + ']', comAcao: (n) => ' data-acao="' + n + '"',
      pedir: async () => { if (d instanceof Error) throw d; return d; },
      enviar: async (r, c) => { enviados.push([r, c]); return { ok: true }; },
      formulario: (titulo, campos, fazer, o) => { forms.push({ titulo, campos, fazer, o }); }, avisar() {},
    });
    vm.runInContext(CLIENTE_INCIDENTE, ctx);
    return { ctx, els, forms, enviados };
  }
  const ondes = ONDE.map(([valor, rotulo]) => ({ valor, rotulo }));
  const ligado = { id: 'i1', texto: 'Um <b>aviso</b>.', onde: 'fisco', ate: 5, ligadoNome: 'Mestre', ligadoEm: 1, mudadoNome: 'Ana', mudadoEm: 2 };

  test('sem incidente não há cartão; com ele diz o texto, onde, até quando, quem ligou e quem mudou', async () => {
    const g = guiao({ incidente: null, ondes });
    await g.ctx.verIncidente();
    assert.equal(g.els.opIncidente.innerHTML, '');
    const h = g.ctx.incCartao({ incidente: ligado, ondes });
    assert.doesNotMatch(h, /<b>aviso/);
    for (const t of ['IRS · até D5', 'Ligado por Mestre a D1', 'mudado por Ana a D2', 'data-acao="abrirIncidente"', 'data-acao="desligarIncidente"']) assert.ok(h.includes(t), t);
    assert.doesNotMatch(g.ctx.incCartao({ incidente: { ...ligado, mudadoEm: 1 }, ondes }), /mudado por/);
  });

  test('uma leitura que falha diz-se no sítio, e não abre a janela', async () => {
    const g = guiao(new Error('Sem rede.'));
    await g.ctx.abrirIncidente();
    assert.match(g.els.opIncidente.innerHTML, /Não foi possível ler o incidente\. Sem rede\./);
    assert.equal(g.forms.length, 0);
  });

  test('a janela de ligar propõe quatro horas e manda a hora escolhida em ms', async () => {
    const g = guiao({ incidente: null, ondes, maxTexto: 140, maxMs: MAX_MS });
    await g.ctx.abrirIncidente();
    assert.equal(g.forms[0].titulo, 'Ligar um incidente');
    const v = new Date(g.els['campo-ate'].value).getTime();
    assert.ok(Math.abs(v - Date.now() - 4 * HORA) <= 60000);
    assert.ok(Math.abs(new Date(g.els['campo-ate'].max).getTime() - Date.now() - MAX_MS) <= 60000);
    await g.forms[0].fazer({ texto: 'X.', onde: 'toda', ate: '2027-01-02T10:30' });
    const [rota, c] = g.enviados[0];
    assert.equal(rota, ROTA);
    assert.deepEqual([c.acao, c.texto, c.onde, c.ate], ['ligar', 'X.', 'toda', new Date(2027, 0, 2, 10, 30).getTime()]);
  });

  test('a de mudar traz o que está ligado, e manda o id e a versão que tinha à vista', async () => {
    const g = guiao({ incidente: ligado, ondes, maxTexto: 140, maxMs: MAX_MS });
    const radios = ondes.map((o) => ({ value: o.valor, checked: o.valor === 'toda' }));
    g.els['campo-onde'] = { querySelectorAll: () => radios };
    await g.ctx.abrirIncidente();
    assert.equal(g.forms[0].titulo, 'Mudar o incidente');
    assert.equal(g.forms[0].campos[0].valor, ligado.texto);
    assert.deepEqual(radios.filter((r) => r.checked).map((r) => r.value), ['fisco']);
    await g.forms[0].fazer({ texto: 'X.', onde: 'fisco', ate: '2027-01-02T10:30' });
    assert.deepEqual([g.enviados[0][1].acao, g.enviados[0][1].id, g.enviados[0][1].mudadoEm], ['mudar', 'i1', 2]);
  });

  test('desligar pede confirmação e manda o id', async () => {
    const g = guiao({ incidente: ligado, ondes });
    await g.ctx.verIncidente(); g.ctx.ACOES.desligarIncidente();
    await g.forms[0].fazer({});
    assert.deepEqual({ ...g.enviados[0][1] }, { acao: 'desligar', id: 'i1' });
  });
});
