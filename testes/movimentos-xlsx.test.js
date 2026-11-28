// KAN-175: a exportação dos movimentos é uma folha de cálculo .xlsx
// (copias.js:movimentosXlsx), como a do Anexo F (KAN-126-8): o CSV abria mal
// no Google Sheets do telemóvel. Uma folha «Movimentos» com as colunas de
// sempre, pela mesma ordem e com os mesmos nomes; os valores como números,
// a data como texto AAAA-MM-DD, o resto como texto, com os acentos certos.
// O escritor de .xlsx passou do fisco-exportar.js para a base
// (copias.js:xlsxBytes), e o Anexo F sai igual byte a byte ao de antes.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, carregarBase, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-11-28' });
afterEach(() => repor(app));

const COLUNAS = ['data', 'descricao', 'tipo', 'valor', 'imovel', 'pago_por', 'recebido_por', 'divisao', 'quarto', 'inquilinos', 'categoria', 'subcategoria', 'etiquetas', 'credor', 'comentarios', 'capital', 'juros', 'selo',
  'mes_renda', 'retencao', 'recibo', 'coluna_irs', 'contrato_fisco', 'contrato_at'];

/* os ficheiros de um zip sem compressão (o método 0): {nome: texto} */
function lerZip(b) {
  const u = Buffer.from(b), out = {};
  let p = 0;
  while (u.readUInt32LE(p) === 0x04034b50) {
    assert.equal(u.readUInt16LE(p + 8), 0, 'sem compressão (STORE)');
    const tam = u.readUInt32LE(p + 18), ln = u.readUInt16LE(p + 26), le = u.readUInt16LE(p + 28);
    const nome = u.slice(p + 30, p + 30 + ln).toString('utf8'), ini = p + 30 + ln + le;
    out[nome] = u.slice(ini, ini + tam).toString('utf8');
    p = ini + tam;
  }
  return out;
}

const desXml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/* A folha 1 do .xlsx como linhas de células: {ref, tipo: 's'|'n', v (texto ou número), estilo}.
   Recebe: z — os ficheiros do zip (lerZip).
   Devolve: [[célula|undefined]] — as colunas pela letra. */
