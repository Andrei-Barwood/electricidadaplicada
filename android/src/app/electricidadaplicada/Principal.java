package app.electricidadaplicada;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.MimeTypeMap;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

import org.json.JSONException;
import org.json.JSONObject;

/** La app: una vista web que lee el sitio desde adentro del paquete. No pide permiso de internet. */
public final class Principal extends Activity {
    /** Dominio que Android reserva para esto. Da un origen seguro y fijo, y con él se guardan los datos: no cambiarlo. */
    private static final String CASA = "appassets.androidplatform.net";
    /** Desde GUARDAR en adelante, cada guardado usa un número propio: así dos seguidos no se mezclan. */
    private static final int ELEGIR = 1, GUARDAR = 100;
    private static final Map<String, String> TIPOS = new HashMap<>();

    static {
        String[] t = {"html", "text/html", "css", "text/css", "js", "text/javascript", "mjs", "text/javascript", "wasm", "application/wasm", "json", "application/json", "txt", "text/plain",
            "md", "text/plain", "svg", "image/svg+xml", "png", "image/png", "jpg", "image/jpeg", "jpeg", "image/jpeg", "webp", "image/webp",
            "woff2", "font/woff2"};
        for (int i = 0; i < t.length; i += 2) TIPOS.put(t[i], t[i + 1]);
    }

