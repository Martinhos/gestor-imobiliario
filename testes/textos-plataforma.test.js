// O que a app diz quando a rede ou o servidor falham, e o que se toca em
// qualquer ecrã: as frases do api() (cloud/nucleo.js) e do 500 do worker
// (worker/src/index.js). A app carrega-se inteira, com o fetch trocado por um
// que responde o que cada teste manda; o worker corre com a base que rebenta.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import worker from '../worker/src/index.js';
import { carregarTudo, repor } from './arnes.js';
import { ambiente, conta } from './lib/api.js';

const invariantes = createRequire(import.meta.url)('./ui/invariantes.js');
const app = carregarTudo();
/* a folha de estilos, sem comentários e com \n (a árvore no Windows tem CRLF) */
const css = fs.readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
afterEach(() => repor(app));

/* Uma resposta de fetch. Recebe: status; corpo — um objeto (JSON), ou um texto
   que não é JSON (a página de erro da Cloudflare). Devolve: o que o fetch resolve. */
function resposta(status, corpo) {
  const t = typeof corpo === 'string' ? corpo : JSON.stringify(corpo === undefined ? {} : corpo);
  return { ok: status >= 200 && status < 300, status, headers: { get: () => null },
    json: async () => JSON.parse(t), text: async () => t };
}

/* A mensagem com que o api() rejeita um pedido.
   Recebe: responde — o fetch; sessao — verdadeiro com alguém dentro da app.
   Devolve: {msg, status}. */
async function erroDoApi(responde, sessao = true) {
  app.CW.user = sessao ? { id: 'EU', name: 'Eu', email: 'eu@x.pt' } : null;
  app.fetch = responde;
  try { await app.api('POST', '/api/connections', {}); } catch (e) { return { msg: e.message, status: e.status }; }
  return assert.fail('o pedido devia falhar');
}

/* A app com sessão e um movimento novo por enviar, um servidor que se troca a
   meio e a lista do que o núcleo mandou dizer: os selos e os avisos.
   Devolve: {app, esp} — esp.sync é o que o /api/sync responde às operações; esp.pedidos, as de cada envio. */
