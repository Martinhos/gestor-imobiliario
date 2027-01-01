/* A página da ferramenta de equipa.
   ---------------------------------
   Servida pelo worker e não pelos ficheiros da app: quem faz suporte não
   carrega a aplicação de quem a usa, nem partilha código com ela. São duas
   coisas com públicos diferentes, e mantê-las separadas evita que um dia
   uma sessão de equipa consiga chamar alguma coisa da outra.

   É uma página escrita à mão, sem dependências. Cresceu de fila de pedidos
   para back office — pedidos, erros, pessoas, operação e rasto — mas o
   princípio mantém-se: uma ferramenta usada por meia dúzia de pessoas não
   justifica mais do que isto. Aqui ficam o HTML, os estilos (CSS_EQUIPA) e
   os dados da sessão; o JavaScript do browser vive no equipa-guiao.js (e
   está lá explicado porque vai num String.raw).

   Veste a linguagem da app (cobalto, cartões, selos retangulares, Geist e
   Bricolage), mas com a barra lateral GRAFITE e a marca em ardósia, com o
   selo «Equipa»: de propósito diferente do azul-noite da app, para nunca se
   confundir uma com a outra.

   As páginas vão com a CSP_ESTRITA, que não corre nada escrito dentro do
   HTML. Os estilos saem em /equipa/estilos.css e o guião em
   /equipa/guiao.js — este só para quem tem sessão de equipa, como quando ia
   dentro da página (paginas-recursos.js). Os dados da sessão vão num
   <script type="application/json">, que não corre: o guião lê-o. */

import { catsDe, ambienteDaEquipa, outroBackOffice, podeNosDados } from './lib/papeis.js';
import { CSP_ESTRITA } from './lib/http.js';
import { autorDaEquipa } from './rotas/qa.js';
import { CAMINHO_DO_MANIFEST, NOME_EQUIPA } from './equipa-instalavel.js';
import { CLIENTE_CHAVES } from './lib/equipa-webauthn-cliente.js';

const ESTADOS = { criado: 'Recebido', resolucao: 'Em resolução', concluido: 'Concluído' };
const CATS = {
  user: 'contado por alguém', client: 'erro na app', server: 'erro no servidor',
  infra: 'infraestrutura', seguranca: 'segurança',
};

// O livro da Documentação, desenhado como os ícones da app: traço de 1.8, pontas redondas.
const ICONE_DOCS = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 8h8M8 12h6"/></svg>';
// O ☰ do cabeçalho do telemóvel, que abre a gaveta, e o × que a fecha.
const ICONE_MENU = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
const ICONE_FECHAR = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
// a chave de acesso do fundo da barra: a cabeça redonda e os dentes (o mesmo desenho do guião)
const ICONE_AVISOS = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.6 2H4.4zM10 21h4"/></svg>';
const ICONE_CHAVE = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/></svg>';
// a troca para o outro back office (KAN-553): duas setas, uma para cada lado
const ICONE_TROCAR = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/></svg>';

/* Embrulha o corpo no documento HTML completo: <head>, tema claro e escuro,
   e os estilos da ferramenta inteira. Todas as páginas da equipa — a própria
   ferramenta, o ecrã de entrada — passam por aqui.
   Recebe: corpo — o HTML do miolo da página (string, vai dentro de <body>);
   titulo — o título da janela (string, aparece como "titulo · Rendorium Equipa");
   comQa (opcional) — true no back office do dev: junta o CSS do kanban (logo a
   seguir ao estilos.css) e o da pílula do QA; comObjetivos (opcional) — true
   na própria ferramenta (nos dois ambientes): junta o CSS dos objetivos,
   depois do do kanban e antes do da pílula.
   Sem zoom no telemóvel, como a app (KAN-137, 2026-11-16: «O backoffice deve
   ser igual»): o maximum-scale=1 tira ao iPhone o zoom automático ao tocar
   num campo, o user-scalable=no a pinça no Android quando o browser o
   respeita; o html{touch-action:pan-x pan-y} do CSS_EQUIPA a pinça e o duplo
   toque; e a pinça dos browsers que passam por cima (o Safari do iOS, o
   Samsung Internet com o «Zoom manual») trava-se no equipa-guiao.js:travarZoom.
   Instala-se à parte da app, como «Rendorium Equipa» (KAN-512): o manifest
   e os ícones próprios, da mesma origem (equipa-instalavel.js), vão em todas
   as páginas, a de entrada incluída, para quem ainda não entrou instalar.
   O que muda no dev (o nome com DEV, os ícones com «DEV») muda no manifest e
   nos ícones, servidos conforme o ambiente; a página não sabe o ambiente, e
   o nome do iPhone (apple-mobile-web-app-title) é o de produção nos dois.
   Devolve: string com o documento HTML completo, pronta a ir numa Response. */
function pagina(corpo, titulo, comQa, comObjetivos) {
  return `<!doctype html>
<html lang="pt-PT"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#161A23">
<meta name="robots" content="noindex,nofollow">
<meta name="apple-mobile-web-app-title" content="${NOME_EQUIPA}">
<title>${titulo} · Rendorium Equipa</title>
<link rel="manifest" href="${CAMINHO_DO_MANIFEST}">
<link rel="icon" href="/equipa/icone-192.png" type="image/png">
<link rel="apple-touch-icon" sizes="180x180" href="/equipa/apple-touch-icon.png">
<link rel="stylesheet" href="/equipa/estilos.css">${comQa ? '\n<link rel="stylesheet" href="/equipa/kanban.css">' : ''}${comObjetivos ? '\n<link rel="stylesheet" href="/equipa/objetivos.css">' : ''}${comQa ? '\n<link rel="stylesheet" href="/equipa/qa.css">' : ''}
</head><body>${corpo}</body></html>`;
}

// O selo do ambiente ao lado do «Equipa» (KAN-553): o dev a âmbar, como nos ícones; a produção a verde.
const SELO_DO_AMBIENTE = { dev: 'Dev', producao: 'Produção' };

/* A marca da ferramenta: o quadrado em ardósia com os dois arcos, o nome, o
   selo «Equipa» e, no dev e na produção, o selo do ambiente (KAN-553), para
   quem tem os dois back offices abertos saber logo em qual está. Igual na
   barra lateral, no cabeçalho do telemóvel e no ecrã de entrada.
   Recebe: ambiente (opcional) — 'dev', 'producao' ou 'outro'
   (lib/papeis.js:ambienteDaEquipa); fora do dev e da produção, sem selo.
   Devolve: o HTML da marca (string). */
function marcaDaEquipa(ambiente) {
  const selo = SELO_DO_AMBIENTE[ambiente];
  return '<span class="mark" aria-hidden="true"></span><span class="eq-nome">Rendorium</span><span class="eq-selo">Equipa</span>' +
    (selo ? '<span class="eq-amb eq-amb-' + ambiente + '">' + selo + '</span>' : '');
}

/* O ambiente de uma página do back office, pelo ENV_NAME que o index.js lhe
   passa em opcoes.qa ('' em produção, sem ENV_NAME). Sem opções (os testes
   que chamam a página sozinha), não se sabe, e vale 'outro': sem selo nem troca.
   Recebe: opcoes (opcional) — as opções de paginaEquipa.
   Devolve: o env mínimo para lib/papeis.js ({ENV_NAME}), ou null. */
function envDasOpcoes(opcoes) {
  return opcoes && typeof opcoes.qa === 'string' ? { ENV_NAME: opcoes.qa } : null;
}

/* Os estilos da ferramenta inteira, servidos à parte em /equipa/estilos.css
   (paginas-recursos.js). É público: o ecrã de entrada também o usa, e esse é
   de quem ainda não entrou. As páginas vão com a CSP_ESTRITA, que não aplica
   nem uma folha escrita dentro do próprio HTML (a etiqueta de estilo em
   linha) nem um atributo de estilo: tudo o que a página e o guião pintam
   vive nestas classes. Os tokens são os do contrato da app (claro no :root,
   escuro na preferência do sistema — a ferramenta não tem interruptor de
   tema); os da barra grafite são só daqui. */
