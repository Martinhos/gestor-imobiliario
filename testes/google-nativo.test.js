// A escolha de conta Google nativa na APK 25.0 (KAN-189): na app, os três
// modos da APK ('nativa' com Android.entrarComGoogleNativo, 'app' só com
// Android.entrarComGoogle, 'app-antiga' sem nenhuma) e o do browser; o toque
// que passa à ponte o client id do /api/auth/config; o token que a ponte
// devolve em window.__googleNativo e vai ao /api/auth/google; o cancelamento
// calado; e a queda para o browser em qualquer outra falha (a consola da
// Google ainda sem o cliente Android, sem contas, uma falha), para o botão
// nunca ficar morto. No servidor, o token nativo (a audiência é o cliente
// web, o azp o cliente Android) entra pelo /api/auth/google como o da web.
// Na APK: a ponte, as dependências e as funções puras do Java (estas com o
// java, quando há um à mão).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, createHash, generateKeyPairSync, sign as assinarNode } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, pedir } from './lib/api.js';
import { carregarTudo, repor } from './arnes.js';

const RAIZ = new URL('../', import.meta.url);
// Recebe: p — caminho a partir da raiz. Devolve: o texto, com os fins de linha em \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const CID = '34372660209-abcdefghijklmnop.apps.googleusercontent.com';

/* ------------------------------ na app ---------------------------------- */

const app = carregarTudo();
afterEach(() => repor(app));

const ctx = app.__ctx;
// o browser tem btoa; o contexto do arnês não
ctx.btoa = globalThis.btoa;

/* Uma ponte da APK 25.0 de faz-de-conta, que regista o que lhe pedem.
   Recebe: o (opcional) — {semNativa: true} para a 24.0, {lanca: true} para
   uma nativa que rebenta.
   Devolve: {ponte, nativos, desafios}. */
function ponte(o) {
  const op = o || {};
  const nativos = [], desafios = [];
  const p = { entrarComGoogle(d) { desafios.push(d); }, toast() {} };
  if (!op.semNativa) p.entrarComGoogleNativo = (cid) => { if (op.lanca) throw new Error('rebentou'); nativos.push(cid); };
  if (op.versao) p.versaoApk = () => op.versao;
  return { ponte: p, nativos, desafios };
}

/* Monta o ecrã de entrada como o loadSocial o encontra: sem sessão, a
   configuração com o client id em cache, a ponte, e os espiões da entrada.
   Recebe: p — o window.Android; resposta (opcional) — o que o api devolve.
   Devolve: {chamadas, entradas, novas}. */
function montar(p, resposta) {
  app.CW.user = null;
  app.authCfg = { google: CID, ambiente: 'dev' };
  ctx.Android = p;
  ctx.location.hostname = 'dev.rendorium.com';
  app.localStorage.removeItem('gi_google_app');
  app.document.head.children.length = 0;
  app.apkGoogleNativoAAndar = false;
  app.document.getElementById('cwa_gbtn').innerHTML = app.apkGoogleBotaoHtml();
  const chamadas = [], entradas = [], novas = [], relatos = [];
  app.api = (m, rota, corpo) => { chamadas.push([m, rota, corpo]); return resposta ? resposta(m, rota, corpo) : Promise.resolve({ id: 'G1', name: 'G', email: 'g@x.pt' }); };
  app.finishLogin = (u) => entradas.push(u.id);
  app.aprContaNova = (id) => novas.push(id);
  app.reportErr = (m, d) => relatos.push([m, d]);
  app.CW._rasto = [];
  return { chamadas, entradas, novas, relatos };
}
// Espera que as promessas pendentes andem. Devolve: a promessa.
const andar = () => new Promise((r) => setTimeout(r, 0));
// Devolve: o texto da linha junto do botão.
const msg = () => app.document.getElementById('cwa_gapp_msg').textContent;

