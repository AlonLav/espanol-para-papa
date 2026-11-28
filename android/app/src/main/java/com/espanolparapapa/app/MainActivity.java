package com.espanolparapapa.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;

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
    private static final int REQ_FILE = 11, REQ_MIC = 12;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private SpeechRecognizer recognizer;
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
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // only the app's own local file may be shown inside
                return !"file".equals(request.getUrl().getScheme());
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
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl("file:///android_asset/app/index.html");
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
        if (!ttsReady) return;
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { js("window.__ab&&window.__ab.done(" + q(id) + ")"); }
            @Override public void onError(String id) { js("window.__ab&&window.__ab.done(" + q(id) + ")"); }
            @Override public void onStop(String id, boolean interrupted) { js("window.__ab&&window.__ab.done(" + q(id) + ")"); }
        });
        js("window.__ab&&window.__ab.voices()");
    }

    private void speak(String id, String text, String lang, String rate, String voiceName) {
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

    // ---------- speech recognition ----------
    private void listen(final String id, final String lang) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { js("window.__ab&&window.__ab.err(" + q(id) + ",'unavailable')"); return; }
        if (recognizer != null) { recognizer.destroy(); recognizer = null; }
        recognizer = SpeechRecognizer.createSpeechRecognizer(this);
        recognizer.setRecognitionListener(new RecognitionListener() {
            private boolean sent = false;
            @Override public void onReadyForSpeech(Bundle b) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onPartialResults(Bundle b) { }
            @Override public void onEvent(int t, Bundle b) { }
            @Override public void onResults(Bundle b) {
                if (sent) return;
                sent = true;
                ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                JSONArray a = new JSONArray();
                if (r != null) for (String x : r) a.put(x);
                js("window.__ab&&window.__ab.asr(" + q(id) + "," + q(a.toString()) + ")");
            }
            @Override public void onError(int e) {
                if (sent) return;
                sent = true;
                if (e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) js("window.__ab&&window.__ab.asr(" + q(id) + ",'[]')");
                else js("window.__ab&&window.__ab.err(" + q(id) + "," + q(e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed" : "error-" + e) + ")");
            }
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang == null || lang.isEmpty() ? "es-ES" : lang);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
        i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        recognizer.startListening(i);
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
        @JavascriptInterface public String asrAvailable(String lang) { return SpeechRecognizer.isRecognitionAvailable(MainActivity.this) ? "available" : "unavailable"; }
        @JavascriptInterface public void asrStart(String id, String lang) {
            ui.post(() -> withMic(() -> listen(id, lang), () -> js("window.__ab&&window.__ab.err(" + q(id) + ",'not-allowed')")));
        }
        @JavascriptInterface public void asrStop() { ui.post(() -> { if (recognizer != null) recognizer.stopListening(); }); }
        @JavascriptInterface public String mtAvailable() { return mtReady ? "available" : "downloadable"; }
        @JavascriptInterface public void mtTranslate(String id, String text) { ui.post(() -> translate(id, text)); }
        @JavascriptInterface public void shareFile(String name, String content) { ui.post(() -> share(name, content)); }
        @JavascriptInterface public void openTtsSettings() { ui.post(MainActivity.this::openTtsSettings); }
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
        if (recognizer != null) recognizer.destroy();
        if (translator != null) translator.close();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
