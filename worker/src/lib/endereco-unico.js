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
   do worker: nenhum deles chega aqui. O back office só fica nesta lista para
   um worker sem EQUIPA_HOST: com ele, a raiz manda o /equipa direto para o
   host da equipa antes de chegar aqui (equipa.js:portaDaEquipa).
   Recebe: caminho — o url.pathname.
   Devolve: true ou false. */
export function caminhoDaApp(caminho) {
  const p = String(caminho || '');
  return p.startsWith('/api/') || p === '/equipa' || p.startsWith('/equipa/') ||
    p === '/t/entrar' || p === '/manifest.webmanifest';
}

/* ------------------------ o host da equipa (KAN-467) ------------------------
   O back office tem um endereço só dele, fora da origem da app:
   equipa.rendorium.com em produção e equipa-dev.rendorium.com no dev (um nome
   de dois níveis debaixo do dev não tem certificado universal). Para o
   browser, uma página da app e o back office deixam de ser a mesma origem: o
   cookie da equipa fica preso a esse host, e uma página da app (mesmo com
   HTML ou um script injetado) não manda ao back office um pedido que passe
   pela conferência da origem (equipa.js:pedidoDeFora).

   O nome vem da variável EQUIPA_HOST de cada ambiente ([vars] e
   [env.dev.vars] do wrangler.toml), lida só aqui. Um worker sem ela (os
   testes que montam o worker com um env feito à mão) serve o back office em
   qualquer host, como antes: o testes/seguranca-host-equipa.test.js confere
   que os dois ambientes do wrangler.toml a têm. O servidor local (ENV_NAME
   'percurso', o do CI e das provas) também: o wrangler dev reescreve o host
   de cada pedido para a primeira route do wrangler.toml (app.rendorium.com,
   sem porta), por isso lá não há dois hosts, e com a variável do [vars] o
   /equipa local mandava para o equipa.rendorium.com a sério. */

/* O host da equipa deste ambiente, em minúsculas, sem esquema nem porta.
   Recebe: env — o ambiente do worker (usa EQUIPA_HOST e ENV_NAME).
   Devolve: o host ('equipa.rendorium.com'), ou '' sem a variável ou no
   servidor local (ENV_NAME 'percurso'). */
export function hostDaEquipa(env) {
  if (!env || env.ENV_NAME === 'percurso') return '';
  return String(env.EQUIPA_HOST || '').trim().toLowerCase();
}

/* O pedido chegou pelo host da equipa?
   Recebe: env — o ambiente do worker; url — o URL do pedido.
   Devolve: true só com EQUIPA_HOST e o host do pedido igual a ele. */
export function noHostDaEquipa(env, url) {
  const host = hostDaEquipa(env);
  return !!host && url.hostname === host;
}

/* O esquema e a porta dos endereços que se montam a partir de um pedido: em
   produção (sem ENV_NAME) sempre https sem porta; fora dela os do pedido,
   para o servidor local (http e uma porta) mandar para si próprio.
   Recebe: env — o ambiente do worker; url — o URL do pedido; host — o host.
   Devolve: a origem ('https://host' ou 'http://host:porta'). */
function origemNoHost(env, url, host) {
  if (!env || !env.ENV_NAME) return 'https://' + host;
  return url.protocol + '//' + host + (url.port ? ':' + url.port : '');
}

/* A origem do back office vista a partir de um pedido: para onde o host da
   app manda um GET do /equipa, e para onde a passagem do dev leva o bilhete.
   Sem EQUIPA_HOST é a origem do próprio pedido.
   Recebe: env — o ambiente do worker; url — o URL do pedido.
   Devolve: a origem, sem a barra do fim. */
export function origemDaEquipa(env, url) {
  const host = hostDaEquipa(env);
  return host ? origemNoHost(env, url, host) : url.origin;
}

/* A origem da app vista do back office: onde abrem as ligações que o back
   office escreve para a app (a confirmação de um email mudado, a ligação de
   teste da Operação) e as idas da pílula do QA à app e à montra. No host da
   equipa é o host da app do ambiente (app.rendorium.com em produção,
   dev.rendorium.com fora dela, o mesmo critério de correio.js:enderecoDaApp);
   noutro host, a origem do próprio pedido.
   Recebe: env — o ambiente do worker; url — o URL do pedido.
   Devolve: a origem, sem a barra do fim. */
export function origemDaApp(env, url) {
  if (!noHostDaEquipa(env, url)) return url.origin;
  return origemNoHost(env, url, (env.ENV_NAME ? 'dev.' : 'app.') + 'rendorium.com');
}

/* O endereço do back office para as ligações que saem sem um pedido do
   browser por trás: as do bot do Discord (/entrar, /docs) e as dos avisos
   (notify.js:ligacaoDaEquipa). Sempre https; um host local (*.localhost) em
   http, para as provas.
   Recebe: env — o ambiente do worker.
   Devolve: 'https://equipa.rendorium.com', ou, sem EQUIPA_HOST, o endereço da
   app do ambiente ('https://app.rendorium.com' ou 'https://dev.rendorium.com'). */
export function enderecoDaEquipa(env) {
  const host = hostDaEquipa(env);
  if (!host) return 'https://' + (env && env.ENV_NAME ? 'dev.' : 'app.') + 'rendorium.com';
  return (/(^|\.)localhost$/.test(host) ? 'http://' : 'https://') + host;
}

/* O caminho é do back office: as páginas (/equipa, /equipa/…) ou a API
   (/api/equipa/…)?
   Recebe: caminho — o url.pathname.
   Devolve: true ou false. */
export function caminhoDaEquipa(caminho) {
  const p = String(caminho || '');
  return p === '/equipa' || p.startsWith('/equipa/') || p.startsWith('/api/equipa/');
}
