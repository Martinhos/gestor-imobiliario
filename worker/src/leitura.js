// A vista só de leitura da equipa, do lado da app (KAN-527): a equipa vê a
// conta de uma pessoa como ela a vê, só para ler, enquanto a autorização dela
// vale (KAN-528, lib/autorizacao-equipa.js). O back office abre a vista e dá
// um bilhete (equipa-api.js); aqui o bilhete entra, a sessão de leitura vive,
// as escritas são recusadas e o «Sair» fecha.
//
// O desenho de segurança (decidido a 2026-12-16):
// · a sessão é um cookie próprio, __Host-gi_leitura (HttpOnly, Secure,
//   SameSite=Strict, Path=/), com o token guardado só pelo hash na vista
//   (vistas_equipa.sessao_hash, 0042). O gi_session de quem é da equipa nunca
//   se lê, escreve nem apaga aqui;
// · o cookie sozinho não muda quem pede: a sessão de leitura só vale num
//   pedido com o cabeçalho X-Rendorium-Leitura igual ao id da vista do cookie
//   (auth.js:getSessionUser). A app normal, noutro separador do mesmo
//   browser, não o manda, e continua na conta de quem é da equipa. Com o
//   cabeçalho conta só o cookie de leitura: nunca se cai para o gi_session nem
//   para o Bearer;
// · com o cabeçalho, nenhuma escrita passa (guardaDeLeitura, logo a seguir à
//   porta do dev no index.js): a conta vista só existe com o cabeçalho, e com
//   ele só há GET e HEAD. A única exceção é o POST /api/leitura/sair, que se
//   identifica só pelo cookie (o sendBeacon do fecho da janela não manda
//   cabeçalhos) e só fecha;
// · 30 minutos fixos a contar do clique no back office (inicio_at), sem
//   prolongar. Cada pedido pergunta vistaEmCurso: remover a autorização
//   corta logo. Uma vista nunca fica aberta no registo para lá do fim real
//   (lib/autorizacao-equipa.js:fecharVistaNoFim, fecharVistasVencidas);
// · cada saída fica na auditoria (conta.ver.sair), com o porquê.

// A sessão em si (o cookie, o cabeçalho, a guarda, o fecho) vive na
// lib/sessao-leitura.js, que o auth.js importa sem ciclo; este ficheiro tem
// as rotas e a página do bilhete, e reexporta a lib.

import { json, err, now, CSP_ESTRITA } from './lib/http.js';
import { sha256hex, randomToken } from './auth.js';
import { DURACAO_VISTA_MS, verBilheteDeLeitura, gastarBilheteDeLeitura, sessaoDaVista } from './lib/autorizacao-equipa.js';
import { CAMINHO_ENTRAR, CAMINHO_SAIR, cookieDeLeitura, tokenDeLeitura, fecharComRasto, HEX64 } from './lib/sessao-leitura.js';
import { CSS_TESTE, portaFechada, temPasse, temSessaoDeTeste, naoEncontrado } from './teste.js';

export * from './lib/sessao-leitura.js';

/* As rotas da vista do lado da app: a página do bilhete (GET, não gasta), o
   gastar o bilhete (POST, abre a sessão) e o «Sair».
   Recebe: c — { env, request, url }.
   Devolve: promessa da Response, ou de null quando o pedido não é daqui. */
export async function rotasLeitura(c) {
  const { env, request, url } = c;
  const caminho = url.pathname;
  const metodo = request.method;

  /* Abrir a ligação só mostra: os pré-visualizadores e os browsers
     carregam ligações antes da pessoa (o mesmo do /equipa/entrar). */
  if (caminho === CAMINHO_ENTRAR && (metodo === 'GET' || metodo === 'HEAD')) {
    const b = url.searchParams.get('b') || '';
    if (!HEX64.test(b)) return respostaDoBilhete(env, request, null, { estado: 'nao-existe' });
    return respostaDoBilhete(env, request, b, await verBilheteDeLeitura(env, await sha256hex(b), url.host));
  }

  /* Aqui é que se entra. Só de um formulário da própria página: a Origin,
     se vier, é esta ou 'null' (a página vai com no-referrer), e o
     Sec-Fetch-Site, se vier, é same-origin ou none. */
  if (caminho === CAMINHO_ENTRAR && metodo === 'POST') {
    const origem = request.headers.get('Origin');
    if (origem && origem !== url.origin && origem !== 'null') return err(403, 'Origem não autorizada.');
    const site = request.headers.get('Sec-Fetch-Site');
    if (site && site !== 'same-origin' && site !== 'none') return err(403, 'Origem não autorizada.');
    let b = '';
    try { b = String((await request.formData()).get('b') || ''); } catch (e) { /* sem formulário */ }
    if (!HEX64.test(b)) return respostaDoBilhete(env, request, null, { estado: 'nao-existe' });
    const t = now();
    const token = randomToken();
    const bilheteHash = await sha256hex(b);
    const g = await gastarBilheteDeLeitura(env, bilheteHash, await sha256hex(token), url.host, t);
    if (!g) return respostaDoBilhete(env, request, b, await verBilheteDeLeitura(env, bilheteHash, url.host, t));
    // a vista de antes neste browser (outro bilhete por cima): fecha-se, que o cookie dela vai ser substituído
    const antes = tokenDeLeitura(request);
    if (antes) {
      const s = await sessaoDaVista(env, await sha256hex(antes));
      if (s && s.fimAt == null && s.vistaId !== g.vistaId) await fecharComRasto(env, s, t, 'outra vista abriu por cima no mesmo browser');
    }
    const cabecalhos = new Headers({
      Location: '/?leitura=' + g.vistaId,
      'Set-Cookie': cookieDeLeitura(token, (g.inicioAt + DURACAO_VISTA_MS - t) / 1000),
      'Cache-Control': SEM_CACHE,
      'Referrer-Policy': 'no-referrer',
    });
    return new Response(null, { status: 303, headers: cabecalhos });
  }

  /* O «Sair», e o fecho da janela (o sendBeacon do pagehide): pelo cookie
     só, sem o cabeçalho. Só fecha a vista e apaga o cookie de leitura; não
     lê nada nem mexe no gi_session. A Origin, se vier, é esta. */
  if (caminho === CAMINHO_SAIR && metodo === 'POST') {
    const origem = request.headers.get('Origin');
    if (origem && origem !== url.origin) return err(403, 'Origem não autorizada.');
    const token = tokenDeLeitura(request);
    let fechou = false;
    if (token) {
      const s = await sessaoDaVista(env, await sha256hex(token));
      const janela = url.searchParams.get('porque') === 'janela';
      if (s && s.fimAt == null) fechou = await fecharComRasto(env, s, now(), janela ? 'a janela da vista fechou' : 'saiu da vista («Sair»)');
    }
    return json({ ok: true, fechou }, 200, { 'Set-Cookie': cookieDeLeitura('', 0) });
  }

  return null;
}

