/* Os Termos e a Política de Privacidade, em público.
   -------------------------------------------------
   Viviam só dentro da app, em Definições → Aviso legal. Quem chega ao site e
   quer saber a quem está a entregar os dados dos seus inquilinos tinha de
   criar conta primeiro — e é precisamente antes de criar conta que a pergunta
   se faz.

   O texto NÃO é copiado para aqui. Este módulo importa o mesmo web/legal.js
   que a app carrega (como módulo de efeito: ele põe o LEGAL no globalThis) e
   escreve o que ele traz no servidor: uma só fonte de verdade, nunca duas
   versões do mesmo contrato a divergirem em silêncio, e a página lê-se sem
   JavaScript (KAN-214: os revisores dos diretórios de conectores leem a
   política assim, e recusam uma que pareça vazia). Até 2026-12-07 era o
   browser que a escrevia, com o /paginas/documento.js; esse guião continua a
   servir-se para as páginas que ainda estejam em cache.

   A cara é a da página de entrada (landing.js), na linguagem nova da app: o
   cabeçalho de vidro com a marca, a Geist no corpo e a Bricolage Grotesque
   nos títulos, auto-alojadas em /fonts/, o cobalto nas ligações, o fundo
   #F2F3F6 e o documento num cartão branco — e o tema escuro de quem lê. O
   texto usa as medidas de leitura que a app lhe dá — o mesmo documento não
   pode ler-se de duas maneiras conforme a porta por onde se entra. */

import { CSP_ESTRITA } from './lib/http.js';
import '../../web/legal.js';

const APP = 'https://app.rendorium.com';

/* A marca: o quadrado cobalto com a casa branca do cabeçalho da app (o
   mesmo desenho do index.html, na .brand .marca, e da landing.js:marca)
   (KAN-226). O tamanho vem do CSS (.mark); a casa ocupa 60 % do quadrado.
   Devolve: o HTML do <span class="mark">, escondido dos leitores de ecrã. */
function marca() {
  return '<span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">' +
    '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-5h5v5"/></svg></span>';
}

const DOCS = {
  termos: {
    campo: 'termos',
    titulo: 'Termos e Condições',
    sub: 'O acordo entre ti e quem opera o serviço',
    outro: ['/privacidade', 'Política de Privacidade'],
  },
  privacidade: {
    campo: 'privacidade',
    titulo: 'Política de Privacidade',
    sub: 'Que dados tratamos, porquê e por quanto tempo',
    outro: ['/termos', 'Termos e Condições'],
  },
};

/* O texto de um dos dois documentos, tal e qual o web/legal.js o traz (o
   mesmo HTML que a app mostra em Definições → Aviso legal). Só os dois nomes,
   e nunca uma propriedade qualquer do LEGAL.
   Recebe: campo — 'termos' ou 'privacidade'; versao (opcional) — uma das
   versões de antes (AAAA-MM-DD); sem ela, a de agora.
   Devolve: o HTML do documento, ou undefined se essa versão não está
   guardada; lança se o legal.js não se tiver carregado. */
export function textoDoDocumento(campo, versao) {
  const L = globalThis.LEGAL;
  if (!L || (campo !== 'termos' && campo !== 'privacidade') || typeof L[campo] !== 'string') {
    throw new Error('o web/legal.js não trouxe o documento ' + campo);
  }
  if (versao === undefined) return L[campo];
  return L.versoes[versao] && L.versoes[versao][campo];
}

/* A página de um dos dois documentos, já com o texto escrito.

   Fora do domínio raiz é uma pré-visualização: leva `noindex`, não declara
   canonical, e o «início» aponta para /montra — ali a raiz é a app.

   Uma versão de antes (/privacidade/2027-01-01) diz em cima que o é e leva à
   de agora. Vai sempre com noindex: quem procura a Política quer a de agora.
   Recebe: qual — 'termos' ou 'privacidade'; op — {raiz: true} quando está a
   ser servido em rendorium.com; {versao}: uma versão de antes (AAAA-MM-DD).
   Devolve: uma Response HTML, ou undefined se o nome não for de nenhum deles
   ou se essa versão não está guardada (web/legal.js:VERSOES). */
