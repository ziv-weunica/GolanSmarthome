# Golan Smart Home — project guide

Tablet smart-home app (Hebrew, RTL, 1280×800 stage scaled to fit) for the Golan family.
The app lives in `app/` (React 18 + Vite). It implements the Claude Design handoff in `project/Golan Smart Home.dc.html`
(design intent and iteration history: `chats/chat1.md`). The design files are reference only; don't edit them.

## Commands
    cd app && npm install
    npm run dev      # local dev server
    npm run build    # production build (also what CI runs)

## Structure (`app/src`)
- `data.js` — constants, default devices, scenes, palette (`AMBER`), photo list. Asset URLs use `import.meta.env.BASE_URL`.
- `store.jsx` — single state store (useReducer + localStorage key `golan-smart-home/v1`), Home Assistant sync, all actions (`A.*`), scenes.
- `ha.js` — Home Assistant client: WebSocket for live state, REST for service calls.
- `screens/` — Home, Media, Lights, Shades, Cams, Settings. `App.jsx` — shell, nav, screensaver. `ui.jsx` — shared styles/components.

## Conventions
- UI is RTL Hebrew; keep all user-facing text in Hebrew. Fonts: Frank Ruhl Libre (headings), Rubik (body), IBM Plex Mono (numbers).
- Styling is inline style objects ported 1:1 from the design; keep colors/sizes matching the design source. Dark warm theme, amber accent `#f0a04b`.
- Devices (lights, shades, cameras) are editable in Settings → ניהול התקנים and carry an optional Home Assistant `entity_id`.
  With no HA URL/token the app runs on local mock state.
- New device actions go through the store (`A.*`) so they update local state and call Home Assistant together.

## Home Assistant
URL, long-lived token, media-player and alarm entities are set in Settings → כללי. HA must allow the app origin in
`http: cors_allowed_origins`. The token is stored in localStorage — use a dedicated token.
Not yet wired: TV channels / streaming apps / radio stations (display only), intercom, open gate, camera events (sample data).

## Deployment
GitHub Pages via `.github/workflows/pages.yml` on every push to `main` (Pages source must be "GitHub Actions").
Vite `base` is `./`, so the site works under `/GolanSmarthome/`.

## Git
Work on a branch and open a PR into `main`; don't force-push `main`.
