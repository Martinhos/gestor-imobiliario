package pt.gestorimobiliario.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.webkit.CookieManager;

import androidx.core.app.NotificationManagerCompat;

import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.installations.FirebaseInstallations;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URISyntaxException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Os avisos no telemovel, pelo Firebase Cloud Messaging (KAN-527-6, APK
 * 35.0). O servidor manda a uma conta (worker/src/lib/push.js:notificar) e a
 * mensagem chega aos aparelhos onde ela tem sessao e disse que os quer.
 *
 * Sem os valores do Firebase do flavor (os BuildConfig.FIREBASE_*, que vem do
 * build.gradle), nada disto liga: a APK funciona como antes, sem avisos.
 *
 * So com o sim da pessoa (a janela «Notificacoes» da pagina,
 * web/cloud/push.js, pela ponte da MainActivity): sem ele a app nao inicia o
 * Firebase, nao pede o FID e nao manda nada (o artigo 5.o, n.o 3, da diretiva
 * ePrivacy). O registo pede o sim (push_quer), a sessao na WebView (o cookie
 * gi_session) e as notificacoes da app ligadas no Android. Faltando um deles
 * com o telemovel registado (desligou, saiu da sessao, tirou a autorizacao),
 * a app larga o registo: o DELETE /api/push/aparelho, o unregister do FCM e o
 * delete do Firebase Installations, que apaga o FID tambem na Google.
 *
 * O FID vai para o servidor pelo nativo, com os cookies da WebView: nunca
 * passa pela pagina, nem pelo registo, pela consola ou por um Toast. Manda-se
 * outra vez quando a sessao ou o FID mudam (a marca e o SHA-256 dos dois) e
 * uma vez por dia.
 *
 * O estado so diz «ligados» depois de o servidor responder 2xx ao registo
 * (KAN-527-13, APK 36.0): ate la «a-ligar», e numa falha «falhou». Cada passo
 * deixa o seu codigo guardado na app (o diagnostico: sem Firebase, sem
 * sessao, a pedir o identificador, a falha da Google com a mensagem limpa, a
 * espera do servidor, o codigo HTTP dele, registado), que a pagina le pela
 * ponte (Android.avisosDiagnostico) e relata ao servidor. O register() e o
 * getId() da Google ouvem-se ate ao fim (a falha chega no Task, nunca numa
 * excecao), e o registo de um «Ativar» espera que o largar do «Desligar» de
 * antes acabe.
 */
final class Push {

    // O canal das notificacoes do servidor, geral para as que vierem.
    static final String CANAL = "avisos";
    // Tocar numa notificacao abre a MainActivity com esta acao e um bilhete de
    // uso unico (a ligacao fica guardada na app, nunca no intent).
    static final String ACAO_ABRIR = "pt.gestorimobiliario.app.ABRIR_AVISO";
    static final String EXTRA_BILHETE = "bilhete";
    static final String EXTRA_NID = "nid";

    // Os estados que a ponte diz a pagina (Android.avisosEstado). «ligados» so
    // com o registo feito no servidor (KAN-527-13).
    static final String LIGADOS = "ligados";
    static final String A_LIGAR = "a-ligar";
    static final String FALHOU = "falhou";
    static final String DESLIGADOS = "desligados";
    static final String SEM_PERMISSAO = "sem-permissao";
    static final String INDISPONIVEL = "indisponivel";

    // O diagnostico do registo (KAN-527-13, APK 36.0): o codigo do ultimo
    // passo, guardado na app, que a pagina le (Android.avisosDiagnostico) e
    // relata. So codigos fixos e a mensagem curta da excecao, limpa.
    static final String D_SEM_FIREBASE = "sem-firebase";
    static final String D_SEM_SESSAO = "sem-sessao";
    static final String D_A_LARGAR = "a-largar";
    static final String D_A_PEDIR = "a-pedir-id";
    static final String D_INSTALACAO_FALHOU = "instalacao-falhou";
    static final String D_REGISTO_FALHOU = "registo-falhou";
    static final String D_A_ESPERA = "a-espera-do-servidor";
    static final String D_SERVIDOR = "servidor-";   // + o codigo HTTP da resposta
    static final String D_SEM_REDE = "sem-rede";
    static final String D_REGISTADO = "registado";
    // O que pode ser um identificador, uma chave, um cookie ou um token: uma
    // sequencia de 20 ou mais carateres de base64 ou hexadecimal. Sai de cada
    // mensagem antes de ser guardada (limparMensagem).
    static final String LONGOS = "[A-Za-z0-9_+/=-]{20,}";
    // e um JWT inteiro, mesmo com pedacos curtos (o cabecalho comeca sempre por eyJ)
    static final String JWT = "eyJ[A-Za-z0-9_-]*\\.[A-Za-z0-9_.-]*";
    // um nome de classe (FirebaseInstallationsException) fica, mesmo comprido
    static final String CLASSE = "[A-Z][a-z]+(?:[A-Z][a-z]+)+";
    static final int MENSAGEM_MAX = 160;
    private static final Pattern LONGO = Pattern.compile(LONGOS);
    private static final Pattern UM_JWT = Pattern.compile(JWT);
    private static final Pattern UMA_CLASSE = Pattern.compile(CLASSE);

