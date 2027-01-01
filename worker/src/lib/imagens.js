/* Os corpos com imagens e ficheiros que chegam ao worker: ler até um teto e
   conhecer o tipo pelos próprios bytes. Usam-nos as capturas dos tickets de
   QA (rotas/qa.js), que só aceitam imagens, e os anexos do kanban
   (rotas/kanban.js), que aceitam também os ficheiros de TIPOS_DOS_ANEXOS — e
   vivem aqui, e não numa das duas rotas, porque a do QA também chama a do
   kanban (o cartão de cada ticket): com estas funções lá, as duas
   importavam-se uma à outra (testes/quatro-olhos.test.js não deixa ciclos).
   O scripts/kanban.mjs lê daqui o tipo de cada anexo que descarrega. */

/* Lê o corpo de um pedido até um teto, aos bocados, e desiste logo que o
   passa — um corpo sem Content-Length (ou com um que mente) não chega a
   encher a memória do worker.
   Recebe: request — o pedido; teto — o máximo de bytes.
   Devolve: promessa dos bytes (Uint8Array, vazio sem corpo), ou null quando
   passam do teto. */
export async function lerAte(request, teto) {
  if (!request.body) return new Uint8Array(0);
  const leitor = request.body.getReader();
  const partes = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > teto) {
      try { await leitor.cancel(); } catch (e) { /* já fechado */ }
      return null;
    }
    partes.push(value);
  }
  const out = new Uint8Array(total);
  let i = 0;
  for (const p of partes) { out.set(p, i); i += p.byteLength; }
  return out;
}

/* O tipo de uma imagem pelos primeiros bytes (a assinatura), sem confiar no
   que o pedido diz: PNG (89 50 4E 47 0D 0A 1A 0A), JPEG (FF D8 FF) ou WebP
   (RIFF….WEBP).
   Recebe: b — os bytes (Uint8Array).
   Devolve: 'image/png', 'image/jpeg' ou 'image/webp', ou null se não for
   nenhuma delas. */
