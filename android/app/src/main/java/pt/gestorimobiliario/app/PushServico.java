package pt.gestorimobiliario.app;

import android.os.Handler;
import android.os.Looper;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * O servico do Firebase Cloud Messaging (KAN-527-6, APK 35.0): recebe o FID
 * desta instalacao (onRegistered) e as mensagens do servidor
 * (onMessageReceived). As mensagens sao so dados (tipo, titulo, texto,
 * ligacao e o inicio do hash da sessao que registou o aparelho), e e a app
 * que as mostra (Push.receber), com a app aberta ou fechada, so com o sim e
 * com essa sessao. Nao e exportado: so o FCM lhe fala.
 */
public class PushServico extends FirebaseMessagingService {

    /** O FID novo (ou mudado): guarda-se e vai para o servidor, com o sim e com sessao. */
    @Override
    public void onRegistered(String installationId) {
        Push.guardarFid(this, installationId);
        // o CookieManager le-se na thread principal, como na MainActivity
        new Handler(Looper.getMainLooper()).post(() -> Push.sincronizar(getApplicationContext()));
    }

    /** Uma mensagem do servidor: confere a sessao e mostra-a no canal "avisos". */
    @Override
    public void onMessageReceived(RemoteMessage mensagem) {
        Map<String, String> d = mensagem == null ? null : mensagem.getData();
        if (d == null) return;
        final String tipo = d.get("tipo"), titulo = d.get("titulo"), texto = d.get("texto");
        final String ligacao = d.get("ligacao"), s = d.get("s");
        new Handler(Looper.getMainLooper()).post(
                () -> Push.receber(getApplicationContext(), tipo, titulo, texto, ligacao, s));
    }
}
