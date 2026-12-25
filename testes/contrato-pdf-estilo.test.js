// O contrato em PDF com o aspeto da app (web/app/contrato-pdf.js): as letras
// da app embutidas (a Geist e a Bricolage Grotesque, de web/fonts/*.ttf, como
// TrueType com o /FontFile2 e o /Length de cada stream certo), a Helvetica
// quando as letras não vêm, o rodapé «Página N de M» e «Feito com o
// Rendorium» em todas as páginas, nenhuma linha a passar a margem com as
// larguras da letra em uso, e o texto legal do modelo igual, frase a frase e
// pela mesma ordem.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { carregarApp, limpar } from './arnes.js';

const FONTES = { '/fonts/geist-400.ttf': 'geist-400.ttf', '/fonts/geist-600.ttf': 'geist-600.ttf', '/fonts/bricolage-grotesque-700.ttf': 'bricolage-grotesque-700.ttf' };
const bytesDe = (f) => fs.readFileSync(new URL('../web/fonts/' + f, import.meta.url));

/* Um elemento do DOMParser mínimo abaixo: o que o generateContractPdf lê
   (nodeType, tagName, getAttribute, childNodes, textContent,
   getElementsByTagName).
   Recebe: tagName — o nome; attrs — os atributos ({nome: valor}).
   Devolve: o elemento. */
function elemento(tagName, attrs) {
  return {
    nodeType: 1, tagName, childNodes: [],
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
    get textContent() { return this.childNodes.map((c) => c.textContent).join(''); },
    getElementsByTagName(t) {
      const out = [];
      const anda = (n) => n.childNodes.forEach((c) => { if (c.nodeType === 1) { if (c.tagName === t) out.push(c); anda(c); } });
      anda(this);
      return out;
    },
  };
}
/* Lê o CONTRACT_XML numa árvore de elementos (o arnês não traz DOMParser): sem
   a declaração e os comentários, com as etiquetas, os atributos e o texto.
   Recebe: src — o XML.
   Devolve: {documentElement}. */
function lerXml(src) {
  src = src.replace(/<\?xml[^>]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '');
  const raiz = elemento('#', {}), pilha = [raiz];
  for (const m of src.matchAll(/<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[\w-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g)) {
    const topo = pilha[pilha.length - 1];
    if (m[1]) { pilha.pop(); continue; }
    if (m[2]) {
      const a = {};
      for (const x of m[3].matchAll(/([\w-]+)="([^"]*)"/g)) a[x[1]] = x[2];
      const el = elemento(m[2], a);
      topo.childNodes.push(el);
      if (!m[4]) pilha.push(el);
      continue;
    }
    topo.childNodes.push({ nodeType: 3, textContent: m[5] });
  }
  return { documentElement: raiz.childNodes.find((n) => n.nodeType === 1) };
}

/* Uma app com o contrato C1 (duas pessoas de cada lado, inventário, chaves,
   caução e rendas antecipadas), o DOMParser mínimo e o fetch pedido.
   Recebe: fetch — o fetch do contexto; 'letras' serve as de web/fonts/, uma
   função é usada tal e qual.
   Devolve: {app, gera} — gera() gera o PDF e devolve os bytes. */
function montar(fetch) {
  const app = carregarApp({ hoje: '2026-11-09' });
  const ctx = app.__ctx;
  ctx.DOMParser = class { parseFromString(s) { return lerXml(s); } };
  ctx.fetch = fetch === 'letras' ? (url) => {
    if (!FONTES[url]) return Promise.resolve({ ok: false });
    const b = bytesDe(FONTES[url]);
    return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) });
  } : fetch;
  let guardado = null;
  ctx.downloadBytes = (nome, mime, bytes) => { guardado = bytes; };
  ctx.toast = () => {};
  limpar(app);
  app.db.owners = [
    app.normPerson({ id: 'O1', name: 'Ana Simões', gender: 'f', marital: 'Casado(a)', nationality: 'Portuguesa', cc: '123456789ZZ1', nif: '123456789', taxAddress: 'Rua A, 1\n1000-001 Lisboa', email: 'ana@exemplo.pt' }),
    app.normPerson({ id: 'O2', name: 'Beatriz Lopes', gender: 'f', nif: '234567890' }),
  ];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Rui Carvalho', gender: 'm', nif: '345678901' }), app.normPerson({ id: 'T2', name: 'Joana Pereira', gender: 'f' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Arroios', ownerIds: ['O1', 'O2'], street: 'Rua B', doorNumber: '2', postalCode: '1000-001', locality: 'Lisboa', registry: '1234', matrix: '4651' })];
  app.db.contracts = [app.normContract({ id: 'C1', propertyId: 'P1', tenantIds: ['T1', 'T2'], rent: 1250, deposit: 2500, advance: 2, payDay: 8, iban: 'PT50000201231234567890154',
    start: '2026-12-01', end: '2028-11-30',
    inventory: Array.from({ length: 40 }, (_, i) => ({ name: 'Elemento ' + (i + 1) + (i % 7 ? '' : ' com um nome comprido que tem de partir em mais do que uma linha da coluna'), qty: 1 + (i % 3), state: i % 4 ? 'usado' : 'novo' })),
    keys: [{ name: 'Porta da rua', qty: 2 }, { name: 'Caixa do correio', qty: 1 }] })];
  return { app, gera: async () => { guardado = null; await app.generateContractPdf('C1'); return guardado; } };
}

/* Os objetos do PDF pelo xref: confirma que cada desvio aponta para «n 0 obj».
   Recebe: b — os bytes (string latin-1).
   Devolve: a lista dos corpos dos objetos (o que está entre «obj» e «endobj»). */
