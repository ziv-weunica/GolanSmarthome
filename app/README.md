# Golan Smart Home (tablet, RTL Hebrew)

React + Vite implementation of the Claude Design handoff (`../project/Golan Smart Home.dc.html`).

    npm install && npm run dev      # or: npm run build

## Home Assistant
Settings → כללי → Home Assistant: enter the URL and a long-lived access token (live state over WebSocket, commands via REST).
Settings → ניהול התקנים: set each light / shade / camera `entity_id` (light.*, cover.*, camera.*). Media player and alarm panel entities are in the same HA card.
With no URL/token the app runs on local mock state. Config is stored in localStorage (the token too, so use a dedicated token).
Home Assistant must allow the app's origin (`http: cors_allowed_origins`).

## Radio
- Radio stations stream live on the tablet's own speaker (not through Home Assistant). Stream URLs are in `app/src/data.js` → `STATIONS` (`url`).
- The radio never starts by itself when the app opens; it plays only after a tap on a station / play, or a scene (e.g. ערב).
- TV channels and apps still go to the Home Assistant media player.

## Tablet kiosk mode
- On automatically inside the Android APK; in a browser add `?kiosk` to the URL (e.g. `https://ziv-weunica.github.io/GolanSmarthome/?kiosk`).
- The device frame disappears: the 1280×800 screen fills the display, scaled up or down to fit.
- The screen stays on and full screen. In the APK this is native (keep-screen-on + immersive mode); in a browser it uses the Wake Lock API and enters full screen on the first tap.
- APK only: the screen is locked to landscape and the Back button is disabled, so the app can't be closed by accident.
- Settings → "מצב לילה אוטומטי" dims the screen between 23:00 and 06:00 (touches still work). "שומר מסך אוטומטי" opens the screensaver after 2 minutes without a touch.

## Android APK
- Built by `.github/workflows/android.yml` on every push to `main` and every PR that touches `app/`, or manually (Actions → Build Android APK → Run workflow).
- Download: open the workflow run → Artifacts → `golan-smart-home-apk` (a zip with `app-debug.apk`). Copy it to the tablet and install it (allow "install unknown apps" for the file manager/browser you use).
- Capacitor is installed only in CI, so `package.json` and the web build/GitHub Pages are unchanged. The `android/` project is generated fresh on each build (it is git-ignored); native kiosk tweaks live in `native/android/` and are copied in by the workflow.
- Inside the APK the page origin is `http://localhost`: add it to Home Assistant `http: cors_allowed_origins`.
- The APK can reach Home Assistant over plain `http://` on the local network (cleartext and mixed content are allowed).

## Mac app (for testing before the tablet)
- Built by `.github/workflows/mac.yml` (same triggers as the APK). Download: workflow run → Artifacts → `golan-smart-home-mac` (a zip with `Golan-Smart-Home.dmg`). One app for Apple Silicon and Intel Macs.
- Install: open the .dmg and drag "Golan Smart Home" to Applications. The app is not signed with an Apple Developer ID, so the first launch is blocked: open System Settings → Privacy & Security → "Open Anyway", or run `xattr -dr com.apple.quarantine "/Applications/Golan Smart Home.app"` once.
- It is an Electron window showing the same 1280×800 tablet screen (kiosk layout, scaled to the window; it does not go full screen by itself). Radio plays on the Mac's speakers.
- Settings and the HA token are stored by the Mac app separately from the browser and the tablet.
- It reaches Home Assistant directly (web security is off in this window, which only loads the bundled app), so no CORS entry is needed for it.
- Source: `native/mac/` (Electron main process + electron-builder config); Electron is installed only in CI.
