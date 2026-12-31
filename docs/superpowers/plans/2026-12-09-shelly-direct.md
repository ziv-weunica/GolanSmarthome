# Shelly Direct Control Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Home Assistant with direct HTTP control of Shelly devices from the tablet APK, add a PIN-locked Settings screen with network scan, and a "פתח ב־VicoHome" camera button.

**Architecture:** A pure-JS `src/shelly.js` builds Gen1/Gen2+ URLs, parses status, and fetches with a hard timeout. `store.jsx` polls each device IP and dispatches state; commands go through the same module. Settings is wrapped by a PIN gate (`src/pin.js` + `PinGate`). Native Android gets `window.GolanNative.openApp(pkg)` via a `＠JavascriptInterface` in `MainActivity`.

**Tech Stack:** React 18 + Vite 5 (app/), Capacitor 7 (CI only), Node 22 `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-09-shelly-direct-design.md`

## Global Constraints

- Branch `claude/gallant-galileo-uzmgv5`; never push to `main`. PR #3 stays the PR.
- Do not modify `app/package.json` or add dependencies. Tests run with `node --test app/tests/`.
- Capacitor is installed only in CI; native/manifest changes go through `app/native/android/` and `.github/workflows/android.yml`.
- Hebrew RTL UI, existing style from `app/src/ui.jsx` and `AMBER` etc. from `app/src/data.js`.
- Request timeout 2500 ms; poll every 3000 ms (15000 ms when screensaver is shown); scan timeout 1500 ms, concurrency 32, hosts 1–254, default prefix `10.100.102`.
- PIN: 4 digits, stored as SHA-256 hex (`crypto.subtle`), auto-lock after 120000 ms idle or on leaving Settings.
- VicoHome package: `com.smartaddx.vicohome`.
- No Shelly device passwords (no digest auth). No HA code left (`grep -ri "home assistant\|ha\.js\|entity_id" app/src` returns nothing).

## Review Focus

- Device IP empty or malformed (`"10.100.102."`, `"abc"`) → no request is sent, row shows "לא מוגדר", app does not throw.
- Device offline mid-session → after one failed poll `online:false`, UI keeps last state, commands fail silently; recovers on next successful poll.
- Two lights on the same IP (e.g. Plus 2PM channels 0/1) → one status request per IP per poll, both rows updated.
- Old localStorage from the HA version (`entity`, `ha` fields) → loads without crash, fields dropped, devices keep name/room.
- Opening the web build (GitHub Pages, not APK) → no fetches to `http://10.x`, a single "שליטה זמינה רק באפליקציה" notice, VicoHome button hidden.

---

### Task 1: Shelly protocol module

**Files:**
- Create: `app/src/shelly.js`
- Test: `app/tests/shelly.test.mjs`

**Interfaces:**
- Produces:
  - `validIp(ip: string) -> boolean`
  - `parseInfo(json: object) -> {gen: 1|2|3|4, model: string, name: string, mac: string}` (Gen2+ when `json.gen >= 2`, else gen 1 with `model = json.type`)
  - `cmdUrl(dev: {ip, ch, gen}, kind: 'switch'|'light'|'cover', patch: {on?: boolean, level?: number, pos?: number}) -> string`
  - `statusUrl(ip: string, gen: number) -> string` (`/rpc/Shelly.GetStatus` or `/status`)
  - `parseStatus(json: object, gen: number, kind, ch: number) -> {on?: boolean, level?: number, pos?: number} | null`
  - `channelsOf(info, statusJson) -> Array<{ch: number, kind: 'switch'|'light'|'cover'}>` (from `switch:N`/`light:N`/`cover:N` keys, or Gen1 `relays`/`lights`/`rollers` arrays)
  - `async get(url: string, timeoutMs = 2500) -> object | null` (AbortController; returns null on any failure, never throws)
  - `async probe(ip: string, timeoutMs = 1500) -> info | null`
  - `async scan(prefix: string, onFound: (ip, info) => void, {concurrency = 32} = {}) -> void`

