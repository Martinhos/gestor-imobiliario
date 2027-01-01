/* O registo das regras do IRS da app, do lado do servidor.
   ---------------------------------------
   Os ficheiros web/app/irs-AAAA.js são scripts do browser: cada um chama a
   global registarAnoIrs({...}) com as regras de um ano (as taxas, a renda
   moderada, as taxas pela duração, os escalões do art. 68.º...), que no
   browser é a função do web/app/irs.js. O worker lê os mesmos ficheiros, sem
   os copiar: este módulo põe a global antes de eles serem importados
   (lib/irs-regras.js importa-o primeiro), e guarda cada ano à parte, para a
   conta do simulador do guia (lib/simulador-irs.js) usar as mesmas
   regras da app. É a forma que a investigação do servidor MCP provou
   (KAN-214, 2026-12-03): o objeto lido assim é igual ao que o arnês dos
   testes lê num vm (testes/simulador-irs-rendas.test.js confere-o).
   Não toca numa global que já exista (o browser nunca carrega o worker, mas
   um teste que carregue os dois no mesmo processo não pode trocar a função
   da app pela daqui). */
// @ts-check

/** @type {Record<string,RegrasIrs>} */
const ANOS = {};

/** @param {RegrasIrs} v @returns {void} */
/* Guarda as regras de um ano, como a função do mesmo nome do web/app/irs.js.
   Recebe: v — as regras ({ano, taxas, englobamento, ...}).
   Devolve: nada. */
function registarAnoIrs(v) {
  ANOS[v.ano] = v;
}

if (typeof globalThis.registarAnoIrs !== 'function') globalThis.registarAnoIrs = registarAnoIrs;

/** @param {number|string} ano @returns {RegrasIrs|null} */
/* As regras de um ano, como os ficheiros da app as registaram.
   Recebe: ano — o ano dos rendimentos (número).
   Devolve: as regras desse ano, ou null se não há ficheiro dele. */
export function regrasRegistadas(ano) {
  return ANOS[ano] || null;
}