export function tipoDaImagem(b) {
  const tem = (bs, de) => bs.every((x, i) => b[(de || 0) + i] === x);
  if (b.length >= 8 && tem([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (b.length >= 3 && tem([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (b.length >= 12 && tem([0x52, 0x49, 0x46, 0x46]) && tem([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

/* Uma imagem só com o que é preciso para a desenhar, e as medidas que o
   cabeçalho diz. Saem os metadados, que numa fotografia trazem o lugar, a hora
   e o aparelho, e tudo o que venha depois do fim da imagem. Ficam o perfil de
   cor e, num JPEG, a orientação: sem ela a fotografia aparecia deitada.
   Recebe: b — os bytes (Uint8Array); tipo — o do tipoDaImagem.
   Devolve: {bytes, largura, altura}, ou null quando a imagem está partida ou
   não diz as medidas. */
export function imagemSemMetadados(b, tipo) {
  const r = (tipo === 'image/png' ? partesDoPng : tipo === 'image/jpeg' ? partesDoJpeg : partesDoWebp)(b);
  if (!r || !(r.largura > 0) || !(r.altura > 0)) return null;
  const bytes = new Uint8Array(r.partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of r.partes) { bytes.set(p, i); i += p.length; }
  if (tipo === 'image/webp') new DataView(bytes.buffer).setUint32(4, bytes.length - 8, true);
  return { bytes, largura: r.largura, altura: r.altura };
}

// Os blocos de um PNG que o desenham; os outros (texto, EXIF, hora, privados) saem.
const BLOCOS_DO_PNG = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'bKGD', 'pHYs', 'gAMA', 'cHRM', 'sRGB', 'sBIT', 'iCCP', 'cICP', 'mDCV', 'cLLI']);
// Os de um WebP.
const BLOCOS_DO_WEBP = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP']);

/* Recebe: b — os bytes; i — onde começa; n — quantos.
   Devolve: esses bytes como texto, um carácter por byte. */
function letras(b, i, n) { return String.fromCharCode.apply(null, b.subarray(i, i + n)); }

/* Os blocos de um PNG que ficam: o IHDR primeiro, com as medidas, e até ao IEND.
   Recebe: b — os bytes.
   Devolve: {partes, largura, altura}, ou null se não chega ao fim. */
function partesDoPng(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), partes = [b.subarray(0, 8)];
  if (b.length < 33 || letras(b, 12, 4) !== 'IHDR') return null;
  for (let i = 8; i + 12 <= b.length;) {
    const nome = letras(b, i + 4, 4), fim = i + 12 + v.getUint32(i);
    if (fim > b.length) return null;
    if (BLOCOS_DO_PNG.has(nome)) partes.push(b.subarray(i, fim));
    if (nome === 'IEND') return { partes, largura: v.getUint32(16), altura: v.getUint32(20) };
    i = fim;
  }
  return null;
}

/* Os segmentos de um JPEG que ficam: todos menos os comentários e os APPn, de
   que só passam o JFIF, o perfil de cor e o da Adobe (que diz como ler as
   cores). Do EXIF fica só a orientação. Acaba no fim da imagem: as
   fotografias de alguns telemóveis trazem a seguir outra imagem ou um vídeo.
   Recebe: b — os bytes.
   Devolve: {partes, largura, altura} (as maiores que diga), ou null se não chega ao fim. */
function partesDoJpeg(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), partes = [b.subarray(0, 2)];
  let largura = 0, altura = 0;
  for (let i = 2; i + 2 <= b.length;) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }   // enchimento entre segmentos
    if (m === 0xd9) { partes.push(b.subarray(i, i + 2)); return { partes, largura, altura }; }
    if (i + 4 > b.length) return null;
    let fim = i + 2 + v.getUint16(i + 2);
    if (fim < i + 4 || fim > b.length) return null;
    const app = m >= 0xe0 && m <= 0xef;
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc && fim >= i + 9) {
      altura = Math.max(altura, v.getUint16(i + 5)); largura = Math.max(largura, v.getUint16(i + 7));
    }
    if (m === 0xda) {
      // os dados da imagem vão até ao marcador seguinte (FF 00 e FF D0 a D7 são deles). Byte a byte, e não
      // com um indexOf por cada FF: numa imagem feita só de FF 00 isso levava dez vezes mais
      for (; fim < b.length; fim++) {
        if (b[fim] !== 0xff) continue;
        const x = b[fim + 1];
        if (x !== 0 && !(x >= 0xd0 && x <= 0xd7)) break;
        fim++;
      }
    }
    const cor = (m === 0xe0 && letras(b, i + 4, 5) === 'JFIF\0') || (m === 0xe2 && letras(b, i + 4, 12) === 'ICC_PROFILE\0') || (m === 0xee && letras(b, i + 4, 5) === 'Adobe');
    if (m !== 0xfe && (!app || cor)) partes.push(b.subarray(i, fim));
    const o = m === 0xe1 ? orientacaoDoExif(b.subarray(i + 4, fim)) : 0;
    if (o) partes.push(exifSoComOrientacao(o));
    i = fim;
  }
  return null;
}

/* A orientação de uma fotografia, do primeiro diretório do EXIF.
   Recebe: s — o que vai dentro do segmento APP1.
   Devolve: de 2 a 8, ou 0 quando está direita, não a diz ou não é EXIF. */
function orientacaoDoExif(s) {
  if (s.length < 14 || letras(s, 0, 6) !== 'Exif\0\0') return 0;
  const t = new DataView(s.buffer, s.byteOffset + 6, s.byteLength - 6), le = t.getUint16(0) === 0x4949;
  const ifd = t.getUint32(4, le);
  if (ifd + 2 > t.byteLength) return 0;
  for (let k = 0, n = t.getUint16(ifd, le), p = ifd + 2; k < n && p + 12 <= t.byteLength; k++, p += 12) {
    if (t.getUint16(p, le) === 0x0112) { const o = t.getUint16(p + 8, le); return o >= 2 && o <= 8 ? o : 0; }
  }
  return 0;
}

/* Um segmento EXIF que só diz a orientação.
   Recebe: o — de 2 a 8.
   Devolve: os bytes do segmento APP1. */
function exifSoComOrientacao(o) {
  return Uint8Array.from([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);
}

/* Os blocos de um WebP que ficam; no VP8X apagam-se as marcas de que há EXIF e XMP.
   Recebe: b — os bytes.
   Devolve: {partes, largura, altura} (as maiores que os blocos digam), ou null se está partido. */
function partesDoWebp(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), partes = [b.slice(0, 12)];
  const ate = 8 + v.getUint32(4, true);
  let largura = 0, altura = 0;
  const mede = (l, a) => { largura = Math.max(largura, l); altura = Math.max(altura, a); };
  if (ate > b.length) return null;
  for (let i = 12; i + 8 <= ate;) {
    const nome = letras(b, i, 4), n = v.getUint32(i + 4, true), d = i + 8, fim = d + n + (n % 2);
    if (fim > ate) return null;
    const p = b.slice(i, fim);
    if (nome === 'VP8X' && n >= 10) {
      mede((v.getUint32(d + 4, true) & 0xffffff) + 1, (v.getUint32(d + 6, true) >>> 8) + 1);
      p[8] &= ~0x0c;
    }
    if (nome === 'VP8 ' && n >= 10) mede(v.getUint16(d + 6, true) & 0x3fff, v.getUint16(d + 8, true) & 0x3fff);
    if (nome === 'VP8L' && n >= 5) { const x = v.getUint32(d + 1, true); mede((x & 0x3fff) + 1, ((x >>> 14) & 0x3fff) + 1); }
    if (BLOCOS_DO_WEBP.has(nome)) partes.push(p);
    i = fim;
  }
  return partes.length > 1 ? { partes, largura, altura } : null;
}

// Os documentos do Office de agora, que se reconhecem pela peça principal dentro do ZIP.
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

/* Os ficheiros que um cartão do kanban aceita como anexo: uma lista fechada,
   cada tipo reconhecido pelos próprios bytes (tipoDoFicheiro), nunca pelo
   Content-Type nem pela extensão que o browser manda. Um anexo é escrito por
   alguém da equipa e aberto por outros na origem do back office, que tem a
   sessão de equipa: o que o browser pudesse correr como página (HTML, SVG,
   XML) não entra, nem disfarçado de texto. Entram:
   - as imagens de sempre (PNG, JPEG, WebP), as únicas que abrem no sítio;
   - o PDF, pela assinatura %PDF- logo no primeiro byte;
   - o Word, o Excel e o PowerPoint de agora (docx, xlsx, pptx): um ZIP com o
     [Content_Types].xml e a peça principal de um deles, sem macros nem
     controlos ActiveX (CODIGO_NO_OFFICE) — os .doc e .xls antigos (OLE) e os
     docm e xlsm ficam de fora, que é onde as macros vivem;
   - o texto simples e o CSV: UTF-8 válido, sem nulos nem caracteres de
     controlo e sem marcação (MARCACAO); o CSV distingue-se só pelo nome.
   Tudo o que não é imagem desce como ficheiro (attachment), com a extensão
   do tipo (comExtensao). Em cada um: ext — as extensões que o nome pode ter
   (a primeira é a que se acrescenta); nome — o nome por omissão, sem a
   extensão; imagem — abre no sítio. */
export const TIPOS_DOS_ANEXOS = {
  'image/png': { ext: ['png'], nome: 'imagem', imagem: true },
  'image/jpeg': { ext: ['jpg', 'jpeg'], nome: 'imagem', imagem: true },
  'image/webp': { ext: ['webp'], nome: 'imagem', imagem: true },
  'application/pdf': { ext: ['pdf'], nome: 'documento' },
  [DOCX]: { ext: ['docx'], nome: 'documento' },
  [XLSX]: { ext: ['xlsx'], nome: 'documento' },
  [PPTX]: { ext: ['pptx'], nome: 'documento' },
  'text/plain': { ext: ['txt', 'log'], nome: 'texto' },
  'text/csv': { ext: ['csv'], nome: 'texto' },
};

// A frase do 415 de um anexo: o que se aceita.
export const FRASE_DOS_TIPOS = 'Esse ficheiro não entra: aceitam-se imagens (PNG, JPEG, WebP), PDF, documentos Word, Excel e PowerPoint ' +
  '(DOCX, XLSX, PPTX) e texto ou CSV (sem HTML).';

// A peça principal de cada documento do Office, dentro do ZIP.
const PECA_DO_OFFICE = { 'word/document.xml': DOCX, 'xl/workbook.xml': XLSX, 'ppt/presentation.xml': PPTX };
// O que, dentro de um ZIP do Office, é código: as macros (vbaProject.bin) e os controlos ActiveX.
const CODIGO_NO_OFFICE = /(?:^|\/)vbaProject\.bin$|(?:^|\/)activeX\//i;
// O começo de uma etiqueta que um browser corre ou desenha: HTML, SVG, XML e o que eles embebem.
const MARCACAO = /<(?:!doctype|\?xml|html|head|body|script|style|svg|math|iframe|frame|frameset|object|embed|applet|meta|link|base|form|img|template|xsl)\b/i;
// Os caracteres de controlo que um texto não tem: os C0 menos o tab, as mudanças de linha, o form feed e o ESC (as cores de um registo).
const CONTROLO = /[\u0000-\u0008\u000b\u000e-\u001a\u001c-\u001f\u007f]/;

/* Os nomes das entradas de um ZIP, lidos do diretório central (o registo do
   fim diz onde ele começa), sem descomprimir nada. Um ZIP partido, um ZIP64
   ou um diretório que aponte para fora do ficheiro dão null.
   Recebe: b — os bytes (Uint8Array).
   Devolve: a lista dos nomes, ou null quando não é um ZIP que se leia. */
export function nomesNoZip(b) {
  if (b.length < 30 || b[0] !== 0x50 || b[1] !== 0x4b || b[2] !== 0x03 || b[3] !== 0x04) return null;
  const u16 = (o) => b[o] | (b[o + 1] << 8);
  const u32 = (o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + b[o + 3] * 0x1000000;
  // o registo do fim (PK 05 06): nos últimos 22 bytes, ou antes deles quando o ZIP traz um comentário
  let fim = -1;
  for (let i = b.length - 22, ate = Math.max(0, b.length - 22 - 0xffff); i >= ate; i--) {
    if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 0x05 && b[i + 3] === 0x06) { fim = i; break; }
  }
  if (fim < 0) return null;
  const total = u16(fim + 10), inicio = u32(fim + 16);
  if (!total || total === 0xffff || inicio + u32(fim + 12) > fim) return null;
  const nomes = [];
  for (let p = inicio, k = 0; k < total; k++) {
    if (p + 46 > fim || u32(p) !== 0x02014b50) return null;
    const n = u16(p + 28);
    if (p + 46 + n > fim) return null;
    nomes.push(String.fromCharCode.apply(null, b.subarray(p + 46, p + 46 + n)));
    p += 46 + n + u16(p + 30) + u16(p + 32);
  }
  return nomes;
}

/* O documento do Office dentro de um ZIP, pela peça principal: um só dos
   três, com o [Content_Types].xml, e sem macros nem ActiveX.
   Recebe: b — os bytes (Uint8Array).
   Devolve: o tipo do Word, do Excel ou do PowerPoint, ou null. */
function tipoDoOffice(b) {
  const nomes = nomesNoZip(b);
  if (!nomes || nomes.indexOf('[Content_Types].xml') < 0 || nomes.some((n) => CODIGO_NO_OFFICE.test(n))) return null;
  const tipos = nomes.map((n) => PECA_DO_OFFICE[n]).filter(Boolean);
  return tipos.length === 1 ? tipos[0] : null;
}

/* O texto que se aceita: UTF-8 válido (com ou sem BOM), sem nulos nem
   caracteres de controlo, que não começa por uma etiqueta nem traz uma
   (MARCACAO) — um HTML, um SVG ou um XML com outro nome não passam por texto.
   Recebe: b — os bytes (Uint8Array).
   Devolve: true quando é texto que se aceita. */
function eTexto(b) {
  let t;
  try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return false; }
  return !CONTROLO.test(t) && !/^\s*</.test(t) && !MARCACAO.test(t);
}

/* O tipo de um anexo do kanban pelos próprios bytes, da lista fechada
   TIPOS_DOS_ANEXOS: uma imagem (tipoDaImagem), um PDF (%PDF- no primeiro
   byte), um documento do Office (tipoDoOffice) ou texto (eTexto). O nome só
   escolhe entre o texto simples e o CSV: nunca faz de um ficheiro outra coisa.
   Recebe: b — os bytes (Uint8Array); nome (opcional) — o nome do ficheiro.
   Devolve: o tipo (uma chave de TIPOS_DOS_ANEXOS), ou null quando não entra. */
export function tipoDoFicheiro(b, nome) {
  if (!b || !b.length) return null;
  const imagem = tipoDaImagem(b);
  if (imagem) return imagem;
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return 'application/pdf';
  const office = tipoDoOffice(b);
  if (office) return office;
  if (!eTexto(b)) return null;
  return /\.csv$/i.test(String(nome || '').trim()) ? 'text/csv' : 'text/plain';
}

/* O nome de um anexo quando não veio nenhum: «imagem.png», «documento.pdf»,
   «texto.txt» (e «anexo.bin» para um tipo que não está na lista).
   Recebe: tipo — uma chave de TIPOS_DOS_ANEXOS, ou null.
   Devolve: o nome. */
export function nomePorOmissao(tipo) {
  const t = TIPOS_DOS_ANEXOS[tipo];
  return t ? t.nome + '.' + t.ext[0] : 'anexo.bin';
}

/* Um nome com a extensão do tipo verdadeiro: fica como está se já acaba numa
   das extensões dele (sem olhar a maiúsculas); senão leva a primeira, e o
   resto encurta para tudo caber no teto. «FINE» desce como «FINE.pdf», e um
   texto chamado «instalar.bat» como «instalar.bat.txt»: nunca com a
   extensão de um programa.
   Recebe: nome — o nome, já limpo; tipo — uma chave de TIPOS_DOS_ANEXOS (com
   outro, ou null, leva .bin); max — o teto, em caracteres.
   Devolve: o nome. */
export function comExtensao(nome, tipo, max) {
  const t = TIPOS_DOS_ANEXOS[tipo], exts = t ? t.ext : ['bin'];
  const s = String(nome || ''), m = /\.([^.]+)$/.exec(s);
  if (m && exts.indexOf(m[1].toLowerCase()) > -1) return s;
  const fim = '.' + exts[0];
  return s.slice(0, Math.max(0, max - fim.length)) + fim;
}

/* O Content-Disposition de uma descarga: attachment, com o nome em ASCII no
   filename (o que não é ASCII, as aspas e a barra invertida passam a _) e o
   nome inteiro em UTF-8 no filename* (RFC 6266), que é o que os browsers de
   agora usam.
   Recebe: nome — o nome do ficheiro, já limpo de controlos e barras.
   Devolve: o valor do cabeçalho. */
export function disposicaoDeDescarga(nome) {
  const s = String(nome || 'anexo');
  const ascii = s.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const utf8 = encodeURIComponent(s).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  return 'attachment; filename="' + ascii + '"; filename*=UTF-8\'\'' + utf8;
}
