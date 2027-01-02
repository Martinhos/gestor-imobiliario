// A cópia dos dados com as fotografias e os documentos (KAN-603):
// web/app/copias-anexos.js monta e lê o .zip, web/cloud/anexos.js vai buscar os
// anexos que faltam no aparelho e envia os que voltam. O zip abre-se aqui com um
// programa de fora (o tar do Windows, o unzip no Linux), e os bytes comparam-se.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { carregarTudo, limpar, repor } from './arnes.js';

const app = carregarTudo();
app.__ctx.AbortController = AbortController;
app.__ctx.FileReader = class {
  readAsDataURL(b) { b.arrayBuffer().then((x) => { this.result = 'data:x/y;base64,' + Buffer.from(x).toString('base64'); this.onload(); }); }
};
afterEach(() => repor(app));

// bytes que não são texto: todos os valores, a começar num diferente para cada anexo
const bytes = (n, semente) => Uint8Array.from({ length: n }, (_, i) => (i * 7 + semente) & 255);
const foto = (id, name, size) => ({ id, name, type: 'image/jpeg', size: size || 10, added: '2026-12-01' });
const voltas = async (n) => { for (let i = 0; i < (n || 60); i++) await new Promise((r) => setImmediate(r)); };

let aparelho, servidor, rede, pedidos, janelas, avisos, entregues, aberta;
/* A app com um aparelho, um servidor e uma janela de faz-de-conta: aparelho e
   servidor são Maps de id → Blob; janelas guarda o que cada janela mostrou. */
beforeEach(() => {
  limpar(app);
  aparelho = new Map(); servidor = new Map(); rede = true; pedidos = []; janelas = []; avisos = []; entregues = []; aberta = null;
  app.CW.user = { id: 'EU', token: 't' };
  app._idbGet = async (id) => aparelho.get(id);
  app._idbPut = async (id, b) => { aparelho.set(id, b); };
  app.fetch = async (url, o) => {
    pedidos.push(((o && o.method) || 'GET') + ' ' + url);
    if (!rede) throw new TypeError('Failed to fetch');
    if (o && o.signal && o.signal.aborted) throw new Error('AbortError');
    const b = servidor.get(decodeURIComponent(url.split('/').pop()));
    return b === 'erro' ? { ok: false, status: 503 } : b ? { ok: true, status: 200, blob: async () => b } : { ok: false, status: 404 };
  };
  app.pushNow = () => { pedidos.push('pushNow'); return Promise.resolve(); };
  app.render = () => {}; app.buildNav = () => {}; app.save = () => {};
  const el = { classList: { add() {} }, querySelector: () => null, querySelectorAll: () => [] };
  app.openModal = (t, b, f) => { aberta = { el, title: t }; app.modalStack.push(aberta); janelas.push({ t, b, f }); return aberta; };
  app.fillModal = (_el, t, b, f) => { janelas.push({ t, b, f }); };
  app.closeModal = () => { const L = app.modalStack.pop(); if (L && L.aoFechar) L.aoFechar(''); };
  app.closeAllModals = () => { while (app.modalStack.length) app.closeModal(); };
  app.toast = (m) => avisos.push(m);
  app.avisoComAjuda = (m) => avisos.push(m);
  app.descarregarBlob = (b, nome) => entregues.push({ b, nome });
  app.document.getElementById = () => null;
  app.regrasDaReposicao = () => null;
});
afterEach(() => { app.modalStack.length = 0; delete app.__ctx.Android; });

const ultima = () => janelas[janelas.length - 1];
/* Uma conta com dois imóveis, e anexos em cada sítio onde a app os tem. */
function contaComAnexos() {
  const d = app.db;
  d.properties = [
    { id: 'h1', name: 'Rua da Prata 10/2.º', photos: [foto('f1', 'sala.jpg', 3000), foto('f2', 'Sala.jpg', 10)], loans: [{ files: [{ id: 'f3', name: 'escritura.pdf', type: 'application/pdf', size: 20 }] }] },
    { id: 'h2', name: 'Rua da Prata 10-2.º', photos: [], loans: [] }];
  d.contracts = [{ id: 'c1', propertyId: 'h2', tenantIds: ['t1'], files: [{ id: 'f4', name: 'contrato.pdf', type: 'application/pdf', size: 30 }] }];
  d.transactions = [{ id: 'x1', propertyId: 'h1', kind: 'expense', amount: 5, date: '2026-12-01', files: [foto('f5', 'fatura.jpg')] },
    { id: 'x2', propertyId: 'h2', kind: 'expense', amount: 5, date: '2026-12-01', files: [foto('f5', 'fatura.jpg')] }];
  d.tenants = [{ id: 't1', name: 'Rui', files: [foto('f6', 'cc.jpg')] }];
  d.owners = [{ id: 'EU', name: 'Ana', files: [foto('f7', 'procuração.jpg')] }];
  ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7'].forEach((id, i) => aparelho.set(id, new Blob([bytes(id === 'f1' ? 3000 : 10 + i, i)])));
}
// guarda a cópia com tudo, pelo caminho do botão, e devolve o ficheiro que saiu
async function guardar() {
  app.exportarSoMeu(app.guardarCopia);
  await app.copiaGuardar();
  return entregues.length ? entregues[entregues.length - 1] : null;
}
/* Abre um zip com um programa de fora.
   Recebe: blob. Devolve: promessa de um Map: o caminho → os bytes. */