async function comUmaPorEnviar() {
  const app = carregarTudo();
  const estado = { me: { id: 'EU', name: 'Eu' }, servicos: { desligados: [] }, profiles: [], people: [], proposals: [],
    houses: [{ id: 'H1', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU'], collaborators: [], updatedAt: 1, data: { id: 'H1', name: 'T2 Lisboa', rooms: [] } }],
    records: [], userRecords: [{ kind: 'settings', id: 'main', updatedAt: 1, data: { catsV: 2, irsMapaV: 3 } }, { kind: 'profile', id: 'main', updatedAt: 1, data: { id: 'EU', name: 'Eu' } }], roles: [], collaborators: [], invites: [], shareLink: null, shareRequests: { incoming: [], outgoing: [] }, connections: [] };
  const aceita = (ops) => resposta(200, { results: ops.map(() => ({ ok: true })) });
  const esp = { sync: aceita, selos: [], avisos: [], pedidos: [] };
  app.fetch = async (url, o) => {
    if (url === '/api/state') return resposta(200, estado);
    if (url !== '/api/sync') return resposta(200, {});
    const ops = JSON.parse(o.body).ops;
    esp.pedidos.push(ops);
    return esp.sync(ops);
  };
  app.toast = (m) => { esp.avisos.push(String(m)); };
  app.setSyncBadge = (s, n) => { esp.selos.push(n ? s + ':' + n : s); };
  for (const f of ['render', 'buildNav', 'subirPendentes', 'scheduleReminders']) app[f] = () => {};
  app.setTimeout = () => 1;   // nada se envia sozinho: cada envio é o do teste
  app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@x.pt' };
  app.applyState(structuredClone(estado));
  await app.pushNow();
  app.db.transactions.push(app.normTx({ id: 'T9', propertyId: 'H1', label: 'Obras', amount: 1, kind: 'expense', date: '2026-02-01' }));
  esp.selos.length = 0; esp.avisos.length = 0; esp.pedidos.length = 0;
  esp.aceita = aceita;
  return { app, esp };
}

describe('KAN-333: o que o servidor não aceitou fica à vista até entrar', () => {
  const ultimo = (l) => l[l.length - 1];

  test('com o servidor em baixo (5xx) a faixa conta o que falta, e o aviso não manda repetir', async () => {
    const { app, esp } = await comUmaPorEnviar();
    esp.sync = () => resposta(500, { error: 'O servidor teve um problema.' });
    await app.pushNow();
    assert.equal(ultimo(esp.selos), 'recusa:1');
    assert.deepEqual(esp.avisos, ['O servidor não está a responder. O que mudaste fica guardado neste aparelho e envia-se sozinho.']);
    assert.ok(app.db.transactions.some((t) => t.id === 'T9'), 'o movimento fica no aparelho');
  });

  test('a leitura seguinte e uma nova falha não apagam a faixa; o envio aceite apaga-a', async () => {
    const { app, esp } = await comUmaPorEnviar();
    esp.sync = () => resposta(503, 'em baixo');
    await app.pushNow();
    esp.selos.length = 0;
    await app.pullNow(true);
    await app.pushNow();
    assert.deepEqual([...new Set(esp.selos)], ['recusa:1'], 'sem piscar entre ciclos');
    assert.equal(esp.avisos.length, 1, 'o mesmo aviso não se repete a cada ciclo');
    esp.sync = esp.aceita;
    await app.pushNow();
    assert.equal(ultimo(esp.selos), 'ok');
    assert.deepEqual(ultimo(esp.pedidos).map((o) => o.id), ['T9'], 'subiu o mesmo registo, uma vez');
  });

  test('uma operação recusada com 500 dentro de um envio aceite também se vê', async () => {
    const { app, esp } = await comUmaPorEnviar();
    esp.sync = (ops) => resposta(200, { results: ops.map(() => ({ ok: false, status: 500 })) });
    await app.pushNow();
    assert.equal(ultimo(esp.selos), 'recusa:1');
  });

  test('desfazer o que faltava enviar também tira a faixa', async () => {
    const { app, esp } = await comUmaPorEnviar();
    esp.sync = () => resposta(500, {});
    await app.pushNow();
    app.db.transactions = app.db.transactions.filter((t) => t.id !== 'T9');
    await app.pushNow();
    assert.equal(ultimo(esp.selos), 'ok');
  });

  test('uma recusa que não passa sozinha não promete que segue', async () => {
    const { app, esp } = await comUmaPorEnviar();
    esp.sync = () => resposta(413, { error: 'O envio é grande demais.' });
    await app.pushNow();
    assert.equal(ultimo(esp.selos), 'pend:1');
    assert.deepEqual(esp.avisos, ['O envio é grande demais.']);
  });

  test('o 422 continua a mostrar a frase do servidor e a largar a alteração', async () => {
    const { app, esp } = await comUmaPorEnviar();
    esp.sync = (ops) => resposta(200, { results: ops.map(() => ({ ok: false, status: 422, error: 'O movimento é de antes da compra do imóvel.' })) });
    await app.pushNow();
    assert.equal(ultimo(esp.selos), 'ok');
    assert.deepEqual(esp.avisos, ['O movimento é de antes da compra do imóvel. Não foi guardado.']);
    assert.ok(!app.db.transactions.some((t) => t.id === 'T9'));
  });
});

describe('KAN-415: a gaveta fechada do telemóvel sai do teclado e do leitor de ecrã', () => {
  // o que se foca de facto mede-se no browser (testes/ui/invariantes.js); aqui, as regras de que isso depende
  test('abaixo dos 900px fica escondida, aparece ao abrir, e nada lá dentro fura o escondido', () => {
    const i = css.lastIndexOf('@media(max-width:900px){', css.indexOf('aside{position:fixed')), bloco = css.slice(i, css.indexOf('\n}', i));
    assert.ok(i > -1, 'controlo: a media query da gaveta');
    assert.match(bloco, /\n  aside\{[^}]*visibility:hidden;[^}]*visibility 0s var\(--medio\)\}/, 'só no fim da saída');
    assert.match(bloco, /body\.open aside\{[^}]*visibility:visible;[^}]*visibility 0s\}/, 'logo no início da entrada');
    assert.doesNotMatch(css, /\.navsec-itens\{[^}]*visibility:visible/);
    assert.doesNotMatch(css.slice(0, i), /(^|\n)aside\{[^}]*visibility/, 'no computador é uma coluna, sempre à vista');
  });

  test('fechar devolve ao «Menu» o foco que estava na gaveta, e não mexe no que está fora dela', () => {
    const body = app.document.body, antes = body.classList, cls = new Set(['open']);
    const focos = [], burger = { setAttribute() {}, focus() { focos.push('menu'); } };
    body.classList = { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle() {} };
    app.document.querySelector = (s) => (s === '.burger' ? burger : null);
    try {
      app.document.activeElement = { closest: (s) => (s === 'aside' ? {} : null) };
      app.closeDrawer();
      assert.deepEqual(focos, ['menu']);
      cls.add('open');
      app.document.activeElement = { closest: () => null };
      app.closeDrawer();
      assert.deepEqual(focos, ['menu'], 'o foco de fora fica onde está');
    } finally { body.classList = antes; delete app.document.activeElement; }
  });
});