    private static final String PREFS = "gi";
    private static final String K_QUER = "push_quer";       // "1" disse que sim, "0" agora nao
    private static final String K_FID = "push_fid";
    private static final String K_MARCA = "push_marca";
    private static final String K_QUANDO = "push_quando";
    private static final String K_BILHETE = "push_bilhete_";  // + o id da notificacao
    private static final String K_DIAG = "push_diag";
    private static final String K_DIAG_MSG = "push_diag_msg";
    // pediu-se o registo na Google e ainda nao se largou (mesmo sem o FID ter chegado)
    private static final String K_PEDIDO = "push_pedido";
    // O registo renova-se uma vez por dia, mesmo sem mudar nada.
    private static final long RENOVAR_MS = 24L * 3600 * 1000;
    // Depois de uma falha, as tentativas sozinhas esperam um minuto; o
    // «Ativar» e o «Tentar outra vez» tentam logo.
    private static final long ESPERA_FALHA_MS = 60L * 1000;
    // Quanto o largar espera pelo unregister e pelo delete da Google.
    private static final long LARGAR_MAX_S = 20;
    private static final String CAMINHO = "/api/push/aparelho";
    // O FID: 22 carateres base64url, o primeiro de c a f (o servidor confere o
    // mesmo, worker/src/lib/push.js:FID_RE).
    private static final Pattern FID = Pattern.compile("[cdef][A-Za-z0-9_-]{21}");
    private static final Pattern SESSAO = Pattern.compile("(?:^|;\\s*)gi_session=([a-f0-9]{64})(?:;|$)");
    // O inicio do hash da sessao que vem em cada mensagem (worker/src/lib/push.js:prefixoDaSessao).
    private static final Pattern PREFIXO = Pattern.compile("[a-f0-9]{16}");

    private static final ExecutorService FILA = Executors.newSingleThreadExecutor();
    private static final Handler PRINCIPAL = new Handler(Looper.getMainLooper());
    // Estes quatro so se mexem na thread principal.
    private static boolean aEnviar;
    private static boolean registoPedido;
    // quantos largar ainda correm: o registo espera por eles (o fim chama outra vez)
    private static int aLargar;
    // o «Ativar» pediu: a proxima sincronizacao e dele, sem a espera da falha
    private static boolean tentativaPedida;
    private static long falhouEm;
    // quem quer saber que o estado mudou (a MainActivity, que o diz a pagina)
    private static volatile Runnable aoMudar;

    private Push() { }

    /**
     * Os quatro valores do Firebase estao todos? Funcao pura.
     * Recebe: appId, chave, projeto, remetente.
     * Devolve: true so com os quatro preenchidos.
     */
    static boolean valoresCompletos(String appId, String chave, String projeto, String remetente) {
        return cheio(appId) && cheio(chave) && cheio(projeto) && cheio(remetente);
    }

    private static boolean cheio(String s) {
        return s != null && !s.trim().isEmpty();
    }

    /** O flavor desta APK tem os valores do Firebase (o build.gradle)? */
    static boolean configurado() {
        return valoresCompletos(BuildConfig.FIREBASE_APP_ID, BuildConfig.FIREBASE_API_KEY,
                BuildConfig.FIREBASE_PROJECT_ID, BuildConfig.FIREBASE_SENDER_ID);
    }