describe('os modos da APK', () => {
  test("'nativa' com a ponte nova, 'app' só com a do browser, 'app-antiga' sem nenhuma, 'web' sem ponte", () => {
    ctx.Android = ponte().ponte;
    assert.equal(app.apkGoogleModo(), 'nativa');
    ctx.Android = ponte({ semNativa: true }).ponte;
    assert.equal(app.apkGoogleModo(), 'app');
    ctx.Android = { toast() {} };
    assert.equal(app.apkGoogleModo(), 'app-antiga');
    ctx.Android = undefined;
    assert.equal(app.apkGoogleModo(), 'web');
  });

  test('na 25.0, o loadSocial desenha o botão próprio, sem o script da Google', async () => {
    const p = ponte();
    montar(p.ponte);
    app.document.getElementById('cwa_gbtn').innerHTML = '';
    app.loadSocial();
    await andar();
    assert.deepEqual(app.document.head.children.map((s) => s.src).filter(Boolean), []);
    assert.match(app.document.getElementById('cwa_gbtn').innerHTML, /id="cwa_gapp"[^>]*data-click="CW\.entrarComGoogleNaApp\(\)"/);
  });
});

describe('o toque na 25.0: a escolha de conta do Android', () => {
  test('passa à ponte o client id do /api/auth/config, e não abre o browser nem guarda verificador', async () => {
    const p = ponte();
    montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    assert.deepEqual(p.nativos, [CID]);
    assert.deepEqual(p.desafios, []);
    assert.equal(app.localStorage.getItem('gi_google_app'), null);
  });

  test('um segundo toque com a escolha aberta não abre outra', async () => {
    const p = ponte();
    montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    await app.CW.entrarComGoogleNaApp();
    assert.equal(p.nativos.length, 1);
  });

  test('com o token: vai ao /api/auth/google como o do botão da web, e entra', async () => {
    const p = ponte();
    const { chamadas, entradas, novas } = montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    await ctx.__googleNativo('token', 'cab.corpo.assinatura');
    assert.deepEqual(JSON.parse(JSON.stringify(chamadas)), [['POST', '/api/auth/google', { credential: 'cab.corpo.assinatura' }]]);
    assert.deepEqual(entradas, ['G1']);
    assert.deepEqual(novas, [], 'uma conta de antes: sem boas-vindas');
    assert.deepEqual(p.desafios, [], 'sem browser');
    assert.equal(msg(), '');
  });

  test('uma conta nova abre as boas-vindas', async () => {
    const p = ponte();
    const { entradas, novas } = montar(p.ponte, () => Promise.resolve({ id: 'N1', name: 'N', email: 'n@x.pt', novo: true }));
    await app.CW.entrarComGoogleNaApp();
    await ctx.__googleNativo('token', 'a.b.c');
    assert.deepEqual(novas, ['N1']);
    assert.deepEqual(entradas, ['N1']);
  });

  test('cancelar a lista não diz nada nem abre o browser; o toque seguinte abre a lista outra vez', async () => {
    const p = ponte();
    const { chamadas } = montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    await ctx.__googleNativo('cancelado', null);
    assert.equal(chamadas.length, 0);
    assert.deepEqual(p.desafios, []);
    assert.equal(msg(), '');
    await app.CW.entrarComGoogleNaApp();
    assert.equal(p.nativos.length, 2);
  });

  for (const estado of ['configuracao', 'sem-contas', 'falha', 'outro-qualquer']) {
    test('«' + estado + '» cai no caminho do browser: o verificador fica no aparelho e a ponte abre o browser com o desafio', async () => {
      const p = ponte();
      const { chamadas } = montar(p.ponte);
      await app.CW.entrarComGoogleNaApp();
      await ctx.__googleNativo(estado, null);
      assert.equal(chamadas.length, 0, 'nada vai ao servidor da entrada');
      assert.equal(p.desafios.length, 1, 'o browser abre');
      const pend = JSON.parse(app.localStorage.getItem('gi_google_app'));
      assert.equal(p.desafios[0], createHash('sha256').update(pend.v).digest('base64url'), 'com o desafio do verificador guardado');
      assert.equal(msg(), '', 'sem frase: a queda é calada');
    });

    test('«' + estado + '» deixa a razão escrita: um relato com a versão da APK e o estado, e uma linha no rasto (KAN-189)', async () => {
      const p = ponte();
      const { relatos } = montar(p.ponte);
      await app.CW.entrarComGoogleNaApp();
      await ctx.__googleNativo(estado, null);
      assert.equal(relatos.length, 1);
      assert.equal(relatos[0][0], 'Entrada com o Google na app: a escolha de conta do Android falhou (' + estado + ')');
      assert.equal(relatos[0][1], 'APK 25.0 ou 26.0\nestado: ' + estado + '\ndetalhe: a APK não diz o detalhe (anterior à 27.0)');
      assert.deepEqual(Array.from(app.CW._rasto), ['google nativa → ' + estado]);
    });
  }

  test('na 27.0 o relato leva a versão que a ponte diz e o detalhe dela, e nunca um token', async () => {
    const p = ponte({ versao: '27.0-dev' });
    const { relatos } = montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    await ctx.__googleNativo('configuracao', null, 'GetCredentialCustomException com.google: [28444] Developer console is not set up correctly.');
    assert.equal(relatos.length, 1);
    assert.equal(relatos[0][1], 'APK 27.0-dev\nestado: configuracao\ndetalhe: GetCredentialCustomException com.google: [28444] Developer console is not set up correctly.');
    assert.equal(p.desafios.length, 1, 'e cai no browser');
    // um token que venha com um estado de falha não entra no relato
    const outra = montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    await ctx.__googleNativo('falha', 'eyJ.segredo.token', 'Resposta: sem ID token');
    assert.equal(outra.relatos.length, 1);
    assert.doesNotMatch(JSON.stringify(outra.relatos) + JSON.stringify(Array.from(app.CW._rasto)), /segredo/);
  });

  test('o cancelado e a entrada com o token não relatam nada', async () => {
    const p = ponte();
    const { relatos } = montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    await ctx.__googleNativo('cancelado', null, 'GetCredentialCancellationException: Activity is cancelled by the user.');
    await app.CW.entrarComGoogleNaApp();
    await ctx.__googleNativo('token', 'a.b.c');
    assert.deepEqual(relatos, []);
    assert.deepEqual(Array.from(app.CW._rasto), []);
  });

  test('sem o reportErr (a página a meio de carregar), a queda põe no rasto e segue pelo browser', async () => {
    const p = ponte();
    montar(p.ponte);
    app.reportErr = undefined;
    await app.CW.entrarComGoogleNaApp();
    await ctx.__googleNativo('falha', null);
    assert.equal(p.desafios.length, 1);
    assert.deepEqual(Array.from(app.CW._rasto), ['google nativa → falha']);
  });

  test('um «token» sem token também cai no browser, e relata-se como token-vazio', async () => {
    const p = ponte();
    const { relatos } = montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    await ctx.__googleNativo('token', '');
    assert.equal(p.desafios.length, 1);
    assert.match(relatos[0][0], /\(token-vazio\)$/);
  });

  test('uma ponte nativa que rebenta cai logo no browser, e relata-se', async () => {
    const p = ponte({ lanca: true });
    const { relatos } = montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    assert.equal(p.desafios.length, 1);
    assert.equal(app.apkGoogleNativoAAndar, false);
    assert.match(relatos[0][0], /\(ponte\)$/);
    assert.match(relatos[0][1], /detalhe: a ponte rebentou: rebentou$/);
  });

  test('a versão da APK: a que a ponte diz, ou a que as pontes deixam adivinhar', () => {
    ctx.Android = ponte({ versao: '27.0' }).ponte;
    assert.equal(app.apkGoogleVersao(), '27.0');
    ctx.Android = ponte().ponte;
    assert.equal(app.apkGoogleVersao(), '25.0 ou 26.0');
    ctx.Android = ponte({ semNativa: true }).ponte;
    assert.equal(app.apkGoogleVersao(), '24.0');
    ctx.Android = { toast() {} };
    assert.equal(app.apkGoogleVersao(), 'anterior à 24.0');
    ctx.Android = { versaoApk() { throw new Error('x'); }, entrarComGoogleNativo() {}, entrarComGoogle() {} };
    assert.equal(app.apkGoogleVersao(), '25.0 ou 26.0', 'uma ponte que rebenta não parte o relato');
    ctx.Android = undefined;
    assert.equal(app.apkGoogleVersao(), 'sem APK');
  });

  test('sem client id em cache, o browser (a página de lá diz o que se passa)', async () => {
    const p = ponte();
    montar(p.ponte);
    app.authCfg = { google: null };
    await app.CW.entrarComGoogleNaApp();
    assert.deepEqual(p.nativos, []);
    assert.equal(p.desafios.length, 1);
  });

  test('uma resposta que ninguém pediu não entra nem abre nada', async () => {
    const p = ponte();
    const { chamadas } = montar(p.ponte);
    await ctx.__googleNativo('token', 'a.b.c');
    await ctx.__googleNativo('configuracao');
    assert.equal(chamadas.length, 0);
    assert.deepEqual(p.desafios, []);
  });

  test('já com sessão (entrou-se de outra forma), a resposta não faz nada', async () => {
    const p = ponte();
    const { chamadas } = montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    app.CW.user = { id: 'X' };
    await ctx.__googleNativo('token', 'a.b.c');
    assert.equal(chamadas.length, 0);
  });

  test('o servidor recusa: 401 diz o que fazer; outra recusa diz a frase dele; sem rede diz que não há ligação', async () => {
    for (const [erro, re] of [
      [Object.assign(new Error('Token rejeitado: audiência inválida'), { status: 401 }), /A Google não confirmou a tua conta\. Toca outra vez em «Continuar com o Google»/],
      [Object.assign(new Error('Os endereços da casa entram com a palavra-passe.'), { status: 400 }), /Os endereços da casa/],
      [new Error('Failed to fetch'), /Sem ligação ao servidor/],
    ]) {
      const p = ponte();
      const { entradas } = montar(p.ponte, () => Promise.reject(erro));
      await app.CW.entrarComGoogleNaApp();
      await ctx.__googleNativo('token', 'a.b.c');
      assert.deepEqual(entradas, []);
      assert.match(msg(), re);
      assert.deepEqual(p.desafios, [], 'uma recusa do servidor não é falha de configuração: não abre o browser');
    }
  });

  test('com a lista aberta, a app a voltar à frente não diz nada, e uma tentativa pelo browser a meio deixa de contar', async () => {
    const p = ponte();
    montar(p.ponte);
    // uma queda de antes, que ficou a meio no browser
    app.localStorage.setItem('gi_google_app', JSON.stringify({ v: 'V'.repeat(43), t: Date.now() }));
    await app.CW.entrarComGoogleNaApp();
    assert.equal(app.localStorage.getItem('gi_google_app'), null, 'o toque novo larga-a');
    await ctx.__appVoltou();
    assert.equal(msg(), '', 'a lista a fechar não é «a entrada não chegou a acabar»');
  });

  test('a 24.0 (só a ponte do browser) continua pelo browser', async () => {
    const p = ponte({ semNativa: true });
    montar(p.ponte);
    await app.CW.entrarComGoogleNaApp();
    assert.equal(p.desafios.length, 1);
  });
});