describe('KAN-337: os avisos com o nome de um registo ou de um serviço servem a qualquer género', () => {
  // o que o servidor responde a cada operação, e o aviso que sai do envio
  async function avisoDe(mexe, r) {
    const { app, esp } = await comUmaPorEnviar();
    app.db.transactions = app.db.transactions.filter((t) => t.id !== 'T9');
    mexe(app.db, app);
    esp.sync = (ops) => resposta(200, { results: ops.map(() => r) });
    await app.pushNow();
    return esp.avisos;
  }
  const SEM_PERMISSAO = { ok: false, status: 403, error: 'Sem acesso a esta casa.' };
  const DESLIGADO = (s, n) => ({ ok: false, status: 403, servico: s, error: 'O serviço ' + n + ' está desligado nesta conta.' });

  test('sem permissão: o nome vai entre aspas, e sem nome diz-se o que era', async () => {
    const tx = (label) => (db, app) => { db.transactions.push(app.normTx({ id: 'T1', propertyId: 'H1', label, amount: 1, kind: 'income', date: '2026-03-01' })); };
    assert.deepEqual(await avisoDe(tx('Renda de março'), SEM_PERMISSAO), ['Não foi possível guardar «Renda de março»: sem permissão neste imóvel.']);
    const visita = (db, app) => { db.visits.push(app.normVisit({ id: 'V1', propertyId: 'H1', date: '2026-03-01' })); };
    assert.deepEqual(await avisoDe(visita, SEM_PERMISSAO), ['Não foi possível guardar a visita: sem permissão neste imóvel.']);
  });

  test('um serviço desligado: guardar e apagar', async () => {
    const visita = (db, app) => { db.visits.push(app.normVisit({ id: 'V1', propertyId: 'H1', date: '2026-03-01' })); };
    assert.deepEqual(await avisoDe(visita, DESLIGADO('visits', 'Visitas')), ['Não foi possível guardar a visita: o serviço Visitas está desligado nesta conta.']);
    const { app, esp } = await comUmaPorEnviar();
    await app.pushNow();
    app.db.transactions = app.db.transactions.filter((t) => t.id !== 'T9');
    esp.sync = (ops) => resposta(200, { results: ops.map(() => DESLIGADO('transactions', 'Movimentos')) });
    await app.pushNow();
    assert.deepEqual(esp.avisos, ['Não foi possível apagar o movimento: o serviço Movimentos está desligado nesta conta.']);
  });

  test('os ecrãs dizem «O serviço …» e «O separador …», em qualquer um deles', () => {
    app.console = { ...console, error() {} };
    assert.match(app.servicoDesligadoHtml('projections'), /<b>O serviço Projeções está desligado nesta conta<\/b>/);
    assert.match(app.vistaNaoCarregouHtml('transactions'), /<b>O separador Movimentos não carregou<\/b>/);
  });
});

