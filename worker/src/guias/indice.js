/* O registo dos guias públicos, pela ordem em que a página /guias os mostra.
   ---------------------------------------
   Cada guia são dados (o formato está no comentário do topo do
   guia-vista.js e no GUIA_IRS): o do IRS vive no guia-vista.js, os outros
   aqui ao lado, um ficheiro por guia, com o nome do endereço
   (/guias/<slug>). Este registo é o que o index.js consulta para servir
   /guias e cada guia, o que a página /guias lista, e o que o mapa do sítio
   (landing.js:sitemapXml) anuncia. Um guia novo entra aqui, e no rasto
   (equipa-guiao.js:PAGINAS_RASTO, que o testes/rasto-dicionario.test.js
   confere). Nasceu a 2026-12-02 com o segundo e o terceiro guias (KAN-195,
   KAN-196). */

import { GUIA_IRS } from '../guia-vista.js';
import { GUIA as ATUALIZAR_A_RENDA } from './atualizar-a-renda.js';
import { GUIA as RENDA_MODERADA } from './renda-moderada-e-rsaa.js';
import { GUIA as RENDA_EM_ATRASO } from './renda-em-atraso.js';
import { GUIA as RECIBOS_DE_RENDA } from './recibos-de-renda.js';
import { GUIA as COMUNICAR_O_CONTRATO } from './comunicar-o-contrato.js';
import { GUIA as ACABAR_O_CONTRATO } from './acabar-o-contrato.js';
import { GUIA as ARRENDAR_QUARTOS } from './arrendar-quartos.js';
import { GUIA as IMI_E_AIMI } from './imi-e-aimi.js';
import { GUIA as SIMULADOR_IRS } from './simulador-irs-rendas.js';
import { GUIA as MAIS_VALIAS } from './mais-valias-casa-arrendada.js';

// os guias, pela ordem da lista: o do IRS primeiro, que é o que mais se procura
export const GUIAS = [GUIA_IRS, ATUALIZAR_A_RENDA, RENDA_MODERADA, RENDA_EM_ATRASO, RECIBOS_DE_RENDA, COMUNICAR_O_CONTRATO, ACABAR_O_CONTRATO, ARRENDAR_QUARTOS, IMI_E_AIMI, SIMULADOR_IRS, MAIS_VALIAS];

/* Um guia do registo pelo endereço.
   Recebe: slug — o que vem depois de /guias/ (texto).
   Devolve: os dados do guia, ou null quando não há nenhum com esse endereço. */
export function guiaPorSlug(slug) {
  return GUIAS.find((g) => g.slug === slug) || null;
}
