// Percorre os passos de um «O que testar» na app verdadeira, num telemóvel, e
// escreve as provas que o scripts/kanban.mjs pede (scripts/provas.mjs).
//
//   node testes/ui/passos.mjs <guião.mjs> [<guião.mjs>…] [--url http://127.0.0.1:8788] [--saida <pasta>]
//
// Um guião é um módulo com { chave, testes: [{ titulo, abrir, passos }] }: em
// cada passo, o texto que a pessoa vai ler e o que ela faz (faz: async (x) =>
// …), só com toques e teclas. Os dados preparam-se no abrir, e nunca a meio.
// O que estava à vista fica gravado sozinho, e cada frase entre « » tem de lá
// estar: quem escreve o passo não atesta por si que a viu. Sai com 1 se algum
// passo não bater certo.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { faltasDoPasso, faltasDaProva, comparavel } from '../../scripts/provas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const opcao = (nome, omissao) => { const i = process.argv.indexOf(nome); return i > 0 ? process.argv[i + 1] : omissao; };
const URL_BASE = opcao('--url', 'http://127.0.0.1:8788').replace(/\/$/, '');
const SAIDA = path.resolve(opcao('--saida', path.join(RAIZ, '.unlazy', 'provas')));
const TERMOS = readFileSync(path.join(RAIZ, 'worker/src/lib/http.js'), 'utf8').match(/TERMS_VERSION = '([^']+)'/)[1];

/* O executável do Chromium: o do Playwright, ou o headless shell que houver
   nesta máquina quando a versão dele não está instalada.
   Devolve: as opções do launch. */
function comoAbrir() {
  try { if (existsSync(chromium.executablePath())) return {}; } catch (e) { /* segue para o de baixo */ }
  const exe = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium_headless_shell-1234', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
  return existsSync(exe) ? { executablePath: exe } : {};
}

/* Um pedido à API do servidor local, como a app o faz. O registo tem um teto
   por IP, e cada guião cria as suas contas: cada pedido leva o seu.
   Recebe: rota; corpo — o objeto; token (opcional).
   Devolve: a resposta em JSON. */
export async function api(rota, corpo, token) {
  const ip = '10.' + [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 250)).join('.');
  const r = await fetch(URL_BASE + rota, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json', origin: URL_BASE, 'X-Rendorium-Token': '1', 'cf-connecting-ip': ip },
    token ? { authorization: 'Bearer ' + token } : {}), body: JSON.stringify(corpo) });
  return r.json();
}

/* Uma conta nova no servidor local.
   Recebe: nome (opcional).
   Devolve: { token, email, password, nome }. */
export async function conta(nome) {
  const c = { nome: nome || 'Ana Prova', email: 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '@rendorium.test', password: 'T1-' + Math.random().toString(36).slice(2) + '-9!A' };
  const r = await api('/api/auth/register', { email: c.email, password: c.password, name: c.nome, terms: TERMOS });
  if (!r.token) throw new Error('a conta não se criou: ' + JSON.stringify(r));
  return Object.assign(c, { token: r.token });
}

/* O que está à vista no ecrã, como texto: com uma janela aberta, só a de cima
   e o aviso; sem nenhuma, a página. Leva os valores e os placeholders dos
   campos, e deixa de fora o que só o leitor de ecrã lê.
   Recebe: p — a página do Playwright.
   Devolve: o texto. */
export function oQueSeVe(p) {
  return p.evaluate(() => {
    const vis = (e) => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && Number(s.opacity) > 0.05; };
    const janelas = [...document.querySelectorAll('.modal.open,[role=dialog],[role=alertdialog]')].filter(vis);
    const de = janelas.length ? [janelas[janelas.length - 1]] : [document.body];
    document.querySelectorAll('#toast.on,.menupop.on,.selpop.on').forEach((e) => { if (vis(e) && !de.some((d) => d.contains(e))) de.push(e); });
    return de.map((d) => d.innerText + '\n' + [...d.querySelectorAll('input,textarea')].filter((e) => e.type !== 'hidden' && e.type !== 'password' && vis(e))
      .map((e) => (e.value || '') + '\n' + (e.value ? '' : e.placeholder || '')).join('\n')).join('\n').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  });
}