- [ ] **Step 1: Write failing tests** in `app/tests/shelly.test.mjs` (import from `../src/shelly.js`):
  - `validIp('10.100.102.40') === true`; `validIp('10.100.102.')`, `validIp('abc')`, `validIp('')` → false.
  - `parseInfo({gen:2, model:'SNSW-102P16EU', name:'Salon', mac:'AABB'}).gen === 2`; `parseInfo({type:'SHSW-25', mac:'X'})` → `{gen:1, model:'SHSW-25'}`.
  - `cmdUrl({ip:'10.0.0.5',ch:1,gen:2},'switch',{on:true}) === 'http://10.0.0.5/rpc/Switch.Set?id=1&on=true'`
  - `cmdUrl({ip:'10.0.0.5',ch:0,gen:2},'light',{on:true,level:40}) === 'http://10.0.0.5/rpc/Light.Set?id=0&on=true&brightness=40'`
  - `cmdUrl({ip:'10.0.0.5',ch:0,gen:2},'cover',{pos:30}) === 'http://10.0.0.5/rpc/Cover.GoToPosition?id=0&pos=30'`
  - Gen1: `'http://10.0.0.5/relay/0?turn=off'`, `'http://10.0.0.5/light/0?turn=on&brightness=40'`, `'http://10.0.0.5/roller/0?go=to_pos&roller_pos=30'`.
  - `parseStatus({'switch:1':{output:true}},2,'switch',1)` → `{on:true}`; `parseStatus({'light:0':{output:true,brightness:55}},2,'light',0)` → `{on:true,level:55}`; `parseStatus({'cover:0':{current_pos:70}},2,'cover',0)` → `{pos:70}`; Gen1 `{relays:[{ison:false}]}` → `{on:false}`, `{lights:[{ison:true,brightness:20}]}` → `{on:true,level:20}`, `{rollers:[{current_pos:10}]}` → `{pos:10}`; missing channel → `null`.
  - `channelsOf` for Gen2 `{'switch:0':{},'switch:1':{}}` → two switch channels; Gen1 `{rollers:[{}]}` → one cover.
  - `get` with a URL to an unroutable port resolves `null` within 3000 ms (use `http://127.0.0.1:9/`).
- [ ] **Step 2:** Run `node --test app/tests/` → FAIL (module missing).
- [ ] **Step 3:** Implement `app/src/shelly.js` as plain ES module (no JSX, no imports from React). `level` and `pos` are rounded and clamped 0–100.
- [ ] **Step 4:** Run `node --test app/tests/` → all PASS.
- [ ] **Step 5:** Commit `feat(shelly): protocol module with Gen1/Gen2 urls, status parsing, scan` (include `docs/superpowers/specs/2026-12-09-shelly-direct-design.md` and this plan in the commit).

### Task 2: Store on Shelly, HA removed

**Files:**
- Modify: `app/src/store.jsx` (HA effect, `api` calls, reducer `ha` case)
- Modify: `app/src/data.js` (`DEFAULTS`: lights/shades get `ip:'', ch:0, kind`; cams get `snapshot:'', app:'com.smartaddx.vicohome'`; remove `ha`, add `admin:{pinHash:''}`, `net:{prefix:'10.100.102'}`)
- Delete: `app/src/ha.js`
- Create: `app/src/migrate.js`; Test: `app/tests/migrate.test.mjs`

**Interfaces:**
- Consumes: Task 1 `get`, `statusUrl`, `parseStatus`, `cmdUrl`, `validIp`.
- Produces: context value `{s, A, status, radio}` where `status` is `'web'|'none'|'ok'|'partial'|'offline'`; device rows carry `online: boolean`; `A.setLight`, `A.setShade`, `A.runScene` keep their signatures; `A.device(kind,id,p)` unchanged; new `A.setAdmin(p)`, `A.setNet(p)`. `isNative` from `kiosk.js` gates all network calls.
- `migrate(saved: object) -> object` (pure): drops `ha`, `entity` on every device, `liveCams`; adds missing `ip/ch/kind/snapshot/app` defaults.

