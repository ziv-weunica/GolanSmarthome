# Family photos on the home screen (approved 2026-12-28)

**Why:** any family member adds photos from a phone and they join the home slideshow within about a minute.

**Approaches:** a small service of our own (chosen: light, does only this) or Immich (phone app and albums, but a
database and regular upgrades to look after).

**Server** (`server/photos`): Node + sharp in a container on the `web` network behind the existing Caddy. Upload page
with one family code; the tablet has its own key (view, delete). Uploads are re-encoded: 1600 px, no location data.
Files in `/opt/apps/photos/data`. `install.sh <host>` installs or updates, makes the codes on the server, adds the site to Caddy.

**App:** Settings → מסך הבית → מקור: built-in photos or cloud. In cloud mode the list is read every minute, the newest
200 photos are kept on the tablet, and only kept photos are shown, so it works offline.

**No black screen:** a photo goes on screen only after it is decoded, fading in over the previous one, which stays
fully visible. Until the first cloud photo is ready the built-in ones are shown.

**Out of scope:** the screensaver (still the built-in photos), albums, approval before showing.