/* ---------------------------- no servidor ------------------------------- */

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'kn', alg: 'RS256', use: 'sig' });
const fetchDeAntes = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchDeAntes; });

/* Um ID token como o Credential Manager o dá: a audiência é o cliente web
   (o serverClientId), o azp é o cliente Android.
   Recebe: sub; email; aud (opcional).
   Devolve: o token (texto). */
function tokenNativo(sub, email, aud) {
  const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64u({ alg: 'RS256', kid: 'kn', typ: 'JWT' });
  const corpo = b64u({ iss: 'https://accounts.google.com', aud: aud || CID, azp: '34372660209-android.apps.googleusercontent.com',
    exp: agora + 600, iat: agora, sub, email, email_verified: true, name: 'Nina Nativa' });
  return cab + '.' + corpo + '.' + assinarNode('sha256', Buffer.from(cab + '.' + corpo), privateKey).toString('base64url');
}

let ips = 0;
/* O POST ao /api/auth/google sem sessão, de um IP novo.
   Recebe: env; corpo.
   Devolve: a promessa de {status, cookie, ...o JSON}. */
async function entrarComToken(env, corpo) {
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
  const r = await pedir(env, null, '/api/auth/google', 'POST', corpo, { 'CF-Connecting-IP': '10.8.0.' + (++ips), 'X-Rendorium-Token': '1' });
  let j = null;
  try { j = await r.json(); } catch (e) {}
  return Object.assign({ status: r.status, cookie: r.headers.get('Set-Cookie') }, j || {});
}

