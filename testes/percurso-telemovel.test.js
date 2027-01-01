/* KAN-480: o percurso no telemóvel. Prova-se aqui o que decide antes de haver
   telemóvel: o que se recusa a tocar, o que a página em ensaio deixa de gravar
   e de mandar, e o que o comando faz com cada resposta do adb. O adb é de
   faz-de-conta, e a página é um objeto com o que as funções leem dela. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { eContaDeTeste } from '../worker/src/teste.js';
import { acharAdb, acharAparelho, acharPagina, correrNoTelemovel, Falta, lerAparelhos, lerOpcoes, PACOTE } from './ui/telemovel.mjs';

const require = createRequire(import.meta.url);
const { DOMINIO_TESTE, Recusa, eDoDev, entrarEmEnsaio, escolherPagina, porqueRecusar } = require('./ui/aparelho.js');

const DEV = 'https://dev.rendorium.com/';
const TESTE = { id: 'AB12', email: 'teste-ab12@teste.rendorium.com' };
const BOA = { url: DEV, ambiente: 'dev', visivel: true, leitura: false, trancada: false, local: TESTE, servidor: TESTE };

test('o domínio das contas de teste é o mesmo que o servidor usa', () => {
  assert.ok(eContaDeTeste('teste-ab12' + DOMINIO_TESTE));
  assert.ok(!eContaDeTeste('teste-ab12' + DOMINIO_TESTE + '.pt'));
});

test('só a morada da app de dev serve', () => {
  assert.ok(eDoDev(DEV + '?x=1#y'));
  for (const u of ['http://dev.rendorium.com/', 'https://rendorium.com/', 'https://www.rendorium.com/', 'https://equipa-dev.rendorium.com/',
    'https://dev.rendorium.com.exemplo.pt/', 'https://exemplo.pt/dev.rendorium.com', 'https://dev.rendorium.com:8443/', 'https://dev.rendorium.com@exemplo.pt/',
    'http://127.0.0.1:8788/', 'about:blank', '', undefined]) assert.equal(eDoDev(u), false, String(u));
});

test('uma conta de teste no dev, à vista, é a única coisa que passa', () => {
  assert.equal(porqueRecusar(BOA), '');
  const OUTRA = { id: 'ZZ99', email: 'alguem@exemplo.pt' };
  const casos = {
    'a produção': [{ url: 'https://rendorium.com/' }, /não é a da app de dev/],
    'o ambiente de produção': [{ ambiente: 'producao' }, /ambiente de teste/],
    'um ambiente por saber': [{ ambiente: '' }, /ambiente de teste/],
    'a vista de uma conta': [{ leitura: true }, /vista da conta/],
    'sem conta': [{ local: null }, /nenhuma conta aberta/],
    'o servidor não responde': [{ servidor: null }, /não confirmou/],
    'a conta de uma pessoa': [{ local: OUTRA, servidor: OUTRA }, /não é uma conta de teste/],
    'a página diz teste e o servidor não': [{ servidor: OUTRA }, /não é uma conta de teste/],
    'a mesma conta, que no servidor é de uma pessoa': [{ servidor: { ...OUTRA, id: TESTE.id } }, /não é uma conta de teste/],
    'outra conta de teste no servidor': [{ servidor: { ...TESTE, id: 'CD34' } }, /não é uma conta de teste/],
    'o domínio a meio do email': [{ local: { id: 'AB12', email: 'x@teste.rendorium.com.exemplo.pt' }, servidor: { id: 'AB12', email: 'x@teste.rendorium.com.exemplo.pt' } }, /não é uma conta de teste/],
    'um portão aberto': [{ trancada: true }, /pede uma ação/],
    'o ecrã apagado': [{ visivel: false }, /não está à vista/],
  };
  for (const [nome, [muda, frase]] of Object.entries(casos)) assert.match(porqueRecusar({ ...BOA, ...muda }), frase, nome);
});

test('a lista de páginas recusa-se antes de haver ligação a alguma', () => {
  const pg = (url, type = 'page') => ({ url, type });
  assert.doesNotThrow(() => escolherPagina([pg(DEV), pg('https://dev.rendorium.com/sw.js', 'service_worker')]));
  const recusa = (lista, frase) => assert.throws(() => escolherPagina(lista), (e) => e instanceof Recusa && frase.test(e.message));
  recusa([pg('https://rendorium.com/')], /produção/);
  recusa([pg('https://equipa.rendorium.com/')], /produção/);
  recusa([pg('https://equipa-dev.rendorium.com/')], /back office/);
  recusa([pg(DEV), pg(DEV)], /2 separadores/);
  recusa([pg(DEV), pg('https://exemplo.pt/')], /outros separadores/);
  recusa([], /Não encontrei/);
  recusa([pg('https://exemplo.pt/')], /Não encontrei/);
});

/* Uma página com o que o entrarEmEnsaio troca. Devolve: {w, reais, saiu, feito,
   recarregou(), passar(ms)} — reais são os armazéns verdadeiros, saiu os pedidos
   que chegaram à rede, feito o que a ponte da APK fez. */