function objetos(b) {
  const x = Number(/startxref\n(\d+)\n%%EOF$/.exec(b)[1]);
  assert.ok(b.startsWith('xref\n', x), 'o startxref aponta para o xref');
  const linhas = b.slice(x).split('\n'), n = Number(linhas[1].split(' ')[1]);
  const out = [];
  for (let i = 1; i < n; i++) {
    const off = Number(linhas[2 + i].slice(0, 10));
    assert.ok(b.startsWith(i + ' 0 obj\n', off), 'o desvio do objeto ' + i);
    out.push(b.slice(off, b.indexOf('\nendobj\n', off)));
  }
  return out;
}

/* Os textos escritos, pela ordem, com a letra, o tamanho e a posição de
   cada um, já em Unicode (os bytes são WinAnsi).
   Recebe: b — os bytes do PDF.
   Devolve: [{f, size, x, y, s}]. */
function textos(b) {
  return [...b.matchAll(/\/(F\d) ([\d.]+) Tf ([\d.-]+) ([\d.-]+) Td \(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => ({
    f: m[1], size: Number(m[2]), x: Number(m[3]), y: Number(m[4]),
    s: m[5].replace(/\\(.)/g, '$1').replace(/[\x80-\x9f]/g, (c) => WIN_UNI[c.charCodeAt(0) - 128] || c),
  }));
}
/* Um elemento do modelo sai neste contrato? O modelo="…" tem de ter o
   modelo dele e o renova="…" a renovação dele (contrato-pdf.js:ctPdfDoModelo).
   Recebe: attrs — os atributos, em texto; d — o contractData.
   Devolve: true ou false. */
function doModelo(attrs, d) {
  const m = /modelo="([^"]+)"/.exec(attrs), r = /renova="([^"]+)"/.exec(attrs);
  if (m && !m[1].split(/\s+/).includes(d['contrato.modelo'])) return false;
  return !r || r[1] === d['contrato.renova'];
}
// os símbolos de 128 a 159 do WinAnsi (o TextDecoder do node lê-os como latin-1)
const WIN_UNI = '€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ';
const RODAPE = /^(Feito com o Rendorium|Página \d+ de \d+)$/;
const paginas = (b) => (b.match(/\/Type \/Page /g) || []).length;

/* O que é de um PDF bem feito: o cabeçalho e o fim, o xref certo, o /Length de
   cada stream igual aos bytes dele, e o rodapé em todas as páginas. */
function confirmarPdf(b) {
  assert.ok(b.startsWith('%PDF-1.4\n'));
  assert.ok(b.endsWith('%%EOF'));
  for (let i = 0; i < b.length; i++) if (b.charCodeAt(i) > 255) assert.fail('um carácter por byte, na posição ' + i);
  const objs = objetos(b);
  let streams = 0;
  for (const o of objs) {
    const m = /^\d+ 0 obj\n<< \/Length (\d+)[^]*?>>\nstream\n/.exec(o);
    if (!m) continue;
    streams++;
    assert.equal(o.length - m[0].length, Number(m[1]) + '\nendstream'.length, 'o /Length bate com o stream');
    assert.ok(o.endsWith('\nendstream'));
  }
  const n = paginas(b), t = textos(b).map((x) => x.s);
  assert.ok(streams >= n, 'um stream por página, pelo menos');
  for (let p = 1; p <= n; p++) assert.equal(t.filter((s) => s === 'Página ' + p + ' de ' + n).length, 1, 'o rodapé da página ' + p);
  assert.equal(t.filter((s) => s === 'Feito com o Rendorium').length, n, 'a marca em cada página');
  return objs;
}

/* O texto do PDF é o do modelo deste contrato, frase a frase e pela mesma
   ordem: as cláusulas, os pontos e os parágrafos que saem (opcional, modelo e
   renova — contrato-pdf.js:ctPdfDoModelo), preenchidos pelo contractData.
   Recebe: app — a app; b — os bytes do PDF.
   Devolve: o texto do PDF numa linha, sem o rodapé. */
function conferirFrases(app, b) {
  const junto = textos(b).map((x) => x.s).filter((s) => !RODAPE.test(s)).join(' ').replace(/\s+/g, ' ');
  const d = app.contractData(app.contract('C1'));
  const ok = (k) => !(d[k] === '' || d[k] == null || d[k] === 0);
  const xml = app.CONTRACT_XML.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(clausula|secao|anexo)([^>]*)>([\s\S]*?)<\/\1>/g, (m, tag, attrs, inner) => {
      const o = /opcional="([^"]+)"/.exec(attrs);
      if (o && (o[1] === 'fotos' ? !d.fotos : !ok(o[1]))) return '';
      const t = /titulo="([^"]+)"/.exec(attrs);
      return (t ? '<cab>' + t[1] + '</cab>' : '') + inner;
    });
  const frases = [];
  let ncl = 0;
  for (const m of xml.matchAll(/<(n|p|destaque|item|titulo|subtitulo|cab|clausula-tit)((?:\s+[\w-]+="[^"]*")*)>([\s\S]*?)<\/\1>/g)) {
    const o = /opcional="([^"]+)"/.exec(m[2]);
    if (o && !ok(o[1])) continue;
    if (!doModelo(m[2], d)) continue;
    let s = app.fillTpl(m[3].replace(/\s+/g, ' ').trim(), d).replace(/[  ]/g, ' ');
    if (m[1] === 'subtitulo') { frases.push(...s.split(' · ')); continue; }
    frases.push(s);
  }
  // os títulos das cláusulas, como o gerador os escreve
  for (const m of app.CONTRACT_XML.matchAll(/<clausula titulo="([^"]+)"([^>]*)>/g)) {
    const o = /opcional="([^"]+)"/.exec(m[2]);
    if (o && !ok(o[1])) continue;
    ncl++;
    assert.ok(junto.includes('CLÁUSULA ' + app.ROMANOS[ncl] + ' — ' + m[1]), 'o título da cláusula ' + ncl);
  }
  assert.ok(ncl >= 15, 'as cláusulas todas: ' + ncl);
  let desde = 0;
  for (const f of frases) {
    const i = junto.indexOf(f, desde);
    assert.ok(i > -1, 'a frase, pela ordem: «' + f.slice(0, 90) + '»');
    desde = i + f.length;
  }
  assert.ok(frases.length > 70, 'todas as frases: ' + frases.length);
  return junto;
}