describe('o token nativo no /api/auth/google', () => {
  test('entra como o da web: uma conta nova com o novo e o cookie; a segunda vez a mesma conta', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: CID });
    const a = await entrarComToken(env, { credential: tokenNativo('g-nativo-1', 'Nina@Exemplo.pt') });
    assert.equal(a.status, 200);
    assert.equal(a.novo, true);
    assert.equal(a.email, 'nina@exemplo.pt');
    assert.match(a.cookie, /^gi_session=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax/);
    const b = await entrarComToken(env, { credential: tokenNativo('g-nativo-1', 'nina@exemplo.pt') });
    assert.equal(b.status, 200);
    assert.equal(b.id, a.id);
    assert.equal(b.novo, undefined);
    const u = await env.DB.prepare('SELECT google_sub FROM users WHERE id = ?').bind(a.id).first();
    assert.equal(u.google_sub, 'g-nativo-1');
  });

  test('um token para outro cliente (outra audiência) dá 401; os endereços da casa ficam à porta', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: CID });
    const outro = await entrarComToken(env, { credential: tokenNativo('g-n-2', 'x@exemplo.pt', '999-outro.apps.googleusercontent.com') });
    assert.equal(outro.status, 401);
    const casa = await entrarComToken(env, { credential: tokenNativo('g-n-3', 'alguem@rendorium.com') });
    assert.equal(casa.status, 400);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n, 0);
  });
});

