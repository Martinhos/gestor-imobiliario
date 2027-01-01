// Quem tem a versão anterior instalada abre a nova: nada se parte nem se perde?
// ----------------------------------------------------------------------------
//   node testes/ui/atualizacao.mjs                     da etiqueta «publicado» para a árvore de agora
//   node testes/ui/atualizacao.mjs --de <commit>
//   node testes/ui/atualizacao.mjs --avaria <nome>     com uma avaria reposta: tem de chumbar (AVARIAS)
//
// O percurso começa sempre com a app acabada de instalar, e foi a quem já a
// tinha que a produção partiu duas vezes. Aqui levanta-se a versão publicada,
// enche-se a conta, desliga-se a rede e muda-se um registo, troca-se o servidor
// pela versão de agora, na mesma base, e recarrega-se: o service worker novo
// toma conta, a concha é toda da versão nova, a sessão continua sem se ver o
// ecrã de entrada, os dados estão lá, a mudança chega ao servidor, a app volta
// a abrir sem rede e a consola está limpa.
//
// Só no Chromium. O endereço é app.localhost: em localhost e em 127.0.0.1 a
// app não regista o service worker, e era por isso que nada disto se via.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAIZ, git, levantar, migrar, subirVersao, trazer, versaoDe } from './servidores.mjs';

const exigir = createRequire(import.meta.url);
const SAIDA = path.join(RAIZ, 'testes/ui/relatorio/atualizacao');
const dormir = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/* As avarias que este teste existe para apanhar, cada uma com as trocas que a
   repõem na versão nova: no web/sw.js, ou no ficheiro que a avaria disser. O
   testes/percurso-atualizacao.test.js confere que os textos ainda lá estão. */
export const AVARIAS = {
  // 2026-09-12: a navegação era servida da resposta redirecionada do /index.html, e o browser recusa-a
  'index-redirecionado': [
    ["const SHELL = ['/',", "const SHELL = ['/index.html',"],
    ["e.request.mode === 'navigate' ? '/' : e.request", "e.request.mode === 'navigate' ? '/index.html' : e.request"],
    ['if (!res || !res.redirected) return res;', 'return res;'],
  ],
  // a v31, pela cache: a concha com o mesmo nome reescrita por baixo da página que a está a usar
  'cache-reescrita': [
    ['c.keys().then((ks) => (ks.length ? null : c.addAll(SHELL)))', 'c.addAll(SHELL)'],
  ],
  // a v31, pelo worker: o novo assumia sozinho, a meio de um carregamento
  'assume-sozinho': [
    ['e.waitUntil(encherSeVazia());', 'self.skipWaiting(); e.waitUntil(encherSeVazia());'],
  ],
  // a sessão de quem já estava dentro deixa de valer: o servidor novo procura-a noutro cookie
  'sessao-perdida': [
    ["const m = (request.headers.get('Cookie') || '').match(/(?:^|;\\s*)gi_session=", "const m = (request.headers.get('Cookie') || '').match(/(?:^|;\\s*)gi_sessao=", 'worker/src/auth.js'],
  ],
};

/* Repõe uma avaria na versão de uma pasta.
   Recebe: pasta — a da versão nova, que é uma cópia; nome — a avaria.
   Devolve: nada — rebenta se o ficheiro já não tiver o que trocar. */
export function reporAvaria(pasta, nome) {
  if (!AVARIAS[nome]) throw new Error('não há a avaria «' + nome + '»: ' + Object.keys(AVARIAS).join(', '));
  for (const [de, para, onde = 'web/sw.js'] of AVARIAS[nome]) {
    const f = path.join(pasta, onde), t = readFileSync(f, 'utf8');
    if (t.split(de).length !== 2) throw new Error('o ' + onde + ' já não tem «' + de + '» uma vez: acerta a avaria ' + nome);
    writeFileSync(f, t.replace(de, () => para));
  }
}

/* Um pedido à API, como a app instalada o faz.
   Recebe: url; rota; token (opcional); corpo (opcional) — com ele é um POST.
   Devolve: a resposta em JSON; rebenta se não for boa. */
async function api(url, rota, token, corpo) {
  const r = await fetch(url + rota, {
    method: corpo ? 'POST' : 'GET', body: corpo && JSON.stringify(corpo),
    headers: { 'content-type': 'application/json', 'X-Rendorium-Token': '1', ...(token ? { authorization: 'Bearer ' + token } : {}) },
  });
  if (!r.ok) throw new Error(rota + ' respondeu ' + r.status + ': ' + (await r.text()).slice(0, 200));
  return r.json();
}

/* Espera que uma pergunta dê o que se quer, com a página a poder recarregar a meio.
   Recebe: o quê — para a mensagem; f — a pergunta (pode rebentar); ms — o teto.
   Devolve: o primeiro valor que não seja falso; rebenta ao fim do teto. */