describe('o contrato em PDF com as letras da app', () => {
  test('embute a Geist e a Bricolage como TrueType, com o ficheiro inteiro e os nomes', async () => {
    const { app, gera } = montar('letras');
    const b = await gera();
    assert.ok(b, 'gerou');
    const objs = confirmarPdf(b);
    const fontes = objs.filter((o) => /\/Subtype \/TrueType/.test(o));
    assert.equal(fontes.length, 3, 'as três letras');
    for (const [nome, f] of [['Geist-Regular', 'geist-400.ttf'], ['Geist-SemiBold', 'geist-600.ttf'], ['BricolageGrotesque-Bold', 'bricolage-grotesque-700.ttf']]) {
      assert.ok(fontes.some((o) => new RegExp('/BaseFont /[A-Z]{6}\\+' + nome + ' /FirstChar 32 /LastChar 255 /Widths \\[(\\d+ ){223}\\d+\\]').test(o)), nome);
      const tam = bytesDe(f).length;
      const ff = objs.find((o) => o.includes('/Length ' + tam + ' /Length1 ' + tam + ' >>'));
      assert.ok(ff, 'o /FontFile2 da ' + nome + ' com o /Length1 do ficheiro');
      assert.equal(Buffer.from(ff.slice(ff.indexOf('stream\n') + 7, -'\nendstream'.length), 'latin1').equals(bytesDe(f)), true, 'os bytes da ' + nome + ' tal e qual');
    }
    assert.equal((b.match(/\/FontFile2 \d+ 0 R/g) || []).length, 3);
    assert.doesNotMatch(b, /\/BaseFont \/Helvetica/);
    assert.ok(paginas(b) >= 4, 'várias páginas: ' + paginas(b));
    assert.equal(app.pdfLetrasBytes !== null, true, 'as letras ficam em memória para o próximo PDF');
  });

  test('nenhuma linha passa a margem, medida com as larguras da letra embutida', async () => {
    const { app, gera } = montar('letras');
    const b = await gera();
    const L = app.PDF_LETRAS, peso = { F1: 'texto', F2: 'forte', F3: 'titulo' }, limite = 595.28 - 56 + 0.5;
    for (const t of textos(b)) {
      const w = app.textW(t.s, t.size, true, L[peso[t.f]].larguras);
      assert.ok(t.x + w <= limite, '«' + t.s + '» acaba em ' + (t.x + w).toFixed(1));
      assert.ok(t.x >= 56 - 0.01 && t.y >= 28, '«' + t.s + '» dentro da página');
    }
  });

  test('o texto legal é o do modelo, frase a frase e pela mesma ordem', async () => {
    const { app, gera } = montar('letras');
    const b = await gera();
    const junto = conferirFrases(app, b);
    assert.ok(junto.includes('VALOR TOTAL A ENTREGAR NA ASSINATURA: 5 000 € — 2 500 € de renda antecipada + 2 500 € de caução'));
    assert.match(junto, /1\. Os SENHORIOS dão de arrendamento/, 'o número de cada ponto vem antes dele');
    for (const s of ['Ana Simões', 'Senhoria', 'Beatriz Lopes', 'Rui Carvalho', 'Inquilino', 'Joana Pereira', 'Inquilina']) assert.ok(junto.includes(s), 'a assinatura: ' + s);
  });

  test('o «2 500 €» não parte nem vira «?»', async () => {
    const { gera } = montar('letras');
    const t = textos(await gera()).map((x) => x.s);
    assert.ok(t.every((s) => !s.includes('?')), t.filter((s) => s.includes('?')).join(' | '));
    assert.ok(t.every((s) => !/^€/.test(s)), 'nenhuma linha começa pelo €');
  });
});

describe('sem as letras, a Helvetica', () => {
  test('sem rede (o fetch falha) o PDF sai na Helvetica, inteiro e com o rodapé', async () => {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    const b = await gera();
    const objs = confirmarPdf(b);
    assert.doesNotMatch(b, /FontFile2|TrueType/);
    assert.ok(objs.some((o) => o.includes('/BaseFont /Helvetica ')));
    assert.ok(objs.some((o) => o.includes('/BaseFont /Helvetica-Bold ')));
    assert.equal(app.pdfLetrasBytes, null);
    // as quebras medem com a Helvetica: nenhuma linha passa a margem
    for (const t of textos(b)) assert.ok(t.x + app.textW(t.s, t.size, t.f !== 'F1') <= 595.28 - 56 + 0.5, '«' + t.s + '»');
  });

  test('um ficheiro que não é uma letra (a página da app no lugar dela) não entra', async () => {
    const html = Buffer.from('<!doctype html><title>Rendorium</title>');
    const { app, gera } = montar(() => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(html.buffer.slice(html.byteOffset, html.byteOffset + html.byteLength)) }));
    const b = await gera();
    confirmarPdf(b);
    assert.doesNotMatch(b, /FontFile2/);
    assert.equal(await app.pdfLetras(), null);
  });

  test('as recusas não vão buscar letras nenhumas', async () => {
    let pedidos = 0;
    const { app } = montar(() => { pedidos++; return Promise.reject(new Error('x')); });
    let dito = '';
    app.toast = (m) => { dito = m; };
    app.db.contracts[0].end = '';
    await app.generateContractPdf('C1');
    assert.equal(dito, 'Indica o início e o fim do contrato antes de gerar o PDF.');
    assert.equal(pedidos, 0);
  });
});

