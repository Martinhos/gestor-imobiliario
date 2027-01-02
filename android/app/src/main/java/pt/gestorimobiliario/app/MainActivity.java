package pt.gestorimobiliario.app;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.InstallSourceInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.content.pm.ResolveInfo;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Embrulho nativo da versao web do "Gestor Imobiliario".
 *
 * A app carrega a versao publicada em Cloudflare (multi-utilizador, com
 * sincronizacao e partilha de casas) em vez de uma copia local do HTML:
 * assim esta sempre atualizada sem reinstalar. O service worker da pagina
 * mantem a app a abrir mesmo sem rede; a ponte nativa continua a tratar de
 * guardar/abrir ficheiros, partilhar e lembretes.
 */
public class MainActivity extends Activity {

    // O domínio vem do flavor (buildConfigField em app/build.gradle): o de
    // produção e o de dev carregam cada um o seu, e as duas apps instalam-se
    // lado a lado. As instalações antigas têm o APK antigo com o host antigo
    // — que continua a servir — por isso ninguém parte com a mudança.
    private static final String HOST = BuildConfig.HOST;
    // O back office do mesmo ambiente vive noutro host (KAN-467, APK 32.0):
    // fica também dentro da WebView, como a app; o resto abre fora.
    private static final String HOST_EQUIPA = BuildConfig.HOST_EQUIPA;
    private static final String START_URL = "https://" + HOST + "/";

    // A app instalada do back office (a PWA «Rendorium Equipa», KAN-512, APK
    // 33.0): quem vem da app para o back office abre-a, se ela existir. O
    // endereco leva o bilhete de uso unico da sessao de teste, por isso so
    // segue para um destino verificado: o browser dono da PWA, conferido pela
    // impressao SHA-256 do certificado (a lista de browsers privilegiados da
    // Google, gstatic.com/gpm-passkeys-privileged-apps/apps.json), ou a app
    // que o proprio Android aprovou para o dominio. A chave de metadados e a
    // que as WebAPK do Chromium declaram com o pacote do browser que as criou.
    private static final String META_NAVEGADOR_DA_PWA = "org.chromium.webapk.shell_apk.runtimeHost";
    private static final String[][] NAVEGADORES_CONHECIDOS = {
        { "com.android.chrome", "F0FD6C5B410F25CB25C3B53346C8972FAE30F8EE7411DF910480AD6B2D60DB83" },
        { "com.sec.android.app.sbrowser", "34DF0E7A9F1CF1892E45C056B4973CD81CCF148A4050D11AEA4AC5A65F900A42" },
    };
    // A PWA que o Samsung Internet instala (KAN-512-2, APK 34.0) nao recebe
    // ligacoes de outras apps: nem o Android a aprova para o dominio, nem o
    // Samsung Internet lha passa. A APK abre-a pelo nome, mas so depois de
    // confirmar que foi o Samsung Internet (este pacote, com o certificado da
    // tabela acima) que a instalou: o Android guarda quem iniciou cada
    // instalacao, e nenhuma app o muda (InstallSourceInfo).
    private static final String SAMSUNG_INTERNET = "com.sec.android.app.sbrowser";
    // Os instaladores que o diagnostico diz pelo nome; os outros ficam sem nome.
    private static final String[][] INSTALADORES_COM_NOME = {
        { "com.sec.android.app.sbrowser", "Samsung Internet" },
        { "com.android.chrome", "Chrome" },
        { "com.android.vending", "Play Store" },
        { "com.sec.android.app.samsungapps", "Galaxy Store" },
    };

    // As ligações do /test do Discord (https://<HOST>/t/entrar?…) são a única
    // porta do dev sem sessão: abri-las no WebView deixa nele o cookie da conta
    // de teste. Só o flavor dev as declara (src/dev/AndroidManifest.xml); a
    // produção não as declara, e o /t/entrar de lá nem existe.
    private static final String CAMINHO_TESTE = "/t/entrar";
    private static final String KEY_LIGACAO_ABERTA = "ligacaoAberta";

    // A volta da entrada com o Google pelo browser (KAN-189): a pagina
    // /entrar/google devolve a app a frente com <ESQUEMA_GOOGLE>://google?codigo=...
    // O esquema e de cada flavor (buildConfigField e manifestPlaceholders em
    // app/build.gradle), para as duas apps instaladas lado a lado nao
    // disputarem o mesmo endereco.
    private static final String ESQUEMA_GOOGLE = BuildConfig.ESQUEMA_GOOGLE;
    private static final String HOST_DA_VOLTA = "google";
    private static final String CAMINHO_GOOGLE = "/entrar/google";

    // A APK publicada deste flavor, que o cartao da app nas Definicoes
    // descarrega (KAN-193): o deploy copia-a para web/Rendorium.apk.
    private static final String NOME_APK = "Rendorium.apk";
    private static final String CAMINHO_APK = "/" + NOME_APK;

    private static final int REQ_PICK_FORM = 11;   // <input type="file"> da pagina
    private static final int REQ_CREATE_DOC = 12;  // guardar copia (Drive, Ficheiros, ...)
    private static final int REQ_OPEN_DOC = 13;    // abrir copia
    private static final int REQ_COPIA = 14;       // guardar a copia grande, escrita aos pedacos

    private WebView web;
    private ValueCallback<Uri[]> formCallback;
    private byte[] pendingBytes;
    private final CopiaEmPedacos copia = new CopiaEmPedacos();
    private String insetsJs;
    private boolean ligacaoAberta;    // esta activity ja abriu a ligacao do intent com que nasceu
    private boolean limparHistorico;  // a pagina a seguir a ligacao apaga o historico de antes
    private String codigoGoogle;      // o codigo que o browser devolveu, por entregar a pagina
    private int googleNativoPedido;     // o numero da escolha de conta nativa mais recente
    private long googleNativoDesde;     // quando abriu a que esta a andar (0: nenhuma)
    // a ultima ida ao back office, so na APK de dev (KAN-512-2): a pilula le-a
    // pela ponte (diagnosticoBackOffice), e nada sai do telemovel
    private volatile String diagnosticoEquipa = "";

