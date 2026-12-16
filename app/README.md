# Golan Smart Home (tablet, RTL Hebrew)

React + Vite implementation of the Claude Design handoff (`../project/Golan Smart Home.dc.html`).

    npm install && npm run dev      # or: npm run build

## Lights and shades: Shelly, directly (APK only)
The app talks straight to Shelly relays/dimmers/covers on the home network (10.100.102.0/24) over plain HTTP. No server, no cloud.
- **APK only** (and the Mac test app). The GitHub Pages site is HTTPS, and browsers block it from calling `http://10.x` devices, so there the app shows "שליטה זמינה רק באפליקציה" and makes no device requests. Inside the APK, Capacitor's built-in native HTTP (`CapacitorHttp` in `capacitor.config.json`) avoids CORS.
- Each Shelly must have **no device password** (Shelly app → device → Settings → Authentication off). Password-protected devices are not supported.
- Give each Shelly a **fixed IP**: a DHCP reservation in the router, so its address never changes.
- Supported: Gen1 (`/relay`, `/light`, `/roller`, status at `/status`) and Gen2+/Plus/Pro/Gen3/Gen4 (RPC: `Switch.Set`, `Light.Set`, `Cover.GoToPosition`, status at `Shelly.GetStatus`). The generation is detected from `/shelly`. Covers must be calibrated in the Shelly app so positions work.
- Settings are locked with a 4-digit PIN (set on first visit; stored only as a SHA-256 hash). It locks again when you leave Settings or after 2 minutes without a touch. Forgot the PIN: Android Settings → Apps → Golan Smart Home → Storage → Clear data (this resets all settings).
- Settings → ניהול התקנים: each light/shade has an IP and a channel (0 for single-channel devices; 0/1 for a 2-channel device like the Plus 2PM), a status dot (מחובר / לא זמין / לא מוגדר) and "בדוק" (a light blinks once and its type, dimmer or relay, is detected). "סרוק רשת" checks every address of the network prefix (editable, default `10.100.102`) and lists the Shelly devices it finds with their channels: "הוסף כתאורה" / "הוסף כתריס".
- Live state: the app asks each device for its status every 3 seconds (every 15 seconds while the screensaver is on), one request per device even when it drives two rows, so changes from the wall switch show up. A device that doesn't answer within 2.5 seconds is shown as "לא זמין"; the app keeps working and it recovers by itself.
- Scenes send their commands to all devices at once; one that fails doesn't stop the others.
- Not connected to anything (local state only, marked "לא מחובר"): the TV and the alarm.

## Scenes (תרחישים)
- Settings → תרחישים: edit the six built-in scenes, add new ones, delete, reorder (▲▼), and choose with the switch whether each one appears on the home screen.
- A scene sets, per device, "ללא שינוי" (left as is) / off / on at a level; per shade a position; the alarm (keep / arm / disarm); and media (keep / stop / a radio station / a TV app).
- "צלם מצב נוכחי" fills the scene with every light and shade as they are right now; "הפעל עכשיו" runs it.
- Scenes are stored with the rest of the settings on the tablet (localStorage). Logic: `app/src/scenes.js`; editor: `app/src/screens/Scenes.jsx`.

## Cameras
- The VicoHome camera has no local access, so the camera screen shows a "פתח ב־VicoHome" button (APK only) that opens the VicoHome app (`com.smartaddx.vicohome`). Android's Back button returns to the home app.
- For a future camera with a local snapshot URL: Settings → ניהול התקנים → מצלמות → enter the image URL (`http://…/snapshot.jpg`); the camera screen then shows it, refreshed every 2 seconds.