/* As mãos de quem testa, para o faz de um passo: toca, escreve e lê no que
   está à vista. Cada toque grava antes o que se via, para uma frase que sai
   do ecrã com ele não se perder.
   Recebe: p — a página; passo — o passo da prova, onde se grava.
   Devolve: { p, ver, junta, confirma, toca, escreve, escolhe, vaiA }. */
export function maos(p, passo) {
  const x = { p };
  x.ver = async () => { const t = await oQueSeVe(p); if (!passo.vi.includes(t)) passo.vi += (passo.vi ? '\n---\n' : '') + t; return t; };
  /* o que se lê fora do ecrã (um ficheiro descarregado, um PDF): diz-se de onde veio */
  x.junta = (texto, origem) => { passo.vi += '\n--- ' + origem + '\n' + texto; };
  x.confirma = (ok, o) => { passo.confirmado.push({ o, ok: !!ok }); return !!ok; };
  /* o elemento com este texto (ou rótulo) na janela de cima: o igual ganha ao que só o contém, e o mais de dentro ao de fora */
  const acha = async (nome, o) => {
    const h = await p.evaluateHandle(([alvo, n, sel, igual]) => {
      const lim = (t) => String(t || '').replace(/[\s\u00a0]+/g, ' ').trim().toLowerCase();
      const vis = (e) => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && Number(s.opacity) > 0.05; };
      const pop = [...document.querySelectorAll('.menupop.on,.selpop.on')].filter(vis).pop();
      const jan = [...document.querySelectorAll('.modal.open,[role=dialog],[role=alertdialog]')].filter(vis).pop();
      for (const raiz of [pop, document.querySelector('#toast.on'), jan, jan ? null : document.body].filter(Boolean)) {
        const l = [...raiz.querySelectorAll(sel || 'button,a,[role=button],[role=tab],[role=option],[role=switch],[role=radio],summary,label,[data-click],.tap')].filter(vis);
        const txt = (e) => [lim(e.innerText), lim(e.getAttribute('aria-label')), lim(e.title)];
        const iguais = l.filter((e) => txt(e).includes(lim(alvo)));
        const contem = igual ? [] : l.filter((e) => txt(e).some((t) => t.includes(lim(alvo))));
        const r = (iguais.length ? iguais : contem.filter((e) => !contem.some((f) => f !== e && e.contains(f))))[n || 0];
        if (r) return r;
      }
      return null;
    }, [nome, (o && o.n) || 0, o && o.sel, o && o.igual]);
    return h.asElement();
  };
  /* toca no que tem este texto. o: { n (o n-ésimo), sel (um seletor), igual, espera (ms) } */
  x.toca = async (nome, o) => {
    await x.ver();
    let e = null;
    for (let i = 0; i < 12 && !e; i++) { e = await acha(nome, o); if (!e) await p.waitForTimeout(150); }
    if (!e) throw new Error('não há «' + nome + '» para tocar');
    await e.scrollIntoViewIfNeeded();
    if ((o && o.rato) || !p.dedo) await e.click({ timeout: 10000 }); else await e.tap({ timeout: 10000 });
    await p.waitForTimeout((o && o.espera) || 450);
    await x.ver();
  };
  x.ha = async (nome, o) => !!(await acha(nome, o));
  /* escreve no campo com este rótulo (ou placeholder) */
  x.escreve = async (rotulo, valor, o) => {
    const h = await p.evaluateHandle(([r, n]) => {
      const lim = (t) => String(t || '').replace(/[\s\u00a0*]+/g, ' ').trim().toLowerCase();
      const vis = (e) => e.getClientRects().length > 0;
      const jan = [...document.querySelectorAll('.modal.open,[role=dialog]')].filter(vis).pop() || document.body;
      const cs = [...jan.querySelectorAll('input:not([type=hidden]),textarea,[contenteditable=true]')].filter(vis);
      const rot = (e) => { const l = e.closest('label') || (e.id && jan.querySelector('label[for="' + e.id + '"]')); return [l && l.innerText, e.getAttribute('aria-label'), e.placeholder, e.id && (document.getElementById(e.getAttribute('aria-labelledby') || '-') || {}).innerText].map(lim).filter(Boolean); };
      return cs.filter((e) => rot(e).some((t) => t === lim(r)))[n] || cs.filter((e) => rot(e).some((t) => t.startsWith(lim(r))))[n] || cs.filter((e) => rot(e).some((t) => t.includes(lim(r))))[n] || null;
    }, [rotulo, (o && o.n) || 0]);
    const e = h.asElement();
    if (!e) throw new Error('não há o campo «' + rotulo + '»');
    await e.scrollIntoViewIfNeeded(); await e.fill(String(valor)); await e.dispatchEvent('change'); await p.waitForTimeout(250); await x.ver();
  };
  /* escolhe uma opção na lista com este rótulo (componentes.js:sel) */
  x.escolhe = async (rotulo, opcao) => {
    await x.ver();
    const h = await p.evaluateHandle((r) => {
      const lim = (t) => String(t || '').replace(/[\s\u00a0*]+/g, ' ').trim().toLowerCase();
      const vis = (e) => e.getClientRects().length > 0;
      const jan = [...document.querySelectorAll('.modal.open,[role=dialog]')].filter(vis).pop() || document.body;
      const l = [...jan.querySelectorAll('.selbtn')].filter(vis);
      const rot = (e) => { const b = e.closest('label'); return lim(b ? [...b.childNodes].filter((n) => !(n.classList && n.classList.contains('sel'))).map((n) => n.textContent).join(' ') : e.getAttribute('aria-label') || ''); };
      return l.find((e) => rot(e) === lim(r)) || l.find((e) => rot(e).startsWith(lim(r))) || l.find((e) => rot(e).includes(lim(r))) || null;
    }, rotulo);
    const e = h.asElement();
    if (!e) throw new Error('não há a lista «' + rotulo + '»');
    await e.scrollIntoViewIfNeeded(); await (p.dedo ? e.tap() : e.click()); await p.waitForTimeout(300); await x.toca(opcao, { sel: '[role=option]' });
  };
  /* abre uma página pública do servidor (/guias/…, /termos) */
  x.vaiA = async (caminho) => { await p.goto(URL_BASE + caminho); await p.waitForTimeout(500); await x.ver(); };
  return x;
}

