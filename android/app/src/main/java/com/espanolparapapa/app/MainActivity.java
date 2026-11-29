package com.espanolparapapa.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import androidx.webkit.WebViewAssetLoader;

import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;

/**
 * Español para Papá – Android shell.
 * The whole app is the same HTML file as on the computer (assets/app/index.html).
 * This activity only gives it the phone's voice, microphone, speech recognition, translation and file sharing.
 * It loads nothing from the internet and blocks navigation to any web page.
 */
public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
    private static final int REQ_FILE = 11, REQ_MIC = 12, REQ_ASR = 13;
    /* the app is served from this secure in-app address (never the internet) so the microphone works */
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String APP_URL = "https://" + APP_HOST + "/assets/app/index.html";
    private WebViewAssetLoader assetLoader;
    private String asrId;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady = false, ttsInitDone = false;
    private final ArrayList<Runnable> ttsPending = new ArrayList<>();
    private ValueCallback<Uri[]> fileCallback;
    private Runnable micGranted, micDenied;
    private Translator translator;
    private volatile boolean mtReady = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        assetLoader = new WebViewAssetLoader.Builder().addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // the page engine was stopped by Android (low memory): rebuild the screen instead of crashing; progress is saved
                ui.post(MainActivity.this::recreate);
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // only the app's own pages may be shown inside; nothing from the internet
                return !APP_HOST.equals(request.getUrl().getHost());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                ui.post(() -> {
                    boolean audio = false;
                    for (String r : request.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) audio = true;
                    if (!audio) { request.deny(); return; }
                    withMic(() -> request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE}), request::deny);
                });
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "בחר קובץ"), REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        tts = new TextToSpeech(this, this);
        checkTranslationModel();
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(APP_URL);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    // ---------- text to speech ----------
    @Override
    public void onInit(int status) {
        ttsReady = status == TextToSpeech.SUCCESS;
        ttsInitDone = true;
        if (!ttsReady) { for (Runnable r : ttsPending) r.run(); ttsPending.clear(); return; }
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { js("window.__ab&&window.__ab.done(" + q(id) + ")"); }
            @Override public void onError(String id) { js("window.__ab&&window.__ab.done(" + q(id) + ")"); }
            @Override public void onStop(String id, boolean interrupted) { js("window.__ab&&window.__ab.done(" + q(id) + ")"); }
        });
        js("window.__ab&&window.__ab.voices()");
        ArrayList<Runnable> p = new ArrayList<>(ttsPending);
        ttsPending.clear();
        for (Runnable r : p) r.run();
    }

    private void speak(String id, String text, String lang, String rate, String voiceName) {
        if (!ttsInitDone) { ttsPending.add(() -> speak(id, text, lang, rate, voiceName)); return; }
        if (!ttsReady) { js("window.__ab&&window.__ab.done(" + q(id) + ")"); return; }
        Voice chosen = null;
        try {
            Set<Voice> vs = tts.getVoices();
            if (vs != null && voiceName != null && !voiceName.isEmpty()) for (Voice v : vs) if (voiceName.equals(v.getName())) chosen = v;
        } catch (Exception ignored) { }
        if (chosen != null) tts.setVoice(chosen);
        else tts.setLanguage(Locale.forLanguageTag(lang == null || lang.isEmpty() ? "es-ES" : lang));
        float r = 1f;
        try { r = Float.parseFloat(rate); } catch (Exception ignored) { }
        tts.setSpeechRate(Math.max(0.3f, Math.min(2f, r)));
        int res = tts.speak(text, TextToSpeech.QUEUE_ADD, null, id);
        if (res != TextToSpeech.SUCCESS) js("window.__ab&&window.__ab.done(" + q(id) + ")");
    }

    private String voices() {
        JSONArray a = new JSONArray();
        try {
            if (ttsReady && tts.getVoices() != null) for (Voice v : tts.getVoices()) {
                String tag = v.getLocale().toLanguageTag();
                if (tag.startsWith("iw")) tag = "he" + tag.substring(2);
                if (!(tag.startsWith("es") || tag.startsWith("he"))) continue;
                JSONObject o = new JSONObject();
                o.put("name", v.getName());
                o.put("lang", tag);
                o.put("local", !v.isNetworkConnectionRequired());
                a.put(o);
            }
        } catch (Exception ignored) { }
        return a.toString();
    }

    // ---------- microphone permission ----------
    private void withMic(Runnable granted, Runnable denied) {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { granted.run(); return; }
        micGranted = granted;
        micDenied = denied;
        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode != REQ_MIC) return;
        boolean ok = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        Runnable r = ok ? micGranted : micDenied;
        micGranted = null;
        micDenied = null;
        if (r != null) r.run();
    }

    // ---------- speech recognition: Google's standard speech dialog (works on all phones that have the Google app) ----------
    private Intent asrIntent(String lang) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang == null || lang.isEmpty() ? "es-ES" : lang);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
        String l = lang == null || lang.isEmpty() ? "es-ES" : lang;
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, l);
        // Do not force offline: when the phone has no offline pack for a language (often Hebrew), Google's dialog fails with
        // "voice search not available". Google still uses the offline pack by itself when it is installed and there is no network.
        i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, false);
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, lang != null && lang.startsWith("he") ? "דבר בעברית" : "Habla ahora · דבר עכשיו");
        return i;
    }

    private boolean asrPossible() {
        return asrIntent("es-ES").resolveActivity(getPackageManager()) != null || SpeechRecognizer.isRecognitionAvailable(this);
    }

    private void listen(final String id, final String lang) {
        if (asrId != null) js("window.__ab&&window.__ab.asr(" + q(asrId) + ",'[]')");
        asrId = id;
        try {
            startActivityForResult(asrIntent(lang), REQ_ASR);
        } catch (ActivityNotFoundException e) {
            asrId = null;
            js("window.__ab&&window.__ab.err(" + q(id) + ",'unavailable')");
        }
    }

    // ---------- translation (Google ML Kit, runs on the phone after a one-time model download) ----------
    private TranslateRemoteModel model(String lang) { return new TranslateRemoteModel.Builder(lang).build(); }

    private void checkTranslationModel() {
        try {
            RemoteModelManager m = RemoteModelManager.getInstance();
            m.isModelDownloaded(model(TranslateLanguage.HEBREW)).addOnSuccessListener(he ->
                m.isModelDownloaded(model(TranslateLanguage.SPANISH)).addOnSuccessListener(es -> mtReady = he && es));
        } catch (Exception ignored) { }
    }

    private void translate(final String id, final String text) {
        try {
            if (translator == null) {
                TranslatorOptions o = new TranslatorOptions.Builder()
                        .setSourceLanguage(TranslateLanguage.HEBREW).setTargetLanguage(TranslateLanguage.SPANISH).build();
                translator = Translation.getClient(o);
            }
            translator.downloadModelIfNeeded(new DownloadConditions.Builder().build())
                    .addOnSuccessListener(v -> {
                        mtReady = true;
                        translator.translate(text)
                                .addOnSuccessListener(r -> js("window.__ab&&window.__ab.mt(" + q(id) + "," + q(r) + ")"))
                                .addOnFailureListener(e -> js("window.__ab&&window.__ab.mt(" + q(id) + ",null)"));
                    })
                    .addOnFailureListener(e -> js("window.__ab&&window.__ab.mt(" + q(id) + ",null)"));
        } catch (Exception e) {
            js("window.__ab&&window.__ab.mt(" + q(id) + ",null)");
        }
    }

    // ---------- share a file (sync / backup) ----------
    private void share(String name, String content) {
        try {
            File dir = new File(getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) return;
            String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
            if (safe.isEmpty()) safe = "espanol-para-papa.json";
            File f = new File(dir, safe);
            try (FileOutputStream out = new FileOutputStream(f)) { out.write(content.getBytes(StandardCharsets.UTF_8)); }
            Uri u = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("application/json");
            send.putExtra(Intent.EXTRA_STREAM, u);
            send.putExtra(Intent.EXTRA_SUBJECT, safe);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(send, "שלח את הקובץ"));
        } catch (Exception e) {
            js("typeof toast==='function'&&toast('לא הצלחתי לשתף את הקובץ')");
        }
    }

    private void openTtsSettings() {
        try { startActivity(new Intent("com.android.settings.TTS_SETTINGS")); }
        catch (Exception e) {
            try { startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS)); } catch (Exception ignored) { }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_ASR) {
            String id = asrId;
            asrId = null;
            if (id == null) return;
            JSONArray a = new JSONArray();
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (r != null) for (String x : r) a.put(x);
            }
            js("window.__ab&&window.__ab.asr(" + q(id) + "," + q(a.toString()) + ")");
            return;
        }
        if (requestCode != REQ_FILE || fileCallback == null) return;
        Uri[] res = null;
        if (resultCode == RESULT_OK && data != null && data.getData() != null) res = new Uri[]{data.getData()};
        fileCallback.onReceiveValue(res);
        fileCallback = null;
    }

    // ---------- the bridge the web app talks to (window.AndroidBridge) ----------
    private class Bridge {
        @JavascriptInterface public String platform() { return "android"; }
        @JavascriptInterface public String ttsVoices() { return voices(); }
        @JavascriptInterface public void ttsSpeak(String id, String text, String lang, String rate, String voice) { ui.post(() -> speak(id, text, lang, rate, voice)); }
        @JavascriptInterface public void ttsStop() { ui.post(() -> { if (ttsReady) tts.stop(); }); }
        @JavascriptInterface public String asrAvailable(String lang) { return asrPossible() ? "available" : "unavailable"; }
        @JavascriptInterface public void asrStart(String id, String lang) { ui.post(() -> listen(id, lang)); }
        @JavascriptInterface public void asrStop() { }
        @JavascriptInterface public String mtAvailable() { return mtReady ? "available" : "downloadable"; }
        @JavascriptInterface public void mtTranslate(String id, String text) { ui.post(() -> translate(id, text)); }
        @JavascriptInterface public void shareFile(String name, String content) { ui.post(() -> share(name, content)); }
        @JavascriptInterface public void openTtsSettings() { ui.post(MainActivity.this::openTtsSettings); }
        @JavascriptInterface public String gsiAvailable() { return "yes"; }
        @JavascriptInterface public void openUrl(String url) { ui.post(() -> openExternal(url)); }
        @JavascriptInterface public void googleSignIn(String id, String clientId) { ui.post(() -> signIn(id, clientId)); }
        @JavascriptInterface public void googleSignOut() { ui.post(MainActivity.this::signOut); }
    }

    // ---------- Google sign-in (Credential Manager). Returns only an ID token to the web app; no password ever passes here ----------
    private void signIn(final String id, String clientId) {
        try {
            GetSignInWithGoogleOption opt = new GetSignInWithGoogleOption.Builder(clientId).build();
            GetCredentialRequest req = new GetCredentialRequest.Builder().addCredentialOption(opt).build();
            CredentialManager cm = CredentialManager.create(this);
            cm.getCredentialAsync(this, req, new CancellationSignal(), androidx.core.content.ContextCompat.getMainExecutor(this), new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override public void onResult(GetCredentialResponse r) {
                    Credential c = r.getCredential();
                    if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                        try {
                            GoogleIdTokenCredential g = GoogleIdTokenCredential.createFrom(c.getData());
                            js("window.__ab&&window.__ab.gsi(" + q(id) + "," + q(g.getIdToken()) + ",'')");
                            return;
                        } catch (Exception e) { /* fall through */ }
                    }
                    js("window.__ab&&window.__ab.gsi(" + q(id) + ",'','type')");
                }
                @Override public void onError(GetCredentialException e) {
                    String code = e instanceof GetCredentialCancellationException ? "cancel" : e instanceof NoCredentialException ? "noaccount" : "error";
                    js("window.__ab&&window.__ab.gsi(" + q(id) + ",''," + q(code + ":" + e.getClass().getSimpleName() + ":" + String.valueOf(e.getMessage())) + ")");
                }
            });
        } catch (Throwable t) {
            js("window.__ab&&window.__ab.gsi(" + q(id) + ",''," + q("error:" + t.getClass().getSimpleName()) + ")");
        }
    }

    /* only YouTube searches (music suggestions) may be opened, and they open outside the app */
    private void openExternal(String url) {
        try {
            Uri u = Uri.parse(url);
            String host = u.getHost();
            if (!"https".equals(u.getScheme()) || host == null || !(host.equals("www.youtube.com") || host.equals("youtube.com"))) return;
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (Exception e) { /* no app to open it */ }
    }

    private void signOut() {
        try {
            CredentialManager.create(this).clearCredentialStateAsync(new ClearCredentialStateRequest(), new CancellationSignal(), androidx.core.content.ContextCompat.getMainExecutor(this),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override public void onResult(Void v) { }
                    @Override public void onError(ClearCredentialException e) { }
                });
        } catch (Throwable t) { /* ignore */ }
    }

    private static String q(String s) { return JSONObject.quote(s == null ? "" : s); }

    private void js(final String code) { ui.post(() -> { if (web != null) web.evaluateJavascript(code, null); }); }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onPause() {
        if (web != null) web.evaluateJavascript("typeof save==='function'&&save(true)", null);
        if (ttsReady) tts.stop();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        if (translator != null) translator.close();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
