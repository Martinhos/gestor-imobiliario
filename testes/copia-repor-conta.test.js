/* Repor uma cópia com anexos (KAN-603), com a app inteira ligada ao servidor a
   sério e à D1 de teste. Os testes de copia-com-anexos.test.js têm um servidor
   de faz-de-conta, e por isso não viam que a app dizia «Voltaram 50 ficheiros»
   e só vinte chegavam à conta. */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo } from './arnes.js';
import { ambiente, conta, casa } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/* Espera até ser verdade, no máximo 15 s.
   Recebe: f — a pergunta. Devolve: promessa de true, ou de false se não chegou a ser. */
async function ate(f) { for (let i = 0; i < 1500; i++) { if (f()) return true; await espera(10); } return false; }

/* Um aparelho com a app, ligado ao servidor.
   Recebe: env; quem — a conta; antes (opcional) — outro aparelho, para abrir a app outra vez no mesmo.
   Devolve: { app, idb (os ficheiros guardados), pedidos, avisos, rede }. */
function aparelho(env, quem, antes) {
  const app = carregarTudo(), idb = antes ? antes.idb : new Map(), ap = { app, idb, pedidos: [], avisos: [], rede: true };
  app._idbPut = async (id, b) => { idb.set(id, b); }; app._idbGet = async (id) => idb.get(id); app._idbDel = async (id) => { idb.delete(id); };
  app.__ctx.AbortController = AbortController;
  for (const n of ['render', 'buildNav', 'setSyncBadge', 'scheduleReminders', 'applyTheme', 'migrateInline']) app[n] = () => {};
  const el = { classList: { add() {} }, querySelector: () => null, querySelectorAll: () => [] };
  app.openModal = (t) => { const L = { el, title: t }; app.modalStack.push(L); return L; }; app.fillModal = () => {};
  app.closeModal = () => { const L = app.modalStack.pop(); if (L && L.aoFechar) L.aoFechar(''); };
  app.closeAllModals = () => { while (app.modalStack.length) app.closeModal(); };
  app.toast = (m) => ap.avisos.push(String(m)); app.avisoComAjuda = (m) => ap.avisos.push(String(m));
  app.confirmModal = (_t, _h, cb) => { ap.sim = cb; };
  app.CW.user = { id: quem.id, token: quem.token, name: quem.name };
  app.fetch = async (url, o = {}) => {
    if (!ap.rede) throw new TypeError('sem rede');
    const m = o.method || 'GET'; ap.pedidos.push(m + ' ' + url.split('?')[0]);
    const r = await handleApi(new Request('https://app.x.pt' + url, { method: m, headers: o.headers, body: o.body }), env, { waitUntil() {} });
    const b = await r.arrayBuffer();
    return new Response(b.byteLength ? b : null, { status: r.status, headers: r.headers });
  };
  if (antes) app.__ctx.localStorage.setItem(app.LS_POR_ENVIAR + quem.id, antes.app.__ctx.localStorage.getItem(app.LS_POR_ENVIAR + quem.id));
  return ap;
}
/* Uma conta com uma casa de n ficheiros, que a pessoa apagou depois de guardar
   a cópia, e a cópia já reposta.
   Devolve: promessa de { env, D, A, naConta(), faltam() }. */
