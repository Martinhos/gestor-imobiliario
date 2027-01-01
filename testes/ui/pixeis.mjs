// Compara duas capturas píxel a píxel e desenha onde mudaram, sem
// dependências: o PNG lê-se e escreve-se com o zlib do Node.

import { readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

// Quanto um canal tem de mudar para o píxel contar: abaixo disto é o arredondamento de uma sombra ou de uma letra.
export const LIMIAR = 8;
const ASSINATURA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/* Lê um PNG de 8 bits por canal, não entrelaçado, RGB ou RGBA: o que os três
   browsers gravam.
   Recebe: caminho — o ficheiro .png.
   Devolve: {w, h, bpp, px} — px são os bytes dos píxeis, linha a linha. */
export function lerPng(caminho) {
  const b = readFileSync(caminho);
  if (!b.subarray(0, 8).equals(ASSINATURA)) throw new Error('não é PNG: ' + caminho);
  let o = 8, w = 0, h = 0, tipo = 0, prof = 0, entrel = 0;
  const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), nome = b.toString('ascii', o + 4, o + 8), dados = b.subarray(o + 8, o + 8 + len);
    if (nome === 'IHDR') { w = dados.readUInt32BE(0); h = dados.readUInt32BE(4); prof = dados[8]; tipo = dados[9]; entrel = dados[12]; }
    else if (nome === 'IDAT') idat.push(dados);
    else if (nome === 'IEND') break;
    o += 12 + len;
  }
  if (prof !== 8 || entrel !== 0 || (tipo !== 2 && tipo !== 6)) throw new Error('PNG não suportado (' + [prof, tipo, entrel].join(', ') + '): ' + caminho);
  const bpp = tipo === 6 ? 4 : 3, linha = w * bpp, cru = inflateSync(Buffer.concat(idat)), px = Buffer.alloc(h * linha);
  for (let y = 0; y < h; y++) {
    const filtro = cru[y * (linha + 1)], ini = y * (linha + 1) + 1;
    for (let x = 0; x < linha; x++) {
      const esq = x >= bpp ? px[y * linha + x - bpp] : 0;
      const cima = y > 0 ? px[(y - 1) * linha + x] : 0;
      const canto = y > 0 && x >= bpp ? px[(y - 1) * linha + x - bpp] : 0;
      let soma = 0;
      if (filtro === 1) soma = esq;
      else if (filtro === 2) soma = cima;
      else if (filtro === 3) soma = (esq + cima) >> 1;
      else if (filtro === 4) {
        const p = esq + cima - canto, pa = Math.abs(p - esq), pb = Math.abs(p - cima), pc = Math.abs(p - canto);
        soma = pa <= pb && pa <= pc ? esq : pb <= pc ? cima : canto;
      }
      px[y * linha + x] = (cru[ini + x] + soma) & 255;
    }
  }
  return { w, h, bpp, px };
}

/* Escreve um PNG RGB.
   Recebe: caminho; w, h — o tamanho; px — os bytes RGB, linha a linha.
   Devolve: nada. */
export function escreverPng(caminho, w, h, px) {
  const pedaco = (nome, dados) => {
    const corpo = Buffer.concat([Buffer.from(nome, 'ascii'), dados]), b = Buffer.alloc(corpo.length + 8);
    b.writeUInt32BE(dados.length, 0); corpo.copy(b, 4); b.writeUInt32BE(crc32(corpo), corpo.length + 4);
    return b;
  };
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(w, 0); cab.writeUInt32BE(h, 4); cab[8] = 8; cab[9] = 2;
  const cru = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) px.copy(cru, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  writeFileSync(caminho, Buffer.concat([ASSINATURA, pedaco('IHDR', cab), pedaco('IDAT', deflateSync(cru)), pedaco('IEND', Buffer.alloc(0))]));
}

/* Compara duas capturas.
   Recebe: a, b — os caminhos dos dois .png; desenho (opcional) — onde escrever
   a imagem da diferença, se a houver: a captura nova esbatida, com os píxeis
   que mudaram a magenta.
   Devolve: {dif, caixa} — dif são os píxeis que mudaram; caixa é o retângulo
   que os contém, [x0, y0, x1, y1], ou null. Dois tamanhos diferentes contam
   como tudo mudado, e não há desenho. */
export function comparar(a, b, desenho) {
  const A = lerPng(a), B = lerPng(b);
  if (A.w !== B.w || A.h !== B.h) return { dif: Math.max(A.w * A.h, B.w * B.h), caixa: [0, 0, B.w - 1, B.h - 1] };
  const fora = Buffer.alloc(B.w * B.h * 3);
  let dif = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let i = 0; i < B.w * B.h; i++) {
    const ia = i * A.bpp, ib = i * B.bpp;
    const mudou = [0, 1, 2].some((k) => Math.abs(A.px[ia + k] - B.px[ib + k]) > LIMIAR);
    if (mudou) {
      const x = i % B.w, y = (i - x) / B.w;
      dif++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      fora[i * 3] = 255; fora[i * 3 + 1] = 0; fora[i * 3 + 2] = 200;
    } else for (let k = 0; k < 3; k++) fora[i * 3 + k] = 170 + (B.px[ib + k] >> 2);
  }
  if (dif && desenho) escreverPng(desenho, B.w, B.h, fora);
  return { dif, caixa: dif ? [x0, y0, x1, y1] : null };
}