    // Os avisos no telemovel (KAN-527-6, APK 35.0): com o sim da pessoa (a
    // janela da pagina, pela ponte avisosLigar), a app regista o aparelho no
    // servidor quando ha sessao na WebView (Push.sincronizar); sem ele, ou
    // sem sessao, ou com as notificacoes desligadas, larga o registo.
    // Confere-se a pagina carregada, a volta a frente e, um pouco depois, cada
    // pedido a /api/ do host da app: entrar noutra conta nao recarrega a
    // pagina, mas a app pede logo o /api/me e o estado.
    private static final int REQ_AVISOS = 23;
    private static final long PUSH_DEPOIS_MS = 2000;
    private final android.os.Handler principal = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable tarefaPush = this::pushAgora;
    // o registo das notificacoes muda de passo sozinho (a Google, o servidor):
    // a pagina fica a saber pelo avisosNaPagina (KAN-527-13)
    private final Runnable avisarPagina = this::avisosNaPagina;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);

        // os PDF abertos da ultima vez ja nao sao precisos (KAN-578)
        if (state == null) FicheirosProvider.limpar(this);

        // Lembretes dos movimentos recorrentes: canal + autorizacao (Android 13+).
        Reminders.ensureChannel(this);
        // e o canal dos avisos do servidor (KAN-527-6)
        Push.garantirCanal(this);
        Push.ouvir(avisarPagina);
        if (android.os.Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                   != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 21);
        }

        // Na app de dev a WebView deixa-se inspecionar pelo adb (o
        // chrome://inspect, a depuracao sem fios): ha piscares que so o
        // telemovel mostra, e medem-se no proprio aparelho (KAN-245). Tem de
        // ser antes de criar a WebView. A de producao nunca (KAN-247, APK 30.0).
        if (BuildConfig.INSPECIONAVEL) WebView.setWebContentsDebuggingEnabled(true);

        // A WebView vive dentro de uma raiz, e e a raiz que ouve os insets
        // (KAN-192). Um ouvinte posto na propria WebView toma o lugar do
        // tratamento dela: ela deixava de ver o teclado, e uma caixa de texto
        // no fundo ficava por baixo dele.
        web = new WebView(this);
        final FrameLayout raiz = new FrameLayout(this);
        raiz.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(raiz);

        // Desenhamos de bordo a bordo e entregamos as medidas da area segura a
        // propria pagina: o fundo do cabecalho estende-se por baixo da barra de
        // estado, mas o conteudo nunca fica tapado. As barras e o recorte sao
        // da pagina (as --inset-*), e descem a zero ate a WebView, para ela nao
        // os somar outra vez (env(safe-area-inset-*)); devolvem-se a zero e nao
        // consumidos, que um CONSUMED deixa a WebView sem saber das mudancas.
        //
        // O teclado (o inset ime): de bordo a bordo, o adjustResize do
        // manifesto ja nao encolhe a janela, e o teclado so chega como inset.
        // A WebView M139 ou mais recente trata-o sozinha: encolhe a janela
        // visivel, como o Chrome do Android, e a pagina sobe o campo tapado
        // (componentes.js:campoAVistaQuandoAssentar). Numa mais antiga, a raiz
        // encolhe pelo fundo com a altura do teclado, e o fundo da pagina perde
        // a barra de navegacao, que fica por tras dele.
        final boolean webViewTrataTeclado = webViewTrataOTeclado(versaoDaWebView());
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        ViewCompat.setOnApplyWindowInsetsListener(raiz, (v, windowInsets) -> {
            int daPagina = WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout();
            Insets bars = windowInsets.getInsets(daPagina);
            int teclado = webViewTrataTeclado ? 0
                    : windowInsets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            v.setPadding(0, 0, 0, teclado);
            int fundo = Math.max(0, bars.bottom - teclado);
            float d = getResources().getDisplayMetrics().density;
            insetsJs = jsDasMargens(bars.top / d, fundo / d, bars.left / d, bars.right / d);
            runJs(insetsJs);
            WindowInsetsCompat.Builder resto = new WindowInsetsCompat.Builder(windowInsets)
                    .setInsets(daPagina, Insets.NONE);
            if (!webViewTrataTeclado) resto.setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE);
            return resto.build();
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);       // localStorage (cache local + sessao)
        s.setDatabaseEnabled(true);         // IndexedDB (anexos)
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        letraDoSistema();

        // A sessao vive num cookie: persisti-lo evita voltar a pedir login.
        CookieManager.getInstance().setAcceptCookie(true);

        // A pagina tem tema escuro proprio: o WebView entrega-lhe a preferencia
        // do sistema (prefers-color-scheme) em vez de escurecer a forca.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(s, false);
        }

        // Sem WebChromeClient o WebView ignora os dialogos de JS e os <input type="file">.
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (formCallback != null) formCallback.onReceiveValue(null);
                formCallback = cb;
                // Abrimos tudo, excepto quando so se pedem imagens: um CSV do
                // Splitwise chega como application/octet-stream e ficava a
                // cinzento se respeitassemos o atributo accept.
                boolean onlyImages = false;
                int declared = 0;
                String[] accept = params.getAcceptTypes();
                if (accept != null) {
                    boolean all = true;
                    for (String a : accept) {
                        if (a == null || a.trim().isEmpty()) continue;
                        declared++;
                        if (!a.trim().toLowerCase(Locale.US).startsWith("image/")) { all = false; }
                    }
                    onlyImages = declared > 0 && all;
                }
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(onlyImages ? "image/*" : "*/*");
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                try {
                    startActivityForResult(i, REQ_PICK_FORM);
                    return true;
                } catch (Exception e) {
                    formCallback = null;
                    toast("Não foi possível abrir a escolha de ficheiros. Tenta outra vez.");
                    return false;
                }
            }
        });

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                // da app para o back office (o 303 do bilhete incluido): primeiro
                // a app instalada dele (KAN-512); sem ela, fica na WebView
                if (req.isForMainFrame() && eDoBackOffice(u, HOST_EQUIPA)
                        && !HOST_EQUIPA.equals(hostDe(v.getUrl()))
                        && abrirNaAppDaEquipa(u)) return true;
                // a app e o back office do ambiente ficam dentro do site
                if (HOST.equals(u.getHost()) || HOST_EQUIPA.equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException ignored) { }
                return true;
            }

            // Os pedidos da pagina a API da app: o registo do aparelho para as
            // notificacoes vai a seguir, quando a sessao ja mudou (KAN-527-6).
            // So se olha para o endereco; o pedido segue como sempre (null).
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                String caminho = u == null ? null : u.getPath();
                if (u != null && HOST.equals(u.getHost()) && caminho != null
                        && caminho.startsWith("/api/") && !caminho.startsWith("/api/push/")) {
                    principal.removeCallbacks(tarefaPush);
                    principal.postDelayed(tarefaPush, PUSH_DEPOIS_MS);
                }
                return null;
            }

            // As margens chegam a pagina nova logo que ela se ve (antes de
            // acabar de carregar as imagens): numa pagina sem JavaScript, como
            // a montra, o cabecalho nao chega a aparecer debaixo da barra.
            @Override
            public void onPageCommitVisible(WebView v, String url) {
                if (insetsJs != null) v.evaluateJavascript(insetsJs, null);
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                v.evaluateJavascript(DOWNLOAD_SHIM, null);
                if (insetsJs != null) v.evaluateJavascript(insetsJs, null);  // a pagina recarregou
                CookieManager.getInstance().flush();  // sessao sobrevive a fechar a app
                // Depois de uma ligacao do /test, o "voltar" nao regressa as
                // paginas da sessao de antes: o historico comeca na pagina a que
                // a ligacao levou (o /t/entrar redireciona para "/").
                if (limparHistorico && url != null && !CAMINHO_TESTE.equals(Uri.parse(url).getPath())) {
                    v.clearHistory();
                    limparHistorico = false;
                }
                // a app voltou do browser com o codigo enquanto a pagina carregava
                if (codigoGoogle != null) entregarRegresso();
                // a pagina da app carregou: o aparelho das notificacoes em dia (KAN-527-6)
                if (HOST.equals(hostDe(url))) pushAgora();
            }
        });

        web.addJavascriptInterface(new Bridge(), "Android");

        // Rede de seguranca para downloads que escapem ao shim.
        web.setDownloadListener((url, agent, disposition, mime, size) -> {
            if (url.startsWith("blob:")) {
                web.evaluateJavascript(
                        "fetch('" + url + "').then(r=>r.blob()).then(b=>{var f=new FileReader();" +
                        "f.onloadend=function(){Android.saveAs('exportacao',b.type||'',String(f.result).split(',')[1])};" +
                        "f.readAsDataURL(b)})", null);
            }
        });

        // Quem abre uma ligacao do /test quer essa: ganha ao estado guardado e
        // ao inicio. Mas uma vez so: se a activity se recria (o sistema matou o
        // processo, mudou o tema), o intent e o mesmo e a ligacao ja foi gasta.
        ligacaoAberta = state != null && state.getBoolean(KEY_LIGACAO_ABERTA, false);
        // a volta do browser com a app fechada: o codigo espera pela pagina
        // (onPageFinished). So num arranque novo: recriada, a activity traz o
        // intent antigo, com um codigo ja entregue.
        if (state == null) codigoGoogle = codigoDoIntent(getIntent());
        String ligacao = ligacaoAberta ? null : ligacaoDoIntent(getIntent());
        // tocar numa notificacao com a app fechada: abre o que ela leva (KAN-527-6)
        String aviso = state == null ? Push.ligacaoDoIntent(this, getIntent(), HOST) : null;
        if (ligacao != null) {
            abrirLigacao(ligacao);
        } else if (aviso != null) {
            web.loadUrl(aviso);
        } else {
            boolean restored = state != null && web.restoreState(state) != null;
            if (!restored) web.loadUrl(START_URL);
        }
    }

    /**
     * O JavaScript que leva as margens da area segura a pagina, em px CSS:
     * escreve as quatro --inset-* no <html> de qualquer pagina, e chama o
     * window.__setInsets quando a pagina o tem (a app e o back office: a app
     * marca com ele as margens como nativas). As paginas publicas (a montra,
     * os guias, os documentos legais) nao tem JavaScript para receber as
     * margens, e o env(safe-area-inset-*) vale 0 dentro da APK, porque as
     * barras descem a zero ate a WebView: sem isto, o cabecalho delas ficava
     * debaixo da barra de estado (KAN-223, KAN-218). Escrever o estilo do
     * <html> pelo CSSOM nao e estilo em linha para a CSP. Funcao pura.
     */
    static final String INSETS_JS =
            "(function(t,b,l,r){var h=document.documentElement;if(h){var s=h.style;"
            + "s.setProperty('--inset-top',t+'px');s.setProperty('--inset-bottom',b+'px');"
            + "s.setProperty('--inset-left',l+'px');s.setProperty('--inset-right',r+'px')}"
            + "if(window.__setInsets)window.__setInsets(t,b,l,r)})(%.1f,%.1f,%.1f,%.1f)";

    // O INSETS_JS com as quatro margens, com o ponto decimal (Locale.US): um
    // telemovel em portugues escrevia 37,0, e a chamada partia-se.
    static String jsDasMargens(float topo, float fundo, float esquerda, float direita) {
        return String.format(Locale.US, INSETS_JS, topo, fundo, esquerda, direita);
    }

    /**
     * A WebView desta versao encolhe sozinha a janela visivel com o teclado
     * (o inset ime)? Desde a M139, segundo a documentacao da WebView: o
     * numero antes do primeiro ponto do versionName (158.0.8127.46 -> 158)
     * tem de ser 139 ou mais. Sem versao, ou com uma que nao se le, nao: a
     * raiz encolhe por ela. Funcao pura.
     */
    static boolean webViewTrataOTeclado(String versao) {
        if (versao == null || !versao.matches("[0-9]{1,6}(\\..*)?")) return false;
        int ponto = versao.indexOf('.');
        int maior = Integer.parseInt(ponto < 0 ? versao : versao.substring(0, ponto));
        return maior >= 139;
    }

    /** O versionName do pacote da WebView em uso, ou null quando o Android nao o diz. */
    private String versaoDaWebView() {
        try {
            PackageInfo p = WebViewCompat.getCurrentWebViewPackage(this);
            return p == null ? null : p.versionName;
        } catch (RuntimeException e) {
            return null;
        }
    }

    /* ---- a app instalada do back office (KAN-512, APK 33.0) ----
       O botao «Back office» da pilula abre o /equipa da app, que responde com
       um 303 para o host da equipa (no dev, com o bilhete de uso unico da
       sessao de teste no endereco). A PWA instalada usa os cookies do browser
       e nao os da WebView, por isso e esse endereco, com o bilhete, que tem de
       lhe chegar. Nunca a uma app qualquer que declare o host: uma app
       maliciosa podia declara-lo e apanhar o bilhete. So no Android 12+, e so
       quando ha sinal de uma PWA (uma app que nao e browser declara o host):
         1. O intent sem pacote, com FLAG_ACTIVITY_REQUIRE_NON_BROWSER e
            FLAG_ACTIVITY_REQUIRE_DEFAULT. O sistema so o lanca numa app que
            nao seja um browser e que seja a aprovada para o dominio:
            verificada pelo assetlinks.json (que e nosso) ou escolhida a mao
            pela pessoa em Abrir por predefinicao. Sem ela, nao lanca nada.
         2. A PWA que o Samsung Internet instalou (KAN-512-2, APK 34.0): o
            Samsung Internet nao a abre para um intent que lhe chega, e ela
            nao tem «Abrir por predefinicao». Abre-se pelo nome (o pacote e a
            atividade do endereco), so se o Android disser que quem iniciou a
            instalacao foi o Samsung Internet com o certificado conferido.
            Sem a atividade do endereco, abre-se pelo icone, sem o endereco.
         3. O browser dono da PWA (Chrome ou Samsung Internet), com o pacote
            fixo e o certificado conferido. Ele e que decide abrir a PWA: o
            Chrome verifica a assinatura da WebAPK dele, e no Android 12+
            abre-a para um intent que lhe chega (as WebAPK nao sao apps
            verificadas). Se nao abrir, abre o endereco num separador dele.
         4. Sem PWA, no Android 10 e 11 (sem a aprovacao de dominio), ou sem
            destino verificado: fica na WebView, como desde a APK 32.0.
       O endereco nunca vai para o registo, para a consola nem para um Toast.
       Na APK de dev, cada ida deixa uma linha de diagnostico (o host, as apps
       que o declaram e o que se fez, nunca o endereco), que a pilula mostra. */

    /**
     * O endereco e do back office deste flavor? https, o host igual, sem
     * utilizador nem porta. Funcao pura.
     */
    static boolean eDoBackOffice(Uri u, String hostEquipa) {
        return u != null && hostEquipa != null
                && "https".equals(u.getScheme())
                && hostEquipa.equals(u.getHost())
                && u.getUserInfo() == null
                && u.getPort() == -1;
    }

    /** O host de um endereco em texto, ou null (sem endereco, ou sem host). Funcao pura. */
    static String hostDe(String url) {
        if (url == null) return null;
        try {
            return Uri.parse(url).getHost();
        } catch (RuntimeException e) {
            return null;
        }
    }

    /**
     * Entrega o endereco do back office a app instalada dele, pelos dois
     * caminhos verificados (ver acima).
     * Devolve true quando a entregou (a WebView nao o carrega), false para o
     * carregar na WebView, como sem a PWA.
     */
    private boolean abrirNaAppDaEquipa(Uri u) {
        // Android 10 e 11: sem a aprovacao de dominio, uma app nao verificada
        // sozinha a declarar o host recebia o intent: fica na WebView
        if (android.os.Build.VERSION.SDK_INT < 31) return registar(null, null, "Android 10 ou 11: fiquei na APK", false);
        PackageManager pm = getPackageManager();
        List<String> pwas = pwasDoEndereco(pm, u);
        if (pwas.isEmpty()) return registar(pm, pwas, "fiquei na APK", false);  // sem app para o host: fica na WebView
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, u);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER
                    | Intent.FLAG_ACTIVITY_REQUIRE_DEFAULT);
            startActivity(i);
            return registar(pm, pwas, "abri a app aprovada para o domínio", true);
        } catch (ActivityNotFoundException | SecurityException semPredefinida) {
            // nenhuma app aprovada para o dominio: segue para a PWA do Samsung Internet
        }
        String doSamsung = abrirNaPwaDoSamsung(pm, pwas, u);
        if (doSamsung != null) return registar(pm, pwas, doSamsung, true);
        String navegador = navegadorDaPwa(pm, pwas, u);
        if (navegador == null) return registar(pm, pwas, "sem browser conferido: fiquei na APK", false);
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, u);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            i.setPackage(navegador);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
            return registar(pm, pwas, "entreguei ao " + nomeDoInstalador(navegador), true);
        } catch (ActivityNotFoundException | SecurityException naoAbriu) {
            return registar(pm, pwas, "o browser não abriu: fiquei na APK", false);
        }
    }

    /**
     * Abre a PWA que o Samsung Internet instalou para o endereco (o 2.º
     * caminho): so uma das candidatas que ele instalou, confirmado pelo
     * Android (instaladaPeloSamsungInternet). Primeiro pela atividade que
     * declara o endereco, com o endereco; se ela nao se deixar abrir, pelo
     * icone (o intent de arranque do pacote), sem o endereco.
     * Recebe: pm; pwas (as candidatas, de pwasDoEndereco); u (o endereco).
     * Devolve: o que se fez, para o diagnostico, ou null se nao abriu nenhuma.
     */
    private String abrirNaPwaDoSamsung(PackageManager pm, List<String> pwas, Uri u) {
        for (String p : pwas) {
            if (!instaladaPeloSamsungInternet(pm, p)) continue;  // nunca uma app nao confirmada
            ResolveInfo ri = atividadeDoEndereco(pm, p, u);
            if (ri != null && ri.activityInfo.exported) {
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW, u);
                    i.addCategory(Intent.CATEGORY_BROWSABLE);
                    i.setClassName(p, ri.activityInfo.name);
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                    return "abri a app do Samsung Internet com o endereço";
                } catch (ActivityNotFoundException | SecurityException naoAbriu) {
                    // a atividade recusou: tenta-se o icone, sem o endereco
                }
            }
            try {
                Intent i = pm.getLaunchIntentForPackage(p);
                if (i == null) continue;
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
                return "abri a app do Samsung Internet pelo ícone, sem o endereço";
            } catch (ActivityNotFoundException | SecurityException naoAbriu) {
                // nem pelo icone: a seguinte, ou o browser dono
            }
        }
        return null;
    }

    /**
     * Foi o Samsung Internet que instalou este pacote? O Android guarda quem
     * iniciou a instalacao (InstallSourceInfo.getInitiatingPackageName), e
     * nenhuma app o muda; tem de ser o Samsung Internet, e o Samsung Internet
     * instalado tem de ter o certificado da tabela. Uma app descarregada pelo
     * browser e instalada pelo instalador do Android nao passa: quem a
     * iniciou foi o instalador. So no Android 11+ (a API 30).
     * Recebe: pm; pacote.
     * Devolve: true ou false.
     */
    private static boolean instaladaPeloSamsungInternet(PackageManager pm, String pacote) {
        if (android.os.Build.VERSION.SDK_INT < 30 || pacote == null) return false;
        return SAMSUNG_INTERNET.equals(quemIniciou(pm, pacote))
                && navegadorVerificado(pm, SAMSUNG_INTERNET);
    }

    /**
     * Quem iniciou a instalacao do pacote, segundo o Android. O nome so vem
     * quando a APK ve esse instalador (o <queries> do manifesto).
     * Recebe: pm; pacote.
     * Devolve: o pacote do instalador, ou null.
     */
    private static String quemIniciou(PackageManager pm, String pacote) {
        if (android.os.Build.VERSION.SDK_INT < 30) return null;
        try {
            InstallSourceInfo origem = pm.getInstallSourceInfo(pacote);
            return origem == null ? null : origem.getInitiatingPackageName();
        } catch (PackageManager.NameNotFoundException | RuntimeException semOrigem) {
            return null;
        }
    }

    /**
     * A atividade do pacote que declara o endereco com o host (a da PWA).
     * Recebe: pm; pacote; u (o endereco).
     * Devolve: o ResolveInfo, ou null.
     */
    private static ResolveInfo atividadeDoEndereco(PackageManager pm, String pacote, Uri u) {
        Intent ver = new Intent(Intent.ACTION_VIEW, u);
        ver.addCategory(Intent.CATEGORY_BROWSABLE);
        ver.setPackage(pacote);
        try {
            for (ResolveInfo ri : pm.queryIntentActivities(ver, PackageManager.MATCH_ALL | PackageManager.GET_RESOLVED_FILTER)) {
                if (ri != null && ri.activityInfo != null && ri.filter != null
                        && ri.filter.countDataAuthorities() > 0) return ri;
            }
        } catch (RuntimeException semLista) {
            // sem lista: como sem atividade
        }
        return null;
    }

    /* ---- o diagnostico da ida ao back office (KAN-512-2, so na APK de dev) ----
       Quando o back office nao abre na app dele, so o telemovel diz porque. A
       APK de dev guarda uma linha com o host, as apps que o declaram (no
       maximo tres: so essas, nunca as outras apps da pessoa) e o que se fez;
       a pilula do Lab mostra-a (web/cloud/qa.js:qaPintarDiagnostico). Nunca
       o endereco, que leva o bilhete. A de producao nao guarda nada. */

    /**
     * Guarda a linha do diagnostico, so na APK de dev, e devolve o resultado.
     * Recebe: pm (null sem candidatas); pwas (as candidatas, ou null); oQueFiz;
     * entregue (o que abrirNaAppDaEquipa devolve).
     * Devolve: entregue.
     */
    private boolean registar(PackageManager pm, List<String> pwas, String oQueFiz, boolean entregue) {
        if (!BuildConfig.INSPECIONAVEL) return entregue;
        try {
            List<String> descritas = new ArrayList<>();
            if (pm != null && pwas != null) {
                for (String p : pwas) {
                    if (descritas.size() == 3) break;
                    descritas.add(descricaoDaCandidata(pm, p));
                }
            }
            diagnosticoEquipa = linhaDoDiagnostico(HOST_EQUIPA, pwas == null ? -1 : pwas.size(), descritas, oQueFiz);
        } catch (RuntimeException semDiagnostico) {
            diagnosticoEquipa = linhaDoDiagnostico(HOST_EQUIPA, pwas == null ? -1 : pwas.size(), new ArrayList<>(), oQueFiz);
        }
        return entregue;
    }

    /**
     * Uma candidata, para o diagnostico: o pacote, quem iniciou a instalacao
     * (e se ficou confirmada), o filtro do endereco (com ou sem DEFAULT, que
     * decide se o Android lhe pode dar ligacoes), se a atividade se deixa
     * abrir, e o inicio da impressao do certificado dela.
     * Recebe: pm; pacote.
     * Devolve: o texto.
     */
    private String descricaoDaCandidata(PackageManager pm, String pacote) {
        StringBuilder s = new StringBuilder(pacote);
        s.append(", instalada por ").append(nomeDoInstalador(quemIniciou(pm, pacote)));
        if (instaladaPeloSamsungInternet(pm, pacote)) s.append(" (confirmada)");
        ResolveInfo ri = atividadeDoEndereco(pm, pacote, Uri.parse("https://" + HOST_EQUIPA + "/equipa"));
        if (ri == null) {
            s.append(", sem atividade para o endereço");
        } else {
            s.append(ri.filter.hasCategory(Intent.CATEGORY_DEFAULT) ? ", filtro com DEFAULT" : ", filtro sem DEFAULT");
            s.append(ri.activityInfo.exported ? ", exportada" : ", não exportada");
        }
        String cert = impressaoCurta(pm, pacote);
        s.append(cert == null ? ", certificado por ler" : ", certificado " + cert);
        return s.toString();
    }

    /**
     * Os primeiros 4 bytes, em hexadecimal, do SHA-256 do certificado de um
     * pacote: chega para se reconhecer o mesmo assinante noutra ida.
     * Recebe: pm; pacote.
     * Devolve: o texto (8 carateres), ou null.
     */
    private static String impressaoCurta(PackageManager pm, String pacote) {
        try {
            PackageInfo pi = pm.getPackageInfo(pacote, PackageManager.GET_SIGNING_CERTIFICATES);
            if (pi.signingInfo == null) return null;
            Signature[] s = pi.signingInfo.hasMultipleSigners()
                    ? pi.signingInfo.getApkContentsSigners()
                    : pi.signingInfo.getSigningCertificateHistory();
            if (s == null || s.length == 0) return null;
            byte[] h = MessageDigest.getInstance("SHA-256").digest(s[s.length - 1].toByteArray());
            return String.format(Locale.US, "%02X%02X%02X%02X", h[0], h[1], h[2], h[3]);
        } catch (PackageManager.NameNotFoundException | NoSuchAlgorithmException | RuntimeException semCert) {
            return null;
        }
    }

    /**
     * O nome de um instalador para o diagnostico: os de INSTALADORES_COM_NOME
     * pelo nome, os do sistema (com.android., com.google.android., com.samsung.,
     * com.sec.) pelo pacote, e as outras apps sem nome. Funcao pura.
     * Recebe: pacote (ou null, quando a APK nao ve quem instalou).
     * Devolve: o texto.
     */
    static String nomeDoInstalador(String pacote) {
        if (pacote == null) return "quem a APK não vê";
        for (String[] par : INSTALADORES_COM_NOME) {
            if (par[0].equals(pacote)) return par[1];
        }
        if (pacote.startsWith("com.android.") || pacote.startsWith("com.google.android.")
                || pacote.startsWith("com.samsung.") || pacote.startsWith("com.sec.")) return pacote;
        return "outra app";
    }

    /**
     * A linha do diagnostico, curta: quantas apps declaram o host, as
     * descricoes, e o que se fez. Funcao pura.
     * Recebe: host; quantas (as candidatas todas, ou -1 quando nem se
     * procuraram: Android 10 ou 11); descritas (no maximo tres); oQueFiz.
     * Devolve: o texto.
     */
    static String linhaDoDiagnostico(String host, int quantas, List<String> descritas, String oQueFiz) {
        StringBuilder s = new StringBuilder();
        if (quantas < 0) s.append("Sem procurar apps para ").append(host);
        else if (quantas == 0) s.append("Nenhuma app para ").append(host);
        else s.append("Encontrei ").append(quantas).append(quantas == 1 ? " app para " : " apps para ").append(host);
        for (int i = 0; i < descritas.size(); i++) s.append(i == 0 ? ": " : "; ").append(descritas.get(i));
        s.append(". ").append(oQueFiz.substring(0, 1).toUpperCase(Locale.ROOT)).append(oQueFiz.substring(1)).append('.');
        return s.toString();
    }

    /**
     * Os pacotes das apps instaladas que declaram este endereco com o host
     * (as PWA instaladas, e qualquer outra app que o diga): um filtro com
     * host, ao contrario do de um browser, que apanha todos. Esta APK fica
     * de fora. Ve-as pelo <queries> do manifesto.
     */
    private List<String> pwasDoEndereco(PackageManager pm, Uri u) {
        List<String> pacotes = new ArrayList<>();
        Intent ver = new Intent(Intent.ACTION_VIEW, u);
        ver.addCategory(Intent.CATEGORY_BROWSABLE);
        List<ResolveInfo> lista;
        try {
            lista = pm.queryIntentActivities(ver, PackageManager.MATCH_ALL | PackageManager.GET_RESOLVED_FILTER);
        } catch (RuntimeException e) {
            return pacotes;
        }
        for (ResolveInfo ri : lista) {
            if (ri == null || ri.activityInfo == null || ri.filter == null) continue;
            if (ri.filter.countDataAuthorities() == 0) continue;  // um browser
            String p = ri.activityInfo.packageName;
            if (p == null || p.equals(getPackageName()) || pacotes.contains(p)) continue;
            pacotes.add(p);
        }
        return pacotes;
    }

    /**
     * O browser a quem entregar o endereco: o que a PWA diz que a criou (a
     * chave runtimeHost das WebAPK), ou, sem ela, o browser que o Android usa
     * para o endereco. Em ambos os casos, so um dos NAVEGADORES_CONHECIDOS
     * com o certificado conferido: o que a PWA declara nao e de confianca,
     * o certificado do browser e.
     * Devolve: o pacote do browser, ou null.
     */
    private String navegadorDaPwa(PackageManager pm, List<String> pwas, Uri u) {
        for (String p : pwas) {
            try {
                ApplicationInfo ai = pm.getApplicationInfo(p, PackageManager.GET_META_DATA);
                String n = ai.metaData == null ? null : ai.metaData.getString(META_NAVEGADOR_DA_PWA);
                if (navegadorVerificado(pm, n)) return n;
            } catch (PackageManager.NameNotFoundException | RuntimeException ignorada) {
                // sem a chave, ou a app saiu entretanto: tenta-se o browser do Android
            }
        }
        try {
            Intent ver = new Intent(Intent.ACTION_VIEW, u);
            ver.addCategory(Intent.CATEGORY_BROWSABLE);
            ResolveInfo ri = pm.resolveActivity(ver, PackageManager.MATCH_DEFAULT_ONLY);
            String n = ri == null || ri.activityInfo == null ? null : ri.activityInfo.packageName;
            return navegadorVerificado(pm, n) ? n : null;
        } catch (RuntimeException e) {
            return null;
        }
    }

    /**
     * O pacote e um dos NAVEGADORES_CONHECIDOS, instalado e assinado com o
     * certificado da lista (o SHA-256)? Outro pacote, ou o mesmo nome com
     * outra assinatura, nao.
     */
    private static boolean navegadorVerificado(PackageManager pm, String pacote) {
        if (pacote == null) return false;
        for (String[] nav : NAVEGADORES_CONHECIDOS) {
            if (!nav[0].equals(pacote)) continue;
            byte[] impressao = bytesDoHex(nav[1]);
            return impressao != null
                    && pm.hasSigningCertificate(pacote, impressao, PackageManager.CERT_INPUT_SHA256);
        }
        return false;
    }

    /** Os bytes de um texto hexadecimal (dois carateres por byte), ou null se nao o e. Funcao pura. */
    static byte[] bytesDoHex(String hex) {
        if (hex == null || hex.length() % 2 != 0) return null;
        byte[] b = new byte[hex.length() / 2];
        for (int i = 0; i < b.length; i++) {
            int alto = Character.digit(hex.charAt(2 * i), 16);
            int baixo = Character.digit(hex.charAt(2 * i + 1), 16);
            if (alto < 0 || baixo < 0) return null;
            b[i] = (byte) ((alto << 4) | baixo);
        }
        return b;
    }

    // singleTask: com a app aberta, a ligacao seguinte chega aqui e nao ao onCreate.
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String ligacao = ligacaoDoIntent(intent);
        if (ligacao != null && web != null) abrirLigacao(ligacao);
        // a volta do browser com a app aberta: o onResume, a seguir, entrega-o
        String codigo = codigoDoIntent(intent);
        if (codigo != null) codigoGoogle = codigo;
        // tocar numa notificacao com a app aberta: abre o que ela leva (KAN-527-6)
        String aviso = Push.ligacaoDoIntent(this, intent, HOST);
        if (aviso != null && web != null) web.loadUrl(aviso);
    }

    /**
     * O aparelho dos avisos em dia com o servidor (Push.sincronizar): regista
     * so com o sim, a sessao e as notificacoes ligadas, e larga o registo sem
     * eles. A autorizacao do Android nunca se pede daqui: so o «Ativar» da
     * pagina a pede (avisosLigar).
     */
    private void pushAgora() {
        principal.removeCallbacks(tarefaPush);
        if (isFinishing() || isDestroyed()) return;
        Push.sincronizar(this);
    }

    /**
     * Diz a pagina o estado dos avisos, depois de o mudar (ou de voltar das
     * definicoes do Android): window.__avisosTelemovel(estado), de
     * web/cloud/push.js. So o estado, nunca o identificador.
     */
    private void avisosNaPagina() {
        if (web == null) return;
        runJs("window.__avisosTelemovel&&window.__avisosTelemovel(" + JSONObject.quote(Push.estado(this)) + ")");
    }

    /**
     * O «Ativar» (e o «Tentar outra vez») da pagina, na thread principal:
     * guarda o sim e, com as notificacoes ligadas, regista ja (Push.ligar:
     * sem a espera de uma falha de antes); no Android 13+ sem a autorizacao,
     * pede-a (a resposta chega ao onRequestPermissionsResult); com as
     * notificacoes da app desligadas a mao, abre as definicoes delas.
     */
    private void avisosLigar() {
        Push.ligar(this);
        if (Push.notificacoesLigadas(this)) {
            pushAgora();
            avisosNaPagina();
            return;
        }
        if (android.os.Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                   != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, REQ_AVISOS);
            return;
        }
        try {
            Intent i = new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName());
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            avisosNaPagina();
        }
    }

    /** A resposta a autorizacao das notificacoes pedida pelo «Ativar»: regista so se ficou ligada. */
    @Override
    public void onRequestPermissionsResult(int req, String[] permissoes, int[] resultados) {
        super.onRequestPermissionsResult(req, permissoes, resultados);
        if (req != REQ_AVISOS) return;
        pushAgora();
        avisosNaPagina();
    }

    /**
     * O tamanho da letra da pagina, em percentagem, para a escala de letra do
     * Android (KAN-413): a do telemovel, nunca abaixo de 100 nem acima de 130,
     * que e ate onde os ecras da app foram conferidos.
     * Recebe: escala - o fontScale do sistema (1 = normal).
     * Devolve: a percentagem para o setTextZoom.
     */
    static int zoomDaLetra(float escala) {
        return Math.max(100, Math.min(130, Math.round(escala * 100)));
    }

    /**
     * Poe na pagina a letra escolhida nas definicoes do Android. So a letra: a
     * pinca e o zoom ao tocar num campo continuam desligados (setSupportZoom).
     */
    private void letraDoSistema() {
        if (web == null) return;
        web.getSettings().setTextZoom(zoomDaLetra(getResources().getConfiguration().fontScale));
    }

    // O fontScale esta no configChanges do manifesto: mudar a letra nao refaz a
    // pagina (perdia-se um formulario a meio), so lhe muda o tamanho.
    @Override
    public void onConfigurationChanged(Configuration nova) {
        super.onConfigurationChanged(nova);
        letraDoSistema();
    }

    // De volta a frente (do browser, ou de outra app): a pagina fica a saber,
    // com o codigo do browser se o ha (window.__appVoltou, cloud/entrada.js).
    @Override
    protected void onResume() {
        super.onResume();
        letraDoSistema();   // de volta das definicoes do Android, a letra pode ser outra
        entregarRegresso();
        pushAgora();
        avisosNaPagina();   // de volta das definicoes do Android, o estado pode ter mudado
    }

    /**
     * Chama o gancho da pagina, window.__appVoltou(codigo) — sem codigo quando
     * a app so voltou a frente. O codigo so sai daqui quando a pagina tinha o
     * gancho (a avaliacao devolve 1): a meio de um carregamento fica para o
     * onPageFinished.
     */
    private void entregarRegresso() {
        if (web == null) return;
        final String codigo = codigoGoogle;
        String js = "(function(){if(!window.__appVoltou)return 0;window.__appVoltou("
                + (codigo == null ? "" : JSONObject.quote(codigo)) + ");return 1})()";
        web.evaluateJavascript(js, r -> {
            if (codigo != null && "1".equals(r) && codigo.equals(codigoGoogle)) codigoGoogle = null;
        });
    }

    /**
     * E o endereco de regresso da entrada com o Google deste flavor? O esquema
     * igual ao do flavor, o host "google", e um codigo de 64 hex na query.
     * Funcao pura: nao le nada da activity.
     */
    static String codigoDoRegresso(Uri u, String esquema) {
        if (u == null || esquema == null) return null;
        if (!esquema.equals(u.getScheme()) || !HOST_DA_VOLTA.equals(u.getHost())) return null;
        String c = u.getQueryParameter("codigo");
        return c != null && c.matches("[a-f0-9]{64}") ? c : null;
    }

    /**
     * O codigo da entrada com o Google que o intent traz, ou null. Como a
     * ligacao do /test: so um ACTION_VIEW que nao venha dos recentes.
     */
    private static String codigoDoIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return null;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        return codigoDoRegresso(intent.getData(), ESQUEMA_GOOGLE);
    }

    /** O desafio da entrada com o Google: base64url de 32 bytes, 43 caracteres. Funcao pura. */
    static boolean eDesafio(String d) {
        return d != null && d.matches("[A-Za-z0-9_-]{43}");
    }

    /**
     * Abre a pagina da entrada com o Google num separador do browser por cima
     * da app (Custom Tab). Sem browser que os tenha, o browser inteiro; sem
     * browser nenhum, diz-se.
     */
    private void abrirNoBrowser(Uri u) {
        try {
            new CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(this, u);
            return;
        } catch (ActivityNotFoundException e) {
            // segue para o browser inteiro
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (ActivityNotFoundException e) {
            toast("Não há nenhum browser neste aparelho para entrar com o Google.");
        }
    }

    /* ---- a escolha de conta Google nativa (KAN-189, APK 25.0; o botao na 27.0) ----
       O Credential Manager do Android mostra a lista das contas Google do
       aparelho por cima da app, como nas outras apps, e devolve um ID token
       para o client id que a pagina passa (o GOOGLE_CLIENT_ID do servidor, o
       cliente web: a audiencia que o /api/auth/google confere). A Google so o
       da a uma app cujo pacote e certificado (a SHA-1) estejam num cliente
       OAuth "Android" do mesmo projeto da consola. Pede-se pelo fluxo do
       botao (GetSignInWithGoogleOption), o que a Google manda usar quando e a
       pessoa a tocar. A pagina recebe o resultado em
       window.__googleNativo(estado, token, detalhe): cancelar fica calado, e
       qualquer outra falha faz a pagina cair no browser (entrarComGoogle),
       para o botao nunca ficar morto, e relatar o detalhe (a classe e a
       mensagem da falha). O token nunca se grava nem se escreve no registo:
       vai direto a pagina, e nunca no detalhe. */

    // Quanto tempo uma escolha aberta tranca um toque novo. Passado isto, um
    // toque abre outra (a anterior, se ainda responder, ja nao conta).
    private static final long GOOGLE_NATIVO_TRANCA_MS = 60_000;

    /**
     * E um client id OAuth da Google com a forma que a consola da? O numero
     * do projeto, um traco, letras e algarismos, e .apps.googleusercontent.com.
     * Funcao pura.
     */
    static boolean eClientIdDaGoogle(String id) {
        return id != null && id.matches("[0-9]+-[A-Za-z0-9_-]+\\.apps\\.googleusercontent\\.com");
    }

    /**
     * O estado que a pagina recebe de uma falha da escolha de conta. So quem
     * fecha a lista fica calado ("cancelado"). A consola sem o cliente Android
     * deste pacote e desta SHA-1 aparece de duas formas: um erro
     * ("[28444] Developer console is not set up correctly") ou um cancelamento
     * que nao foi de ninguem ("[16] Account reauth failed", depois de se
     * escolher a conta) — esse cai no browser como os outros. Funcao pura.
     */
    static String estadoDaFalha(boolean cancelamento, boolean semCredencial, String mensagem) {
        String m = mensagem == null ? "" : mensagem.toLowerCase(Locale.ROOT);
        boolean consola = m.contains("reauth") || m.contains("28444") || m.contains("developer console");
        if (consola) return "configuracao";
        if (cancelamento) return "cancelado";
        if (semCredencial) return "sem-contas";
        return "falha";
    }

    /**
     * O ID token que a resposta do Credential Manager traz, ou null quando
     * ela nao e uma credencial do Sign in with Google.
     */
    private static String tokenDaResposta(GetCredentialResponse resposta) {
        if (resposta == null) return null;
        Credential c = resposta.getCredential();
        if (!(c instanceof CustomCredential)
                || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) return null;
        try {
            String t = GoogleIdTokenCredential.createFrom(c.getData()).getIdToken();
            return t == null || t.isEmpty() ? null : t;
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * O detalhe de uma falha da escolha de conta, para a pagina o relatar: a
     * classe e a mensagem, numa linha so, ate 300 caracteres, com o que tenha
     * a forma de um JWT tapado (a mensagem nunca o traz; se um dia trouxer,
     * nao sai daqui). Funcao pura.
     */
    static String detalheDaFalha(String classe, String mensagem) {
        String c = classe == null || classe.trim().isEmpty() ? "Exception" : classe.trim();
        String m = mensagem == null ? "" : mensagem.trim();
        String s = (m.isEmpty() ? c : c + ": " + m)
                .replaceAll("eyJ[A-Za-z0-9_-]*\\.[A-Za-z0-9_-]*\\.[A-Za-z0-9_-]*", "(token)")
                .replaceAll("\\s+", " ").trim();
        return s.length() > 300 ? s.substring(0, 300) : s;
    }

    /**
     * O detalhe de uma resposta sem token: que credencial veio em vez dele.
     * Nunca o conteudo dela.
     */
    private static String detalheDaResposta(GetCredentialResponse resposta) {
        Credential c = resposta == null ? null : resposta.getCredential();
        return detalheDaFalha("Resposta", c == null ? "sem credencial"
                : "sem ID token, credencial do tipo " + c.getType());
    }

    /**
     * Pede uma conta Google ao Credential Manager pelo fluxo do botao do Sign
     * in with Google (GetSignInWithGoogleOption): a lista das contas do
     * aparelho, com a de juntar outra. E o que a Google manda usar quando e a
     * pessoa a tocar num botao; a folha de baixo (GetGoogleIdOption, ate a APK
     * 26.0) da NoCredentialException com os pedidos de inicio de sessao
     * desligados na conta Google, e falha no Android 14+ com varias contas no
     * aparelho, e o botao nao (o guia de erros do Credential Manager). Corre
     * na thread principal, e a resposta tambem (getMainExecutor).
     */
    private void pedirContaGoogle(final String clientId, final int pedido) {
        try {
            GetSignInWithGoogleOption opcao = new GetSignInWithGoogleOption.Builder(clientId).build();
            GetCredentialRequest req = new GetCredentialRequest.Builder()
                    .addCredentialOption(opcao)
                    .build();
            CredentialManager.create(this).getCredentialAsync(this, req, new CancellationSignal(),
                    getMainExecutor(),
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse resposta) {
                            String token = tokenDaResposta(resposta);
                            if (token != null) devolverGoogle(pedido, "token", token, null);
                            else devolverGoogle(pedido, "falha", null, detalheDaResposta(resposta));
                        }

                        @Override
                        public void onError(GetCredentialException e) {
                            devolverGoogle(pedido, estadoDaFalha(e instanceof GetCredentialCancellationException,
                                    e instanceof NoCredentialException, e.getMessage()), null,
                                    detalheDaFalha(e.getClass().getSimpleName() + " " + e.getType(), e.getMessage()));
                        }
                    });
        } catch (Exception e) {
            // sem os servicos da Google, ou o pedido recusado a partida
            devolverGoogle(pedido, "falha", null, detalheDaFalha(e.getClass().getSimpleName(), e.getMessage()));
        }
    }

    /**
     * Entrega a pagina o resultado da escolha de conta, se ainda for o da
     * escolha mais recente: window.__googleNativo(estado, token, detalhe) — o
     * token so com "token", o detalhe so numa falha.
     */
    private void devolverGoogle(final int pedido, final String estado, final String token, final String detalhe) {
        runOnUiThread(() -> {
            if (pedido != googleNativoPedido) return;   // uma escolha antiga, ja passada a frente
            googleNativoDesde = 0;
            if (isDestroyed() || web == null) return;
            web.evaluateJavascript("window.__googleNativo&&window.__googleNativo(" + JSONObject.quote(estado) + ","
                    + (token == null ? "null" : JSONObject.quote(token)) + ","
                    + (detalhe == null ? "null" : JSONObject.quote(detalhe)) + ")", null);
        });
    }

    /**
     * E uma ligacao do /test deste dominio? So https, o host igual ao do flavor
     * (um host que so comeca pelo nosso nao e igual), sem utilizador@ nem porta, e o
     * caminho exatamente /t/entrar (a unica rota que o servidor tem). Funcao
     * pura: nao le nada da activity.
     */
    static boolean eLigacaoDoTeste(Uri u, String host) {
        if (u == null || host == null) return false;
        return "https".equals(u.getScheme())
                && host.equals(u.getHost())
                && u.getUserInfo() == null
                && u.getPort() == -1
                && CAMINHO_TESTE.equals(u.getPath());
    }

    /**
     * A ligacao do /test que o intent traz, pronta a carregar, ou null. So conta
     * um ACTION_VIEW (o do browser ou do Discord), e nao quem volta pelos
     * recentes: esse traz o intent antigo, com a ligacao ja gasta. O URL
     * refaz-se a partir do HOST e do caminho, com a query tal como veio (a
     * assinatura tem de chegar intacta): o WebView nunca carrega o texto que
     * outra app escreveu, so o nosso dominio.
     */
    private static String ligacaoDoIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return null;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        Uri u = intent.getData();
        if (!eLigacaoDoTeste(u, HOST)) return null;
        String q = u.getEncodedQuery();
        return "https://" + HOST + CAMINHO_TESTE + (q == null ? "" : "?" + q);
    }

    private void abrirLigacao(String url) {
        ligacaoAberta = true;
        limparHistorico = true;
        web.loadUrl(url);
    }

    /**
     * A app descarrega CSV, copias de seguranca e PDFs com <a download href="blob:">.
     * O WebView nao sabe tratar blobs: intercetamos o clique, lemos o conteudo em
     * base64 e entregamo-lo ao seletor do Android (onde aparece o Google Drive).
     */
    private static final String DOWNLOAD_SHIM =
            "(function(){if(window.__giShim)return;window.__giShim=1;" +
            "var c=HTMLAnchorElement.prototype.click;" +
            "HTMLAnchorElement.prototype.click=function(){try{" +
            "var h=this.getAttribute('href')||'',n=this.getAttribute('download');" +
            "if(n&&(h.indexOf('blob:')===0||h.indexOf('data:')===0)){" +
            "fetch(h).then(function(r){return r.blob()}).then(function(b){" +
            "var f=new FileReader();f.onloadend=function(){" +
            "Android.saveAs(n,b.type||'',String(f.result).split(',')[1])};" +
            "f.readAsDataURL(b)})['catch'](function(){Android.toast('Não foi possível exportar o ficheiro. Tenta outra vez.')});return;}" +
            "}catch(e){}return c.apply(this,arguments)}})()";

    /** Os bytes sao de um PDF? Comecam por "%PDF-". Funcao pura. */
    static boolean ePdf(byte[] b) {
        return b != null && b.length > 5 && b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F' && b[4] == '-';
    }

    /**
     * O seletor "guardar em" do Android para os bytes em pendingBytes (o
     * onActivityResult escreve-os no sitio escolhido). Na thread da interface.
     */
    private void pedirOndeGuardar(String name, String type) {
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(type);
        i.putExtra(Intent.EXTRA_TITLE, name == null || name.isEmpty() ? "ficheiro" : name);
        try {
            startActivityForResult(i, REQ_CREATE_DOC);
        } catch (ActivityNotFoundException e) {
            toast("Não há nenhuma app neste aparelho para guardar ficheiros.");
        }
    }

    /**
     * Diz a pagina se ha onde escrever a copia (Bridge.copiaAbrir). Se o
     * Android recriou a app com o seletor aberto, a pagina nova ja nao espera
     * por ela: fecha-se e apaga-se o ficheiro, que ficava vazio.
     */
    private void destinoDaCopia(boolean aberto) {
        if (web == null) return;
        web.evaluateJavascript("window.__copiaDestino?(window.__copiaDestino(" + aberto + "),1):0", r -> {
            if (aberto && !"1".equals(r)) copia.fechar(getContentResolver(), false);
        });
    }

    private final class Bridge {

        /** shareReport() na pagina: window.Android.shareText(titulo, texto). */
        @JavascriptInterface
        public void shareText(final String title, final String text) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_SUBJECT, title == null ? "" : title);
                i.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                try {
                    startActivity(Intent.createChooser(i, "Partilhar"));
                } catch (ActivityNotFoundException e) {
                    toast("Não há nenhuma app neste aparelho para partilhar.");
                }
            });
        }

        /** Abre o seletor "guardar em" do Android (o Google Drive aparece la). */
        @JavascriptInterface
        public void saveAs(final String name, final String mime, final String base64) {
            try {
                pendingBytes = Base64.decode(base64, Base64.DEFAULT);
            } catch (Exception | OutOfMemoryError e) {  // um ficheiro grande de mais nao fecha a app
                toast("Não foi possível preparar o ficheiro. Tenta outra vez.");
                return;
            }
            final String type = (mime == null || mime.isEmpty()) ? "application/octet-stream"
                    : mime.split(";")[0].trim();
            runOnUiThread(() -> pedirOndeGuardar(name, type));
        }

        /**
         * A copia com as fotografias e os documentos (KAN-603, web/app/copias-anexos.js):
         * abre o seletor "guardar em" e responde window.__copiaDestino(true)
         * com o ficheiro aberto, ou false. A pagina escreve depois com o
         * copiaEscrever e acaba com o copiaFechar.
         */
        @JavascriptInterface
        public void copiaAbrir(final String name) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/zip");
                i.putExtra(Intent.EXTRA_TITLE, name == null || name.isEmpty() ? "copia.zip" : name);
                try {
                    startActivityForResult(i, REQ_COPIA);
                } catch (ActivityNotFoundException e) {
                    toast("Não há nenhuma app neste aparelho para guardar ficheiros.");
                    destinoDaCopia(false);
                }
            });
        }

        /** Acrescenta um pedaco da copia, em base64; false se nao o escreveu. */
        @JavascriptInterface
        public boolean copiaEscrever(final String base64) {
            try {
                return copia.escrever(Base64.decode(base64, Base64.DEFAULT));
            } catch (Exception | OutOfMemoryError e) {
                return false;
            }
        }

        /** Acaba a copia; com inteira a false, apaga o que se escreveu. Diz se ficou inteira. */
        @JavascriptInterface
        public boolean copiaFechar(final boolean inteira) {
            return copia.fechar(getContentResolver(), inteira);
        }

        /**
         * Abre um PDF na app de PDF do telemovel (KAN-578, APK 38.0), sem
         * passar pelo "guardar em". O ficheiro fica na cache da app, que so ela
         * le, e a app de PDF recebe licenca para ler so esse
         * (FicheirosProvider). Sem nenhuma app de PDF, ou se o ficheiro nao se
         * escrever, cai no "guardar em" de sempre.
         */
        @JavascriptInterface
        public void abrirPdf(final String name, final String base64) {
            final byte[] bytes;
            try {
                bytes = Base64.decode(base64, Base64.DEFAULT);
            } catch (Exception e) {
                toast("Não foi possível preparar o ficheiro. Tenta outra vez.");
                return;
            }
            if (!ePdf(bytes)) {
                toast("Não foi possível preparar o ficheiro. Tenta outra vez.");
                return;
            }
            runOnUiThread(() -> {
                try {
                    Uri u = FicheirosProvider.guardarPdf(MainActivity.this, name, bytes);
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(u, "application/pdf");
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(i);
                } catch (Exception e) {  // sem app de PDF, ou sem espaco para o ficheiro
                    pendingBytes = bytes;
                    pedirOndeGuardar(name, "application/pdf");
                }
            });
        }

        /** Abre um ficheiro (copia de seguranca ou CSV) e devolve-o a pagina. */
        @JavascriptInterface
        public void openFile(final String mime) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                        mime == null || mime.isEmpty() ? "application/json" : mime,
                        "application/json", "text/csv", "text/plain", "text/comma-separated-values"});
                try {
                    startActivityForResult(i, REQ_OPEN_DOC);
                } catch (ActivityNotFoundException e) {
                    toast("Não há nenhuma app neste aparelho para escolher ficheiros.");
                }
            });
        }

        @JavascriptInterface
        public void toast(String msg) { MainActivity.this.toast(msg); }

        /**
         * A entrada com o Google pelo browser (KAN-189): a pagina manda so o
         * desafio (o verificador fica nela) e a app abre
         * https://HOST/entrar/google?desafio=... num Custom Tab. Um desafio
         * mal formado nao abre nada.
         */
        @JavascriptInterface
        public void entrarComGoogle(final String desafio) {
            if (!eDesafio(desafio)) return;
            final Uri u = Uri.parse("https://" + HOST + CAMINHO_GOOGLE + "?desafio=" + desafio);
            runOnUiThread(() -> abrirNoBrowser(u));
        }

        /**
         * A escolha de conta Google nativa (KAN-189, APK 25.0): a pagina passa
         * o client id do servidor (o GOOGLE_CLIENT_ID do /api/auth/config) e
         * recebe o resultado em window.__googleNativo. Um client id sem a
         * forma da Google devolve logo "configuracao" (a pagina cai no
         * browser); com uma escolha aberta ha menos de um minuto, um toque
         * novo nao abre outra.
         */
        @JavascriptInterface
        public void entrarComGoogleNativo(final String clientId) {
            runOnUiThread(() -> {
                long agora = System.currentTimeMillis();
                if (googleNativoDesde != 0 && agora - googleNativoDesde < GOOGLE_NATIVO_TRANCA_MS) return;
                final int pedido = ++googleNativoPedido;
                if (!eClientIdDaGoogle(clientId)) {
                    devolverGoogle(pedido, "configuracao", null,
                            detalheDaFalha("ClientId", "sem a forma de um client id da Google"));
                    return;
                }
                googleNativoDesde = agora;
                pedirContaGoogle(clientId, pedido);
            });
        }

        /**
         * A versao desta APK (o versionName: 27.0, ou 27.0-dev no dev), para a
         * pagina a juntar ao relato de uma queda. As APK ate a 26.0 nao a tem.
         */
        @JavascriptInterface
        public String versaoApk() {
            return BuildConfig.VERSION_NAME;
        }

        /**
         * A linha do diagnostico da ultima ida ao back office (KAN-512-2, APK
         * 34.0), para a pilula do Lab a mostrar: so na APK de dev; na de
         * producao, sempre vazia. Fica no telemovel: a pagina so a mostra.
         */
        @JavascriptInterface
        public String diagnosticoBackOffice() {
            return BuildConfig.INSPECIONAVEL ? diagnosticoEquipa : "";
        }

        /**
         * Descarrega a APK publicada deste flavor (https://HOST/Rendorium.apk)
         * pelo gestor de transferencias do Android (KAN-193, APK 28.0). Leva
         * os cookies da WebView: a sessao e, no dev, o passe do aparelho, sem
         * os quais a porta do dev responde 404. Vai para as Transferencias, e
         * a notificacao fica ao acabar: tocar nela instala. Um link para o
         * APK, dentro da WebView, nao descarregava nada.
         */
        @JavascriptInterface
        public void descarregarApk() {
            runOnUiThread(() -> {
                try {
                    String url = "https://" + HOST + CAMINHO_APK;
                    DownloadManager.Request pedido = new DownloadManager.Request(Uri.parse(url))
                            .setTitle(getString(R.string.app_name))
                            .setDescription("A versão nova da app")
                            .setMimeType("application/vnd.android.package-archive")
                            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, NOME_APK);
                    String cookies = CookieManager.getInstance().getCookie(url);
                    if (cookies != null && !cookies.isEmpty()) pedido.addRequestHeader("Cookie", cookies);
                    DownloadManager gestor = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                    if (gestor == null) throw new IllegalStateException("sem gestor de transferencias");
                    gestor.enqueue(pedido);
                    MainActivity.this.toast("A descarregar a versão nova. Quando acabar, toca na notificação para a instalar.");
                } catch (Exception e) {
                    MainActivity.this.toast("Não foi possível descarregar a versão nova.");
                }
            });
        }

        /** A pagina entrega a lista de lembretes futuros: [{id,at,title,text}] (at em epoch ms). */
        @JavascriptInterface
        public void scheduleReminders(final String json) {
            runOnUiThread(() -> Reminders.save(MainActivity.this, json));
        }

        /**
         * As notificacoes no telemovel (KAN-527-6), para a janela e o cartao
         * das Definicoes (web/cloud/push.js): o estado, sem o identificador.
         * «ligados» so com o registo feito no servidor (KAN-527-13).
         * Devolve: "ligados", "a-ligar", "falhou", "desligados", "sem-permissao" ou "indisponivel".
         */
        @JavascriptInterface
        public String avisosEstado() {
            return Push.estado(MainActivity.this);
        }

        /**
         * O diagnostico do registo das notificacoes (KAN-527-13, APK 36.0),
         * para a pagina o relatar quando falha: o codigo do ultimo passo e a
         * mensagem curta da falha, limpa (Push.limparMensagem). Nunca o
         * identificador, os cookies, a chave nem o token.
         * Devolve: {"codigo":"...","mensagem":"..."}.
         */
        @JavascriptInterface
        public String avisosDiagnostico() {
            return Push.diagnostico(MainActivity.this);
        }

        /** Ja se perguntou neste telemovel, desde a ultima sessao (sim ou agora nao)? */
        @JavascriptInterface
        public boolean avisosPerguntado() {
            return Push.perguntado(MainActivity.this);
        }

        /** O «Ativar»: o sim, a autorizacao do Android se faltar, e o registo. */
        @JavascriptInterface
        public void avisosLigar() {
            runOnUiThread(MainActivity.this::avisosLigar);
        }

        /** O «Agora nao» e o «Desligar»: o nao, e o registo largado (no servidor e na Google). */
        @JavascriptInterface
        public void avisosDesligar() {
            runOnUiThread(() -> {
                Push.desligar(MainActivity.this);
                avisosNaPagina();
            });
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);

        if (req == REQ_PICK_FORM) {
            if (formCallback == null) return;
            Uri[] picked = null;
            if (res == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    picked = new Uri[n];
                    for (int k = 0; k < n; k++) picked[k] = data.getClipData().getItemAt(k).getUri();
                } else if (data.getData() != null) {
                    picked = new Uri[]{data.getData()};
                }
            }
            if (res == RESULT_OK && picked == null) toast("Nenhum ficheiro escolhido.");
            formCallback.onReceiveValue(picked);
            formCallback = null;
            return;
        }

        if (req == REQ_CREATE_DOC) {
            byte[] bytes = pendingBytes;
            pendingBytes = null;
            if (res != RESULT_OK || data == null || data.getData() == null || bytes == null) return;
            try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
                if (out == null) throw new IllegalStateException("sem acesso ao ficheiro");
                out.write(bytes);
                toast("Guardado.");
            } catch (Exception e) {
                toast("Não foi possível guardar o ficheiro. Tenta outra vez ou escolhe outra pasta.");
            }
            return;
        }

        if (req == REQ_COPIA) {
            destinoDaCopia(res == RESULT_OK && data != null && data.getData() != null
                    && copia.abrir(getContentResolver(), data.getData()));
            return;
        }

        if (req == REQ_OPEN_DOC) {
            if (res != RESULT_OK || data == null || data.getData() == null) return;
            Uri uri = data.getData();
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) throw new IllegalStateException("sem acesso ao ficheiro");
                ByteArrayOutputStream buf = new ByteArrayOutputStream();
                byte[] chunk = new byte[8192];
                int r;
                while ((r = in.read(chunk)) != -1) buf.write(chunk, 0, r);
                String text = buf.toString("UTF-8");
                String name = uri.getLastPathSegment();
                if (name == null) name = "ficheiro";
                final String js = "window.__fileLoaded && window.__fileLoaded("
                        + JSONObject.quote(name) + "," + JSONObject.quote(text) + ")";
                runOnUiThread(() -> web.evaluateJavascript(js, null));
            } catch (Exception e) {
                toast("Não foi possível abrir o ficheiro. Tenta outra vez ou escolhe outro.");
            }
        }
    }

    private void runJs(final String js) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(js, null); });
    }

    private void toast(final String msg) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show());
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
        out.putBoolean(KEY_LIGACAO_ABERTA, ligacaoAberta);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        principal.removeCallbacks(tarefaPush);
        Push.deixarDeOuvir(avisarPagina);
        copia.fechar(getContentResolver(), false);  // a app fecha com a copia a meio
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
