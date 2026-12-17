// A app Android de dev abre as ligações do /test (https://dev.rendorium.com/t/entrar?…),
// a única porta do dev sem sessão: o flavor dev declara-as num manifesto só
// dele (src/dev/AndroidManifest.xml, que o manifest merger junta à activity de
// main), com autoVerify; a de produção não declara nada novo. A MainActivity
// carrega a ligação no WebView ao abrir (onCreate) e com a app já aberta
// (onNewIntent, por ser singleTask), uma vez só, e só se for https, do HOST
// do flavor e do caminho /t/entrar. O README do Android explica-o.
//
// A outra ligação, no sentido contrário (KAN-512, APK 33.0): quem vai da app
// para o back office abre a app instalada dele (a PWA), e o endereço, que leva
// o bilhete de uso único, só segue para um destino verificado; sem PWA fica
// na WebView, como na 32.0.
//
// Sem SDK Android nesta máquina o Gradle só corre no CI: aqui leem-se os
// ficheiros como quem os vai compilar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const RAIZ = new URL('../', import.meta.url);

// Recebe: p — caminho relativo à raiz do repositório.
// Devolve: o texto do ficheiro, com os fins de linha normalizados para \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

const MANIFESTO_DEV = 'android/app/src/dev/AndroidManifest.xml';
const JAVA = ler('android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java');

/* O Java sem comentários nem literais de texto, para contar chavetas e
   procurar nomes sem tropeçar no que está escrito nos comentários.
   Recebe: src — o texto do ficheiro.
   Devolve: o mesmo texto, com os comentários apagados e cada literal
   ("…" ou '…') trocado por "" ou ''. Uma passagem só, da esquerda para a
   direita: o «//» de "https://" não é um comentário, e o «"» de um
   comentário não abre um literal. */
function soCodigo(src) {
  return src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])'/gm, (m) => (m[0] === '"' ? '""' : m[0] === "'" ? "''" : ''));
}

/* O corpo de um método, da chaveta que abre à que fecha.
   Recebe: src — o Java (já sem comentários); cabeca — regex da assinatura.
   Devolve: o texto entre as chavetas, ou null se a assinatura não existe. */
function corpo(src, cabeca) {
  const m = cabeca.exec(src);
  if (!m) return null;
  let i = src.indexOf('{', m.index + m[0].length - 1), fundo = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') fundo++;
    else if (src[j] === '}' && --fundo === 0) return src.slice(i + 1, j);
  }
  return null;
}

const CODIGO = soCodigo(JAVA);

