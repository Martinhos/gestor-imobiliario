// Os casos da regra casa-redirecionamento-aberto (semgrep --test).

export async function rotaVolta(env, request) {
  const url = new URL(request.url);
  const volta = url.searchParams.get('volta');
  // ruleid: casa-redirecionamento-aberto
  return Response.redirect(volta, 302);
}

export async function rotaDepois(env, request) {
  const corpo = await request.json();
  // ruleid: casa-redirecionamento-aberto
  return new Response(null, { status: 303, headers: { Location: corpo.depois, 'Cache-Control': 'no-store' } });
}

export async function rotaFormulario(env, request) {
  const f = new URLSearchParams(await request.text());
  const h = new Headers();
  // ruleid: casa-redirecionamento-aberto
  h.set('Location', f.get('volta'));
  return new Response(null, { status: 303, headers: h });
}

export function rotaReferer(request) {
  // ruleid: casa-redirecionamento-aberto
  return Response.redirect(request.headers.get('Referer') || '/', 302);
}

export function rotaCaminho(request) {
  const url = new URL(request.url);
  // ruleid: casa-redirecionamento-aberto
  return new Response(null, { status: 301, headers: { Location: url.pathname } });
}

function naPagina() {
  const p = new URLSearchParams(location.search);
  // ruleid: casa-redirecionamento-aberto
  location.href = p.get('ir');
  // ruleid: casa-redirecionamento-aberto
  location.assign(location.hash.slice(1));
  // ruleid: casa-redirecionamento-aberto
  window.open(`${p.get('ir')}`);
  // ok: casa-redirecionamento-aberto
  location.href = `/guias/${p.get('guia')}`;
}

/* ---------- as exceções da casa ---------- */

export async function rotaConsentimento(env, request) {
  const f = new URLSearchParams(await request.text());
  const volta = caminhoDeVolta(f.get('volta'));
  // ok: casa-redirecionamento-aberto
  return new Response(null, { status: 303, headers: { Location: volta } });
}

export function rotaApp(request) {
  const url = new URL(request.url);
  // ok: casa-redirecionamento-aberto
  return Response.redirect('https://app.rendorium.com' + url.pathname + url.search, 302);
}

export function rotaEquipa(env, request) {
  const url = new URL(request.url);
  // ok: casa-redirecionamento-aberto
  return new Response(null, { status: 302, headers: { Location: origemDaEquipa(env, url) + url.pathname + url.search } });
}

export function rotaUnica(request) {
  const url = new URL(request.url);
  // ok: casa-redirecionamento-aberto
  return new Response(null, { status: 301, headers: { Location: url.origin + url.pathname.replace(/\/+$/, '') + url.search } });
}

export function rotaFixa() {
  // ok: casa-redirecionamento-aberto
  return new Response(null, { status: 302, headers: { Location: '/equipa' } });
}

function naPaginaFixa(id) {
  // ok: casa-redirecionamento-aberto
  location.href = qaOrigemDaApp() + '/montra';
  // ok: casa-redirecionamento-aberto
  location.href = '/#c=' + encodeURIComponent(id);
}