async function abrirFora(blob) {
  const pasta = mkdtempSync(path.join(tmpdir(), 'copia-')), out = new Map();
  try {
    writeFileSync(path.join(pasta, 'c.zip'), Buffer.from(await blob.arrayBuffer()));
    const r = process.platform === 'win32'
      ? spawnSync(path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe'), ['-xf', 'c.zip'], { cwd: pasta, encoding: 'utf8' })
      : spawnSync('unzip', ['-q', 'c.zip'], { cwd: pasta, encoding: 'utf8', env: { ...process.env, LC_ALL: 'C.UTF-8' } });
    assert.equal(r.status, 0, 'o zip abre: ' + (r.stderr || r.error));
    for (const n of readdirSync(pasta, { recursive: true })) {
      const f = path.join(pasta, n);
      if (n !== 'c.zip' && statSync(f).isFile()) out.set(n.replace(/\\/g, '/').normalize('NFC'), new Uint8Array(readFileSync(f)));
    }
  } finally { rmSync(pasta, { recursive: true, force: true }); }
  return out;
}
// os ids de uma lista da app, sem repetidos e por ordem (um array deste contexto, para comparar)
const idsDe = (l) => [...new Set(Array.from(l, (a) => a.id))].sort();
const iguais = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

describe('KAN-603: o .zip da cópia', () => {
  test('abre num programa de fora, com o .json de sempre e cada anexo na pasta do imóvel, byte por byte', async () => {
    contaComAnexos();
    const { b, nome } = await guardar(), dentro = await abrirFora(b);
    assert.match(nome, /^gestor-imobiliario-\d{4}-\d\d-\d\d\.zip$/);
    const json = nome.replace('.zip', '.json');
    assert.deepEqual([...dentro.keys()].sort(), [
      'Anexos/Rua da Prata 10-2.º (2)/contrato.pdf', 'Anexos/Rua da Prata 10-2.º (2)/cc.jpg', 'Anexos/Rua da Prata 10-2.º/Sala (2).jpg', 'Anexos/Rua da Prata 10-2.º/escritura.pdf',
      'Anexos/Rua da Prata 10-2.º/fatura.jpg', 'Anexos/Rua da Prata 10-2.º/sala.jpg', 'Anexos/Sem imóvel/procuração.jpg', json].sort());
    assert.ok(iguais(dentro.get('Anexos/Rua da Prata 10-2.º/sala.jpg'), bytes(3000, 0)));
    assert.ok(iguais(dentro.get('Anexos/Rua da Prata 10-2.º (2)/contrato.pdf'), bytes(13, 3)));
    const d = JSON.parse(Buffer.from(dentro.get(json)).toString('utf8'));
    assert.deepEqual(d.copia.anexos.map((a) => a.id).sort(), ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7']);
    delete d.copia;
    assert.deepEqual(d, JSON.parse(JSON.stringify(app.db)), 'os dados são os da app');
    assert.deepEqual(avisos, ['Cópia guardada, com 7 ficheiros.']);
  });

  test('leva os mesmos anexos que a app conta como vivos, uma vez cada um', () => {
    contaComAnexos();
    assert.deepEqual(idsDe(app.anexosDaCopia(app.db)), idsDe(app.allFileMetas()));
  });

  test('nomes perigosos ou repetidos: nenhum sai da pasta, nem é recusado pelo Windows', () => {
    const maus = ['../../fora.txt', '..\\..\\fora.exe', '/etc/passwd', 'C:\\a.txt', 'a<b>"c|d?e*f:g.pdf', 'CON', 'nul.txt', 'com1.tar.gz', '...', '', 'fim. . ',
      'x'.repeat(300) + '.pdf', 'foto\u202egpj.exe', 'a\u0000b\n.txt', '😀'.repeat(120) + '.png', 'Recibo.pdf', 'recibo.PDF', 'RECIBO.pdf'];
    app.db.properties = [{ id: 'h1', name: '..', photos: maus.map((n, i) => foto('m' + i, n)), loans: [] }, { id: 'h2', name: 'Sem imóvel', photos: [foto('k', 'k.jpg')], loans: [] }];
    const cs = app.anexosDaCopia(app.db).map((a) => a.ficheiro);
    assert.equal(new Set(cs.map((c) => c.toLowerCase())).size, maus.length + 1, 'nenhum igual, mesmo sem distinguir maiúsculas');
    for (const c of cs) {
      const ps = c.split('/');
      assert.equal(ps.length, 3, c); assert.equal(ps[0], 'Anexos');
      for (const p of ps.slice(1)) {
        // eslint-disable-next-line no-control-regex
        assert.doesNotMatch(p, /[\u0000-\u001f\\:*?"<>|\u202a-\u202e]|^\.|[. ]$/, JSON.stringify(c));
        assert.doesNotMatch(p, /^(con|nul|com1)(\.|$)/i, c);
        assert.ok(p.length > 0 && Array.from(p).length <= 110 && p.isWellFormed(), c);
      }
    }
    assert.ok(cs.some((c) => /x{90,}\.pdf$/.test(c)), 'um nome comprido fica com a extensão');
    assert.ok(cs.includes('Anexos/Imóvel/Recibo.pdf') && cs.includes('Anexos/Imóvel/recibo (2).PDF') && cs.includes('Anexos/Imóvel/RECIBO (3).pdf'), cs.join('\n'));
    assert.ok(cs.includes('Anexos/Sem imóvel (2)/k.jpg'), 'um imóvel com o nome da pasta dos soltos não se mistura com ela');
  });

  test('os anexos de um imóvel em que só se colabora não vão', () => {
    contaComAnexos();
    app.db.properties[1]._collabId = 'col1';
    assert.deepEqual(idsDe(app.anexosDaCopia(app.db)), ['f1', 'f2', 'f3', 'f5', 'f7']);
  });
});

describe('KAN-603: a janela da cópia', () => {
  test('diz o tamanho de cada escolha, e «Só os dados» dá o .json de sempre', async () => {
    contaComAnexos();
    app.exportarSoMeu(app.guardarCopia);
    assert.match(ultima().b, /7 ficheiros, cerca de \d+ KB \(\.zip\)/);
    assert.match(ultima().b, /\d+ KB \(\.json\)/);
    const descidas = []; app.download = (n, t, x) => descidas.push([n, t, x]);
    app.copiaEscolher('dados');
    await app.copiaGuardar();
    assert.equal(entregues.length, 0);
    assert.match(descidas[0][0], /\.json$/);
    const d = JSON.parse(descidas[0][2]); assert.ok(d.copia.feitaEm && !d.copia.anexos); delete d.copia;
    assert.deepEqual(d, JSON.parse(JSON.stringify(app.db)));
  });

  test('sem anexos não pergunta nada: sai o .json', () => {
    const descidas = []; app.download = (n) => descidas.push(n);
    app.exportarSoMeu(app.guardarCopia);
    assert.deepEqual([descidas.length, janelas.length], [1, 0]);
  });

  test('os que não estão no aparelho vêm do servidor, um de cada vez, e não ficam cá guardados', async () => {
    contaComAnexos();
    const b = aparelho.get('f4'); aparelho.delete('f4'); servidor.set('f4', b);
    let aoMesmoTempo = 0, max = 0; const ler = app.lerAnexoDaCopia;
    app.lerAnexoDaCopia = async (a, s) => { max = Math.max(max, ++aoMesmoTempo); try { return await ler(a, s); } finally { aoMesmoTempo--; } };
    const dentro = await abrirFora((await guardar()).b);
    assert.ok(iguais(dentro.get('Anexos/Rua da Prata 10-2.º (2)/contrato.pdf'), bytes(13, 3)));
    assert.deepEqual([pedidos, max, aparelho.has('f4')], [['GET /api/files/f4'], 1, false]);
  });

  test('sem rede, diz o que falta antes de haver ficheiro; com ela, «Tentar de novo» lê só esses', async () => {
    contaComAnexos();
    app.db.properties[0].photos[0].name = '<img src=x onerror=alert(1)>.jpg';
    const b1 = aparelho.get('f1'), b4 = aparelho.get('f4');
    ['f1', 'f4'].forEach((id) => aparelho.delete(id)); servidor.set('f1', b1); servidor.set('f4', b4); rede = false;
    assert.equal(await guardar(), null, 'ainda não saiu nada');
    assert.match(ultima().b, /2 ficheiros não entraram na cópia/);
    assert.match(ultima().b, /contrato\.pdf: sem internet/);
    assert.ok(!ultima().b.includes('<img src=x') && ultima().b.includes('&lt;img src=x'), 'o nome vem de outra pessoa: vai escapado');
    assert.match(ultima().b, /Liga-te à internet/);
    rede = true; pedidos = [];
    await app.copiaDeNovo();
    assert.deepEqual(pedidos, ['GET /api/files/f1', 'GET /api/files/f4']);
    assert.equal((await abrirFora(entregues[0].b)).size, 8);
    assert.deepEqual(avisos, ['Cópia guardada, com 7 ficheiros.']);
  });

  test('um que já não existe não estraga a cópia: fica na lista dentro dela, e os outros vão', async () => {
    contaComAnexos();
    aparelho.delete('f4');
    await guardar();
    assert.match(ultima().b, /1 ficheiro não entrou[\s\S]*contrato\.pdf: já não está guardado na conta/);
    assert.doesNotMatch(ultima().f, /copiaDeNovo/, 'tentar de novo não o trazia');
    await app.copiaSemEles();
    const dentro = await abrirFora(entregues[0].b);
    assert.equal(dentro.size, 8, 'os seis, o .json e a lista');
    assert.match(Buffer.from(dentro.get('Ficheiros em falta.txt')).toString('utf8'), /Anexos\/Rua da Prata 10-2\.º \(2\)\/contrato\.pdf: já não está guardado na conta/);
    assert.deepEqual(avisos, ['Cópia guardada, com 6 ficheiros.']);
  });

  test('um que o aparelho ou o servidor não deixam ler também vai à lista', async () => {
    contaComAnexos();
    aparelho.set('f1', { size: 5, slice: () => ({ arrayBuffer: () => Promise.reject(new Error('NotReadableError')) }) });
    aparelho.delete('f2'); servidor.set('f2', 'erro');
    await guardar();
    assert.match(ultima().b, /sala\.jpg: não se conseguiu ler[\s\S]*Sala\.jpg: o servidor não respondeu/);
  });

  test('«Parar» pára: não se guarda nada nem se lê mais nenhum', async () => {
    contaComAnexos();
    let lidos = 0; const ler = app.lerAnexoDaCopia;
    app.lerAnexoDaCopia = async (a, s) => { if (++lidos === 3) app.closeModal(); return ler(a, s); };
    assert.equal(await guardar(), null);
    await voltas();
    assert.deepEqual([lidos, entregues.length, avisos], [3, 0, ['A cópia parou. Não se guardou nenhum ficheiro.']]);
  });

  test('na vista só de leitura da equipa não se abre nem se guarda nada', async () => {
    contaComAnexos();
    app.soLeituraSemFicheiro = () => true;
    app.exportarSoMeu(app.guardarCopia); app.abrirCopia({ copia: {}, ...app.db }); await app.copiaGuardar();
    assert.deepEqual([janelas.length, entregues.length, pedidos.length], [0, 0, 0]);
  });
});

describe('KAN-603: os nomes e o lugar de cada anexo', () => {
  test('um nome passa a servir em qualquer sistema, com a extensão', () => {
    const n = (nome, max) => app.nomeDeFicheiro(nome, 'Ficheiro', max);
    assert.deepEqual([n(null), n(undefined), n(''), n('. .')], ['Ficheiro', 'Ficheiro', 'Ficheiro', 'Ficheiro']);
    assert.equal(n('cafe\u0301.jpg'), 'caf\u00e9.jpg', 'o acento junta-se à letra');
    assert.equal(n('a   b\t c..  ..'), 'a b c');
    assert.equal(n('\udc00a\udc00b\ud800.jpg'), 'ab.jpg', 'sem metades de um emoji');
    assert.equal(n('abcdefghij.pdf', 8), 'abcd.pdf');
    assert.equal(n('abc . defghij.pdf', 8), 'abc.pdf', 'o corte não deixa um espaço nem um ponto antes da extensão');
    assert.equal(n('falcon.txt'), 'falcon.txt');
    assert.equal(n('lptx'), 'lptx');
    assert.notEqual(n('LPT1.txt'), 'LPT1.txt');
    assert.equal(n('recibo.de.janeiro'), 'recibo.de.janeiro');
    assert.equal(n('conta.pdf (1)'), 'conta.pdf (1)');
  });

  test('o que vem torto nos dados não pára a cópia, e cada pessoa vai com o seu imóvel', () => {
    const base = {
      properties: [{ id: 'h1', name: 'A', photos: [null, { name: 'sem id' }, { id: 'a' }, foto('b', 'b.jpg', -4)], loans: null }, { id: 'h2', name: 'B', photos: 'x', loans: [null, {}] }, { id: 'h3', name: 'C' }],
      contracts: [{ id: 'c0', propertyId: 'h1' }, { id: 'c1', propertyId: 'h2', tenantIds: ['t1'] }],
      tenants: [{ id: 't1', files: [foto('t1f', 't1.jpg')] }, { id: 't2', houseId: 'h3', files: [foto('t2f', 't2.jpg')] }, { id: 't3', _houseId: 'h3', files: [foto('t3f', 't3.jpg')] }, { id: 't4', files: [foto('t4f', 't4.jpg')] }],
    };
    assert.deepEqual(Array.from(app.anexosDaCopia(base), (x) => [x.id, x.ficheiro, x.nome, x.tipo, x.tamanho]), [
      ['a', 'Anexos/A/Ficheiro', 'Ficheiro', '', 0], ['b', 'Anexos/A/b.jpg', 'b.jpg', 'image/jpeg', 0], ['t1f', 'Anexos/B/t1.jpg', 't1.jpg', 'image/jpeg', 10],
      ['t2f', 'Anexos/C/t2.jpg', 't2.jpg', 'image/jpeg', 10], ['t3f', 'Anexos/C/t3.jpg', 't3.jpg', 'image/jpeg', 10], ['t4f', 'Anexos/Sem imóvel/t4.jpg', 't4.jpg', 'image/jpeg', 10]]);
  });

  test('as capturas dos pedidos levam a extensão do que são, e uma cópia sem pedidos não traz nenhuma', () => {
    for (const c of [null, {}, { copia: {} }, { copia: { daConta: { pedidos: 'x' } } }, { copia: { daConta: { pedidos: [{}] } } }]) assert.equal(app.capturasDaCopia(c).length, 0);
    const caps = [{ id: 1, tipo: 'image/webp', tamanho: 9 }, { id: 2, tipo: 'image/jpeg' }, { id: 3 }];
    assert.deepEqual(Array.from(app.capturasDaCopia({ copia: { daConta: { pedidos: [{}, { capturas: caps }] } } }), (x) => [x.id, x.ficheiro, x.tipo, x.tamanho, x.captura]), [
      ['1', 'Pedidos de ajuda/Pedido 2, captura 1.webp', 'image/webp', 9, true], ['2', 'Pedidos de ajuda/Pedido 2, captura 2.jpg', 'image/jpeg', 0, true], ['3', 'Pedidos de ajuda/Pedido 2, captura 3.jpg', '', 0, true]]);
  });

  test('sem nuvem, a cópia só leva o que está no aparelho', async () => {
    app.CW.user = null; aparelho.set('a', new Blob(['x']));
    assert.equal(await (await app.lerAnexoDaCopia({ id: 'a' })).blob.text(), 'x');
    assert.equal((await app.lerAnexoDaCopia({ id: 'b' })).falta, 'aparelho');
    assert.deepEqual(pedidos, []);
  });

  test('o zip leva a data certa, e diz quando já não cabe mais nada', async () => {
    const z = app.zipPorPartes(new Date(2026, 11, 31, 23, 58, 42));
    assert.deepEqual([z.cabe(3999999999), z.cabe(4000000000)], [true, false]);
    z.junta('a', new Blob(['abc']), 0x352441c2);
    // já lá estão 31 + 3 bytes do ficheiro e 47 do diretório
    assert.deepEqual([z.cabe(4000000000 - 82), z.cabe(4000000000 - 81)], [true, false]);
    const b = z.fecha(), v = new DataView(await b.arrayBuffer());
    assert.equal(b.type, 'application/zip');
    const hora = v.getUint16(10, true), dia = v.getUint16(12, true);
    assert.deepEqual([(dia >> 9) + 1980, (dia >> 5) & 15, dia & 31, hora >> 11, (hora >> 5) & 63, (hora & 31) * 2], [2026, 12, 31, 23, 58, 42]);
    for (let i = 1; i < 65000; i++) z.junta('a', new Blob([]), 0);
    assert.equal(z.cabe(1), false, 'o zip simples não conta mais de 65 535 ficheiros');
  });
});

describe('KAN-603: o que a janela mostra e faz', () => {
  let nos, classes;
  /* As peças que a app procura dentro da janela: a barra, a conta e as duas escolhas. */
  beforeEach(() => {
    const escolha = (v) => { const a = { 'data-v': v }; const e = { on: null, a, getAttribute: (k) => a[k], setAttribute: (k, x) => { a[k] = x; }, classList: { toggle: (_c, l) => { e.on = l; } } }; return e; };
    nos = { '.copia-barra': { max: 7, value: 0 }, '.copia-conta': { textContent: '' }, radios: [escolha('tudo'), escolha('dados')] }; classes = [];
    const el = { classList: { add: (c) => classes.push(c) }, querySelector: (q) => nos[q] || null, querySelectorAll: (q) => (q === '[role="radio"]' ? nos.radios : []) };
    app.openModal = (t, b, f) => { const L = { el, title: t }; app.modalStack.push(L); janelas.push({ t, b, f }); return L; };
    contaComAnexos();
  });
  const abre = () => app.exportarSoMeu(app.guardarCopia);
  const botoes = () => [...ultima().b.matchAll(/<button[^>]*>/g)].map((m) => m[0]);

  test('com os anexos vem escolhido; tocar na outra troca a marca', () => {
    abre();
    const [tudo, dados] = botoes();
    assert.match(tudo, /class="opt on".*aria-checked="true" data-v="tudo"/); assert.match(dados, /class="opt".*aria-checked="false" data-v="dados"/);
    assert.ok(!/disabled/.test(tudo + dados));
    app.copiaEscolher('dados');
    assert.deepEqual(nos.radios.map((r) => [r.on, r.a['aria-checked']]), [[false, 'false'], [true, 'true']]);
    app.copiaEscolher('tudo');
    assert.deepEqual(nos.radios.map((r) => [r.on, r.a['aria-checked']]), [[true, 'true'], [false, 'false']]);
    assert.deepEqual(classes, [], 'fora do ecrã dos Termos não sobe');
  });

  test('numa APK antiga com ficheiros a mais, a escolha que não dá fica desligada', () => {
    app.__ctx.Android = { saveAs() {} };
    const f = app.db.properties[0].photos[0], outros = app.anexosDaCopia(app.db).reduce((s, a) => s + a.tamanho, 0) - f.size;
    f.size = 25 * 1048576 - outros; abre();
    assert.ok(!/disabled/.test(botoes()[0]), 'com 25 MB certos ainda dá');
    f.size++; app.closeModal(); abre();
    const [tudo, dados] = botoes();
    assert.match(tudo, /class="opt" .*aria-checked="false" disabled/); assert.match(dados, /class="opt on".*aria-checked="true"/); assert.ok(!/disabled/.test(dados));
  });

  test('o tamanho soma os dados, e um ficheiro só diz-se no singular', () => {
    app.db.properties = [{ id: 'h', name: 'x'.repeat(200000), photos: [foto('f1', 'a.jpg', 100 * 1024)], loans: [] }];
    ['contracts', 'transactions', 'tenants', 'owners'].forEach((k) => { app.db[k] = []; });
    abre();
    const kb = [...ultima().b.matchAll(/(\d+) KB/g)].map((m) => Number(m[1]));
    assert.match(ultima().b, />1 ficheiro, cerca de/); assert.ok(Math.abs(kb[0] - kb[1] - 100) <= 1, kb.join());
  });

  test('por cima do ecrã dos Termos, a janela sobe', () => {
    app.document.getElementById = (id) => (id === 'cwTerms' ? {} : null);
    abre(); assert.deepEqual(classes, ['sobre-portao']);
  });

  test('a barra e a conta andam com a leitura, e a janela fecha no fim', async () => {
    const passos = []; const ler = app.lerAnexoDaCopia;
    app.lerAnexoDaCopia = (a, s) => { passos.push([nos['.copia-barra'].value, nos['.copia-conta'].textContent]); return ler(a, s); };
    await guardar();
    assert.deepEqual(passos.slice(0, 2), [[0, '0 de 7 ficheiros'], [1, '1 de 7 ficheiros, ' + app.kb(3000)]]);
    assert.equal(nos['.copia-barra'].value, 7); assert.equal(app.modalStack.length, 0);
    await app.copiaGuardar(); app.copiaEscolher('dados'); await app.copiaDeNovo(); await app.copiaSemEles(); await app.copiaGuardarOutraVez();
    assert.equal(entregues.length, 1, 'depois de acabar, nenhum botão repete a cópia');
  });

  test('com outra janela por cima, acaba sem a fechar', async () => {
    const ler = app.lerAnexoDaCopia; let outra = null;
    app.lerAnexoDaCopia = (a, s) => { if (!outra) app.modalStack.push(outra = { el: {}, title: 'Outra' }); return ler(a, s); };
    await guardar();
    assert.ok(app.modalStack.includes(outra)); assert.match(ultima().b, /Já acabou/); assert.equal(entregues.length, 1);
  });

  test('tocar duas vezes em «Guardar» faz uma cópia só', async () => {
    let lidos = 0; const ler = app.lerAnexoDaCopia; app.lerAnexoDaCopia = (a, s) => { lidos++; return ler(a, s); };
    abre(); await Promise.all([app.copiaGuardar(), app.copiaGuardar()]);
    assert.deepEqual([entregues.length, lidos], [1, 7]);
  });

  test('quem muda de ideias e volta à primeira escolha leva os anexos', async () => {
    abre(); app.copiaEscolher('dados'); app.copiaEscolher('tudo'); await app.copiaGuardar();
    assert.match(entregues[0].nome, /\.zip$/);
  });

  test('«Tentar de novo» deixa a conta certa, e fechar uma janela antiga não pára a cópia nova', async () => {
    const b = aparelho.get('f1'); aparelho.delete('f1'); await guardar();
    assert.match(ultima().b, /1 ficheiro não entrou/);
    const velha = app.modalStack[0]; aparelho.set('f1', b);
    await app.copiaDeNovo();
    assert.match(nos['.copia-conta'].textContent, /^7 de 7 ficheiros/);
    abre(); velha.aoFechar(''); await app.copiaGuardar();
    assert.equal(entregues.length, 2);
  });

  test('«Parar» corta o pedido ao servidor, também a meio de um ficheiro grande', async () => {
    let sinal = null; app.lerAnexoDaCopia = (a, s) => { sinal = s; return new Promise(() => {}); };
    abre(); app.copiaGuardar(); await voltas(5); app.closeModal();
    assert.equal(sinal.aborted, true);
    let lidos = 0; const grande = { size: 9 * 1048576, slice: () => ({ arrayBuffer: async () => { if (++lidos === 2) app.closeModal(); return new ArrayBuffer(8); } }) };
    app.lerAnexoDaCopia = async () => ({ blob: grande });
    abre(); await app.copiaGuardar();
    assert.deepEqual([lidos, entregues.length], [2, 0]);
  });

  test('a lista do que falta mostra oito e conta os outros, e «Tentar de novo» aparece se pode dar', async () => {
    const faltam = async (n, falta) => { app.db.properties[0].photos = Array.from({ length: n }, (_, i) => foto('z' + i, 'z' + i + '.jpg')); app.db.properties[0].loans = []; app.db.contracts = []; app.db.transactions = []; app.db.tenants = []; app.db.owners = [];
      app.lerAnexoDaCopia = async (a) => ({ falta: falta(a) }); while (app.modalStack.length) app.closeModal(); await guardar(); return ultima(); };
    let j = await faltam(8, () => 'apagado');
    assert.equal((j.b.match(/<li>/g) || []).length, 8); assert.doesNotMatch(j.b, /e mais|Liga-te/); assert.match(j.f, /Guardar sem eles/); assert.doesNotMatch(j.f, /copiaDeNovo/);
    j = await faltam(10, (a) => (a.id === 'z0' ? 'servidor' : 'apagado'));
    assert.equal((j.b.match(/<li>/g) || []).length, 9); assert.match(j.b, /e mais 2</); assert.match(j.f, /copiaDeNovo/); assert.doesNotMatch(j.b, /Liga-te/);
    j = await faltam(2, (a) => (a.id === 'z0' ? 'rede' : 'apagado')); assert.match(j.b, /Liga-te à internet/); assert.match(j.f, /copiaDeNovo/);
    j = await faltam(2, (a) => (a.id === 'z0' ? 'ler' : 'apagado')); assert.match(j.f, /copiaDeNovo/);
    j = await faltam(1, () => ''); assert.match(j.b, /não se conseguiu ler/); assert.match(j.f, /Guardar sem ele</);
  });

  test('o que já não cabe no zip fica de fora e diz-se', async () => {
    const z = app.zipPorPartes; app.zipPorPartes = (d) => Object.assign(z(d), { cabe: (t) => t !== 3000 });
    await guardar();
    assert.match(ultima().b, /1 ficheiro não entrou/); assert.ok(ultima().b.includes('sala.jpg: ' + app.COPIA_RAZOES.cheia));
  });
});

describe('KAN-603: na app para Android', () => {
  /* Uma ponte nova de faz-de-conta: junta os pedaços num ficheiro.
     Recebe: o — { aceita, falhaNo }. Devolve: a ponte, com .escrito e .fim. */
  const ponteNova = (o) => {
    const A = { escrito: [], fim: null, saveAs() { throw new Error('não é por aqui'); },
      copiaAbrir(nome) { A.nome = nome; setImmediate(() => app.__ctx.__copiaDestino(o.aceita !== false)); },
      copiaEscrever(b) { if (A.escrito.length === o.falhaNo) return false; A.escrito.push(Buffer.from(b, 'base64')); return true; },
      copiaFechar(inteira) { A.fim = inteira; return inteira; } };
    return A;
  };

  test('a APK nova escreve aos pedaços de menos de 1 MB, e o ficheiro é o mesmo', async () => {
    contaComAnexos();
    aparelho.set('f1', new Blob([bytes(2500000, 9)]));
    const A = app.__ctx.Android = ponteNova({});
    await guardar();
    assert.match(A.nome, /\.zip$/);
    assert.ok(A.escrito.length >= 4 && A.escrito.every((p) => p.length <= 786432), A.escrito.map((p) => p.length).join());
    assert.ok(iguais((await abrirFora(new Blob(A.escrito))).get('Anexos/Rua da Prata 10-2.º/sala.jpg'), bytes(2500000, 9)));
    assert.deepEqual([A.fim, entregues.length, avisos], [true, 0, ['Cópia guardada, com 7 ficheiros.']]);
  });

  test('sem sítio escolhido, ou com o disco cheio, di-lo e deixa guardar outra vez sem voltar a ler', async () => {
    contaComAnexos();
    app.__ctx.Android = ponteNova({ aceita: false });
    await guardar();
    assert.match(ultima().b, /A cópia não ficou guardada/);
    const A = app.__ctx.Android = ponteNova({ falhaNo: 0 });
    await app.copiaGuardarOutraVez();
    assert.equal(A.fim, false, 'o que ficou a meio apaga-se');
    assert.match(ultima().b, /A cópia não ficou guardada/);
    app.lerAnexoDaCopia = () => { throw new Error('não se volta a ler'); };
    const B = app.__ctx.Android = ponteNova({});
    await app.copiaGuardarOutraVez();
    assert.deepEqual(avisos, ['Cópia guardada, com 7 ficheiros.']);
    const z = Buffer.concat(B.escrito); assert.equal(z.readUInt16LE(z.length - 12), 8, 'o .json não se junta outra vez');
  });

  test('uma APK antiga leva até 25 MB pelo saveAs; acima disso diz que não consegue, e dá os dados', async () => {
    contaComAnexos();
    const levou = []; app.__ctx.Android = { saveAs: (n, t, b) => levou.push([n, t, Buffer.from(b, 'base64')]) };
    await guardar();
    assert.match(levou[0][0], /\.zip$/); assert.equal(levou[0][1], 'application/zip');
    assert.equal((await abrirFora(new Blob([levou[0][2]]))).size, 8);
    assert.deepEqual(avisos, ['Escolhe onde guardar.']);
    app.db.properties[0].photos[0].size = 30 * 1048576;
    app.exportarSoMeu(app.guardarCopia);
    assert.match(ultima().b, /só guarda cópias até 25 MB/);
    app.copiaEscolher('tudo');
    await app.copiaGuardar();
    assert.match(levou[1][0], /\.json$/, 'só os dados, mesmo que se toque na outra');
  });

  test('e se só ao montar é que se vê que passa dos 25 MB, não chega a entregar', async () => {
    contaComAnexos();
    const levou = []; app.__ctx.Android = { saveAs: (n) => levou.push(n) };
    aparelho.set('f1', new Blob([new Uint8Array(26 * 1048576)]));
    await guardar();
    assert.deepEqual(levou, []);
    assert.match(ultima().b, /só guarda cópias até 25 MB/);
  });
});

/* O File de um Blob, como o <input> o dá. */
const ficheiro = (b, name) => Object.assign(b, { name });
// repõe um ficheiro e diz que sim à pergunta; devolve o texto da pergunta
async function reporEConfirmar(f) {
  await app.reporFicheiro(f);
  const p = ultima();
  assert.equal(p && p.t, 'Repor cópia', avisos.join());
  app._ok(); await voltas(200);
  return p.b;
}

describe('KAN-603: repor um .zip', () => {
  let zip;
  beforeEach(async () => { contaComAnexos(); zip = (await guardar()).b; pedidos = []; avisos = []; janelas = []; });

  test('os dados voltam e, dos anexos, só os que faltam: os que cá estão ou estão na conta não se tocam', async () => {
    const f2 = aparelho.get('f2');
    aparelho.delete('f1'); aparelho.delete('f3'); servidor.set('f3', new Blob(['x']));
    app.db.transactions = [];
    const gravados = []; const put = app._idbPut; app._idbPut = (id, b) => { gravados.push(id); return put(id, b); };
    app.anexosTratados.f1 = 1;
    const pergunta = await reporEConfirmar(ficheiro(zip, 'copia.zip'));
    assert.match(pergunta, /Traz 7 ficheiros, e voltam os que a app já não tem\./);
    assert.equal(app.db.transactions.length, 2);
    assert.deepEqual(gravados, ['f1']);
    assert.ok(iguais(await aparelho.get('f1').arrayBuffer(), bytes(3000, 0)));
    assert.equal(aparelho.get('f1').type, 'image/jpeg');
    assert.equal(aparelho.get('f2'), f2);
    assert.deepEqual(pedidos.sort(), ['GET /api/files/f1', 'GET /api/files/f3', 'pushNow'], 'nenhum PUT daqui: sobem depois dos registos');
    assert.equal(app.anexosTratados.f1, undefined, 'o que voltou fica por enviar');
    assert.deepEqual(avisos, ['Cópia reposta. Voltou 1 ficheiro. Segue para a tua conta enquanto a app estiver aberta e com internet.']);
  });

  test('a pergunta diz quantos não voltam, quando o registo deles mudou depois da cópia', () => {
    const frase = (ids) => app.fraseDosAnexos(app.db, ids.map((id) => ({ id })));
    assert.equal(frase(['f1']), 'Traz 1 ficheiro, e volta se a app já não o tiver.');
    assert.equal(frase(['f1', 'f2', 'saiu']), 'Traz 3 ficheiros, e voltam os que a app já não tem. 1 não volta, porque o registo dele mudou depois da cópia.');
    assert.equal(frase(['f1', 'a', 'b']), 'Traz 3 ficheiros, e voltam os que a app já não tem. 2 não voltam, porque os registos deles mudaram depois da cópia.');
    assert.equal(frase(['a']), 'Traz 1 ficheiro, que não volta: o registo dele mudou depois da cópia.');
    assert.equal(frase(['a', 'b']), 'Traz 2 ficheiros, que não voltam: os registos deles mudaram depois da cópia.');
  });

  test('uma fotografia apagada depois da cópia não volta, e a pergunta avisa', async () => {
    // a conta tem a casa mais recente do que a cópia: a regra da nuvem manda ficar com a de agora
    app.regrasDaReposicao = () => ({ eu: 'eu', ler: () => Promise.resolve(), antes: () => '', manter: (l) => l === 'properties', sair: () => false, voltar: () => true, manterDefinicoes: () => true, depois() {} });
    app.db.properties[0].photos = app.db.properties[0].photos.filter((f) => f.id !== 'f1'); aparelho.delete('f1');
    const pergunta = await reporEConfirmar(ficheiro(zip, 'copia.zip'));
    assert.match(pergunta, /Traz 7 ficheiros, e voltam os que a app já não tem\. 1 não volta, porque o registo dele mudou depois da cópia\./);
    assert.equal(aparelho.has('f1'), false);
  });

  test('um anexo estragado dentro do zip não volta, e os outros voltam', async () => {
    const b = new Uint8Array(await zip.arrayBuffer()), i = Buffer.from(b).indexOf(Buffer.from(bytes(3000, 0)));
    b[i + 5] ^= 1; aparelho.clear();
    await reporEConfirmar(ficheiro(new Blob([b]), 'copia.zip'));
    assert.deepEqual([aparelho.has('f1'), aparelho.size], [false, 6]);
    assert.match(avisos[0], /1 ficheiro da cópia não voltou/);
  });

  test('sem espaço, o anexo não conta como reposto', async () => {
    aparelho.delete('f1');
    app._idbPut = async (id, b) => { app.memFiles[id] = b; };
    await reporEConfirmar(ficheiro(zip, 'copia.zip'));
    assert.match(avisos[0], /1 ficheiro da cópia não voltou/);
    assert.equal(app.memFiles.f1, undefined);
  });

  test('um .json de antes repõe-se como sempre, sem falar de ficheiros', async () => {
    const velho = ficheiro(new Blob([JSON.stringify({ properties: [{ id: 'z', name: 'Só um' }], transactions: [] })]), 'gestor-imobiliario-2026-01-05.json');
    const pergunta = await reporEConfirmar(velho);
    assert.match(pergunta, /Cópia de 05\/01\/2026\./); assert.doesNotMatch(pergunta, /Traz/);
    assert.deepEqual([app.db.properties.length, app.db.properties[0].name, avisos], [1, 'Só um', ['Cópia reposta.']]);
  });

  test('e o .csv do Splitwise continua a ir para a importação', async () => {
    let csv = ''; app.swParse = (t) => { csv = t; };
    await app.reporFicheiro(ficheiro(new Blob(['a;b']), 'x.CSV'));
    assert.equal(csv, 'a;b');
  });

  test('um zip cortado, mudado ou de outro programa dá uma frase, e a base fica como estava', async () => {
    const antes = JSON.stringify(app.db), b = new Uint8Array(await zip.arrayBuffer());
    const fim = b.length - 22, central = new DataView(b.buffer).getUint32(fim + 16, true);
    const muda = (f) => { const c = b.slice(); f(new DataView(c.buffer), c); return new Blob([c]); };
    const casos = {
      'cortado a meio': [zip.slice(0, b.length >> 1), /estragado/],
      'só o princípio': [zip.slice(0, 4), /estragado/],
      'comprimido': [muda((v) => v.setUint16(central + 10, 8, true)), /foi alterado[\s\S]*\.json que está lá dentro/],
      'com palavra-passe': [muda((v) => v.setUint16(central + 8, 0x0801, true)), /foi alterado/],
      'um tamanho que não cabe': [muda((v) => { v.setUint32(central + 20, 0xfffffff0, true); v.setUint32(central + 24, 0xfffffff0, true); }), /estragado/],
      'uma posição fora': [muda((v) => v.setUint32(central + 42, 0xfffffff0, true)), /estragado/],
      'o diretório fora': [muda((v) => v.setUint32(fim + 16, 0xfffffff0, true)), /estragado/],
      'o diretório enorme': [muda((v) => v.setUint32(fim + 12, 0x7fffffff, true)), /estragado/],
      'ficheiros a mais': [muda((v) => { v.setUint16(fim + 10, 60000, true); }), /estragado/],
      'sem .json': [new Blob([app.zipGuardar([{ nome: 'a.txt', texto: 'x' }])]), /não tem uma cópia do Rendorium/],
      'o .json estragado': [muda((_v, c) => { const k = Buffer.from(c).lastIndexOf('"properties"', central); c[k + 1] = 88; }), /estragado/],
    };
    for (const [nome, [f, frase]] of Object.entries(casos)) {
      avisos = []; janelas = [];
      await app.reporFicheiro(ficheiro(f, 'c.zip'));
      assert.match(avisos.join(), frase, nome);
      assert.equal(janelas.length, 0, nome);
    }
    assert.equal(JSON.stringify(app.db), antes);
  });

  test('a lista dos anexos de um zip de outra pessoa não escreve por cima de nada', () => {
    const e = { tam: 5 }, dentro = new Map([['a', e], ['grande', { tam: 26 * 1048576 }]]);
    const l = ['tn_x', '../x', 'a/b', '', 7, 'x'.repeat(65)].map((id) => ({ id, ficheiro: 'a' }))
      .concat([{ id: 'ok', ficheiro: 'a' }, { id: 'ok', ficheiro: 'a' }, { id: 'g', ficheiro: 'grande' }, { id: 'n', ficheiro: 'nenhum' }, null]);
    assert.deepEqual(JSON.parse(JSON.stringify(app.anexosDoZip({ copia: { anexos: l } }, dentro))), [{ id: 'ok', e: { tam: 5 } }]);
    for (const d of [null, {}, { copia: 1 }, { copia: { anexos: 'x' } }]) assert.equal(app.anexosDoZip(d, dentro).length, 0);
  });
});

describe('KAN-603: ler um .zip que outra pessoa pode ter mexido', () => {
  /* Um zip escrito à mão, campo a campo.
     Recebe: o — { nome, dados, mudaCentral(v), mudaLocal(v), mudaFim(v), extraLocal, extraCentral, notaCentral, notaFim }.
     Devolve: o Blob. */
  function aMao(o) {
    const b = (t) => Buffer.from(t || ''), nome = b(o.nome || 'ç.json'), dados = b(o.dados === undefined ? 'abc' : o.dados), crc = app.zipCrc32(dados);
    const bloco = (n, f) => { const x = Buffer.alloc(n); f(new DataView(x.buffer, x.byteOffset, n)); return x; };
    const comum = (v, k) => { v.setUint16(k + 2, 0x0800, true); v.setUint32(k + 10, crc, true); v.setUint32(k + 14, dados.length, true); v.setUint32(k + 18, dados.length, true); v.setUint16(k + 22, nome.length, true); };
    const el = b(o.extraLocal), ec = b(o.extraCentral), nc = b(o.notaCentral), nf = b(o.notaFim);
    const local = bloco(30, (v) => { v.setUint32(0, 0x04034b50, true); comum(v, 4); v.setUint16(28, el.length, true); (o.mudaLocal || (() => {}))(v); });
    const central = bloco(46, (v) => { v.setUint32(0, 0x02014b50, true); comum(v, 6); v.setUint16(30, ec.length, true); v.setUint16(32, nc.length, true); (o.mudaCentral || (() => {}))(v); });
    const pos = 30 + nome.length + el.length + dados.length, tam = 46 + nome.length + ec.length + nc.length;
    const fim = bloco(22, (v) => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, 1, true); v.setUint16(10, 1, true); v.setUint32(12, tam, true); v.setUint32(16, pos, true); v.setUint16(20, nf.length, true); (o.mudaFim || (() => {}))(v); });
    return new Blob([local, nome, el, dados, central, nome, ec, nc, fim, nf]);
  }
  // o que se lê do zip, ou a frase com que se recusa
  const le = async (f) => { try { const m = await app.zipLer(f), e = [...m.values()][0]; return e ? e.nome + '=' + await (await app.zipTirar(f, e)).text() : 'vazio'; } catch (x) { return x.frase || 'rebentou: ' + x.message; } };

  test('lê um zip com campos a mais e com notas, como outros programas os escrevem', async () => {
    assert.equal(await le(aMao({})), 'ç.json=abc');
    assert.equal(await le(aMao({ dados: '' })), 'ç.json=');
    assert.equal(await le(aMao({ extraLocal: 'xxxxxx', extraCentral: 'yyy', notaCentral: 'nota', notaFim: 'uma nota no fim' })), 'ç.json=abc');
    // a marca do fim dentro da nota não engana: o comprimento da nota não bate
    assert.equal(await le(aMao({ notaFim: 'PK\u0005\u0006' + 'x'.repeat(40) })), 'ç.json=abc');
    assert.equal(await le(new Blob([aMao({}), 'lixo depois do fim'])), app.COPIA_ESTRAGADA);
  });

  test('cada número que não bate dá a frase, e nunca um erro', async () => {
    const E = app.COPIA_ESTRAGADA, A = app.COPIA_ALTERADA;
    const casos = {
      'nada': [new Blob([]), E], 'sem o fim': [new Blob([new Uint8Array(200)]), E],
      'uma entrada de mais de 1 KB': [aMao({ notaCentral: 'x'.repeat(1100) }), E],
      'a marca do diretório': [aMao({ mudaCentral: (v) => v.setUint32(0, 7, true) }), E],
      'a nota do diretório sai dele': [aMao({ mudaCentral: (v) => v.setUint16(32, 9, true) }), E],
      'os dois tamanhos diferem': [aMao({ mudaCentral: (v) => v.setUint32(20, 2, true) }), A],
      'o ficheiro entra pelo diretório': [aMao({ mudaCentral: (v) => { v.setUint32(20, 4, true); v.setUint32(24, 4, true); } }), E],
      'o nome deixa-o entrar pelo diretório': [aMao({ mudaCentral: (v) => v.setUint32(42, 1, true) }), E],
      'a marca do ficheiro': [aMao({ mudaLocal: (v) => v.setUint32(0, 7, true) }), E],
      'os campos a mais do ficheiro': [aMao({ mudaLocal: (v) => v.setUint16(28, 1, true) }), E],
      'a soma': [aMao({ mudaCentral: (v) => v.setUint32(16, 1, true) }), E],
      'o diretório acaba depois do fim': [aMao({ mudaFim: (v) => v.setUint32(12, 60, true) }), E],
    };
    for (const [nome, [f, frase]] of Object.entries(casos)) assert.equal(await le(f), frase, nome);
  });

  test('só serve um .json na raiz do zip, e de um tamanho que se possa ler', async () => {
    const nao = 'Este .zip não tem uma cópia do Rendorium. Usa o ficheiro que guardaste nas Definições.';
    for (const nome of ['pasta/a.json', 'a.json.txt', 'pasta\\a.json']) { avisos = []; await app.reporFicheiro(ficheiro(aMao({ nome }), 'c.zip')); assert.deepEqual(avisos, [nao], nome); }
    const vazio = new Uint8Array(22); vazio.set([0x50, 0x4b, 5, 6]); avisos = [];
    await app.reporFicheiro(ficheiro(new Blob([vazio]), 'c.zip')); assert.deepEqual(avisos, [nao]);
    app.zipTirar = () => { throw new Error('não se lê'); };
    app.zipLer = async () => new Map([['a.json', { nome: 'a.json', tam: 100 * 1048576 + 1 }]]);
    await assert.rejects(app.abrirZipDaCopia({}), (e) => e.frase === app.COPIA_ESTRAGADA);
  });

  test('um ficheiro que o aparelho não deixa ler, ou que não é uma cópia, dá a frase certa', async () => {
    await app.reporFicheiro({ name: 'a.json', size: 5, slice: () => ({ arrayBuffer: () => Promise.reject(new Error('NotReadable')) }) });
    for (const t of ['isto não', '{}', '{"properties":[]}', '{"transactions":[]}', 'null']) await app.reporFicheiro(ficheiro(new Blob([t]), 'a.json'));
    const falta = 'Faltam os imóveis ou os movimentos nesta cópia. Usa o ficheiro que guardaste nas Definições, inteiro.';
    assert.deepEqual(avisos, ['Não foi possível ler o ficheiro.', 'Isto não é uma cópia do Rendorium. Usa o ficheiro que guardaste nas Definições, inteiro.', falta, falta, falta, falta]);
    assert.equal(janelas.length, 0);
  });

  test('um .json com listas que não o são diz-se, em vez de não acontecer nada', async () => {
    avisos = [];
    await app.reporFicheiro(ficheiro(new Blob([JSON.stringify({ properties: [{ id: 'h', name: 'x', loans: 5 }], transactions: [] })]), 'a.json'));
    assert.deepEqual(avisos, [app.COPIA_ILEGIVEL]);
  });

  test('um anexo do tamanho máximo volta, e um id com «tn_» no meio também', () => {
    const dentro = new Map([['a', { tam: 25 * 1048576 }]]);
    assert.equal(app.anexosDoZip({ copia: { anexos: [{ id: 'foto_tn_1', ficheiro: 'a' }] } }, dentro).length, 1);
    assert.equal(app.anexosDoZip({ copia: { anexos: [{ id: 'f', ficheiro: 'a' }] } }, new Map([['a', { tam: 25 * 1048576 + 1 }]])).length, 0);
  });
});

describe('KAN-603: repor os anexos, e a quem se pede', () => {
  let nos;
  beforeEach(() => {
    contaComAnexos(); nos = { '.copia-barra': { value: 0 }, '.copia-conta': { textContent: '' } };
    const el = { querySelector: (q) => nos[q] || null, querySelectorAll: () => [] };
    app.openModal = (t, b, f) => { const L = { el, title: t }; app.modalStack.push(L); janelas.push({ t, b, f }); return L; };
    app.zipTirar = async (_f, e) => { if (e === 'mau') throw new Error('crc'); return new Blob([e]); };
  });
  const lista = (ids) => ids.map((id) => ({ id, e: id }));

  test('diz quantos voltaram, um ou vários, e só então os envia', async () => {
    aparelho.delete('f1'); aparelho.delete('f2');
    await app.reporAnexos({}, lista(['f1', 'f2', 'f3', 'solto']));
    assert.deepEqual([avisos, pedidos.filter((p) => p === 'pushNow').length, app.modalStack.length], [['Cópia reposta. Voltaram 2 ficheiros. Seguem para a tua conta enquanto a app estiver aberta e com internet.'], 1, 0]);
    assert.ok(!aparelho.has('solto'), 'um que nenhum registo refere não volta');
    assert.deepEqual([nos['.copia-barra'].value, nos['.copia-conta'].textContent], [3, '3 de 3 ficheiros']);
    avisos = []; pedidos = [];
    await app.reporAnexos({}, lista(['f1', 'f2']));
    assert.deepEqual([avisos, pedidos], [['Cópia reposta. Os ficheiros já cá estavam.'], []]);
    avisos = []; janelas = [];
    await app.reporAnexos({}, lista(['solto']));
    assert.deepEqual([avisos, janelas.length], [['Cópia reposta.'], 0]);
  });

  test('os que não voltaram contam-se, e o aviso leva à ajuda certa', async () => {
    const codigos = []; app.avisoComAjuda = (m, c) => { avisos.push(m); codigos.push(c); };
    aparelho.delete('f1'); aparelho.delete('f2');
    await app.reporAnexos({}, [{ id: 'f1', e: 'mau' }, { id: 'f2', e: 'mau' }]);
    assert.match(avisos[0], /^Cópia reposta, mas 2 ficheiros da cópia não voltaram\./); assert.deepEqual(codigos, ['copia-repor']);
  });

  test('com o aparelho cheio não tenta guardar mais nenhum, e conta só os que faltam', async () => {
    const tentou = []; ['f1', 'f2'].forEach((id) => aparelho.delete(id));
    app._idbPut = async (id, b) => { tentou.push(id); app.memFiles[id] = b; };   // o que o idbPut faz quando o disco recusa
    await app.reporAnexos({}, lista(['f1', 'f2', 'f3']));
    assert.deepEqual([tentou, Object.keys(app.memFiles)], [['f1'], []]);
    assert.match(avisos[0], /^Cópia reposta, mas 2 ficheiros da cópia não voltaram\. Confirma se há espaço/);
  });

  test('«Parar» a meio deixa o que já voltou e não lê mais nenhum', async () => {
    ['f1', 'f2', 'f3'].forEach((id) => aparelho.delete(id));
    const por = app._idbPut; app._idbPut = async (id, b) => { await por(id, b); app.closeModal(); };
    await app.reporAnexos({}, lista(['f1', 'f2', 'f3'])); await voltas(5);
    assert.deepEqual([aparelho.has('f1'), aparelho.has('f2'), avisos], [true, false, ['Parou. Os ficheiros que já voltaram ficam.']]);
    assert.ok(pedidos.includes('pushNow'), 'o que voltou segue para a conta');
  });

  test('os pedidos vão com a sessão e param com o «Parar»; sem sessão não se faz nenhum', async () => {
    const vistos = []; const f = app.fetch; app.fetch = (u, o) => { vistos.push(o); return f(u, o); };
    const ctl = new AbortController();
    await app.lerAnexoDaCopia({ id: 'longe' }, ctl.signal); await app.anexoAindaExiste('longe');
    for (const o of vistos) { assert.equal(o.credentials, 'same-origin'); assert.equal(o.headers.Authorization, 'Bearer t'); assert.equal(o.cache, 'no-store', 'a cache do browser guarda um dia o que a conta já apagou'); }
    assert.equal(vistos[0].signal, ctl.signal); assert.equal(vistos[1].signal.aborted, true, 'larga-se a resposta antes de ela descer');
    rede = false; assert.equal(await app.anexoAindaExiste('longe'), false, 'sem resposta, volta a este aparelho');
    vistos.length = 0; app.CW.user = null;
    assert.deepEqual([await app.anexoAindaExiste('f1'), await app.anexoAindaExiste('longe'), vistos.length], [true, false, 0]);
    await app.guardarAnexoReposto('n', new Blob(['x'])); app.anexosRepostos();
    assert.ok(aparelho.has('n') && !pedidos.includes('pushNow')); assert.equal(app.anexosRepostos(2), '', 'sem conta não há para onde seguirem');
  });

  test('o que volta deixa de contar como já enviado', async () => {
    const chave = app.LS_NO_SERVIDOR + 'EU', guardado = app.__ctx.localStorage;
    guardado.setItem(chave, JSON.stringify(['f1', 'f2']));
    await app.guardarAnexoReposto('f1', new Blob(['x']));
    assert.deepEqual(JSON.parse(guardado.getItem(chave)), ['f2']);
    guardado.removeItem(chave);
  });

  test('o «Repor uma cópia» abre o seletor do sistema com o .zip, também na APK', async () => {
    const inp = { style: {}, files: [], click() { inp.clicou = true; }, remove() { inp.saiu = true; } }, dados = [];
    app.document.createElement = () => inp; app.document.body.appendChild = () => {};
    app.reporFicheiro = (x) => dados.push(x);
    app.__ctx.Android = { openFile() { throw new Error('esse lê tudo como texto'); } };
    app.driveOpen();
    assert.ok(inp.clicou && inp.type === 'file' && inp.accept.split(',').includes('.zip') && inp.accept.split(',').includes('.json'));
    inp.onchange(); inp.files = ['o ficheiro']; inp.onchange();
    assert.deepEqual([dados, inp.saiu], [['o ficheiro'], true]);
  });
});

describe('KAN-603: o fim da cópia', () => {
  test('«Tentar de novo» volta a contar do sítio certo, e a lista leva uma linha por ficheiro', async () => {
    contaComAnexos(); aparelho.delete('f3'); aparelho.delete('f4');
    await guardar(); await app.copiaDeNovo();
    assert.match(ultima().b, /2 ficheiros não entraram/);
    await app.copiaSemEles();
    const t = Buffer.from((await abrirFora(entregues[0].b)).get('Ficheiros em falta.txt')).toString('utf8').split('\r\n');
    assert.match(t[0], /^Estes ficheiros não entraram na cópia de \d\d\/\d\d\/\d{4}:$/);
    assert.deepEqual([t[1], t.length, t[4]], ['', 5, '']); assert.match(t[2], /escritura\.pdf: já não/); assert.match(t[3], /contrato\.pdf: já não/);
  });

  test('dois toques seguidos abrem uma janela só', async () => {
    contaComAnexos(); app.exportarSoMeu(app.guardarCopia); app.exportarSoMeu(app.guardarCopia);
    assert.equal(janelas.length, 1);
    await app.copiaGuardar(); app.exportarSoMeu(app.guardarCopia);
    assert.deepEqual([entregues.length, janelas.filter((j) => /radiogroup/.test(j.b)).length], [1, 2], 'acabada a primeira, abre outra');
  });

  test('os botões de outra fase não fazem nada', async () => {
    contaComAnexos(); app.exportarSoMeu(app.guardarCopia);
    await app.copiaDeNovo(); await app.copiaSemEles(); await app.copiaGuardarOutraVez();
    assert.deepEqual([entregues.length, janelas.length], [0, 1]);
  });

  test('com um ficheiro só, diz-se no singular', async () => {
    app.db.properties = [{ id: 'h', name: 'A', photos: [foto('u', 'u.jpg')], loans: [] }]; aparelho.set('u', new Blob(['x']));
    await guardar(); assert.deepEqual(avisos, ['Cópia guardada, com 1 ficheiro.']);
  });

  test('na APK, parar ou rebentar a meio da escrita não deixa a cópia como guardada', async () => {
    contaComAnexos(); aparelho.set('f1', new Blob([bytes(2000000, 1)]));
    const A = { saveAs() {}, n: 0, fim: [], copiaAbrir() { setImmediate(() => app.__ctx.__copiaDestino(true)); }, copiaEscrever() { A.n++; A.aCada(); return true; }, copiaFechar(i) { A.fim.push(i); return true; } };
    app.__ctx.Android = A; A.aCada = () => { throw new Error('a ponte caiu'); };
    await guardar();
    assert.match(ultima().b, /A cópia não ficou guardada/); assert.deepEqual([A.fim, avisos], [[false], []]);
    A.aCada = () => app.closeModal(); A.n = 0;
    await app.copiaGuardarOutraVez();
    assert.deepEqual([A.n, A.fim, avisos], [1, [false, false], ['A cópia parou. Não se guardou nenhum ficheiro.']]);
  });

  test('a barra da escrita acaba cheia, e um saveAs que falhe diz-se', async () => {
    contaComAnexos(); aparelho.set('f1', new Blob([bytes(1000000, 1)]));
    const barra = { max: 7, value: 0 }, valores = [];
    app.openModal = (t, b, f) => { const L = { el: { querySelector: (q) => (q === '.copia-barra' ? barra : null), querySelectorAll: () => [] }, title: t }; app.modalStack.push(L); janelas.push({ t, b, f }); return L; };
    app.__ctx.Android = { saveAs() {}, copiaAbrir() { setImmediate(() => app.__ctx.__copiaDestino(true)); }, copiaEscrever() { valores.push(barra.value); return true; }, copiaFechar: (i) => i };
    await guardar();
    assert.ok(valores.length === 2 && valores[1] > 5 && valores[1] < 7, valores.join()); assert.equal(barra.value, 7);
    avisos = []; app.__ctx.Android = { saveAs() { throw new Error('ponte'); } };
    await guardar(); assert.match(ultima().b, /A cópia não ficou guardada/); assert.deepEqual(avisos, []);
  });
});

describe('KAN-603: a cópia que a equipa envia', () => {
  test('ao descarregá-la, a app junta os anexos e as capturas dos pedidos', async () => {
    contaComAnexos();
    const copia = JSON.parse(JSON.stringify(app.db));
    copia.copia = { feitaEm: '2027-01-02T10:00:00.000Z', daConta: { pedidos: [{ id: 'p1', capturas: [{ id: 'cap1', tipo: 'image/jpeg', tamanho: 2 }], mensagens: [{ de: 'pessoa', texto: 'x', capturas: [{ id: 'cap2', tipo: 'image/png', tamanho: 4 }] }] }], registo: { acoes: [], passos: [] } } };
    servidor.set('cap1', new Blob(['um'])); servidor.set('cap2', new Blob(['dois']));
    app.db.properties = [];   // o que conta é a base da cópia, e não a deste aparelho
    app.api = async (m, u) => { assert.equal(m + ' ' + u, 'GET /api/tickets/copias/C1'); return copia; };
    app.CW.copiaDescarregar('C1'); await voltas();
    assert.match(ultima().b, /9 ficheiros/);
    await app.copiaGuardar();
    const dentro = await abrirFora(entregues[0].b);
    assert.equal(Buffer.from(dentro.get('Pedidos de ajuda/Pedido 1, captura 2.png')).toString(), 'dois');
    assert.deepEqual(pedidos, ['GET /api/tickets/capturas/cap1', 'GET /api/tickets/capturas/cap2']);
    const d = JSON.parse(Buffer.from([...dentro].find(([n]) => n.endsWith('.json'))[1]).toString());
    assert.equal(d.copia.daConta.pedidos[0].id, 'p1');
    assert.equal(d.copia.anexos.length, 7, 'as capturas não se repõem: não são anexos da app');
  });
});
