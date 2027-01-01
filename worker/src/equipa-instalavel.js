/* O back office instalável, à parte da app (KAN-512)
   -------------------------------------------------
   O manifest e os ícones próprios do back office, para se instalar como
   «Rendorium Equipa» (no dev, «Rendorium Equipa DEV», como a app de dev se
   distingue da de produção, lib/identidade.js) ao lado da app, sem se
   confundir com ela. As páginas do back office apontam para eles no <head>
   (equipa-vista.js:pagina).

   Vivem debaixo do /equipa/: no host da app, a porta da equipa manda esse
   caminho para o host da equipa (equipa.js:portaDaEquipa), por isso só o host
   da equipa os serve. Servem-se sem sessão: quem ainda não entrou instala a
   partir da página de entrada. O Chrome de hoje instala sem service worker, e
   o único que há é o dos avisos (GUIAO_DO_TRABALHADOR, KAN-513), que só se
   regista quando a pessoa os liga: não tem fetch nem cache. O back office não
   guarda nada no aparelho — não funciona sem rede, e uma cache das páginas
   levava dados da equipa.

   O alcance (scope) e o início são o /equipa, sem a barra: é para onde vão a
   entrada (equipa.js, depois do POST /equipa/entrar), o «Voltar ao back
   office» dos docs e o «/» do host da equipa. Com o /equipa/ do fim, o
   /equipa ficava fora do alcance, e a app instalada abria-o com a barra do
   browser por cima. Os bytes dos ícones estão no equipa-icones/png.js. */

import { ICONES } from './equipa-icones/desenho.js';

// O nome da app instalada, em produção e fora dela.
export const NOME_EQUIPA = 'Rendorium Equipa';
export const NOME_EQUIPA_DEV = 'Rendorium Equipa DEV';
// Onde está o manifest; as páginas apontam para aqui (equipa-vista.js:pagina).
export const CAMINHO_DO_MANIFEST = '/equipa/manifest.webmanifest';
// A grafite da barra lateral (equipa-vista.js:CSS_EQUIPA, --eq), também no theme-color das páginas.
const GRAFITE = '#161A23';
const PNG = 'image/png';

/* O manifest do back office deste ambiente.
   Recebe: env — o ambiente do worker (usa ENV_NAME: fora de produção, o nome leva DEV).
   Devolve: o objeto do manifest (o JSON vai à parte). */
export function manifestDaEquipa(env) {
  const nome = env && env.ENV_NAME ? NOME_EQUIPA_DEV : NOME_EQUIPA;
  const icone = (ficheiro, tamanho, proposito) => ({ src: '/equipa/' + ficheiro, sizes: tamanho + 'x' + tamanho, type: PNG, purpose: proposito });
  return {
    id: '/equipa',
    name: nome,
    short_name: nome,
    description: 'A ferramenta da equipa do Rendorium.',
    lang: 'pt-PT',
    start_url: '/equipa',
    scope: '/equipa',
    display: 'standalone',
    background_color: GRAFITE,
    theme_color: GRAFITE,
    icons: ICONES.filter((i) => i.nome !== 'apple-touch-icon.png')
      .map((i) => icone(i.nome, i.tamanho, i.mascaravel ? 'maskable' : 'any')),
  };
}

// Onde está o service worker dos avisos (equipa-avisos.js regista-o): o alcance dele é o /equipa/, e não toca no sw.js da app.
export const CAMINHO_DO_TRABALHADOR = '/equipa/avisos-sw.js';

/* O service worker dos avisos da equipa (KAN-513). Mostra o aviso que o
   servidor mandou e, ao tocar-lhe, abre o sítio certo: na janela do back
   office que já está aberta, que o recebe por mensagem (a página é o /equipa,
   fora do alcance dele, e o browser não o deixa navegá-la), ou numa nova.
   Com a sessão acabada, a página aberta é a de entrada, que guarda o sítio.
   Só abre caminhos do /equipa. Não guarda nem interceta nenhum pedido. */
export const GUIAO_DO_TRABALHADOR = String.raw`/* Os avisos da equipa do Rendorium. */
self.addEventListener('install', function () { self.skipWaiting(); });

self.addEventListener('push', function (e) {
  var d = {};
  try { d = (e.data && e.data.json()) || {}; } catch (x) { /* um aviso sem corpo mostra-se na mesma */ }
  var marca = String(d.marca || '').slice(0, 64);
  e.waitUntil(self.registration.showNotification(String(d.titulo || 'Rendorium Equipa').slice(0, 120), {
    body: String(d.texto || '').slice(0, 200), lang: 'pt-PT', icon: '/equipa/icone-192.png',
    tag: marca, renotify: marca !== '', data: { caminho: String(d.caminho || '') },
  }));
});

/* O caminho de um aviso, só se é do back office.
   Recebe: v — o que veio no aviso.
   Devolve: '/equipa', com o resto depois do #. */
function caminhoDoAviso(v) { return /^\/equipa(#[^\s]*)?$/.test(v) ? v : '/equipa'; }

self.addEventListener('notificationclick', function (e) {
  var caminho = caminhoDoAviso(String((e.notification.data && e.notification.data.caminho) || ''));
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (janelas) {
    var j = janelas.filter(function (x) { return /^\/equipa\/?$/.test(new URL(x.url).pathname); })[0];
    if (!j) return self.clients.openWindow(caminho);
    return j.focus().then(function (f) { (f || j).postMessage({ abrir: caminho }); }, function () { return self.clients.openWindow(caminho); });
  }));
});
`;

/* Os caminhos que este módulo serve: o manifest, o service worker dos avisos e um por ícone. */
export const CAMINHOS_INSTALAVEIS = [CAMINHO_DO_MANIFEST, CAMINHO_DO_TRABALHADOR, ...ICONES.map((i) => '/equipa/' + i.nome)];

/* Serve o manifest, o service worker ou um ícone do back office, se o caminho for de um. Sem
   sessão, e revalidados sempre (um ícone novo chega logo a quem instala).
   Recebe: env — o ambiente do worker; caminho — o pathname do pedido;
   metodo — o método HTTP.
   Devolve: promessa de uma Response — o manifest (application/manifest+json),
   o service worker (text/javascript) ou o PNG do ambiente, 405 para outro método que não GET ou HEAD —, ou de
   null quando o caminho não é deste módulo. */
export async function recursoInstalavel(env, caminho, metodo) {
  if (CAMINHOS_INSTALAVEIS.indexOf(caminho) < 0) return null;
  if (metodo !== 'GET' && metodo !== 'HEAD') {
    return new Response('Método não permitido.', {
      status: 405,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
    });
  }
  let corpo, tipo;
  if (caminho === CAMINHO_DO_MANIFEST) {
    corpo = JSON.stringify(manifestDaEquipa(env), null, 2) + '\n';
    tipo = 'application/manifest+json; charset=utf-8';
  } else if (caminho === CAMINHO_DO_TRABALHADOR) {
    corpo = GUIAO_DO_TRABALHADOR;
    tipo = 'text/javascript; charset=utf-8';
  } else {
    const { PNG: BYTES } = await import('./equipa-icones/png.js');
    const b64 = BYTES[env && env.ENV_NAME ? 'dev' : 'producao'][caminho.slice('/equipa/'.length)];
    corpo = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    tipo = PNG;
  }
  return new Response(metodo === 'HEAD' ? null : corpo, { headers: { 'Content-Type': tipo, 'Cache-Control': 'no-cache' } });
}