// KAN-76: o Anexo II (registo fotográfico) só existe com fotografias que
// existem no imóvel; sem ele, o Auto de entrega de chaves passa a Anexo II.
describe('o registo fotográfico só com fotografias', () => {
  const junto = (b) => textos(b).map((x) => x.s).filter((s) => !RODAPE.test(s)).join(' ').replace(/\s+/g, ' ');

  test('sem fotografias, nem a lista nem o anexo falam dele, e as chaves são o Anexo II', async () => {
    const { gera } = montar(() => Promise.reject(new Error('sem rede')));
    const t = junto(await gera());
    // o «Auto de Restituição, com registo fotográfico» da restituição fala do fim do contrato, e fica
    assert.doesNotMatch(t, /Registo fotográfico|REGISTO FOTOGRÁFICO|registo fotográfico anexo|nas fotografias|sem fotografias selecionadas/);
    assert.ok(t.includes('Anexo II — Auto de entrega de chaves'), 'a lista dos anexos');
    assert.ok(t.includes('ANEXO II — AUTO DE ENTREGA DE CHAVES'), 'o título do anexo');
    assert.doesNotMatch(t, /Anexo III|ANEXO III/);
    assert.ok(t.includes('no estado descrito no Inventário e no Auto de Entrega anexos'), 'a cláusula do estado');
  });

  test('uma fotografia que já foi apagada do imóvel não conta', async () => {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    app.db.contracts[0].photoIds = ['F-apagada'];
    assert.equal(app.contractData(app.contract('C1')).fotos, 0);
    const t = junto(await gera());
    assert.doesNotMatch(t, /REGISTO FOTOGRÁFICO|sem fotografias selecionadas/);
    assert.ok(t.includes('ANEXO II — AUTO DE ENTREGA DE CHAVES'));
  });

  test('com uma fotografia, o Anexo II é o registo fotográfico e as chaves o III', async () => {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    app.db.properties[0].photos = [{ id: 'F1', name: 'Sala' }];
    app.db.contracts[0].photoIds = ['F1', 'F-apagada'];
    app.__ctx.photoJpeg = async () => null;
    assert.equal(app.contractData(app.contract('C1')).fotos, 1);
    const t = junto(await gera());
    assert.ok(t.includes('Anexo II — Registo fotográfico'));
    assert.ok(t.includes('ANEXO II — REGISTO FOTOGRÁFICO'));
    assert.ok(t.includes('Anexo III — Auto de entrega de chaves'));
    assert.ok(t.includes('ANEXO III — AUTO DE ENTREGA DE CHAVES'));
    assert.ok(t.includes('no Auto de Entrega e no registo fotográfico anexos'));
  });
});