export function paginaLegal(qual, op) {
  const d = DOCS[qual];
  if (!d) return undefined;
  const raiz = !!(op && op.raiz);
  const versao = op && op.versao;
  const texto = textoDoDocumento(d.campo, versao);
  if (texto === undefined) return undefined;
  const dia = versao ? versao.split('-').reverse().join('/') : '';
  const titulo = d.titulo + (versao ? ', versão de ' + dia : '');
  const sub = versao ? `Esta é uma versão anterior. <a href="/${qual}">Ver a versão de agora</a>` : d.sub;
  const inicio = raiz ? '/' : '/montra';
  const cabecaRaiz = raiz && !versao
    ? `<meta name="robots" content="index,follow">
<link rel="canonical" href="https://rendorium.com/${qual}">`
    : '<meta name="robots" content="noindex,nofollow">';
  const html = `<!doctype html>
<html lang="pt-PT"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#F2F3F6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0B111E" media="(prefers-color-scheme: dark)">
<title>${titulo} — Rendorium</title>
<meta name="description" content="${d.sub}. Rendorium, gestão de arrendamento para senhorios portugueses.">
${cabecaRaiz}
<link rel="icon" href="/icon-192.png">
<link rel="preload" href="/fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/paginas/legal.css">
</head><body>
<div class="faixa-topo">
  <header>
    <a class="marca" href="${inicio}">${marca()}<span>Rendorium</span></a>
    <a class="btn" href="${APP}">Abrir a app</a>
  </header>
</div>
<main class="wrap">
  <h1>${d.titulo}</h1>
  <p class="sub">${sub}</p>

  <div class="lg documento" id="doc" data-campo="${d.campo}">${texto}</div>
</main>
<footer class="wrap">
  <span class="rodape-marca">${marca()}<span>© ${new Date().getFullYear()} Rendorium</span></span>
  <a href="${inicio}">Início</a>
  <a href="${d.outro[0]}">${d.outro[1]}</a>
  <a href="/assistentes">A calculadora no Claude</a>
  <a href="${APP}">Abrir a app</a>
</footer>
</body></html>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': CSP_ESTRITA,
      // a página muda quando se publica, não por pedido — mas a
      // pré-visualização existe precisamente para ver alterações, e uma hora
      // de cache fazia-a mentir durante uma hora
      'Cache-Control': raiz ? 'public, max-age=3600' : 'no-store',
    },
  });
}

/* A página de um endereço que não existe: a 404 própria que a skill da
   montra pede (KAN-253), no lugar do «Não encontrado» em texto e do 302 da
   raiz para a app. O cabeçalho, as letras e o rodapé dos documentos legais
   (a mesma folha, /paginas/legal.css), o que aconteceu, e por onde seguir:
   o início e os guias. Responde com o estado 404 de verdade e leva noindex,
   para um endereço partido nunca se indexar nem parecer uma página.
   Recebe: op — {raiz: true} quando está a ser servida em rendorium.com (fora
   dela o «início» é o /montra, como nos documentos).
   Devolve: uma Response HTML com o estado 404. */
export function paginaNaoEncontrada(op) {
  const raiz = !!(op && op.raiz);
  const inicio = raiz ? '/' : '/montra';
  const html = `<!doctype html>
<html lang="pt-PT"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#F2F3F6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0B111E" media="(prefers-color-scheme: dark)">
<title>Página não encontrada — Rendorium</title>
<meta name="robots" content="noindex,follow">
<link rel="icon" href="/icon-192.png">
<link rel="preload" href="/fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/paginas/legal.css">
</head><body>
<div class="faixa-topo">
  <header>
    <a class="marca" href="${inicio}">${marca()}<span>Rendorium</span></a>
    <a class="btn" href="${APP}">Abrir a app</a>
  </header>
</div>
<main class="wrap">
  <h1>Esta página não existe</h1>
  <p class="sub">O endereço pode estar mal escrito, ou a página mudou de sítio.</p>
  <div class="acoes">
    <a class="btn" href="${inicio}">Ir para o início</a>
    <a class="btn" href="/guias">Ver os guias para senhorios</a>
  </div>
</main>
<footer class="wrap">
  <span class="rodape-marca">${marca()}<span>© ${new Date().getFullYear()} Rendorium</span></span>
  <a href="${inicio}">Início</a>
  <a href="/guias">Guias</a>
  <a href="/termos">Termos e Condições</a>
  <a href="/privacidade">Política de Privacidade</a>
  <a href="${APP}">Abrir a app</a>
</footer>
</body></html>`;
  return new Response(html, {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': CSP_ESTRITA,
      'Cache-Control': raiz ? 'public, max-age=300' : 'no-store',
    },
  });
}

/* Os estilos das duas páginas, servidos à parte em /paginas/legal.css
   (paginas-recursos.js): a página vai com a CSP_ESTRITA, que não aplica uma
   folha escrita dentro do próprio HTML (a etiqueta de estilo em linha). */
export const CSS_LEGAL = `/* As letras da app, auto-alojadas (a CSP só deixa font-src 'self'): as
   mesmas declarações do CSS_LANDING (landing.js) e do CSS_TESTE (teste.js),
   e um teste confere que as três não divergem. */
@font-face{font-family:'Geist';src:url(/fonts/geist.woff2) format('woff2');font-weight:100 900;font-style:normal;font-display:swap;
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'Bricolage Grotesque';src:url(/fonts/bricolage-grotesque.woff2) format('woff2');font-weight:200 800;font-style:normal;font-display:swap;
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}

/* os tokens da app (o contrato do redesign) que estas páginas usam; a marca
   é cobalto nos dois temas, porque é a marca e não um estado */
:root{color-scheme:light dark;
  --bg:#F2F3F6;--card:#FFFFFF;--tint:#F6F7F9;--ink:#121826;--muted:#4F586B;--line:#E2E5EB;--line2:#CDD2DB;
  --accent:#2952D9;--accent-text:#1D3FB0;--blur:rgba(242,243,246,.94);
  --marca:#2952D9;--marca-casa:#FFFFFF;
  /* a área segura, com os nomes da app: no browser é o env(); dentro da APK
     é ela que escreve as quatro no <html> (MainActivity.java:INSETS_JS), que
     lá o env() vale 0 (KAN-223) */
  --inset-top:env(safe-area-inset-top,0px);--inset-bottom:env(safe-area-inset-bottom,0px);
  --inset-left:env(safe-area-inset-left,0px);--inset-right:env(safe-area-inset-right,0px)}
@media(prefers-color-scheme:dark){:root{
  --bg:#0B111E;--card:#141C2C;--tint:#1A2335;--ink:#E9EDF5;--muted:#AEB7C9;--line:#253049;--line2:#33405C;
  --accent:#7C9BFF;--accent-text:#B5C6FF;--blur:rgba(11,17,30,.92)}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);
  font-family:'Geist',system-ui,-apple-system,'Segoe UI',sans-serif;
  font-size:16px;line-height:1.6;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%;
  padding:0 var(--inset-right) 0 var(--inset-left)}
a{color:var(--accent)}
a:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}
.wrap{max-width:820px;margin:0 auto;padding-left:clamp(16px,4vw,32px);padding-right:clamp(16px,4vw,32px)}
/* acompanha o scroll, como na montra e como o cabeçalho da app: um documento
   legal é comprido, e a saída não pode ficar no princípio */
.faixa-topo{position:sticky;top:0;z-index:20;padding-top:var(--inset-top);background:var(--blur);
  -webkit-backdrop-filter:blur(12px) saturate(140%);backdrop-filter:blur(12px) saturate(140%);
  border-bottom:1px solid var(--line)}
header{display:flex;align-items:center;gap:10px;max-width:820px;margin:0 auto;min-height:64px;
  padding:0 clamp(16px,4vw,32px)}
.marca{display:flex;align-items:center;gap:10px;min-height:44px;margin-right:auto;color:var(--ink);text-decoration:none;
  font-family:'Bricolage Grotesque','Geist',system-ui,sans-serif;font-weight:650;font-size:20px;letter-spacing:-.02em}
/* a marca da app (estilos.css:.marca): o quadrado cobalto com a casa branca
   ao centro (legal-vista.js:marca), em 60 % do quadrado, para servir aos 30
   e aos 22 px */
.mark{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:8px;
  background:var(--marca);color:var(--marca-casa)}
.mark svg{display:block;width:60%;height:60%;fill:none;stroke:currentColor;stroke-width:1.8;
  stroke-linecap:round;stroke-linejoin:round}
a.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:12px;
  border:1px solid var(--line2);background:var(--card);color:var(--ink);text-decoration:none;
  font-weight:600;font-size:15px;white-space:nowrap}