- [ ] **Step 1:** Failing tests in `app/tests/migrate.test.mjs`: old state `{ha:{url:'x',token:'y'}, lights:[{id:1,name:'סלון',room:'סלון',entity:'light.a'}]}` → result has no `ha`, light has no `entity`, has `ip:''`, `ch:0`, `kind:'light'`, keeps `name`; cams get `app:'com.smartaddx.vicohome'`.
- [ ] **Step 2:** `node --test app/tests/` → FAIL.
- [ ] **Step 3:** Implement `migrate.js`; use it in `load()` in `store.jsx`.
- [ ] **Step 4:** Replace the HA effect with a poll loop: group devices with `validIp(ip)` by IP, one `get(statusUrl(ip, gen))` per IP each 3000 ms (15000 ms while the screensaver is shown, else when document hidden), apply `parseStatus` to each row on that IP, set `online`. `gen` is cached per IP from a first `probe`. Skip everything when `!isNative()` (`status = 'web'`). Commands: `setLight`/`setShade` call `get(cmdUrl(...))` (fire and forget). Alarm/media keep local state only.
- [ ] **Step 5:** Delete `ha.js`; `grep -rn "ha\.js\|haRef\|entity" app/src` returns nothing.
- [ ] **Step 6:** `node --test app/tests/` PASS and `cd app && npm run build` succeeds.
- [ ] **Step 7:** Commit `feat: drive lights and shades from Shelly, remove Home Assistant`.

### Task 3: PIN lock for Settings

**Files:**
- Create: `app/src/pin.js`; Test: `app/tests/pin.test.mjs`
- Create: `app/src/screens/PinGate.jsx`
- Modify: `app/src/App.jsx` (render `Settings` inside `PinGate`)

**Interfaces:**
- Produces: `async hashPin(pin: string) -> string` (SHA-256 hex of `'golan:' + pin`); `isValidPin(pin) -> boolean` (exactly 4 digits); `<PinGate>{children}</PinGate>` reading/writing `s.admin.pinHash` via `A.setAdmin`.

- [ ] **Step 1:** Failing tests: `isValidPin('1234')` true; `'123'`, `'12a4'`, `'12345'` false; `hashPin('1234')` returns 64-char hex, equal on repeat, different from `hashPin('1235')`.
- [ ] **Step 2:** FAIL → **Step 3:** implement `pin.js` with `globalThis.crypto.subtle` → **Step 4:** PASS.
- [ ] **Step 5:** `PinGate`: digit keypad (0–9, מחק). No `pinHash` → "קבע קוד PIN" then "הקלד שוב לאימות"; mismatch → "הקודים לא תואמים". With `pinHash` → "הקלד קוד PIN"; wrong → shake + "קוד שגוי". Unlocked state lives in component state only (not localStorage); relocks on unmount and after 120000 ms without `pointerdown` inside it.
- [ ] **Step 6:** `npm run build` succeeds; in `npm run dev` browser: Settings shows keypad, set 1234, leave and return → asks again.
- [ ] **Step 7:** Commit `feat(settings): PIN lock`.

### Task 4: Device admin and network scan

**Files:**
- Modify: `app/src/screens/Settings.jsx` (`Devices`, `General`)
- Create: `app/src/screens/Scan.jsx`

**Interfaces:**
- Consumes: Task 1 `scan`, `probe`, `channelsOf`, `get`, `statusUrl`, `cmdUrl`, `validIp`; Task 2 `A.device`, `A.list`, `A.setNet`, `s.net.prefix`, row `online`.

