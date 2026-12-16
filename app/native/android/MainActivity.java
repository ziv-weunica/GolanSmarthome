package com.golan.smarthome;

import android.content.Context;
import android.content.Intent;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.TextureView;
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
import androidx.media3.common.VideoSize;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.AspectRatioFrameLayout;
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
        keepLink(getIntent());
        hideSystemBars();
    }

    // golan-smarthome://spotify-callback?code=… : the Spotify login coming back from the browser.
    // Kept until the web app takes it (cold start), and also announced to an already loaded page.
    private volatile String pendingLink = null;

    private boolean keepLink(Intent intent) {
        Uri u = intent == null ? null : intent.getData();
        if (u == null || !"golan-smarthome".equals(u.getScheme())) return false;
        pendingLink = u.toString();
        return true;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (!keepLink(intent)) return;
        String js = "window.dispatchEvent(new CustomEvent('golan-link',{detail:" + JSONObject.quote(pendingLink) + "}))";
        bridge.getWebView().post(() -> bridge.getWebView().evaluateJavascript(js, null));
    }

    // ---- Live TV: a native player (Media3 / ExoPlayer, the engine IPTV apps use) ----
    // The WebView can't play most IPTV streams (HLS / MPEG-TS, servers that want a player user agent),
    // so the web app places this native view over its video box (window.GolanNative.video*) and gets
    // its state back through window.__golanVideo({ type, ... }).
    private static final String DEFAULT_UA = "VLC/3.0.20 LibVLC/3.0.20";
    private FrameLayout videoLayer;
    // The video box: black, with the picture (a TextureView, drawn like any other view, so it can't end up
    // behind the WebView the way a SurfaceView can) kept at its aspect ratio inside it.
    private FrameLayout videoView;
    private AspectRatioFrameLayout videoAspect;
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
            videoLayer.setLayoutDirection(View.LAYOUT_DIRECTION_LTR); // pixel positions from the web page are left-based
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
        videoView = new FrameLayout(this);
        videoView.setBackgroundColor(Color.BLACK);
        videoView.setKeepScreenOn(true);
        videoView.setOnClickListener(v -> videoEvent("{type:'tap'}"));
        videoAspect = new AspectRatioFrameLayout(this);
        videoAspect.setResizeMode(AspectRatioFrameLayout.RESIZE_MODE_FIT);
        TextureView tv = new TextureView(this);
        videoAspect.addView(tv, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        videoView.addView(videoAspect, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT, Gravity.CENTER));
        // The view must stay attached and drawn for the picture to have a surface: until the first frame it
        // is fully transparent (alpha 0), so the web app's "loading…" shows through.
        videoView.setAlpha(0f);
        videoLayer.addView(videoView, videoParams());
        player.setVideoTextureView(tv);
        player.addListener(new Player.Listener() {
            @Override
            public void onRenderedFirstFrame() {
                if (videoView != null) videoView.setAlpha(1f);
            }
            @Override
            public void onVideoSizeChanged(VideoSize v) {
                if (videoAspect != null && v.width > 0 && v.height > 0) videoAspect.setAspectRatio(v.width * v.pixelWidthHeightRatio / v.height);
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
                if (videoView != null) videoView.setAlpha(0f);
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
        // Explicit top-left: the default gravity is "start", which on a Hebrew (RTL) tablet is the RIGHT edge,
        // and leftMargin is then ignored, so the video sat over the side navigation instead of its box.
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.max(1, rw), Math.max(1, rh), Gravity.TOP | Gravity.LEFT);
        lp.leftMargin = rx;
        lp.topMargin = ry;
        return lp;
    }

    private void videoRelease() {
        if (player != null) { player.release(); player = null; }
        if (videoView != null) { videoLayer.removeView(videoView); videoView = null; videoAspect = null; }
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
        // The Spotify login page, in the system browser (https only).
        @JavascriptInterface
        public boolean openUrl(String url) {
            if (url == null || !url.startsWith("https://")) return false;
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        // The pending golan-smarthome:// link, once (then cleared).
        @JavascriptInterface
        public String takeLink() {
            String l = pendingLink;
            pendingLink = null;
            return l == null ? "" : l;
        }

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
