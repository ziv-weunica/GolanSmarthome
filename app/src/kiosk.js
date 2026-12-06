import { useEffect } from 'react';

// Inside the Android APK, Capacitor injects window.Capacitor (no import needed).
export const isNative = () => !!window.Capacitor?.isNativePlatform?.();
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
