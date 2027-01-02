// A app num telemóvel fraco com uma conta grande (KAN-479).
//
//   node testes/ui/desempenho.mjs [--url http://127.0.0.1:8788] [--voltas 3] [--saida <pasta>] [--medir]
//
// Precisa do servidor levantado pelo servidor-medido.mjs, que conta as
// consultas à D1. Cria uma conta, enche-a (conta-grande.js), manda-a para o
// servidor pelo caminho de sempre, e a partir daí mede com o processador
// quatro vezes mais lento: abrir a app, cada separador, uma ficha, cada tecla
// da pesquisa e gravar uma mudança. Compara com o desempenho-limites.js. O
// --medir diz os números e não chumba.
//
// Na última volta estraga a pesquisa de propósito e confere que a medida dá por isso:
// um cronómetro que deixasse de ver a pesquisa dava verde para sempre.

import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const LIMITES = require('./desempenho-limites.js');
const LENTIDAO = 4;
const TECLAS = 'ren';
const PESQUISA = 'pesquisa: por tecla';

const mediana = (v) => v.toSorted((a, b) => a - b)[v.length >> 1];

/* O limite de uma medida: o do nome dela, ou o da família («ficha: imóvel» é
   da «ficha»).
   Recebe: limites — os de um tipo, {nome: número ou null}; nome — a medida.
   Devolve: a chave do limite, ou undefined. */
const chaveDe = (limites, nome) => [nome, nome.split(':')[0]].find((n) => n in limites);

/* Confere as medidas com os limites.
   Recebe: medidas — {consultas: {nome: [valores]}, tempos: {nome: [valores]}};
   limites — {consultas: {nome: número}, tempos: {nome: número ou null}}.
   Devolve: {falhas: [{medida, limite, valores, porque}], porMedir: [nomes]}.
   Uma consulta falha com um só valor acima; um tempo, com mais de metade das
   voltas acima. Um limite a null ainda está por medir no runner: diz-se, e não
   falha. Uma medida sem limite e um limite sem medida falham: era um guarda que
   deixou de ver. */
export function conferir(medidas, limites) {
  const falhas = [], porMedir = [];
  for (const tipo of ['consultas', 'tempos']) {
    const usados = new Set();
    for (const [nome, valores] of Object.entries(medidas[tipo])) {
      const chave = chaveDe(limites[tipo], nome), limite = limites[tipo][chave];
      usados.add(chave);
      if (limite === null) { porMedir.push(nome); continue; }
      const acima = valores.filter((v) => v > limite).length;
      const porque = limite === undefined ? 'sem limite escrito' : !valores.length ? 'não se mediu'
        : tipo === 'consultas' ? (acima ? 'consultas a mais' : '') : acima * 2 > valores.length ? 'lento em ' + acima + ' de ' + valores.length + ' voltas' : '';
      if (porque) falhas.push({ medida: nome, limite, valores, porque });
    }
    for (const nome of Object.keys(limites[tipo])) if (!usados.has(nome)) falhas.push({ medida: nome, limite: limites[tipo][nome], valores: [], porque: 'não se mediu' });
  }
  return { falhas, porMedir };
}

/* As medidas numa tabela, para o registo.
   Recebe: medidas; limites. Devolve: o texto. */
export function tabela(medidas, limites) {
  const linhas = [];
  for (const tipo of ['consultas', 'tempos']) {
    for (const [nome, v] of Object.entries(medidas[tipo])) {
      const o = v.toSorted((a, b) => a - b);
      linhas.push([nome, tipo === 'tempos' ? 'ms' : 'consultas', o[0], mediana(v), o[o.length - 1], limites[tipo][chaveDe(limites[tipo], nome)] ?? 'por medir'].map(String));
    }
  }
  const todas = [['medida', '', 'mínimo', 'mediana', 'máximo', 'limite'], ...linhas];
  const larguras = todas[0].map((_, i) => Math.max(...todas.map((l) => l[i].length)));
  return todas.map((l) => l.map((c, i) => c.padEnd(larguras[i])).join('  ').trimEnd()).join('\n');
}

/* Os limites que uma medida sugere para os tempos: o pior de cada família, a dobrar.
   Recebe: medidas; limites. Devolve: {nome do limite: milissegundos}. */
export function proposta(medidas, limites) {
  const p = {};
  for (const [nome, valores] of Object.entries(medidas.tempos)) {
    const chave = chaveDe(limites.tempos, nome) ?? nome;
    p[chave] = Math.max(p[chave] || 0, Math.ceil(Math.max(...valores) * 2 / 50) * 50);
  }
  return p;
}

/* Deixa na página o atePintar(acao): faz uma coisa e espera que ela se veja;
   devolve os milissegundos até à pintura. Corre lá, antes dos scripts da app.
   Devolve: nada. */