export const CSS_EQUIPA = `/* As letras da app, servidas de /fonts/ (a CSP só deixa font-src 'self'):
   a Geist no texto, a Bricolage Grotesque nos títulos e nos números grandes.
   Variáveis, só o latino; o swap mostra logo o texto na letra do sistema. */
@font-face{font-family:'Geist';font-style:normal;font-weight:100 900;font-display:swap;
  src:url(/fonts/geist.woff2) format('woff2');
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:'Bricolage Grotesque';font-style:normal;font-weight:200 800;font-display:swap;
  src:url(/fonts/bricolage-grotesque.woff2) format('woff2');
  unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
:root{color-scheme:light dark;
  --bg:#F2F3F6;--card:#FFFFFF;--field:#FFFFFF;--chip:#F6F7F9;--tint:#F6F7F9;--press:#E9ECF2;
  --ink:#121826;--muted:#4F586B;--faint:#687083;--line:#E2E5EB;--line2:#CDD2DB;
  --accent:#2952D9;--accent-ink:#FFFFFF;--accent-soft:#E9EEFC;--accent-text:#1D3FB0;--accent-press:#1D3FB0;
  --in:#16775A;--in-soft:#E2F3EB;--warn:#8F5600;--warn-soft:#FFF1D1;
  --danger:#B42318;--danger-soft:#FDE8E6;--danger-ink:#FFFFFF;--danger-press:#912018;
  --toast:#121826;--toast-ink:#FFFFFF;--shadow:0 16px 40px rgba(16,24,40,.16);--veu:rgba(9,14,28,.55);
  /* a ferramenta da equipa: grafite e ardósia, nunca o azul-noite da app */
  --eq:#161A23;--eq-texto:#C3C8D3;--eq-fraco:#8A92A3;--eq-branco:#FFFFFF;--eq-hover:rgba(255,255,255,.06);
  --eq-on:rgba(255,255,255,.1);--eq-caixa:rgba(255,255,255,.05);--eq-linha:#2A303D;--eq-selo:#2A303D;--eq-marca:#5B6478;
  --cnt:#FFB27A;--cnt-ink:#3A1A05;--cnt-erro:#FF8A80;--cnt-erro-ink:#3A0D0A;
  /* o selo do ambiente na grafite (KAN-553): o dev a âmbar, como nos ícones do
     dev (equipa-icones/desenho.js), a produção a verde; iguais nos dois temas,
     porque a grafite também é */
  --eq-dev:#F2C25A;--eq-prod:#4CC79A;
  /* o vidro da barra de baixo (o --blur da app) e a altura dela: 0px acima dos 900px, onde não há barra */
  --eq-vidro:rgba(242,243,246,.94);--eq-barra:0px;
  /* a área segura, como na app (web/estilos.css:--inset-*): o env() por
     omissão; dentro da APK o env() vale 0 (as barras descem a zero até à
     WebView) e as margens chegam por window.__setInsets, que as escreve no
     <html> (equipa-guiao.js:margensDaApk) */
  --inset-top:env(safe-area-inset-top,0px);--inset-bottom:env(safe-area-inset-bottom,0px);
  --inset-left:env(safe-area-inset-left,0px);--inset-right:env(safe-area-inset-right,0px);
  --letra:'Geist',system-ui,-apple-system,'Segoe UI',sans-serif;
  --letra-titulo:'Bricolage Grotesque','Geist',system-ui,sans-serif;
  --letra-mono:ui-monospace,'SF Mono',Menlo,Consolas,monospace;
  --rapido:.12s;--medio:.2s;--volta:.8s;--curva:cubic-bezier(.22,1,.36,1);--curva-entra:cubic-bezier(0,0,.2,1)}
@media(prefers-color-scheme:dark){:root{
  --bg:#0B111E;--card:#141C2C;--field:#141C2C;--chip:#1A2335;--tint:#1A2335;--press:#253049;
  --ink:#E9EDF5;--muted:#AEB7C9;--faint:#8C96AB;--line:#253049;--line2:#33405C;
  --accent:#7C9BFF;--accent-ink:#0B111E;--accent-soft:#1E2A4D;--accent-text:#B5C6FF;--accent-press:#9DB3FF;
  --in:#4CC79A;--in-soft:#123327;--warn:#F2C25A;--warn-soft:#352A12;
  --danger:#FF8A80;--danger-soft:#3D1A1A;--danger-ink:#1A0605;--danger-press:#FFB1AA;
  --toast:#E9EDF5;--toast-ink:#121826;--shadow:0 24px 60px rgba(0,0,0,.6);--veu:rgba(2,5,12,.66);--eq-vidro:rgba(11,17,30,.92)}}
*{box-sizing:border-box}
/* o realce nativo do toque (o retângulo azul do Chrome e do Samsung Internet)
   fica desligado em tudo, como na app (web/estilos.css): o sinal do dedo é o
   :active de cada botão, e o foco que o toque deixava sai depois da ação
   (equipa-guiao.js:largarFocoDoToque) */
*{-webkit-tap-highlight-color:transparent}
/* sem zoom, como a app (KAN-137; equipa-guiao.js:travarZoom): o pan-x pan-y
   deixa ao browser só a rolagem — nem a pinça nem o duplo toque */
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;touch-action:pan-x pan-y}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--letra);font-size:15px;line-height:1.45;
  -webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
h1,h2,h3{font-family:var(--letra-titulo);font-weight:650;letter-spacing:-.015em;margin:0;line-height:1.2}
p{margin:0}
button,input,textarea{font:inherit;color:inherit}
a{color:var(--accent)}
@media(hover:hover) and (pointer:fine){a:hover{color:var(--accent-text)}}
code{font-family:var(--letra-mono);font-size:.88em}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.n{font-variant-numeric:tabular-nums}
.sub{color:var(--muted);font-size:13px}
.sub code{white-space:nowrap}
.lbl{font-size:12px;font-weight:600;color:var(--muted);letter-spacing:.06em;text-transform:uppercase}
.forte{font-weight:600}
.quebra{overflow-wrap:anywhere}
.flex1{flex:1}
.dir{text-align:right}
.so-leitor{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.i{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
.i-sm{width:16px;height:16px}
.seta{color:var(--faint);margin-left:auto}

/* ---- a marca: o quadrado em ardósia com dois arcos brancos em cantos opostos ---- */
.mark{width:28px;height:28px;border-radius:8px;flex:none;
  background:radial-gradient(circle at 0 0,transparent 9px,var(--eq-branco) 9.5px,var(--eq-branco) 12px,transparent 12.5px),
    radial-gradient(circle at 100% 100%,transparent 9px,var(--eq-branco) 9.5px,var(--eq-branco) 12px,transparent 12.5px),var(--eq-marca)}
.eq-nome{font-family:var(--letra-titulo);font-weight:650;letter-spacing:-.015em;font-size:18px;color:var(--eq-branco)}
.eq-selo{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:6px;font-size:12px;font-weight:600;
  background:var(--eq-selo);color:var(--eq-texto);white-space:nowrap}
/* o selo do ambiente (KAN-553): o mesmo molde do «Equipa», com a letra e o
   contorno na cor do ambiente — a frente, que o escurecimento forçado do
   Samsung deixa — e o fundo um véu da mesma cor */
.eq-amb{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:6px;font-size:12px;font-weight:700;
  border:1px solid currentColor;background:color-mix(in srgb,currentColor 14%,transparent);white-space:nowrap;flex:none}
.eq-amb-dev{color:var(--eq-dev)}
.eq-amb-producao{color:var(--eq-prod)}

/* ---- a moldura: barra lateral grafite e o miolo; a coluna da barra fica
   grafite até ao fundo, mesmo quando a página é mais alta do que a barra colada.
   A navegação é a da app (web/app/navegacao.js, web/estilos.css): ao cimo o
   Kanban (só no dev), os grupos «Atendimento» e «Plataforma» que se
   recolhem, e o fundo pegado com a Documentação e quem está. Abaixo dos 900px
   a barra vira gaveta de 328px com véu, aberta pelo ☰ do cabeçalho, e a
   barra de baixo leva os destinos de todos os dias (equipa-guiao.js:pintarBarra). ---- */
.eq-app{display:grid;grid-template-columns:248px minmax(0,1fr);min-height:100vh;min-height:100dvh;
  background:linear-gradient(to right,var(--eq) 248px,transparent 248px)}
.eq-topo,.eq-veu,.eq-barra,.eq-fecha{display:none}
.eq-lado{grid-column:1;grid-row:1;position:sticky;top:0;height:100vh;height:100dvh;overflow-y:auto;overscroll-behavior:contain;
  background:var(--eq);color:var(--eq-texto);padding:20px 14px 0;display:flex;flex-direction:column}
.eq-lado>*{flex-shrink:0}
.eq-marca{display:flex;align-items:center;gap:10px;padding:0 8px 18px;min-width:0}
/* na barra lateral e na gaveta o selo do ambiente não cabe ao lado do
   «Equipa» (248px): vai sempre para a linha de baixo, alinhado com o nome
   (o quadrado de 28 e o espaço de 10). O ::after de largura inteira é a
   quebra; o fecho da gaveta fica na primeira linha. No cabeçalho do
   telemóvel e no ecrã de entrada cabe na mesma linha. */
.eq-marca:has(>.eq-amb){flex-wrap:wrap;row-gap:8px}
.eq-marca:has(>.eq-amb)::after{content:'';order:1;flex-basis:100%}
.eq-marca>.eq-amb{order:2;margin-left:38px}
.eq-nav{display:flex;flex-direction:column;gap:2px;padding-bottom:12px}
.nv{display:flex;align-items:center;gap:12px;width:100%;min-height:40px;padding:0 12px;border:0;border-radius:10px;
  background:transparent;color:var(--eq-texto);text-decoration:none;font-size:14.5px;font-weight:500;text-align:left;cursor:pointer;
  transition:background-color var(--rapido) var(--curva),color var(--rapido) var(--curva)}
@media(hover:hover) and (pointer:fine){.nv:hover{background:var(--eq-hover);color:var(--eq-branco)}}
/* o aceso também na letra (branca e mais forte): o escurecimento forçado do
   Samsung mexe nos fundos e deixa a frente */
.nv[aria-current="page"]{background:var(--eq-on);color:var(--eq-branco);font-weight:600}
.nv:focus-visible{outline-color:var(--eq-branco);outline-offset:-2px}
.nb{margin-left:auto;min-width:22px;height:20px;padding:0 6px;border-radius:999px;background:var(--cnt);color:var(--cnt-ink);
  font-size:12px;font-weight:700;letter-spacing:0;text-transform:none;display:inline-flex;align-items:center;justify-content:center}
.nb.erro{background:var(--cnt-erro);color:var(--cnt-erro-ink)}
/* os grupos que se recolhem (equipa-guiao.js:navHtml, alternarSeccao): o
   título é um botão com aria-expanded; a altura anima de 1fr a 0fr com os
   dois valores escritos, e o overflow que isso pede vive nos itens.
   Recolhido, o visibility tira os itens do Tab e do leitor de ecrã, só no
   fim da transição; o crachá do título (a soma dos itens) só aparece então */
.eq-sec{display:grid;min-width:0}
.eq-sec-tit{display:flex;align-items:center;gap:8px;width:100%;min-height:32px;margin:14px 0 2px;padding:6px 12px;border:0;border-radius:9px;
  background:transparent;color:var(--eq-fraco);cursor:pointer;text-align:left;font-size:11.5px;font-weight:600;letter-spacing:.08em;
  text-transform:uppercase;white-space:nowrap;transition:background-color var(--rapido) var(--curva),color var(--rapido) var(--curva)}
.eq-sec-txt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.eq-sec-tit .nb{display:none;margin-left:0}
.eq-sec.fechada>.eq-sec-tit .nb{display:inline-flex}
.eq-sec-seta{transition:transform var(--medio) var(--curva)}
.eq-sec.fechada>.eq-sec-tit .eq-sec-seta{transform:rotate(-90deg)}
@media(hover:hover) and (pointer:fine){.eq-sec-tit:hover{background:var(--eq-hover);color:var(--eq-branco)}}
.eq-sec-tit:active{background:var(--eq-on);color:var(--eq-branco)}
.eq-sec-tit:focus-visible{outline-color:var(--eq-branco);outline-offset:-2px}
.eq-sec-corpo{display:grid;grid-template-rows:1fr;transition:grid-template-rows var(--medio) var(--curva)}
.eq-sec.fechada>.eq-sec-corpo{grid-template-rows:0fr}
.eq-sec-itens{display:flex;flex-direction:column;gap:2px;min-height:0;overflow:hidden;margin:0 -10px;padding:0 10px;visibility:visible;transition:visibility 0s}
.eq-sec.fechada .eq-sec-itens{visibility:hidden;transition:visibility 0s linear var(--medio)}
/* o fundo pegado: a Documentação e quem está, sempre à vista com a divisória
   por cima; os grupos rolam por baixo dele. Vai rente ao fundo e de lado a
   lado (as margens de -14px), com a área segura lá dentro */
.eq-fundo{margin:auto -14px 0;position:sticky;bottom:0;z-index:1;padding:8px 14px calc(16px + var(--inset-bottom));
  border-top:1px solid var(--eq-linha);background:var(--eq);display:flex;flex-direction:column;gap:8px}
/* a ligação ao outro back office (KAN-553): na barra de 248px o texto parte
   em duas linhas iguais (sem o «dev» sozinho na de baixo), com folga em cima e em baixo */
.nv.eq-outro{padding-top:8px;padding-bottom:8px;line-height:1.3}
.nv.eq-outro span{text-wrap:balance}
.eq-quem{padding:12px;border-radius:12px;background:var(--eq-caixa);display:flex;align-items:center;gap:10px}
.eq-quem-txt{flex:1;min-width:0}
.eq-quem-nome{color:var(--eq-branco);font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.eq-quem-papel{color:var(--eq-texto);font-size:12.5px}
.eq-sair{flex:none;min-height:36px;padding:0 12px;border-radius:10px;border:1px solid var(--eq-linha);background:transparent;
  color:var(--eq-branco);font-size:14px;font-weight:600;cursor:pointer}
@media(hover:hover) and (pointer:fine){.eq-sair:hover{background:var(--eq-hover)}}
.eq-sair:focus-visible{outline-color:var(--eq-branco)}
.eq-main{grid-column:2;grid-row:1;min-width:0;padding:24px clamp(16px,3vw,36px) 48px}
.eq-miolo{max-width:1240px;margin:0 auto;display:flex;flex-direction:column;gap:16px}
/* o ☰ e o fecho da gaveta: quadrados de 44px na barra grafite */
.eq-burger,.eq-fecha{align-items:center;justify-content:center;flex:none;width:44px;height:44px;padding:0;border:0;border-radius:12px;
  background:transparent;color:var(--eq-branco);cursor:pointer;transition:background-color var(--rapido) var(--curva)}
.eq-burger:active,.eq-fecha:active{background:var(--eq-on)}
.eq-burger:focus-visible,.eq-fecha:focus-visible{outline-color:var(--eq-branco);outline-offset:-2px}
@media(hover:hover) and (pointer:fine){.eq-burger:hover,.eq-fecha:hover{background:var(--eq-hover)}}
/* A barra de baixo (o .tabbar da app): 76px — 9 em cima, destinos de 52, 14
   em baixo e o contorno — mais a área segura, vidro por cima do que rola. O
   destino aceso só muda de cor, a da frente, que o escuro forçado não apaga.
   A meio, no dev, o + «Novo cartão»: um botão sólido de 52px, não um quinto
   destino. A grelha lê quantos destinos há (d1…d4) e se há + (mais) para o
   manter ao centro, como a da app. */
.eq-barra{position:fixed;left:0;right:0;bottom:0;z-index:40;background:var(--eq-vidro);
  -webkit-backdrop-filter:blur(12px) saturate(140%);backdrop-filter:blur(12px) saturate(140%);border-top:1px solid var(--line);
  grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:2px;
  padding:9px calc(8px + var(--inset-right)) calc(14px + var(--inset-bottom)) calc(8px + var(--inset-left))}
.eq-barra.mais{grid-auto-flow:row;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto minmax(0,1fr) minmax(0,1fr)}
.eq-barra.mais.d3{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto minmax(0,2fr)}
.eq-barra.mais.d3 .eq-dest:last-child{width:50%;justify-self:center}
.eq-barra.mais.d2,.eq-barra.mais.d1{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}
.eq-dest{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;min-height:52px;padding:4px 2px;
  border:0;border-radius:12px;background:transparent;color:var(--faint);font-size:11.5px;font-weight:600;line-height:1.2;position:relative;cursor:pointer;
  transition:color var(--rapido) var(--curva)}
.eq-dest .i{width:22px;height:22px}
.eq-dest-txt{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.eq-dest[aria-current="page"],.eq-dest:active{color:var(--accent)}
@media(hover:hover) and (pointer:fine){.eq-dest:hover{color:var(--accent)}}
.eq-dest:focus-visible{outline-offset:-2px}
.eq-dest .nb{position:absolute;top:1px;left:calc(50% + 7px);margin:0;min-width:16px;height:16px;padding:0 4px;font-size:10px}
.eq-mais{width:52px;height:52px;margin:0 6px;padding:0;border:0;border-radius:16px;align-self:center;justify-self:center;
  background:var(--accent);color:var(--accent-ink);display:flex;align-items:center;justify-content:center;
  box-shadow:0 4px 12px color-mix(in srgb,var(--accent) 28%,transparent);cursor:pointer;
  transition:transform var(--rapido) var(--curva),box-shadow var(--rapido) var(--curva)}
.eq-mais .i{width:24px;height:24px;stroke-width:2}
.eq-mais:active{transform:scale(.94);box-shadow:0 1px 4px color-mix(in srgb,var(--accent) 20%,transparent)}
.eq-mais:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(max-width:340px){.eq-mais{width:48px;height:48px;margin:0 2px}}
/* Abaixo dos 900px: o cabeçalho grafite com o ☰ e a marca, pegado ao cimo; a
   barra lateral vira gaveta de 328px que entra da esquerda por cima de um véu
   (a mesma duração e curva nos dois, e o visibility a tirá-la do Tab quando
   fechada, só no fim da saída); a página de trás fica presa; a barra de
   baixo aparece e esconde-se com a gaveta aberta, e o miolo, o aviso e a
   pílula do QA ficam acima dela (--eq-barra). */
@media(max-width:899px){
  :root{--eq-barra:calc(76px + var(--inset-bottom))}
  html.eq-trava{overflow:hidden}
  .eq-app{display:block;background:none}
  .eq-topo{display:flex;align-items:center;gap:6px;position:sticky;top:0;z-index:30;min-height:56px;
    padding:calc(6px + var(--inset-top)) calc(16px + var(--inset-right)) 6px calc(6px + var(--inset-left));background:var(--eq)}
  .eq-burger,.eq-fecha{display:inline-flex}
  .eq-topo-marca{display:flex;align-items:center;gap:10px;min-width:0}
  /* com o selo do ambiente, o cabeçalho pede 351px: num ecrã mais estreito
     sai o «Equipa», e ficam o nome e o ambiente, que é o que distingue */
  @media(max-width:359px){.eq-topo-marca:has(.eq-amb) .eq-selo{display:none}}
  .eq-veu{display:block;position:fixed;inset:0;z-index:61;background:var(--veu);opacity:0;visibility:hidden;
    transition:opacity var(--medio) var(--curva),visibility 0s linear var(--medio)}
  body.eq-gaveta .eq-veu{opacity:1;visibility:visible;transition:opacity var(--medio) var(--curva),visibility 0s}
  .eq-lado{position:fixed;left:0;top:0;bottom:0;z-index:62;width:min(328px,88vw);height:auto;
    padding:calc(10px + var(--inset-top)) 14px 0 calc(14px + var(--inset-left));
    transform:translateX(-100%);visibility:hidden;
    transition:transform var(--medio) var(--curva),box-shadow var(--medio) var(--curva),visibility 0s linear var(--medio)}
  body.eq-gaveta .eq-lado{transform:none;visibility:visible;box-shadow:var(--shadow);
    transition:transform var(--medio) var(--curva),box-shadow var(--medio) var(--curva),visibility 0s}
  .eq-marca{padding:0 0 10px 8px}
  .eq-fecha{margin-left:auto}
  .eq-barra{display:grid}
  .eq-barra.d0:not(.mais){display:none}
  body.eq-gaveta .eq-barra{display:none}
  .eq-main{padding:18px 16px calc(40px + var(--eq-barra))}
  .eq-miolo{gap:14px}
}

/* ---- cabeçalho de cada secção ---- */
.cab{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px}
.cab-txt{flex:1 1 300px;min-width:0}
.cab h1{font-size:32px}
.cab .sub{font-size:14px;margin-top:4px}
.cab-acoes{display:flex;flex-wrap:wrap;gap:8px}
@media(max-width:899px){.cab h1{font-size:22px}}

/* ---- cartões ---- */
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;min-width:0}
.card-pad{padding:18px;display:flex;flex-direction:column;gap:12px}
.card-cab{padding:16px 18px 12px;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:flex-end}
.card-cab-txt{flex:1 1 260px;min-width:0;display:flex;flex-direction:column;gap:4px}
.card-pad>.card-cab-txt{flex:none}
.card-tit{font-size:16px}
.card-tit b{font-weight:inherit}
.card-tit-linha{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.card-pe{padding:0 18px 18px}
.card-nota{padding:10px 18px 14px;border-top:1px solid var(--line)}
.card-sub-tit{font-size:14px;padding:16px 18px 8px;border-top:1px solid var(--line)}
@media(max-width:899px){.card-pad{padding:14px}.card-cab{padding:14px 14px 10px}.card-pe{padding:0 14px 14px}}

/* ---- botões ---- */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border-radius:12px;
  border:1px solid var(--line2);background:var(--card);color:var(--ink);font-weight:600;font-size:15px;line-height:1.2;
  text-decoration:none;white-space:nowrap;cursor:pointer;
  transition:background-color var(--rapido) var(--curva),border-color var(--rapido) var(--curva)}
@media(hover:hover) and (pointer:fine){.btn:hover{background:var(--tint);color:var(--ink)}}
.btn:active{background:var(--press)}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
@media(hover:hover) and (pointer:fine){.btn.primary:hover{background:var(--accent-press);border-color:var(--accent-press);color:var(--accent-ink)}}
.btn.danger{background:var(--danger);border-color:var(--danger);color:var(--danger-ink)}
@media(hover:hover) and (pointer:fine){.btn.danger:hover{background:var(--danger-press);border-color:var(--danger-press);color:var(--danger-ink)}}
.btn.ghost{background:transparent;border-color:transparent}
@media(hover:hover) and (pointer:fine){.btn.ghost:hover{background:var(--chip)}}
.btn.sm{min-height:36px;padding:0 12px;font-size:14px;border-radius:10px}
.btn.so-icone{width:44px;padding:0}
.btn.lista{justify-content:flex-start;width:100%;white-space:normal;text-align:left;padding:10px 16px;line-height:1.3}
.btn.texto-aviso{color:var(--warn)}
.btn.texto-perigo{color:var(--danger)}
.btn:disabled{opacity:.5;cursor:not-allowed}
@media(hover:hover) and (pointer:fine){.btn:disabled:hover{background:var(--card)}}
.largo{width:100%}

/* ---- chips: filtros e modos; ligado é cobalto suave ---- */
.chips{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.chip{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line2);
  background:var(--card);color:var(--ink);font-size:14px;font-weight:500;white-space:nowrap;cursor:pointer;
  transition:background-color var(--rapido) var(--curva)}
@media(hover:hover) and (pointer:fine){.chip:hover{background:var(--tint)}}
.chip:active{background:var(--press)}
.chip.on,.chip:has(input:checked){background:var(--accent-soft);border-color:var(--accent);color:var(--accent-text)}
.chip:has(input:focus-visible){outline:2px solid var(--accent);outline-offset:2px}
.chip .n{opacity:.8}
span.chip{cursor:default}
summary.chip{list-style:none}
summary.chip::-webkit-details-marker{display:none}

/* ---- selos: retangulares, 22px ---- */
.badge{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:6px;font-size:12px;font-weight:600;
  white-space:nowrap;background:var(--chip);color:var(--muted);vertical-align:middle}
.badge.ac{background:var(--accent-soft);color:var(--accent-text)}
.badge.ok{background:var(--in-soft);color:var(--in)}
.badge.wa{background:var(--warn-soft);color:var(--warn)}
.badge.dg{background:var(--danger-soft);color:var(--danger)}

/* ---- campos ---- */
.campo{width:100%;min-height:46px;padding:0 14px;border-radius:12px;border:1px solid var(--line2);background:var(--field);color:var(--ink);font-size:15px}
textarea.campo{min-height:110px;padding:12px 14px;resize:vertical;line-height:1.45;display:block}
.campo::placeholder{color:var(--faint)}
.campo:focus{outline:0;border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.campo[aria-invalid="true"]{border:2px solid var(--danger)}
.campo-bloco{display:flex;flex-direction:column;gap:6px;min-width:0}
.campo-sufixo{display:flex;align-items:center;gap:6px;padding-right:12px}
.campo-sufixo input{flex:1;min-width:0;border:0;outline:0;background:transparent;min-height:44px;font-size:15px}
.campo-sufixo:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.campo-sufixo:has(input[aria-invalid="true"]){border:2px solid var(--danger)}
.rot{font-size:14px;font-weight:600;color:var(--ink)}
.req{color:var(--danger)}
.erro-txt{font-size:13px;font-weight:600;color:var(--danger)}
.erro-txt:empty{display:none}
.procura{display:flex;align-items:center;gap:8px;min-height:46px;padding:0 14px;border-radius:12px;border:1px solid var(--line2);
  background:var(--field);color:var(--faint);min-width:0}
.procura:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.procura input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--ink);font-size:15px;min-height:44px;-webkit-appearance:none;appearance:none}
.procura input::placeholder{color:var(--faint)}

/* ---- linhas de lista: tocar abre ---- */
.linha{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;padding:12px 18px;border:0;border-top:1px solid var(--line);
  background:transparent;color:inherit;font-size:14px;text-align:left}
.linha.tocavel{cursor:pointer;transition:background-color var(--rapido) var(--curva)}
@media(hover:hover) and (pointer:fine){.linha.tocavel:hover{background:var(--tint)}}
.linha.tocavel:active{background:var(--press)}
.linha.tocavel:focus-visible{outline-offset:-2px}
.linha-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.avatar{width:56px;height:56px;border-radius:50%;background:var(--accent-soft);color:var(--accent-text);display:flex;align-items:center;
  justify-content:center;font-weight:700;font-size:20px;flex:none}
.avatar.sm{width:36px;height:36px;font-size:13px}
.vazio{border:1px dashed var(--line2);border-radius:14px;padding:18px;color:var(--muted);display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.vazio-tit{color:var(--ink);font-weight:600}
.espera{display:flex;align-items:center;gap:10px;padding:18px;color:var(--muted)}
.espera b{color:var(--ink);font-weight:600}
.roda{width:18px;height:18px;border-radius:50%;border:2.5px solid var(--line2);border-top-color:var(--accent);flex:none;
  animation:roda var(--volta) linear infinite}
@keyframes roda{to{transform:rotate(360deg)}}

/* ---- tabelas ---- */
.tb-rola{overflow-x:auto}
.tb{width:100%;border-collapse:collapse;font-size:14px}
.tb th{text-align:left;font-size:12px;font-weight:600;color:var(--muted);padding:10px 16px;border-bottom:1px solid var(--line);white-space:nowrap}
.tb td{padding:10px 16px;border-top:1px solid var(--line);vertical-align:middle}
.tb .r{text-align:right}
.tb .nw{white-space:nowrap}
.tb td.det{color:var(--muted);font-size:13px;min-width:200px;overflow-wrap:anywhere}
.acoes-td{display:flex;gap:6px;justify-content:flex-end}
.tb tr.tb-erro td{border-top:0;padding-top:0}
.acao{background:var(--chip);border-radius:6px;padding:2px 6px;font-size:12.5px;white-space:nowrap}
.ligacao{border:0;background:transparent;padding:0;color:var(--accent);font:inherit;cursor:pointer;text-decoration:underline;
  text-underline-offset:2px;overflow-wrap:anywhere;text-align:left}
@media(hover:hover) and (pointer:fine){.ligacao:hover{color:var(--accent-text)}}
/* no telemóvel as tabelas compridas empilham: cada linha um bloco, cada célula com o rótulo da coluna */
@media(max-width:640px){
  .tb.empilha thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
  .tb.empilha tr{display:block;padding:10px 14px;border-top:1px solid var(--line)}
  .tb.empilha td{display:flex;flex-wrap:wrap;gap:4px 8px;justify-content:flex-end;align-items:baseline;padding:3px 0;border:0;text-align:right;min-width:0}
  .tb.empilha td::before{content:attr(data-rot);color:var(--muted);font-size:13px;text-align:left;flex:none;margin-right:auto}
  .tb.empilha td.det:empty{display:none}
  .card>.tb-rola:first-child .tb.empilha tbody tr:first-child{border-top:0}
  .tb.empilha td.acoes{justify-content:flex-end;padding-top:8px}
  .tb.empilha td.acoes::before{content:none}
  .tb.empilha td.det{min-width:0}
  .tb.empilha tr.tb-erro{border-top:0;padding-top:0}
}

/* ---- o aviso de baixo (o toast da app) ----
   A largura é a do conteúdo (width:max-content), até ao teto do max-width.
   Sem ela, um position:fixed com left:50% só tem metade do ecrã para se
   encolher (o «shrink-to-fit» mede do left até à borda direita): a 384px o
   aviso ficava com 192px, e com o Anular do kanban o texto partia-se sílaba a
   sílaba numa coluna (KAN-111). */
.eq-toast{position:fixed;left:50%;bottom:calc(20px + var(--inset-bottom));z-index:60;display:flex;align-items:center;gap:10px;
  width:max-content;max-width:min(560px,calc(100vw - 32px));padding:10px 10px 10px 16px;border-radius:14px;background:var(--toast);color:var(--toast-ink);
  font-size:14px;font-weight:500;box-shadow:var(--shadow);opacity:0;visibility:hidden;transform:translate(-50%,12px);
  transition:opacity var(--medio) var(--curva),transform var(--medio) var(--curva),visibility 0s linear var(--medio)}
.eq-toast.on{opacity:1;visibility:visible;transform:translate(-50%,0);transition-delay:0s}
.eq-toast.erro{box-shadow:inset 4px 0 0 var(--danger),var(--shadow)}
.eq-toast-txt{flex:1;min-width:0;overflow-wrap:anywhere}
.eq-toast-x{flex:none;width:36px;height:36px;border:0;border-radius:10px;background:transparent;color:inherit;cursor:pointer;
  display:inline-flex;align-items:center;justify-content:center}
.eq-toast-x:focus-visible{outline-color:currentColor}
/* no telemóvel o aviso fica acima da barra de baixo (a altura dela, --eq-barra, já leva a área segura) */
@media(max-width:899px){.eq-toast{bottom:calc(var(--eq-barra) + 12px)}}

/* ---- a janela de confirmação (as ações com motivo) ---- */
dialog.janela{border:0;padding:0;background:transparent;color:var(--ink);width:480px;max-width:calc(100vw - 32px);
  max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px)}
dialog.janela::backdrop{background:var(--veu)}
/* O teclado aberto (equipa-guiao.js:janelaSegueTeclado, KAN-220): quando o
   browser só encolhe a janela visível, a janela ficava ao centro do layout
   inteiro, com o fundo (e o campo) debaixo do teclado. Com o teclado aberto
   ela centra-se no que se vê (o topo e o fundo da janela visível) e não
   passa da altura dele. */
html.teclado-aberto dialog.janela{top:var(--vv-topo,0px);bottom:calc(100% - var(--vv-topo,0px) - var(--vv-alto,100dvh));
  max-height:calc(var(--vv-alto,100dvh) - 32px)}
/* a página trancada por baixo da janela (equipa-guiao.js:travarPagina), como
   a da app (estilos.css:html.noscroll): quem tranca é o overflow do html e o
   position:fixed do body, com o top a -scrollY; o body NÃO leva
   overflow:hidden, que o recortava a um ecrã ancorado no início e, com a
   página rolada, não se pintava nada por trás do véu */
html.eq-trava{overflow:hidden}
html.eq-trava body{position:fixed;left:0;right:0;width:100%}
.janela-corpo{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:20px;box-shadow:var(--shadow);
  display:flex;flex-direction:column;gap:14px}
.janela-corpo h2{font-size:18px}
.janela-txt{color:var(--muted);font-size:14px}
.janela-txt b{color:var(--ink)}
.janela-botoes{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;padding-top:4px}

/* ---- o ecrã de entrada ---- */
.entrada{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px 16px}
.entrada-cartao{width:100%;max-width:440px;overflow:hidden}
.entrada-topo{display:flex;align-items:center;gap:10px;padding:16px 20px;background:var(--eq)}
.entrada-corpo{padding:22px 20px 20px;display:flex;flex-direction:column;gap:14px}
.entrada-corpo h1{font-size:22px}
.entrada-corpo form{display:flex;flex-direction:column;gap:10px}
.entrada-passos{margin:0;padding-left:20px;color:var(--muted);font-size:14px;display:flex;flex-direction:column;gap:4px}
.entrada-quem{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:15px}

/* ---- pedidos e erros: a lista e, ao lado, o pedido aberto ---- */
.pd{display:flex;gap:16px;align-items:flex-start}
.pd-lista{flex:0 1 400px;overflow:hidden}
.pd-lista-topo{display:flex;flex-direction:column;gap:10px;padding:14px}
.pd-vazio{padding:0 14px 14px}
.rq{display:flex;flex-direction:column;gap:4px;width:100%;padding:12px 14px;border:0;border-top:1px solid var(--line);background:transparent;
  color:inherit;text-align:left;cursor:pointer;transition:background-color var(--rapido) var(--curva)}
@media(hover:hover) and (pointer:fine){.rq:hover{background:var(--tint)}}
.rq[aria-current="true"]{background:var(--accent-soft)}
.rq:focus-visible{outline-offset:-2px}
.rq-topo{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.rq-quando{margin-left:auto}
.rq-tit{font-weight:600}
.rq-nova{color:var(--accent-text);font-weight:650}
.rq-atraso{color:var(--danger);font-weight:650}
.rq-grupo{margin:0;padding:14px 14px 8px;border-top:1px solid var(--line);font-size:13px;font-weight:650;color:var(--muted)}
.pd-det{flex:1 1 0;min-width:0;overflow:hidden;container-type:inline-size}
/* no computador o pedido aberto fica à vista enquanto se corre a lista */
@media(min-width:1200px){.pd-det{position:sticky;top:24px;max-height:calc(100vh - 48px);max-height:calc(100dvh - 48px);overflow:auto}}
.pd-det-vazio{padding:18px}
.pd-det-cab{padding:18px 20px;display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start;border-bottom:1px solid var(--line)}
.pd-det-tit{flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:6px}
.pd-det-tit h2{font-size:20px;overflow-wrap:anywhere}
.pd-voltar{display:none;flex:1 0 100%;justify-content:flex-start;margin:-6px 0 0 -10px}
.pd-voltar.sempre{display:inline-flex}
.pd-det-corpo{display:flex;flex-wrap:wrap}
.pd-fio{flex:999 1 400px;min-width:0;padding:18px 20px;display:flex;flex-direction:column;gap:12px}
.pd-lado{flex:1 1 240px;min-width:0;padding:18px 20px;border-left:1px solid var(--line);background:var(--chip);display:flex;flex-direction:column;gap:8px}
.pd-lado .btn{align-self:flex-start;margin-top:4px}
.pd-nome{font-weight:600;display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}
.pd-lbl-sep{padding-top:10px}
.lado-linha{display:block;width:100%;border:0;background:transparent;padding:6px 0;color:var(--ink);text-align:left;font-size:13.5px;cursor:pointer}
@media(hover:hover) and (pointer:fine){.lado-linha:hover .lado-tit{text-decoration:underline}}
.lado-erro{display:flex;flex-direction:column;gap:2px;margin:0;padding:6px 0;font-size:13.5px}
button.lado-erro{min-height:44px;justify-content:center}
/* os pedidos do mesmo problema (KAN-531), e a escolha do principal na janela */
.junto{display:flex;gap:8px;align-items:flex-start;justify-content:space-between;border-top:1px solid var(--line);padding-top:4px}
.junto .lado-linha{display:flex;flex-direction:column;gap:2px;min-width:0;min-height:44px;overflow-wrap:anywhere}
.junto .btn{flex:none}
.junto-txt{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.junto-escolha{max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:4px}
.junto-escolha .menu-op{display:flex;flex-direction:column;gap:2px;min-height:44px;overflow-wrap:anywhere}
.junto-lista{margin:0;padding-left:20px;display:grid;gap:4px;overflow-wrap:anywhere}
.junto-resposta{max-height:180px;overflow:auto;padding:12px;border-radius:12px;background:var(--chip)}
.pd-contexto{display:flex;gap:8px;flex-wrap:wrap;align-items:baseline;overflow-wrap:anywhere}
.pd-cat{display:flex;flex-direction:column;gap:8px}
/* a decisão sobre um pedido de uma pessoa (aceitar ou recusar), e a resposta proposta */
.pd-decisao{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:12px 14px;border:1px solid var(--line);border-radius:12px}
.pd-decisao p{flex:1 1 260px;display:flex;flex-direction:column;gap:2px}
.pd-decisao-tit{font-weight:600}
.pd-decisao-botoes{display:flex;flex-wrap:wrap;gap:8px}
.pd-decisao-botoes .btn{flex:0 0 auto}
.pd-faixa{display:flex;width:100%;min-height:44px;align-items:center;gap:8px;padding:10px 12px;border:1px solid var(--danger);border-radius:12px;background:var(--card);color:var(--danger);font:inherit;font-weight:600;text-align:left;cursor:pointer}
.pd-conta{display:grid;gap:6px;padding:12px 14px;border:1px solid var(--line);border-radius:12px}
.pd-conta p{margin:0}
.pd-conta .badge{margin-left:6px}
.pd-conta .pd-decisao-botoes{margin-top:4px}
/* a resolução proposta de um ticket de segurança aceite: quem, quando e, por baixo, o texto */
.pd-resolucao{flex-direction:column;align-items:stretch;gap:8px}
.pd-resolucao p{flex:0 0 auto}
.pd-proposta{padding:10px 12px;border-radius:10px;background:var(--accent-soft);color:var(--accent-text)}
@container (max-width:660px){.pd-lado{border-left:0;border-top:1px solid var(--line)}}
/* o fio: o que a pessoa escreveu, as respostas e as notas internas */
.ms{display:flex;flex-direction:column;gap:6px;padding:14px;border-radius:12px;background:var(--chip)}
.ms.equipa{background:var(--accent-soft)}
/* o que a pessoa acrescentou ao pedido: o fundo do que ela escreveu, com um filete que o escuro forçado não apaga */
.ms.pessoa{border-left:3px solid var(--accent-text)}
.ms.pessoa .ms-quem{color:var(--ink)}
.ms-caps{display:flex;flex-wrap:wrap;gap:8px}
.ms-caps a{display:block;border:1px solid var(--line2);border-radius:10px;overflow:hidden;background:var(--card)}
.ms-caps img{display:block;width:96px;height:96px;object-fit:cover}
.ms.nota{background:var(--warn-soft);color:var(--warn)}
.ms-quem{font-size:13px;font-weight:600;color:var(--muted)}
.ms.nota .ms-quem{color:var(--warn)}
.ms-texto{white-space:pre-wrap;overflow-wrap:anywhere}
.ms-texto.mono{font-family:var(--letra-mono);font-size:12.5px;line-height:1.5;max-height:340px;overflow:auto}
/* a caixa de responder; o modo (Responder ou Nota interna) é um par de rádios */
.pd-resp{margin-top:4px;display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:14px;border:1px solid var(--line2)}
.pd-campos:empty{display:none}
.campos-tipo{display:flex;flex-wrap:wrap;gap:8px}
.campos-tipo>p{flex:1 0 100%}
.pd-resp-modos{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.pd-resp-modos .menu{margin-left:auto}
.pd-resp-pe{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end}
.pd-resp-pe>.sub{flex:1 0 100%}
.pd-resp .so-nota{display:none}
.pd-resp:has(#modoNota:checked) .so-nota{display:inline-flex}
.pd-resp:has(#modoNota:checked) .so-resposta{display:none}
.pd-resp:has(#modoNota:checked) textarea.campo{background:var(--warn-soft)}
.menu{position:relative}
.menu-lista{position:absolute;z-index:5;top:calc(100% + 6px);right:0;min-width:240px;max-width:min(360px,80vw);max-height:280px;overflow:auto;
  background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:var(--shadow);padding:6px}
.menu-op{display:block;width:100%;min-height:40px;padding:8px 12px;border:0;border-radius:8px;background:transparent;color:var(--ink);
  text-align:left;font-size:14px;cursor:pointer}
@media(hover:hover) and (pointer:fine){.menu-op:hover{background:var(--tint)}}
/* abaixo dos 1200px não cabem os dois: a lista ou o pedido, com o Voltar */
@media(max-width:1199px){
  .pd{flex-direction:column;align-items:stretch}
  .pd-lista,.pd-det{flex:none;max-width:none}
  .pd.com-det .pd-lista,.pd-det-vazio{display:none}
  .pd-voltar{display:inline-flex}
}
@media(max-width:899px){
  .pd-det-cab,.pd-fio,.pd-lado{padding:14px}
  .pd-resp{padding:12px}
  .pd-resp-pe .btn{flex:1 1 auto}
  .pd-resp-pe .sub{flex:1 0 100%}
}

/* ---- pessoas: a procura e a ficha ---- */
.pp-busca{padding:14px;display:flex;flex-wrap:wrap;gap:10px}
.pp-busca .procura{flex:1 1 260px}
.pp-conta{padding:12px 18px}
.fi-busca{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.fi-busca .procura{flex:1 1 280px;max-width:520px}
.fi-busca .sub{flex:1 1 260px}
.fi-cab{padding:20px;display:flex;flex-wrap:wrap;gap:16px;align-items:center}
.fi-cab-txt{flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:4px}
.fi-nome{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.fi-nome h1{font-size:26px;overflow-wrap:anywhere}
.fi-cab .sub{font-size:14px;overflow-wrap:anywhere}
.fi-cab-acoes{display:flex;flex-wrap:wrap;gap:8px}
.fi-grelha{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}
.fi-main{flex:999 1 520px;min-width:0;display:flex;flex-direction:column;gap:16px}
.fi-lado{flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:16px}
.kvs{padding:4px 20px 10px}
.kv{display:flex;gap:12px;padding:10px 0;border-top:1px solid var(--line);font-size:14px}
.kv:first-child{border-top:0}
.kv>span:first-child{flex:0 0 170px;color:var(--muted)}
.kv>span:last-child{flex:1;min-width:0;overflow-wrap:anywhere;display:flex;flex-direction:column;gap:2px}
@media(max-width:899px){.fi-cab{padding:14px}.fi-nome h1{font-size:22px}.kvs{padding:2px 14px 8px}.linha{padding:12px 14px}}
@media(max-width:520px){.kv{flex-direction:column;gap:2px}.kv>span:first-child{flex:none}}
/* o interruptor de cada serviço: 46×28, cobalto ligado */
.sv-grelha{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));border-top:1px solid var(--line);margin-bottom:-1px}
.sv{display:flex;align-items:center;gap:12px;min-height:60px;padding:12px 18px;border-bottom:1px solid var(--line);cursor:pointer}
.sv-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.sv-nome{font-weight:600}
.sv.off .sv-nome{color:var(--muted)}
.aviso-txt{color:var(--warn);font-weight:600}
/* a pergunta antes de desligar um serviço (equipa-guiao.js:mostrarAvisoDesligar): a faixa âmbar do canvas */
.sv-aviso{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:4px 18px 18px;padding:12px 14px;border-radius:12px;background:var(--warn-soft);color:var(--warn);font-size:14px}
.sv-aviso p{flex:1 1 280px;margin:0}
.sv-aviso-acoes{display:flex;gap:8px}
.sv-aviso .sv-aviso-sim{background:var(--warn);border-color:var(--warn);color:var(--card)}
.sw{position:relative;flex:none;width:46px;height:28px;border-radius:999px;border:0;padding:0;background:var(--line2);cursor:pointer;
  transition:background-color var(--medio) var(--curva)}
.sw::before{content:'';position:absolute;inset:-8px}
.sw::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:var(--eq-branco);
  box-shadow:0 1px 2px rgba(16,24,40,.24);transition:transform var(--medio) var(--curva)}
.sw[aria-checked="true"]{background:var(--accent)}
.sw[aria-checked="true"]::after{transform:translateX(18px)}
.sw:disabled{opacity:.45;cursor:not-allowed}
.acoes-cartao .btn.lista{min-height:44px}
.rs-pessoa .linha{min-height:0;padding:8px 0;border-top:0;font-size:13.5px}

/* ---- operação ---- */
.hb-fila,.st-fila{display:flex;flex-wrap:wrap;gap:12px}
.hb{flex:1 1 240px;display:flex;flex-direction:column;gap:6px;padding:16px;border-radius:14px;border:1px solid var(--line);background:var(--card)}
.hb.wa{border-color:color-mix(in srgb,var(--warn) 45%,var(--line));background:color-mix(in srgb,var(--warn-soft) 60%,var(--card))}
.hb.wa .sub{color:var(--warn)}
.hb.dg{border-color:color-mix(in srgb,var(--danger) 45%,var(--line));background:color-mix(in srgb,var(--danger-soft) 60%,var(--card))}
.hb.dg .sub{color:var(--danger)}
.hb-topo{display:flex;align-items:center;gap:8px}
.hb-nome{font-weight:600;flex:1;min-width:0}
.seccao-tit{font-size:20px}
.op-consumo{display:flex;flex-direction:column;gap:12px}
.st{flex:1 1 150px;display:flex;flex-direction:column;gap:2px;padding:14px 16px;border-radius:14px;background:var(--card);border:1px solid var(--line);min-width:0}
.st-valor{font-family:var(--letra-titulo);font-size:30px;font-weight:650;letter-spacing:-.015em;line-height:1.15;overflow-wrap:anywhere}
.st-valor small{font-family:var(--letra);font-size:15px;font-weight:500;color:var(--muted);letter-spacing:0}
.st .sub.wa{color:var(--warn);font-weight:600}
.st .sub.dg{color:var(--danger);font-weight:600}
.op-duas{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}
.op-tectos{flex:999 1 460px;overflow:hidden}
.op-pesadas{flex:1 1 300px}
.lm{display:flex;flex-direction:column;gap:6px;padding:12px 18px;border-top:1px solid var(--line)}
.lm-topo{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}
.lm-nome{flex:1 1 180px;min-width:0}
.lm-pct{min-width:44px;text-align:right;color:var(--muted);font-size:13px}
.lm-pct.wa{color:var(--warn);font-weight:600}
.lm-pct.dg{color:var(--danger);font-weight:700}
.barra{display:block;width:100%;height:8px;border:0;border-radius:4px;background:var(--chip);overflow:hidden;-webkit-appearance:none;appearance:none;color:var(--accent)}
.barra::-webkit-progress-bar{background:var(--chip);border-radius:4px}
.barra::-webkit-progress-value{background:var(--accent);border-radius:4px}
.barra::-moz-progress-bar{background:var(--accent);border-radius:4px}
.barra.wa::-webkit-progress-value{background:var(--warn)}
.barra.wa::-moz-progress-bar{background:var(--warn)}
.barra.dg::-webkit-progress-value{background:var(--danger)}
.barra.dg::-moz-progress-bar{background:var(--danger)}
/* o consumo à cabeça (KAN-144): cada quadrado e cada linha dos tectos é um
   botão que abre o gráfico do valor (equipa-guiao.js:verSerie); o ícone do
   gráfico ao lado do nome diz que se toca. O sinal do dedo é o :active; o
   :hover só com rato */
.op-consumo-cab{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px}
.st-topo{display:flex;align-items:center;gap:6px;min-width:0}
.st-topo .sub{flex:1;min-width:0}
.st-ic,.lm-ic{color:var(--faint);flex:none}
.st-toque{font:inherit;color:inherit;text-align:left;cursor:pointer;
  transition:background-color var(--rapido) var(--curva),border-color var(--rapido) var(--curva)}
.st-toque:active{background:var(--press)}
@media(hover:hover) and (pointer:fine){.st-toque:hover{background:var(--tint);border-color:var(--line2)}.st-toque:hover .st-ic{color:var(--accent)}}
.lm-toque{width:100%;margin:0;border:0;border-top:1px solid var(--line);border-radius:0;background:transparent;font:inherit;color:inherit;
  text-align:left;cursor:pointer;transition:background-color var(--rapido) var(--curva)}
.lm-toque:active{background:var(--press)}
@media(hover:hover) and (pointer:fine){.lm-toque:hover{background:var(--tint)}.lm-toque:hover .lm-ic{color:var(--accent)}}
.lm-toque:focus-visible,.st-toque:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.lm-ic{align-self:center}
/* o cartão do gráfico, na janela do back office: o título com o Fechar, os
   seis horizontes numa grelha (cabem a 390 numa linha só), e o gráfico. O
   horizonte escolhido muda a letra, a borda e o peso — o escurecimento
   forçado do Samsung Internet apaga as diferenças de fundo, não as da frente */
.sr-janela{gap:12px}
.sr-cab{display:flex;align-items:center;gap:8px;margin:-6px -8px 0 0}
.sr-cab h2{flex:1;min-width:0;overflow-wrap:anywhere}
.sr-horizontes{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}
.sr-horizontes .chip{justify-content:center;padding:0 4px}
.sr-horizontes .chip.on{font-weight:700}
.sr-corpo{min-height:262px;display:flex;flex-direction:column}
.sr-estado{flex:1;display:flex;flex-direction:column;justify-content:center}
.sr-grafico{display:flex;flex-direction:column;gap:6px}
/* a cabeça: o que cada ponto é (e o tecto) à esquerda, a leitura no canto
   direito, por cima do desenho; o lugar dela existe sempre, do tamanho do
   molde com todas as leituras empilhadas (design.md «Um gráfico lê-se com o dedo») */
.sr-cabeca{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:6px 8px}
.sr-legenda{flex:1 1 13em;display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px}
.sr-leg-tecto{display:inline-flex;align-items:center;gap:6px;color:var(--danger);font-weight:600;white-space:nowrap}
.sr-amostra{width:16px;height:0;border-top:2px dashed var(--danger)}
.sr-ler{display:grid;justify-items:end;margin-left:auto;max-width:100%}
.sr-ler>*,.sr-molde>span{grid-area:1/1}
.sr-molde{display:grid;justify-items:end;visibility:hidden}
.sr-molde>span,.sr-leitura{font-size:13.5px;font-weight:600;white-space:nowrap;padding:4px 10px;border-radius:8px;border:1px solid transparent}
.sr-leitura{background:var(--chip);border-color:var(--line2);color:var(--ink);font-variant-numeric:tabular-nums}
.sr-desenho{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px}
.sr-y{display:flex;flex-direction:column;justify-content:space-between;align-items:flex-end;font-size:11.5px;color:var(--faint);padding:2px 0}
.sr-y span{line-height:1}
/* o gesto é horizontal: o pan-y deixa a rolagem vertical ao browser e dá o resto ao dedo que lê */
.sr-caixa{position:relative;height:180px;touch-action:pan-y;cursor:crosshair;border-radius:6px;-webkit-user-select:none;user-select:none}
.sr-caixa:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.sr-svg{display:block;width:100%;height:100%;overflow:visible}
.sr-grade{stroke:var(--line);stroke-width:1;vector-effect:non-scaling-stroke}
.sr-tecto{stroke:var(--danger);stroke-width:1.5;stroke-dasharray:6 4;vector-effect:non-scaling-stroke}
.sr-area{fill:var(--accent);opacity:.12}
.sr-linha{fill:none;stroke:var(--accent);stroke-width:2;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
.sr-so{stroke:var(--accent);stroke-width:8;stroke-linecap:round;vector-effect:non-scaling-stroke}
.sr-guia{stroke:var(--muted);stroke-width:1;stroke-dasharray:3 3;vector-effect:non-scaling-stroke}
.sr-ponto{stroke:var(--accent);stroke-width:10;stroke-linecap:round;vector-effect:non-scaling-stroke}
.sr-guia.off,.sr-ponto.off{display:none}
.sr-x{display:flex;justify-content:space-between;padding-left:0}
/* a passagem do dia (1d e 7d): a linha tracejada na cor da frente das linhas secundárias,
   por baixo da série (como a passagem do ano nos gráficos da app, graficos.js:divisoesSvg), e o
   dia novo numa faixa de 14px por cima do desenho, para nunca ficar por cima da linha da série;
   o eixo dos valores desce o mesmo para continuar alinhado com a grade */
.sr-divisao{stroke:var(--line2);stroke-width:1;stroke-dasharray:3 3;vector-effect:non-scaling-stroke}
.sr-com-dias .sr-caixa{padding-top:14px}
.sr-com-dias .sr-y{padding-top:16px}
.sr-dias{position:absolute;top:0;left:0;right:0;height:14px;pointer-events:none}
.sr-dia{position:absolute;top:0;left:0;transform:translateX(3px);font-size:10.5px;line-height:14px;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}
.sr-dia.esq{transform:translateX(calc(-100% - 3px))}
.sr-dia.off{display:none}
.sr-nota{padding-top:2px}
.ps{display:flex;gap:10px;align-items:baseline;font-size:14px;padding:8px 0;border-top:1px solid var(--line)}
.ps:first-of-type{border-top:0}
.ps code{flex:1;min-width:0;color:var(--muted);font-size:12.5px;overflow-wrap:anywhere}
.op-resumo{margin:0 18px 16px;border:1px solid var(--line);border-radius:14px;overflow:hidden}
.op-resumo-cab{padding:12px 16px;display:flex;flex-direction:column;gap:2px;background:var(--chip)}
.op-teste-botoes{padding-top:2px}
/* as contas de teste na lista das sessões (equipa-guiao.js:contaDeTesteHtml):
   uma secção que abre e fecha por conta, fechada à partida; a seta vira
   quando abre */
.st-contas{border-top:1px solid var(--line)}
.st-contas+.card-pe{border-top:1px solid var(--line);padding-top:16px}
.st-conta+.st-conta{border-top:1px solid var(--line)}
.st-conta>summary{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;min-height:48px;padding:13px 18px;cursor:pointer;list-style:none}
.st-conta>summary::-webkit-details-marker{display:none}
.st-conta>summary:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
@media(hover:hover) and (pointer:fine){.st-conta>summary:hover{background:var(--tint)}}
.st-seta{display:inline-flex;align-self:center;color:var(--muted);transform:rotate(-90deg)}
.st-conta[open]>summary .st-seta{transform:none}
.st-corpo{padding:0 0 8px}
.st-acoes{padding:0 18px 10px}
@media(max-width:899px){.st-conta>summary{padding:13px 14px}.st-acoes{padding:0 14px 10px}}
.end-form{padding:14px 18px 18px;border-top:1px solid var(--line);background:var(--chip);display:flex;flex-direction:column;gap:10px}
.end-campos{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}
.end-campos .campo-bloco{flex:1 1 200px}
.end-campos .end-motivo{flex:2 1 240px}
.end-campos .btn{margin-top:26px}
@media(max-width:899px){.st-valor{font-size:21px}.op-resumo{margin:0 14px 14px}.end-form{padding:14px}.end-campos .btn{margin-top:0;width:100%}}

/* ---- rasto ---- */
.rs-filtro{padding:14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.rs-filtro .procura{flex:1 1 260px;max-width:420px}
/* o voltar da linha do tempo é filho do miolo (uma coluna): sem isto estica e centra */
.rs-volta{align-self:flex-start}
/* o rasto das pessoas (equipa-guiao.js:verRastoPessoas, verRastoResumo,
   verRastoPessoa): as abas, a barra dos filtros, o pseudónimo em monoespaçado,
   os selos dos sinais com contorno e letra na cor (lêem-se quando o browser
   escurece o fundo à força) e a linha de cada sinal marcada no contorno */
.rs-abas{gap:8px}
.rs-barra{padding:14px;display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center}
.rs-pid{font-family:var(--letra-mono);font-weight:600;letter-spacing:.02em;white-space:nowrap}
.cab h1 .rs-pid{font-size:.8em}
.rs-pessoa-id{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-end}
.rs-sinais{display:inline-flex;flex-wrap:wrap;gap:4px;justify-content:flex-end}
.badge.rs-s{border:1px solid currentColor}
.badge.rs-s b{font-weight:700}
.rs-tb td{vertical-align:top}
.rs-alvo-bloco{display:flex;flex-direction:column;gap:2px;min-width:0}
/* o que se fez, em palavras (rastoFezHtml): o rótulo do botão a forte, e o
   descritor que o dicionário não conhece cru e discreto, em monoespaçado */
.rs-rotulo{font-weight:600}
.rs-cru{font-family:var(--letra-mono);font-size:12px;color:var(--muted);overflow-wrap:anywhere}
/* o topo de cada sessão: as páginas visitadas e os registos que mudou */
.rs-sessao-resumo{display:flex;flex-direction:column;gap:4px;padding:12px 18px 0;font-size:13.5px}
.rs-sessao-resumo p{margin:0}
.rs-tb td.rs-n{font-weight:700}
.rs-tb td.rs-n.wa{color:var(--warn)}
.rs-tb td.rs-n.dg{color:var(--danger)}
.rs-ev tr.rs-sinal td:first-child{box-shadow:inset 3px 0 0 var(--warn)}
.rs-ev tr.rs-sinal.dg td:first-child{box-shadow:inset 3px 0 0 var(--danger)}
.rs-ev tr.rs-sinal td{color:var(--warn);font-weight:600}
.rs-ev tr.rs-sinal.dg td{color:var(--danger)}
.rs-ev tr.rs-passa td{padding:8px 16px;color:var(--accent-text);font-weight:600;font-size:13px;border-top:1px dashed var(--accent)}
.rs-ev tr.rs-passa .i{vertical-align:-3px;margin-right:6px}
.rs-sessoes{display:flex;flex-direction:column;gap:10px}
.rs-sessao{overflow:hidden}
.rs-sessao>summary{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;min-height:48px;padding:12px 18px;cursor:pointer;list-style:none}
.rs-sessao>summary::-webkit-details-marker{display:none}
.rs-sessao>summary:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.rs-sessao[open]>summary{border-bottom:1px solid var(--line)}
.rs-sessao[open]>summary .st-seta{transform:none}
.rs-sessao-selos{display:inline-flex;flex-wrap:wrap;gap:4px;margin-left:auto}
.rs-passa-entre{display:flex;align-items:center;gap:8px;padding:2px 18px;color:var(--accent-text);font-size:13px;font-weight:600}
.rs-passa-entre .i{transform:rotate(-90deg)}
.rs-no-pedido{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.rs-no-pedido:empty,.rs-na-ficha:empty{display:none}
.rs-na-ficha .btn .rs-pid{font-size:13px}
.rs-legenda>summary{display:flex;align-items:center;gap:10px;min-height:48px;padding:12px 18px;cursor:pointer;list-style:none}
.rs-legenda>summary::-webkit-details-marker{display:none}
.rs-legenda>summary:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.rs-legenda[open]>summary .st-seta{transform:none}
.rs-legenda dl{margin:0;padding:0 18px 16px;display:grid;grid-template-columns:auto 1fr;gap:8px 12px;align-items:baseline}
.rs-legenda dd{margin:0}
abbr[title]{text-decoration:none}
@media(hover:hover) and (pointer:fine){.rs-sessao>summary:hover,.rs-legenda>summary:hover{background:var(--tint)}}
@media(max-width:899px){.rs-sessao>summary,.rs-legenda>summary{padding:12px 14px}.rs-legenda dl{padding:0 14px 14px}.rs-passa-entre{padding:2px 14px}.rs-sessao-resumo{padding:12px 14px 0}}
@media(max-width:640px){
  .rs-ev tr.rs-sinal{box-shadow:inset 3px 0 0 var(--warn)}
  .rs-ev tr.rs-sinal.dg{box-shadow:inset 3px 0 0 var(--danger)}
  .rs-ev tr.rs-sinal td:first-child{box-shadow:none}
  .tb.empilha tr.rs-passa td{display:block;text-align:left;padding:4px 0}
  .tb.empilha tr.rs-passa td::before{content:none}
  .rs-legenda dl{grid-template-columns:1fr}
  .rs-sessao-selos{margin-left:0}
}

/* o dedo precisa de 44px; e quem pediu menos movimento não vê a roda a correr */
@media(pointer:coarse){.btn.sm,.chip,.nv,.eq-sair,.eq-sec-tit,.menu-op,.ligacao{min-height:44px}.eq-toast-x{width:44px;height:44px}.lado-linha{padding:10px 0}}
/* as chaves de acesso (KAN-514): a caixa da entrada, a ligação do «Perdi»,
   o aviso de onde se entra, as linhas das chaves, os cargos a marcar e a
   ligação do convite por extenso */
.chave-caixa{display:flex;flex-direction:column;gap:10px}
.chave-caixa [hidden]{display:none}
.chave-perdi{align-self:flex-start;border:0;background:transparent;padding:0;color:var(--accent-text);font:inherit;font-size:14px;font-weight:600;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.entrada-ou{border-top:1px solid var(--line);padding-top:14px}
.chave-aviso{margin:0 0 14px;padding:12px 14px;border:1px solid var(--warn);border-radius:12px;background:var(--warn-soft);color:var(--ink);font-size:14px}
.chave-caixa .chave-aviso{margin:0}
.chave-linha{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 18px;border-top:1px solid var(--line)}
.chave-txt{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:2px}
.chave-txt .i-sm{vertical-align:-3px}
.membro-cartao{margin-bottom:14px}
/* os avisos (KAN-513): o cartão deste aparelho, o campo com o botão ao lado e uma linha por tipo, com as colunas dos dois caminhos */
.av-este{display:flex;flex-direction:column;align-items:flex-start;gap:12px}
.av-campo{display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px}
.av-caixa{flex:1 1 200px;min-width:0}
.av-botoes{display:flex;gap:8px}
.av-tipo{display:flex;align-items:center;gap:4px;min-height:52px;padding:4px 12px 4px 18px;border-top:1px solid var(--line)}
.av-nome{flex:1;min-width:0}
.av-col{flex:none;width:66px;display:flex;justify-content:center}
.av-topo{min-height:0;padding-bottom:8px;border-top:0;color:var(--muted);font-size:12.5px}
@media(max-width:899px){.av-tipo{padding-left:14px;padding-right:6px}}
.cargos-campo{border:0;margin:0;padding:0}
.cargos-ops{display:flex;flex-wrap:wrap;gap:8px}
.cargo-op{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;border:1px solid var(--line2);border-radius:10px;background:var(--field);color:var(--ink);font-size:14px;cursor:pointer}
.cargo-op input{width:18px;height:18px;margin:0;accent-color:var(--accent)}
.cargo-op:has(input:checked){border-color:var(--accent);color:var(--accent-text);background:var(--accent-soft)}
.ligacao-convite{display:block;margin-top:10px;padding:10px 12px;border:1px solid var(--line2);border-radius:10px;background:var(--tint);color:var(--ink);font-family:var(--letra-mono);font-size:12.5px;word-break:break-all;user-select:all}
@media(max-width:899px){.chave-linha{padding:12px 14px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition-duration:0s!important}.roda{animation-duration:2.4s}}
`;