- [ ] **Step 1:** In `Devices`, replace the `entity_id` input with IP input (`dir="ltr"`, placeholder `10.100.102.40`) + channel number (0–3) + status dot (green online / red offline / grey "לא מוגדר" when `!validIp`) + "בדוק" button (light: toggles on then back after 1 s; shade: no-op status fetch). Cams row: snapshot URL input + package input.
- [ ] **Step 2:** `Scan.jsx`: prefix input bound to `s.net.prefix`, "סרוק רשת" button, progress `N/254`, list of found devices `{ip, model, name}` with each channel from `channelsOf` and buttons "הוסף כתאורה" (kind from channel: light→'light', switch→'switch') / "הוסף כתריס" (only cover channels). Already-added `ip+ch` shows "כבר קיים". Hidden with notice "סריקה זמינה רק באפליקציה" when `!isNative()`.
- [ ] **Step 3:** `General`: replace the Home Assistant panel with "רשת" panel: counts online/offline/not-configured, and `status === 'web'` notice "שליטה זמינה רק באפליקציה".
- [ ] **Step 4:** `npm run build` succeeds; dev browser shows the new fields and the web notice, no console errors.
- [ ] **Step 5:** Commit `feat(settings): Shelly device admin and network scan`.

### Task 5: Cameras, VicoHome launcher, native config

**Files:**
- Modify: `app/src/screens/Cams.jsx`
- Modify: `app/src/kiosk.js` (add `openApp(pkg) -> boolean`)
- Modify: `app/native/android/MainActivity.java`
- Modify: `app/capacitor.config.json` (`"plugins": {"CapacitorHttp": {"enabled": true}}`)
- Modify: `.github/workflows/android.yml` (manifest `<queries>` patch + grep guard)

**Interfaces:**
- Produces: `openApp(pkg)` calls `window.GolanNative?.openApp(pkg)` and returns its boolean; false when not native.
- Native: `＠JavascriptInterface public boolean openApp(String pkg)` → `getPackageManager().getLaunchIntentForPackage(pkg)`; null → false; else `startActivity` with `FLAG_ACTIVITY_NEW_TASK`, true. Registered in `onCreate` via `bridge.getWebView().addJavascriptInterface(new NativeBridge(), "GolanNative")` (after `super.onCreate`).

- [ ] **Step 1:** `Cams.jsx`: remove `liveCams`; when `cam.snapshot` set, show `<img>` whose `src` is `snapshot + (includes('?')?'&':'?') + 't=' + tick`, tick updated every 2000 ms while Cams is mounted; on error show placeholder. Otherwise placeholder + amber button "פתח ב־VicoHome" (only when `isNative()`); `openApp` false → toast "VicoHome לא מותקנת". The intercom/screenshot/gate buttons stay as they are (out of scope).
- [ ] **Step 2:** MainActivity interface as above.
- [ ] **Step 3:** `android.yml`: after the orientation patch, insert `<queries><package android:name="com.smartaddx.vicohome"/></queries>` before `<application` with `sed`, then `grep -q 'com.smartaddx.vicohome' "$M" || { echo "queries patch failed"; exit 1; }`.
- [ ] **Step 4:** `capacitor.config.json` CapacitorHttp enabled (JSON still valid: `node -e "JSON.parse(require('fs').readFileSync('app/capacitor.config.json'))"`).
- [ ] **Step 5:** `npm run build` succeeds; `node --test app/tests/` PASS.
- [ ] **Step 6:** Commit `feat(cams): VicoHome launcher, snapshot URL, native http`.

### Task 6: Media/alarm labels, cleanup, push

**Files:**
- Modify: `app/src/screens/Media.jsx`, `app/src/screens/Home.jsx` (alarm toggle) — small "לא מחובר" label where TV / alarm controls are.
- Modify: `app/README.md` (Shelly setup: device without password, static IP in router, APK only; remove HA instructions).

- [ ] **Step 1:** Add labels; `grep -rni "home assistant" app/src app/README.md` returns nothing.
- [ ] **Step 2:** `node --test app/tests/` PASS; `cd app && npm ci && npm run build` succeeds.
- [ ] **Step 3:** Commit `chore: drop HA wording, document Shelly setup`.
- [ ] **Step 4:** `git push origin claude/gallant-galileo-uzmgv5`; run the Android workflow via `workflow_dispatch` on the branch (`gh workflow run android.yml --ref claude/gallant-galileo-uzmgv5`) and report the APK artifact link.
