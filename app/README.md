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
- A fresh install (or cleared app data) starts with every light, shade and camera hidden: show the ones that are set up. A screen with nothing shown says where to turn devices on. Existing settings on a tablet are not changed.
- Show/hide: each light, shade and camera row in ניהול התקנים has an eye button. A hidden device disappears from the Home, Lights, Shades and Cameras screens but keeps its name, IP and channel (press the eye again to bring it back). Hidden lights/shades are still polled and still follow scenes and "כבה הכל".
- Not connected to anything (local state only, marked "לא מחובר"): the TV and the alarm.

## Scenes (תרחישים)
- Settings → תרחישים: edit the six built-in scenes, add new ones, delete, reorder (▲▼), and choose with the switch whether each one appears on the home screen.
- A scene sets, per device, "ללא שינוי" (left as is) / off / on at a level; per shade a position; the alarm (keep / arm / disarm); and media (keep / stop / a radio station / a TV app).
- "צלם מצב נוכחי" fills the scene with every light and shade as they are right now; "הפעל עכשיו" runs it.
- Scenes are stored with the rest of the settings on the tablet (localStorage). Logic: `app/src/scenes.js`; editor: `app/src/screens/Scenes.jsx`.

## Cameras
- The VicoHome camera has no local access; the camera screen has no button to open another app (removed on request).
- Without a snapshot URL each camera shows a photo of its spot (`public/assets/cam-entrance.jpg`, `cam-parking.jpg`).
- For a future camera with a local snapshot URL: Settings → ניהול התקנים → מצלמות → enter the image URL (`http://…/snapshot.jpg`); the camera screen then shows it, refreshed every 2 seconds.

