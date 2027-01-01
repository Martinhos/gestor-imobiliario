package pt.gestorimobiliario.app;

import android.content.Context;
import android.net.Uri;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/**
 * Da um PDF da app a ler a app de PDF do telemovel (KAN-578, APK 38.0), sem o
 * guardar numa pasta partilhada: o ficheiro fica na cache da app, e quem o abre
 * recebe um endereco content:// com licenca de leitura so para ele
 * (MainActivity.Bridge.abrirPdf). So serve a pasta pdf/ da cache
 * (res/xml/ficheiros.xml). Ha no maximo um PDF: cada um apaga o anterior, e um
 * arranque novo da app apaga o que la estiver. E uma classe da app, e nao o
 * FileProvider do androidx, para nao chocar no manifesto com o de uma biblioteca.
 */
public class FicheirosProvider extends FileProvider {

    private static final String PASTA = "pdf";

    /**
     * Guarda o PDF na cache e devolve o endereco para o dar a ler.
     * Recebe: c - o contexto; nome - o do ficheiro, que e o que a app de PDF
     * mostra; bytes - o PDF. Devolve: o endereco content://.
     */
    static Uri guardarPdf(Context c, String nome, byte[] bytes) throws IOException {
        limpar(c);
        File pasta = new File(c.getCacheDir(), PASTA);
        if (!pasta.isDirectory() && !pasta.mkdirs()) throw new IOException("sem a pasta dos PDF");
        File f = new File(pasta, nomeSeguro(nome));
        try (OutputStream out = new FileOutputStream(f)) {
            out.write(bytes);
        }
        return getUriForFile(c, c.getPackageName() + ".ficheiros", f);
    }

    /** Apaga os PDF da cache. Recebe: c - o contexto. */
    static void limpar(Context c) {
        File[] velhos = new File(c.getCacheDir(), PASTA).listFiles();
        if (velhos == null) return;
        for (File v : velhos) v.delete();
    }

    /**
     * O nome do ficheiro so com letras sem acento, algarismos, hifen e
     * sublinhado, a acabar em .pdf: nunca um caminho. Funcao pura.
     */
    static String nomeSeguro(String nome) {
        String n = nome == null ? "" : nome.replaceAll("(?i)\\.pdf$", "").replaceAll("[^A-Za-z0-9_-]+", "-");
        if (n.length() > 80) n = n.substring(0, 80);
        return (n.isEmpty() || n.equals("-") ? "documento" : n) + ".pdf";
    }
}
