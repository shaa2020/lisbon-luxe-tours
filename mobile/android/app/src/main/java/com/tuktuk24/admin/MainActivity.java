package com.tuktuk24.admin;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ProgressBar;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Set;

/** The TukTuk24 admin panel in its own window. The website does the work; this adds what a phone needs. */
public class MainActivity extends Activity {
    private static final int PICK_FILE = 1;
    private static final int SAVE_FILE = 2;

    private WebView web;
    private View offline;
    private ProgressBar progress;
    private boolean failed;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingSave;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.main);
        web = findViewById(R.id.web);
        offline = findViewById(R.id.offline);
        progress = findViewById(R.id.progress);
        findViewById(R.id.retry).setOnClickListener(v -> retry());

        if (Build.VERSION.SDK_INT >= 30) {
            // Android 15 draws apps under the system bars and keyboard; keep the page clear of them.
            findViewById(R.id.root).setOnApplyWindowInsetsListener((v, insets) -> {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
            getWindow().setDecorFitsSystemWindows(false);
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }

        setUpWeb();
        if (state == null || web.restoreState(state) == null) web.loadUrl(Links.HOME);
    }

    private void setUpWeb() {
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString() + " TukTuk24App/1");
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);

        // Only pages from our own site get the bridge.
        Set<String> origins = Collections.singleton(Links.ORIGIN);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)
                && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addWebMessageListener(web, "TukTuk24App", origins,
                    (view, message, origin, mainFrame, reply) -> {
                        if (mainFrame) onPageMessage(message.getData());
                    });
            WebViewCompat.addDocumentStartJavaScript(web, readBridge(), origins);
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (!request.isForMainFrame() || Links.isOurs(url)) return false;
                openOutside(url);
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap icon) {
                failed = false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (!failed) offline.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                failed = true;
                offline.setVisibility(View.VISIBLE);
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // Android stopped the page to free memory: start again instead of crashing.
                recreate();
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int value) {
                progress.setProgress(value);
                progress.setVisibility(value < 100 ? View.VISIBLE : View.GONE);
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean dialog, boolean userGesture, Message result) {
                // Links that open a new tab (WhatsApp, maps, guest pages) go to their own app or the browser.
                if (!userGesture) return false;
                WebView popup = new WebView(MainActivity.this);
                popup.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                        openOutside(request.getUrl().toString());
                        v.post(v::destroy);
                        return true;
                    }
                });
                ((WebView.WebViewTransport) result.obj).setWebView(popup);
                result.sendToTarget();
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    Intent pick = params.createIntent();
                    pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
                            params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    startActivityForResult(pick, PICK_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    toast(getString(R.string.no_app));
                    return false;
                }
                return true;
            }
        });

        web.setDownloadListener((url, agent, disposition, mime, length) -> openOutside(url));
    }

    private void onPageMessage(String json) {
        try {
            JSONObject message = new JSONObject(json);
            switch (message.getString("type")) {
                case "copy":
                    getSystemService(ClipboardManager.class).setPrimaryClip(
                            ClipData.newPlainText(getString(R.string.app_name), message.getString("text")));
                    break;
                case "print":
                    getSystemService(PrintManager.class).print(getString(R.string.app_name),
                            web.createPrintDocumentAdapter(getString(R.string.app_name)),
                            new PrintAttributes.Builder().build());
                    break;
                case "save":
                    save(Links.safeFileName(message.getString("name")), message.optString("mime"),
                            Base64.decode(message.getString("data"), Base64.DEFAULT));
                    break;
                default:
                    break;
            }
        } catch (Exception e) {
            toast(getString(R.string.save_failed));
        }
    }

    private void save(String name, String mime, byte[] data) throws IOException {
        int extra = mime.indexOf(';');
        String type = extra > 0 ? mime.substring(0, extra) : mime;
        if (type.isEmpty()) type = "application/octet-stream";

        if (Build.VERSION.SDK_INT < 29) {
            // Older phones: let the person choose the place, so no storage permission is needed.
            pendingSave = data;
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(type)
                    .putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
            return;
        }
        ContentResolver resolver = getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, type);
        Uri file = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (file == null) throw new IOException("no download entry");
        write(file, data);
        toast(getString(R.string.saved, "Downloads/" + name));
    }

    private void write(Uri file, byte[] data) throws IOException {
        try (OutputStream out = getContentResolver().openOutputStream(file)) {
            if (out == null) throw new IOException("no stream");
            out.write(data);
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(picked(result, data));
            fileCallback = null;
        } else if (request == SAVE_FILE && pendingSave != null) {
            byte[] bytes = pendingSave;
            pendingSave = null;
            if (result != RESULT_OK || data == null || data.getData() == null) return;
            try {
                write(data.getData(), bytes);
                toast(getString(R.string.saved, "").trim());
            } catch (IOException e) {
                toast(getString(R.string.save_failed));
            }
        }
    }

    private static Uri[] picked(int result, Intent data) {
        ClipData clip = data == null ? null : data.getClipData();
        if (result != RESULT_OK || clip == null) return WebChromeClient.FileChooserParams.parseResult(result, data);
        Uri[] files = new Uri[clip.getItemCount()];
        for (int i = 0; i < files.length; i++) files[i] = clip.getItemAt(i).getUri();
        return files;
    }

    private void openOutside(String url) {
        if (!Links.mayOpenOutside(url)) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException e) {
            toast(getString(R.string.no_app));
        }
    }

    private void retry() {
        if (web.getUrl() == null) web.loadUrl(Links.HOME);
        else web.reload();
    }

    private void goBack() {
        if (web.canGoBack() && !Links.isStart(web.getUrl())) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        goBack();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private String readBridge() {
        try (InputStream in = getResources().openRawResource(R.raw.bridge)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "";
        }
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }
}