a.btn:focus-visible{border-radius:12px}
@media(hover:hover) and (pointer:fine){a.btn:hover{background:var(--tint)}}
h1{font-family:'Bricolage Grotesque','Geist',system-ui,sans-serif;font-weight:650;letter-spacing:-.02em;
  font-size:clamp(28px,4.4vw,40px);line-height:1.1;margin:40px 0 8px;text-wrap:balance}
.sub{color:var(--muted);margin:0 0 24px;font-size:17px}
/* as saídas da 404 (paginaNaoEncontrada): os botões lado a lado, que partem
   em linhas no telemóvel; o premido encolhe como na app */
.acoes{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 48px}
a.btn{transition:transform .12s cubic-bezier(.22,1,.36,1)}
a.btn:active{transform:scale(.97)}
@media(prefers-reduced-motion:reduce){a.btn:active{transform:none}}
/* o documento num cartão branco, com as medidas de leitura que a app lhe dá */
.documento{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:clamp(20px,4vw,40px)}
.documento:empty{display:none}
.lg{line-height:1.68;font-size:15.5px;color:var(--ink)}
.lg > *{max-width:70ch}
.lg p{margin:0 0 12px}
.lg ul{margin:0 0 14px;padding-left:20px}
.lg li{margin:0 0 7px}
.lg b{font-weight:600}
.lg .lg-h{font-family:'Bricolage Grotesque','Geist',system-ui,sans-serif;font-size:19px;font-weight:650;
  line-height:1.25;letter-spacing:-.015em;margin:32px 0 10px;
  /* uma âncora (a faixa da montra leva a #rasto-de-utilizacao) para o título
     abaixo do cabeçalho pegajoso, de 64 px (mais a barra de estado dentro
     da APK), e não debaixo dele */
  scroll-margin-top:calc(80px + var(--inset-top))}
