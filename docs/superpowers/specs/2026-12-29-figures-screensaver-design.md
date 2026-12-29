# Animated screensaver: the couple on the home screen

**Why:** a living, funny screensaver with the family's own illustrated characters, using the real home screen as the stage.

**What the user approved**
- Settings → כללי → שומר מסך: photos (default) or "אנחנו", and the pause between appearances (1/2/5/10 min).
- On idle, from any screen, the app goes to the home screen and stays there after waking. Settings lock again as usual.
- Cards and clock only look moved (CSS transforms); no device, scene or schedule is touched. Never over a playing channel.
- The clock scene works on the real time. The digits are the live ones, so a minute change simply shows in place.
- Private pictures never enter this repo: they live on the family's server and are kept on the tablet for offline use.

**Approaches:** (1) an HTML page in a frame: isolated, but a replica of the screen; (2) rendered video: heavy, fixed
time and cards; (3) mesh puppets over the real screen — chosen: real cards and time, about 0.9 MB of pictures.

**Parts**
- `server/photos`: `GET /api/figures` (tablet key only; `?have=<version>` answers `same`), from `data/figures.json`; `install.sh <host> [figures.json]`.
- `app/src/figures/`: `rig.js` (joints, pure), `stage.js` (WebGL), `plan.js` (what can be played, clock plan, pure), `player.js` (acts on `data-fx` elements), `pack.js` (download, IndexedDB `golan-figures`).
- `app/src/screens/FiguresSaver.jsx`, `App.jsx` (`kind`: figures or photos).

**Rules and builder's calls**
- A touch during an act only wakes: everything returns at once, they are startled and run off. In the pause the screen is the plain home screen, so a touch wakes and also works as a normal tap.
- Acts that don't fit are skipped: same digits (11:11), fewer than 4 scenes or a scrolling list, fewer than 3 tiles. All acts play before one repeats.
- Night dimming hours (when opened by itself), no pictures yet, or no WebGL: the photo screensaver.
- Nothing is drawn between acts.