// KAN-459: o PDF sai com o modelo da finalidade (habitação permanente, não
// permanente com o motivo da transitoriedade, não habitacional com a
// renovação de cinco anos) e a cláusula da renovação segue o «renova-se?»
// do contrato (prazos.js:pzRenovaSe), em vez de dizer sempre «habitação
// permanente» e «três anos» (DL 160/2006, art. 2.º d); CC arts. 1095.º n.º 3,
// 1096.º e 1110.º n.º 3).
describe('os modelos pela finalidade (KAN-459)', () => {
  const MOTIVO = 'frequência do curso de Medicina no ano letivo de 2027/2028';
  /* Gera o PDF do C1 com o bloco fiscal dado (e as datas, se vierem).
     Recebe: fisco — o bloco fiscal; datas (opcional) — {start, end}.
     Devolve: {app, junto, dito} — o texto numa linha (ou null sem PDF) e o último toast. */
  async function gerar(fisco, datas) {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    Object.assign(app.db.contracts[0], datas || {}, { fisco: app.normFisco(fisco) });
    let dito = '';
    app.toast = (m) => { dito = m; };
    const b = await gera();
    return { app, b, dito, junto: b ? conferirFrases(app, b) : null };
  }
  const RENOVA_3 = 'a renovação automática opera por períodos de três anos';
  const PERMANENTE = 'O imóvel destina-se exclusivamente à habitação permanente dos INQUILINOS.';

  test('habitação permanente que se renova: o texto de sempre', async () => {
    const { junto } = await gerar({ estado: 'declarado', finalidade: 'hp' });
    assert.ok(junto.startsWith('CONTRATO DE ARRENDAMENTO URBANO PARA HABITAÇÃO COM PRAZO CERTO'));
    assert.ok(junto.includes(PERMANENTE));
    assert.ok(junto.includes(RENOVA_3));
    assert.doesNotMatch(junto, /não se renova|NÃO PERMANENTE|NÃO HABITACIONAL|cinco anos/);
  });

  test('habitação permanente com «Não se renova»: a cláusula diz que não se renova, e a oposição sai', async () => {
    const { junto } = await gerar({ estado: 'declarado', finalidade: 'hp', renovavel: false });
    assert.ok(junto.includes(PERMANENTE));
    assert.ok(junto.includes('2. Por estipulação das partes, o contrato não se renova automaticamente no seu termo.'));
    assert.ok(!junto.includes(RENOVA_3) && !junto.includes('podem opor-se à renovação'));
    assert.ok(junto.includes('3. Decorrido um terço do prazo'), 'a denúncia pelo inquilino fica');
  });

  test('habitação não permanente com o motivo: o título, o motivo escrito e sem renovação automática', async () => {
    const { junto } = await gerar({ estado: '', finalidade: 'hnp', motivoTransitoriedade: MOTIVO + '.' }, { start: '2027-09-01', end: '2028-06-30' });
    assert.ok(junto.startsWith('CONTRATO DE ARRENDAMENTO URBANO PARA HABITAÇÃO NÃO PERMANENTE COM PRAZO CERTO'));
    assert.ok(junto.includes('É celebrado o presente contrato de arrendamento urbano para habitação não permanente com prazo certo'));
    assert.ok(junto.includes('1. O imóvel destina-se à habitação não permanente dos INQUILINOS, pelo seguinte motivo transitório: ' + MOTIVO + '.'), 'um ponto só');
    assert.ok(junto.includes('Tratando-se de arrendamento para habitação não permanente, celebrado pelo motivo transitório indicado no presente contrato, o contrato não se renova automaticamente no seu termo.'));
    assert.ok(!junto.includes(PERMANENTE) && !junto.includes(RENOVA_3) && !junto.includes('120 dias'));
  });

  test('habitação não permanente sem o motivo: não gera e diz porquê', async () => {
    const { app, b, dito } = await gerar({ estado: '', finalidade: 'hnp' });
    assert.equal(b, null);
    assert.equal(dito, 'Falta o motivo da transitoriedade: a lei pede-o num contrato de habitação não permanente.');
    assert.equal(app.ctPdfVerificar(app.contract('C1')).falta.map((x) => x.txt).join(' | '), ['Falta o motivo da transitoriedade: a lei pede-o num contrato de habitação não permanente'].join(' | '));
  });

  test('não habitacional: o título, o fim não habitacional e a renovação de cinco anos', async () => {
    const { junto } = await gerar({ estado: 'declarado', finalidade: 'nh' });
    assert.ok(junto.startsWith('CONTRATO DE ARRENDAMENTO URBANO PARA FIM NÃO HABITACIONAL COM PRAZO CERTO'));
    assert.ok(junto.includes('o imóvel destinado a fim não habitacional sito em'));
    assert.ok(junto.includes('O imóvel destina-se exclusivamente a fim não habitacional, compatível com a utilização para que se encontra licenciado ou autorizado.'));
    assert.ok(junto.includes('o contrato renova-se automaticamente por períodos sucessivos de igual duração ou de cinco anos, se esta for inferior.'));
    assert.ok(junto.includes('Nos cinco primeiros anos após o início do contrato, os SENHORIOS não podem opor-se à renovação.'));
    assert.ok(junto.includes('salvo nos casos em que a lei dispensa essa autorização'));
    assert.ok(!junto.includes(PERMANENTE) && !junto.includes(RENOVA_3) && !/destinado a habitação|interior da habitação|uso doméstico|habitabilidade/.test(junto));
  });

  test('não habitacional celebrado antes da Lei n.º 13/2019: sem os cinco anos sem oposição (CT_LEI_13_2019)', async () => {
    const { junto } = await gerar({ estado: 'declarado', finalidade: 'nh', celebracao: '2018-06-01' });
    assert.ok(junto.includes('ou de cinco anos, se esta for inferior.'));
    assert.ok(!junto.includes('Nos cinco primeiros anos'));
  });

  test('não habitacional com «Não se renova»', async () => {
    const { junto } = await gerar({ estado: 'declarado', finalidade: 'nh', renovavel: false });
    assert.ok(junto.includes('Por estipulação das partes, o contrato não se renova automaticamente no seu termo.'));
    assert.ok(!junto.includes('cinco anos'));
  });

  test('direito real de habitação duradoura: não gera, não é um arrendamento', async () => {
    const { b, dito } = await gerar({ estado: 'declarado', finalidade: 'dhd' });
    assert.equal(b, null);
    assert.equal(dito, 'Um direito real de habitação duradoura não é um arrendamento: a app não tem modelo de contrato para ele.');
  });

  test('a folha diz o modelo na miniatura e no que vai', async () => {
    const { app } = await gerar({ estado: 'declarado', finalidade: 'nh' });
    const h = app.ctPdfFicha('C1');
    assert.match(h, /<div class="ct-pdf-mini" aria-hidden="true"><p>Contrato de arrendamento urbano para fim não habitacional com prazo certo<\/p>/);
    assert.match(h, /<p class="ct-pdf-modelo">Modelo não habitacional<\/p>/);
    const v = app.ctPdfVerificar(app.contract('C1')).vai.find((x) => x.txt === 'Modelo não habitacional');
    assert.equal(v.sub, 'A cláusula da renovação diz que se renova no fim do prazo.');
  });
});