/* O ecrã de entrada, para quem ainda não está dentro: o cartão com a faixa
   grafite da marca, um título e o que fazer a seguir.
   Recebe: titulo — o título do cartão (texto, já seguro); corpo — o HTML do
   que vem por baixo (string, com as interpolações já escapadas); env
   (opcional) — o ambiente do worker, para o selo do ambiente na faixa (quem
   entra sabe em que back office está); sem ele, sem selo.
   Devolve: o HTML do miolo da página (string). */
function cartaoDeEntrada(titulo, corpo, env) {
  return `<main class="entrada"><div class="card entrada-cartao">
    <div class="entrada-topo">${marcaDaEquipa(env ? ambienteDaEquipa(env) : 'outro')}</div>
    <div class="entrada-corpo"><h1>${titulo}</h1>${corpo}</div>
  </div></main>`;
}

/* A pílula do QA no back office do dev: os dados dela (o ambiente e quem
   está, com o id de autor dos tickets — rotas/qa.js:autorDaEquipa) e o
   /equipa/qa.js, depois do guião (equipa-qa.js).
   Recebe: eu — a sessão de equipa; ambiente — o env.ENV_NAME ('' ou nada em
   produção); app — true quando esta sessão veio da app de teste
   (equipa.js:entrarPelaSessaoDeTeste) e a pode abrir, e a montra (o menu da
   pílula só oferece «Ver a montra» e «Voltar à app» então); appUrl — a
   origem da app (endereco-unico.js:origemDaApp): o back office vive noutro
   host, e as idas da pílula à app e à montra levam-na à frente do caminho.
   Devolve: o HTML (texto, vazio sem ambiente). */