function pagina() {
  const armazem = (o) => {
    const m = new Map(Object.entries(o));
    return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
  };
  const reais = { local: armazem({ tema: 'dark', db: '{}' }), sessao: armazem({ separador: 'transactions' }) };
  const saiu = [], feito = [];
  let agora = 1000, recargas = 0, tique = null;
  const w = {
    localStorage: reais.local, sessionStorage: reais.sessao, indexedDB: {}, caches: {}, Response, URL, JSON, Promise, Map, Object, String,
    Date: { now: () => agora }, setInterval: (f) => { tique = f; },
    navigator: { sendBeacon: () => { saiu.push('beacon'); return true; }, serviceWorker: {} },
    location: { href: DEV, origin: 'https://dev.rendorium.com', reload: () => { recargas++; } },
    fetch: async (u, i) => { saiu.push(((i && i.method) || 'GET') + ' ' + u); return new Response('{}'); },
    Android: { toast: () => feito.push('toast'), scheduleReminders: () => feito.push('lembretes'), avisosLigar: () => feito.push('avisos'), versaoApk: () => '38.0' },
  };
  w.window = w;
  vm.createContext(w);
  return { w, reais, saiu, feito, entrar: (ms = 60000) => vm.runInContext('(' + entrarEmEnsaio + ')', w)(ms), recargas: () => recargas, passar: (ms) => { agora += ms; tique(); } };
}

test('em ensaio a app lê o que tinha e não grava nada no aparelho', () => {
  const p = pagina();
  assert.equal(p.entrar(), true);
  const { localStorage: l, sessionStorage: s } = p.w;
  assert.equal(l.getItem('tema'), 'dark');
  assert.equal(s.getItem('separador'), 'transactions');
  assert.equal(l.length, 2);
  l.setItem('tema', 'light'); l.setItem('novo', 1); l.removeItem('db'); s.clear();
  assert.equal(l.getItem('tema'), 'light');
  assert.equal(l.getItem('novo'), '1');
  assert.equal(l.key(5), null);
  assert.deepEqual([...p.reais.local.m], [['tema', 'dark'], ['db', '{}']]);
  assert.deepEqual([...p.reais.sessao.m], [['separador', 'transactions']]);
  assert.equal(p.w.indexedDB, undefined);
  assert.equal(p.w.caches, undefined);
  assert.equal(p.w.navigator.serviceWorker, undefined);
});

test('em ensaio nenhuma escrita chega ao servidor, e a app não dá por isso', async () => {
  const p = pagina();
  p.entrar();
  const r = await p.w.fetch('/api/sync', { method: 'POST', body: JSON.stringify({ ops: [{ a: 1 }, { a: 2 }] }) });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { results: [{ ok: true }, { ok: true }] });
  for (const method of ['post', 'PUT', 'PATCH', 'DELETE']) assert.equal((await p.w.fetch('/api/conta', { method })).ok, true);
  await p.w.fetch(new Request(DEV + 'api/files/0123456789abcdef0123', { method: 'DELETE' }));
  p.w.navigator.sendBeacon('/api/rasto', 'x');
  assert.equal((await p.w.fetch('/api/state')).status, 304);
  assert.deepEqual(p.saiu, []);
  assert.equal(p.w.__ensaio.travados['POST /api/sync'], 1);
  assert.equal(p.w.__ensaio.travados['DELETE /api/files/…'], 1);
  await p.w.fetch('/versao.json');
  await p.w.fetch('/api/me', { method: 'get' });
  assert.deepEqual(p.saiu, ['GET /versao.json', 'get /api/me']);
});

test('em ensaio a ponte da APK só diz como está', () => {
  const p = pagina();
  p.entrar();
  p.w.Android.toast('x'); p.w.Android.scheduleReminders('[]'); p.w.Android.avisosLigar();
  assert.deepEqual(p.feito, []);
  assert.equal(p.w.Android.versaoApk(), '38.0');
  assert.equal(p.w.Android.naoExiste, undefined);
  assert.ok('saveAs' in p.w.Android === false && 'toast' in p.w.Android);
});