describe('o manifesto do flavor dev', () => {
  test('existe, e é um manifesto que o merger junta: sem package, só a MainActivity e o intent-filter', () => {
    assert.ok(existsSync(new URL(MANIFESTO_DEV, RAIZ)), MANIFESTO_DEV + ' existe');
    const xml = ler(MANIFESTO_DEV);
    assert.match(xml, /^<\?xml version="1\.0" encoding="utf-8"\?>\n/, 'começa pela declaração');
    assert.match(xml, /<manifest xmlns:android="http:\/\/schemas\.android\.com\/apk\/res\/android"\s*>/, 'o manifest com o namespace do android');
    assert.doesNotMatch(xml, /<manifest[^>]*\bpackage=/, 'sem package: o AGP 8 usa o namespace do build.gradle');
    assert.doesNotMatch(xml, /\btools:/, 'sem regras do merger: o intent-filter junta-se sozinho');
    assert.doesNotMatch(xml, /<uses-permission|<receiver|<service|<provider/, 'nada além da activity');
    assert.equal((xml.match(/<activity\b/g) || []).length, 1, 'uma activity só');
    assert.match(xml, /<application>\s*<activity android:name="\.MainActivity">/, 'a MainActivity de main, dentro do application');
    assert.doesNotMatch(xml, /android:exported|android:launchMode/, 'o exported e o singleTask vêm de main');
    const comentarios = [...xml.matchAll(/<!--([\s\S]*?)-->/g)];
    assert.equal(comentarios.length, (xml.match(/<!--/g) || []).length, 'cada comentário fecha');
    for (const c of comentarios) assert.ok(!c[1].includes('--'), '«--» dentro de um comentário parte o XML');
  });

  test('o intent-filter: VIEW, DEFAULT e BROWSABLE, https://dev.rendorium.com/t/entrar, com autoVerify', () => {
    const xml = ler(MANIFESTO_DEV);
    const filtros = [...xml.matchAll(/<intent-filter\b([^>]*)>([\s\S]*?)<\/intent-filter>/g)];
    assert.equal(filtros.length, 1, 'um intent-filter');
    const [, atributos, dentro] = filtros[0];
    assert.match(atributos, /android:autoVerify="true"/, 'autoVerify, para o Android confirmar no assetlinks.json');
    assert.match(dentro, /<action android:name="android\.intent\.action\.VIEW" \/>/, 'VIEW');
    assert.match(dentro, /<category android:name="android\.intent\.category\.DEFAULT" \/>/, 'DEFAULT');
    assert.match(dentro, /<category android:name="android\.intent\.category\.BROWSABLE" \/>/, 'BROWSABLE: abre-se do browser e do Discord');
    const datas = [...dentro.matchAll(/<data\b([^>]*?)\/>/g)].map((m) => m[1]);
    assert.equal(datas.length, 1, 'um <data> só: com vários, o Android cruza-os todos');
    assert.match(datas[0], /android:scheme="https"/, 'só https');
    assert.match(datas[0], /android:host="dev\.rendorium\.com"/, 'o host do dev');
    assert.match(datas[0], /android:path="\/t\/entrar"/, 'o caminho exato do /test, o mesmo que a MainActivity aceita');
    assert.doesNotMatch(dentro, /android:scheme="http"|android:host="\*/, 'nem http nem hosts com asterisco');
  });

  test('o manifesto de main (o da produção) não declara o /test', () => {
    const main = ler('android/app/src/main/AndroidManifest.xml');
    /* o único VIEW de main é o regresso da entrada com o Google (KAN-189), num
       esquema próprio de cada flavor; tirado ele, não há mais nada */
    /* o <queries> (KAN-512) não é um filtro: diz o que a app vê, não o que abre */
    const semGoogle = main.replace(/<!--(?:(?!-->)[\s\S])*?-->/g, '')
      .replace(/<queries>[\s\S]*?<\/queries>/, '')
      .replace(/<intent-filter>(?:(?!<\/intent-filter>)[\s\S])*\$\{esquemaGoogle\}[\s\S]*?<\/intent-filter>/, '');
    assert.doesNotMatch(semGoogle, /android\.intent\.action\.VIEW|BROWSABLE|autoVerify|t\/entrar|android:scheme/, 'a produção só declara o regresso do Google');
    assert.match(main, /android:name="\.MainActivity"[\s\S]*?android:exported="true"[\s\S]*?android:launchMode="singleTask"/, 'a activity de main continua exported e singleTask');
  });

  test('nenhum outro flavor tem manifesto próprio', () => {
    assert.ok(!existsSync(new URL('android/app/src/producao/AndroidManifest.xml', RAIZ)), 'o producao fica com o de main');
  });
});

describe('a MainActivity abre a ligação', () => {
  test('a decisão é uma função pura: https, o host do flavor, sem utilizador nem porta, e o caminho /t/entrar', () => {
    const f = corpo(CODIGO, /static boolean eLigacaoDoTeste\(Uri u, String host\)\s*\{/g);
    assert.ok(f, 'static boolean eLigacaoDoTeste(Uri u, String host)');
    assert.match(f, /u == null \|\| host == null/, 'nulos dão false');
    assert.match(f, /""\.equals\(u\.getScheme\(\)\)/, 'o esquema comparado com um literal');
    assert.match(JAVA, /"https"\.equals\(u\.getScheme\(\)\)/, 'e o literal é https');
    assert.match(f, /host\.equals\(u\.getHost\(\)\)/, 'host igual (dev.rendorium.com.evil.com não passa)');
    assert.match(f, /u\.getUserInfo\(\) == null/, 'nada de utilizador@ antes do host');
    assert.match(f, /u\.getPort\(\) == -1/, 'sem porta');
    assert.match(f, /CAMINHO_TESTE\.equals\(u\.getPath\(\)\)/, 'o caminho exato');
    assert.match(JAVA, /private static final String CAMINHO_TESTE = "\/t\/entrar";/, 'o caminho é /t/entrar');
    assert.doesNotMatch(f, /\bweb\b|getIntent|this\./, 'pura: não lê a activity');
  });

  test('do intent só conta um ACTION_VIEW que não venha dos recentes, e o URL carregado reescreve-se a partir do HOST', () => {
    const f = corpo(CODIGO, /private static String ligacaoDoIntent\(Intent intent\)\s*\{/g);
    assert.ok(f, 'private static String ligacaoDoIntent(Intent intent)');
    assert.match(f, /Intent\.ACTION_VIEW\.equals\(intent\.getAction\(\)\)/, 'só VIEW');
    assert.match(f, /Intent\.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY/, 'quem volta pelos recentes traz o intent antigo, já gasto');
    assert.match(f, /eLigacaoDoTeste\(u, HOST\)/, 'a decisão com o HOST do flavor');
    assert.match(f, /"" \+ HOST \+ CAMINHO_TESTE/, 'o URL feito do HOST e do caminho, não do texto que chegou');
    assert.match(f, /u\.getEncodedQuery\(\)/, 'com a query tal como veio (a assinatura não pode mudar)');
    assert.doesNotMatch(f, /u\.toString\(\)/, 'nunca o URI que chegou, tal e qual');
  });

  test('no onCreate, a ligação ganha ao estado guardado, mas uma vez só', () => {
    const f = corpo(CODIGO, /protected void onCreate\(Bundle state\)\s*\{/g);
    assert.ok(f, 'o onCreate');
    assert.match(f, /ligacaoAberta = state != null && state\.getBoolean\(KEY_LIGACAO_ABERTA, false\);/, 'lê do estado se a ligação já se abriu');
    assert.match(f, /String ligacao = ligacaoAberta \? null : ligacaoDoIntent\(getIntent\(\)\);/, 'senão, a do intent');
    const ini = f.indexOf('if (ligacao != null)');
    const rest = f.indexOf('web.restoreState(state)');
    assert.ok(ini >= 0 && rest > ini, 'a ligação decide-se antes do restoreState');
    // entre as duas, desde a APK 35.0, a ligação de uma notificação tocada com a app fechada (KAN-527-6)
    assert.match(f.slice(ini), /abrirLigacao\(ligacao\);\s*\}\s*else if \(aviso != null\) \{\s*web\.loadUrl\(aviso\);\s*\}\s*else\s*\{\s*boolean restored = state != null && web\.restoreState\(state\) != null;\s*if \(!restored\) web\.loadUrl\(START_URL\);\s*\}/, 'com ligação, abre-a; sem ela, o de sempre');
    const guardar = corpo(CODIGO, /protected void onSaveInstanceState\(Bundle out\)\s*\{/g);
    assert.match(guardar, /out\.putBoolean\(KEY_LIGACAO_ABERTA, ligacaoAberta\);/, 'e guarda que já a abriu: recriar não a volta a abrir');
  });

  test('com a app aberta (singleTask), a ligação chega ao onNewIntent', () => {
    const f = corpo(CODIGO, /@Override\s+protected void onNewIntent\(Intent intent\)\s*\{/g);
    assert.ok(f, '@Override protected void onNewIntent(Intent intent)');
    assert.match(f, /^\s*super\.onNewIntent\(intent\);\s*setIntent\(intent\);/, 'super e setIntent primeiro');
    assert.match(f, /String ligacao = ligacaoDoIntent\(intent\);/, 'a mesma decisão');
    assert.match(f, /if \(ligacao != null && web != null\) abrirLigacao\(ligacao\);/, 'e só abre se for uma das do /test');
  });

  test('abrir a ligação marca-a como aberta e limpa o histórico depois, para o «voltar» não regressar à sessão de antes', () => {
    const f = corpo(CODIGO, /private void abrirLigacao\(String url\)\s*\{/g);
    assert.ok(f, 'private void abrirLigacao(String url)');
    assert.match(f, /ligacaoAberta = true;/);
    assert.match(f, /limparHistorico = true;/);
    assert.match(f, /web\.loadUrl\(url\);/);
    const fim = corpo(CODIGO, /public void onPageFinished\(WebView v, String url\)\s*\{/g);
    assert.match(fim, /if \(limparHistorico && url != null && !CAMINHO_TESTE\.equals\(Uri\.parse\(url\)\.getPath\(\)\)\) \{\s*v\.clearHistory\(\);\s*limparHistorico = false;\s*\}/, 'limpa no fim da página a seguir à ligação');
  });

  test('o Java continua a compilar à vista: imports, chavetas e nenhum domínio escrito', () => {
    for (const c of ['android.content.Intent', 'android.net.Uri', 'android.os.Bundle']) assert.match(JAVA, new RegExp('^import ' + c.replace(/\./g, '\\.') + ';$', 'm'), 'import ' + c);
    assert.equal((CODIGO.match(/\{/g) || []).length, (CODIGO.match(/\}/g) || []).length, 'as chavetas fecham');
    assert.equal((CODIGO.match(/\(/g) || []).length, (CODIGO.match(/\)/g) || []).length, 'os parênteses fecham');
    assert.doesNotMatch(JAVA, /rendorium\.com/, 'o domínio vem do flavor');
    assert.equal((CODIGO.match(/void onNewIntent\(/g) || []).length, 1, 'um onNewIntent só');
    assert.match(CODIGO, /private static final String KEY_LIGACAO_ABERTA = "";/, 'a chave do estado é uma constante');
    assert.match(CODIGO, /private boolean ligacaoAberta;/);
    assert.match(CODIGO, /private boolean limparHistorico;/);
  });
});

describe('o README do Android', () => {
  test('explica as ligações do /test: o que a APK de dev abre, o autoVerify e o assetlinks, e o Android 10 e o 12+', () => {
    const README = ler('android/README.md');
    const ini = README.search(/^## Ligações do \/test \(só no dev\)$/m);
    assert.ok(ini >= 0, 'a secção «Ligações do /test (só no dev)»');
    const fim = README.indexOf('\n## ', ini + 3);
    const sec = README.slice(ini, fim < 0 ? undefined : fim);
    assert.match(sec, /`https:\/\/dev\.rendorium\.com\/t\/entrar\?…`/, 'as ligações');
    assert.match(sec, /`app\/src\/dev\/AndroidManifest\.xml`/, 'onde vive o intent-filter');
    assert.match(sec, /`android:autoVerify="true"`/, 'o autoVerify');
    assert.match(sec, /`https:\/\/dev\.rendorium\.com\/\.well-known\/assetlinks\.json`/, 'o assetlinks');
    assert.match(sec, /Android 10/, 'o 10');
    assert.match(sec, /Android 12/, 'e o 12+');
    assert.match(sec, /onNewIntent/, 'com a app aberta');
    assert.match(sec, /produção não/i, 'a produção não declara nada');
    assert.doesNotMatch(README, /a app de dev carrega\s+`https:\/\/dev\.rendorium\.com`\)/, 'a frase do topo não diz só que abre o domínio');
  });
});

/* ------------------- a app instalada do back office (KAN-512) ------------------- */

describe('da app para o back office: a app instalada dele primeiro (KAN-512)', () => {
  const sobrepor = () => corpo(CODIGO, /public boolean shouldOverrideUrlLoading\(WebView v, WebResourceRequest req\)\s*\{/g);
  const abrir = () => corpo(CODIGO, /private boolean abrirNaAppDaEquipa\(Uri u\)\s*\{/g);

  test('o host da equipa passa pela app instalada antes de ficar na WebView, e só quando se vem de fora dele', () => {
    const f = sobrepor();
    assert.ok(f, 'o shouldOverrideUrlLoading');
    const entrega = f.search(/if \(req\.isForMainFrame\(\) && eDoBackOffice\(u, HOST_EQUIPA\)\s*&& !HOST_EQUIPA\.equals\(hostDe\(v\.getUrl\(\)\)\)\s*&& abrirNaAppDaEquipa\(u\)\) return true;/);
    assert.ok(entrega > -1, 'a página principal, o host da equipa, vindo de outro host, e a entrega cancela a WebView');
    const fica = f.indexOf('if (HOST.equals(u.getHost()) || HOST_EQUIPA.equals(u.getHost())) return false;');
    assert.ok(fica > entrega, 'sem entrega, o back office fica na WebView, como na 32.0');
    assert.ok(f.indexOf('Intent.ACTION_VIEW') > fica, 'e o resto continua a ir para fora');
  });

  test('a decisão do endereço é pura: https, o host do flavor, sem utilizador nem porta', () => {
    const f = corpo(CODIGO, /static boolean eDoBackOffice\(Uri u, String hostEquipa\)\s*\{/g);
    assert.ok(f, 'static boolean eDoBackOffice(Uri u, String hostEquipa)');
    assert.match(f, /u != null && hostEquipa != null/);
    assert.match(JAVA, /&& "https"\.equals\(u\.getScheme\(\)\)\s*&& hostEquipa\.equals\(u\.getHost\(\)\)/);
    assert.match(f, /u\.getUserInfo\(\) == null/);
    assert.match(f, /u\.getPort\(\) == -1/);
    assert.doesNotMatch(f, /\bweb\b|getIntent|this\./, 'pura');
  });

  test('só no Android 12+, e só com uma app que não é browser a declarar o host; sem ela, nunca se lança nada', () => {
    const f = abrir();
    assert.ok(f, 'private boolean abrirNaAppDaEquipa(Uri u)');
    assert.match(f, /^\s*if \(android\.os\.Build\.VERSION\.SDK_INT < 31\) return registar\(null, null, "", false\);/, 'o Android 10 e o 11 ficam na WebView, antes de tudo');
    const sinal = f.indexOf('if (pwas.isEmpty()) return registar(pm, pwas, "", false);');
    assert.ok(sinal > -1 && sinal < f.indexOf('startActivity('), 'sem PWA, nada se lança e fica na WebView');
    assert.equal((f.match(/startActivity\(/g) || []).length, 2, 'aqui, o 1.º e o 3.º caminhos; o 2.º vive no abrirNaPwaDoSamsung');
    // cada saída devolve o que devolvia na 33.0, passando pelo diagnóstico (que só guarda no dev)
    const saidas = [...f.matchAll(/return ([^;]+);/g)].map((m) => m[1]);
    assert.ok(saidas.length >= 6 && saidas.every((s) => /^registar\(/.test(s)), 'todas as saídas pelo registar: ' + saidas.join(' | '));
    const valores = saidas.map((s) => /, (true|false)\)$/.exec(s));
    assert.ok(valores.every(Boolean), 'cada saída diz se entregou');
  });

  test('o 1.º caminho: o intent sem pacote, que o Android só lança numa app aprovada para o domínio', () => {
    const f = abrir();
    const um = f.slice(0, f.indexOf('String navegador'));
    assert.match(um, /Intent\.FLAG_ACTIVITY_REQUIRE_NON_BROWSER/, 'nunca um browser');
    assert.match(um, /Intent\.FLAG_ACTIVITY_REQUIRE_DEFAULT/, 'nunca a janela de escolher, onde podia estar outra app');
    assert.doesNotMatch(um, /setPackage|setComponent|setClassName/, 'sem pacote: quem escolhe é a aprovação do Android');
    assert.match(um, /catch \(ActivityNotFoundException \| SecurityException \w+\)/, 'sem app aprovada, segue');
  });

  test('o 3.º caminho: só para um browser conhecido com o certificado conferido; nunca para a app que declara o host', () => {
    const f = abrir();
    const dois = f.slice(f.indexOf('String navegador'));
    assert.match(dois, /^String navegador = navegadorDaPwa\(pm, pwas, u\);\s*if \(navegador == null\) return registar\(pm, pwas, "", false\);/, 'sem browser verificado, fica na WebView');
    assert.match(dois, /i\.setPackage\(navegador\);/, 'o pacote fixo do browser');
    assert.match(dois, /catch \(ActivityNotFoundException \| SecurityException \w+\) \{\s*return registar\(pm, pwas, "", false\);\s*\}/, 'se falhar, fica na WebView');
    assert.doesNotMatch(CODIGO, /setPackage\((?!navegador\)|pacote\))/, 'mais nenhum setPackage: nem para a PWA, nem para outra app (o setPackage(pacote) é só o da pergunta, no atividadeDoEndereco)');
    const nav = corpo(CODIGO, /private String navegadorDaPwa\(PackageManager pm, List<String> pwas, Uri u\)\s*\{/g);
    assert.ok(nav, 'navegadorDaPwa');
    const retornos = [...nav.matchAll(/return ([^;]+);/g)].map((m) => m[1]);
    assert.deepEqual(retornos, ['n', 'navegadorVerificado(pm, n) ? n : null', 'null'], 'só devolve um pacote que passou a verificação');
    assert.match(nav, /if \(navegadorVerificado\(pm, n\)\) return n;/);
    const ver = corpo(CODIGO, /private static boolean navegadorVerificado\(PackageManager pm, String pacote\)\s*\{/g);
    assert.match(ver, /pm\.hasSigningCertificate\(pacote, impressao, PackageManager\.CERT_INPUT_SHA256\)/, 'o certificado pelo SHA-256');
    assert.match(ver, /for \(String\[\] nav : NAVEGADORES_CONHECIDOS\)/);
  });

  test('os browsers conhecidos: o Chrome e o Samsung Internet, com a impressão da lista de browsers privilegiados da Google', () => {
    const lista = /NAVEGADORES_CONHECIDOS = \{([\s\S]*?)\n {4}\};/.exec(JAVA);
    assert.ok(lista, 'a tabela');
    const pares = [...lista[1].matchAll(/\{ "([\w.]+)", "([0-9A-F]+)" \}/g)].map((m) => [m[1], m[2]]);
    assert.deepEqual(pares, [
      ['com.android.chrome', 'F0FD6C5B410F25CB25C3B53346C8972FAE30F8EE7411DF910480AD6B2D60DB83'],
      ['com.sec.android.app.sbrowser', '34DF0E7A9F1CF1892E45C056B4973CD81CCF148A4050D11AEA4AC5A65F900A42'],
    ]);
    assert.match(JAVA, /private static final String META_NAVEGADOR_DA_PWA = "org\.chromium\.webapk\.shell_apk\.runtimeHost";/);
  });

  test('as candidatas são as apps com o host no filtro (não os browsers), sem esta APK', () => {
    const f = corpo(CODIGO, /private List<String> pwasDoEndereco\(PackageManager pm, Uri u\)\s*\{/g);
    assert.ok(f, 'pwasDoEndereco');
    assert.match(f, /PackageManager\.MATCH_ALL \| PackageManager\.GET_RESOLVED_FILTER/);
    assert.match(f, /if \(ri\.filter\.countDataAuthorities\(\) == 0\) continue;/, 'um filtro sem host é de um browser');
    assert.match(f, /p\.equals\(getPackageName\(\)\)/, 'nunca a própria APK');
  });

  test('o endereço com o bilhete nunca vai para o registo nem para um aviso', () => {
    for (const nome of ['abrirNaAppDaEquipa', 'pwasDoEndereco', 'navegadorDaPwa', 'abrirNaPwaDoSamsung', 'registar', 'descricaoDaCandidata']) {
      const f = corpo(CODIGO, new RegExp('private \\w+(?:<String>)? ' + nome + '\\([^)]*\\)\\s*\\{', 'g'));
      assert.ok(f, nome);
      assert.doesNotMatch(f, /\bLog\.|Toast|toast\(|System\.(out|err)|evaluateJavascript/, nome);
    }
  });

  test('o manifesto vê a PWA do host da equipa e os dois browsers, e nenhum manifesto declara o host da equipa', () => {
    const main = ler('android/app/src/main/AndroidManifest.xml');
    const q = /<queries>([\s\S]*?)<\/queries>/.exec(main);
    assert.ok(q, 'o <queries>');
    assert.match(q[1], /<package android:name="com\.android\.chrome" \/>/);
    assert.match(q[1], /<package android:name="com\.sec\.android\.app\.sbrowser" \/>/);
    assert.match(q[1], /<action android:name="android\.intent\.action\.VIEW" \/>\s*<category android:name="android\.intent\.category\.BROWSABLE" \/>\s*<data\s+android:scheme="https"\s+android:host="\$\{hostEquipa\}" \/>/);
    assert.ok(main.indexOf('<queries>') < main.indexOf('<application'), 'fora do application');
    for (const m of ['android/app/src/main/AndroidManifest.xml', MANIFESTO_DEV]) {
      const filtros = [...ler(m).matchAll(/<intent-filter\b[\s\S]*?<\/intent-filter>/g)].map((x) => x[0]).join('\n');
      assert.doesNotMatch(filtros, /hostEquipa|equipa/, m + ': a APK nunca se oferece para abrir o back office (o 1.º caminho não volta a ela)');
    }
    const g = ler('android/app/build.gradle');
    const sabores = g.slice(g.indexOf('productFlavors {'));
    for (const [nome, host] of [['producao', 'equipa.rendorium.com'], ['dev', 'equipa-dev.rendorium.com']]) {
      const fl = sabores.slice(sabores.indexOf(nome + ' {'), sabores.indexOf('}', sabores.indexOf(nome + ' {')));
      assert.ok(fl.includes("buildConfigField 'String', 'HOST_EQUIPA', '\"" + host + "\"'"), nome + ': o HOST_EQUIPA');
      assert.ok(fl.includes("hostEquipa: '" + host + "'"), nome + ': o hostEquipa do manifesto é o mesmo host');
    }
  });

  test('a APK sobe para a 34.0 (versionCode 30), a da PWA do Samsung Internet pelo nome (KAN-512-2)', () => {
    const g = ler('android/app/build.gradle');
    const m = /versionCode (\d+)\n\s*versionName "(\d+)\.\d+"/.exec(g);
    assert.ok(m && Number(m[1]) >= 30 && Number(m[2]) >= 34, 'a 34.0 ou uma mais nova');
  });

  test('os imports do que a entrega usa', () => {
    for (const c of ['android.content.pm.ApplicationInfo', 'android.content.pm.PackageManager', 'android.content.pm.ResolveInfo', 'java.util.ArrayList', 'java.util.List']) {
      assert.match(JAVA, new RegExp('^import ' + c.replace(/\./g, '\\.') + ';$', 'm'), 'import ' + c);
    }
  });

  test('o README do Android explica a entrega, os caminhos e o que fica na WebView', () => {
    const README = ler('android/README.md');
    const ini = README.search(/^## O back office: a app instalada dele$/m);
    assert.ok(ini >= 0, 'a secção «O back office: a app instalada dele»');
    const fim = README.indexOf('\n## ', ini + 3);
    const sec = README.slice(ini, fim < 0 ? undefined : fim);
    for (const t of ['FLAG_ACTIVITY_REQUIRE_NON_BROWSER', 'hasSigningCertificate', 'runtimeHost', 'Android 12', 'Abrir ligações suportadas', 'WebView',
      'getInitiatingPackageName', 'setClassName', 'getLaunchIntentForPackage', 'diagnosticoBackOffice', 'Nunca o endereço']) assert.ok(sec.includes(t), t);
  });
});

/* ------------- a PWA que o Samsung Internet instalou (KAN-512-2) ------------- */

describe('a PWA do Samsung Internet abre-se pelo nome, só confirmada pelo Android (KAN-512-2)', () => {
  const abrir = () => corpo(CODIGO, /private boolean abrirNaAppDaEquipa\(Uri u\)\s*\{/g);
  const samsung = () => corpo(CODIGO, /private String abrirNaPwaDoSamsung\(PackageManager pm, List<String> pwas, Uri u\)\s*\{/g);

  test('a ordem: a app aprovada para o domínio, depois a PWA do Samsung Internet, depois o browser dono, depois a WebView', () => {
    const f = abrir();
    const um = f.indexOf('Intent.FLAG_ACTIVITY_REQUIRE_DEFAULT');
    const dois = f.indexOf('String doSamsung = abrirNaPwaDoSamsung(pm, pwas, u);');
    const tres = f.indexOf('String navegador = navegadorDaPwa(pm, pwas, u);');
    assert.ok(um > -1 && dois > um && tres > dois, 'um, dois, três: ' + [um, dois, tres]);
    assert.match(f, /String doSamsung = abrirNaPwaDoSamsung\(pm, pwas, u\);\s*if \(doSamsung != null\) return registar\(pm, pwas, doSamsung, true\);/, 'aberta, não segue para o browser');
    assert.ok(f.indexOf('if (pwas.isEmpty())') < dois, 'só com candidatas, e só depois do Android 12+');
  });

  test('só uma candidata que o Samsung Internet instalou; com o endereço pela atividade dele, senão pelo ícone sem o endereço', () => {
    const f = samsung();
    assert.ok(f, 'private String abrirNaPwaDoSamsung(PackageManager pm, List<String> pwas, Uri u)');
    const confirma = f.indexOf('if (!instaladaPeloSamsungInternet(pm, p)) continue;');
    assert.ok(confirma > -1 && confirma < f.indexOf('startActivity('), 'nunca uma app não confirmada: a confirmação vem antes de qualquer lançamento');
    assert.match(f, /^\s*for \(String p : pwas\) \{\s*if \(!instaladaPeloSamsungInternet\(pm, p\)\) continue;/, 'a primeira coisa de cada volta');
    assert.equal((f.match(/startActivity\(/g) || []).length, 2, 'pela atividade e pelo ícone, e mais nada');
    assert.match(f, /ResolveInfo ri = atividadeDoEndereco\(pm, p, u\);\s*if \(ri != null && ri\.activityInfo\.exported\)/, 'a atividade que declara o endereço, e só se se deixa abrir');
    assert.match(f, /Intent i = new Intent\(Intent\.ACTION_VIEW, u\);\s*i\.addCategory\(Intent\.CATEGORY_BROWSABLE\);\s*i\.setClassName\(p, ri\.activityInfo\.name\);/,
      'o intent explícito leva a ação e a categoria do filtro (o Android 13+ confere-as)');
    assert.doesNotMatch(f, /setPackage|FLAG_ACTIVITY_REQUIRE/, 'pelo nome, sem pedir ao Android que escolha');
    const icone = f.indexOf('pm.getLaunchIntentForPackage(p)');
    assert.ok(icone > f.indexOf('setClassName'), 'o ícone só depois da atividade');
    assert.doesNotMatch(f.slice(icone), /\bu\b/, 'pelo ícone, o endereço não vai');
    assert.match(f, /catch \(ActivityNotFoundException \| SecurityException \w+\)/);
    assert.match(f, /return null;\s*$/, 'sem nenhuma aberta, segue para o browser dono');
  });

  test('confirmada é quem o Android diz que iniciou a instalação: o Samsung Internet, com o certificado conferido', () => {
    const f = corpo(CODIGO, /private static boolean instaladaPeloSamsungInternet\(PackageManager pm, String pacote\)\s*\{/g);
    assert.ok(f, 'instaladaPeloSamsungInternet');
    assert.match(f, /^\s*if \(android\.os\.Build\.VERSION\.SDK_INT < 30 \|\| pacote == null\) return false;/, 'a API 30 primeiro');
    assert.match(f, /return SAMSUNG_INTERNET\.equals\(quemIniciou\(pm, pacote\)\)\s*&& navegadorVerificado\(pm, SAMSUNG_INTERNET\);/);
    const q = corpo(CODIGO, /private static String quemIniciou\(PackageManager pm, String pacote\)\s*\{/g);
    assert.ok(q, 'quemIniciou');
    assert.match(q, /^\s*if \(android\.os\.Build\.VERSION\.SDK_INT < 30\) return null;/);
    assert.match(q, /pm\.getInstallSourceInfo\(pacote\)/);
    assert.match(q, /getInitiatingPackageName\(\)/, 'o iniciador, que nenhuma app muda');
    assert.doesNotMatch(CODIGO, /getInstallingPackageName|getOriginatingPackageName|getInstallerPackageName/, 'nunca o instalador de registo nem o de origem, que se podem mudar ou são declarados');
    assert.match(JAVA, /private static final String SAMSUNG_INTERNET = "com\.sec\.android\.app\.sbrowser";/);
    assert.match(JAVA, /\{ "com\.sec\.android\.app\.sbrowser", "34DF0E7A9F1CF1892E45C056B4973CD81CCF148A4050D11AEA4AC5A65F900A42" \}/, 'o mesmo da tabela dos browsers');
  });

  test('a atividade do endereço é a que o declara com o host, no pacote da candidata', () => {
    const f = corpo(CODIGO, /private static ResolveInfo atividadeDoEndereco\(PackageManager pm, String pacote, Uri u\)\s*\{/g);
    assert.ok(f, 'atividadeDoEndereco');
    assert.match(f, /ver\.setPackage\(pacote\);/);
    assert.match(f, /PackageManager\.MATCH_ALL \| PackageManager\.GET_RESOLVED_FILTER/);
    assert.match(f, /ri\.filter\.countDataAuthorities\(\) > 0/, 'com host no filtro');
  });

  test('o diagnóstico só na APK de dev: a produção não guarda nada e a ponte devolve vazio', () => {
    const r = corpo(CODIGO, /private boolean registar\(PackageManager pm, List<String> pwas, String oQueFiz, boolean entregue\)\s*\{/g);
    assert.ok(r, 'registar');
    assert.match(r, /^\s*if \(!BuildConfig\.INSPECIONAVEL\) return entregue;/, 'na de produção, nem se descreve nada');
    assert.match(r, /descritas\.size\(\) == 3/, 'no máximo três candidatas');
    assert.match(r, /return entregue;\s*$/, 'devolve o que o caminho decidiu');
    const ponte = corpo(CODIGO, /public String diagnosticoBackOffice\(\)\s*\{/g);
    assert.ok(ponte, 'a ponte diagnosticoBackOffice');
    assert.match(ponte, /^\s*return BuildConfig\.INSPECIONAVEL \? diagnosticoEquipa : "";\s*$/);
    assert.match(JAVA, /@JavascriptInterface\n\s*public String diagnosticoBackOffice\(\)/);
    const g = ler('android/app/build.gradle');
    const sabores = g.slice(g.indexOf('productFlavors {'));
    const producao = sabores.slice(sabores.indexOf('producao {'), sabores.indexOf('dev {'));
    assert.ok(producao.includes("buildConfigField 'boolean', 'INSPECIONAVEL', 'false'"), 'a produção não é inspecionável');
  });

  test('o diagnóstico nunca leva o endereço: só o host, as candidatas e o que se fez; e não nomeia as outras apps', () => {
    for (const nome of ['registar', 'descricaoDaCandidata']) {
      const f = corpo(CODIGO, new RegExp('private \\w+ ' + nome + '\\(([^)]*)\\)\\s*\\{', 'g'));
      assert.ok(f, nome);
      assert.doesNotMatch(f, /\bu\b|getQuery|getPath|toString\(\)\)?\s*\+/, nome + ': sem o endereço');
    }
    assert.doesNotMatch(JAVA, /private \w+ (?:registar|descricaoDaCandidata)\([^)]*Uri/, 'nem o recebem');
    const d = corpo(CODIGO, /private String descricaoDaCandidata\(PackageManager pm, String pacote\)\s*\{/g);
    assert.match(d, /Uri\.parse\("" \+ HOST_EQUIPA \+ ""\)/, 'o endereço da pergunta é o do alcance, feito do host');
    assert.match(JAVA, /Uri\.parse\("https:\/\/" \+ HOST_EQUIPA \+ "\/equipa"\)/);
    const n = corpo(CODIGO, /static String nomeDoInstalador\(String pacote\)\s*\{/g);
    assert.ok(n, 'nomeDoInstalador');
    assert.match(JAVA, /return "outra app";/, 'um instalador que não é do sistema fica sem nome');
    assert.match(JAVA, /pacote\.startsWith\("com\.android\."\) \|\| pacote\.startsWith\("com\.google\.android\."\)\s*\|\| pacote\.startsWith\("com\.samsung\."\) \|\| pacote\.startsWith\("com\.sec\."\)\) return pacote;/);
    const l = corpo(CODIGO, /static String linhaDoDiagnostico\(String host, int quantas, List<String> descritas, String oQueFiz\)\s*\{/g);
    assert.ok(l, 'linhaDoDiagnostico');
    assert.doesNotMatch(l, /\bweb\b|getIntent|this\.|getPackageManager/, 'pura');
  });

  test('o manifesto vê só mais a Galaxy Store, sem QUERY_ALL_PACKAGES nem permissões novas', () => {
    const main = ler('android/app/src/main/AndroidManifest.xml').replace(/<!--(?:(?!-->)[\s\S])*?-->/g, '');
    const q = /<queries>([\s\S]*?)<\/queries>/.exec(main)[1];
    const pacotes = [...q.matchAll(/<package android:name="([\w.]+)" \/>/g)].map((m) => m[1]);
    assert.deepEqual(pacotes, ['com.android.chrome', 'com.sec.android.app.sbrowser', 'com.sec.android.app.samsungapps']);
    assert.equal((q.match(/<intent>/g) || []).length, 1, 'a única pergunta por intent continua a do host da equipa');
    assert.doesNotMatch(main, /QUERY_ALL_PACKAGES|REQUEST_INSTALL_PACKAGES/);
    const permissoes = [...main.matchAll(/<uses-permission android:name="([\w.]+)" \/>/g)].map((m) => m[1]);
    assert.deepEqual(permissoes, ['android.permission.INTERNET', 'android.permission.POST_NOTIFICATIONS', 'android.permission.RECEIVE_BOOT_COMPLETED']);
  });

  test('os imports do que a confirmação e o diagnóstico usam', () => {
    for (const c of ['android.content.pm.InstallSourceInfo', 'android.content.pm.Signature', 'java.security.MessageDigest', 'java.security.NoSuchAlgorithmException']) {
      assert.match(JAVA, new RegExp('^import ' + c.replace(/\./g, '\\.') + ';$', 'm'), 'import ' + c);
    }
  });
});