async function reposta(n, mexe) {
  const env = ambiente(), D = await conta(env, 'Dono');
  const fotos = Array.from({ length: n }, (_, i) => ({ id: 'F' + String(i).padStart(3, '0'), name: 'f' + i + '.pdf', type: 'application/pdf', size: 10 }));
  await casa(env, D, 'H1', { name: 'H1', photos: fotos });
  const A = aparelho(env, D), { app } = A;
  await app.pullNow(true);
  fotos.forEach((f) => A.idb.set(f.id, new Blob([f.id.padEnd(10)])));
  let zip = null; app.descarregarBlob = (b) => { zip = b; };
  app.exportarSoMeu(app.guardarCopia); await app.copiaGuardar();
  app.db.properties = []; app.save(); await app.pushNow();
  await ate(() => !app.pushing);
  A.idb.clear(); A.pedidos.length = 0; A.avisos.length = 0;
  app.AVISO_DOS_REPOSTOS = 0;
  if (mexe) mexe(A, env);
  await app.reporFicheiro(Object.assign(zip, { name: 'c.zip' })); A.sim();
  assert.ok(await ate(() => A.avisos.some((x) => /^Cópia reposta/.test(x))), 'a reposição acabou');
  return { env, D, A, naConta: () => fotos.filter((f) => env.FILES.m.has(f.id)).length, faltam: () => app.porEnviarAoSair().anexos };
}
// passou uma hora: o servidor volta a contar do zero, e a app também
async function passouUmaHora(env, app) {
  await env.DB.prepare("DELETE FROM rate_limits WHERE k LIKE 'up:%'").run();
  app.repostos.esperaAte = 0; app.repostos.subiram = [];
}
const ACABOU = 'Os ficheiros da cópia já estão todos na tua conta.';

