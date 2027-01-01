/* Os CSS e os JavaScript das páginas que o worker escreve.
   -------------------------------------------------------
   A landing, os documentos legais, os docs, o back office e a entrada de
   teste respondem com a CSP_ESTRITA (lib/http.js), que não deixa correr
   script nem aplicar estilos escritos dentro do HTML. O que lá estava em
   linha passou para ficheiros da mesma origem, e é este módulo que os serve.

   Nenhum destes caminhos existe em web/, por isso os assets não respondem e
   o pedido chega ao worker. O index.js pergunta aqui antes de tudo o resto —
   antes até do reencaminhamento do domínio raiz para a app, que é onde a
   landing e os documentos legais vivem.

   O acesso fica como estava: o que só ia dentro de páginas da equipa (o
   guião do back office, os docs) só se entrega a quem tem sessão de equipa;
   o resto é de quem abre as páginas públicas. Cada texto vive no módulo da
   sua página e só se carrega quando é pedido. */

const CSS = 'text/css; charset=utf-8';
const JS = 'text/javascript; charset=utf-8';
const JSON_ = 'application/json; charset=utf-8';

/* caminho → { tipo, sessao, texto }. `sessao` marca o que só a equipa
   recebe; `texto` vai buscar o conteúdo ao módulo da página. */
const RECURSOS = {
  '/paginas/landing.css': { tipo: CSS, texto: async () => (await import('./landing.js')).CSS_LANDING },
  // o rasto da montra: só a página de quem aceitou o pede (landing.js:paginaLanding)
  '/paginas/rasto-montra.js': { tipo: JS, texto: async () => (await import('./landing.js')).GUIAO_RASTO_MONTRA },
  '/paginas/legal.css': { tipo: CSS, texto: async () => (await import('./legal-vista.js')).CSS_LEGAL },
  '/paginas/documento.js': { tipo: JS, texto: async () => (await import('./legal-vista.js')).GUIAO_LEGAL },
  '/paginas/guia.css': { tipo: CSS, texto: async () => (await import('./guia-vista.js')).CSS_GUIA },
  // o copiar das cartas dos guias: só as páginas com uma carta o pedem (guia-vista.js:temMinuta)
  '/paginas/guia.js': { tipo: JS, texto: async () => (await import('./guia-vista.js')).GUIAO_GUIA },
  // a pesquisa dos guias (KAN-254): o script, em todas as páginas dos guias, e o índice que ele lê
  '/paginas/guias-pesquisa.js': { tipo: JS, texto: async () => (await import('./guias/pesquisa-cliente.js')).GUIAO_PESQUISA_GUIAS },
  '/paginas/guias.json': { tipo: JSON_, texto: async () => (await import('./guias/pesquisa-cliente.js')).indiceEmJson() },
  '/paginas/teste.css': { tipo: CSS, texto: async () => (await import('./teste.js')).CSS_TESTE },
  // a página do bilhete da vista só de leitura da equipa (leitura.js, KAN-527): de quem ainda não entrou
  '/paginas/leitura.css': { tipo: CSS, texto: async () => (await import('./leitura.js')).CSS_LEITURA },
  // o ecrã de entrada da equipa também o usa, e esse é de quem ainda não entrou
  '/equipa/estilos.css': { tipo: CSS, texto: async () => (await import('./equipa-vista.js')).CSS_EQUIPA },
  '/equipa/guiao.js': { tipo: JS, sessao: true, texto: async () => (await import('./equipa-guiao.js')).GUIAO },
  // a passagem da app de teste para o back office (equipa-vista.js:paginaEntrada): de quem ainda não entrou
  '/equipa/entrar.js': { tipo: JS, texto: async () => (await import('./equipa-vista.js')).GUIAO_ENTRADA },
  /* o kanban da equipa (equipa-kanban.js): a página só os pede fora de
     produção, mas servem-se na mesma sem ENV_NAME — o guião só com sessão de
     equipa, como o principal; o CSS a toda a gente, como o estilos.css */
  '/equipa/kanban.css': { tipo: CSS, texto: async () => (await import('./equipa-kanban.js')).CSS_KANBAN },
  '/equipa/kanban.js': { tipo: JS, sessao: true, texto: async () => (await import('./equipa-kanban.js')).GUIAO_KANBAN },
  // os objetivos e os roadmaps (equipa-objetivos.js): como o kanban, só pedidos fora de produção
  '/equipa/objetivos.css': { tipo: CSS, texto: async () => (await import('./equipa-objetivos.js')).CSS_OBJETIVOS },
  '/equipa/objetivos.js': { tipo: JS, sessao: true, texto: async () => (await import('./equipa-objetivos.js')).GUIAO_OBJETIVOS },
  // os avisos da equipa (equipa-avisos.js, KAN-513), nos dois ambientes
  '/equipa/avisos.js': { tipo: JS, sessao: true, texto: async () => (await import('./equipa-avisos.js')).GUIAO_AVISOS },
  '/equipa/docs.css': { tipo: CSS, sessao: true, texto: async () => (await import('./docs-vista.js')).CSS_DOCS },
  '/equipa/docs.js': { tipo: JS, sessao: true, texto: async () => (await import('./docs-vista.js')).GUIAO_DOCS },
};

// Os caminhos que este módulo serve, para os testes os percorrerem.
export const CAMINHOS_DOS_RECURSOS = Object.keys(RECURSOS);

/* Serve um recurso de página, se o caminho for de um.
   Recebe: caminho — o pathname do pedido (texto); metodo — o método HTTP;
   temSessao — função sem argumentos que devolve a promessa de um booleano,
   verdadeiro quando o pedido traz sessão de equipa (só é chamada para os
   recursos da equipa).
   Devolve: promessa de uma Response — o ficheiro com o Content-Type certo,
   401 sem sessão de equipa onde ela é pedida, 405 para outro método que não
   GET ou HEAD —, ou de null quando o caminho não é de nenhum recurso. */
export async function recursoDePagina(caminho, metodo, temSessao) {
  const r = Object.prototype.hasOwnProperty.call(RECURSOS, caminho) ? RECURSOS[caminho] : null;
  if (!r) return null;
  if (metodo !== 'GET' && metodo !== 'HEAD') {
    return new Response('Método não permitido.', {
      status: 405,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
    });
  }
  if (r.sessao && !(await temSessao())) {
    return new Response('Sem sessão de equipa.', {
      status: 401,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  return new Response(await r.texto(), {
    headers: {
      'Content-Type': r.tipo,
      /* o da equipa não fica em cache nenhuma, como a página que o usa; o
         público revalida-se sempre — uma página nova com o CSS de ontem
         era uma página partida durante o tempo da cache */
      'Cache-Control': r.sessao ? 'no-store' : 'no-cache',
    },
  });
}