describe('KAN-402: um anexo recusado diz a razão, e só promete seguir quando segue', () => {
  const SEM_ESPACO = 'Sem espaço para este anexo: cada conta tem 500 MB e sobram 2 MB. Apaga anexos de que já não precisas.';
  /* Manda anexos ao servidor e devolve os avisos.
     Recebe: responde — a resposta de cada PUT; nomes — os ficheiros, um a um. Devolve: {avisos, app}. */
  async function envia(responde, nomes) {
    const app = carregarTudo(), avisos = [];
    app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@x.pt' };
    app.toast = (m) => { avisos.push(String(m)); };
    app.fetch = async () => responde();
    for (const n of nomes) { app.subirAnexo('id_' + n, { type: 'application/pdf', name: n }); await new Promise((r) => setTimeout(r, 5)); }
    return { avisos, app };
  }

  test('sem espaço na conta, mostra a frase do servidor com o nome do ficheiro', async () => {
    const { avisos } = await envia(() => resposta(413, { error: SEM_ESPACO }), ['contrato.pdf']);
    assert.deepEqual(avisos, ['O anexo «contrato.pdf» ficou só neste aparelho. ' + SEM_ESPACO]);
  });

  test('sem permissão no imóvel, também', async () => {
    const { avisos } = await envia(() => resposta(403, { error: 'Sem permissão para adicionar fotos e documentos neste imóvel.' }), ['foto.jpg']);
    assert.deepEqual(avisos, ['O anexo «foto.jpg» ficou só neste aparelho. Sem permissão para adicionar fotos e documentos neste imóvel.']);
  });

  test('o que passa sozinho (429, 5xx) diz que segue, uma vez por sessão, e não cala a recusa definitiva que venha depois', async () => {
    for (const status of [429, 500, 503]) {
      let r = () => resposta(status, status === 503 ? 'em baixo' : { error: 'x' });
      const { avisos, app } = await envia(() => r(), ['a.pdf', 'b.pdf']);
      assert.deepEqual(avisos, ['O anexo «a.pdf» ainda não foi enviado. Fica guardado neste aparelho e segue sozinho mais tarde.']);
      r = () => resposta(413, { error: SEM_ESPACO });
      app.subirAnexo('id_c.pdf', { type: 'application/pdf', name: 'c.pdf' });
      await new Promise((ok) => setTimeout(ok, 5));
      assert.equal(avisos[1], 'O anexo «c.pdf» ficou só neste aparelho. ' + SEM_ESPACO);
    }
  });

  test('várias fotos da mesma leva dão um aviso; o mesmo anexo não se repete', async () => {
    const { avisos } = await envia(() => resposta(413, { error: SEM_ESPACO }), ['1.jpg', '2.jpg', '1.jpg']);
    assert.equal(avisos.length, 1);
  });

  test('sem rede continua calado, e o anexo aceite não dá aviso', async () => {
    assert.deepEqual((await envia(() => { throw new TypeError('Failed to fetch'); }, ['a.pdf'])).avisos, []);
    assert.deepEqual((await envia(() => resposta(200, { ok: true }), ['a.pdf'])).avisos, []);
  });
});

describe('KAN-403: sem rede ou com o servidor em baixo, a frase é nossa e diz o que fazer', () => {
  const semRede = 'Sem ligação ao servidor. Tenta daqui a pouco.';
  const HTML = '<html><body>502 Bad Gateway</body></html>';

  test('sem rede, no Chrome e no Safari, a mensagem é em português e continua sem .status', async () => {
    for (const doBrowser of ['Failed to fetch', 'Load failed']) {
      const r = await erroDoApi(() => Promise.reject(new TypeError(doBrowser)));
      assert.deepEqual(r, { msg: semRede, status: undefined });
    }
  });

  test('uma página de erro sem JSON não mostra o número; o .status fica para quem decide por ele', async () => {
    const r = await erroDoApi(async () => resposta(502, HTML));
    assert.equal(r.msg, 'O servidor não está a responder. Tenta daqui a pouco. Se continuar, conta-nos em «Ajuda e sugestões».');
    assert.equal(r.status, 502);
  });

  test('no ecrã de entrada não se manda para uma Ajuda a que não se chega', async () => {
    assert.equal((await erroDoApi(async () => resposta(503, HTML), false)).msg, 'O servidor não está a responder. Tenta daqui a pouco.');
  });

  test('a frase do servidor, quando a há, continua a passar tal e qual', async () => {
    const r = await erroDoApi(async () => resposta(409, { error: 'Já estão ligados.' }));
    assert.deepEqual(r, { msg: 'Já estão ligados.', status: 409 });
  });

  test('sem resposta a tempo também diz o que fazer', async () => {
    await assert.rejects(app.comTempoLimite(new Promise(() => {}), 1, null, 'GET /x'),
      (e) => e.message === 'O servidor não respondeu a tempo. Tenta daqui a pouco.' && e.semResposta === true);
  });

  test('o 500 do worker diz o que fazer, e só aponta a Ajuda a quem já está dentro', async () => {
    const env = ambiente({ ENV_NAME: undefined }), eu = await conta(env, 'Ana');
    env.DB = { prepare() { throw new Error('a base caiu'); }, batch() { throw new Error('a base caiu'); } };
    const falha = async (caminho) => {
      const r = await worker.fetch(new Request('https://app.x.pt' + caminho, { method: 'POST', body: '{"email":"a@x.pt","password":"x"}',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + eu.token } }), env, { waitUntil(p) { Promise.resolve(p).catch(() => {}); } });
      return { status: r.status, erro: (await r.json()).error };
    };
    assert.deepEqual(await falha('/api/sync'), { status: 500, erro: 'O servidor teve um problema. Tenta daqui a pouco. Se continuar, conta-nos em «Ajuda e sugestões».' });
    assert.deepEqual(await falha('/api/auth/login'), { status: 500, erro: 'O servidor teve um problema. Tenta daqui a pouco.' });
  });
});