function cronometro() {
  window.atePintar = async (acao) => {
    const t = performance.now();
    acao();
    await new Promise((f) => { requestAnimationFrame(() => setTimeout(f, 0)); });
    return performance.now() - t;
  };
}

/* Tudo o que se mede, numa conta acabada de encher.
   Recebe: url — o servidor; voltas — quantas vezes se mede cada coisa.
   Devolve: {medidas, tamanho, estragada, teto} — a estragada são as medidas da
   pesquisa tornada lenta, e o teto o que elas têm de passar. */
async function medir(url, voltas) {
  const { chromium, request } = await import('playwright');
  const { DIA, trocarRelogio, acertarServidor } = require('./relogio.js');
  const { VISTAS } = require('./percorrer.js');
  const { semearContaGrande, TAMANHO } = require('./conta-grande.js');
  const { conta, limpar } = await import('./passos.mjs');

  const medidas = { consultas: {}, tempos: {} };
  const inicio = Date.now();
  const diz = (fase) => console.log(String(Math.round((Date.now() - inicio) / 1000)).padStart(4) + ' s  ' + fase);
  const junta = (tipo, nome, v) => { (medidas[tipo][nome] ||= []).push(Math.round(v)); };
  const rede = await request.newContext();
  const desvio = DIA - Date.now();
  if (!await acertarServidor(rede, url, desvio)) throw new Error('o servidor não é o servidor-medido.mjs');
  const contarPedidos = async () => {
    for (const c of await (await rede.get(url + '/__percurso/consultas')).json()) {
      if (c.rota === 'GET /api/state' || c.rota === 'POST /api/sync') junta('consultas', c.rota, c.n);
    }
  };

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 384, height: 785 }, deviceScaleFactor: 1, hasTouch: true, locale: 'pt-PT', timezoneId: 'Europe/Lisbon', serviceWorkers: 'block' });
  await ctx.addInitScript(trocarRelogio, desvio);
  await ctx.addInitScript(cronometro);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { throw e; });
  const noServidor = (rota, nome) => p.on('response', (r) => {
    if (r.request().method() + ' ' + new URL(r.url()).pathname !== rota) return;
    if (!r.ok()) throw new Error(rota + ' deu ' + r.status());
    const t = r.request().timing();
    junta('tempos', nome, t.responseStart - t.requestStart);
  });
  const pronta = () => p.waitForFunction(() => window.CW && CW.user && CW._pulled, null, { timeout: 90000 });

  const c = await conta('Conta Grande');
  await p.goto(url + '/?entrar=' + c.token);
  await pronta();
  await limpar(p);

  noServidor('POST /api/sync', 'servidor: /api/sync');
  const posto = await p.evaluate(semearContaGrande, TAMANHO);
  await p.evaluate(() => { save(); return pushNow(); });
  await p.waitForFunction(() => !pushing, null, { timeout: 120000 });
  const subiram = medidas.tempos['servidor: /api/sync'].length;
  if (subiram < TAMANHO.movimentos / 200) throw new Error('só subiram ' + subiram + ' pedidos: a conta não está toda no servidor');
  diz('a conta está no servidor, em ' + subiram + ' pedidos');
  // dos pedidos todos ficam os últimos, com a conta já cheia
  medidas.tempos['servidor: /api/sync'] = medidas.tempos['servidor: /api/sync'].slice(-voltas);

  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: LENTIDAO });
  noServidor('GET /api/state', 'servidor: /api/state');
  const trabalho = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value * 1000;
  const custo = async (faz) => { const antes = await trabalho(); await faz(); return await trabalho() - antes; };
  /* Escreve na pesquisa dos Movimentos, já abertos, e diz o trabalho de cada
     tecla. O campo guarda o que lá estava, mesmo depois de se pintar a vista
     outra vez: o que já se escreveu passa-se no «antes». A pesquisa espera 280 ms
     pela tecla seguinte, e a página responde a um evaluate antes de lá chegar:
     espera-se que a lista seja a do que se escreveu, e que se pinte. */
  const escrever = async (teclas, antes = '') => {
    await p.focus('#tx_q');
    const custos = [];
    for (let n = 1; n <= teclas.length; n++) {
      custos.push(Math.round(await custo(async () => {
        await p.keyboard.press(teclas[n - 1]);
        await p.evaluate((ate) => new Promise((feito, falhou) => {
          const t = performance.now();
          const ver = () => {
            if (txSearch === ate) requestAnimationFrame(() => setTimeout(feito, 0));
            else if (performance.now() - t > 60000) falhou(new Error('a pesquisa ficou com «' + txSearch + '», e escreveu-se «' + ate + '»'));
            else setTimeout(ver, 20);
          };
          ver();
        }), antes + teclas.slice(0, n));
      })));
    }
    return custos;
  };

  let estragada, teto;
  for (let v = 0; v < voltas; v++) {
    const t0 = Date.now();
    await p.goto(url + '/?volta=' + v, { waitUntil: 'commit' });
    await pronta();
    junta('tempos', 'abrir a app', Date.now() - t0);
    await p.waitForTimeout(1500);
    const cheia = await p.evaluate(() => db.transactions.length);
    if (cheia !== posto.movimentos) throw new Error('a conta voltou com ' + cheia + ' movimentos');
    for (const vista of VISTAS) {
      // sai-se para uma vista leve: entre cada duas, a Visão geral levava um terço da volta
      await p.evaluate((x) => { go(x); }, vista === 'settings' ? 'visits' : 'settings');
      await p.waitForTimeout(300);
      junta('tempos', 'separador: ' + vista, await p.evaluate((x) => atePintar(() => go(x)), vista));
      await p.waitForTimeout(200);
      if (vista !== 'transactions') continue;
      // aqui, e não no fim: abrir os Movimentos é o que mais demora
      junta('tempos', PESQUISA, mediana(await escrever(TECLAS)));
      if (v === voltas - 1) {
        // estragada: cada repintura demora mais o tempo do limite. Sem limite escrito, o dobro do normal
        teto = LIMITES.tempos.pesquisa ?? 2 * mediana(medidas.tempos[PESQUISA]);
        await p.evaluate((ms) => { const boa = window.boaPesquisa = refrescarMovimentos; window.refrescarMovimentos = () => { const t = performance.now(); while (performance.now() - t < ms); return boa(); }; }, teto);
        estragada = await escrever('d', TECLAS);
        await p.evaluate(() => { window.refrescarMovimentos = window.boaPesquisa; });
      }
    }
    for (const [nome, abrir] of Object.entries({
      'ficha: imóvel': () => atePintar(() => propView(db.properties[0].id)),
      'ficha: contrato': () => atePintar(() => ctView(db.contracts[3].id)),
      'ficha: inquilino': () => atePintar(() => personView('tenant', db.tenants[3].id)),
      // escolhidos, e não o primeiro: o servidor devolve-os por um id ao acaso, e só a
      // despesa que entra numa coluna do Anexo F (o condomínio) faz a conta da Declaração
      'ficha: renda': () => atePintar(() => txView(db.transactions.find((t) => t.kind === 'income').id)),
      'ficha: despesa': () => atePintar(() => txView(db.transactions.find((t) => t.category === 'Condomínio').id)),
    })) {
      junta('tempos', nome, await p.evaluate(abrir));
      await p.waitForTimeout(400);
      await p.evaluate(() => { closeAllModals(); });
      await p.waitForTimeout(400);
    }
    junta('tempos', 'gravar uma mudança', await custo(() => p.evaluate((n) => { db.transactions[0].notes = 'nota ' + n; save(); return pushNow(); }, v)));
    diz('volta ' + (v + 1) + ' de ' + voltas);
  }
  await contarPedidos();
  console.log('\n' + tabela(medidas, LIMITES) + '\n');

  await b.close(); await rede.dispose();
  return { medidas, tamanho: posto, estragada, teto };
}