test('o que não se deixa trocar não passa por ensaio', () => {
  for (const nome of ['localStorage', 'sessionStorage', 'fetch', 'indexedDB', 'Android']) {
    const p = pagina();
    Object.defineProperty(p.w, nome, { value: p.w[nome], configurable: false, writable: false });
    assert.equal(p.entrar(), false, nome);
  }
});

test('sem sinal do percurso a página recarrega-se sozinha', () => {
  const p = pagina();
  p.entrar(60000);
  p.passar(59000);
  assert.equal(p.recargas(), 0);
  p.w.__ensaio.vivo += 59000;
  p.passar(59000);
  assert.equal(p.recargas(), 0);
  p.passar(2000);
  assert.equal(p.recargas(), 1);
});

/* Um adb de faz-de-conta.
   Recebe: r — as respostas que mudam ({devices, unix, pid, forward, pair, connect, series}).
   Devolve: a função adb(args), com os pedidos em adb.pedidos. */
function adbFalso(r = {}) {
  const f = (args) => {
    f.pedidos.push(args.join(' '));
    const a = args[0] === '-s' ? args.slice(2) : args;
    const texto = a[0] === 'devices' ? 'List of devices attached\r\n' + (r.devices ?? '192.168.1.20:41234\tdevice\r\n')
      : a[0] === 'pair' ? r.pair ?? 'Successfully paired to 192.168.1.20:37123 [guid=x]'
        : a[0] === 'connect' ? r.connect ?? 'connected to 192.168.1.20:41234'
          : a[0] === 'forward' && a[1] === 'tcp:0' ? r.forward ?? '50123\r\n'
            : a.join(' ') === 'shell getprop ro.serialno' ? (r.series || {})[args[1]] ?? 'R5X\n'
              : a.join(' ') === 'shell cat /proc/net/unix' ? r.unix ?? '0000: 2 0 10000 1 1 9 @webview_devtools_remote_4321\n0000: 2 0 10000 1 1 9 @webview_devtools_remote_999\n'
                : a.join(' ') === 'shell pidof ' + PACOTE ? r.pid ?? '4321\n' : '';
    return { status: 0, texto };
  };
  f.pedidos = [];
  return f;
}
const falta = (frase) => (e) => e instanceof Falta && frase.test(e.message);

test('o adb acha-se na pasta da pessoa, no SDK ou no PATH, e a falta dele diz-se', () => {
  const nome = process.platform === 'win32' ? 'adb.exe' : 'adb';
  const meu = path.join('casa', 'Android', 'platform-tools', nome), doPath = path.join('bin', nome);
  assert.equal(acharAdb({}, 'casa', (c) => c === meu), meu);
  assert.equal(acharAdb({ PATH: 'outra' + path.delimiter + 'bin' }, 'casa', (c) => c === doPath), doPath);
  assert.equal(acharAdb({ ADB: 'x/adb' }, 'casa', () => true), 'x/adb');
  assert.throws(() => acharAdb({}, 'casa', () => false), falta(/Não encontrei o adb/));
});

test('a lista do adb lê-se, com os estados que não servem', () => {
  assert.deepEqual(lerAparelhos('* daemon started successfully\nList of devices attached\nA\tdevice product:x\nB\tunauthorized\nC\toffline\n\n'),
    [{ serie: 'A', estado: 'device' }, { serie: 'B', estado: 'unauthorized' }, { serie: 'C', estado: 'offline' }]);
});

test('cada telemóvel que não serve diz o que fazer', async () => {
  await assert.rejects(acharAparelho(adbFalso({ devices: '' }), 0), falta(/Não encontrei nenhum telemóvel/));
  await assert.rejects(acharAparelho(adbFalso({ devices: 'A\tunauthorized\n' }), 0), falta(/Permitir/));
  await assert.rejects(acharAparelho(adbFalso({ devices: 'A\toffline\n' }), 0), falta(/não responde/));
  await assert.rejects(acharAparelho(adbFalso({ devices: 'A\tdevice\nB\tdevice\n', series: { A: '1', B: '2' } }), 0), falta(/mais de um/));
  // o mesmo telemóvel, pelo endereço e pelo nome na rede
  assert.equal(await acharAparelho(adbFalso({ devices: 'A\tdevice\nB\tdevice\n', series: { A: '1', B: '1' } }), 0), 'A');
});

test('o telemóvel que o adb demora a achar na rede espera-se', async () => {
  let n = 0;
  const adb = (args) => (args[0] === 'devices' ? { texto: n++ ? 'A\tdevice\n' : '' } : { texto: '1' });
  assert.equal(await acharAparelho(adb, 20), 'A');
});

