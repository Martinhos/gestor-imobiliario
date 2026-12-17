// Os avisos no telemóvel, do lado da APK (KAN-527-6, APK 35.0): o Firebase
// Cloud Messaging com a versão fixa e sem o google-services, o FirebaseApp só
// com os valores do flavor e com o sim da pessoa, o registo só com o sim, a
// sessão e as notificações ligadas, e largado (no servidor, no FCM e na
// Google) sem eles; a mensagem só se mostra com a sessão que registou o
// aparelho; o serviço que não se exporta, o canal próprio com o ícone da app
// e nada no ecrã bloqueado; a ligação só do host do flavor e só pelo bilhete
// da notificação; a ponte da página só com o estado; e o FID (o
// identificador do aparelho) fora do registo, da consola, dos Toasts e da
// página: vai para o servidor pelo nativo.
//
// Sem SDK Android nesta máquina o Gradle só corre no CI: leem-se os ficheiros
// como quem os vai compilar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { FID_RE } from '../worker/src/lib/push.js';

const RAIZ = new URL('../', import.meta.url);

// Recebe: p — caminho relativo à raiz do repositório.
// Devolve: o texto do ficheiro, com os fins de linha normalizados para \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const PASTA = 'android/app/src/main/java/pt/gestorimobiliario/app/';
const GRADLE = ler('android/app/build.gradle');
const MANIFESTO = ler('android/app/src/main/AndroidManifest.xml');
const PUSH = ler(PASTA + 'Push.java');
const SERVICO = ler(PASTA + 'PushServico.java');
const ARRANQUE = ler(PASTA + 'RendoriumApp.java');
const MAIN = ler(PASTA + 'MainActivity.java');
const DEPLOY = ler('.github/workflows/deploy.yml');

// Recebe: f — o texto de um ficheiro Java ou Gradle.
// Devolve: o texto sem os comentários (/* … */ e // até ao fim da linha).
const semComentarios = (f) => f.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"])\/\/.*$/gm, '$1');

// Recebe: nome — o flavor ('producao' ou 'dev').
// Devolve: o texto do bloco dele dentro do productFlavors.
function flavor(nome) {
  const ini = GRADLE.indexOf('productFlavors {');
  const m = new RegExp('\\n {8}' + nome + ' \\{\\n([\\s\\S]*?)\\n {8}\\}').exec(GRADLE.slice(ini));
  assert.ok(m, 'o flavor ' + nome + ' existe');
  return m[1];
}

// Recebe: fonte — o texto Java; ini — o começo do método (ex.: 'static String enderecoDaLigacao(').
// Devolve: o método, até à chaveta que o fecha.
function metodo(fonte, ini) {
  const i = fonte.indexOf(ini);
  assert.ok(i > 0, 'há o ' + ini);
  let n = 0, j = fonte.indexOf('{', i);
  for (; j < fonte.length; j++) { if (fonte[j] === '{') n++; else if (fonte[j] === '}' && --n === 0) break; }
  return fonte.slice(i, j + 1);
}

