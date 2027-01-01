/* O percurso num aparelho a sério: a página que já lá está aberta.
   ----------------------------------------------------------------
   O percorrer.js --cdp liga-se aqui a uma WebView (a app de dev) ou a um
   separador do browser do telemóvel, pelo protocolo das DevTools. Ao contrário
   do percurso no computador, a página tem dono: há uma conta aberta, e o
   aparelho volta às mãos de alguém no fim. Daí as duas coisas que este ficheiro
   faz antes de qualquer toque:

   1. Recusa (porqueRecusar) tudo o que não for o dev com uma conta do /test. Só
      lê para o saber, e a conta é a que o servidor diz, não a que a página diz.
   2. Põe a página em ensaio (entrarEmEnsaio): o que a app grava no aparelho
      fica numa cópia em memória, e o que manda ao servidor recebe um «sim» sem
      sair. Recarregar a página é o bastante para voltar tudo ao que era, e a
      página recarrega-se sozinha se o percurso deixar de dar sinal.

   As funções que correm na página não usam nada de fora de si: o Playwright
   passa-as como funções, e a CSP não deixa avaliar texto. */

// a única morada que se aceita: a da app de dev. A produção e o back office ficam de fora.
const HOST = 'dev.rendorium.com';
// o domínio das contas do /test (worker/src/teste.js:eContaDeTeste)
const DOMINIO_TESTE = '@teste.rendorium.com';
// quanto tempo a página espera por um sinal do percurso antes de se recarregar
const SEM_SINAL_MS = 60000;

/* Uma recusa ou um aparelho que não está pronto: diz-se a frase, sem o rasto
   do programa por trás. */
class Recusa extends Error {}

/* Diz se um endereço é o da app de dev.
   Recebe: url. Devolve: true só em https e no host exato, sem porta. */
function eDoDev(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && u.host === HOST; } catch (e) { return false; }
}

/* Escolhe a página pela lista que o aparelho dá, antes de se ligar a alguma.
   Recebe: lista — o que o /json responde ([{type, url}]).
   Devolve: nada. Lança uma Recusa se a única aberta não for a da app de dev: o
   Playwright liga-se a todos os separadores, e os outros são da pessoa. */