function htmlDoQa(eu, ambiente, app, appUrl) {
  if (!ambiente) return '';
  const dados = { ambiente: String(ambiente), id: autorDaEquipa(eu), nome: eu.nome || '' };
  if (app === true) dados.app = true;
  if (typeof appUrl === 'string' && /^https?:\/\/[^/]+$/.test(appUrl)) dados.appUrl = appUrl;
  return `\n<script type="application/json" id="dados-qa">${paraScript(dados)}</script>
<script src="/equipa/qa.js"></script>`;
}

// Quem não tem sessão não vê a ferramenta, nem sabe o que lá está.
// Recebe: eu — a sessão de equipa (objeto com nome, discordId e papeis/papel),
// ou nada quando não há sessão válida; opcoes (opcional) — {qa: o
// env.ENV_NAME do dev, '' em produção; app: true quando a sessão veio da app
// de teste e o menu da pílula pode levar à app e à montra; appUrl: a origem
// da app, que essas idas levam à frente}: com ele a
// página leva a pílula do QA (equipa-qa.js), o seu CSS e os dados dela, e o
// kanban da equipa (o /equipa/kanban.css, o /equipa/kanban.js depois do
// guião e kanban: true nos dados); sem ele, nada disso e kanban: false. O
// mesmo opcoes.qa diz o ambiente (envDasOpcoes): no dev e na produção, a
// marca leva o selo do ambiente, aqui e no ecrã de entrada, e quem também
// entra no outro back office tem a ligação para ele no fundo da barra
// (lib/papeis.js:outroBackOffice, KAN-553).
// Devolve: Response HTML — a ferramenta inteira com sessão; sem ela, o ecrã
// de entrada (401): a chave de acesso, o «Perdi a minha chave de acesso» e,
// enquanto o Discord existir (até ao KAN-516), o /entrar do bot.
export function paginaEquipa(eu, opcoes) {
  const env = envDasOpcoes(opcoes);
  const ambiente = env ? ambienteDaEquipa(env) : 'outro';
  if (!eu) {
    return new Response(pagina(cartaoDeEntrada('Ferramenta de equipa', `
      <div class="chave-caixa" data-chave="entrar">
        <button class="btn primary largo" type="button" data-chave-acao="entrar">Entrar com a chave de acesso</button>
        ${SEM_CHAVES}
        <p class="erro-txt" data-chave-erro role="alert"></p>
        <button class="ligacao chave-perdi" type="button" data-chave-acao="perdi">Perdi a minha chave de acesso</button>
        <p class="sub" data-chave-ok role="status"></p>
      </div>
      <p class="sub entrada-ou">Ou entra a partir do Discord. A ligação que o bot dá vale cinco minutos e uma só utilização.</p>
      <ol class="entrada-passos">
        <li>No servidor do Discord, corre <b>/entrar</b>.</li>
        <li>Abre a ligação que o bot te manda.</li>
        <li>Carrega em <b>Entrar</b>.</li>
      </ol>`, env) + '<script src="/equipa/entrar.js"></script>', 'Entrar'), {
      status: 401,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP_ESTRITA },
    });
  }

  const papeis = (eu.papeis && eu.papeis.length ? eu.papeis : [eu.papel]).filter(Boolean);
  const cats = catsDe(papeis);
  const dados = {
    nome: eu.nome,
    discordId: eu.discordId,
    papeis,
    cats,
    master: papeis.indexOf('master') > -1,
    // vê os pedidos sobre os dados pessoais (KAN-525)
    dados: podeNosDados(papeis, 'ver'),
  };
  // o kanban da equipa só existe fora de produção (o ENV_NAME do dev em opcoes.qa)
  const kanban = !!(opcoes && opcoes.qa);
  /* o outro back office (KAN-553), só para quem também entra nele: uma
     ligação no fundo da barra, por cima da tua chave, que abre o /equipa de
     lá num separador à parte (no Android, no browser ou na app instalada de
     lá); a sessão e a chave são de cada host, e lá entra-se com a de lá */
  const outro = env ? outroBackOffice(env, papeis) : null;
  const htmlDoOutro = outro
    ? `<a class="nv eq-outro" href="${escapar(outro.url)}" target="_blank" rel="noopener">${ICONE_TROCAR}<span>${escapar(outro.nome)}</span></a>\n      `
    : '';

  /* A moldura (a navegação da app, web/app/navegacao.js): o cabeçalho do
     telemóvel com o ☰ e a marca; o véu; a barra lateral — a gaveta abaixo dos
     900px — com a marca e o fecho, os destinos (o guião pinta-os no #nav, só
     os que os papéis abrem, em grupos que se recolhem) e o fundo pegado com
     a Documentação e quem está dentro, com o Sair; o miolo; e a barra de
     baixo do telemóvel (#tabbar, o mesmo id da app: a pílula do QA
     afasta-se dela sozinha, web/cloud/qa.js:qaLimites). */
  const corpo = `<div class="eq-app">
  <header class="eq-topo" id="topo">
    <button type="button" class="eq-burger" id="burger" aria-label="Abrir o menu" aria-expanded="false" aria-controls="gaveta" data-acao="abrirGaveta">${ICONE_MENU}</button>
    <div class="eq-topo-marca">${marcaDaEquipa(ambiente)}</div>
  </header>
  <div class="eq-veu" aria-hidden="true" data-acao="fecharGaveta"></div>
  <aside class="eq-lado" id="gaveta" aria-label="Menu da equipa">
    <div class="eq-marca">${marcaDaEquipa(ambiente)}<button type="button" class="eq-fecha" aria-label="Fechar o menu" data-acao="fecharGaveta">${ICONE_FECHAR}</button></div>
    <nav class="eq-nav" id="nav" aria-label="Equipa"></nav>
    <div class="eq-fundo">
      ${htmlDoOutro}<button type="button" class="nv" data-acao="ir" data-arg="avisos">${ICONE_AVISOS}<span>Avisos</span></button>
      <button type="button" class="nv" data-acao="ir" data-arg="chave">${ICONE_CHAVE}<span>A tua chave de acesso</span></button>
      <a class="nv" href="/equipa/docs">${ICONE_DOCS}<span>Documentação</span></a>
      <div class="eq-quem">
        <div class="eq-quem-txt"><p class="eq-quem-nome">${escapar(eu.nome)}</p><p class="eq-quem-papel">${escapar(papeis.join(' · ') || 'sem papel')}</p></div>
        <button type="button" class="eq-sair" data-acao="sair">Sair</button>
      </div>
    </div>
  </aside>
  <main class="eq-main" id="principal"><div class="eq-miolo" id="conteudo"><div class="espera" role="status"><span class="roda" aria-hidden="true"></span><span><b>À espera do servidor.</b></span></div></div></main>
  </div>
  <nav class="eq-barra" id="tabbar" aria-label="Atalhos da equipa"></nav>
  <div class="eq-toast" id="aviso" role="status" aria-live="polite"></div>
  <dialog class="janela" id="dialogo" aria-labelledby="janelaTit"></dialog>
<script type="application/json" id="dados-equipa">${paraScript({ eu: dados, ESTADOS, CATS, kanban })}</script>
<script src="/equipa/guiao.js"></script>${kanban ? '\n<script src="/equipa/kanban.js"></script>' : ''}
<script src="/equipa/objetivos.js"></script>
<script src="/equipa/avisos.js"></script>${htmlDoQa(eu, opcoes && opcoes.qa, opcoes && opcoes.app, opcoes && opcoes.appUrl)}`;

  return new Response(pagina(corpo, 'Equipa', kanban, true), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP_ESTRITA },
  });
}

