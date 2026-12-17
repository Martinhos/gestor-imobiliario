package pt.gestorimobiliario.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.webkit.CookieManager;

import androidx.core.app.NotificationManagerCompat;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.installations.FirebaseInstallations;
import com.google.firebase.messaging.FirebaseMessaging;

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
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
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
 * So com o sim da pessoa (a janela «Avisos no telemovel» da pagina,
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
 */
final class Push {

    // O canal das notificacoes do servidor, geral para as que vierem.
    static final String CANAL = "avisos";
    // Tocar numa notificacao abre a MainActivity com esta acao e um bilhete de
    // uso unico (a ligacao fica guardada na app, nunca no intent).
    static final String ACAO_ABRIR = "pt.gestorimobiliario.app.ABRIR_AVISO";
    static final String EXTRA_BILHETE = "bilhete";
    static final String EXTRA_NID = "nid";

    // Os estados que a ponte diz a pagina (Android.avisosEstado).
    static final String LIGADOS = "ligados";
    static final String DESLIGADOS = "desligados";
    static final String SEM_PERMISSAO = "sem-permissao";
    static final String INDISPONIVEL = "indisponivel";

    private static final String PREFS = "gi";
    private static final String K_QUER = "push_quer";       // "1" disse que sim, "0" agora nao
    private static final String K_FID = "push_fid";
    private static final String K_MARCA = "push_marca";
    private static final String K_QUANDO = "push_quando";
    private static final String K_BILHETE = "push_bilhete_";  // + o id da notificacao
    // O registo renova-se uma vez por dia, mesmo sem mudar nada.
    private static final long RENOVAR_MS = 24L * 3600 * 1000;
    private static final String CAMINHO = "/api/push/aparelho";
    // O FID: 22 carateres base64url, o primeiro de c a f (o servidor confere o
    // mesmo, worker/src/lib/push.js:FID_RE).
    private static final Pattern FID = Pattern.compile("[cdef][A-Za-z0-9_-]{21}");
    private static final Pattern SESSAO = Pattern.compile("(?:^|;\\s*)gi_session=([a-f0-9]{64})(?:;|$)");
    // O inicio do hash da sessao que vem em cada mensagem (worker/src/lib/push.js:prefixoDaSessao).
    private static final Pattern PREFIXO = Pattern.compile("[a-f0-9]{16}");

    private static final ExecutorService FILA = Executors.newSingleThreadExecutor();
    private static volatile boolean aEnviar;
    private static boolean registoPedido;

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
        if (quer(ctx) || p.getString(K_FID, null) != null) iniciar(ctx.getApplicationContext());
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
     * O estado dos avisos para a pagina (sem o FID, nem nada que o deixe adivinhar).
     * Funcao pura.
     * Recebe: configurado, quer, ligadas.
     * Devolve: "indisponivel", "desligados", "sem-permissao" ou "ligados".
     */
    static String estadoDe(boolean configurado, boolean quer, boolean ligadas) {
        if (!configurado) return INDISPONIVEL;
        if (!quer) return DESLIGADOS;
        return ligadas ? LIGADOS : SEM_PERMISSAO;
    }

    /** O estado dos avisos neste telemovel (Android.avisosEstado). */
    static String estado(Context ctx) {
        return estadoDe(configurado(), quer(ctx), notificacoesLigadas(ctx));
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

    /** O FCM deu (ou mudou) o FID desta instalacao: guarda-o, e o registo repete-se. */
    static void guardarFid(Context ctx, String fid) {
        if (!eFid(fid)) return;
        prefs(ctx).edit().putString(K_FID, fid).remove(K_MARCA).apply();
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
        largar(ctx.getApplicationContext(), cookies());
    }

    /**
     * Larga o registo deste telemovel, se o havia: o DELETE no servidor (com a
     * sessao, quando ainda ha), o unregister do FCM e o delete do Firebase
     * Installations (a Google apaga o FID), fora da thread principal. Esquece
     * o FID e a marca.
     */
    static void largar(Context ctx, String cookies) {
        final Context app = ctx.getApplicationContext();
        final SharedPreferences p = prefs(app);
        final String fid = p.getString(K_FID, null);
        registoPedido = false;
        if (fid == null && !p.contains(K_MARCA)) return;   // nada registado: nada a largar
        p.edit().remove(K_FID).remove(K_MARCA).remove(K_QUANDO).apply();
        final String comSessao = sessaoDosCookies(cookies) != null ? cookies : null;
        FILA.execute(() -> {
            if (comSessao != null && eFid(fid)) pedir("DELETE", comSessao, "{\"fid\":\"" + fid + "\"}");
            if (!iniciar(app)) return;
            try {
                FirebaseMessaging.getInstance().unregister();
            } catch (RuntimeException e) {
                // sem o FCM a responder, o delete a seguir chega
            }
            try {
                FirebaseInstallations.getInstance().delete();
            } catch (RuntimeException e) {
                // a Google apaga-o ao fim de 270 dias sem uso
            }
        });
    }

    /**
     * Poe o servidor em dia com este aparelho, na thread principal. Sem o
     * Firebase nao faz nada. Sem sessao, larga o registo e esquece o sim (a
     * proxima pessoa a entrar escolhe por si). Sem o sim ou com as
     * notificacoes desligadas no Android, larga o registo. Com tudo, pede o
     * registo no FCM (uma vez por processo; o FID chega ao
     * PushServico.onRegistered) e manda o FID ao servidor se a sessao ou o FID
     * mudaram desde o ultimo registo, ou se ja passou um dia.
     * Devolve: true quando o aparelho esta (ou fica) registado.
     */
    static boolean sincronizar(Context ctx) {
        final Context app = ctx.getApplicationContext();
        if (!configurado()) return false;
        final String cookies = cookies();
        String sessao = sessaoDosCookies(cookies);
        final SharedPreferences p = prefs(app);
        if (sessao == null) {
            // saiu (ou nunca entrou): o servidor ja largou o aparelho ao sair; a Google tambem o larga
            if (p.contains(K_QUER)) p.edit().remove(K_QUER).apply();
            largar(app, null);
            return false;
        }
        if (!quer(app) || !notificacoesLigadas(app)) {
            largar(app, cookies);
            return false;
        }
        if (!iniciar(app)) return false;
        if (!registoPedido) {
            registoPedido = true;
            try {
                FirebaseMessaging.getInstance().register();
            } catch (RuntimeException e) {
                registoPedido = false;
            }
        }
        String fid = p.getString(K_FID, null);
        final String corpo = corpoDoRegisto(fid, BuildConfig.FLAVOR);
        if (corpo == null) return true;   // o FID ainda nao chegou: o onRegistered chama outra vez
        final String m = marca(sessao, fid);
        long agora = System.currentTimeMillis();
        if (m.equals(p.getString(K_MARCA, "")) && agora - p.getLong(K_QUANDO, 0) < RENOVAR_MS) return true;
        if (aEnviar) return true;
        aEnviar = true;
        FILA.execute(() -> {
            try {
                if (pedir("POST", cookies, corpo)) {
                    p.edit().putString(K_MARCA, m).putLong(K_QUANDO, System.currentTimeMillis()).apply();
                }
            } finally {
                aEnviar = false;
            }
        });
        return true;
    }

    /**
     * Um pedido ao /api/push/aparelho (POST regista, DELETE larga), com os
     * cookies da WebView, fora da thread principal. Sem seguir
     * redirecionamentos, e sem escrever nada no registo.
     * Devolve: true com uma resposta 2xx.
     */
    private static boolean pedir(String metodo, String cookies, String corpo) {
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
            int code = c.getResponseCode();
            return code >= 200 && code < 300;
        } catch (IOException | RuntimeException e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
