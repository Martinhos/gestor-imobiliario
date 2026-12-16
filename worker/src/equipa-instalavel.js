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
   partir da página de entrada. Não há service worker: o Chrome de hoje
   instala sem ele, e o back office não guarda nada no aparelho — não funciona
   sem rede, e uma cache das páginas levava dados da equipa.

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

/* Os caminhos que este módulo serve: o manifest e um por ícone. */
export const CAMINHOS_INSTALAVEIS = [CAMINHO_DO_MANIFEST, ...ICONES.map((i) => '/equipa/' + i.nome)];

/* Serve o manifest ou um ícone do back office, se o caminho for de um. Sem
   sessão, e revalidados sempre (um ícone novo chega logo a quem instala).
   Recebe: env — o ambiente do worker; caminho — o pathname do pedido;
   metodo — o método HTTP.
   Devolve: promessa de uma Response — o manifest (application/manifest+json)
   ou o PNG do ambiente, 405 para outro método que não GET ou HEAD —, ou de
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
  } else {
    const { PNG: BYTES } = await import('./equipa-icones/png.js');
    const b64 = BYTES[env && env.ENV_NAME ? 'dev' : 'producao'][caminho.slice('/equipa/'.length)];
    corpo = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    tipo = PNG;
  }
  return new Response(metodo === 'HEAD' ? null : corpo, { headers: { 'Content-Type': tipo, 'Cache-Control': 'no-cache' } });
}