async function ate(oque, f, ms = 30000) {
  const fim = Date.now() + ms;
  let ultimo = '';
  while (Date.now() < fim) {
    try { const v = await f(); if (v) return v; } catch (e) { ultimo = ' (' + String(e.message).split('\n')[0].slice(0, 200) + ')'; }
    await dormir(200);
  }
  throw new Error('não aconteceu em ' + ms / 1000 + ' s: ' + oque + ultimo);
}

// Os registos da app, só com o que uma pessoa reconhece. Corre na página. Devolve: {tipo: {id: texto}}.
const registos = () => {
  const d = (0, window.exportEntities)(), fora = {};
  for (const k of Object.keys(d)) {
    const v = d[k].data || {};
    fora[k] = ['name', 'desc', 'date', 'amount', 'value', 'start', 'end', 'rent'].map((c) => (v[c] === undefined || v[c] === null || typeof v[c] === 'object' ? '' : c + '=' + v[c])).filter(Boolean).join(' · ');
  }
  return fora;
};

// A cache da concha, entrada a entrada. Corre na página. Devolve: {nomes: [as caches], textos: {caminho: texto}}.
const concha = async () => {
  const nomes = await window.caches.keys(), textos = {};
  for (const n of nomes) {
    const c = await window.caches.open(n);
    for (const p of await c.keys()) textos[new URL(p.url).pathname] = await (await c.match(p)).text();
  }
  return { nomes, textos };
};

/* O percurso da atualização, de ponta a ponta.
   Recebe: de — o commit que está instalado; avaria (opcional); porta.
   Devolve: promessa — acaba em paz se tudo bater certo, rebenta com o que falhou. */