/* A página que a ligação do Discord abre.

   Abrir não entra. Mostra quem é e põe um botão — e é o botão que gasta a
   ligação. É o que impede que uma pré-visualização, um leitor de links ou o
   browser a adiantar-se gastem a ligação antes da pessoa lá chegar.

   O endereço leva o token, por isso a página não pode deixar sair um
   referer nem ficar em cache.

   A exceção é o bilhete da passagem do dev (quem.passagem,
   equipa.js:entrarPelaSessaoDeTeste): esse nunca vai para o Discord nem para
   lado nenhum onde um leitor de ligações o abra, chega num redirecionamento
   do host da app, e a página carrega o /equipa/entrar.js (GUIAO_ENTRADA),
   que carrega no botão por ela. Quem passa da app para o back office chega
   já com a sessão, pelo mesmo POST de sempre.
   Recebe: token — o token da ligação (string, segue escondido no formulário);
   v — a verificação do token (objeto com estado — 'boa', 'nao-existe',
   'usada' ou 'expirou' — e quem, a pessoa que vai entrar); depois (opcional) —
   'docs' para seguir para a documentação depois de entrar; env (opcional) —
   o ambiente do worker, para o selo do ambiente na marca.
   Devolve: Response HTML — o botão de entrar (200) ou o porquê de não dar (410). */
