package lt.cardio.kcal300;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioManager;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.IOException;
import java.util.Locale;

/** Показывает тренировку из папки web и даёт ей голос, яркий экран и цвет системных панелей. */
public class MainActivity extends Activity {
    /** Страница живёт по этому адресу, но файлы берутся из самого приложения. Плеерам видео нужен обычный https-адрес. */
    private static final String HOST = "lt.cardio.kcal300";

    private WebView web;
    private String shared;
    private boolean ready;
    private TextToSpeech tts;
    private volatile boolean voice;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        tts = new TextToSpeech(this, status -> {
            if (status != TextToSpeech.SUCCESS) return;
            int r = tts.setLanguage(new Locale("ru", "RU"));
            voice = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
        });

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(0x1a, 0x38, 0xc2));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (!r.isForMainFrame()) return false;
                if (r.hasGesture() && "https".equals(r.getUrl().getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
                    } catch (ActivityNotFoundException ignored) {
                    }
                }
                return true; // внешние страницы открываются в браузере, а не поверх тренировки
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return HOST.equals(r.getUrl().getHost()) ? asset(r.getUrl().getPath()) : null;
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                ready = true;
                passShared();
            }
        });
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
        takeShared(getIntent());
    }

    private WebResourceResponse asset(String path) {
        String name = path == null || path.length() < 2 ? "index.html" : path.substring(1);
        String type = name.endsWith(".html") ? "text/html" : name.endsWith(".js") ? "text/javascript"
                : name.endsWith(".ttf") ? "font/ttf" : "application/octet-stream";
        try {
            return new WebResourceResponse(type, "utf-8", getAssets().open(name));
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
        }
    }

    /** Ссылка на ролик, присланная из VK или браузера через «Поделиться». */
    private void takeShared(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return;
        shared = i.getStringExtra(Intent.EXTRA_TEXT);
        i.setAction(Intent.ACTION_MAIN);
        passShared();
    }

    private void passShared() {
        if (!ready || shared == null) return;
        web.evaluateJavascript("addVideos(" + JSONObject.quote(shared) + ")", null);
        shared = null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        takeShared(i);
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        tts.shutdown();
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.appBack&&appBack()", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    private final class Bridge {
        @JavascriptInterface
        public void say(String text) {
            if (voice) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "cue");
        }

        @JavascriptInterface
        public void hush() {
            tts.stop();
        }

        @JavascriptInterface
        public void awake(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public void bars(boolean yellow) {
            runOnUiThread(() -> {
                getWindow().setStatusBarColor(Color.parseColor(yellow ? "#ffcf33" : "#2145e0"));
                getWindow().setNavigationBarColor(Color.parseColor(yellow ? "#f6be20" : "#1a38c2"));
                int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                getWindow().getDecorView().setSystemUiVisibility(yellow ? light : 0);
            });
        }
    }
}
