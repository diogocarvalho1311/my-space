package dev.myspacedc.app;

import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import java.io.OutputStream;
import java.util.Collections;
import org.json.JSONObject;

/** Independent installed app: private cookies stay in its WebView, outside browser profiles and backups. */
public class MainActivity extends BridgeActivity {
    private byte[] pendingPdf;
    private boolean refreshCalendar;
    /** Android's document picker chooses the PDF destination without granting broad storage access. */
    private final ActivityResultLauncher<String> savePdf = registerForActivityResult(
        new ActivityResultContracts.CreateDocument("application/pdf"), uri -> {
            byte[] bytes = pendingPdf;
            pendingPdf = null;
            if (uri == null || bytes == null) return;
            try (OutputStream stream = getContentResolver().openOutputStream(uri)) {
                if (stream == null) throw new IllegalStateException();
                stream.write(bytes);
                Toast.makeText(this, "PDF salvo.", Toast.LENGTH_SHORT).show();
            } catch (Exception error) {
                Toast.makeText(this, "Não foi possível salvar o PDF. Tente novamente.", Toast.LENGTH_LONG).show();
            }
        }
    );

    /** Only the trusted main frame receives this minimal document/calendar bridge; arbitrary frames get no access. */
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView web = getBridge().getWebView();
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "MySpaceNative", Collections.singleton("https://myspacedc.pages.dev"),
                (view, message, origin, mainFrame, reply) -> {
                    if (!mainFrame || !"https".equals(origin.getScheme()) || !"myspacedc.pages.dev".equals(origin.getHost())) return;
                    try {
                        String raw = message.getData();
                        if (raw == null || raw.length() > 32000000) return;
                        JSONObject data = new JSONObject(raw);
                        if ("savePdf".equals(data.optString("type"))) receivePdf(data);
                        else if ("connectCalendar".equals(data.optString("type"))) connectCalendar();
                    } catch (Exception error) {
                        Toast.makeText(this, "Não foi possível concluir. Tente novamente.", Toast.LENGTH_SHORT).show();
                    }
                });
        }
    }

    /** Validates the in-memory PDF and sanitizes its display name before opening the system save dialog. */
    private void receivePdf(JSONObject data) throws Exception {
        if (pendingPdf != null) return;
        byte[] bytes = Base64.decode(data.getString("bytes"), Base64.DEFAULT);
        if (bytes.length < 5 || bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D' || bytes[3] != 'F') return;
        String name = data.optString("filename", "Relatório.pdf").replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "-");
        if (!name.endsWith(".pdf")) name += ".pdf";
        pendingPdf = bytes;
        savePdf.launch(name.substring(0, Math.min(name.length(), 200)));
    }

    /** Google authorization uses the system browser, keeping Google's login outside embedded WebViews. */
    private void connectCalendar() {
        new AlertDialog.Builder(this).setTitle("Conectar Google Agenda")
            .setMessage("Vamos abrir seu espaço no navegador para autorizar o Google. Se necessário, entre com a senha do my space! e toque em Conectar Google Agenda. Depois, volte ao aplicativo.")
            .setNegativeButton("Cancelar", null)
            .setPositiveButton("Continuar", (dialog, which) -> {
                refreshCalendar = true;
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://myspacedc.pages.dev/agenda")));
            }).show();
    }

    /** Flushes session cookies before backgrounding so the owner does not need to sign in on every launch. */
    @Override public void onPause() {
        android.webkit.CookieManager.getInstance().flush();
        super.onPause();
    }

    /** Reloads only after the explicit calendar authorization handoff, preserving ordinary app drafts on resume. */
    @Override public void onResume() {
        super.onResume();
        if (refreshCalendar && getBridge() != null) {
            refreshCalendar = false;
            getBridge().getWebView().loadUrl("https://myspacedc.pages.dev/agenda");
        }
    }
}
