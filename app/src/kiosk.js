import { useEffect } from 'react';

// Inside the Android APK, Capacitor injects window.Capacitor (no import needed).
export const isNative = () => !!window.Capacitor?.isNativePlatform?.();
// Can this build reach Shelly devices on the LAN over plain http? The APK can (native HTTP, no CORS);
// so can the Mac test app (Electron, web security off). A normal browser on the HTTPS site cannot.
export const canLan = () => isNative() || /Electron\//.test(navigator.userAgent || '');
// Open another installed Android app by package name (APK only; see native/android/MainActivity.java).
// Returns false when not in the APK or when the app is not installed.
// Opens an https page in the system browser (APK only): the Spotify login.
export const openUrl = (url) => { try { return !!window.GolanNative?.openUrl?.(url); } catch { return false; } };
// A golan-smarthome:// link that started or resumed the APK (the Spotify login coming back), once.
export const takeLink = () => { try { return window.GolanNative?.takeLink?.() || ''; } catch { return ''; } };
export const openApp = (pkg) => { try { return !!window.GolanNative?.openApp?.(pkg); } catch { return false; } };
// Kiosk = full-screen tablet mode: always in the APK, or in a browser with ?kiosk in the URL.
export const isKiosk = () => isNative() || new URLSearchParams(window.location.search).has('kiosk');

// Night dimming window: 23:00–06:00.
export const isNight = (d) => d.getHours() >= 23 || d.getHours() < 6;

// Browser kiosk: keep the screen awake and go full screen on the first tap.
// In the APK the native MainActivity does both (FLAG_KEEP_SCREEN_ON + immersive mode).
export function useKiosk(enabled) {
  useEffect(() => {
    if (!enabled || isNative()) return;
    let lock = null;
    const wake = async () => { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {} };
    const onVis = () => { if (document.visibilityState === 'visible') wake(); };
    // requestFullscreen needs a user gesture; 'click' counts for touch and mouse.
    const onClick = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); wake(); };
    wake();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('click', onClick);
      lock?.release?.().catch(() => {});
    };
  }, [enabled]);
}