test('a página é a da app de dev, pelo processo dela, e não a de outra app', () => {
  assert.equal(acharPagina(adbFalso()), 'webview_devtools_remote_4321');
  assert.throws(() => acharPagina(adbFalso({ pid: '' })), falta(/não está aberta/));
  assert.throws(() => acharPagina(adbFalso({ pid: '5' })), falta(/versão mais recente/));
  assert.equal(acharPagina(adbFalso({ unix: '1 @chrome_devtools_remote\n1 @Terrace_devtools_remote\n' }), true), 'Terrace_devtools_remote');
  assert.throws(() => acharPagina(adbFalso({ unix: '1 @chrome_devtools_remote\n' }), true), falta(/Samsung Internet/));
});

/* Corre o comando com um adb de faz-de-conta. Recebe: adb; muda — o que se troca
   nos parâmetros. Devolve: promessa do código de saída. */
const correr = (adb, muda = {}) => correrNoTelemovel({ opcoes: { samsung: false, ligar: '', emparelhar: null }, adb, servidorVivo: async () => false, percurso: async () => 0, dizer: () => {}, espera: 0, ...muda });

test('o comando abre a passagem, corre o percurso e arruma tudo', async () => {
  const adb = adbFalso();
  let cdp = '';
  assert.equal(await correr(adb, { percurso: async (c) => { cdp = c; return 1; } }), 1);
  assert.equal(cdp, 'http://127.0.0.1:50123');
  assert.ok(adb.pedidos.includes('-s 192.168.1.20:41234 forward tcp:0 localabstract:webview_devtools_remote_4321'));
  assert.deepEqual(adb.pedidos.slice(-2), ['-s 192.168.1.20:41234 forward --remove tcp:50123', 'kill-server']);
});

test('arruma também quando alguma coisa falha, e só pára o servidor que arrancou', async () => {
  const a = adbFalso();
  await assert.rejects(correr(a, { percurso: async () => { throw new Error('caiu'); } }), /caiu/);
  assert.deepEqual(a.pedidos.slice(-2), ['-s 192.168.1.20:41234 forward --remove tcp:50123', 'kill-server']);
  const b = adbFalso();
  await correr(b, { servidorVivo: async () => true });
  assert.ok(!b.pedidos.includes('kill-server'));
  const c = adbFalso({ devices: '' });
  await assert.rejects(correr(c), falta(/nenhum telemóvel/));
  assert.ok(!c.pedidos.some((p) => p.includes('forward')));
  assert.equal(c.pedidos.at(-1), 'kill-server');
  await assert.rejects(correr(adbFalso({ forward: 'error: closed' })), falta(/passagem/));
});

test('emparelhar não corre o percurso, e as recusas do adb dizem-se', async () => {
  const opcoes = (o) => ({ opcoes: { samsung: false, ligar: '', emparelhar: null, ...o }, percurso: async () => assert.fail('correu') });
  const a = adbFalso();
  assert.equal(await correr(a, opcoes({ emparelhar: ['192.168.1.20:37123', '123456'] })), 0);
  assert.ok(a.pedidos.includes('pair 192.168.1.20:37123 123456'));
  await assert.rejects(correr(adbFalso({ pair: 'Failed: Wrong password' }), opcoes({ emparelhar: ['a:1', '1'] })), falta(/não aceitou/));
  // o adb responde «failed to connect to…» e sai com 0
  await assert.rejects(correr(adbFalso({ connect: 'failed to connect to 192.168.1.20:41234' }), opcoes({ ligar: '192.168.1.20:41234' })), falta(/esse endereço/));
  await assert.rejects(correr(adbFalso({ connect: "cannot connect to 192.168.1.20:41234: refused" }), opcoes({ ligar: '192.168.1.20:41234' })), falta(/esse endereço/));
});

test('a linha de comandos só aceita o que conhece', () => {
  assert.deepEqual(lerOpcoes(['--samsung', '--ligar', '192.168.1.20:41234']), { samsung: true, semFotos: false, ligar: '192.168.1.20:41234', emparelhar: null });
  assert.deepEqual(lerOpcoes(['--emparelhar', '192.168.1.20:37123', '123456']).emparelhar, ['192.168.1.20:37123', '123456']);
  for (const a of [['--ligar'], ['--ligar', '--samsung'], ['--emparelhar', '192.168.1.20:37123'], ['--producao']]) assert.throws(() => lerOpcoes(a), falta(/Não percebi/));
});