// KAN-347: o artigo da matriz vai numa frase sua, e não dentro da do registo
// predial: a lei pede a matriz (ou a declaração de o prédio estar omisso) e
// não pede o registo (DL 160/2006, art. 3.º n.º 1 c)).
describe('a matriz sem o registo predial (KAN-347)', () => {
  /* Gera o PDF com o imóvel mudado.
     Recebe: imovel — os campos a mudar.
     Devolve: {app, junto}. */
  async function gerar(imovel) {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    Object.assign(app.db.properties[0], imovel);
    return { app, junto: conferirFrases(app, await gera()) };
  }
  const MATRIZ = 'O imóvel encontra-se inscrito na matriz predial urbana sob o artigo 4651.';

  test('sem o registo, a matriz sai na mesma', async () => {
    const { app, junto } = await gerar({ registry: '' });
    assert.ok(junto.includes('2. ' + MATRIZ));
    assert.doesNotMatch(junto, /Conservatória/);
    const av = app.ctPdfVerificar(app.contract('C1')).avisos.map((x) => x.txt);
    assert.ok(av.includes('Sem o registo predial') && !av.includes('Sem o artigo da matriz'));
  });

  test('com os dois, duas frases, o registo primeiro', async () => {
    const { junto } = await gerar({});
    assert.ok(junto.includes('2. O imóvel encontra-se descrito na Conservatória do Registo Predial sob o n.º 1234. 3. ' + MATRIZ));
  });

  test('sem a matriz, o aviso diz que a lei a pede, ou a declaração de omisso', async () => {
    const { app, junto } = await gerar({ matrix: '' });
    assert.doesNotMatch(junto, /matriz predial/);
    const a = app.ctPdfVerificar(app.contract('C1')).avisos.find((x) => x.txt === 'Sem o artigo da matriz');
    assert.ok(a, 'o aviso da matriz');
    assert.equal(a.sub, 'A lei pede no contrato o artigo da matriz predial, ou a declaração de o prédio se encontrar omisso (DL 160/2006, art. 3.º n.º 1 c)). Essa frase fica de fora.');
    assert.equal(a.act, "propModal('P1')");
  });
});

