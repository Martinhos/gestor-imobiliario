/* Gera o par de chaves VAPID dos avisos da equipa (KAN-513).

   O worker assina cada Web Push com a privada, e o back office dá a pública ao
   browser de quem liga os avisos (worker/src/lib/web-push.js). Cada ambiente
   tem o seu par. Não guarda nada nem fala com ninguém: escreve só o valor do
   segredo na saída, e as instruções no canal de erro, para se poder mandar
   direto ao GitHub sem o valor aparecer no ecrã:

     node scripts/gerar-vapid.mjs | gh secret set VAPID_CHAVES
     node scripts/gerar-vapid.mjs | gh secret set VAPID_CHAVES_DEV

   Trocar um par em uso obriga cada aparelho a voltar ao back office uma vez
   para continuar a receber. */

import { webcrypto } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* Um par novo, na forma do segredo VAPID_CHAVES.
   Recebe: nada.
   Devolve: promessa de «<pública>.<privada>», as duas em base64url. */
export async function parNovo() {
  const par = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publica = Buffer.from(await webcrypto.subtle.exportKey('raw', par.publicKey)).toString('base64url');
  return publica + '.' + (await webcrypto.subtle.exportKey('jwk', par.privateKey)).d;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.stdout.isTTY) {
    console.error('O valor é um segredo. Para o guardar sem o mostrar no ecrã:\n' +
      '  node scripts/gerar-vapid.mjs | gh secret set VAPID_CHAVES       (produção)\n' +
      '  node scripts/gerar-vapid.mjs | gh secret set VAPID_CHAVES_DEV   (dev)\n' +
      'Depois corre o deploy de cada ambiente.');
  } else {
    process.stdout.write(await parNovo());
    console.error('Par VAPID gerado. Falta correr o deploy para o worker o receber.');
  }
}