export async function atualizar({ de, avaria, porta }) {
  const { chromium } = exigir('playwright');
  const { RUIDO_DE_FORA } = exigir('./percorrer.js');
  const tmp = mkdtempSync(path.join(tmpdir(), 'atualizacao-')), base = path.join(tmp, 'base'), url = 'http://app.localhost:' + porta;
  const local = 'http://127.0.0.1:' + porta;
  const passo = (t) => console.log('· ' + t);
  let servidor = null, navegador = null, pagina = null;
  let semRede = false;
  const erros = [], porTermos = [];
  const t0 = Date.now();
  try {
    const velha = trazer(de, path.join(tmp, 'velha')), nova = trazer(null, path.join(tmp, 'nova'));
    const vVelha = versaoDe(velha);
    // entre um promove e a primeira mudança as duas têm o mesmo número, e uma versão igual não se atualiza
    if (versaoDe(nova) <= vVelha) subirVersao(nova, vVelha + 1);
    const vNova = versaoDe(nova);
    if (avaria) reporAvaria(nova, avaria);
    migrar(velha, base);
    servidor = await levantar({ pasta: velha, base, porta });
    passo('a v' + vVelha + ' (' + git('rev-parse', '--short', de) + ') está no ar');

    const termos = readFileSync(path.join(velha, 'worker/src/lib/http.js'), 'utf8').match(/TERMS_VERSION = '([^']+)'/)[1];
    const eu = { email: 'atualizacao@teste.local', password: 'Percurso#2026' };
    const { token } = await api(local, '/api/auth/register', null, { ...eu, name: 'Percurso UI', terms: termos });
    if (!token) throw new Error('a conta não trouxe a sessão');

    navegador = await chromium.launch();
    const ctx = await navegador.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, colorScheme: 'dark', locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
    pagina = await ctx.newPage();
    pagina.on('pageerror', (e) => erros.push('página: ' + e.message.split('\n')[0]));
    pagina.on('console', (m) => {
      if (m.type() !== 'error') return;
      const onde = (m.location() || {}).url || '', t = m.text();
      if (RUIDO_DE_FORA.some((r) => r.texto.test(t) && r.url.test(onde))) return;
      // sem rede, um pedido que não sai é o que se está a provar
      if (semRede && /^Failed to load resource: net::ERR_/.test(t)) return;
      // a versão velha abaixo da mínima: o servidor recusa-a, e é por isso que ela se atualiza
      if (/^Failed to load resource: the server responded with a status of 426 /.test(t)) return;
      // com os Termos novos por aceitar, o servidor não recebe nada: só conta se o ecrã deles não aparecer
      if (/^Failed to load resource: the server responded with a status of 403 /.test(t) && onde.endsWith('/api/sync')) { porTermos.push(onde); return; }
      erros.push('consola: ' + t.slice(0, 300) + ' (' + onde + ')');
    });

    /* a sessão é a de uma pessoa: entra-se pelo formulário, e o que fica é o
       cookie. A partir daí, cada fotograma com o ecrã de entrada à vista e
       cada 401 contam-se. */
    let dentro = false;
    const entradas = [], recusas = [];
    await ctx.exposeBinding('viuEntrada', (o, versao) => { if (dentro) entradas.push('v' + versao); });
    await ctx.addInitScript(() => {
      const ver = () => {
        const e = document.getElementById('cwAuth');
        if (e && getComputedStyle(e).display !== 'none') window.viuEntrada(window.VERSAO);
        requestAnimationFrame(ver);
      };
      requestAnimationFrame(ver);
    });
    ctx.on('response', (r) => { if (dentro && r.status() === 401) recusas.push(r.request().method() + ' ' + new URL(r.url()).pathname); });
    const sessao = async () => ((await ctx.cookies(url)).find((c) => c.name === 'gi_session') || {}).value;
    const semEntrada = async (quando) => {
      if (entradas.length || recusas.length) throw new Error('a sessão caiu ' + quando + ': o ecrã de entrada viu-se em ' + entradas.length + ' fotogramas (' + [...new Set(entradas)].join(', ') + '), e deram 401: ' + ([...new Set(recusas)].join(', ') || 'nenhum pedido'));
      if (await sessao() !== cookie) throw new Error('o cookie da sessão mudou ou desapareceu ' + quando);
    };

    await pagina.goto(url + '/');
    await pagina.waitForSelector('#cwa_email', { timeout: 60000 });
    await pagina.fill('#cwa_email', eu.email);
    await pagina.fill('#cwa_pass', eu.password);
    await pagina.evaluate(() => { window.CW.submitAuth(); });
    await ate('a app publicada abrir com a conta', () => pagina.evaluate(() => !!(window.CW && window.CW.user && window.CW._pulled)), 60000);
    await ate('o ecrã de entrada sair', () => pagina.evaluate(() => { const e = document.getElementById('cwAuth'); return !e || getComputedStyle(e).display === 'none'; }));
    const cookie = await sessao();
    if (!cookie) throw new Error('a entrada não deixou o cookie da sessão');
    dentro = true;
    erros.length = 0;   // o que o ecrã de entrada diz é do percurso (percorrer.js)
    await ate('o service worker publicado guardar a concha', () => pagina.evaluate(async (v) => !!navigator.serviceWorker.controller && (await (await window.caches.open('gi-shell-v' + v)).keys()).length > 50, vVelha));
    await pagina.evaluate(() => { window.seed(); });
    await ate('os dados subirem', () => pagina.evaluate(() => !window.porEnviarAoSair().total && Object.keys(window.exportEntities()).length > 20));
    passo('instalada, com a concha guardada e os dados no servidor');

    semRede = true;
    await ctx.setOffline(true);
    await servidor.parar(); servidor = null;
    await pagina.reload();
    await ate('a app publicada abrir sem rede', () => pagina.evaluate(() => !!(window.CW && window.CW.user) && Object.keys(window.exportEntities()).length > 20));
    const mudado = await pagina.evaluate(() => {
      const p = db.properties[0];
      p.address = 'Mudado sem rede'; window.save(); window.render();   // a morada: o nome passa para os planeados dele
      return p.id;
    });
    if (!mudado) throw new Error('não deu para mudar um imóvel sem rede');
    await ate('a mudança ficar por enviar', () => pagina.evaluate(() => window.porEnviarAoSair().total > 0));
    const antes = await pagina.evaluate(registos);
    passo('sem rede: aberta da cache, com uma mudança por enviar e ' + Object.keys(antes).length + ' registos');

    migrar(nova, base);
    servidor = await levantar({ pasta: nova, base, porta });
    await ctx.setOffline(false);
    semRede = false;
    await pagina.reload();
    await ate('a v' + vNova + ' abrir, com o service worker dela', async () => {
      // abaixo da mínima a app espera por um toque
      const b = await pagina.$('#cwUpd button');
      if (b && await b.isVisible()) await b.click();
      return pagina.evaluate(async (v) => window.VERSAO === v && !!(window.CW && window.CW._pulled) && !!navigator.serviceWorker.controller &&
        (await window.caches.keys()).join() === 'gi-shell-v' + v, vNova);
    }, 90000).catch(async (e) => { await semEntrada('ao atualizar'); throw e; });   // sem sessão a app não abre: diz-se a causa
    await semEntrada('ao atualizar');
    passo('a v' + vNova + ' tomou conta, com a mesma sessão e sem passar pelo ecrã de entrada');

    let viuTermos = false;
    await ate('a mudança feita sem rede chegar ao servidor', async () => {
      const b = await pagina.$('#cwTerms [data-click^="CW.acceptTerms"]');
      if (b && await b.isVisible()) { viuTermos = true; await b.click(); }
      return JSON.stringify(await api(local, '/api/state', token)).includes('Mudado sem rede');
    });
    if (porTermos.length && !viuTermos) throw new Error('o servidor recusou o envio (403) sem a app dizer porquê');
    await ate('não ficar nada por enviar', () => pagina.evaluate(() => !window.porEnviarAoSair().total));
    const depois = await pagina.evaluate(registos);
    const perdidos = Object.keys(antes).filter((k) => depois[k] !== antes[k]);
    if (perdidos.length) throw new Error(perdidos.length + ' registos perderam-se ou mudaram: ' + perdidos.slice(0, 5).map((k) => k + ' «' + antes[k] + '» → «' + depois[k] + '»').join('; '));
    passo((viuTermos ? 'aceites os Termos novos, ' : '') + 'a mudança chegou ao servidor e os ' + Object.keys(antes).length + ' registos estão iguais');

    const guardada = await pagina.evaluate(concha);
    const trocados = [];
    for (const c of Object.keys(guardada.textos)) if (/\.(js|css|json)$/.test(c) && await (await fetch(local + c)).text() !== guardada.textos[c]) trocados.push(c);
    if (trocados.length) throw new Error('a concha guardada não é toda da versão nova: ' + trocados.join(', '));

    /* O mesmo número com outro código. O worker novo instala-se ao lado do que
       está a servir: não pode mexer na concha dele nem assumir sozinho. Vê-se
       de uma página da mesma origem que não é a app, para ninguém o promover. */
    const espia = await ctx.newPage();
    await espia.goto(url + '/versao.json');
    await pagina.close(); pagina = espia;
    for (const f of ['web/sw.js', 'web/app/dados.js']) writeFileSync(path.join(nova, f), readFileSync(path.join(nova, f), 'utf8') + '\n// outro código, com o mesmo número\n');
    await ate('o servidor servir o código mudado', async () => (await (await fetch(local + '/sw.js')).text()).includes('// outro código, com o mesmo número'));
    await espia.evaluate(() => { window.trocou = false; navigator.serviceWorker.addEventListener('controllerchange', () => { window.trocou = true; }); });
    // pede-se até haver um: o wrangler recarrega os ficheiros aos bocados, e um pedido a meio ainda pode apanhar o sw.js de antes
    await ate('o worker com o mesmo número acabar de se instalar', () => espia.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      if (!r.installing && !r.waiting && !window.trocou) await r.update();
      return !r.installing && (!!r.waiting || window.trocou);
    }));
    await dormir(500);   // um worker que assuma sozinho fá-lo logo a seguir
    if (await espia.evaluate(() => window.trocou)) throw new Error('o service worker novo assumiu sozinho, sem a app o pedir (a avaria da v31)');
    const agora = await espia.evaluate(concha);
    const mexidos = Object.keys(guardada.textos).filter((c) => agora.textos[c] !== guardada.textos[c]);
    if (mexidos.length) throw new Error('a concha em uso foi reescrita por baixo da página (a avaria da v31): ' + mexidos.slice(0, 5).join(', '));
    passo('outro código com o mesmo número espera, e não toca na concha em uso');

    semRede = true;
    await servidor.parar(); servidor = null;
    await ctx.setOffline(true);
    await espia.goto(url + '/');
    await ate('a v' + vNova + ' abrir sem rede', () => espia.evaluate((v) => window.VERSAO === v && !!(window.CW && window.CW.user) && Object.keys(window.exportEntities()).length > 20, vNova));
    await semEntrada('ao abrir sem rede');
    passo('a v' + vNova + ' abre sem rede');

    if (erros.length) throw new Error('a consola ou a página deram erros:\n  ' + [...new Set(erros)].join('\n  '));
    console.log('ATUALIZAÇÃO OK v' + vVelha + ' → v' + vNova + ' em ' + Math.round((Date.now() - t0) / 1000) + ' s');
  } catch (e) {
    mkdirSync(SAIDA, { recursive: true });
    if (pagina) {
      await pagina.screenshot({ path: path.join(SAIDA, 'onde-parou.png') }).catch(() => {});
      e.message += '\n  estava em ' + pagina.url() + (erros.length ? '\n  e antes disso: ' + [...new Set(erros)].join('\n  ') : '');
    }
    if (existsSync(base + '.log')) writeFileSync(path.join(SAIDA, 'servidor.log'), readFileSync(base + '.log'));
    throw e;
  } finally {
    if (navegador) await navegador.close();
    if (servidor) await servidor.parar();
    rmSync(tmp, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opcao = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  atualizar({ de: opcao('--de') || 'publicado', avaria: opcao('--avaria'), porta: Number(process.env.PORTA_ATUALIZACAO || 8792) })
    .then(() => process.exit(0), (e) => { console.error('ATUALIZAÇÃO FALHOU: ' + e.message); process.exit(1); });
}