function escolherPagina(lista) {
  const paginas = (lista || []).filter((p) => p.type === 'page');
  const nossas = paginas.filter((p) => eDoDev(p.url));
  if (nossas.length === 1 && paginas.length === 1) return;
  if (nossas.length === 1) throw new Recusa('Há outros separadores abertos no browser, e a esses não me ligo. Deixa só o do ' + HOST + ' e repete.');
  if (nossas.length > 1) throw new Recusa('Há ' + nossas.length + ' separadores do ' + HOST + ' abertos. Deixa só um e repete.');
  if (paginas.some((p) => /^https:\/\/(?:www\.|equipa\.)?rendorium\.com(?:[/:?#]|$)/.test(p.url))) {
    throw new Recusa('O que está aberto é a Rendorium de produção, e aí não se toca. Abre a Rendorium DEV e repete.');
  }
  if (paginas.some((p) => /^https:\/\/equipa-dev\.rendorium\.com(?:[/:?#]|$)/.test(p.url))) {
    throw new Recusa('Está aberto o back office. Volta à app, na Rendorium DEV, e repete.');
  }
  throw new Recusa('Não encontrei a Rendorium DEV aberta. Abre-a no telemóvel, deixa-a no ecrã e repete.');
}

/* O que se lê da página para decidir se se lhe toca. Corre na página e não
   muda nada: o único pedido é um GET da conta.
   Devolve: promessa de {url, ambiente, visivel, leitura, trancada, local, servidor} —
   local e servidor são {id, email} da conta, na página e no servidor, ou null. */
async function lerPagina() {
  const w = window, so = (u) => (u && u.id ? { id: String(u.id), email: String(u.email || '') } : null);
  let servidor = null;
  try {
    const r = await w.fetch('/api/me', { headers: w.CW && w.CW.user && w.CW.user.token ? { Authorization: 'Bearer ' + w.CW.user.token } : {}, credentials: 'same-origin', cache: 'no-store' });
    if (r.ok) servidor = so(await r.json());
  } catch (e) { /* sem rede: fica null, e recusa-se */ }
  const portao = document.getElementById('cwEmail');
  return {
    url: w.location.href,
    ambiente: (w.CW && w.CW.ambiente) || '',
    visivel: document.visibilityState === 'visible',
    leitura: !!w.CW_LEITURA,
    trancada: !!(w.CW && w.CW.trancado) || !!(portao && getComputedStyle(portao).display !== 'none'),
    local: so(w.CW && w.CW.user),
    servidor,
  };
}

/* Decide se o percurso pode tocar na página.
   Recebe: p — o que o lerPagina leu.
   Devolve: a razão para não tocar, dita a quem tem o telemóvel; '' se pode. */
function porqueRecusar(p) {
  const deTeste = (u) => !!u && u.email.endsWith(DOMINIO_TESTE);
  const COMO = ' Abre uma ligação do /test na Rendorium DEV e repete.';
  if (!eDoDev(p.url)) return 'Esta página não é a da app de dev (' + HOST + '), e não lhe toco.';
  if (!p.ambiente || p.ambiente === 'producao') return 'A app não diz que está no ambiente de teste, e não lhe toco.';
  if (p.leitura) return 'Está aberta a vista da conta de uma pessoa, e não lhe toco.' + COMO;
  if (!p.local) return 'Não há nenhuma conta aberta.' + COMO;
  if (!p.servidor) return 'O servidor não confirmou de quem é a conta aberta (sem rede, ou a sessão acabou), e não lhe toco.' + COMO;
  if (p.servidor.id !== p.local.id || !deTeste(p.servidor) || !deTeste(p.local)) return 'A conta aberta não é uma conta de teste, e não lhe toco.' + COMO;
  if (p.trancada) return 'A conta de teste está parada num ecrã que pede uma ação.' + COMO;
  if (!p.visivel) return 'A app não está à vista. Acende o ecrã, deixa a Rendorium DEV aberta e repete.';
  return '';
}

/* Põe a página em ensaio. Corre na página, antes de o percurso mexer em alguma
   coisa, e outra vez se ela se recarregar a meio.
   - o localStorage e o sessionStorage passam a cópias em memória, cheias com o
     que lá estava: a app lê o mesmo e não grava nada no aparelho;
   - um pedido que mudava alguma coisa no servidor não sai, e recebe um «sim»;
     o estado da conta deixa de se pedir (304, «não mudou»), para o servidor não
     desfazer a meio os dados de exemplo, que só existem aqui;
   - os métodos da ponte da APK que fazem alguma coisa calam-se; os que só dizem
     como ela está respondem na mesma;
   - sem sinal do percurso durante o limite, a página recarrega-se, e fica como
     estava antes dele.
   Recebe: limite — os milissegundos sem sinal.
   Devolve: true se ficou tudo trocado; com false não se pode tocar em nada. */
function entrarEmEnsaio(limite) {
  const w = window;
  if (w.__ensaio) return w.__ensaio.isolado;
  const trocar = (alvo, nome, valor) => {
    try { Object.defineProperty(alvo, nome, { value: valor, configurable: true, writable: true }); } catch (e) { /* vê-se no fim */ }
  };
  const emMemoria = (real) => {
    const m = new Map();
    for (let i = 0; i < real.length; i++) m.set(real.key(i), real.getItem(real.key(i)));
    return {
      getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null),
      setItem: (k, v) => { m.set(String(k), String(v)); },
      removeItem: (k) => { m.delete(String(k)); },
      clear: () => { m.clear(); },
      key: (i) => [...m.keys()][i] ?? null,
      get length() { return m.size; },
    };
  };
  const ensaio = { isolado: false, travados: {}, vivo: Date.now() };
  let memL, memS;
  try { memL = emMemoria(w.localStorage); memS = emMemoria(w.sessionStorage); } catch (e) { return false; }

  const verdadeiro = w.fetch.bind(w);
  const dizerQueSim = (corpo) => Promise.resolve(new w.Response(JSON.stringify(corpo), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
  const pedir = (entrada, init) => {
    const pedido = entrada && typeof entrada === 'object' && 'method' in entrada ? entrada : null;
    const u = new URL(pedido ? pedido.url : String(entrada), w.location.href);
    const metodo = String((init && init.method) || (pedido && pedido.method) || 'GET').toUpperCase();
    if (metodo !== 'GET' && metodo !== 'HEAD') {
      const qual = metodo + ' ' + u.pathname.replace(/[A-Fa-f0-9]{16,}/g, '…');
      ensaio.travados[qual] = (ensaio.travados[qual] || 0) + 1;
      let ops = [];
      try { ops = JSON.parse(init.body).ops || []; } catch (e) { /* não era um envio de registos */ }
      return dizerQueSim(u.pathname === '/api/sync' ? { results: ops.map(() => ({ ok: true })) } : { ok: true });
    }
    if (u.origin === w.location.origin && u.pathname === '/api/state') return Promise.resolve(new w.Response(null, { status: 304 }));
    return verdadeiro(entrada, init);
  };

  trocar(w, 'localStorage', memL);
  trocar(w, 'sessionStorage', memS);
  trocar(w, 'fetch', pedir);
  trocar(w.navigator, 'sendBeacon', () => true);
  // os anexos, a cache e o service worker (o pedido de avisos, a versão nova) ficam fora do alcance
  trocar(w, 'indexedDB', undefined);
  trocar(w, 'caches', undefined);
  try { _idb = null; } catch (e) { /* a app ainda não carregou: não há ligação aberta */ }
  trocar(w.navigator, 'serviceWorker', undefined);

  const ponte = w.Android;
  let muda = ponte;
  if (ponte) {
    const SO_DIZEM = ['versaoApk', 'diagnosticoBackOffice', 'avisosEstado', 'avisosDiagnostico', 'avisosPerguntado'];
    muda = new Proxy({}, { get: (_, k) => (typeof ponte[k] !== 'function' ? undefined : SO_DIZEM.includes(k) ? () => ponte[k]() : () => {}), has: (_, k) => k in ponte });
    trocar(w, 'Android', muda);
  }

  try { ensaio.isolado = w.Android === muda && w.localStorage === memL && w.sessionStorage === memS && w.fetch === pedir &&
    w.indexedDB === undefined && w.caches === undefined && w.navigator.serviceWorker === undefined; } catch (e) { ensaio.isolado = false; }
  w.__ensaio = ensaio;
  setInterval(() => { if (Date.now() - ensaio.vivo > limite) w.location.reload(); }, 1000);
  return ensaio.isolado;
}

/* As medidas verdadeiras do aparelho, lidas na página.
   Devolve: {largura, altura, densidade, ecra: {largura, altura}, toque, tema, versao, apk, agente}. */
function medirAparelho() {
  let apk = '';
  try { apk = String(window.Android.versaoApk()); } catch (e) { /* no browser não há ponte */ }
  return {
    largura: innerWidth, altura: innerHeight, densidade: window.devicePixelRatio,
    ecra: { largura: window.screen.width, altura: window.screen.height },
    toque: matchMedia('(pointer:coarse)').matches, tema: document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'),
    versao: window.VERSAO, apk, agente: window.navigator.userAgent,
  };
}

/* Liga-se ao aparelho e devolve a página da app de dev. Não aplica nada do que
   o Playwright costuma impor (tamanho, tema, foco): a página é a que lá está.
   Recebe: cdp — o endereço, como http://127.0.0.1:9222.
   Devolve: promessa de {navegador, pagina}. Lança uma Recusa se não houver uma
   página, e só uma, da app de dev. */
async function ligar(cdp) {
  let lista;
  try { lista = await (await fetch(new URL('/json', cdp))).json(); } catch (e) {
    throw new Recusa('O telemóvel deixou de responder. Confirma que a Rendorium DEV está aberta e repete.');
  }
  escolherPagina(lista);
  const { chromium } = require('playwright');
  // isWebView: a WebView do Android às vezes não anuncia a página à primeira, e o Playwright insiste
  const navegador = await chromium.connectOverCDP(cdp, { noDefaults: true, isWebView: true });
  const pagina = navegador.contexts().flatMap((c) => c.pages()).find((p) => eDoDev(p.url()));
  if (!pagina) { await navegador.close(); throw new Recusa('A página da Rendorium DEV fechou-se. Abre-a e repete.'); }
  return { navegador, pagina };
}

/* Corre o percurso numa página ligada, e deixa o aparelho como estava: recusa
   o que não deve tocar, põe a página em ensaio, e no fim (ou numa falha)
   recarrega-a por uma ligação nova, sem nada do percurso lá dentro.
   Recebe: cdp — o endereço; fazer — função assíncrona (pagina, aparelho).
   Devolve: promessa de {aparelho, travados, browser} — travados são os pedidos
   que o ensaio não deixou sair ({«POST /api/sync»: n}). */
async function noAparelho(cdp, fazer) {
  const { navegador, pagina } = await ligar(cdp);
  let emEnsaio = false, morada = '', sinal = null;
  const ouvidos = [];   // só se tiram os que aqui se puseram: o Playwright também se ouve a si próprio
  const ouvir = (quem, que, f) => { quem.on(que, f); ouvidos.push(() => quem.removeListener(que, f)); };
  const browser = 'chromium ' + navegador.version();
  try {
    const razao = porqueRecusar(await pagina.evaluate(lerPagina));
    if (razao) throw new Recusa(razao);
    morada = pagina.url();
    emEnsaio = true;
    // se a app se recarregar a meio, a página nova já nasce em ensaio
    await pagina.addInitScript(entrarEmEnsaio, SEM_SINAL_MS);
    if (!(await pagina.evaluate(entrarEmEnsaio, SEM_SINAL_MS))) throw new Recusa('Este browser não deixa experimentar sem gravar no telemóvel, e não lhe toco.');
    const aparelho = await pagina.evaluate(medirAparelho);

    /* o que pára o percurso por fora: a página que se recarrega ou fecha, o
       telemóvel que se desliga, o ecrã que se apaga (sem ecrã não há desenhos,
       e o percurso ficava à espera deles para sempre), e o Ctrl+C */
    const parou = new Promise((ok, falha) => {
      const dizer = (frase) => falha(new Recusa(frase));
      ouvir(pagina, 'domcontentloaded', () => dizer('A app recarregou-se a meio (uma versão nova?). Repete.'));
      ouvir(pagina, 'close', () => dizer('A app fechou-se a meio. Abre-a e repete.'));
      ouvir(navegador, 'disconnected', () => dizer('Perdi a ligação ao telemóvel. Confirma a rede e a Depuração sem fios, e repete.'));
      ouvir(process, 'SIGINT', () => dizer('Parado a pedido.'));
      let escondida = 0;
      sinal = setInterval(() => {
        pagina.evaluate(() => { window.__ensaio.vivo = Date.now(); return document.visibilityState; }).then((v) => {
          escondida = v === 'visible' ? 0 : escondida + 1;
          if (escondida > 1) dizer('O ecrã apagou-se ou a app saiu da frente. Deixa-a à vista e repete.');
        }, () => {});
      }, 3000);
    });
    await Promise.race([fazer(pagina, aparelho), parou]);
    return { aparelho, browser, travados: await pagina.evaluate(() => window.__ensaio.travados) };
  } finally {
    clearInterval(sinal);
    ouvidos.forEach((tirar) => tirar());
    await navegador.close().catch(() => {});
    if (emEnsaio) await repor(cdp, morada);
  }
}

/* Recarrega a página por uma ligação nova: a anterior, ao fechar, levou o
   ensaio que nascia com cada página, e esta já não o tem. Se não se conseguir,
   a página recarrega-se sozinha por falta de sinal, e diz-se.
   Recebe: cdp; morada — o endereço em que a página estava.
   Devolve: promessa de true se a app voltou a abrir com a conta. */
async function repor(cdp, morada) {
  let navegador = null;
  try {
    const l = await ligar(cdp);
    navegador = l.navegador;
    await l.pagina.evaluate((m) => { window.history.replaceState(window.history.state, '', m); }, morada);
    await l.pagina.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await l.pagina.waitForFunction(() => !window.__ensaio && !!(window.CW && window.CW.user), null, { timeout: 30000 });
    console.log('a app voltou ao que era, com a mesma conta.');
    return true;
  } catch (e) {
    console.error('Não consegui confirmar que a app voltou ao que era. Fecha a Rendorium DEV e abre-a outra vez: nada do percurso ficou gravado.');
    return false;
  } finally {
    if (navegador) await navegador.close().catch(() => {});
  }
}

module.exports = { HOST, DOMINIO_TESTE, Recusa, eDoDev, escolherPagina, lerPagina, porqueRecusar, entrarEmEnsaio, medirAparelho, noAparelho };
