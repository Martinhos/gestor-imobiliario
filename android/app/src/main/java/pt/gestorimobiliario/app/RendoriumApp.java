package pt.gestorimobiliario.app;

import android.app.Application;

/**
 * O arranque do processo (KAN-527-6, APK 35.0): inicializa o Firebase antes
 * de tudo, so quando a pessoa disse que quer os avisos (ou ha um registo por
 * largar) e o flavor tem os valores dele (Push.iniciarNoArranque). Uma
 * mensagem do servidor pode acordar a app com ela fechada, e o servico do FCM
 * precisa do FirebaseApp antes de a MainActivity existir.
 */
public class RendoriumApp extends Application {

    @Override
    public void onCreate() {
        super.onCreate();
        Push.iniciarNoArranque(this);
    }
}
