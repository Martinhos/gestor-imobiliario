/* A página «Deixar de receber» dos emails das novidades (KAN-581):
   /sem-novidades?c=<chave>, na app, sem iniciar sessão.
   ------------------------------------------------------------------------
   A chave é da conta (users.novidades_chave, 64 hex ao acaso) e só serve para
   isto. Abrir a ligação não muda nada: os programas de email e os antivírus
   abrem as ligações sozinhos, e por isso o GET mostra um botão e só o POST
   desliga. O mesmo POST serve o botão «Anular subscrição» que o Gmail e outros
   põem ao lado do remetente (RFC 8058, os cabeçalhos List-Unsubscribe do
   lib/correio.js:emailNovidades). Uma chave que não serve não diz se existe
   alguma conta, nem de quem é. Voltar a ligar é nas Definições. */

import { CSP_ESTRITA, now } from '../lib/http.js';

const FORMA_DA_CHAVE = /^[0-9a-f]{64}$/;

/* O HTML de uma destas páginas, vestida como as do bilhete (leitura.js).
   Recebe: titulo — o título (texto da casa, sem HTML); corpo — o HTML por
   baixo dele.
   Devolve: o texto da página. */
function paginaHtml(titulo, corpo) {
  return '<!doctype html><html lang="pt-PT"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light dark"><meta name="robots" content="noindex,nofollow">' +
    '<title>' + titulo + ' · Rendorium</title><link rel="icon" href="/icon-192.png">' +
    '<link rel="stylesheet" href="/paginas/leitura.css"></head><body><main class="caixa">' +
    '<div class="marca"><span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">' +
    '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-5h5v5"/></svg></span><span class="nome">Rendorium</span></div>' +
    '<h1>' + titulo + '</h1>' + corpo + '</main></body></html>';
}

/* GET e POST /sem-novidades?c=<chave>.
   Recebe: env — o ambiente do worker; request — o pedido; url — o URL dele.
   Devolve: promessa da Response HTML: 200 com o botão, 200 depois de desligar
   (ou se já estavam desligados), 404 com uma chave que não serve, e 405 noutro
   método. Sem cache e sem referer, que a chave vai no endereço. */
export async function rotaSemNovidades(env, request, url) {
  const cabecalhos = {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': CSP_ESTRITA,
  };
  const pagina = (status, titulo, corpo) => new Response(paginaHtml(titulo, corpo), { status, headers: cabecalhos });
  if (request.method !== 'GET' && request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, POST', 'Cache-Control': 'no-store' } });
  }
  const chave = String(url.searchParams.get('c') || '');
  const u = FORMA_DA_CHAVE.test(chave)
    ? await env.DB.prepare('SELECT id, novidades_email FROM users WHERE novidades_chave = ? AND deleted_at IS NULL').bind(chave).first()
    : null;
  if (!u) {
    return pagina(404, 'Esta ligação já não serve',
      '<p>Podes deixar de receber as novidades na app, em Definições → Novidades por email.</p><p><a href="/">Abrir a app</a></p>');
  }
  if (request.method === 'GET' && Number(u.novidades_email) !== 0) {
    return pagina(200, 'Deixar de receber as novidades',
      '<p>Deixas de receber os emails com o que mudou na app. Os avisos sobre a tua conta continuam a chegar.</p>' +
      '<form method="POST" action="/sem-novidades?c=' + chave + '"><button class="btn" type="submit">Deixar de receber</button></form>');
  }
  if (Number(u.novidades_email) !== 0) {
    await env.DB.prepare('UPDATE users SET novidades_email = 0, novidades_escolha_em = ? WHERE id = ?').bind(now(), u.id).run();
  }
  return pagina(200, 'Já não recebes as novidades',
    '<p>Deixas de receber os emails com o que mudou na app. Se mudares de ideias, volta a ligá-los em Definições → Novidades por email.</p>' +
    '<p><a href="/">Abrir a app</a></p>');
}
