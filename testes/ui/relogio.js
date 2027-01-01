/* O dia em que o percurso vive, o relógio que o impõe e os ids que não mudam.
   ---------------------------------------------------------------------------
   Os dados de exemplo contam-se de hoje, e de um dia para o outro mudavam 138
   das 188 capturas sem nada ter mudado na app. O percurso corre sempre no
   mesmo dia, à mesma hora: a página recebe o relógio antes do primeiro script
   (percorrer.js), e o servidor pela entrada só de testes
   (servidor-dia-fixo.mjs). O relógio anda, a partir dessa hora: parado,
   deixava pendurado tudo o que mede quanto tempo passou.

   Os ids também: a ordem das listas que voltam do servidor e a capa de um
   imóvel sem fotografia saem do id, e um id ao acaso baralhava-as a cada
   corrida. */

// Uma quinta-feira a meio do mês e do ano: há meses para trás nos gráficos e prazos para a frente.
const DIA = Date.parse('2026-10-15T09:30:00Z');   // 10:30 em Lisboa

// Onde a entrada do servidor recebe o acerto. Só existe nela: o worker publicado não a conhece.
const ROTA = '/__percurso/relogio';

/* Troca o Date de um âmbito por um que anda desviado do verdadeiro. Corre na
   página (o Playwright passa-a como função) e no worker, por isso não usa nada
   de fora de si. Chamada outra vez, só muda o desvio.
   Recebe: desvio — os milissegundos a somar à hora verdadeira.
   Devolve: nada — o globalThis.Date fica trocado. */
function trocarRelogio(desvio) {
  const g = globalThis;
  if (g.__desvioDoPercurso !== undefined) { g.__desvioDoPercurso = desvio; return; }
  g.__desvioDoPercurso = desvio;
  const Verdadeiro = g.Date;
  const agora = () => Verdadeiro.now() + g.__desvioDoPercurso;
  g.Date = new Proxy(Verdadeiro, {
    construct: (alvo, args, novo) => Reflect.construct(alvo, args.length ? args : [agora()], novo),
    apply: () => new Verdadeiro(agora()).toString(),
    get: (alvo, nome) => (nome === 'now' ? agora : Reflect.get(alvo, nome)),
  });
}

/* Troca o crypto.randomUUID da página por um que dá sempre a mesma série. O
   crypto.getRandomValues fica como está: é dele que saem os segredos, e nenhum
   se vê. Corre na página, como a de cima.
   Recebe: semente — um texto; duas páginas da mesma conta não podem ter a
   mesma, que os ids repetiam-se.
   Devolve: nada. */
function trocarAcaso(semente) {
  let n = 0;
  globalThis.crypto.randomUUID = () => {
    const t = semente + ':' + globalThis.location.pathname + ':' + (n++);
    let hex = '';
    for (let k = 0; k < 4; k++) {
      let h = 2166136261 ^ k;
      for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
      h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13;
      hex += (h >>> 0).toString(16).padStart(8, '0');
    }
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-4' + hex.slice(13, 16) + '-a' + hex.slice(17, 20) + '-' + hex.slice(20);
  };
}

/* Acerta o relógio do servidor pelo mesmo desvio da página.
   Recebe: rede — um APIRequestContext do Playwright; url — o endereço do
   servidor; desvio — em milissegundos.
   Devolve: true se ele o aceitou; false num servidor levantado sem a entrada
   de testes (um wrangler dev normal), que fica na hora verdadeira. */
async function acertarServidor(rede, url, desvio) {
  const r = await rede.post(new URL(ROTA, url).href, { data: String(desvio) }).catch(() => null);
  return !!r && r.ok() && (await r.text()) === 'acertado';
}

module.exports = { DIA, ROTA, trocarRelogio, trocarAcaso, acertarServidor };