    private WebView web, hoja;
    private ValueCallback<Uri[]> elegidos;
    private Uri foto;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        // Para las pruebas automáticas. Solo lo alcanza quien tenga el teléfono conectado con depuración USB
        if (getIntent().getBooleanExtra("depurar", false)) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fondo));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);
        WebSettings a = web.getSettings();
        a.setJavaScriptEnabled(true);
        a.setDomStorageEnabled(true);
        a.setUseWideViewPort(true);
        a.setLoadWithOverviewMode(true);
        a.setBuiltInZoomControls(true);
        a.setDisplayZoomControls(false);
        a.setAllowFileAccess(false);
        a.setAllowContentAccess(false);
        web.addJavascriptInterface(new Telefono(), "Telefono");
        web.setWebViewClient(new Paginas());
        web.setWebChromeClient(new Dialogos());
        if (estado == null || web.restoreState(estado) == null) web.loadUrl("https://" + CASA + "/index.html");
    }

    /** update.py la abre pidiendo que muestre cómo quedaron los datos. Si ya estaba abierta, llega por aquí. */
    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (i.getBooleanExtra("verificar", false)) web.evaluateJavascript("window.revisarDatos && revisarDatos()", null);
    }

    @Override
    protected void onSaveInstanceState(Bundle estado) {
        super.onSaveInstanceState(estado);
        web.saveState(estado);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private void avisar(String texto) {
        Toast.makeText(this, texto, Toast.LENGTH_LONG).show();
    }

    private static String extension(String nombre) {
        return nombre.substring(nombre.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
    }

    private static void copiar(InputStream de, OutputStream a) throws IOException {
        byte[] b = new byte[65536];
        for (int n; (n = de.read(b)) > 0; ) a.write(b, 0, n);
    }

    // ---------- Páginas ----------

    private final class Paginas extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!CASA.equals(u.getHost())) return respuesta(403, "text/plain", new ByteArrayInputStream(new byte[0]));
            String ruta = u.getPath() == null || u.getPath().endsWith("/") ? u.getPath() + "index.html" : u.getPath();
            try {
                String tipo = TIPOS.get(extension(ruta));
                return respuesta(200, tipo == null ? "application/octet-stream" : tipo, getAssets().open("sitio" + ruta));
            } catch (IOException e) {
                return respuesta(404, "text/plain", new ByteArrayInputStream(("No existe " + ruta).getBytes()));
            }
        }

        private WebResourceResponse respuesta(int estado, String tipo, InputStream datos) {
            Map<String, String> cabeza = new HashMap<>();
            cabeza.put("Cache-Control", "no-cache"); // al actualizar la app no deben quedar páginas viejas
            return new WebResourceResponse(tipo, tipo.startsWith("text/") ? "utf-8" : null, estado, estado == 200 ? "OK" : "Error", cabeza, datos);
        }

        /** Los enlaces a internet, al correo o a WhatsApp se abren en su propia app. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (CASA.equals(r.getUrl().getHost())) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
            } catch (ActivityNotFoundException e) {
                avisar("No hay una app para abrir " + r.getUrl());
            }
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            recreate(); // Android cerró la vista por falta de memoria: se abre de nuevo en vez de caerse
            return true;
        }
    }

    // ---------- Diálogos y archivos que elige la persona ----------

    private final class Dialogos extends WebChromeClient {
        private boolean preguntar(String texto, JsResult r, boolean cancelar) {
            AlertDialog.Builder d = new AlertDialog.Builder(Principal.this).setMessage(texto)
                .setPositiveButton(android.R.string.ok, (x, n) -> r.confirm()).setOnCancelListener(x -> r.cancel());
            if (cancelar) d.setNegativeButton(android.R.string.cancel, (x, n) -> r.cancel());
            d.show();
            return true;
        }

        @Override
        public boolean onJsAlert(WebView v, String url, String texto, JsResult r) {
            return preguntar(texto, r, false);
        }

        @Override
        public boolean onJsConfirm(WebView v, String url, String texto, JsResult r) {
            return preguntar(texto, r, true);
        }

        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cuando, FileChooserParams p) {
            if (elegidos != null) elegidos.onReceiveValue(null);
            elegidos = cuando;
            String[] tipos = p.getAcceptTypes();
            boolean imagen = tipos != null && tipos.length > 0 && tipos[0].startsWith("image/");
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(imagen ? "image/*" : "*/*")
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            Intent menu = Intent.createChooser(i, null);
            // Para la verificación en terreno: sacar la foto en el momento. Queda también en la galería
            if (imagen && Build.VERSION.SDK_INT >= 29) {
                ContentValues datos = new ContentValues();
                datos.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                foto = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, datos);
                Intent camara = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, foto)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                camara.setClipData(android.content.ClipData.newRawUri(null, foto));
                menu.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] {camara});
            }
            try {
                startActivityForResult(menu, ELEGIR);
            } catch (ActivityNotFoundException e) {
                onActivityResult(ELEGIR, RESULT_CANCELED, null);
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int que, int como, Intent datos) {
        if (que == ELEGIR) {
            Uri[] lista = null;
            if (como == RESULT_OK && datos != null && datos.getClipData() != null && datos.getClipData().getItemCount() > 0) {
                lista = new Uri[datos.getClipData().getItemCount()];
                for (int i = 0; i < lista.length; i++) lista[i] = datos.getClipData().getItemAt(i).getUri();
            } else if (como == RESULT_OK && datos != null && datos.getData() != null) {
                lista = new Uri[] {datos.getData()};
            } else if (como == RESULT_OK && foto != null) {
                lista = new Uri[] {foto}; // la cámara no devuelve nada: escribió donde se le pidió
                foto = null;
            }
            if (foto != null) getContentResolver().delete(foto, null, null); // no se usó la cámara: se borra el lugar vacío
            foto = null;
            if (elegidos != null) elegidos.onReceiveValue(lista);
            elegidos = null;
        } else if (que >= GUARDAR) {
            File listo = porGuardar(que);
            if (como == RESULT_OK && datos != null && datos.getData() != null) {
                try (InputStream de = new FileInputStream(listo); OutputStream a = getContentResolver().openOutputStream(datos.getData(), "wt")) {
                    copiar(de, a);
                    avisar("Guardado");
                } catch (IOException | RuntimeException e) {
                    avisar("No se pudo guardar: " + e.getMessage());
                }
            }
            listo.delete();
        }
    }

    /** El archivo espera en el caché mientras se elige la carpeta. Se encuentra por su número aunque Android haya reiniciado la app. */
    private File porGuardar(int numero) {
        return new File(getCacheDir(), "guardar-" + numero);
    }

    // ---------- Lo que llama android/web/app.js ----------

    /** El resumen de los datos que compara android/web/app.js. Va aparte de ellos, para notar si faltan. */
    private SharedPreferences registro() {
        return getSharedPreferences("registro", MODE_PRIVATE);
    }

    private PackageInfo paquete() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0);
        } catch (PackageManager.NameNotFoundException e) {
            throw new IllegalStateException(e); // es esta misma app
        }
    }

    private final class Telefono {
        private int numero = GUARDAR + (int) (System.currentTimeMillis() / 1000 % 60000); // Android admite hasta 65535
        private String nombre;
        private OutputStream salida;

        @JavascriptInterface
        public void empezar(String como) throws IOException {
            if (salida != null) salida.close();
            nombre = new File(como).getName();
            salida = new FileOutputStream(porGuardar(++numero));
        }

        @JavascriptInterface
        public void trozo(String base64) throws IOException {
            salida.write(Base64.decode(base64, Base64.DEFAULT));
        }

        @JavascriptInterface
        public void terminar() throws IOException {
            salida.close();
            salida = null;
            int este = numero;
            String titulo = nombre, tipo = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension(titulo));
            runOnUiThread(() -> {
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(tipo == null ? "application/octet-stream" : tipo).putExtra(Intent.EXTRA_TITLE, titulo), este);
                } catch (ActivityNotFoundException e) {
                    avisar("Este teléfono no tiene dónde guardar archivos");
                }
            });
        }

        /** Lo que hace falta para comparar los datos de antes y después de actualizar. */
        @JavascriptInterface
        public String previa() throws JSONException {
            PackageInfo p = paquete();
            SharedPreferences r = registro();
            return new JSONObject().put("version", p.versionName).put("actualizada", r.getLong("revisada", 0) != p.lastUpdateTime)
                .put("pedida", getIntent().getBooleanExtra("verificar", false)).put("antes", r.getString("antes", ""))
                .put("resultado", r.getString("resultado", "")).toString();
        }

        @JavascriptInterface
        public void anotar(String resumen) {
            registro().edit().putString("antes", resumen).apply();
        }

        @JavascriptInterface
        public void revisado(String resultado) {
            registro().edit().putLong("revisada", paquete().lastUpdateTime).putString("resultado", resultado).commit();
            getIntent().removeExtra("verificar");
        }

        @JavascriptInterface
        public void decir(String texto) {
            runOnUiThread(() -> avisar(texto));
        }

        /** Con texto, imprime ese documento. Sin texto, la página que se está viendo. */
        @JavascriptInterface
        public void imprimir(String html) {
            runOnUiThread(() -> {
                if (html.isEmpty()) {
                    mandar(web);
                    return;
                }
                hoja = new WebView(Principal.this); // se conserva: la impresión la sigue usando
                hoja.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView v, String url) {
                        mandar(v);
                    }
                });
                hoja.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
            });
        }

        private void mandar(WebView v) {
            String nombre = getString(R.string.nombre);
            getSystemService(PrintManager.class).print(nombre, v.createPrintDocumentAdapter(nombre), new PrintAttributes.Builder().build());
        }
    }
}
