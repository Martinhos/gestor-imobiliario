/* Diz ao back office que um deploy falhou, para quem programa receber o aviso
   no telemóvel (KAN-513). É o último passo do .github/workflows/deploy.yml, ao
   lado do aviso no Discord:

     TESTE_CHAVE=… node scripts/avisar-deploy.mjs <host da equipa> <número da corrida>

   A TESTE_CHAVE só assina: não sai daqui. Quem confere é o
   worker/src/rotas/avisos-equipa.js (rotaDoDeploy). Um aviso que falha não
   muda o resultado do deploy. */

import { createHmac } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* O pedido, já assinado.
   Recebe: host — o do back office; corrida — o número da corrida; segredo — a
   TESTE_CHAVE; agora — em ms.
   Devolve: { url, opcoes } para o fetch. */
export function pedidoDoDeploy(host, corrida, segredo, agora) {
  const assinatura = createHmac('sha256', segredo).update('deploy-falhou:' + host + ':' + corrida + ':' + agora).digest('base64url');
  return {
    url: 'https://' + host + '/api/equipa/deploy-falhou',
    opcoes: {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ corrida: String(corrida), hora: agora, assinatura }), signal: AbortSignal.timeout(15000),
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [host, corrida] = process.argv.slice(2);
  if (!process.env.TESTE_CHAVE) console.log('sem TESTE_CHAVE: o aviso à equipa não sai');
  else {
    const p = pedidoDoDeploy(host, corrida, process.env.TESTE_CHAVE, Date.now());
    const r = await fetch(p.url, p.opcoes).catch(() => null);
    console.log('aviso à equipa: ' + (r ? r.status : 'o back office não respondeu'));
  }
}
