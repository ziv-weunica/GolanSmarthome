#!/usr/bin/env bash
# Installs or updates the family photos service on the server. Run there (needs docker and the running Caddy):
#   bash install.sh photos.example.com [figures.json] [house.json]
# figures.json: the pictures for the animated screensaver; house.json: the model of the home for the "הבית" skin
# (private: never in the repo). Files not given stay as they are on the server.
# Safe to run again: keeps the codes and the photos. Caddy's file is backed up, and put back if the change is refused.
set -euo pipefail
SITE="${1:-}"
[[ "$SITE" =~ ^[A-Za-z0-9.-]+\.[A-Za-z0-9-]+$ ]] || { echo "usage: bash install.sh <host name> [figures.json] [house.json]"; exit 1; }
shift
PACKS=()   # "name=file"
for F in "$@"; do
  [ -s "$F" ] || { echo "file not found: $F"; exit 1; }
  case "$(basename "$F")" in
    figures*.json) PACKS+=("figures=$F") ;;
    house*.json) PACKS+=("house=$F") ;;
    *) echo "unknown file (expected figures.json or house.json): $F"; exit 1 ;;
  esac
done
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIR="${PHOTOS_DIR:-/opt/apps/photos}"
CADDY_DIR="${CADDY_DIR:-/opt/apps/caddy}"
SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"
DOCKER="docker"; docker info >/dev/null 2>&1 || DOCKER="$SUDO docker"

$SUDO mkdir -p "$DIR/data"
if [ "$SRC" != "$DIR" ]; then
  $SUDO cp -r "$SRC"/{server.js,package.json,package-lock.json,Dockerfile,.dockerignore,docker-compose.yml,install.sh,public} "$DIR/"
fi
for P in ${PACKS[@]+"${PACKS[@]}"}; do $SUDO cp "${P#*=}" "$DIR/data/${P%%=*}.json"; done
$SUDO chown -R 1000:1000 "$DIR/data"   # "node" in the container

# Codes: made once, here, and never sent anywhere. No look-alike characters (0/o, 1/l).
code() { LC_ALL=C tr -dc 'abcdefghjkmnpqrstuvwxyz23456789' < <(head -c 4096 /dev/urandom) | cut -c1-"$1"; }
if ! $SUDO test -s "$DIR/.env"; then
  printf 'FAMILY_CODE=%s\nTABLET_KEY=%s\n' "$(code 12)" "$(code 20)" | $SUDO tee "$DIR/.env" >/dev/null
  $SUDO chmod 600 "$DIR/.env"
fi

$DOCKER network inspect web >/dev/null
$SUDO sh -c "cd '$DIR' && docker compose up -d --build --wait"

# Caddy: add the site once.
CADDY="$($DOCKER ps --format '{{.Names}} {{.Image}}' | awk '$2 ~ /caddy/ {print $1; exit}')"
FILE="$CADDY_DIR/Caddyfile"
BLOCK="$SITE {
	reverse_proxy golan-photos:8080
}"
if ! $SUDO test -f "$FILE" || [ -z "$CADDY" ]; then
  printf '\nCould not find Caddy or %s. Add this to your Caddyfile and reload it:\n%s\n' "$FILE" "$BLOCK"
elif $SUDO grep -qF "$SITE" "$FILE"; then
  echo "Caddy already has $SITE"
else
  BACKUP="$FILE.bak-$(date +%Y%m%d%H%M%S)"
  $SUDO cp "$FILE" "$BACKUP"
  printf '\n%s\n' "$BLOCK" | $SUDO tee -a "$FILE" >/dev/null   # same file (inode): it may be mounted by itself
  if ! $DOCKER exec "$CADDY" grep -qF "$SITE" /etc/caddy/Caddyfile \
    || ! $DOCKER exec "$CADDY" caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1 \
    || ! $DOCKER exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile; then
    $SUDO sh -c "cat '$BACKUP' > '$FILE'"
    printf '\nCaddy did not accept the change, so its file was put back. Add this by hand:\n%s\n' "$BLOCK"
    exit 1
  fi
fi

FAMILY="$($SUDO sed -n 's/^FAMILY_CODE=//p' "$DIR/.env")"; TABLET="$($SUDO sed -n 's/^TABLET_KEY=//p' "$DIR/.env")"
cat <<OUT

Ready.
  Link for the family (keep it in the family):  https://$SITE/#code=$FAMILY
  For the tablet, Settings -> Home screen:
    Address:     $SITE
    Tablet key:  $TABLET
  Photos are in $DIR/data (add this folder to the nightly backup).
OUT