/* Fecha o que se abre por cima da app na primeira visita (os Termos, as
   apresentações, a pergunta do rasto), para os guiões que não são sobre isso.
   Recebe: p — a página.
   Devolve: promessa. */
export async function limpar(p) {
  await p.evaluate(() => {
    try { if (document.getElementById('cwLegal')) CW.acceptLegal(); } catch (e) { /* não estava aberto */ }
    try { aprMarcarTodasVistas(); } catch (e) { /* sem apresentações */ }
    try { closeAllModals(); } catch (e) { /* nada aberto */ }
    document.querySelectorAll('.apr-fundo,#apr').forEach((e) => e.remove());
  });
  await p.waitForTimeout(350);
}

/* Abre a app (ou uma página pública) para um guião.
   Recebe: b — o browser; c — a conta, ou null sem sessão; o — { w, h,
   computador (rato, 1280 de largo), escuro, primeira (deixa as boas-vindas),
   exemplo (os dados do exemplo), semear (função que corre na app e mexe no
   db), caminho }.
   Devolve: a página do Playwright, já com os dados guardados no servidor. */
export async function abrirApp(b, c, o = {}) {
  const pc = !!o.computador;
  const ctx = await b.newContext({ viewport: { width: o.w || (pc ? 1280 : 384), height: o.h || (pc ? 800 : 785) }, deviceScaleFactor: 1.5, isMobile: !pc, hasTouch: !pc,
    colorScheme: o.escuro ? 'dark' : 'light', locale: 'pt-PT', timezoneId: 'Europe/Lisbon', serviceWorkers: 'block', acceptDownloads: true });
  const p = await ctx.newPage();
  p.dedo = !pc; p.erros = [];
  p.on('pageerror', (e) => p.erros.push(e.message));
  if (!c) { await p.goto(URL_BASE + (o.caminho || '/')); await p.waitForTimeout(900); return p; }
  await p.goto(URL_BASE + '/?entrar=' + c.token);
  await p.waitForFunction(() => window.CW && CW.user && typeof db !== 'undefined' && CW._pulled, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  if (!o.primeira) await limpar(p);
  if (o.exemplo || o.semear) {
    if (o.exemplo) await p.evaluate(() => { const d = dadosDoExemplo(); Object.keys(d).forEach((k) => { db[k] = d[k]; }); });
    if (o.semear) await p.evaluate(o.semear);
    await p.evaluate(() => { save(); buildNav(); render(); });
    await p.waitForTimeout(500); await p.evaluate(() => pushNow()); await p.waitForTimeout(700);
    if (!o.primeira) await limpar(p);
  }
  return p;
}

/* Percorre um guião inteiro e escreve as provas dele.
   Recebe: b — o browser; guiao — { chave, testes }.
   Devolve: { prova, ficheiro, faltas }. */
export async function percorrer(b, guiao) {
  const pasta = path.join(SAIDA, guiao.chave);
  mkdirSync(pasta, { recursive: true });
  const v = await (await fetch(URL_BASE + '/versao.json')).json();
  let sha = '';
  try { sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: RAIZ, encoding: 'utf8' }).trim(); } catch (e) { /* sem git */ }
  const prova = { chave: guiao.chave, versao: v.versao, sha, quando: new Date().toISOString(), testes: [] };
  for (const [i, t] of guiao.testes.entries()) {
    const teste = { titulo: t.titulo || '', passos: [] };
    prova.testes.push(teste);
    let p = null, parou = '';
    try { p = await t.abrir(b); } catch (e) { parou = 'não se abriu: ' + e.message.split('\n')[0]; }
    for (const [n, s] of t.passos.entries()) {
      const passo = { texto: s.texto, vi: '', ausentes: s.ausentes || [], confirmado: [], foto: '' };
      teste.passos.push(passo);
      if (s.semApp) { passo.semApp = s.semApp; continue; }
      if (parou) { passo.erro = parou; continue; }
      const x = maos(p, passo);
      try {
        await x.ver();
        const outra = s.faz ? await s.faz(x) : null;
        if (outra && outra.context) p = outra;            // o passo mudou de página (outra conta, outra janela)
        await maos(p, passo).ver();
      } catch (e) { passo.erro = e.message.split('\n')[0]; parou = 'o passo ' + (n + 1) + ' não se fez'; }
      const foto = 't' + (i + 1) + '-p' + (n + 1) + '.png';
      try { await p.screenshot({ path: path.join(pasta, foto) }); passo.foto = foto; } catch (e) { /* a página fechou-se */ }
      if (p.erros.length) passo.confirmado.push({ o: 'sem erros na página (' + p.erros.join('; ').slice(0, 200) + ')', ok: false });
    }
    if (p) await p.context().close();
  }
  const ficheiro = path.join(pasta, 'provas.json');
  writeFileSync(ficheiro, JSON.stringify(prova, null, 1));
  return { prova, ficheiro, faltas: faltasDaProva(prova, { chave: guiao.chave }) };
}

/* A linha de comandos: percorre os guiões dados, um a seguir ao outro. Não se
   espera por ela no fim do módulo: o guião importa este ficheiro, e um await
   aí ficava à espera dele próprio. */
async function principal() {
  const guioes = process.argv.slice(2).filter((a, i, l) => a.endsWith('.mjs') && !String(l[i - 1] || '').startsWith('--'));
  if (!guioes.length) { console.log('Uso: node testes/ui/passos.mjs <guião.mjs>… [--url <endereço>] [--saida <pasta>]'); process.exit(2); }
  const b = await chromium.launch(comoAbrir());
  let maus = 0;
  for (const g of guioes) {
    const r = await percorrer(b, (await import(pathToFileURL(path.resolve(g)).href)).default);
    if (r.faltas.length) maus++;
    console.log((r.faltas.length ? 'NÃO BATE ' : 'BATE ') + r.prova.chave + ' (v' + r.prova.versao + ', ' + r.prova.testes.reduce((s, t) => s + t.passos.length, 0) + ' passos)' + r.faltas.map((f) => '\n  - ' + f).join(''));
  }
  await b.close();
  process.exit(maus ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal().catch((e) => { console.error(e); process.exit(1); });
export { faltasDoPasso, comparavel };