/* ------------------------------- na APK --------------------------------- */

const JAVA = ler('android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java');
const GRADLE = ler('android/app/build.gradle');

describe('a APK 25.0 (e o botão da 27.0)', () => {
  test('a ponte nova: o client id conferido, a escolha aberta tranca outra, o resultado na window.__googleNativo', () => {
    assert.match(JAVA, /@JavascriptInterface\s+public void entrarComGoogleNativo\(final String clientId\)/);
    assert.match(JAVA, /if \(!eClientIdDaGoogle\(clientId\)\) \{\s*devolverGoogle\(pedido, "configuracao", null,\s*detalheDaFalha\("ClientId", /);
    assert.match(JAVA, /window\.__googleNativo&&window\.__googleNativo\(" \+ JSONObject\.quote\(estado\)/, 'o estado e o token entre aspas do JSON');
    assert.match(JAVA, /\+ \(detalhe == null \? "null" : JSONObject\.quote\(detalhe\)\) \+ "\)"/, 'e o detalhe, o terceiro argumento');
    assert.match(JAVA, /@JavascriptInterface\s+public void entrarComGoogle\(final String desafio\)/, 'a queda continua lá');
    assert.match(JAVA, /@JavascriptInterface\s+public String versaoApk\(\) \{\s*return BuildConfig\.VERSION_NAME;/, 'a versão para os relatos');
  });

  test('o Credential Manager pelo fluxo do botão (GetSignInWithGoogleOption), e cada falha com o detalhe', () => {
    assert.match(JAVA, /GetSignInWithGoogleOption opcao = new GetSignInWithGoogleOption\.Builder\(clientId\)\.build\(\);/);
    assert.doesNotMatch(JAVA, /new GetGoogleIdOption|setFilterByAuthorizedAccounts/, 'a folha de baixo saiu (KAN-189-4)');
    assert.match(JAVA, /pedirContaGoogle\(clientId, pedido\);/);
    assert.match(JAVA, /detalheDaFalha\(e\.getClass\(\)\.getSimpleName\(\) \+ " " \+ e\.getType\(\), e\.getMessage\(\)\)/, 'a classe, o tipo e a mensagem');
    assert.match(JAVA, /else devolverGoogle\(pedido, "falha", null, detalheDaResposta\(resposta\)\);/, 'uma resposta sem token diz que credencial veio');
    const ver = GRADLE.match(/versionCode (\d+)\n\s*versionName "(\d+)\.\d+"/);
    assert.ok(ver && Number(ver[1]) >= 23 && Number(ver[2]) >= 27, 'o botão vem na 27.0');
    assert.match(JAVA, /getCredentialAsync\(this, req, new CancellationSignal\(\),\s*getMainExecutor\(\)/, 'a resposta na thread principal');
    assert.match(JAVA, /GoogleIdTokenCredential\.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL\.equals\(c\.getType\(\)\)/);
    assert.match(JAVA, /GoogleIdTokenCredential\.createFrom\(c\.getData\(\)\)\.getIdToken\(\)/);
    assert.doesNotMatch(JAVA, /\bLog\.[a-z]\(|System\.out|printStackTrace/, 'nada vai para o registo (o token nunca se escreve)');
    assert.doesNotMatch(JAVA, /SharedPreferences|getSharedPreferences/, 'nem se grava');
  });

  test('as dependências cabem no build: credentials 1.3.0, a ponte dos serviços da Google e o googleid; compileSdk 35, minSdk 29', () => {
    assert.match(GRADLE, /implementation 'androidx\.credentials:credentials:1\.3\.0'/);
    assert.match(GRADLE, /implementation 'androidx\.credentials:credentials-play-services-auth:1\.3\.0'/, 'sem ela, o Android 13 e anteriores não têm quem responda');
    assert.match(GRADLE, /implementation 'com\.google\.android\.libraries\.identity\.googleid:googleid:1\.1\.1'/);
    assert.match(GRADLE, /compileSdk 35/);
    assert.match(GRADLE, /minSdk 29/);
    const ver = GRADLE.match(/versionCode (\d+)\n\s*versionName "(\d+)\.\d+"/);
    assert.ok(ver && Number(ver[1]) >= 21 && Number(ver[2]) >= 25, 'a 25.0 ou mais');
    for (const imp of ['androidx.credentials.CredentialManager', 'androidx.credentials.CredentialManagerCallback', 'androidx.credentials.CustomCredential',
      'androidx.credentials.GetCredentialRequest', 'androidx.credentials.GetCredentialResponse', 'androidx.credentials.exceptions.GetCredentialCancellationException',
      'androidx.credentials.exceptions.NoCredentialException', 'com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption',
      'com.google.android.libraries.identity.googleid.GoogleIdTokenCredential', 'android.os.CancellationSignal']) {
      assert.ok(JAVA.includes('import ' + imp + ';'), imp);
    }
  });
});

/* O java para correr as funções puras: o do JAVA_HOME, o do PATH, ou o JDK
   17 da Adoptium desta máquina.
   Devolve: o caminho do executável, ou null. */
function javaAMao() {
  const exe = process.platform === 'win32' ? 'java.exe' : 'java';
  const candidatos = [];
  if (process.env.JAVA_HOME) candidatos.push(path.join(process.env.JAVA_HOME, 'bin', exe));
  if (process.platform === 'win32') candidatos.push('C:\\Program Files\\Eclipse Adoptium\\jdk-17.0.16.8-hotspot\\bin\\java.exe');
  for (const c of candidatos) if (existsSync(c)) return c;
  const r = spawnSync(exe, ['-version'], { encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? exe : null;
}
const JAVA_EXE = javaAMao();

/* Tira do MainActivity o método estático com esta assinatura, inteiro.
   Recebe: assinatura — o começo da linha (ex.: 'static String estadoDaFalha(').
   Devolve: o texto do método. */
function metodo(assinatura) {
  const i = JAVA.indexOf(assinatura);
  assert.ok(i > 0, assinatura);
  const fim = JAVA.indexOf('\n    }\n', i);
  return '    ' + JAVA.slice(i, fim + 6);
}

describe('as funções puras do Java, corridas', () => {
  test('o client id, o estado e o detalhe de cada falha', { skip: JAVA_EXE ? false : 'sem um java à mão' }, () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'google-nativo-'));
    const fonte = 'import java.util.Locale;\npublic class Arnes {\n' + metodo('static boolean eClientIdDaGoogle(') + '\n' + metodo('static String estadoDaFalha(') +
      '\n' + metodo('static String detalheDaFalha(') +
      '\n    public static void main(String[] a) {\n' +
      '        System.out.println(detalheDaFalha("GetCredentialCustomException com.google.x", "[28444] Developer console is not set up correctly."));\n' +
      '        System.out.println(detalheDaFalha(null, null));\n' +
      '        System.out.println(detalheDaFalha(" NoCredentialException ", "  No credentials\\n available\\t "));\n' +
      '        System.out.println(detalheDaFalha("Resposta", "veio eyJhbGciOi.eyJzdWIi.c2lnbmF0dXJl e mais"));\n' +
      '        System.out.println(detalheDaFalha("X", "' + 'a'.repeat(400) + '").length());\n' +
      '        String[] ids = {"34372660209-our5uhdtk77vnfo34nf64u1m9o2c3erl.apps.googleusercontent.com", "prova-google.apps.googleusercontent.com", "", "1-x.apps.googleusercontent.com.mau.pt", "1-a b.apps.googleusercontent.com"};\n' +
      '        for (String id : ids) System.out.println("id " + eClientIdDaGoogle(id));\n' +
      '        System.out.println("id " + eClientIdDaGoogle(null));\n' +
      '        System.out.println(estadoDaFalha(true, false, "activity is cancelled by the user."));\n' +
      '        System.out.println(estadoDaFalha(true, false, "During begin sign in, failure response from one tap: 16: [16] Account reauth failed."));\n' +
      '        System.out.println(estadoDaFalha(false, false, "[28444] Developer console is not set up correctly."));\n' +
      '        System.out.println(estadoDaFalha(false, true, "No credentials available"));\n' +
      '        System.out.println(estadoDaFalha(false, false, null));\n' +
      '        System.out.println(estadoDaFalha(true, false, null));\n' +
      '    }\n}\n';
    writeFileSync(path.join(pasta, 'Arnes.java'), fonte);
    const r = spawnSync(JAVA_EXE, [path.join(pasta, 'Arnes.java')], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.trim().split(/\r?\n/), [
      'GetCredentialCustomException com.google.x: [28444] Developer console is not set up correctly.',
      'Exception',
      'NoCredentialException: No credentials available',
      'Resposta: veio (token) e mais',
      '300',
      'id true', 'id false', 'id false', 'id false', 'id false', 'id false',
      'cancelado', 'configuracao', 'configuracao', 'sem-contas', 'falha', 'cancelado',
    ]);
  });
});