## Tests
    node --test app/tests/*.test.mjs   # from the repo root: Shelly URLs/status parsing (sample JSON), migration, PIN, scenes

## Radio
- Radio stations stream live on the tablet's own speaker. Stream URLs are in `app/src/data.js` → `STATIONS` (`url`).
- While a station really plays, the media card shows a moving equalizer (decorative: the streams are cross-origin, so their audio can't be analysed without silencing them); paused or loading, the bars lie flat.
- The speaker tag shows where the sound goes. In the APK it asks Android every 3 seconds (`window.GolanNative.audioOutputs()`): a connected Bluetooth speaker shows "בלוטות׳ · <name>", headphones "אוזניות", otherwise "רמקול הטאבלט". In a browser it can't tell and shows "רמקול המכשיר".
- The radio never starts by itself when the app opens; it plays only after a tap on a station / play, or a scene (e.g. ערב).
- TV channels and streaming apps are not connected to anything (local state only).

## Spotify
An in-app player (Spotify Web API + Spotify Connect): Media → ספוטיפיי shows the album art, track, progress, play/pause/next/previous, volume (when the device allows it), the account's playlists and a device picker. Sound comes from a Spotify Connect device, normally the Spotify app on the tablet (it can stay in the background); a speaker or TV works too.
- Needs Spotify Premium (playback control) and a free app at developer.spotify.com/dashboard (Web API). In its settings:
  - Redirect URIs: `golan-smarthome://spotify-callback` (APK) and, for the web version, `https://ziv-weunica.github.io/GolanSmarthome/`.
  - User Management: add the Spotify accounts that will log in (development mode allows a short list).
- Then in the app: Media → ספוטיפיי → paste the Client ID → התחבר. In the APK the login opens in the browser and returns via the `golan-smarthome://` link.
- Login is Authorization Code + PKCE (no server, no client secret). Tokens are stored on the tablet (`localStorage`, key `golan-smart-home/spotify-tokens`) and refreshed automatically; "התנתק" removes them.
- If no device shows up, open the Spotify app on the tablet once ("פתח את ספוטיפיי בטאבלט" in the device picker).
- Scenes can start a playlist (Settings → תרחישים → מדיה → "ספוטיפיי · …"); scenes that stop the media or start the radio pause Spotify.
- One sound at a time: playing Spotify stops the radio, and starting the radio pauses Spotify if it was playing.
- Code: `app/src/spotify.js` (login + API), `app/src/screens/Spotify.jsx` (player). Other options considered: `docs/spotify-player-options.md`.

## Tablet kiosk mode
- On automatically inside the Android APK; in a browser add `?kiosk` to the URL (e.g. `https://ziv-weunica.github.io/GolanSmarthome/?kiosk`).
- The device frame disappears: the 1280×800 screen fills the display, scaled up or down to fit.
- The screen stays on and full screen. In the APK this is native (keep-screen-on + immersive mode); in a browser it uses the Wake Lock API and enters full screen on the first tap.
- APK only: the screen is locked to landscape and the Back button is disabled, so the app can't be closed by accident.
- Settings → "מצב לילה אוטומטי" dims the screen between 23:00 and 06:00 (touches still work). "שומר מסך אוטומטי" opens the screensaver after 2 minutes without a touch.

## Android APK
- Built by `.github/workflows/android.yml` on every push to `main` and every PR that touches `app/`, or manually (Actions → Build Android APK → Run workflow).
- A **release** APK (not debug): minified and resource-shrunk with R8, signed, with a version per build (`1.0.<run number>`, versionCode = run number, so a newer APK installs over an older one).
- Download: open the workflow run → Artifacts → `golan-smart-home-apk` (a zip with `golan-smart-home-1.0.N.apk`; the run's summary shows its size). Copy it to the tablet and install it (allow "install unknown apps" for the file manager/browser you use).
- Signing key: two repository secrets (Settings → Secrets and variables → Actions): `ANDROID_KEYSTORE_BASE64` (the PKCS12 keystore, base64; key alias `golan`) and `ANDROID_KEYSTORE_PASSWORD`. Keep a copy of the keystore: an APK signed with another key can't update the installed app (uninstall first). Without the secrets the workflow signs with a one-off key and shows a warning.
- Moving from the old debug APK (or from a one-off key) to a release APK signed with the permanent key: uninstall the old app once (Android refuses an update signed with a different key). Settings stored in the app (devices, scenes, PIN) are lost by the uninstall.
- Capacitor is installed only in CI, so `package.json` and the web build/GitHub Pages are unchanged. The `android/` project is generated fresh on each build (it is git-ignored); native kiosk tweaks live in `native/android/` and are copied in by the workflow.
- The APK reaches Shelly devices over plain `http://` on the local network (cleartext allowed, native HTTP so no CORS).
- The workflow adds `<queries>` for VicoHome and Spotify to the Android manifest (Android 11+ hides other apps otherwise), and the native `MainActivity` exposes `window.GolanNative.openApp(package)` to open them, plus `openUrl` (Spotify login in the browser) and `takeLink` (the `golan-smarthome://spotify-callback` link that brings it back; the workflow adds its intent-filter).

## Mac app (for testing before the tablet)
- Built by `.github/workflows/mac.yml` (same triggers as the APK). Download: workflow run → Artifacts → `golan-smart-home-mac` (a zip with `Golan-Smart-Home.dmg`). One app for Apple Silicon and Intel Macs.
- Install: open the .dmg and drag "Golan Smart Home" to Applications. The app is not signed with an Apple Developer ID, so the first launch is blocked: open System Settings → Privacy & Security → "Open Anyway", or run `xattr -dr com.apple.quarantine "/Applications/Golan Smart Home.app"` once.
- It is an Electron window showing the same 1280×800 tablet screen (kiosk layout, scaled to the window; it does not go full screen by itself). Radio plays on the Mac's speakers.
- Settings are stored by the Mac app separately from the browser and the tablet.
- It reaches Shelly devices on the LAN directly (web security is off in this window, which only loads the bundled app).
- Source: `native/mac/` (Electron main process + electron-builder config); Electron is installed only in CI.