// KAN-348: os avisos da folha do PDF dizem o que a lei pede, com a fonte, e
// não impedem o PDF: a licença de utilização (DL 160/2006, arts. 2.º e) e
// 5.º n.os 2, 4 e 5), o certificado energético (DL 101-D/2020, arts. 18.º
// n.º 2 d) e e) e 29.º n.º 1 a) e c)) e a identificação das partes (DL
// 160/2006, art. 2.º a) e b)). Num edifício anterior ao RGEU, de 1951, sai a
// frase que a lei aceita: pela seleção «O prédio é anterior a 1951» da ficha,
// sem licença escrita, ou pelo «Não exigível» na licença, como se escrevia
// antes dela. O aviso de quem não tem licença aponta para a seleção.
describe('o que a lei pede, nos avisos da folha (KAN-348)', () => {
  /* Gera o PDF com o imóvel e o contrato mudados.
     Recebe: imovel — campos do imóvel; fisco (opcional) — o bloco fiscal.
     Devolve: {app, junto, avisos}. */
  async function gerar(imovel, fisco) {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    Object.assign(app.db.properties[0], imovel);
    if (fisco) app.db.contracts[0].fisco = app.normFisco(fisco);
    const b = await gera();
    assert.ok(b, 'o PDF gera-se');
    const avisos = app.ctPdfVerificar(app.contract('C1')).avisos;
    return { app, junto: conferirFrases(app, b), avisos, aviso: (t) => (avisos.find((x) => x.txt === t) || {}).sub };
  }
  const LICENCA = 'A lei pede no contrato a licença de utilização (o número, a data e quem a emitiu), ou a referência a não ser exigível (DL 160/2006, art. 2.º e)), e arrendar sem ela pode dar uma coima (art. 5.º n.º 5). Num edifício construído antes do Regulamento Geral das Edificações Urbanas, de 7 de agosto de 1951, não é exigível para habitação: liga «O prédio é anterior a 1951» na ficha do imóvel, por baixo da licença, e junta ao contrato um documento autêntico com a data da construção.';
  const CERT = 'A lei pede, em regra, o certificado energético, e uma cópia entregue ao inquilino antes de assinar (DL 101-D/2020, art. 29.º n.º 1 a) e c)). Não é preciso, por exemplo, ao arrendar a tua residência habitual por menos de quatro meses, ou a quem já era o inquilino logo antes (art. 18.º n.º 2 d) e e)). Essa frase fica de fora.';
  const NAO_EXIGIVEL = 'A licença de utilização não é exigível, por a construção do edifício ser anterior à entrada em vigor do Regulamento Geral das Edificações Urbanas, aprovado pelo Decreto-Lei n.º 38382, de 7 de agosto de 1951, sendo anexado ao presente contrato documento autêntico que demonstra a data de construção.';

  test('sem licença nem certificado: os avisos dizem a lei, e o PDF sai', async () => {
    const { aviso } = await gerar({ licence: '', energyCert: '' });
    assert.equal(aviso('Sem licença de utilização'), LICENCA + ' Essa frase fica de fora.');
    assert.equal(aviso('Sem certificado energético'), CERT);
  });

  test('no não habitacional, sem licença, também a autorização da câmara', async () => {
    const { aviso } = await gerar({ licence: '' }, { estado: 'declarado', finalidade: 'nh' });
    assert.equal(aviso('Sem licença de utilização'), LICENCA + ' Num arrendamento não habitacional de um imóvel sem licença, a lei pede também a autorização prévia da câmara municipal (art. 5.º n.º 4). Essa frase fica de fora.');
  });

  test('«Não exigível»: a frase do edifício anterior a 1951, o documento nos anexos, e o aviso lembra-o', async () => {
    for (const lic of ['Não exigível', 'não é exigivel (prédio de 1940)']) {
      const { junto, aviso } = await gerar({ licence: lic });
      assert.ok(junto.includes(NAO_EXIGIVEL), lic);
      assert.ok(!/titulada por/i.test(junto), 'não diz «titulada por ' + lic + '»');
      assert.ok(junto.includes('Documento autêntico que demonstra a data de construção do edifício'), 'nos anexos');
      assert.equal(aviso('Licença não exigível'), 'O contrato diz que o edifício é anterior ao Regulamento Geral das Edificações Urbanas, de 1951. Junta-lhe um documento autêntico que prove a data da construção (DL 160/2006, art. 5.º n.º 2).');
      assert.equal(aviso('Sem licença de utilização'), undefined);
    }
    // uma licença a sério não é «não exigível»
    const { junto } = await gerar({ licence: 'Alvará n.º 12/1990, da Câmara Municipal de Lisboa' });
    assert.ok(junto.includes('titulada por Alvará n.º 12/1990') && !junto.includes(NAO_EXIGIVEL) && !junto.includes('Documento autêntico'));
  });

  test('a seleção do prédio anterior a 1951, sem licença: o mesmo PDF e o mesmo aviso que o «Não exigível»', async () => {
    for (const fisco of [undefined, { estado: 'declarado', finalidade: 'nh' }]) {
      const texto = await gerar({ licence: 'Não exigível' }, fisco), sel = await gerar({ licence: '', anterior1951: true }, fisco);
      assert.equal(sel.junto, texto.junto);
      assert.equal(sel.aviso('Licença não exigível'), texto.aviso('Licença não exigível'));
      assert.ok(sel.junto.includes('A licença de utilização não é exigível') && !/titulada por/i.test(sel.junto));
      assert.equal(sel.aviso('Sem licença de utilização'), undefined);
    }
    assert.ok((await gerar({ licence: '', anterior1951: true })).junto.includes(NAO_EXIGIVEL));
  });

  test('com a seleção ligada e uma licença a sério, ganha a licença', async () => {
    const { junto, aviso } = await gerar({ licence: 'Alvará n.º 12/1990', anterior1951: true });
    assert.ok(junto.includes('titulada por Alvará n.º 12/1990') && !junto.includes(NAO_EXIGIVEL) && !junto.includes('Documento autêntico'));
    assert.equal(aviso('Licença não exigível'), undefined);
    assert.equal(aviso('Sem licença de utilização'), undefined);
  });

  test('o «Completar» dos avisos da licença abre a ficha nela; fora de Portugal não se aponta para uma seleção que lá não está', async () => {
    assert.equal((await gerar({ licence: '' })).avisos.find((x) => x.txt === 'Sem licença de utilização').act, "imvAbrirNoCampo('P1','p_licence')");
    assert.equal((await gerar({ anterior1951: true })).avisos.find((x) => x.txt === 'Licença não exigível').act, "imvAbrirNoCampo('P1','p_licence')");
    assert.doesNotMatch((await gerar({ licence: '', pais: 'Espanha' })).aviso('Sem licença de utilização'), /anterior a 1951/);
  });

  test('as partes: a lei pede o CC e o NIF de cada uma e a morada do senhorio; a do inquilino não', async () => {
    const { aviso } = await gerar({});
    const LEI = 'A lei pede no contrato o nome, o número de identificação civil e o NIF de cada parte, e o domicílio do senhorio (DL 160/2006, art. 2.º a) e b)). Vai só o que está preenchido.';
    assert.equal(aviso('Beatriz Lopes sem n.º do CC e morada fiscal'), LEI, 'uma senhoria sem o CC');
    assert.equal(aviso('Rui Carvalho sem n.º do CC e morada fiscal'), LEI, 'um inquilino sem o CC');
    assert.equal(aviso('Joana Pereira sem n.º do CC, NIF e morada fiscal'), LEI);
  });

  test('um inquilino só sem a morada fiscal: sem a frase da lei', async () => {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    Object.assign(app.db.tenants[0], { cc: '11111111', nif: '345678901', taxAddress: '' });
    Object.assign(app.db.owners[1], { cc: '22222222', taxAddress: '' });
    await gera();
    const av = app.ctPdfVerificar(app.contract('C1')).avisos;
    assert.equal(av.find((x) => x.txt === 'Rui Carvalho sem morada fiscal').sub, 'Vai só o que está preenchido.');
    assert.match(av.find((x) => x.txt === 'Beatriz Lopes sem morada fiscal').sub, /^A lei pede no contrato .* o domicílio do senhorio/, 'a do senhorio, sim');
  });
});

