// As ligações do /test que os testes estragam: o código cifrado com um byte
// mexido e uma ligação genuína já expirada (worker/src/teste.js:lerLigacao).
// Cada teste que precisa de uma importa-a daqui, em vez de a copiar.

import { ligacaoTeste } from '../../worker/src/teste.js';

/* A mesma ligação com um byte do código cifrado (o parâmetro c) trocado e
   reescrito em base64url canónico: bem escrita, mas não decifra (o 403).
   Recebe: lig — o URL da ligação (texto); pos (opcional) — o byte a mexer,
   contado do fim (por omissão o 1.º da etiqueta do AES-GCM).
   Devolve: o URL estragado (texto). */
export function mexerNoCodigo(lig, pos = 16) {
  const u = new URL(lig);
  const bytes = Buffer.from(u.searchParams.get('c'), 'base64url');
  bytes[bytes.length - pos] ^= 0x01;
  u.searchParams.set('c', bytes.toString('base64url'));
  return u.toString();
}

/* Uma ligação genuína emitida há mais tempo do que vale (o relógio do
   worker posto 11 minutos para trás enquanto se emite).
   Recebe: env — o ambiente que a emite; origem — o URL do worker de destino;
   resto — os outros argumentos do ligacaoTeste (comExemplo, manter, quem…).
   Devolve: promessa do URL (texto). */
export async function ligacaoExpirada(env, origem, ...resto) {
  const agora = Date.now;
  Date.now = () => agora() - 11 * 60000;
  try { return await ligacaoTeste(env, origem, ...resto); } finally { Date.now = agora; }
}