describe('KAN-603: o que volta de uma cópia chega à conta', () => {
  test('todos, e não só os primeiros vinte; no fim, a app di-lo', async () => {
    const { A, naConta, faltam } = await reposta(45);
    assert.equal(A.avisos[0], 'Cópia reposta. Voltaram 45 ficheiros. Seguem para a tua conta enquanto a app estiver aberta e com internet.');
    assert.ok(await ate(() => A.avisos.includes(ACABOU)), 'acabou de enviar');
    assert.deepEqual([naConta(), faltam(), A.avisos.length], [45, 0, 2]);
    assert.equal(A.app.__ctx.localStorage.getItem(A.app.LS_POR_ENVIAR + A.app.CW.user.id), null, 'a lista não fica para trás');
  });

  test('acima do que o servidor aceita por hora, o resto espera sem ser recusado, e o «Terminar sessão» conta-o', async () => {
    const { env, A, naConta, faltam } = await reposta(58), { app } = A;
    assert.ok(await ate(() => naConta() === app.REPOSTOS_POR_HORA && !app.repostos.aEnviar));
    assert.deepEqual([faltam(), app.porEnviarAoSair().total, A.idb.size], [8, 8, 58]);
    assert.ok(app.repostos.esperaAte > Date.now() + 3500000, 'volta a tentar daqui a uma hora');
    A.pedidos.length = 0; await app.enviarRepostos();
    assert.deepEqual(A.pedidos, [], 'e até lá não pede nada');
    await passouUmaHora(env, app); await app.enviarRepostos();
    assert.deepEqual([naConta(), faltam(), A.avisos.filter((x) => x === ACABOU).length], [58, 0, 0]);
    assert.ok(await ate(() => A.avisos.filter((x) => x === ACABOU).length === 1), 'e então di-lo, uma vez');
  });

  test('o aviso de que chegaram espera que se leia o de que voltaram', async () => {
    const { A, naConta } = await reposta(1, (a) => { a.app.AVISO_DOS_REPOSTOS = 700; });
    assert.ok(await ate(() => naConta() === 1 && !A.app.repostos.aEnviar)); await espera(20);
    assert.equal(A.avisos.length, 1);
    assert.ok(await ate(() => A.avisos[1] === ACABOU));
  });

  test('fechar a app a meio não os perde: a sessão seguinte acaba de os enviar', async () => {
    const { env, D, A, naConta } = await reposta(58);
    assert.ok(await ate(() => naConta() === 50 && !A.app.repostos.aEnviar));
    await passouUmaHora(env, A.app);
    const B = aparelho(env, D, A); await B.app.pullNow(true);
    assert.equal(B.app.porEnviarAoSair().anexos, 8);
    await B.app.pushNow(); await B.app.enviarRepostos();
    assert.deepEqual([naConta(), B.app.porEnviarAoSair().anexos], [58, 0]);
  });

  test('sem rede ficam todos na lista; com ela, seguem', async () => {
    const { A, naConta, faltam } = await reposta(3, (a) => { a.semPut = a.app.fetch; a.app.fetch = (u, o) => (o && o.method === 'PUT' ? Promise.reject(new TypeError('sem rede')) : a.semPut(u, o)); });
    await espera(300); await ate(() => !A.app.repostos.aEnviar);
    assert.deepEqual([naConta(), faltam()], [0, 3]);
    A.app.fetch = A.semPut; await ate(() => !A.app.pushing); await A.app.enviarRepostos();
    assert.deepEqual([naConta(), faltam()], [3, 0]);
  });

  test('outra pessoa que entre no mesmo aparelho não envia os que eram da primeira', async () => {
    const { env, D, A, naConta } = await reposta(58), { app } = A, B = await conta(env, 'Bia');
    assert.ok(await ate(() => naConta() === 50 && !app.repostos.aEnviar));
    await passouUmaHora(env, app);
    app.CW.user = { id: B.id, token: B.token, name: B.name }; A.pedidos.length = 0;
    assert.equal(app.porEnviarAoSair().anexos, 0, 'o «Terminar sessão» da Bia não fala deles');
    await app.enviarRepostos();
    assert.deepEqual([A.pedidos, naConta()], [[], 50]);
    app.CW.user = { id: D.id, token: D.token, name: D.name }; await app.enviarRepostos();
    assert.equal(naConta(), 58, 'quando a primeira volta, seguem');
  });

  test('o que o servidor recusa de vez não se repete na mesma sessão, e continua a contar', async () => {
    const puts = [];
    const { A, faltam } = await reposta(2, (a) => {
      const f = a.app.fetch;
      a.app.fetch = (u, o) => { if (!o || o.method !== 'PUT') return f(u, o); puts.push(u.split('?')[0]); return Promise.resolve(new Response('{"error":"A conta não tem espaço."}', { status: 413 })); };
    });
    await ate(() => puts.length === 2 && !A.app.repostos.aEnviar); await ate(() => !A.app.pushing);
    await A.app.enviarRepostos(); await A.app.enviarRepostos();
    assert.deepEqual([puts.length, faltam()], [2, 2]);
    assert.ok(!A.avisos.includes(ACABOU));
  });

  test('antes de sair, espera por eles; um que se apagou entretanto já não conta', async () => {
    const { A, naConta, faltam } = await reposta(4, (a) => { a.app.anexosRepostos = () => ''; });
    assert.equal(faltam(), 4);
    A.app.db.properties[0].photos = A.app.db.properties[0].photos.slice(1);
    assert.equal(faltam(), 3);
    assert.deepEqual([(await A.app.enviarAntesDeSair()).anexos, naConta()], [0, 3]);
  });
});

describe('KAN-603: o aparelho sem espaço', () => {
  /* O Chromium, com o disco cheio, aborta a transação sem dar «error». */
  const discoCheio = (app) => {
    const t = { error: new Error('QuotaExceededError'), objectStore: () => ({ put() { setTimeout(() => t.onabort && t.onabort(), 0); }, delete() { setTimeout(() => t.onabort && t.onabort(), 0); } }) };
    app.__ctx._idb = { transaction: () => t }; app.idb = () => Promise.resolve({ transaction: () => t });
  };
  test('guardar não fica à espera para sempre: o ficheiro fica em memória', async () => {
    const app = carregarTudo(); discoCheio(app);
    const fim = await Promise.race([app._idbPut('x', 'blob').then(() => 'acabou'), espera(1500).then(() => 'preso')]);
    assert.deepEqual([fim, app.memFiles.x], ['acabou', 'blob']);
    const apaga = await Promise.race([app.idbDelLocal('x').then(() => 'apagou', () => 'falhou'), espera(1500).then(() => 'preso')]);
    assert.equal(apaga, 'falhou');
  });
});