// O «Celebrado … no dia» do PDF escreve a celebração do bloco fiscal, quando
// existe, e senão o dia de hoje; a renovação e os cinco anos sem oposição
// decidem-se pela mesma data que o PDF escreve (DL 160/2006, art. 2.º g)):
// o documento não afirma uma data e aplica o regime de outra.
describe('a data da celebração que o PDF escreve decide a renovação e os cinco anos', () => {
  /* Gera o PDF do C1 com o contrato mudado.
     Recebe: extra — campos do contrato (fisco já normalizado aqui).
     Devolve: {app, junto}. */
  async function gerar(extra) {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    Object.assign(app.db.contracts[0], extra, { fisco: app.normFisco(extra.fisco) });
    const b = await gera();
    assert.ok(b, 'o PDF gera-se');
    return { app, junto: conferirFrases(app, b) };
  }

  test('um contrato antigo com a celebração no bloco fiscal: escreve-a, e sem os cinco anos de 2019', async () => {
    const { junto } = await gerar({ start: '2018-07-01', end: '2021-06-30', fisco: { estado: 'declarado', finalidade: 'nh', celebracao: '2018-06-15' } });
    assert.ok(junto.includes('Celebrado em Lisboa, no dia 15 de junho de 2018,'), 'a celebração do bloco fiscal');
    assert.ok(!junto.includes('9 de novembro de 2026'), 'e não o dia de hoje');
    assert.ok(!junto.includes('Nos cinco primeiros anos'), 'celebrado antes da Lei n.º 13/2019');
  });

  test('sem a celebração no bloco fiscal: escreve o dia de hoje, e decide por ele (e não pelo início)', async () => {
    const { app, junto } = await gerar({ start: '2015-07-01', end: '2027-06-30', fisco: { estado: 'declarado', finalidade: 'nh' } });
    assert.ok(junto.includes('Celebrado em Lisboa, no dia 9 de novembro de 2026,'));
    assert.ok(junto.includes('Nos cinco primeiros anos após o início do contrato, os SENHORIOS não podem opor-se à renovação.'), 'um contrato celebrado hoje tem os cinco anos');
    // uma hnp de 2015 sem a celebração lê-se celebrada hoje: com o motivo escrito, não se renova
    const h = await gerar({ start: '2015-07-01', end: '2027-06-30', fisco: { estado: 'declarado', finalidade: 'hnp', motivoTransitoriedade: 'Erasmus' } });
    assert.ok(h.junto.includes('Tratando-se de arrendamento para habitação não permanente, celebrado pelo motivo transitório indicado no presente contrato, o contrato não se renova automaticamente no seu termo.'));
    assert.equal(h.app.ctPdfVerificar(h.app.contract('C1')).vai.find((x) => /^Modelo/.test(x.txt)).sub, 'A cláusula da renovação diz que não se renova no fim do prazo.', 'a folha diz o mesmo');
    assert.equal(app.ctPdfCelebracao({ start: '2015-07-01', fisco: { celebracao: 'ontem' } }), '2026-11-09', 'uma celebração que não é data não conta');
  });
});

// O não habitacional com «Não se renova» e menos de cinco anos: o CC art.
// 1110.º n.º 3 deixa estipular a não renovação, mas o n.º 4 tira ao senhorio
// a oposição nos cinco primeiros anos, e os tribunais leem-no de duas
// maneiras. A folha do PDF di-lo num aviso, que não impede de gerar.
describe('o não habitacional que não se renova antes dos cinco anos', () => {
  const AVISO = 'A lei diz que, nos cinco primeiros anos, o senhorio não pode opor-se à renovação (Código Civil, art. 1110.º n.º 4). Há tribunais que aceitam a cláusula de não renovação e quem entenda que ela não afasta os cinco anos. Confirma com um jurista.';
  /* O aviso da folha para o C1 com o bloco fiscal e as datas dados.
     Recebe: fisco; datas (opcional). Devolve: {sub, b} — o texto do aviso (ou undefined) e os bytes do PDF. */
  async function aviso(fisco, datas) {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    Object.assign(app.db.contracts[0], datas || {}, { fisco: app.normFisco(fisco) });
    const a = app.ctPdfVerificar(app.contract('C1')).avisos.find((x) => x.txt === 'Não renovar antes dos cinco anos');
    return { sub: a && a.sub, act: a && a.act, b: await gera() };
  }

  test('nh, «Não se renova», dois anos: o aviso, e o PDF gera', async () => {
    const r = await aviso({ estado: 'declarado', finalidade: 'nh', renovavel: false });
    assert.equal(r.sub, AVISO);
    assert.equal(r.act, "ctModal('C1')");
    assert.ok(r.b, 'não impede o PDF');
  });

  test('sem o aviso: nh que se renova, nh de cinco anos ou mais, e a habitação que não se renova', async () => {
    assert.equal((await aviso({ estado: 'declarado', finalidade: 'nh' })).sub, undefined);
    assert.equal((await aviso({ estado: 'declarado', finalidade: 'nh', renovavel: false }, { start: '2026-12-01', end: '2031-12-01' })).sub, undefined, 'cinco anos certos');
    assert.equal((await aviso({ estado: 'declarado', finalidade: 'hp', renovavel: false })).sub, undefined);
  });
});

// Um não habitacional num prédio sem licença, por ser anterior a 1951, pede
// também a autorização prévia da câmara municipal (DL 160/2006, art. 5.º
// n.º 4): a frase da licença e os Anexos dizem-no.
describe('a licença «Não exigível» no não habitacional', () => {
  const CAMARA = 'Autorização prévia da câmara municipal para o arrendamento para fim não habitacional';
  /* Gera o PDF com a licença «Não exigível» e a finalidade dada.
     Recebe: finalidade. Devolve: o texto do PDF numa linha. */
  async function gerar(finalidade) {
    const { app, gera } = montar(() => Promise.reject(new Error('sem rede')));
    app.db.properties[0].licence = 'Não exigível';
    app.db.contracts[0].fisco = app.normFisco({ estado: 'declarado', finalidade });
    return conferirFrases(app, await gera());
  }

  test('nh: a frase pede a autorização da câmara, e os Anexos listam-na', async () => {
    const junto = await gerar('nh');
    assert.ok(junto.includes('sendo anexados ao presente contrato documento autêntico que demonstra a data de construção e a autorização prévia da câmara municipal para o arrendamento para fim não habitacional.'));
    assert.ok(junto.includes('Documento autêntico que demonstra a data de construção do edifício'));
    assert.ok(junto.includes(CAMARA));
  });

  test('habitação: a frase de sempre, sem a câmara', async () => {
    const junto = await gerar('hp');
    assert.ok(junto.includes('sendo anexado ao presente contrato documento autêntico que demonstra a data de construção.'));
    assert.ok(!junto.includes('câmara municipal'));
  });
});
