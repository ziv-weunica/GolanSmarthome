package com.golan.smarthome;

import android.content.Context;
import android.content.Intent;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.PlayerView;
import com.getcapacitor.BridgeActivity;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

// Kiosk behavior for the wall tablet. Copied over the generated MainActivity by the APK workflow.
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Screen never sleeps while the app is open (the app's own screensaver takes over).
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // Back button does nothing, so the app can't be closed by accident.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {}
        });
        // window.GolanNative.openApp(pkg) for the web app (e.g. the VicoHome camera app).
        bridge.getWebView().addJavascriptInterface(new NativeBridge(), "GolanNative");
        hideSystemBars();
    }

    // ---- Live TV: a native player (Media3 / ExoPlayer, the engine IPTV apps use) ----
    // The WebView can't play most IPTV streams (HLS / MPEG-TS, servers that want a player user agent),
    // so the web app places this native view over its video box (window.GolanNative.video*) and gets
    // its state back through window.__golanVideo({ type, ... }).
    private static final String DEFAULT_UA = "VLC/3.0.20 LibVLC/3.0.20";
    private FrameLayout videoLayer;
    private PlayerView videoView;
    private ExoPlayer player;
    private int rx, ry, rw = 1, rh = 1; // last video box from the web app

    private void videoEvent(String json) {
        runOnUiThread(() -> bridge.getWebView().evaluateJavascript("window.__golanVideo&&window.__golanVideo(" + json + ")", null));
    }

    private void videoStart(String url, String ua, String referer) {
        videoRelease();
        if (videoLayer == null) {
            // A full-screen layer above the WebView that only the video view itself takes touches in.
            videoLayer = new FrameLayout(this);
            addContentView(videoLayer, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        }
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
            .setUserAgent(ua == null || ua.isEmpty() ? DEFAULT_UA : ua)
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(15000).setReadTimeoutMs(20000);
        if (referer != null && !referer.isEmpty()) {
            Map<String, String> h = new HashMap<>();
            h.put("Referer", referer);
            http.setDefaultRequestProperties(h);
        }
        player = new ExoPlayer.Builder(this).setMediaSourceFactory(new DefaultMediaSourceFactory(http)).build();
        videoView = new PlayerView(this);
        videoView.setUseController(false);
        videoView.setShutterBackgroundColor(Color.BLACK);
        videoView.setBackgroundColor(Color.BLACK);
        videoView.setResizeMode(AspectRatioFrameLayout.RESIZE_MODE_FIT);
        videoView.setKeepScreenOn(true);
        videoView.setPlayer(player);
        videoView.setVisibility(View.GONE); // shown on the first frame; until then the web app shows "loading"
        videoView.setOnClickListener(v -> videoEvent("{type:'tap'}"));
        videoLayer.addView(videoView, videoParams());
        player.addListener(new Player.Listener() {
            @Override
            public void onRenderedFirstFrame() {
                if (videoView != null) videoView.setVisibility(View.VISIBLE);
            }
            @Override
            public void onPlaybackStateChanged(int state) {
                videoEvent("{type:'state',state:'" + (state == Player.STATE_BUFFERING ? "buffering" : state == Player.STATE_READY ? "ready" : state == Player.STATE_ENDED ? "ended" : "idle") + "'}");
            }
            @Override
            public void onIsPlayingChanged(boolean playing) {
                if (playing) videoEvent("{type:'state',state:'playing'}");
            }
            @Override
            public void onPlayerError(PlaybackException e) {
                if (videoView != null) videoView.setVisibility(View.GONE);
                videoEvent("{type:'error',code:" + e.errorCode + ",name:" + JSONObject.quote(e.getErrorCodeName()) + "}");
            }
        });
        MediaItem.Builder item = new MediaItem.Builder().setUri(Uri.parse(url));
        if (url.toLowerCase().contains(".m3u8") || url.toLowerCase().contains("m3u8")) item.setMimeType(MimeTypes.APPLICATION_M3U8);
        player.setMediaItem(item.build());
        player.prepare();
        player.setPlayWhenReady(true);
    }

    private FrameLayout.LayoutParams videoParams() {
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.max(1, rw), Math.max(1, rh));
        lp.leftMargin = rx;
        lp.topMargin = ry;
        return lp;
    }

    private void videoRelease() {
        if (player != null) { player.release(); player = null; }
        if (videoView != null) { videoLayer.removeView(videoView); videoView = null; }
    }

    @Override
    public void onPause() {
        super.onPause();
        // App in the background: stop the stream (the web app shows it as paused).
        if (player != null && player.getPlayWhenReady()) { player.setPlayWhenReady(false); videoEvent("{type:'paused'}"); }
    }

    @Override
    public void onDestroy() {
        videoRelease();
        super.onDestroy();
    }

    // Exposed to JavaScript. Only opens apps by package name; the package must also be listed in the
    // manifest's <queries> (added by the APK workflow), or Android 11+ hides it.
    public class NativeBridge {
        // Live TV (see videoStart). Rect in physical pixels of the WebView (CSS px × devicePixelRatio).
        @JavascriptInterface
        public void videoPlay(String url, String ua, String referer) {
            if (url == null || url.isEmpty()) return;
            runOnUiThread(() -> videoStart(url, ua, referer));
        }

        @JavascriptInterface
        public void videoRect(int x, int y, int w, int h) {
            runOnUiThread(() -> {
                rx = x; ry = y; rw = w; rh = h;
                if (videoView != null) videoView.setLayoutParams(videoParams());
            });
        }

        @JavascriptInterface
        public void videoPause(boolean paused) {
            runOnUiThread(() -> {
                if (player == null) return;
                // After a failed stream, "play" tries it again.
                if (!paused && player.getPlayerError() != null) player.prepare();
                player.setPlayWhenReady(!paused);
            });
        }

        @JavascriptInterface
        public void videoVolume(float v) {
            runOnUiThread(() -> { if (player != null) player.setVolume(Math.max(0f, Math.min(1f, v))); });
        }

        @JavascriptInterface
        public void videoStop() {
            runOnUiThread(() -> videoRelease());
        }

        @JavascriptInterface
        public boolean openApp(String pkg) {
            if (pkg == null || pkg.isEmpty()) return false;
            Intent i = getPackageManager().getLaunchIntentForPackage(pkg);
            if (i == null) return false;
            // A separate task: Android's Back in that app returns here (our app stays in the recents).
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                startActivity(i);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        // The audio outputs Android has right now (type + product name), as JSON, so the media screen can
        // show where the sound goes: a connected Bluetooth speaker takes media over the built-in speaker.
        @JavascriptInterface
        public String audioOutputs() {
            JSONArray out = new JSONArray();
            try {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                    JSONObject o = new JSONObject();
                    o.put("type", d.getType());
                    CharSequence n = d.getProductName();
                    o.put("name", n == null ? "" : n.toString());
                    out.put(o);
                }
            } catch (Exception e) {
                // empty list: the web side then shows a generic label
            }
            return out.toString();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    // Immersive full screen: status and navigation bars hidden; a swipe from the edge shows them briefly.
    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