.lg a{color:var(--accent)}
footer{display:flex;flex-wrap:wrap;align-items:center;gap:4px 20px;margin-top:40px;padding-top:20px;padding-bottom:calc(44px + var(--inset-bottom));
  border-top:1px solid var(--line);font-size:15px}
.rodape-marca{display:flex;align-items:center;gap:8px;margin-right:auto;color:var(--muted)}
footer .mark{width:22px;height:22px;border-radius:6px}
footer a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}
@media(hover:hover) and (pointer:fine){footer a:hover{color:var(--accent-text);text-decoration:underline}}
@media(max-width:619px){.rodape-marca{flex-basis:100%}}
/* quem pediu menos transparência recebe o cabeçalho sólido, e quem pediu
   mais contraste recebe contornos e texto secundário que se veem */
@media(prefers-reduced-transparency:reduce){
  .faixa-topo{background:var(--bg);-webkit-backdrop-filter:none;backdrop-filter:none}}
@media(prefers-contrast:more){:root{--line:#8A93A5;--line2:#6B7385;--muted:#384152}}
@media(prefers-contrast:more) and (prefers-color-scheme:dark){:root{--line:#56627D;--line2:#6E7A96;--muted:#C9D0DD}}
`;

/* O JavaScript que as duas páginas carregavam até o texto passar a ser
   escrito no servidor, servido em /paginas/documento.js: fica para as
   páginas antigas que ainda estejam em cache (uma hora). Escreve
   no #doc o documento que o /legal.js (o mesmo ficheiro da app, carregado
   antes) traz. Qual dos dois vai no data-campo do #doc — só estes dois
   nomes, e nunca uma propriedade qualquer do window.LEGAL. A data não se
   escreve aqui: o próprio documento abre com «Em vigor desde». */
export const GUIAO_LEGAL = String.raw`(function () {
  var L = window.LEGAL;
  var doc = document.getElementById('doc');
  if (!L || !doc) return;
  var campo = doc.getAttribute('data-campo');
  if (campo !== 'termos' && campo !== 'privacidade') return;
  doc.innerHTML = L[campo] || '';
})();
`;
