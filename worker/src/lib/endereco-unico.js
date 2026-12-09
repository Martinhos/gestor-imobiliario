/* Um endereço só para cada página pública
   ---------------------------------------
   A ronda de SEO de 2026-12-09 (KAN-253, o pedido do Martinho: «Quero
   maximizar o indexing do rendorium no google»). O Google junta os sinais de
   uma página num endereço só quando os outros reencaminham para ele com um
   301; o canonical sozinho é uma sugestão. Por isso:

   - na raiz, o www.rendorium.com e o http:// reencaminham para
     https://rendorium.com, com o mesmo caminho e a mesma consulta;
   - uma página pública com a barra no fim (/guias/, /guias/<slug>/, /termos/)
     reencaminha para a mesma sem ela, em qualquer host;
   - na raiz, os caminhos que não existem deixam de ir para a app (um 302 para
     um host que o robots.txt fecha): só os que são da app continuam a ir
     (caminhoDaApp), e o resto é a 404 própria (legal-vista.js:paginaNaoEncontrada).

   Só nos GET e nos HEAD: o formulário do rasto e a recolha da montra (POST)
   seguem como estavam. Os ficheiros estáticos não chegam aqui: os assets
   respondem antes do worker (wrangler.toml). */

const RAIZ = 'https://rendorium.com';

/* As páginas públicas que o worker escreve, pelo caminho sem as barras das
   pontas: as que têm um endereço só, sem a barra no fim. */
const PAGINAS_PUBLICAS = ['guias', 'termos', 'privacidade', 'assistentes', 'montra'];

/* O caminho é de uma página pública (a lista dos guias, um guia, os
   documentos legais, a página dos assistentes, a pré-visualização da montra)?
   Recebe: caminho — o caminho sem as barras das pontas ('guias/x').
   Devolve: true ou false. */
function ePaginaPublica(caminho) {
  return PAGINAS_PUBLICAS.indexOf(caminho) > -1 || /^guias\/[^/]+$/.test(caminho);
}

/* O reencaminhamento para o endereço único de uma página, quando o pedido
   não chegou por ele: o www e o http na raiz, e a barra no fim de uma página
   pública. Os dois juntam-se num salto só (http://www.rendorium.com/guias/
   vai direto a https://rendorium.com/guias).
   Recebe: url — o URL do pedido; metodo — o método HTTP; naRaiz — true em
   rendorium.com e www.rendorium.com.
   Devolve: uma Response 301, ou null quando o endereço já é o único. */
export function enderecoUnico(url, metodo, naRaiz) {
  if (metodo !== 'GET' && metodo !== 'HEAD') return null;
  const caminho = url.pathname.replace(/^\/+|\/+$/g, '');
  const comBarra = url.pathname.length > 1 && url.pathname.endsWith('/') && ePaginaPublica(caminho);
  const outroHost = !!naRaiz && (url.protocol === 'http:' || url.hostname !== 'rendorium.com');
  if (!comBarra && !outroHost) return null;
  const destino = (outroHost ? RAIZ : url.origin) + (comBarra ? '/' + caminho : url.pathname) + url.search;
  return new Response(null, { status: 301, headers: { Location: destino } });
}

/* Os caminhos da raiz que são da app e continuam a ir para
   app.rendorium.com (um 302, como sempre): a API, o back office, a porta do
   ambiente de teste e o manifesto da PWA (que passa pelo worker:
   run_worker_first). As ligações dos emails apontam para a app ou para a
   raiz com uma consulta (/?convite=…), e os ficheiros da app servem-se antes
   do worker: nenhum deles chega aqui.
   Recebe: caminho — o url.pathname.
   Devolve: true ou false. */
export function caminhoDaApp(caminho) {
  const p = String(caminho || '');
  return p.startsWith('/api/') || p === '/equipa' || p.startsWith('/equipa/') ||
    p === '/t/entrar' || p === '/manifest.webmanifest';
}