export function paginaEntrada(token, v, depois, env) {
  const cabecalhos = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': CSP_ESTRITA,
  };

  if (v.estado !== 'boa') {
    const porque = {
      'nao-existe': 'Esta ligação não existe.',
      usada: 'Esta ligação já foi usada. Cada uma serve uma vez só.',
      expirou: 'Esta ligação expirou. Valem cinco minutos.',
    }[v.estado] || 'Esta ligação não serve.';
    return new Response(pagina(cartaoDeEntrada('Não dá para entrar', `
      <p>${porque}</p>
      <p class="sub">Corre <b>/entrar</b> outra vez no Discord para teres outra.</p>`, env), 'Entrar'), { status: 410, headers: cabecalhos });
  }

  const quem = v.quem || {};
  const papeis = (quem.papeis && quem.papeis.length ? quem.papeis : [quem.papel]).filter(Boolean);
  const passagem = quem.passagem === true;
  return new Response(pagina(cartaoDeEntrada('Ferramenta de equipa', `
      <p class="entrada-quem">Entras como <b>${escapar(quem.nome || '')}</b>
        <span class="badge ac">${escapar(papeis.join(' · ') || 'sem papel')}</span></p>
      <form method="POST" action="/equipa/entrar"${passagem ? ' data-passagem="1"' : ''}>
        <input type="hidden" name="t" value="${escapar(token)}">
        ${depois === 'docs' ? '<input type="hidden" name="depois" value="docs">' : ''}
        <button class="btn primary largo" type="submit">Entrar</button>
      </form>
      <p class="sub">${passagem ? 'A entrar com a sessão da app de teste.' : 'A ligação vale uma vez só e gasta-se ao carregares em Entrar.'}</p>`, env)
      + (passagem ? '<script src="/equipa/entrar.js"></script>' : ''), 'Entrar'), { status: 200, headers: cabecalhos });
}