function lerFolha(z) {
  const textos = [...z['xl/sharedStrings.xml'].matchAll(/<si><t xml:space="preserve">([\s\S]*?)<\/t><\/si>/g)].map((m) => desXml(m[1]));
  const col = (ref) => [...ref.replace(/\d+$/, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  return [...z['xl/worksheets/sheet1.xml'].matchAll(/<row r="(\d+)">([\s\S]*?)<\/row>/g)].map((r) => {
    const linha = [];
    for (const c of r[2].matchAll(/<c r="([A-Z]+\d+)"( t="s")?(?: s="(\d)")?><v>([^<]*)<\/v><\/c>/g)) {
      linha[col(c[1])] = c[2] ? { ref: c[1], tipo: 's', v: textos[Number(c[4])], estilo: c[3] } : { ref: c[1], tipo: 'n', v: Number(c[4]), estilo: c[3] };
    }
    return linha;
  });
}

/* A Ana, a Casa da Conceição com o João, um contrato declarado (o número na
   AT com um zero à esquerda), uma renda com retenção, uma despesa de
   condomínio e uma prestação com capital e juros. */
function semear() {
  const db = limpar(app);
  app.CW = { user: { id: 'ana' }, _esperaFim: true };
  app.render = () => {};
  db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  db.tenants.push(app.normPerson({ id: 'jo', name: 'João Gonçalves', nif: '123456789' }));
  db.properties.push(app.normProp({ id: 'v1', name: 'Casa da Conceição', ownerIds: ['ana'], freguesiaCodigo: '110621', tipoPredio: 'U', comproprietariosFora: [] }));
  db.contracts.push(app.normContract({ id: 'C1', name: 'Conceição', propertyId: 'v1', tenantIds: ['jo'], rent: 1037.5, active: true, start: '2024-01-01', fisco: { estado: 'declarado', numero: '0101010', finalidade: 'hp' } }));
  db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', label: 'Renda de março', amount: 1037.5, propertyId: 'v1', contractId: 'C1', recibo: true, retencao: 259.38, periodo: '2026-03', toId: 'ana', date: '2026-03-05' }));
  db.transactions.push(app.normTx({ kind: 'expense', category: 'Condomínio', label: 'Quota do condomínio «março»', amount: 480.25, propertyId: 'v1', paidBy: 'ana', notes: '=HYPERLINK("http://mau","clica")', date: '2026-03-10' }));
}

/* Exporta e devolve o que o download recebeu: {nome, mime, bytes, z, linhas}. */
function exportar(a = app) {
  let visto = null;
  a.download = (nome, mime, bytes) => { visto = { nome, mime, bytes }; };
  a.toast = () => {};
  a.movimentosXlsx();
  assert.ok(visto, 'chamou o download');
  const z = lerZip(visto.bytes);
  return Object.assign(visto, { z, linhas: lerFolha(z) });
}

describe('KAN-175 · os movimentos numa folha de cálculo .xlsx', () => {
  beforeEach(semear);

  test('descarrega movimentos-imobiliarios.xlsx, em bytes, com o tipo da folha de cálculo', () => {
    const v = exportar();
    assert.equal(v.nome, 'movimentos-imobiliarios.xlsx');
    assert.equal(v.mime, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    assert.ok(ArrayBuffer.isView(v.bytes), 'bytes (Uint8Array), e não texto: sem a marca de ordem de bytes do CSV');
    assert.deepEqual([v.bytes[0], v.bytes[1]], [0x50, 0x4b], 'um zip (PK)');
  });

  test('o nome antigo (downloadCsv), que o cabeçalho dos Movimentos ainda chama, exporta a mesma folha', () => {
    let visto = null;
    app.download = (nome) => { visto = nome; };
    app.toast = () => {};
    app.downloadCsv();
    assert.equal(visto, 'movimentos-imobiliarios.xlsx');
  });

  test('uma folha só, «Movimentos», com o cabeçalho de sempre a negrito e fixo no topo', () => {
    const { z, linhas } = exportar();
    assert.deepEqual([...z['xl/workbook.xml'].matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]), ['Movimentos']);
    assert.deepEqual(linhas[0].map((c) => c.v), COLUNAS, 'os nomes e a ordem do CSV de antes');
    assert.ok(linhas[0].every((c) => c.tipo === 's' && c.estilo === '1'), 'texto a negrito');
    assert.match(z['xl/worksheets/sheet1.xml'], /<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/);
    assert.equal(linhas.length, 1 + app.db.transactions.length, 'uma linha por movimento');
  });

  test('uma renda: a data como texto AAAA-MM-DD, o valor e a retenção como números, o recibo, o mês e o contrato', () => {
    const { linhas } = exportar();
    const c = (l, k) => l[COLUNAS.indexOf(k)];
    const r = linhas.find((l) => c(l, 'descricao') && c(l, 'descricao').v === 'Renda de março');
    assert.ok(r, 'a linha da renda');
    assert.deepEqual([c(r, 'data').tipo, c(r, 'data').v], ['s', '2026-03-05']);
    assert.deepEqual([c(r, 'valor').tipo, c(r, 'valor').v, c(r, 'valor').estilo], ['n', 1037.5, '2'], 'um número com o formato das duas casas');
    assert.deepEqual([c(r, 'retencao').tipo, c(r, 'retencao').v], ['n', 259.38]);
    assert.equal(c(r, 'imovel').v, 'Casa da Conceição');
    assert.equal(c(r, 'inquilinos').v, 'João Gonçalves');
    assert.equal(c(r, 'recebido_por').v, 'Ana');
    assert.equal(c(r, 'mes_renda').v, '2026-03');
    assert.equal(c(r, 'recibo').v, 'sim');
    assert.equal(c(r, 'contrato_fisco').v, 'declarado');
    assert.deepEqual([c(r, 'contrato_at').tipo, c(r, 'contrato_at').v], ['s', '0101010'], 'o n.º na AT como texto, com o zero à esquerda');
    assert.equal(c(r, 'coluna_irs'), undefined, 'uma renda não tem coluna de gasto: a célula vazia');
    assert.equal(c(r, 'capital'), undefined, 'sem capital: vazia, e não 0');
  });

  test('uma despesa: a coluna do Anexo F pelo nome, o valor como número, e uma nota começada por = fica texto', () => {
    const { z, linhas } = exportar();
    const c = (l, k) => l[COLUNAS.indexOf(k)];
    const d = linhas.find((l) => c(l, 'descricao') && c(l, 'descricao').v === 'Quota do condomínio «março»');
    assert.ok(d, 'a linha da despesa, com os acentos e as aspas angulares');
    assert.equal(c(d, 'coluna_irs').v, 'Condomínio');
    assert.equal(c(d, 'categoria').v, 'Condomínio');
    assert.deepEqual([c(d, 'valor').tipo, c(d, 'valor').v], ['n', 480.25]);
    assert.equal(c(d, 'pago_por').v, 'Ana');
    assert.equal(c(d, 'recibo'), undefined, 'o recibo só nas rendas');
    assert.equal(c(d, 'comentarios').v, '=HYPERLINK("http://mau","clica")', 'tal e qual, sem a plica do CSV');
    assert.equal(c(d, 'comentarios').tipo, 's', 'um texto partilhado, nunca uma fórmula');
    assert.doesNotMatch(z['xl/worksheets/sheet1.xml'], /<f>|<f /, 'nenhuma célula é uma fórmula');
  });

  test('os acentos chegam em UTF-8 (os textos partilhados), e um valor negativo é um número', () => {
    app.db.transactions.push(app.normTx({ kind: 'expense', category: 'Manutenção e reparações', label: 'Devolução', amount: -50, propertyId: 'v1', date: '2026-04-01' }));
    const { z, linhas } = exportar();
    const sst = z['xl/sharedStrings.xml'];
    for (const t of ['Casa da Conceição', 'João Gonçalves', 'Quota do condomínio «março»', 'Manutenção e reparações']) assert.ok(sst.includes('<t xml:space="preserve">' + t + '</t>'), t);
    const neg = linhas.find((l) => l[1] && l[1].v === 'Devolução');
    assert.deepEqual([neg[3].tipo, neg[3].v], ['n', -50]);
  });

  test('uma prestação leva o capital e os juros como números', () => {
    app.db.transactions.push(app.normTx({ kind: 'expense', category: 'Hipoteca', label: 'Prestação', amount: 700, principal: 450.4, interest: 249.6, propertyId: 'v1', date: '2026-04-02' }));
    const { linhas } = exportar();
    const l = linhas.find((x) => x[1] && x[1].v === 'Prestação');
    assert.deepEqual([l[COLUNAS.indexOf('capital')].v, l[COLUNAS.indexOf('juros')].v], [450.4, 249.6]);
    assert.ok([l[COLUNAS.indexOf('capital')], l[COLUNAS.indexOf('juros')]].every((x) => x.tipo === 'n'));
  });

  test('o download passa os bytes ao Blob tal e qual, sem a marca de ordem de bytes (o caminho do Android e do browser)', async () => {
    const blobs = [];
    app.descarregarBlob = (b, nome) => blobs.push({ b, nome });
    app.toast = () => {};
    app.movimentosXlsx();
    assert.equal(blobs.length, 1);
    assert.equal(blobs[0].nome, 'movimentos-imobiliarios.xlsx');
    const u = new Uint8Array(await blobs[0].b.arrayBuffer());
    assert.deepEqual([u[0], u[1], u[2], u[3]], [0x50, 0x4b, 0x03, 0x04], 'começa no zip, sem EF BB BF');
    assert.equal(blobs[0].b.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    assert.ok(lerFolha(lerZip(u)).length > 1, 'e lê-se');
  });
});

describe('KAN-175 · a base exporta sem a Declaração', () => {
  test('sem nenhum serviço, a folha sai na mesma, com a coluna do IRS pela regra da categoria', () => {
    const base = carregarBase({ hoje: '2026-11-28' });
    const db = limpar(base);
    db.properties.push(base.normProp({ id: 'v1', name: 'T1 Porto' }));
    db.transactions.push(base.normTx({ kind: 'expense', category: 'Condomínio', label: 'Quota', amount: 60, propertyId: 'v1', date: '2026-02-01' }));
    const { linhas } = exportar(base);
    assert.deepEqual(linhas[0].map((c) => c.v), COLUNAS);
    assert.equal(linhas[1][COLUNAS.indexOf('coluna_irs')].v, 'Condomínio');
    assert.deepEqual([linhas[1][3].tipo, linhas[1][3].v], ['n', 60]);
  });
});

/* O escritor de antes (fisco-exportar.js até KAN-175), tal e qual, para
   provar que o Anexo F, agora pelo escritor da base, sai com os mesmos bytes. */
function xlsxDeAntes(folhas) {
  const fiscoXml = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const fiscoXlsxColuna = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/';
  const textos = [], idx = new Map();
  const sst = (v) => { if (!idx.has(v)) { idx.set(v, textos.length); textos.push(v); } return idx.get(v); };
  const cel = (c, ref, cab) => {
    if (!c) return '';
    if (c.t === 'n') return `<c r="${ref}" s="${c.casas === undefined || c.casas === 2 ? 2 : 0}"><v>${c.v}</v></c>`;
    if (c.v === '') return '';
    return `<c r="${ref}" t="s"${cab ? ' s="1"' : ''}><v>${sst(c.v)}</v></c>`;
  };
  const folhaXml = (f) => {
    const linhas = f.linhas.map((l, i) => `<row r="${i + 1}">${l.map((c, j) => cel(c, fiscoXlsxColuna(j) + (i + 1), i === 0)).join('')}</row>`).join('');
    const cols = (f.larguras || []).map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join('');
    return X + `<worksheet xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships">`
      + `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      + (cols ? `<cols>${cols}</cols>` : '') + `<sheetData>${linhas}</sheetData></worksheet>`;
  };
  const sheets = folhas.map((f, i) => ({ nome: 'xl/worksheets/sheet' + (i + 1) + '.xml', texto: folhaXml(f) }));
  const ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const ficheiros = [
    { nome: '[Content_Types].xml', texto: X + `<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
      + `<Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${ct}.sharedStrings+xml"/>`
      + folhas.map((f, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}.worksheet+xml"/>`).join('') + `</Types>` },
    { nome: '_rels/.rels', texto: X + `<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nome: 'xl/workbook.xml', texto: X + `<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheets>`
      + folhas.map((f, i) => `<sheet name="${fiscoXml(f.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + `</sheets></workbook>` },
    { nome: 'xl/_rels/workbook.xml.rels', texto: X + `<Relationships xmlns="${NS}package/2006/relationships">`
      + folhas.map((f, i) => `<Relationship Id="rId${i + 1}" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
      + `<Relationship Id="rId${folhas.length + 1}" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/>`
      + `<Relationship Id="rId${folhas.length + 2}" Type="${NS}officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>` },
    { nome: 'xl/styles.xml', texto: X + `<styleSheet xmlns="${NS}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>`
      + `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>`
      + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
      + `<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>`
      + `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
    ...sheets,
    { nome: 'xl/sharedStrings.xml', get texto() { return X + `<sst xmlns="${NS}spreadsheetml/2006/main" count="${textos.length}" uniqueCount="${textos.length}">` + textos.map((t) => `<si><t xml:space="preserve">${fiscoXml(t)}</t></si>`).join('') + `</sst>`; } },
  ];
  const crc = (b) => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const enc = new TextEncoder(), partes = [], centrais = []; let pos = 0;
  const u16 = (n) => [n & 255, (n >>> 8) & 255], u32 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
  const hora = 0, dia = ((2026 - 1980) << 9) | (1 << 5) | 1;
  ficheiros.forEach((f) => {
    const nome = enc.encode(f.nome), dados = enc.encode(f.texto), c = crc(dados);
    const cab = Uint8Array.from([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(hora), ...u16(dia), ...u32(c), ...u32(dados.length), ...u32(dados.length), ...u16(nome.length), ...u16(0)]);
    centrais.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(hora), ...u16(dia), ...u32(c), ...u32(dados.length), ...u32(dados.length), ...u16(nome.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(pos)]), nome);
    partes.push(cab, nome, dados); pos += cab.length + nome.length + dados.length;
  });
  const tamC = centrais.reduce((s, x) => s + x.length, 0);
  const fim = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(ficheiros.length), ...u16(ficheiros.length), ...u32(tamC), ...u32(pos), ...u16(0)]);
  return Buffer.concat(partes.concat(centrais, [fim]));
}

describe('KAN-175 · o Anexo F pelo escritor da base, igual byte a byte', () => {
  beforeEach(semear);

  test('os bytes do .xlsx do Anexo F são os do escritor de antes, para os mesmos dados', () => {
    for (let m = 1; m <= 11; m++) app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 1037.5, propertyId: 'v1', contractId: 'C1', recibo: true, date: '2026-' + String(m).padStart(2, '0') + '-05' }));
    for (const ano of [2025, 2026]) {
      const r = app.resumoFiscal(ano);
      const agora = Buffer.from(app.fiscoXlsxBytes(r)), antes = xlsxDeAntes(app.fiscoXlsxFolhas(r));
      assert.ok(agora.length > 1000, ano + ': um ficheiro a sério');
      assert.ok(agora.equals(antes), ano + ': ' + agora.length + ' bytes agora, ' + antes.length + ' antes');
    }
  });

  test('a folha dos movimentos sai pelo mesmo escritor (xlsxBytes)', () => {
    const v = exportar();
    assert.ok(Buffer.from(v.bytes).equals(xlsxDeAntes([app.movimentosFolha()])));
  });
});
