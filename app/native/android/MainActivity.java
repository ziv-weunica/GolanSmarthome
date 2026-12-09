package com.golan.smarthome;

import android.content.Context;
import android.content.Intent;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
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

    // Exposed to JavaScript. Only opens apps by package name; the package must also be listed in the
    // manifest's <queries> (added by the APK workflow), or Android 11+ hides it.
    public class NativeBridge {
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
