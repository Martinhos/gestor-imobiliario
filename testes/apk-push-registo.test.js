// As notificações no telemóvel, do lado da APK, depois do KAN-527-13 (APK
// 36.0): o estado só diz «ligados» com o registo feito no servidor (a
// resposta 2xx ao POST), e antes disso «a-ligar», ou «falhou» numa falha; o
// register() e o getId() da Google ouvem-se até ao fim, e uma falha volta a
// deixar pedir o registo; cada passo fica num diagnóstico (só códigos fixos
// e a mensagem da exceção limpa), que a ponte dá à página sem o FID, os
// cookies, a chave nem o token; e o «Ativar» depois do «Desligar» espera que
// o largar acabe e volta a registar.
//
// Sem SDK Android nesta máquina o Gradle só corre no CI: os métodos puros
// (estadoDe, falhou) correm aqui, traduzidos do Java para JavaScript, e o
// resto lê-se como quem o vai compilar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const RAIZ = new URL('../', import.meta.url);

// Recebe: p — caminho relativo à raiz do repositório.
// Devolve: o texto do ficheiro, com os fins de linha normalizados para \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const PASTA = 'android/app/src/main/java/pt/gestorimobiliario/app/';
const PUSH = ler(PASTA + 'Push.java');
const SERVICO = ler(PASTA + 'PushServico.java');
const MAIN = ler(PASTA + 'MainActivity.java');

// Recebe: f — o texto de um ficheiro Java.
// Devolve: o texto sem os comentários (/* … */ e // até ao fim da linha).
const semComentarios = (f) => f.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"])\/\/.*$/gm, '$1');

// Recebe: fonte — o texto Java; ini — o começo do método (ex.: 'static String estadoDe(').
// Devolve: o método, até à chaveta que o fecha.
function metodo(fonte, ini) {
  const i = fonte.indexOf(ini);
  assert.ok(i > 0, 'há o ' + ini);
  let n = 0, j = fonte.indexOf('{', i);
  for (; j < fonte.length; j++) { if (fonte[j] === '{') n++; else if (fonte[j] === '}' && --n === 0) break; }
  return fonte.slice(i, j + 1);
}

/* As constantes String do Push.java, pelo nome.
   Devolve: { NOME: 'valor' }. */
function constantes() {
  return Object.fromEntries([...PUSH.matchAll(/static final String (\w+) = "([^"]*)";/g)].map((m) => [m[1], m[2].replace(/\\\\/g, '\\')]));
}

/* Um método puro do Push.java (só ifs, returns, ||, &&, ?: e .equals),
   traduzido para uma função de JavaScript com as constantes à mão.
   Recebe: ini — o começo do método; extra — funções que ele chama ({ nome: f }).
   Devolve: a função. */
function correr(ini, extra = {}) {
  const m = metodo(PUSH, ini);
  const params = /\(([^)]*)\)/.exec(m)[1].split(',').map((p) => p.trim().split(/\s+/).pop()).filter(Boolean);
  const corpo = m.slice(m.indexOf('{') + 1, -1).replace(/(\w+)\.equals\(([^()]*)\)/g, '($1 === $2)');
  const C = constantes();
  const nomes = [...Object.keys(C), ...Object.keys(extra)];
  const fabrica = new Function(...nomes, 'return function (' + params.join(', ') + ') {' + corpo + '};');
  return fabrica(...Object.values(C), ...Object.values(extra));
}