    /**
     * Inicializa o FirebaseApp a mao (sem o google-services.json), so quando o
     * flavor tem os valores. Chama-se antes de cada uso do FCM.
     * Devolve: true quando o Firebase esta pronto.
     */
    static boolean iniciar(Context ctx) {
        if (!configurado()) return false;
        try {
            if (FirebaseApp.getApps(ctx).isEmpty()) {
                FirebaseApp.initializeApp(ctx, new FirebaseOptions.Builder()
                        .setApplicationId(BuildConfig.FIREBASE_APP_ID)
                        .setApiKey(BuildConfig.FIREBASE_API_KEY)
                        .setProjectId(BuildConfig.FIREBASE_PROJECT_ID)
                        .setGcmSenderId(BuildConfig.FIREBASE_SENDER_ID)
                        .build());
            }
            return true;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /**
     * No arranque do processo (RendoriumApp): o Firebase so se inicia com o
     * sim, ou com um registo por largar. Sem nenhum dos dois, nao se toca nele.
     */
    static void iniciarNoArranque(Context ctx) {
        SharedPreferences p = prefs(ctx);
        if (quer(ctx) || p.getString(K_FID, null) != null || p.contains(K_PEDIDO)) iniciar(ctx.getApplicationContext());
    }

    /** O canal das notificacoes do servidor (Android 8+), criado uma vez. */
    static void garantirCanal(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CANAL) != null) return;
        NotificationChannel ch = new NotificationChannel(CANAL, "Avisos da conta", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Avisos sobre a tua conta, como um pedido da equipa para a ver.");
        nm.createNotificationChannel(ch);
    }

    /** A pessoa disse que quer os avisos neste telemovel? */
    static boolean quer(Context ctx) {
        return "1".equals(prefs(ctx).getString(K_QUER, null));
    }

    /** Ja se perguntou neste telemovel (sim ou agora nao), desde a ultima sessao? */
    static boolean perguntado(Context ctx) {
        return prefs(ctx).getString(K_QUER, null) != null;
    }

    /** Guarda a escolha da pessoa: true e o sim, false o «Agora nao» (ou desligar). */
    static void escolher(Context ctx, boolean sim) {
        prefs(ctx).edit().putString(K_QUER, sim ? "1" : "0").apply();
    }

    /**
     * As notificacoes da app estao ligadas no Android: a autorizacao (Android
     * 13+) e o interruptor da app, e o canal dos avisos nao foi desligado.
     */
    static boolean notificacoesLigadas(Context ctx) {
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return false;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel ch = nm == null ? null : nm.getNotificationChannel(CANAL);
        return ch == null || ch.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    /**
     * O estado das notificacoes para a pagina (sem o FID, nem nada que o deixe
     * adivinhar). «ligados» so com o registo feito no servidor (o diagnostico
     * "registado"); antes dele «a-ligar», e numa falha «falhou» (KAN-527-13).
     * Um «Ativar» sem sessao no cookie da WebView esquece o sim e fica «falhou».
     * Funcao pura.
     * Recebe: configurado, quer, ligadas; diag — o codigo do diagnostico (ou null).
     * Devolve: "indisponivel", "desligados", "sem-permissao", "a-ligar", "falhou" ou "ligados".
     */
    static String estadoDe(boolean configurado, boolean quer, boolean ligadas, String diag) {
        if (!configurado) return INDISPONIVEL;
        if (!quer) return D_SEM_SESSAO.equals(diag) ? FALHOU : DESLIGADOS;
        if (!ligadas) return SEM_PERMISSAO;
        if (D_REGISTADO.equals(diag)) return LIGADOS;
        return falhou(diag) ? FALHOU : A_LIGAR;
    }

    /**
     * O codigo do diagnostico e uma falha (e nao um passo a meio)? Funcao pura.
     * Recebe: diag — o codigo (ou null).
     * Devolve: true nas falhas.
     */
    static boolean falhou(String diag) {
        if (diag == null) return false;
        return D_SEM_FIREBASE.equals(diag) || D_SEM_SESSAO.equals(diag) || D_INSTALACAO_FALHOU.equals(diag)
                || D_REGISTO_FALHOU.equals(diag) || D_SEM_REDE.equals(diag) || diag.startsWith(D_SERVIDOR);
    }

    /** O estado das notificacoes neste telemovel (Android.avisosEstado). */
    static String estado(Context ctx) {
        return estadoDe(configurado(), quer(ctx), notificacoesLigadas(ctx), prefs(ctx).getString(K_DIAG, null));
    }

    /**
     * Uma mensagem de excecao pronta a guardar e a sair do telemovel: sem
     * carateres de controlo, sem nenhuma sequencia que possa ser um
     * identificador, uma chave, um cookie ou um token (um JWT e as LONGOS,
     * trocados por «(...)»; so um nome de classe em CamelCase fica), e
     * cortada a MENSAGEM_MAX carateres. Funcao pura.
     * Recebe: texto — a mensagem (ou null).
     * Devolve: o texto limpo ("" sem mensagem).
     */
    static String limparMensagem(String texto) {
        if (texto == null) return "";
        String t = UM_JWT.matcher(texto.replaceAll("[\\x00-\\x1f\\x7f]+", " ")).replaceAll("(...)");
        Matcher m = LONGO.matcher(t);
        StringBuffer s = new StringBuffer();
        while (m.find()) {
            String fica = UMA_CLASSE.matcher(m.group()).matches() ? m.group() : "(...)";
            m.appendReplacement(s, Matcher.quoteReplacement(fica));
        }
        m.appendTail(s);
        t = s.toString().trim();
        return t.length() > MENSAGEM_MAX ? t.substring(0, MENSAGEM_MAX) : t;
    }

    /**
     * A classe e a mensagem de uma falha da Google, e as da causa (e la que a
     * Installations diz porque recusou), ainda por limpar.
     * Recebe: e — a excecao (ou null).
     * Devolve: o texto ("" sem excecao).
     */
    static String mensagemDe(Throwable e) {
        if (e == null) return "";
        Throwable c = e.getCause();
        // a mensagem de fora repete a de dentro (ExecutionException): fica so a da causa
        if (c != null && c != e) return e.getClass().getSimpleName() + " > " + c.getClass().getSimpleName() + ": " + c.getMessage();
        return e.getClass().getSimpleName() + ": " + e.getMessage();
    }

    /**
     * O diagnostico em JSON, para a ponte: so o codigo e a mensagem limpa
     * outra vez (nunca o FID, os cookies, a chave nem o token). Funcao pura.
     * Recebe: codigo, mensagem (ou null).
     * Devolve: {"codigo":"...","mensagem":"..."}.
     */
    static String diagnosticoJson(String codigo, String mensagem) {
        return "{\"codigo\":" + JSONObject.quote(codigo == null ? "" : codigo)
                + ",\"mensagem\":" + JSONObject.quote(limparMensagem(mensagem)) + "}";
    }

    /** O diagnostico deste telemovel (Android.avisosDiagnostico). */
    static String diagnostico(Context ctx) {
        SharedPreferences p = prefs(ctx);
        return diagnosticoJson(p.getString(K_DIAG, ""), p.getString(K_DIAG_MSG, ""));
    }

    /**
     * Guarda o passo do registo e, se mudou, avisa quem ouve (a pagina
     * repinta). A mensagem limpa-se antes de ser guardada.
     * Recebe: ctx; codigo — um dos D_*; mensagem — a da falha (ou null).
     */
    static void guardarDiag(Context ctx, String codigo, String mensagem) {
        SharedPreferences p = prefs(ctx);
        String m = limparMensagem(mensagem);
        if (codigo.equals(p.getString(K_DIAG, null)) && m.equals(p.getString(K_DIAG_MSG, ""))) return;
        p.edit().putString(K_DIAG, codigo).putString(K_DIAG_MSG, m).apply();
        avisar();
    }

    /** Um passo a meio, que nao apaga um registo ja feito (a renovacao). */
    private static void guardarPasso(Context ctx, String codigo) {
        if (!D_REGISTADO.equals(prefs(ctx).getString(K_DIAG, null))) guardarDiag(ctx, codigo, null);
    }

    /** Esquece o diagnostico (desligar, sair, nova tentativa). */
    private static void esquecerDiag(SharedPreferences p) {
        p.edit().remove(K_DIAG).remove(K_DIAG_MSG).apply();
    }

    /** Quem quer saber que o estado mudou (a MainActivity); null para ninguem. */
    static void ouvir(Runnable r) {
        aoMudar = r;
    }

    /** Deixa de ouvir, se quem ouve ainda e este (uma activity recriada ja pos o seu). */
    static void deixarDeOuvir(Runnable r) {
        if (aoMudar == r) aoMudar = null;
    }

    private static void avisar() {
        final Runnable r = aoMudar;
        if (r != null) PRINCIPAL.post(r);
    }

    /** E um FID com a forma certa? Funcao pura. */
    static boolean eFid(String v) {
        return v != null && FID.matcher(v).matches();
    }

    /**
     * O token da sessao no texto dos cookies da WebView (o gi_session), ou
     * null sem sessao. Funcao pura.
     */
    static String sessaoDosCookies(String cookies) {
        if (cookies == null) return null;
        Matcher m = SESSAO.matcher(cookies);
        return m.find() ? m.group(1) : null;
    }

    /** Os cookies da WebView para o host da app, ou null. */
    static String cookies() {
        try {
            return CookieManager.getInstance().getCookie("https://" + BuildConfig.HOST);
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** O SHA-256 de um texto, em hexadecimal (o que o servidor guarda da sessao). Funcao pura. */
    static String sha256hex(String texto) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(texto.getBytes(StandardCharsets.UTF_8));
            StringBuilder s = new StringBuilder();
            for (byte b : h) s.append(String.format(Locale.ROOT, "%02x", b));
            return s.toString();
        } catch (NoSuchAlgorithmException e) {
            return "";
        }
    }

    /**
     * A marca do registo feito: o SHA-256 da sessao e do FID, em hexadecimal.
     * Outra sessao ou outro FID dao outra marca, e o registo repete-se.
     * Funcao pura.
     */
    static String marca(String sessao, String fid) {
        return sha256hex(sessao + "|" + fid);
    }

    /**
     * A mensagem e da sessao que este telemovel tem agora? O servidor manda o
     * inicio do hash da sessao que registou o aparelho; outra sessao, ou
     * nenhuma, e um registo que ficou para tras. Funcao pura.
     * Recebe: sessao — o gi_session de agora (ou null); prefixo — o "s" da mensagem.
     * Devolve: true so quando batem.
     */
    static boolean daSessao(String sessao, String prefixo) {
        if (sessao == null || prefixo == null || !PREFIXO.matcher(prefixo).matches()) return false;
        return sha256hex(sessao).startsWith(prefixo);
    }

    /**
     * O corpo do POST /api/push/aparelho, so com valores conferidos (o FID
     * pela forma, o ambiente de uma lista fixa). Funcao pura.
     * Devolve: o JSON, ou null.
     */
    static String corpoDoRegisto(String fid, String ambiente) {
        if (!eFid(fid)) return null;
        if (!"producao".equals(ambiente) && !"dev".equals(ambiente)) return null;
        return "{\"fid\":\"" + fid + "\",\"ambiente\":\"" + ambiente + "\",\"plataforma\":\"android\"}";
    }

    /**
     * O endereco que uma notificacao abre: um caminho da app ("/?pedido=..."),
     * ou um endereco https do host do flavor, sem utilizador nem porta. Tudo o
     * resto (outro host, "//outro", um esquema qualquer, uma barra invertida)
     * abre a pagina inicial. Funcao pura.
     */
    static String enderecoDaLigacao(String ligacao, String host) {
        String inicio = "https://" + host + "/";
        if (ligacao == null || host == null) return inicio;
        String l = ligacao.trim();
        if (l.isEmpty() || l.indexOf('\\') >= 0) return inicio;
        try {
            URI u;
            if (l.startsWith("/")) {
                if (l.startsWith("//")) return inicio;
                u = new URI("https://" + host + l);
            } else {
                u = new URI(l);
            }
            if (!"https".equals(u.getScheme()) || !host.equals(u.getHost())
                    || u.getRawUserInfo() != null || u.getPort() != -1) return inicio;
            return u.toString();
        } catch (URISyntaxException e) {
            return inicio;
        }
    }

    /**
     * O alvo guardado de um bilhete: o que a notificacao guardou e "bilhete|alvo";
     * so com o mesmo bilhete (comparado em tempo constante) devolve o alvo,
     * conferido outra vez. Funcao pura.
     * Devolve: o endereco, ou null.
     */
    static String alvoDoBilhete(String guardado, String bilhete, String host) {
        if (guardado == null || bilhete == null || bilhete.isEmpty()) return null;
        int i = guardado.indexOf('|');
        if (i <= 0) return null;
        byte[] a = guardado.substring(0, i).getBytes(StandardCharsets.UTF_8);
        byte[] b = bilhete.getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(a, b)) return null;
        return enderecoDaLigacao(guardado.substring(i + 1), host);
    }

    /**
     * O endereco que o intent de uma notificacao traz, ou null. A MainActivity
     * e exportada: outra app pode mandar esta acao, mas nao tem o bilhete, que
     * so a notificacao leva e a app guardou; o bilhete gasta-se ao usar. Sem
     * ele (ou vindo dos recentes), a app abre como antes.
     */
    static String ligacaoDoIntent(Context ctx, Intent intent, String host) {
        if (intent == null || !ACAO_ABRIR.equals(intent.getAction())) return null;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        String bilhete = intent.getStringExtra(EXTRA_BILHETE);
        if (bilhete == null) return null;
        String chave = K_BILHETE + intent.getIntExtra(EXTRA_NID, 0);
        SharedPreferences p = prefs(ctx);
        String guardado = p.getString(chave, null);
        if (guardado == null) return null;
        p.edit().remove(chave).apply();
        return alvoDoBilhete(guardado, bilhete, host);
    }

    /**
     * Mostra uma notificacao do servidor no canal "avisos", com o icone da
     * app: tocar nela abre a app na ligacao (so do host do flavor), pelo
     * bilhete. No ecra bloqueado so se ve «Rendorium» e «Tens um aviso novo».
     * Sem titulo, nao mostra nada.
     */
    static void mostrar(Context ctx, String tipo, String titulo, String texto, String ligacao) {
        if (!cheio(titulo)) return;
        garantirCanal(ctx);
        String alvo = enderecoDaLigacao(ligacao, BuildConfig.HOST);
        String corpo = texto == null ? "" : texto;
        int nid = ("aviso:" + tipo + ":" + alvo).hashCode();
        String bilhete = UUID.randomUUID().toString();
        prefs(ctx).edit().putString(K_BILHETE + nid, bilhete + "|" + alvo).apply();
        Intent abrir = new Intent(ctx, MainActivity.class);
        abrir.setAction(ACAO_ABRIR);
        abrir.putExtra(EXTRA_BILHETE, bilhete);
        abrir.putExtra(EXTRA_NID, nid);
        abrir.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(ctx, nid, abrir,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification publica = new Notification.Builder(ctx, CANAL)
                .setSmallIcon(R.drawable.ic_aviso)
                .setColor(ctx.getColor(R.color.ic_launcher_background))
                .setContentTitle("Rendorium")
                .setContentText("Tens um aviso novo")
                .build();
        Notification.Builder b = new Notification.Builder(ctx, CANAL)
                .setSmallIcon(R.drawable.ic_aviso)
                .setColor(ctx.getColor(R.color.ic_launcher_background))
                .setContentTitle(titulo)
                .setContentText(corpo)
                .setStyle(new Notification.BigTextStyle().bigText(corpo))
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setPublicVersion(publica)
                .setContentIntent(tap)
                .setAutoCancel(true);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(nid, b.build());
    }

    /**
     * Uma mensagem do servidor (PushServico.onMessageReceived), na thread
     * principal: so se mostra com o sim e com a sessao que registou o
     * aparelho; senao e um registo que ficou para tras, e larga-se.
     * Recebe: ctx; tipo, titulo, texto, ligacao, s — os dados da mensagem.
     */
    static void receber(Context ctx, String tipo, String titulo, String texto, String ligacao, String s) {
        Context app = ctx.getApplicationContext();
        String cookies = cookies();
        if (!quer(app) || !daSessao(sessaoDosCookies(cookies), s)) {
            largar(app, cookies);
            return;
        }
        mostrar(app, tipo, titulo, texto, ligacao);
    }

    /** O FCM deu (ou mudou) o FID desta instalacao: guarda-o e, se mudou, o registo repete-se. */
    static void guardarFid(Context ctx, String fid) {
        if (!eFid(fid)) return;
        SharedPreferences p = prefs(ctx);
        if (fid.equals(p.getString(K_FID, null))) return;
        p.edit().putString(K_FID, fid).remove(K_MARCA).apply();
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /**
     * Desligar (o botao das Definicoes ou o «Agora nao»): guarda o nao e
     * larga o registo, se o havia.
     */
    static void desligar(Context ctx) {
        escolher(ctx, false);
        tentativaPedida = false;
        esquecerDiag(prefs(ctx));
        largar(ctx.getApplicationContext(), cookies());
    }

    /**
     * O «Ativar» (e o «Tentar outra vez»), na thread principal: guarda o sim,
     * esquece a falha de antes e marca a tentativa, para a proxima
     * sincronizacao pedir logo, sem a espera depois de uma falha (KAN-527-13).
     */
    static void ligar(Context ctx) {
        escolher(ctx, true);
        tentativaPedida = true;
        falhouEm = 0;
        SharedPreferences p = prefs(ctx);
        if (!D_REGISTADO.equals(p.getString(K_DIAG, null))) esquecerDiag(p);
    }

    /**
     * Larga o registo deste telemovel, se o havia (ou se se pediu): o DELETE
     * no servidor (com a sessao, quando ainda ha), o unregister do FCM e o
     * delete do Firebase Installations (a Google apaga o FID), fora da thread
     * principal e um depois do outro, cada um esperado ate ao fim. Esquece o
     * FID e a marca. Enquanto corre, o registo de um «Ativar» espera
     * (aLargar), e o fim volta a sincronizar se a pessoa ja disse que sim:
     * o delete de um «Desligar» nunca apaga o FID que o «Ativar» seguinte
     * acabou de pedir (KAN-527-13).
     */
    static void largar(Context ctx, String cookies) {
        final Context app = ctx.getApplicationContext();
        final SharedPreferences p = prefs(app);
        final String fid = p.getString(K_FID, null);
        registoPedido = false;
        // nada registado nem pedido: nada a largar
        if (fid == null && !p.contains(K_MARCA) && !p.contains(K_PEDIDO)) return;
        p.edit().remove(K_FID).remove(K_MARCA).remove(K_QUANDO).remove(K_PEDIDO).apply();
        final String comSessao = sessaoDosCookies(cookies) != null ? cookies : null;
        aLargar++;
        FILA.execute(() -> {
            try {
                if (comSessao != null && eFid(fid)) pedir("DELETE", comSessao, "{\"fid\":\"" + fid + "\"}");
                if (!iniciar(app)) return;
                // sem o FCM a responder, o delete a seguir chega
                esperar(() -> FirebaseMessaging.getInstance().unregister());
                // sem a Google a responder, ela apaga-o ao fim de 270 dias sem uso
                esperar(() -> FirebaseInstallations.getInstance().delete());
            } finally {
                PRINCIPAL.post(() -> {
                    aLargar--;
                    if (aLargar == 0 && quer(app)) sincronizar(app);
                });
            }
        });
    }

    /**
     * Espera, fora da thread principal, que um pedido a Google acabe (bem ou
     * mal), ate LARGAR_MAX_S segundos. Uma falha nao para o largar.
     * Recebe: pedido — o que devolve o Task (unregister ou delete).
     */
    private static void esperar(Callable<Task<Void>> pedido) {
        try {
            Tasks.await(pedido.call(), LARGAR_MAX_S, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            // a falha (ou o tempo acabado) nao para o resto do largar
        }
    }

    /**
     * Poe o servidor em dia com este aparelho, na thread principal. Sem o
     * Firebase nao faz nada. Sem sessao, larga o registo e esquece o sim (a
     * proxima pessoa a entrar escolhe por si). Sem o sim ou com as
     * notificacoes desligadas no Android, larga o registo. Com tudo, espera
     * que um largar de antes acabe, pede o registo no FCM (uma vez por
     * processo enquanto correr bem; uma falha volta a pedir, logo com o
     * «Ativar», ou passado um minuto) e manda o FID ao servidor se a sessao ou
     * o FID mudaram desde o ultimo registo, ou se ja passou um dia. Cada passo
     * fica no diagnostico (KAN-527-13).
     * Devolve: true enquanto o registo esta feito ou a caminho.
     */
    static boolean sincronizar(Context ctx) {
        final Context app = ctx.getApplicationContext();
        if (!configurado()) return false;
        final boolean pedida = tentativaPedida;
        final String cookies = cookies();
        String sessao = sessaoDosCookies(cookies);
        final SharedPreferences p = prefs(app);
        if (sessao == null) {
            if (pedida && quer(app)) {
                // o «Ativar» com a pagina aberta e sem o gi_session na WebView: diz-se
                tentativaPedida = false;
                p.edit().remove(K_QUER).apply();
                guardarDiag(app, D_SEM_SESSAO, null);
            } else if (p.contains(K_QUER)) {
                // saiu (ou nunca entrou): o servidor ja largou o aparelho ao sair; a Google tambem o larga
                p.edit().remove(K_QUER).remove(K_DIAG).remove(K_DIAG_MSG).apply();
            }
            largar(app, null);
            return false;
        }
        if (!quer(app) || !notificacoesLigadas(app)) {
            largar(app, cookies);
            return false;
        }
        if (aLargar > 0) {
            // o «Desligar» de antes ainda larga na Google: o fim dele chama outra vez
            guardarPasso(app, D_A_LARGAR);
            return true;
        }
        if (!iniciar(app)) {
            guardarDiag(app, D_SEM_FIREBASE, null);
            return false;
        }
        long agora = System.currentTimeMillis();
        if (!pedida && falhouEm > 0 && agora - falhouEm < ESPERA_FALHA_MS) return false;
        tentativaPedida = false;
        if (!registoPedido) pedirRegisto(app);
        String fid = p.getString(K_FID, null);
        final String corpo = corpoDoRegisto(fid, BuildConfig.FLAVOR);
        if (corpo == null) return true;   // o FID ainda nao chegou: o registo chama outra vez
        final String m = marca(sessao, fid);
        final boolean renovar = m.equals(p.getString(K_MARCA, ""));
        if (renovar && agora - p.getLong(K_QUANDO, 0) < RENOVAR_MS) {
            if (!D_REGISTADO.equals(p.getString(K_DIAG, null))) guardarDiag(app, D_REGISTADO, null);
            return true;
        }
        if (aEnviar) return true;
        aEnviar = true;
        if (!renovar) guardarDiag(app, D_A_ESPERA, null);
        FILA.execute(() -> {
            int resposta = 0;
            try {
                resposta = pedir("POST", cookies, corpo);
            } finally {
                final int r = resposta;
                PRINCIPAL.post(() -> respostaDoRegisto(app, fid, m, renovar, r));
            }
        });
        return true;
    }

    /**
     * Pede o registo na Google (so na thread principal, com o sim) e ouve-o
     * ate ao fim: o register() do FCM e, pela falha, o getId() do Firebase
     * Installations, que diz melhor porque recusou (a chave, a app, a API
     * desligada). Correndo bem, le o FID e sincroniza (o onRegistered do
     * PushServico faz o mesmo); numa falha guarda o codigo e a mensagem
     * limpa, e o registo volta a poder pedir-se.
     * Recebe: app — o contexto da aplicacao.
     */
    private static void pedirRegisto(final Context app) {
        registoPedido = true;
        prefs(app).edit().putBoolean(K_PEDIDO, true).apply();
        guardarPasso(app, D_A_PEDIR);
        try {
            FirebaseInstallations.getInstance().getId()
                    .addOnFailureListener(e -> falhouNaGoogle(app, D_INSTALACAO_FALHOU, e));
        } catch (RuntimeException e) {
            falhouNaGoogle(app, D_INSTALACAO_FALHOU, e);
        }
        try {
            FirebaseMessaging.getInstance().register()
                    .addOnSuccessListener(v -> lerIdDoRegisto(app))
                    .addOnFailureListener(e -> falhouNaGoogle(app, D_REGISTO_FALHOU, e));
        } catch (RuntimeException e) {
            falhouNaGoogle(app, D_REGISTO_FALHOU, e);
        }
    }

    /** O registo correu bem: le o FID desta instalacao, guarda-o e sincroniza. */
    private static void lerIdDoRegisto(final Context app) {
        try {
            FirebaseInstallations.getInstance().getId()
                    .addOnSuccessListener(id -> {
                        guardarFid(app, id);
                        sincronizar(app);
                    })
                    .addOnFailureListener(e -> falhouNaGoogle(app, D_INSTALACAO_FALHOU, e));
        } catch (RuntimeException e) {
            falhouNaGoogle(app, D_INSTALACAO_FALHOU, e);
        }
    }

    /**
     * Uma falha da Google (na thread principal): o registo volta a poder
     * pedir-se (o «Ativar» logo, sozinho passado um minuto) e o diagnostico
     * guarda o codigo e a mensagem. A da Installations, mais precisa, nao e
     * tapada pela do register() que caiu por causa dela.
     * Recebe: app; codigo — D_INSTALACAO_FALHOU ou D_REGISTO_FALHOU; e — a excecao.
     */
    private static void falhouNaGoogle(Context app, String codigo, Exception e) {
        registoPedido = false;
        falhouEm = System.currentTimeMillis();
        if (!quer(app)) return;   // desligou entretanto
        if (D_REGISTO_FALHOU.equals(codigo) && D_INSTALACAO_FALHOU.equals(prefs(app).getString(K_DIAG, null))) return;
        guardarDiag(app, codigo, mensagemDe(e));
    }

    /**
     * A resposta do servidor ao POST do registo (na thread principal): 2xx e
     * o registo feito (a marca e «registado»); outra coisa e uma falha, que
     * fica no diagnostico com o codigo HTTP (0 e sem rede). Uma renovacao
     * que falha nao desfaz o registo que o servidor ja tem. Se entretanto se
     * desligou ou o FID mudou, a resposta ja nao conta.
     * Recebe: app; fid — o que se mandou; m — a marca dele; renovar — era a
     * renovacao diaria; resposta — o codigo HTTP (0 sem resposta).
     */
    private static void respostaDoRegisto(Context app, String fid, String m, boolean renovar, int resposta) {
        aEnviar = false;
        SharedPreferences p = prefs(app);
        if (!quer(app) || fid == null || !fid.equals(p.getString(K_FID, null))) return;
        if (resposta >= 200 && resposta < 300) {
            p.edit().putString(K_MARCA, m).putLong(K_QUANDO, System.currentTimeMillis()).apply();
            guardarDiag(app, D_REGISTADO, null);
            return;
        }
        if (renovar) return;
        falhouEm = System.currentTimeMillis();
        guardarDiag(app, resposta == 0 ? D_SEM_REDE : D_SERVIDOR + resposta, null);
    }

    /**
     * Um pedido ao /api/push/aparelho (POST regista, DELETE larga), com os
     * cookies da WebView, fora da thread principal. Sem seguir
     * redirecionamentos, e sem escrever nada no registo.
     * Devolve: o codigo HTTP da resposta, ou 0 sem resposta (sem rede).
     */
    private static int pedir(String metodo, String cookies, String corpo) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL("https://" + BuildConfig.HOST + CAMINHO).openConnection();
            c.setRequestMethod(metodo);
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            c.setRequestProperty("Cookie", cookies);
            byte[] b = corpo.getBytes(StandardCharsets.UTF_8);
            c.setFixedLengthStreamingMode(b.length);
            try (OutputStream out = c.getOutputStream()) {
                out.write(b);
            }
            return c.getResponseCode();
        } catch (IOException | RuntimeException e) {
            return 0;
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