// O que as páginas das chaves dizem num aparelho sem chaves de acesso (o WebView da APK): o guião mostra-o.
const SEM_CHAVES = '<p class="chave-aviso" data-chave-sem hidden>Este ecrã não tem chaves de acesso. Abre o back office no browser ou na app instalada.</p>';

/* A página da ligação de um convite do master, ou da recuperação do master
   (equipa-chaves.js:rotasChavesDaEntrada, KAN-514). Abrir não gasta nada: a
   página diz para quem é, com que cargos, e o botão cria a chave de acesso
   neste aparelho e entra (o /equipa/entrar.js). Um convite que já não serve
   diz uma frase só, sem dizer porquê. O endereço leva o token: sem referer e
   sem cache.
   Recebe: modo — 'convite' ou 'recuperar'; v — {token, nome, papeis} quando
   a ligação vale, ou null; env (opcional) — o ambiente do worker, para o
   selo do ambiente na marca.
   Devolve: Response HTML — 200 com o botão, ou 410. */
export function paginaChave(modo, v, env) {
  const cabecalhos = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': CSP_ESTRITA,
  };
  const convite = modo === 'convite';
  if (!v) {
    return new Response(pagina(cartaoDeEntrada(convite ? 'Este convite já não serve' : 'Esta ligação já não serve', `
      <p>${convite ? 'Foi usado, expirou ou não existe.' : 'Foi usada, expirou ou não existe.'}</p>
      <p class="sub">${convite ? 'Pede outro a quem te convidou.' : 'Pede outra na página de entrada, em «Perdi a minha chave de acesso».'}</p>`, env), 'Entrar'), { status: 410, headers: cabecalhos });
  }
  const papeis = (v.papeis || []).filter(Boolean);
  return new Response(pagina(cartaoDeEntrada(convite ? 'Convite para a equipa' : 'Recuperar o acesso', `
      <p class="entrada-quem">${convite ? 'Para' : 'Uma chave nova para'} <b>${escapar(v.nome || '')}</b>
        <span class="badge ac">${escapar(papeis.join(' · ') || 'sem cargo')}</span></p>
      <p class="sub">Cria uma chave de acesso (passkey) neste aparelho: passas a entrar no back office com o desbloqueio do ecrã, a impressão digital, o rosto ou o PIN, sem palavra-passe.</p>
      <div class="chave-caixa" data-chave="${convite ? 'convite' : 'recuperar'}" data-token="${escapar(v.token)}">
        <button class="btn primary largo" type="button" data-chave-acao="criar">Criar a chave de acesso</button>
        ${SEM_CHAVES}
        <p class="erro-txt" data-chave-erro role="alert"></p>
      </div>
      <p class="sub">${convite ? 'O convite serve uma vez e gasta-se ao criares a chave.' : 'A ligação vale 30 minutos e serve uma vez. As tuas outras chaves continuam a funcionar: remove a do aparelho perdido em «A tua chave de acesso».'}</p>`, env)
      + '<script src="/equipa/entrar.js"></script>', 'Entrar'), { status: 200, headers: cabecalhos });
}