describe('a APK 35.0 e o Firebase Cloud Messaging', () => {
  test('o firebase-messaging com a versão fixa, a única dependência nova, sem o google-services', () => {
    assert.match(GRADLE, /implementation 'com\.google\.firebase:firebase-messaging:\d+\.\d+\.\d+'\n/);
    assert.doesNotMatch(semComentarios(GRADLE), /firebase-bom|platform\(|google-services|com\.google\.gms/);
    assert.doesNotMatch(semComentarios(ler('android/build.gradle')), /google-services|com\.google\.gms/);
    assert.ok(!existsSync(new URL('android/app/google-services.json', RAIZ)), 'nenhum google-services.json no repositório');
    const deps = GRADLE.slice(GRADLE.indexOf('\ndependencies {')).match(/^\s*implementation '[^']+'/gm);
    assert.equal(deps.length, 4, 'as três de antes e o firebase-messaging');
  });

  test('a versão sobe para a 36.0 (versionCode 32), a do diagnóstico das notificações (KAN-527-13)', () => {
    assert.match(GRADLE, /versionCode 32\n\s*versionName "36\.0"/);
  });

  test('os valores do Firebase vêm do ambiente, conferidos pela forma, e cada flavor tem a sua app', () => {
    for (const v of ['FIREBASE_PROJECT_ID', 'FIREBASE_SENDER_ID', 'FIREBASE_API_KEY', 'FIREBASE_APP_ID', 'FIREBASE_APP_ID_DEV']) {
      assert.match(GRADLE, new RegExp("valorDoFirebase\\('" + v + "', /"), v + ' lido e conferido');
      assert.match(DEPLOY, new RegExp(v + ': \\$\\{\\{ vars\\.' + v + ' \\|\\| secrets\\.' + v + ' \\}\\}'), v + ' passado pelo deploy, das variáveis ou, sem elas, dos segredos');
    }
    assert.match(GRADLE, /return \(v ==~ forma\) \? v : ''/, 'sem a forma certa, fica vazio');
    assert.match(flavor('producao'), /buildConfigField 'String', 'FIREBASE_APP_ID', "\\"\$\{firebaseAppProducao\}\\""/);
    assert.match(flavor('dev'), /buildConfigField 'String', 'FIREBASE_APP_ID', "\\"\$\{firebaseAppDev\}\\""/);
    assert.doesNotMatch(DEPLOY, /\$\{\{ secrets\.FIREBASE_\w+ \}\}/, 'nunca só dos segredos: a variável ganha');
  });

  test('a conta de serviço do servidor é um segredo do GitHub, publicado com os outros nos dois workers', () => {
    const ini = DEPLOY.indexOf('name: Juntar os segredos');
    assert.ok(ini > 0, 'o passo dos segredos');
    // até à linha seguinte com seis espaços ou menos (o passo seguinte, ou o comentário dele)
    const fim = /\n {0,6}\S/g;
    fim.lastIndex = ini;
    const passo = DEPLOY.slice(ini, fim.exec(DEPLOY).index);
    assert.match(passo, /\n {10}FCM_CONTA_DE_SERVICO: \$\{\{ secrets\.FCM_CONTA_DE_SERVICO \}\}\n/, 'no ambiente do passo, dos segredos');
    // e o _DEV, que o put prefere no dev: o worker de dev fica com uma chave sua
    assert.match(passo, /\n {10}FCM_CONTA_DE_SERVICO_DEV: \$\{\{ secrets\.FCM_CONTA_DE_SERVICO_DEV \}\}\n/, 'o _DEV no ambiente do passo');
    assert.match(passo, /eval "alt=\\"\\\$\{\$\{nome\}_DEV:-\}\\""/, 'o put lê o _DEV no dev');
    // fora do «if IS_PROD»: o put dá-o à produção e ao dev (e um FCM_CONTA_DE_SERVICO_DEV, se um dia houver, ganha no dev)
    assert.match(passo, /\n {10}put RESEND_API_KEY "\$RESEND_API_KEY"\n {10}put FCM_CONTA_DE_SERVICO "\$FCM_CONTA_DE_SERVICO"\n/, 'publicado nos dois ambientes');
    assert.doesNotMatch(DEPLOY, /vars\.FCM_CONTA_DE_SERVICO/, 'nunca como variável');
  });

  test('um valor colado com aspas, a vírgula do fim ou espaços chega limpo; o que não tem a forma fica vazio', () => {
    // o padrão e as formas tal como estão no build.gradle (cadeia Groovy entre plicas: \\ é \ e \' é ')
    const p = /^def SEM_ASPAS_DO_FIREBASE = '((?:[^'\\]|\\.)*)'$/m.exec(GRADLE);
    assert.ok(p, 'o padrão das aspas no build.gradle');
    const semAspas = new RegExp(p[1].replace(/\\(.)/g, '$1'));
    assert.match(GRADLE, /def v = bruto\.replaceFirst\(SEM_ASPAS_DO_FIREBASE, '\$2'\)\.trim\(\)/, 'o valor limpo é o que se confere');
    const formas = Object.fromEntries([...GRADLE.matchAll(/valorDoFirebase\('(FIREBASE_[A-Z_]+)', \/([^/]+)\/\)/g)].map((m) => [m[1], new RegExp('^(?:' + m[2] + ')$')]));
    assert.equal(Object.keys(formas).length, 5, 'as cinco formas');
    // o mesmo que o Gradle faz: trim, replaceFirst do padrão por $2, trim, e a forma inteira
    const limpar = (bruto, nome) => { const v = bruto.trim().replace(semAspas, '$2').trim(); return formas[nome].test(v) ? v : ''; };
    // valores com a forma certa, gerados aqui (nenhum é de um projeto a sério)
    const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
    const az = (n) => Array.from({ length: n }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'[Math.floor(Math.random() * 64)]).join('');
    const numero = String(100000000 + Math.floor(Math.random() * 1e9));
    const bons = {
      FIREBASE_PROJECT_ID: 'prova-' + hex(6), FIREBASE_SENDER_ID: numero, FIREBASE_API_KEY: 'AIza' + az(35),
      FIREBASE_APP_ID: '1:' + numero + ':android:' + hex(22), FIREBASE_APP_ID_DEV: '1:' + numero + ':android:' + hex(22),
    };
    for (const [nome, v] of Object.entries(bons)) {
      for (const colado of [v, '  ' + v + '\t', '"' + v + '"', ' "' + v + '" ', "'" + v + "'", '"' + v + '",', '  " ' + v + ' "\n']) {
        assert.equal(limpar(colado, nome), v, nome + ': ' + JSON.stringify(colado.replace(v, '<valor>')));
      }
      for (const estragado of ['"' + v, v + '"', '"' + v + "'", '""' + v + '""', '"' + v + '"x']) {
        assert.equal(limpar(estragado, nome), '', nome + ' estragado: ' + JSON.stringify(estragado.replace(v, '<valor>')));
      }
    }
    assert.equal(limpar('', 'FIREBASE_API_KEY'), '', 'em falta fica vazio');
  });

  test('o Firebase só se inicializa com os quatro valores, à mão, e no arranque só com o sim (ou um registo por largar)', () => {
    const iniciar = metodo(PUSH, 'static boolean iniciar(');
    assert.match(iniciar, /if \(!configurado\(\)\) return false;/);
    assert.match(iniciar, /FirebaseApp\.initializeApp\(ctx, new FirebaseOptions\.Builder\(\)/);
    for (const s of ['setApplicationId(BuildConfig.FIREBASE_APP_ID)', 'setApiKey(BuildConfig.FIREBASE_API_KEY)', 'setProjectId(BuildConfig.FIREBASE_PROJECT_ID)', 'setGcmSenderId(BuildConfig.FIREBASE_SENDER_ID)']) assert.ok(iniciar.includes(s), s);
    assert.match(ARRANQUE, /public class RendoriumApp extends Application[\s\S]*Push\.iniciarNoArranque\(this\);/);
    assert.doesNotMatch(semComentarios(ARRANQUE), /Push\.iniciar\(/, 'nunca sem condição');
    assert.match(metodo(PUSH, 'static void iniciarNoArranque('), /if \(quer\(ctx\) \|\| p\.getString\(K_FID, null\) != null \|\| p\.contains\(K_PEDIDO\)\) iniciar\(/);
    assert.match(MANIFESTO, /<application\n\s+android:name="\.RendoriumApp"/);
  });

  test('o manifesto: o serviço não se exporta, o registo é pelo FID e só a pedido, nenhuma permissão nova, e o AD_ID fora', () => {
    assert.match(MANIFESTO, /<service\n\s+android:name="\.PushServico"\n\s+android:exported="false">\n\s+<intent-filter>\n\s+<action android:name="com\.google\.firebase\.MESSAGING_EVENT" \/>/);
    assert.match(MANIFESTO, /android:name="firebase_messaging_installation_id_enabled"\n\s+android:value="true"/);
    assert.match(MANIFESTO, /android:name="firebase_messaging_auto_init_enabled"\n\s+android:value="false"/);
    assert.match(MANIFESTO, /android:name="com\.google\.firebase\.messaging\.default_notification_channel_id"\n\s+android:value="avisos"/);
    const perms = [...MANIFESTO.matchAll(/<uses-permission android:name="([^"]+)"( tools:node="remove")? \/>/g)];
    assert.deepEqual(perms.filter((m) => !m[2]).map((m) => m[1]).sort(),
      ['android.permission.INTERNET', 'android.permission.POST_NOTIFICATIONS', 'android.permission.RECEIVE_BOOT_COMPLETED']);
    // o identificador de publicidade sai do manifesto final, venha de que biblioteca vier
    assert.deepEqual(perms.filter((m) => m[2]).map((m) => m[1]), ['com.google.android.gms.permission.AD_ID']);
    assert.match(MANIFESTO, /^<manifest xmlns:android="http:\/\/schemas\.android\.com\/apk\/res\/android"\n\s+xmlns:tools="http:\/\/schemas\.android\.com\/tools">/m);
    assert.match(SERVICO, /public class PushServico extends FirebaseMessagingService/);
    assert.match(SERVICO, /public void onRegistered\(String installationId\)/);
    assert.doesNotMatch(SERVICO + PUSH, /onNewToken|getToken\(|deleteToken\(/, 'nada do token descontinuado');
  });

  test('o canal próprio, geral, com o ícone da app; no ecrã bloqueado só «Rendorium» e «Tens um aviso novo»', () => {
    assert.match(PUSH, /static final String CANAL = "avisos";/);
    assert.match(metodo(PUSH, 'static void garantirCanal('), /new NotificationChannel\(CANAL, "Avisos da conta", NotificationManager\.IMPORTANCE_HIGH\)/);
    const mostrar = metodo(PUSH, 'static void mostrar(');
    assert.match(mostrar, /new Notification\.Builder\(ctx, CANAL\)/);
    assert.match(mostrar, /setSmallIcon\(R\.drawable\.ic_aviso\)/);
    assert.match(mostrar, /setColor\(ctx\.getColor\(R\.color\.ic_launcher_background\)\)/);
    assert.match(mostrar, /PendingIntent\.FLAG_IMMUTABLE/);
    assert.match(mostrar, /\.setVisibility\(Notification\.VISIBILITY_PRIVATE\)\n\s+\.setPublicVersion\(publica\)/);
    assert.match(mostrar, /Notification publica = new Notification\.Builder\(ctx, CANAL\)[\s\S]*?\.setContentTitle\("Rendorium"\)\n\s+\.setContentText\("Tens um aviso novo"\)\n\s+\.build\(\);/);
    const icone = ler('android/app/src/main/res/drawable/ic_aviso.xml');
    const casa = ler('android/app/src/main/res/drawable/ic_launcher_foreground.xml');
    for (const d of casa.match(/android:pathData="[^"]+"/g)) assert.ok(icone.includes(d), 'a mesma casa do ícone da app: ' + d);
  });

  test('a ligação só abre no host do flavor, e só pelo bilhete de uso único que a notificação leva', () => {
    const e = metodo(PUSH, 'static String enderecoDaLigacao(');
    assert.match(e, /String inicio = "https:\/\/" \+ host \+ "\/";/);
    assert.match(e, /l\.indexOf\('\\\\'\) >= 0\) return inicio;/, 'barra invertida');
    assert.match(e, /if \(l\.startsWith\("\/\/"\)\) return inicio;/, 'sem //outro');
    assert.match(e, /if \(!"https"\.equals\(u\.getScheme\(\)\) \|\| !host\.equals\(u\.getHost\(\)\)\n\s+\|\| u\.getRawUserInfo\(\) != null \|\| u\.getPort\(\) != -1\) return inicio;/);
    const mostrar = metodo(PUSH, 'static void mostrar(');
    assert.match(mostrar, /String alvo = enderecoDaLigacao\(ligacao, BuildConfig\.HOST\);/);
    // a notificação guarda o alvo na app e só põe no intent o bilhete aleatório
    assert.match(mostrar, /String bilhete = UUID\.randomUUID\(\)\.toString\(\);\n\s+prefs\(ctx\)\.edit\(\)\.putString\(K_BILHETE \+ nid, bilhete \+ "\|" \+ alvo\)\.apply\(\);/);
    assert.match(mostrar, /abrir\.putExtra\(EXTRA_BILHETE, bilhete\);\n\s+abrir\.putExtra\(EXTRA_NID, nid\);/);
    assert.doesNotMatch(semComentarios(PUSH), /EXTRA_LIGACAO|putExtra\([^)]*alvo/, 'a ligação nunca vai no intent');
    const doIntent = metodo(PUSH, 'static String ligacaoDoIntent(');
    assert.match(doIntent, /static String ligacaoDoIntent\(Context ctx, Intent intent, String host\)/);
    assert.match(doIntent, /!ACAO_ABRIR\.equals\(intent\.getAction\(\)\)/);
    assert.match(doIntent, /FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY/);
    assert.match(doIntent, /if \(bilhete == null\) return null;/, 'sem bilhete, abre como antes');
    assert.match(doIntent, /p\.edit\(\)\.remove\(chave\)\.apply\(\);\n\s+return alvoDoBilhete\(guardado, bilhete, host\);/, 'o bilhete gasta-se');
    const alvo = metodo(PUSH, 'static String alvoDoBilhete(');
    assert.match(alvo, /if \(!MessageDigest\.isEqual\(a, b\)\) return null;/, 'comparado em tempo constante');
    assert.match(alvo, /return enderecoDaLigacao\(guardado\.substring\(i \+ 1\), host\);/, 'e o alvo conferido outra vez');
    assert.match(MAIN, /String aviso = state == null \? Push\.ligacaoDoIntent\(this, getIntent\(\), HOST\) : null;/);
    assert.match(MAIN, /String aviso = Push\.ligacaoDoIntent\(this, intent, HOST\);\n\s+if \(aviso != null && web != null\) web\.loadUrl\(aviso\);/);
  });

  test('o FID: a mesma forma no servidor e na APK, e nunca no registo, na consola, num Toast ou na página', () => {
    const java = /Pattern\.compile\("([^"]+)"\);/.exec(PUSH.slice(PUSH.indexOf('Pattern FID')))[1];
    assert.equal('^' + java + '$', FID_RE.source);
    for (const [nome, f] of [['Push', PUSH], ['PushServico', SERVICO], ['RendoriumApp', ARRANQUE]]) {
      assert.doesNotMatch(semComentarios(f), /\bLog\.|System\.(out|err)|printStackTrace|Toast|evaluateJavascript|@JavascriptInterface/, nome);
    }
    assert.doesNotMatch(MAIN, /fid|installationId/i, 'a MainActivity nem o vê');
    // vai para o servidor pelo nativo, com os cookies da WebView, sem seguir redirecionamentos
    const pedir = metodo(PUSH, 'private static int pedir(');
    assert.match(pedir, /new URL\("https:\/\/" \+ BuildConfig\.HOST \+ CAMINHO\)/);
    assert.match(pedir, /setInstanceFollowRedirects\(false\)/);
    assert.match(pedir, /setRequestProperty\("Cookie", cookies\)/);
    assert.match(PUSH, /private static final String CAMINHO = "\/api\/push\/aparelho";/);
  });

  test('o registo só com o sim, a sessão e as notificações ligadas; a autorização só a pede o «Ativar»', () => {
    const s = metodo(PUSH, 'static boolean sincronizar(');
    const reg = s.indexOf('if (!registoPedido) pedirRegisto(app);');
    assert.ok(reg > 0);
    assert.match(metodo(PUSH, 'private static void pedirRegisto('), /FirebaseMessaging\.getInstance\(\)\.register\(\)/);
    assert.ok(s.indexOf('if (sessao == null) {') < reg, 'a sessão antes');
    assert.match(s, /if \(!quer\(app\) \|\| !notificacoesLigadas\(app\)\) \{\n\s+largar\(app, cookies\);\n\s+return false;\n\s+\}/, 'sem o sim ou com as notificações desligadas: larga');
    assert.ok(s.indexOf('if (!quer(app) || !notificacoesLigadas(app))') < reg, 'o sim e as notificações antes do registo');
    assert.ok(s.indexOf('if (!iniciar(app)) {') < reg && s.indexOf('if (!iniciar(app)) {') > s.indexOf('if (!quer(app)'),
      'o Firebase só se inicia depois do sim');
    assert.match(PUSH, /static boolean quer\(Context ctx\) \{\n\s+return "1"\.equals\(prefs\(ctx\)\.getString\(K_QUER, null\)\);/);
    const ligadas = metodo(PUSH, 'static boolean notificacoesLigadas(');
    assert.match(ligadas, /NotificationManagerCompat\.from\(ctx\)\.areNotificationsEnabled\(\)/);
    assert.match(ligadas, /ch\.getImportance\(\) != NotificationManager\.IMPORTANCE_NONE/, 'e o canal dos avisos não desligado');
    // a MainActivity não pede a autorização sozinha para os avisos: só o «Ativar» (avisosLigar)
    const agora = metodo(MAIN, 'private void pushAgora(');
    assert.doesNotMatch(agora, /requestPermissions/);
    const ligar = metodo(MAIN, 'private void avisosLigar(');
    assert.match(ligar, /Push\.ligar\(this\);/);
    assert.match(metodo(PUSH, 'static void ligar('), /escolher\(ctx, true\);/);
    assert.match(ligar, /requestPermissions\(new String\[\]\{android\.Manifest\.permission\.POST_NOTIFICATIONS\}, REQ_AVISOS\);/);
    const resposta = metodo(MAIN, 'public void onRequestPermissionsResult(');
    assert.match(resposta, /if \(req != REQ_AVISOS\) return;\n\s+pushAgora\(\);\n\s+avisosNaPagina\(\);/, 'regista (se ficou ligada) e diz à página');
    assert.equal((semComentarios(MAIN).match(/requestPermissions\(/g) || []).length, 2, 'só a dos lembretes (no arranque, como antes) e a do «Ativar»');
  });

  test('a ponte dos avisos: o estado, a pergunta feita, ligar e desligar, e nunca o identificador', () => {
    const ponte = MAIN.slice(MAIN.indexOf('private final class Bridge'));
    const metodos = [...ponte.matchAll(/@JavascriptInterface\n\s+public (\w+) (avisos\w+)\(\)/g)].map((m) => m[1] + ' ' + m[2]);
    assert.deepEqual(metodos, ['String avisosEstado', 'String avisosDiagnostico', 'boolean avisosPerguntado', 'void avisosLigar', 'void avisosDesligar']);
    assert.match(metodo(ponte, 'public String avisosDiagnostico('), /return Push\.diagnostico\(MainActivity\.this\);/);
    assert.match(metodo(ponte, 'public String avisosEstado('), /return Push\.estado\(MainActivity\.this\);/);
    assert.match(metodo(ponte, 'public void avisosLigar('), /runOnUiThread\(MainActivity\.this::avisosLigar\);/);
    assert.match(metodo(ponte, 'public void avisosDesligar('), /Push\.desligar\(MainActivity\.this\);\n\s+avisosNaPagina\(\);/);
    assert.match(metodo(MAIN, 'private void avisosNaPagina('), /window\.__avisosTelemovel&&window\.__avisosTelemovel\(" \+ JSONObject\.quote\(Push\.estado\(this\)\) \+ "\)"/);
    const estado = metodo(PUSH, 'static String estadoDe(');
    assert.match(estado, /if \(!configurado\) return INDISPONIVEL;\n\s+if \(!quer\) return D_SEM_SESSAO\.equals\(diag\) \? FALHOU : DESLIGADOS;\n\s+if \(!ligadas\) return SEM_PERMISSAO;/);
    for (const [k, v] of [['LIGADOS', 'ligados'], ['A_LIGAR', 'a-ligar'], ['FALHOU', 'falhou'], ['DESLIGADOS', 'desligados'], ['SEM_PERMISSAO', 'sem-permissao'], ['INDISPONIVEL', 'indisponivel']]) {
      assert.match(PUSH, new RegExp('static final String ' + k + ' = "' + v + '";'));
    }
    // a página só lê o estado: a ponte nunca devolve o FID nem a sessão
    assert.doesNotMatch(ponte.slice(0, ponte.indexOf('\n    }\n')), /K_FID|getString\(K_|sessaoDosCookies/);
  });

  test('desligar, sair e as notificações desligadas largam o registo: no servidor, no FCM e na Google', () => {
    const largar = metodo(PUSH, 'static void largar(');
    assert.match(largar, /pedir\("DELETE", comSessao, "\{\\"fid\\":\\"" \+ fid \+ "\\"\}"\)/, 'o DELETE /api/push/aparelho, com a sessão quando ainda há');
    assert.match(largar, /esperar\(\(\) -> FirebaseMessaging\.getInstance\(\)\.unregister\(\)\);/);
    assert.match(largar, /esperar\(\(\) -> FirebaseInstallations\.getInstance\(\)\.delete\(\)\);/, 'a Google apaga o FID');
    assert.match(largar, /p\.edit\(\)\.remove\(K_FID\)\.remove\(K_MARCA\)\.remove\(K_QUANDO\)\.remove\(K_PEDIDO\)\.apply\(\);/);
    assert.match(metodo(PUSH, 'static void desligar('), /escolher\(ctx, false\);[\s\S]*\n\s+largar\(ctx\.getApplicationContext\(\), cookies\(\)\);/);
    const s = metodo(PUSH, 'static boolean sincronizar(');
    // sair: a sessão sumiu; larga, e esquece o sim (a próxima pessoa escolhe por si)
    assert.match(s, /if \(sessao == null\) \{[\s\S]*?\} else if \(p\.contains\(K_QUER\)\) \{[\s\S]*?p\.edit\(\)\.remove\(K_QUER\)\.remove\(K_DIAG\)\.remove\(K_DIAG_MSG\)\.apply\(\);\n\s+\}\n\s+largar\(app, null\);\n\s+return false;\n\s+\}/);
    // na volta à frente (as definições do Android), o estado repinta-se e o registo segue-o
    assert.match(metodo(MAIN, 'protected void onResume('), /pushAgora\(\);\n\s+avisosNaPagina\(\);/);
    assert.match(PUSH, /import com\.google\.firebase\.installations\.FirebaseInstallations;/);
  });

  test('uma mensagem só se mostra com o sim e com a sessão que registou o aparelho; senão larga o registo', () => {
    assert.match(SERVICO, /final String ligacao = d\.get\("ligacao"\), s = d\.get\("s"\);/);
    assert.match(SERVICO, /new Handler\(Looper\.getMainLooper\(\)\)\.post\(\n\s+\(\) -> Push\.receber\(getApplicationContext\(\), tipo, titulo, texto, ligacao, s\)\);/);
    assert.doesNotMatch(semComentarios(SERVICO), /Push\.mostrar\(/, 'nunca direto');
    const receber = metodo(PUSH, 'static void receber(');
    assert.match(receber, /if \(!quer\(app\) \|\| !daSessao\(sessaoDosCookies\(cookies\), s\)\) \{\n\s+largar\(app, cookies\);\n\s+return;\n\s+\}\n\s+mostrar\(/);
    const daSessao = metodo(PUSH, 'static boolean daSessao(');
    assert.match(daSessao, /if \(sessao == null \|\| prefixo == null \|\| !PREFIXO\.matcher\(prefixo\)\.matches\(\)\) return false;\n\s+return sha256hex\(sessao\)\.startsWith\(prefixo\);/);
    assert.match(PUSH, /Pattern PREFIXO = Pattern\.compile\("\[a-f0-9\]\{16\}"\);/, 'os 16 hexadecimais que o servidor manda');
  });
});