describe('o estado das notificações só diz «ligados» com o registo feito (KAN-527-13)', () => {
  const C = constantes();
  const falhou = correr('static boolean falhou(');
  const estadoDe = correr('static String estadoDe(', { falhou });
  const PASSOS = [null, '', C.D_A_PEDIR, C.D_A_LARGAR, C.D_A_ESPERA, C.D_REGISTADO];
  const FALHAS = [C.D_SEM_FIREBASE, C.D_SEM_SESSAO, C.D_INSTALACAO_FALHOU, C.D_REGISTO_FALHOU, C.D_SEM_REDE,
    C.D_SERVIDOR + '401', C.D_SERVIDOR + '500'];

  test('os estados e os códigos do diagnóstico', () => {
    assert.equal(C.A_LIGAR, 'a-ligar');
    assert.equal(C.FALHOU, 'falhou');
    assert.equal(C.D_REGISTADO, 'registado');
    assert.equal(C.D_SERVIDOR, 'servidor-');
    for (const d of Object.entries(C).filter(([k]) => k.startsWith('D_'))) {
      assert.match(d[1], /^[a-z-]{3,40}$/, d[0] + ' é um código fixo, sem nada da pessoa');
    }
  });

  test('«ligados» só com o sim, o Android a deixar e o diagnóstico «registado»; nunca sem ele', () => {
    for (const configurado of [true, false]) for (const quer of [true, false]) for (const ligadas of [true, false]) {
      for (const diag of [...PASSOS, ...FALHAS]) {
        const e = estadoDe(configurado, quer, ligadas, diag);
        assert.equal(e === C.LIGADOS, configurado && quer && ligadas && diag === C.D_REGISTADO,
          JSON.stringify({ configurado, quer, ligadas, diag, e }));
      }
    }
  });

  test('com o sim e o Android a deixar: «a-ligar» a meio, «falhou» numa falha', () => {
    for (const diag of [null, '', C.D_A_PEDIR, C.D_A_LARGAR, C.D_A_ESPERA]) assert.equal(estadoDe(true, true, true, diag), C.A_LIGAR, String(diag));
    for (const diag of FALHAS) assert.equal(estadoDe(true, true, true, diag), C.FALHOU, diag);
    assert.equal(estadoDe(true, true, false, C.D_REGISTADO), C.SEM_PERMISSAO);
    assert.equal(estadoDe(false, true, true, C.D_REGISTADO), C.INDISPONIVEL);
    // o «Ativar» sem o gi_session na WebView esquece o sim, mas diz que falhou
    assert.equal(estadoDe(true, false, true, C.D_SEM_SESSAO), C.FALHOU);
    assert.equal(estadoDe(true, false, true, null), C.DESLIGADOS);
  });

  test('o «registado» só nasce da resposta 2xx do servidor ao POST', () => {
    const resposta = metodo(PUSH, 'private static void respostaDoRegisto(');
    assert.match(resposta, /if \(resposta >= 200 && resposta < 300\) \{\n\s+p\.edit\(\)\.putString\(K_MARCA, m\)\.putLong\(K_QUANDO, System\.currentTimeMillis\(\)\)\.apply\(\);\n\s+guardarDiag\(app, D_REGISTADO, null\);/);
    assert.match(resposta, /guardarDiag\(app, resposta == 0 \? D_SEM_REDE : D_SERVIDOR \+ resposta, null\);/, 'outra resposta é uma falha, com o código HTTP');
    // o registado noutro sítio só com a marca de um POST que correu bem (a renovação diária ainda não chegou)
    const sitios = [...semComentarios(PUSH).matchAll(/guardarDiag\([^;]*D_REGISTADO/g)].length;
    assert.equal(sitios, 2, 'a resposta 2xx e a marca ainda válida');
    assert.match(metodo(PUSH, 'static boolean sincronizar('),
      /if \(renovar && agora - p\.getLong\(K_QUANDO, 0\) < RENOVAR_MS\) \{\n\s+if \(!D_REGISTADO\.equals\(p\.getString\(K_DIAG, null\)\)\) guardarDiag\(app, D_REGISTADO, null\);/);
    assert.match(metodo(PUSH, 'private static int pedir('), /return c\.getResponseCode\(\);/);
  });
});

describe('a falha da Google ouve-se e volta a deixar tentar (KAN-527-13)', () => {
  test('o register() e o getId() ouvidos até ao fim, com o ouvinte de falha', () => {
    const pedido = metodo(PUSH, 'private static void pedirRegisto(');
    assert.match(pedido, /FirebaseInstallations\.getInstance\(\)\.getId\(\)\n\s+\.addOnFailureListener\(e -> falhouNaGoogle\(app, D_INSTALACAO_FALHOU, e\)\);/);
    assert.match(pedido, /FirebaseMessaging\.getInstance\(\)\.register\(\)\n\s+\.addOnSuccessListener\(v -> lerIdDoRegisto\(app\)\)\n\s+\.addOnFailureListener\(e -> falhouNaGoogle\(app, D_REGISTO_FALHOU, e\)\);/);
    assert.match(pedido, /registoPedido = true;\n\s+prefs\(app\)\.edit\(\)\.putBoolean\(K_PEDIDO, true\)\.apply\(\);/, 'o pedido fica marcado, para o largar o largar');
    const lido = metodo(PUSH, 'private static void lerIdDoRegisto(');
    assert.match(lido, /\.addOnSuccessListener\(id -> \{\n\s+guardarFid\(app, id\);\n\s+sincronizar\(app\);/);
    assert.equal((semComentarios(PUSH).match(/\.register\(\)/g) || []).length, 1, 'só se pede o registo num sítio');
  });

  test('uma falha deixa pedir outra vez: o «Ativar» logo, sozinho passado um minuto', () => {
    const falha = metodo(PUSH, 'private static void falhouNaGoogle(');
    assert.match(falha, /registoPedido = false;\n\s+falhouEm = System\.currentTimeMillis\(\);/);
    assert.match(falha, /guardarDiag\(app, codigo, mensagemDe\(e\)\);/);
    const s = metodo(PUSH, 'static boolean sincronizar(');
    assert.match(s, /if \(!pedida && falhouEm > 0 && agora - falhouEm < ESPERA_FALHA_MS\) return false;/);
    assert.match(s, /if \(!registoPedido\) pedirRegisto\(app\);/);
    assert.match(metodo(PUSH, 'static void ligar('), /tentativaPedida = true;\n\s+falhouEm = 0;/);
  });

  test('sem o Firebase a arrancar, e no «Ativar» sem sessão na WebView, o diagnóstico di-lo', () => {
    const s = metodo(PUSH, 'static boolean sincronizar(');
    assert.match(s, /if \(!iniciar\(app\)\) \{\n\s+guardarDiag\(app, D_SEM_FIREBASE, null\);/);
    assert.match(s, /if \(pedida && quer\(app\)\) \{[\s\S]*?guardarDiag\(app, D_SEM_SESSAO, null\);/);
  });
});

describe('o diagnóstico nunca leva o FID, os cookies, a chave nem o token (KAN-527-13)', () => {
  const C = constantes();
  // a mesma limpeza que o Push.java:limparMensagem faz, com o padrão e o máximo dele
  const longos = new RegExp(C.LONGOS, 'g');
  const jwt = new RegExp(C.JWT, 'g');
  const classe = new RegExp('^(?:' + C.CLASSE + ')$');
  const max = Number(/static final int MENSAGEM_MAX = (\d+);/.exec(PUSH)[1]);
  const limpar = (t) => { const s = t.replace(/[\x00-\x1f\x7f]+/g, ' ').replace(jwt, '(...)').replace(longos, (x) => (classe.test(x) ? x : '(...)')).trim(); return s.length > max ? s.slice(0, max) : s; };

  test('a limpeza do Java: o padrão e o corte são os que o teste usa', () => {
    const l = metodo(PUSH, 'static String limparMensagem(');
    assert.match(l, /String t = UM_JWT\.matcher\(texto\.replaceAll\("\[\\\\x00-\\\\x1f\\\\x7f\]\+", " "\)\)\.replaceAll\("\(\.\.\.\)"\);\n\s+Matcher m = LONGO\.matcher\(t\);/);
    assert.match(l, /String fica = UMA_CLASSE\.matcher\(m\.group\(\)\)\.matches\(\) \? m\.group\(\) : "\(\.\.\.\)";/);
    assert.match(l, /t = s\.toString\(\)\.trim\(\);/);
    assert.match(PUSH, /private static final Pattern UM_JWT = Pattern\.compile\(JWT\);/);
    assert.match(l, /return t\.length\(\) > MENSAGEM_MAX \? t\.substring\(0, MENSAGEM_MAX\) : t;/);
    assert.match(PUSH, /private static final Pattern LONGO = Pattern\.compile\(LONGOS\);/);
    assert.ok(max > 0 && max <= 200);
  });

  test('um FID, a sessão, a chave da API e um token saem; a mensagem da Google fica', () => {
    const fid = 'c' + 'A1b2C3d4E5f6G7h8I9j0k'.slice(0, 21);
    const sessao = 'ab'.repeat(32);
    const chave = 'AIza' + 'Sy0123456789abcdefghijklmnopqrstuv';
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJh';
    const casos = [
      'FirebaseInstallationsException: Firebase Installations Service is unavailable. FID ' + fid,
      'IOException: gi_session=' + sessao + '; gi_passe=' + sessao,
      'API key not valid. Please pass a valid API key. key=' + chave,
      'Bearer ' + jwt + '\nlinha dois\tcom tab',
    ];
    for (const c of casos) {
      const s = limpar(c);
      for (const segredo of [fid, sessao, chave, 'eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxIn0']) assert.ok(!s.includes(segredo), s);
      assert.doesNotMatch(s, /[\x00-\x1f]/);
      assert.ok(s.length <= max);
    }
    assert.equal(limpar('ExecutionException: API key not valid. Please pass a valid API key.'),
      'ExecutionException: API key not valid. Please pass a valid API key.', 'a mensagem que ajuda fica');
    assert.equal(limpar('FirebaseInstallationsException: Firebase Installations Service is unavailable.'),
      'FirebaseInstallationsException: Firebase Installations Service is unavailable.', 'o nome da classe fica, mesmo comprido');
    assert.equal(limpar('x ' + 'dBCefgHIJklmNOPqrsTUVw' + ' y'), 'x (...) y', 'um FID só de letras, sem a forma de um nome de classe, sai');
    assert.equal(limpar('Requests from this Android client application pt.gestorimobiliario.app.dev are blocked.'),
      'Requests from this Android client application pt.gestorimobiliario.app.dev are blocked.', 'o pacote fica (não é um segredo)');
  });

  test('só códigos fixos e a mensagem da exceção entram no diagnóstico; a ponte limpa outra vez', () => {
    const fonte = semComentarios(PUSH);
    const chamadas = [...fonte.matchAll(/guardarDiag\(([^;]*)\);/g)].map((m) => m[1]);
    assert.ok(chamadas.length >= 6, 'os passos todos');
    for (const a of chamadas) {
      assert.doesNotMatch(a, /\bfid\b|cookies|sessao|comSessao|FIREBASE_|getString\(K_FID/, a);
    }
    // a mensagem limpa-se antes de ser guardada, e outra vez à saída pela ponte
    assert.match(metodo(PUSH, 'static void guardarDiag('), /String m = limparMensagem\(mensagem\);[\s\S]*putString\(K_DIAG_MSG, m\)/);
    const json = metodo(PUSH, 'static String diagnosticoJson(');
    assert.match(json, /JSONObject\.quote\(codigo == null \? "" : codigo\)/);
    assert.match(json, /JSONObject\.quote\(limparMensagem\(mensagem\)\)/);
    const diag = metodo(PUSH, 'static String diagnostico(');
    assert.match(diag, /return diagnosticoJson\(p\.getString\(K_DIAG, ""\), p\.getString\(K_DIAG_MSG, ""\)\);/);
    assert.doesNotMatch(diag, /K_FID|K_MARCA|cookies/);
    // a mensagem da falha vem da exceção (a classe e a mensagem, e as da causa), nunca do pedido
    const de = metodo(PUSH, 'static String mensagemDe(');
    assert.doesNotMatch(de, /K_|cookies|BuildConfig/);
  });

  test('a ponte nova só devolve o diagnóstico, e a MainActivity nem vê o identificador', () => {
    const ponte = MAIN.slice(MAIN.indexOf('private final class Bridge'));
    assert.match(metodo(ponte, 'public String avisosDiagnostico('), /\{\n\s+return Push\.diagnostico\(MainActivity\.this\);\n\s+\}/);
    assert.doesNotMatch(MAIN, /fid|installationId/i);
    assert.doesNotMatch(semComentarios(PUSH + SERVICO), /\bLog\.|System\.(out|err)|printStackTrace|Toast/);
  });
});

describe('o «Ativar» depois do «Desligar» volta a registar (KAN-527-13)', () => {
  test('o largar espera pelo unregister e pelo delete da Google, um depois do outro', () => {
    const largar = metodo(PUSH, 'static void largar(');
    assert.match(largar, /aLargar\+\+;\n\s+FILA\.execute\(\(\) -> \{/);
    const u = largar.indexOf('esperar(() -> FirebaseMessaging.getInstance().unregister());');
    const d = largar.indexOf('esperar(() -> FirebaseInstallations.getInstance().delete());');
    assert.ok(u > 0 && d > u, 'o unregister e depois o delete, cada um esperado');
    assert.match(metodo(PUSH, 'private static void esperar('), /Tasks\.await\(pedido\.call\(\), LARGAR_MAX_S, TimeUnit\.SECONDS\);/);
  });

  test('enquanto larga, o registo espera; no fim, com o sim de novo, sincroniza outra vez', () => {
    const largar = metodo(PUSH, 'static void largar(');
    assert.match(largar, /\} finally \{\n\s+PRINCIPAL\.post\(\(\) -> \{\n\s+aLargar--;\n\s+if \(aLargar == 0 && quer\(app\)\) sincronizar\(app\);/);
    const s = metodo(PUSH, 'static boolean sincronizar(');
    const espera = s.indexOf('if (aLargar > 0) {');
    assert.ok(espera > 0 && espera < s.indexOf('if (!registoPedido) pedirRegisto(app);'), 'o registo depois de o largar acabar');
    assert.match(s, /if \(aLargar > 0\) \{[\s\S]*?guardarPasso\(app, D_A_LARGAR\);\n\s+return true;/);
  });

  test('o largar larga também um registo pedido cujo FID ainda não chegou, e deixa pedir outra vez', () => {
    const largar = metodo(PUSH, 'static void largar(');
    assert.match(largar, /registoPedido = false;/);
    assert.match(largar, /if \(fid == null && !p\.contains\(K_MARCA\) && !p\.contains\(K_PEDIDO\)\) return;/);
  });

  test('a resposta de um POST que chega depois do «Desligar» já não conta', () => {
    assert.match(metodo(PUSH, 'private static void respostaDoRegisto('),
      /if \(!quer\(app\) \|\| fid == null \|\| !fid\.equals\(p\.getString\(K_FID, null\)\)\) return;/);
  });

  test('o «Ativar» é o Push.ligar, e o estado muda na página sozinho quando o registo anda', () => {
    assert.match(metodo(MAIN, 'private void avisosLigar('), /Push\.ligar\(this\);/);
    assert.match(MAIN, /private final Runnable avisarPagina = this::avisosNaPagina;/);
    assert.match(MAIN, /Push\.ouvir\(avisarPagina\);/);
    assert.match(metodo(MAIN, 'protected void onDestroy('), /Push\.deixarDeOuvir\(avisarPagina\);/);
    assert.match(metodo(PUSH, 'static void guardarDiag('), /avisar\(\);/);
  });
});