/* O guião da página de entrada, servido em /equipa/entrar.js
   (paginas-recursos.js), de quem ainda não entrou. Duas coisas:
   · a passagem do dev (paginaEntrada, quem.passagem): carrega no Entrar uma
     vez, pela pessoa. Um bilhete do Discord nunca o pede: aí é a pessoa que
     carrega;
   · as chaves de acesso (KAN-514), nas páginas com um [data-chave]: a de
     entrada (Entrar com a chave de acesso, e o Perdi a minha chave de acesso)
     e a do convite e da recuperação (Criar a chave de acesso), com o cliente
     das chaves (lib/equipa-webauthn-cliente.js:CLIENTE_CHAVES). Os pedidos
     levam o cabeçalho do back office e vão em JSON (equipa.js:escritaSemCliente).
     Sem PublicKeyCredential (o WebView da APK), mostra a frase de onde se
     entra e esconde o botão. */
export const GUIAO_ENTRADA = `/* A passagem da app de teste para o back office: o formulário segue sozinho, uma vez. */
(function () {
  var f = document.querySelector('form[data-passagem]');
  if (!f || f.getAttribute('data-enviado')) return;
  f.setAttribute('data-enviado', '1');
  f.submit();
})();
` + CLIENTE_CHAVES + String.raw`
/* As chaves de acesso nas páginas de entrada, do convite e da recuperação. */
(function () {
  var caixa = document.querySelector('[data-chave]');
  if (!caixa) return;
  var modo = caixa.getAttribute('data-chave'), token = caixa.getAttribute('data-token') || '', ocupado = false;
  var parte = function (n) { return caixa.querySelector('[data-chave-' + n + ']'); };
  var dizer = function (n, t) { var p = parte(n); if (p) p.textContent = t || ''; };
  if (!chavesNoAparelho()) {
    var sem = parte('sem'); if (sem) sem.hidden = false;
    var b0 = caixa.querySelector('[data-chave-acao="entrar"],[data-chave-acao="criar"]'); if (b0) b0.hidden = true;
  }
  /* Um POST em JSON com o cabeçalho do back office; um erro traz a frase do servidor. */
  function enviarJson(rota, corpo) {
    return fetch(rota, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Rendorium-Equipa': '1' }, body: JSON.stringify(corpo || {}),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || 'Não deu. Tenta outra vez.');
        return j;
      });
    });
  }
  /* O botão parado enquanto o aparelho e o servidor respondem. */
  function esperar(b, sim) {
    ocupado = sim;
    if (!b) return;
    if (!b.getAttribute('data-texto')) b.setAttribute('data-texto', b.textContent);
    b.disabled = sim;
    b.textContent = sim ? 'À espera…' : b.getAttribute('data-texto');
  }
  /* Entrou: o back office abre onde o endereço diz (/equipa#pedidos/…, o de
     um aviso tocado com a sessão acabada), ou no princípio. Mudar só o que vem
     depois do # não recarregava a página. */
  function abrirOBackOffice() {
    if (/^\/equipa\/?$/.test(location.pathname) && location.hash) location.reload();
    else location.assign('/equipa');
  }
  function entrar(b) {
    return enviarJson('/equipa/chave/opcoes').then(function (j) { return usarChaveDoAparelho(j.opcoes); })
      .then(function (r) { return enviarJson('/equipa/chave/entrar', { resposta: r }); });
  }
  function criar() {
    var base = modo === 'convite' ? '/equipa/convite' : '/equipa/recuperar';
    return enviarJson(base + '/opcoes', { token: token }).then(function (j) { return criarChaveNoAparelho(j.opcoes); })
      .then(function (r) { return enviarJson(base + '/registar', { token: token, resposta: r }); });
  }
  caixa.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-chave-acao]') : null;
    if (!b || ocupado) return;
    var acao = b.getAttribute('data-chave-acao');
    dizer('erro', ''); dizer('ok', '');
    esperar(b, true);
    if (acao === 'perdi') {
      enviarJson('/equipa/recuperar').then(function (j) { dizer('ok', j.mensagem || ''); }, function (x) { dizer('erro', x.message); })
        .then(function () { esperar(b, false); });
      return;
    }
    (acao === 'entrar' ? entrar(b) : criar()).then(abrirOBackOffice, function (x) {
      dizer('erro', erroDaChave(x));
      esperar(b, false);
    });
  });
})();
/* Um aviso tocado com esta página aberta (equipa-instalavel.js:GUIAO_DO_TRABALHADOR, KAN-513): o sítio fica no endereço, para depois de entrar. */
if ('serviceWorker' in navigator && navigator.serviceWorker.addEventListener) {
  navigator.serviceWorker.addEventListener('message', function (e) {
    var h = /^\/equipa(#.*)$/.exec(String((e.data && e.data.abrir) || ''));
    if (h && /^\/equipa\/?$/.test(location.pathname)) location.hash = h[1];
  });
}
`;

// As duas quebras de linha (U+2028 e U+2029) que o JSON deixa passar dentro de
// uma string e o JavaScript antigo não; feitas por código para ninguém as colar sem as ver.
const QUEBRAS_JS = new RegExp('[' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');

/* Um valor posto dentro de um <script> (hoje, o <script type="application/json">
   dos dados da sessão): o JSON dele, com o < trocado pelo escape. O
   JSON.stringify não escapa o <, e um </script> num nome — o global_name do
   Discord aceita-o — fechava o bloco e abria outro com o que viesse a
   seguir. O escape (barra, u, 003c) lê-se < no JSON.parse do guião, e o
   valor chega igual; as quebras U+2028 e U+2029 vão pelo mesmo caminho.
   Recebe: v — o valor (qualquer coisa que o JSON aceite).
   Devolve: o texto JSON, seguro dentro de um <script>. */
function paraScript(v) {
  return JSON.stringify(v).replace(/</g, '\\u003c')
    .replace(QUEBRAS_JS, (c) => '\\u' + c.charCodeAt(0).toString(16));
}

// escapa HTML para as interpolações destas páginas (do lado do cliente
// existe o gémeo, esc)
// Recebe: s — o valor a escapar (qualquer coisa; null e undefined viram '').
// Devolve: string com &, <, >, " e ' trocados pelas entidades HTML.
function escapar(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (m) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
  ));
}