describe('KAN-385: o «↑» não fica por cima do último botão da página', () => {
  const px = (re) => Number((re.exec(css) || assert.fail('falta a regra: ' + re))[1]);
  const reserva = () => px(/\n#view::after\{content:"";display:block;height:(\d+)px\}/), alto = () => px(/\n\.totop\{[^}]*height:(\d+)px/);

  for (const [modo, fundo, circulo] of [
    ['no telemóvel', /\n  \.wrap\{padding-bottom:calc\((\d+)px \+ var\(--inset-bottom\)\)\}/, /\n  body \.totop\{bottom:calc\((\d+)px/],
    ['no telemóvel, a selecionar movimentos', /body\.sel-mov \.wrap\{padding-bottom:calc\((\d+)px/, /@media\(max-width:900px\)\{body\.sel-mov \.totop\{bottom:calc\((\d+)px/],
    ['a selecionar nas outras listas', /body\.sel-on \.wrap\{padding-bottom:calc\((\d+)px/, /\n  body \.totop\{bottom:calc\((\d+)px/],
    ['no computador', /\n\.wrap\{padding:24px [^;]*? calc\((\d+)px \+ var\(--inset-bottom\)\)/, /\n\.totop\{[^}]*bottom:calc\((\d+)px/],
    ['no computador, a selecionar movimentos', /body\.sel-mov \.wrap\{padding-bottom:calc\((\d+)px/, /@media\(min-width:901px\)\{body\.sel-mov \.totop\{bottom:calc\((\d+)px/],
  ]) test(modo + ', o conteúdo acaba acima do círculo', () => {
    const cimaDoCirculo = px(circulo) + alto(), fimDoConteudo = px(fundo) + reserva();
    assert.ok(fimDoConteudo >= cimaDoCirculo + 8, 'o conteúdo acaba a ' + fimDoConteudo + 'px do fundo e o círculo chega aos ' + cimaDoCirculo);
  });

  test('com um aviso no fundo do ecrã, o círculo sai da frente dele', () => {
    assert.match(css, /\nbody:has\(#toast\.on\) \.totop\{opacity:0;visibility:hidden\}/);
  });
});

describe('KAN-331: no dedo, os chips e as abas das áreas têm 44px', () => {
  /* A última altura mínima que a folha dá a um seletor num ecrã de dedo: a de
     fora das @media e, por cima, a do pointer:coarse. Recebe: s — o seletor
     tal como está escrito. Devolve: o número de px. */
  const noDedo = (s) => {
    const alvo = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = [...css.matchAll(new RegExp('(?:^|\\n|\\{)' + alvo + '\\{[^}]*?min-height:(\\d+)px', 'g'))];
    return Number(m[m.length - 1][1]);
  };

  test('os chips, as abas e os segmentados, e o «+ Adicionar» dos membros de um grupo', () => {
    assert.equal(noDedo('.chip'), 44);
    assert.equal(noDedo('.segm>button,.segm>a'), 44);
    assert.equal(noDedo('#g_membros .tagadd'), 44);
    assert.match(css, /\n\.chip\{[^}]*min-height:36px/, 'com o rato fica o tamanho compacto');
    assert.match(css, /\n\.segm>button,\.segm>a\{[^}]*min-height:38px/);
  });

  test('o «Limpar» da fila dos filtros fica da altura dos vizinhos, e alarga o toque como eles', () => {
    assert.match(css, /@media\(pointer:coarse\)\{\.mov-chips>\.chip\.limpar\{position:relative;min-height:36px\}\.mov-chips>\.chip\.limpar::after\{content:"";position:absolute;inset:-5px 0\}\}/);
    assert.match(css, /\n\.mov-chip\{[^}]*min-height:36px/);
  });

  /* A regra do percurso numa página que só tem abas. Recebe: alto — a altura
     delas; dedo — se o ecrã é de toque. Devolve: as regras que falharam. */
  const percurso = (alto, dedo) => {
    const aba = { offsetParent: {}, offsetHeight: alto, offsetWidth: 90, textContent: 'Imóveis' };
    const nada = { position: 'static', transform: 'none', filter: 'none', display: 'block', visibility: 'visible' };
    const pagina = {
      document: { documentElement: { scrollWidth: 384, clientWidth: 384, classList: { contains: () => false } },
        querySelectorAll: (s) => (s === '.segm>a, .segm>button' ? [aba] : []), querySelector: () => null, getElementById: () => null },
      innerWidth: 384, innerHeight: 785, matchMedia: (q) => ({ matches: dedo && /coarse/.test(q) }), getComputedStyle: () => nada,
    };
    return [...vm.runInNewContext(invariantes.fonte(), pagina).falhas].map((f) => f.regra);
  };

  test('o percurso do browser falha quando uma aba fica baixa, e só no dedo', () => {
    assert.deepEqual(percurso(38, true), ['as abas e os segmentados com 44px no ecra de dedo']);
    assert.deepEqual(percurso(44, true), []);
    assert.deepEqual(percurso(38, false), []);
  });
});

describe('KAN-314: o botão do cabeçalho dos Planeados diz o que cria', () => {
  test('é o nome que o + dá ao mesmo registo, com «Novo» à frente, como nos outros separadores', () => {
    assert.equal(app.acaoDoSeparador('recurring'), 'planeado');
    assert.equal(app.ROTULO_ACAO.planeado, 'Novo movimento recorrente');
    for (const r of Object.values(app.ROTULO_ACAO)) assert.match(r, /^(Novo|Nova|Marcar) \S+/, 'um botão não fica com um adjetivo sozinho');
    assert.ok(!Object.values(app.ROTULO_ACAO).includes('Novo recorrente'));
  });
});

describe('KAN-335: o que a APK diz por si está escrito em português', () => {
  const java = (f) => fs.readFileSync(new URL('../android/app/src/main/java/pt/gestorimobiliario/app/' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const MAIN = java('MainActivity.java'), LEMBRETES = java('Reminders.java');
  /* as frases dos avisos nativos: as do toast() do Java e a do Android.toast() que a APK injeta na página */
  const frases = [...MAIN.matchAll(/\btoast\((["'])(.*?)\1(\)| \+)/g)].map((m) => ({ f: m[2], junta: m[3] !== ')' }));

  test('os avisos têm acentos e nenhum junta a mensagem técnica da falha', () => {
    assert.ok(frases.length >= 12, 'controlo: ' + frases.length);
    for (const { f, junta } of frases) {
      assert.doesNotMatch(f, /\b(Nao|nao|possivel|disponivel|Conteudo|invalido|ha|versao)\b/, f);
      assert.equal(junta, false, 'a frase acaba nela: ' + f);
      assert.match(f, /\.$/, f);
    }
    assert.doesNotMatch(MAIN, /toast\([^;]*getMessage\(\)/);
  });

  test('quando um ficheiro falha, a frase diz o que fazer', () => {
    const falhas = frases.map((x) => x.f).filter((f) => /^Não foi possível .*ficheiro/.test(f));
    assert.ok(falhas.length >= 5, falhas.join(' | '));
    for (const f of falhas) assert.match(f, /\. Tenta outra vez( ou escolhe outr[oa]( pasta)?)?\.$/, f);
  });

  test('o canal dos avisos: a descrição com acentos, que chega também a quem já o tem, e o nome da casa', () => {
    assert.match(LEMBRETES, /setDescription\("Avisos quando um movimento recorrente fica por confirmar ou em atraso\."\)/);
    assert.match(LEMBRETES, /optString\("title", "Rendorium"\)/);
    assert.doesNotMatch(LEMBRETES, /getNotificationChannel\(/, 'criar de novo com o mesmo id só atualiza o nome e a descrição');
    assert.match(LEMBRETES, /static final String CHANNEL = "lembretes";/, 'o id não muda: num canal novo perdia-se o que a pessoa escolheu');
  });
});

describe('KAN-414: com o estado a caminho, um aparelho vazio espera em vez de se dizer sem nada', () => {
  /* A app a abrir com sessão, com um relógio à mão e a leitura do estado presa.
     Recebe: casas — os imóveis já guardados no aparelho.
     Devolve: {app, passa, responde, falha, espera} — passa(ms) avança o relógio e
     deixa correr as promessas; responde() e falha() soltam a leitura do estado;
     espera() diz se a app ainda espera pelo servidor. */
  function aAbrir(casas = []) {
    const app = carregarTudo(), relogio = { agora: 0, id: 0, fila: new Map() };
    app.setTimeout = (fn, ms) => { relogio.fila.set(++relogio.id, { fn, em: relogio.agora + (ms || 0) }); return relogio.id; };
    app.clearTimeout = (id) => { relogio.fila.delete(id); }; app.setInterval = () => 0;   // o ciclo dos 30 s prendia o processo
    let solta;
    app.fetch = (url) => (url === '/api/state' ? new Promise((ok, nao) => { solta = { ok, nao }; }) : Promise.resolve(resposta(200, {})));
    app.CW.user = { id: 'EU', name: 'Eu' }; app.CW._pulled = 0; app.CW._esperaFim = 0;
    for (const k of ['properties', 'transactions', 'contracts', 'tenants', 'owners', 'visits']) app.db[k] = [];
    app.db.properties = casas;
    const corre = () => new Promise((r) => { setImmediate(r); });
    const passa = async (ms) => {
      relogio.agora += ms;
      for (const [id, t] of [...relogio.fila]) if (t.em <= relogio.agora && relogio.fila.delete(id)) t.fn();
      await corre();
    };
    const vazio = { me: { id: 'EU', name: 'Eu' }, houses: [], records: [], userRecords: [], profiles: [], people: [], proposals: [] };
    return { app, passa, espera: () => !app.sabemosOEstado(), falha: async () => { solta.nao(new Error('caiu')); await corre(); await corre(); },
      responde: async () => { solta.ok(resposta(200, vazio)); await corre(); await corre(); } };
  }

  test('com rede lenta, o painel fica até o servidor responder', async () => {
    const x = aAbrir();
    x.app.armarEspera(); x.app.startSync();
    await x.passa(7000);
    assert.match(x.app.esperaDoServidor(), /À espera do servidor/, 'aos 7 s o pedido ainda está a caminho');
    await x.passa(20000);
    assert.equal(x.espera(), true, 'e aos 27 s também');
    await x.responde();
    assert.equal(x.espera(), false);
    assert.equal(x.app.CW._pulled, 1);
  });

  test('quem entra num aparelho novo (entrada.js:finishLogin) também espera, para lá dos seis segundos', async () => {
    const x = aAbrir();
    for (const f of ['render', 'buildNav', 'hideAuth', 'showLegalGate', 'showTermsGate', 'pintarEmailPorConfirmar']) x.app[f] = () => {};
    x.app.finishLogin({ id: 'EU', name: 'Eu', email: 'eu@x.pt' });
    await x.passa(0);
    await x.passa(9000);
    assert.equal(x.espera(), true, 'com o estado a demorar nove segundos, a conta não se dá por vazia');
    await x.responde();
    assert.equal(x.espera(), false);
  });

  test('uma leitura que não responde acaba no tempo do pedido, e uma que falha acaba logo', async () => {
    const a = aAbrir(); a.app.armarEspera(); a.app.startSync();
    await a.passa(44000);
    assert.equal(a.espera(), true);
    await a.passa(1000); await a.passa(0);
    assert.equal(a.espera(), false, 'aos 45 s, o tempo do próprio pedido');
    const b = aAbrir(); b.app.armarEspera(); b.app.startSync();
    await b.passa(7000); await b.falha();
    assert.equal(b.espera(), false);
    assert.equal(b.app.CW._pulled, 0, 'o servidor não falou');
  });

  test('sem pedido no ar, valem os seis segundos; e a falha sem rede acaba antes deles', async () => {
    const a = aAbrir(); a.app.armarEspera();
    await a.passa(5900); assert.equal(a.espera(), true);
    await a.passa(200); assert.equal(a.espera(), false);
    const b = aAbrir(); b.app.armarEspera(); b.app.startSync(); await b.falha();
    assert.equal(b.espera(), false, 'sem rede o pedido falha logo');
  });

  test('quem já tem dados no aparelho não nota diferença: aos seis segundos a app fala', async () => {
    const x = aAbrir([{ id: 'P1', name: 'T2 Lisboa' }]); x.app.armarEspera(); x.app.startSync();
    await x.passa(5900); assert.equal(x.espera(), true);
    await x.passa(200); assert.equal(x.espera(), false, 'com o pedido ainda a caminho');
  });

  test('uma leitura que respondeu e ainda não foi aplicada (falta o /api/me) continua a caminho', async () => {
    const x = aAbrir(); x.app.armarEspera();
    const pedido = x.app.pedirEstado(false); await x.responde(); await x.passa(7000);
    assert.equal(x.espera(), true, 'os dados já cá estão, falta aplicá-los');
    x.app.startSync(pedido); await x.passa(0);
    assert.equal(x.espera(), false);
  });
});

describe('KAN-413: na APK, a letra segue a do telemóvel, até 130%', () => {
  const java = fs.readFileSync(new URL('../android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const corpo = (assinatura) => { const i = java.indexOf(assinatura); assert.ok(i > -1, assinatura); return java.slice(i, java.indexOf('\n    }\n', i)); };

  test('a percentagem é a escala do sistema, entre 100 e 130', () => {
    const conta = /return (Math\.max\([^;]+)/.exec(corpo('static int zoomDaLetra(float escala)'))[1];
    const zoom = new Function('escala', 'return ' + conta);
    assert.deepEqual([0.85, 1, 1.15, 1.3, 1.5, 2].map((e) => zoom(e)), [100, 100, 115, 130, 130, 130]);
  });

  test('lê-se ao abrir, ao voltar à app e quando a letra muda com ela à frente', () => {
    assert.match(corpo('private void letraDoSistema()'), /setTextZoom\(zoomDaLetra\(getResources\(\)\.getConfiguration\(\)\.fontScale\)\)/);
    assert.match(corpo('protected void onResume()'), /letraDoSistema\(\);/);
    assert.match(corpo('public void onConfigurationChanged(Configuration nova)'), /letraDoSistema\(\);/);
    assert.equal(java.split('.setTextZoom(').length, 2, 'nenhum outro sítio a fixa');
    assert.match(java, /\nimport android\.content\.res\.Configuration;/);
    const xml = fs.readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
    assert.match(xml, /android:configChanges="[^"]*\bfontScale\b/, 'mudar a letra não recarrega a página');
  });

  test('a pinça e o zoom ao tocar num campo continuam desligados', () => {
    assert.match(java, /s\.setSupportZoom\(false\);\n\s+s\.setBuiltInZoomControls\(false\);/);
  });
});

describe('KAN-413: com a letra a 130%, o que ia justo passa para outra linha em vez de se cortar', () => {
  test('as escolhas do movimento, do contrato e do tema, e os separadores de Pessoas e de Grupos', () => {
    assert.match(css, /\n\.mov-tipo-segm,\.ct-at-segm,\.def-tema \.segm,\.abas-pessoas,\.def-abas\{flex-wrap:wrap\}/);
    assert.match(css, /\n\.mov-tipo-segm>button,\.ct-at-segm>button,\.def-tema \.segm>button,\.abas-pessoas>a,\.def-abas>button\{min-width:min-content\}/, 'nenhuma mais estreita do que o seu texto');
  });

  test('a data ao lado do imóvel e os totais da Visão geral medem-se em ch, que cresce com a letra', () => {
    assert.match(css, /\n\.vg-atencao-linhas \.txt>\*\{[^}]*-webkit-line-clamp:2/, 'o total em atraso parte em duas linhas');
    assert.match(css, /\n\.modal\.rst-pergunta \.sheet \.head h2\{-webkit-line-clamp:4/, 'o título da pergunta lê-se inteiro');
    assert.match(css, /\n\.mov-par\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,13ch\),1fr\)\)/);
    assert.match(css, /@container vista \(max-width:559px\)\{\.cw-dash \.grid\{grid-template-columns:repeat\(auto-fit,minmax\(max\(34%,13\.9ch\),1fr\)\)/);
    assert.match(css, /\n\.chartcab\.so\{grid-template-columns:minmax\(0,1fr\) auto\}/, 'sem legenda, a leitura do gráfico tem a largura que precisar');
  });

  test('no cartão de um imóvel o selo desce antes de cortar o nome, e nenhum número se corta', () => {
    assert.match(css, /\n\.card \.imv-topo\{flex-wrap:wrap\}/);
    assert.match(css, /\n\.imv-nums\{display:flex;flex-wrap:wrap;/);
    assert.match(css, /\n\.imv-kv\{display:flex;flex:1 1 0;flex-direction:column;min-width:min-content\}/);
    assert.match(css, /\n\.imv-morada\{width:0;min-width:100%;/, 'uma morada comprida não desce o selo');
  });
});