// sem cache, e sem transformações pelo caminho: com no-transform, a Cloudflare
// não injeta o beacon do Web Analytics, que mandava o endereço com o bilhete
const SEM_CACHE = 'no-store, no-transform';

/* A resposta a um bilhete: a página dele; mas no dev de porta fechada, um
   bilhete que não serve dá o 404 seco da porta a quem não a passa por outro
   lado (sem passe nem sessão de teste), para a página não dizer que ali há
   um ambiente de testes.
   Recebe: env; request; b — o bilhete ou null; v — o de verBilheteDeLeitura.
   Devolve: promessa da Response. */
async function respostaDoBilhete(env, request, b, v) {
  if ((!b || v.estado !== 'bom') && portaFechada(env)) {
    let passa = false;
    try { passa = (await temPasse(env, request)) || (await temSessaoDeTeste(env, request)); } catch (e) { passa = false; }
    if (!passa) return naoEncontrado();
  }
  return paginaDoBilhete(b, v);
}

/* A página do bilhete: com ele bom, diz de quem é a conta e tem o botão que
   entra (um formulário, que a página não tem guião); senão, diz porque não
   serve. Sem cache, sem referer, com a CSP_ESTRITA.
   Recebe: b — o bilhete (64 hex) ou null; v — o de verBilheteDeLeitura.
   Devolve: a Response HTML (200 com o botão, 410 sem ele). */
function paginaDoBilhete(b, v) {
  const cabecalhos = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': SEM_CACHE,
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': CSP_ESTRITA,
  };
  if (!b || v.estado !== 'bom') {
    const porque = {
      usado: 'Esta ligação já foi usada. Cada uma serve uma vez só.',
      expirou: 'Esta ligação expirou. Vale dois minutos.',
      acabou: 'Esta vista já acabou: a autorização da pessoa acabou, ou a vista foi fechada.',
    }[v.estado] || 'Esta ligação não existe.';
    return new Response(paginaHtml('Não dá para abrir a conta',
      '<p>' + porque + '</p><p class="sub">Abre a conta outra vez na ficha da pessoa, no back office.</p>'), { status: 410, headers: cabecalhos });
  }
  return new Response(paginaHtml('Ver a conta de ' + escapar(v.conta || 'esta pessoa'),
    '<p>Vês a conta como a pessoa a vê. Podes experimentar: o que mudares fica só nesta janela, desaparece ao sair e a pessoa não o vê. A vista dura 30 minutos e fica registada.</p>' +
    '<form method="POST" action="' + CAMINHO_ENTRAR + '"><input type="hidden" name="b" value="' + escapar(b) + '">' +
    '<button class="btn" type="submit">Abrir a vista</button></form>'), { status: 200, headers: cabecalhos });
}

/* O HTML inteiro de uma página do bilhete, vestida como as do /t/entrar.
   Recebe: titulo — o título (já escapado); corpo — o HTML por baixo.
   Devolve: o texto da página. */
function paginaHtml(titulo, corpo) {
  return '<!doctype html><html lang="pt-PT"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light dark">' +
    '<meta name="robots" content="noindex,nofollow">' +
    '<title>' + titulo + ' · Rendorium</title>' +
    '<link rel="icon" href="/icon-192.png">' +
    '<link rel="stylesheet" href="/paginas/leitura.css">' +
    '</head><body><main class="caixa">' +
    '<div class="marca"><span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">' +
    '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-5h5v5"/></svg></span><span class="nome">Rendorium</span>' +
    '<span class="selo">Vista da equipa</span></div>' +
    '<h1>' + titulo + '</h1>' + corpo + '</main></body></html>';
}

/* Escapa texto para HTML.
   Recebe: s — o texto.
   Devolve: o texto escapado. */
function escapar(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/* Os estilos da página do bilhete (/paginas/leitura.css, paginas-recursos.js):
   os das páginas do /t/entrar, mais o botão e o espaço entre parágrafos. */
export const CSS_LEITURA = CSS_TESTE + `p+p,p+form,form+p{margin-top:12px}
.sub{font-size:14px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;width:100%;margin-top:20px;padding:0 18px;
  border:1px solid var(--accent);border-radius:12px;background:var(--accent);color:var(--bg);
  font:inherit;font-weight:600;font-size:16px;cursor:pointer}
.btn:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
`;