## Tests
    node --test app/tests/*.test.mjs   # from the repo root: Shelly URLs/status parsing (sample JSON), migration, PIN, radio list (sample Radio Browser JSON), TV channels, scenes, Spotify helpers

## Media screen
- The media card (player) takes 65% of the width, the lists (TV / radio / Spotify) 35%. On the Spotify tab the card shows what plays on Spotify (a playing TV channel pauses).

## Radio
- Radio stations stream live on the tablet's own speaker.
- The station list comes from [Radio Browser](https://www.radio-browser.info) (free, community-maintained, checked daily): every Israeli station whose stream passed its last check, most-listened first, without HLS-only streams. It is downloaded once a day and cached; offline, the last list (or the built-in favourites) is used. Code: `app/src/radio.js`.
- Media → רדיו: search box, "מועדפים" (star a station to add/remove it; the default favourites are the stations in `app/src/data.js` → `STATIONS`), then "כל התחנות בישראל". Next/previous step through the favourites.
- While a station really plays, the media card shows a moving equalizer (decorative: the streams are cross-origin, so their audio can't be analysed without silencing them); paused or loading, the bars lie flat.
- The speaker tag shows where the sound goes. In the APK it asks Android every 3 seconds (`window.GolanNative.audioOutputs()`): a connected Bluetooth speaker shows "בלוטות׳ · <name>", headphones "אוזניות", otherwise "רמקול הטאבלט". In a browser it can't tell and shows "רמקול המכשיר".
- The radio never starts by itself when the app opens; it plays only after a tap on a station / play, or a scene (e.g. ערב).

## TV
- Media → טלוויזיה lists the channels of an M3U playlist (live streams, usually HLS `.m3u8`). Set its link in Settings → ערוצים ("שמור וטען"; "רענן" downloads it again), or load a file from the tablet with "מקובץ…": an M3U file, or a plain text file with one channel per line (`name, link`, `name | link`, or just the link; lines starting with `#` are ignored). A file is kept on the tablet until another source is chosen; a link is cached for a day; channel name, logo (`tvg-logo`) and group (`group-title`) come from the file. Search and group chips filter the list. Code: `app/src/tv.js` (parser, tested), `app/src/screens/Tv.jsx`.
- Settings → ערוצים also lists the loaded channels by category: a switch per category shows/hides all its channels, a switch per channel hides a single one, and "הצג הכל" / "הסתר הכל" reset. Inside an open category, "הסתר את כולם" / "הצג את כולם" set all its channels at once, e.g. hide them all and then turn on just the ones to watch. A tap on a channel's icon replaces it with a picture from the tablet (shrunk to 128×128 and kept on the tablet; "אייקון מקורי" goes back). Hidden channels, categories and icons are kept per channel link, so they survive reloading the playlist. Media → טלוויזיה shows only what is left visible, with the custom icons. Code: `app/src/screens/TvAdmin.jsx`, `applyTvPrefs` / `toggleTvPref` in `app/src/tv.js` (tested).
- A tap on a channel plays it live inside the media card (where the radio's "now playing" card is), with play/pause, previous/next channel, volume and "מסך מלא" (fills the tablet screen; the controls hide after 4 seconds and come back on a tap). The radio stops while a channel plays.
- The channel plays only while the Media screen is open (leaving it pauses it), and the screensaver doesn't open over a playing channel. The "מצב קולנוע" scene opens the last channel (or the first one) on the Media screen.
- In the APK, channels play in a native player (Media3 / ExoPlayer, the engine most Android IPTV apps use; added to the generated Android project by the workflow), because the WebView's own video element can't play most IPTV streams. The native view is placed exactly over the video box (`window.GolanNative.videoPlay/videoRect/videoPause/videoVolume/videoStop` in `native/android/MainActivity.java`), so nothing is drawn over the picture: the title and controls sit under it. A tap on the picture toggles full screen. It plays HLS (`.m3u8`), MPEG-TS and other common live formats, follows http↔https redirects, and sends a VLC-like user agent unless the playlist sets one per channel (`#EXTVLCOPT:http-user-agent=…`, `http-referrer=…`, `user-agent="…"`, or Kodi style `url|User-Agent=…&Referer=…`). A failure shows the reason and the player's error code.
- In a browser / the Mac app, the page's own `<video>` element plays the channel (HLS only where the browser supports it).
- Only use playlists you are allowed to watch.

## App icon
- Source: `native/icon/` (`icon.svg`, plus `icon-foreground.svg` / `icon-background.svg` for Android's adaptive icon). The launcher PNGs in `native/android/res/` (all densities, adaptive + legacy + round) are rendered from them; the workflow copies them into the generated Android project. `public/icon-192.png` / `icon-512.png` are the web favicon.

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
- Settings → "מצב לילה אוטומטי" dims the screen between 23:00 and 06:00 (touches still work).
- Settings → שומר מסך: a switch turns the automatic screensaver on/off, and chips choose after how long without a touch it opens (1/2/5/10/30 minutes, default 2). "הצג עכשיו" opens it at once. "אנחנו" plays short acts over the home screen: "תסריטים בכל פעם" (1/2/3/all the screen allows, default 1) sets how many run one after another, "הפסקה בין הופעות" the quiet minutes after them. In each skin the couple wear other colours, painted on the tablet from the same pictures (`src/figures/wardrobe.js`).
- Settings → עיצוב: the look of every screen but Settings. "קלאסי" is the default. "שחור לבן" is a huge clock, family photos without colour and one red (own home, lights and shutter screens in `src/mono/`). "חלון" melts the family photo into a backdrop of its own colours, made on the tablet for each photo and darkened so white text stays readable (`src/window/`). "הבית" is built around a rendered model of the home in which the balcony light and the shutter show their real state (tap them to work them); day / evening follows the sun of the city in תזמונים. The shared screens take their colours and fonts from the skin's variables in `src/styles.css`; its own home, lights and shutter screens are in `src/house/`. The model file (`house.json`, format in `src/house/pack.js`) shows our real home, so it is never in this repo: the tablet downloads it from the family's server (`server/photos/install.sh <host> house.json`), or it is chosen there with "טען מקובץ". Without it the classic look stays.

## Android APK
- Built by `.github/workflows/android.yml` on every push to `main` and every PR that touches `app/`, or manually (Actions → Build Android APK → Run workflow).
- A **release** APK (not debug): minified and resource-shrunk with R8, signed, with a version per build (`2.0.<run number>`, versionCode = run number, so a newer APK installs over an older one).
- Download: open the workflow run → Artifacts → `golan-smart-home-apk` (a zip with `golan-smart-home-2.0.N.apk`; the run's summary shows its size). Copy it to the tablet and install it (allow "install unknown apps" for the file manager/browser you use).
- Signing key: two repository secrets (Settings → Secrets and variables → Actions): `ANDROID_KEYSTORE_BASE64` (the PKCS12 keystore, base64; key alias `golan`) and `ANDROID_KEYSTORE_PASSWORD`. Keep a copy of the keystore: an APK signed with another key can't update the installed app (uninstall first). Without the secrets the workflow signs with a one-off key and shows a warning.
- Moving from the old debug APK (or from a one-off key) to a release APK signed with the permanent key: uninstall the old app once (Android refuses an update signed with a different key). Settings stored in the app (devices, scenes, PIN) are lost by the uninstall.
- Capacitor is installed only in CI, so `package.json` and the web build/GitHub Pages are unchanged. The `android/` project is generated fresh on each build (it is git-ignored); native kiosk tweaks live in `native/android/` and are copied in by the workflow.
- The APK reaches Shelly devices over plain `http://` on the local network (cleartext allowed, native HTTP so no CORS).
- The workflow adds `<queries>` for VicoHome and Spotify (VicoHome is no longer opened by the app) to the Android manifest (Android 11+ hides other apps otherwise), and the native `MainActivity` exposes `window.GolanNative.openApp(package)` to open them, plus `openUrl` (Spotify login in the browser), `takeLink` (the `golan-smarthome://spotify-callback` link that brings it back; the workflow adds its intent-filter) and the native TV player (`video*`).

## Mac app (for testing before the tablet)
- Built by `.github/workflows/mac.yml` (same triggers as the APK). Download: workflow run → Artifacts → `golan-smart-home-mac` (a zip with `Golan-Smart-Home.dmg`). One app for Apple Silicon and Intel Macs.
- Install: open the .dmg and drag "Golan Smart Home" to Applications. The app is not signed with an Apple Developer ID, so the first launch is blocked: open System Settings → Privacy & Security → "Open Anyway", or run `xattr -dr com.apple.quarantine "/Applications/Golan Smart Home.app"` once.
- It is an Electron window showing the same 1280×800 tablet screen (kiosk layout, scaled to the window; it does not go full screen by itself). Radio plays on the Mac's speakers.
- Settings are stored by the Mac app separately from the browser and the tablet.
- It reaches Shelly devices on the LAN directly (web security is off in this window, which only loads the bundled app).
- Source: `native/mac/` (Electron main process + electron-builder config); Electron is installed only in CI.