async function principal() {
  const opcao = (nome, omissao) => { const i = process.argv.indexOf(nome); return i > 0 ? process.argv[i + 1] : omissao; };
  const SO_MEDIR = process.argv.includes('--medir');
  const saida = path.resolve(opcao('--saida', path.join(path.dirname(fileURLToPath(import.meta.url)), 'relatorio')));
  const r = await medir(opcao('--url', 'http://127.0.0.1:8788'), Number(opcao('--voltas', '3')));
  mkdirSync(saida, { recursive: true });
  writeFileSync(path.join(saida, 'desempenho.json'), JSON.stringify(r, null, 1));
  console.log('conta com ' + r.tamanho.imoveis + ' imóveis, ' + r.tamanho.contratos + ' contratos e ' + r.tamanho.movimentos + ' movimentos; processador ' + LENTIDAO + ' vezes mais lento');
  const { falhas, porMedir } = conferir(r.medidas, LIMITES);
  if (porMedir.length) console.log('\n::warning::' + porMedir.length + ' tempos ainda sem limite (testes/ui/desempenho-limites.js)');
  if (SO_MEDIR) console.log('\nproposta de limites para os tempos:\n' + JSON.stringify(proposta(r.medidas, LIMITES), null, 1));
  falhas.forEach((f) => console.error('\n' + f.medida + ': ' + f.porque + ' (limite ' + f.limite + '; ' + f.valores.join(', ') + ')'));
  const viu = conferir({ consultas: {}, tempos: { pesquisa: r.estragada } }, { consultas: {}, tempos: { pesquisa: r.teto } }).falhas.length > 0;
  console.log('\na pesquisa estragada de propósito: ' + r.estragada.join(', ') + ' ms, ' + (viu ? 'e a medida deu por isso' : 'E A MEDIDA NÃO DEU POR ISSO'));
  if ((falhas.length || !viu) && !SO_MEDIR) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(e); process.exit(1); });
