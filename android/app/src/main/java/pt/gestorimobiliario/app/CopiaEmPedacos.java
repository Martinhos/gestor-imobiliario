package pt.gestorimobiliario.app;

import android.content.ContentResolver;
import android.net.Uri;
import android.provider.DocumentsContract;
import java.io.IOException;
import java.io.OutputStream;

/**
 * A copia com as fotografias e os documentos, escrita aos pedacos no ficheiro
 * que a pessoa escolheu (KAN-603). O saveAs recebe o ficheiro inteiro numa
 * String e passa-o a byte[]: uma copia de centenas de MB nao cabia na memoria
 * da app. Aqui nunca ha mais do que um pedaco. Uma copia de cada vez; os
 * metodos sao synchronized porque a ponte chama-os da thread dela, e o
 * onActivityResult da da interface.
 */
final class CopiaEmPedacos {
    private OutputStream saida;
    private Uri destino;

    /** Abre o ficheiro escolhido para escrita; false se nao deixar. */
    synchronized boolean abrir(ContentResolver r, Uri uri) {
        fechar(r, false);  // uma que tenha ficado a meio
        try {
            saida = r.openOutputStream(uri, "wt");
        } catch (Exception e) {
            saida = null;
        }
        destino = saida == null ? null : uri;
        return saida != null;
    }

    /** Acrescenta um pedaco; false se nao ha ficheiro aberto ou o disco encheu. */
    synchronized boolean escrever(byte[] pedaco) {
        if (saida == null || pedaco == null) return false;
        try {
            saida.write(pedaco);
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    /**
     * Fecha o ficheiro. So diz true se ficou inteiro: uma copia parada ou que
     * falhou a meio apaga-se, para ninguem ficar com um .zip que nao abre.
     */
    synchronized boolean fechar(ContentResolver r, boolean inteira) {
        if (saida == null) return false;
        boolean bem = inteira;
        try {
            saida.close();
        } catch (IOException e) {
            bem = false;
        }
        if (!bem) {
            try {
                DocumentsContract.deleteDocument(r, destino);
            } catch (Exception e) {  // ha sitios que nao deixam apagar: fica o ficheiro incompleto
            }
        }
        saida = null;
        destino = null;
        return bem;
    }
}
