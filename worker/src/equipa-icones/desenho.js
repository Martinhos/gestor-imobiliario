/* O desenho do ícone do back office instalado («Rendorium Equipa», KAN-512)
   -------------------------------------------------------------------------
   A casa da app (o `home` do icones.js:ic, a mesma do make-icons.js:CASA) em
   branco, sobre a ardósia da marca do back office (equipa-vista.js:.mark, o
   --eq-marca), com os dois arcos brancos dessa marca em cantos opostos. A casa
   diz Rendorium; a ardósia e os arcos dizem Equipa — e, ao lado do ícone
   cobalto da app, distingue-se à primeira, num fundo claro e num escuro (a
   grafite da barra lateral sumia num ecrã inicial escuro).

   O de dev segue a regra da app (make-icons.js:corDoFundo): a casa mais
   pequena e «DEV» por baixo, aqui em âmbar, que é a cor do dev; os arcos
   afastam-se para os cantos, para não tocarem nas letras.

   O maskable é o mesmo desenho, encolhido, com o fundo a toda a área: o
   Android corta o ícone num círculo (ou noutra forma) de dois terços do lado
   (72 de 108), e tudo o que conta fica dentro do raio de 16 do centro.

   Os PNG que o worker serve saem daqui, pelo gerar.mjs desta pasta (o headless
   passa o SVG a PNG); o png.js tem os bytes. Coordenadas no quadrado de 48,
   como o vetor do Android. */

/* Os ícones que se servem, com o tamanho e o desenho de cada um: os dois do
   manifest (192 e 512), o maskable e o apple-touch-icon de 180 que o iPhone
   procura. O mesmo caminho dá o de produção ou o de dev, conforme o ambiente
   (equipa-instalavel.js:recursoInstalavel). */
export const ICONES = [
  { nome: 'icone-192.png', tamanho: 192, mascaravel: false },
  { nome: 'icone-512.png', tamanho: 512, mascaravel: false },
  { nome: 'icone-mascaravel-512.png', tamanho: 512, mascaravel: true },
  { nome: 'apple-touch-icon.png', tamanho: 180, mascaravel: false },
];

// A ardósia da marca do back office (equipa-vista.js:CSS_EQUIPA, --eq-marca).
export const ARDOSIA = '#5B6478';
// O âmbar do «DEV» (o --warn do tema escuro da app): o dev é âmbar em todo o lado.
const AMBAR = '#F2C25A';
// A casa da app, no quadrado de 24: telhado, corpo e porta (make-icons.js:CASA).
const CASA = 'M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5M9.5 21v-5h5v5';
// «DEV» a traço, no quadrado de 48 (make-icons.js:LETRAS_DEV).
const LETRAS_DEV = 'M16 29v6M16 29h2.5l1.5 1.5v3L18.5 35H16M22 29v6M22 29h4M22 32h3M22 35h4M28 29l2 6 2-6';

/* A casa, escalada e posta no quadrado de 48. O traço de 1,9 da app adelgaça
   com a raiz da escala, para a casa pequena não ficar grossa nem fina demais.
   Recebe: escala — o fator sobre o quadrado de 24; x, y — onde fica o canto
   de cima à esquerda do quadrado de 24.
   Devolve: o <g> da casa (texto SVG). */
function casa(escala, x, y) {
  const traco = (1.9 / Math.sqrt(escala)).toFixed(3);
  return `<g transform="translate(${x} ${y}) scale(${escala})"><path d="${CASA}" fill="none" stroke="#fff" stroke-width="${traco}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

/* Os dois arcos da marca: quartos de círculo com o centro em dois cantos
   opostos de um quadrado (o de cima à esquerda e o de baixo à direita).
   Recebe: de — o canto de cima à esquerda (o de baixo à direita é 48 - de);
   raio — o raio dos arcos; traco — a espessura.
   Devolve: o <path> dos arcos (texto SVG). */
function arcos(de, raio, traco) {
  const ate = 48 - de;
  return `<path d="M${de + raio} ${de}A${raio} ${raio} 0 0 1 ${de} ${de + raio}M${ate - raio} ${ate}A${raio} ${raio} 0 0 1 ${ate} ${ate - raio}" fill="none" stroke="#fff" stroke-width="${traco}"/>`;
}

/* O SVG do ícone, quadrado, com o fundo a toda a área (o sistema arredonda).
   Recebe: opcoes (opcional) — {dev: true para o de dev, mascaravel: true para
   o maskable, o desenho a 80 % do centro}.
   Devolve: o documento SVG (texto), com o viewBox de 48. */
export function svgDoIcone(opcoes) {
  const o = opcoes || {};
  const figura = o.dev
    ? arcos(6, 8, 2.2) + casa(0.75, 15, 10) +
      `<path d="${LETRAS_DEV}" fill="none" stroke="${AMBAR}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
    : arcos(7, 10, 2.2) + casa(0.85, 13.8, 13.8);
  /* no maskable, a figura encolhe até o ponto mais afastado do centro (a ponta
     de um arco, a 19,5 em produção e a 21,7 no dev) ficar a 15,5 */
  const escala = o.dev ? 0.71 : 0.79;
  const dentro = o.mascaravel ? `<g transform="translate(24 24) scale(${escala}) translate(-24 -24)">${figura}</g>` : figura;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="${ARDOSIA}"/>${dentro}</svg>`;
}
