// Spotify: login (Authorization Code + PKCE, no server) and Web API remote control (Spotify Connect).
// Sound comes from a Spotify Connect device: the Spotify app on the tablet, a speaker or the TV.
// The pure helpers at the top are tested in tests/spotify.test.mjs; the rest needs a browser.
import { sha256Fallback } from './pin.js';

export const NATIVE_REDIRECT = 'golan-smarthome://spotify-callback';
export const SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private playlist-read-collaborative';
const TOKENS = 'golan-smart-home/spotify-tokens';
const PKCE = 'golan-smart-home/spotify-pkce';
const API = 'https://api.spotify.com/v1';

// ---------- pure helpers ----------
export const b64url = (bytes) => {
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
// Web: the page itself (no query/hash), e.g. https://ziv-weunica.github.io/GolanSmarthome/
export const redirectFor = (native, loc) => (native ? NATIVE_REDIRECT : loc.origin + loc.pathname);

export function authUrl({ clientId, redirect, challenge, state }) {
  const q = new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: redirect, code_challenge_method: 'S256', code_challenge: challenge, scope: SCOPES, state });
  return `https://accounts.spotify.com/authorize?${q}`;
}

// The code/state/error from a redirect URL (web page or golan-smarthome:// link); null if it isn't one.
export function parseCallback(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const q = u.searchParams;
  if (!q.has('state') || !(q.has('code') || q.has('error'))) return null;
  return { code: q.get('code') || '', state: q.get('state'), error: q.get('error') || '' };
}

// /me/player JSON (or null for 204 "nothing playing") -> what the player shows.
export function parsePlayer(j) {
  if (!j || !j.device) return null;
  const it = j.item || {};
  const imgs = it.album?.images || it.images || [];
  return {
    playing: !!j.is_playing,
    title: it.name || '',
    artist: (it.artists || []).map((a) => a.name).join(', ') || it.show?.name || '',
    art: (imgs.find((x) => x.width && x.width <= 320) || imgs[0] || {}).url || '',
    progress: j.progress_ms || 0, duration: it.duration_ms || 0,
    context: j.context?.uri || '',
    device: { id: j.device.id, name: j.device.name, type: j.device.type, volume: j.device.volume_percent ?? null, canVolume: j.device.supports_volume !== false },
  };
}

// Which device to play on: the active one, else the remembered one (by name; ids change), else this tablet's
// Spotify app (a "Tablet"/"Smartphone" device), else the first one.
export function pickDevice(devices, preferredName) {
  if (!devices?.length) return null;
  return devices.find((d) => d.is_active) || devices.find((d) => preferredName && d.name === preferredName)
    || devices.find((d) => /tablet|smartphone/i.test(d.type)) || devices[0];
}

// Spotify API error -> a Hebrew message for the screen.
export function errorText(status, reason) {
  if (status === 401) return 'החיבור לספוטיפיי פג. צריך להתחבר מחדש.';
  if (status === 403 && /PREMIUM/i.test(reason || '')) return 'שליטה בניגון דורשת חשבון Spotify Premium.';
  if (status === 403) return 'ספוטיפיי סירבה לפעולה (אולי החשבון לא ברשימת המשתמשים של האפליקציה בפורטל המפתחים).';
  if (status === 404) return 'אין מכשיר ספוטיפיי פעיל. פותחים את ספוטיפיי בטאבלט (או ברמקול) ומנסים שוב.';
  if (status === 429) return 'יותר מדי בקשות לספוטיפיי. מנסים שוב בעוד רגע.';
  if (!status) return 'אין חיבור לספוטיפיי (רשת).';
  return `שגיאה מספוטיפיי (${status}).`;
}

// ---------- browser side ----------
const readJson = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
export const isConnected = () => !!readJson(TOKENS)?.refresh;
export const logout = () => { localStorage.removeItem(TOKENS); localStorage.removeItem(PKCE); };

async function sha256(bytes) {
  if (globalThis.crypto?.subtle) return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return sha256Fallback(bytes); // plain http (dev server by LAN address): no crypto.subtle
}

// Step 1: build the Spotify login URL (the verifier waits in localStorage for the redirect back).
export async function startLogin(clientId, redirect) {
  const rnd = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));
  const verifier = rnd(48), state = rnd(12);
  const challenge = b64url(await sha256(new TextEncoder().encode(verifier)));
  localStorage.setItem(PKCE, JSON.stringify({ verifier, state, clientId, redirect }));
  return authUrl({ clientId, redirect, challenge, state });
}

async function tokenRequest(params) {
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(j.error_description || j.error || `token ${r.status}`);
  return j;
}
const saveTokens = (j, clientId, prevRefresh) => localStorage.setItem(TOKENS, JSON.stringify({
  access: j.access_token, refresh: j.refresh_token || prevRefresh, exp: Date.now() + (j.expires_in - 60) * 1000, clientId,
}));

// Step 2: the redirect came back. Returns '' on success, or an error message.
export async function finishLogin(cb) {
  const p = readJson(PKCE);
  if (!p || cb.state !== p.state) return 'ההתחברות לא הושלמה (פג תוקף). מנסים שוב.';
  localStorage.removeItem(PKCE);
  if (cb.error) return cb.error === 'access_denied' ? 'ההתחברות בוטלה.' : `ספוטיפיי: ${cb.error}`;
  try {
    const j = await tokenRequest({ grant_type: 'authorization_code', code: cb.code, redirect_uri: p.redirect, client_id: p.clientId, code_verifier: p.verifier });
    saveTokens(j, p.clientId);
    return '';
  } catch (e) { return `ההתחברות נכשלה: ${e.message}`; }
}

let refreshing = null;
async function accessToken() {
  const t = readJson(TOKENS);
  if (!t?.refresh) return '';
  if (t.access && Date.now() < t.exp) return t.access;
  // One refresh at a time (several polls can ask together); PKCE refresh tokens rotate.
  refreshing ||= tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: t.clientId })
    .then((j) => { saveTokens(j, t.clientId, t.refresh); return j.access_token; })
    .catch((e) => { if (/invalid_grant/i.test(e.message)) logout(); return ''; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

// Web API call. Resolves { ok, status, data, error } and never throws.
export async function api(path, { method = 'GET', body } = {}) {
  const token = await accessToken();
  if (!token) return { ok: false, status: 401, error: errorText(401) };
  try {
    const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 204 || r.status === 202) return { ok: true, status: r.status, data: null };
    const j = await r.json().catch(() => null);
    if (!r.ok) return { ok: false, status: r.status, error: errorText(r.status, j?.error?.reason || j?.error?.message) };
    return { ok: true, status: r.status, data: j };
  } catch { return { ok: false, status: 0, error: errorText(0) }; }
}

export const getPlayer = async () => { const r = await api('/me/player?additional_types=episode'); return { ...r, player: r.ok ? parsePlayer(r.data) : null }; };
export const getDevices = async () => { const r = await api('/me/player/devices'); return r.ok ? r.data?.devices || [] : []; };
export async function getPlaylists() {
  const r = await api('/me/playlists?limit=50');
  return r.ok ? (r.data?.items || []).filter(Boolean).map((p) => ({ uri: p.uri, name: p.name, art: (p.images || []).slice(-1)[0]?.url || '', count: p.tracks?.total ?? p.items?.total ?? null })) : [];
}

// Play a playlist (or resume, with no uri) on the best device. Returns '' or an error message.
export async function play(uri, preferredName) {
  const dev = pickDevice(await getDevices(), preferredName);
  if (!dev) return errorText(404);
  const r = await api(`/me/player/play?device_id=${encodeURIComponent(dev.id)}`, { method: 'PUT', body: uri ? { context_uri: uri } : undefined });
  return r.ok ? '' : r.error;
}
export const control = async (what) => {
  const r = what === 'pause' ? await api('/me/player/pause', { method: 'PUT' })
    : await api(`/me/player/${what}`, { method: 'POST' }); // next | previous
  return r.ok ? '' : r.error;
};
export const setVolume = async (v) => { const r = await api(`/me/player/volume?volume_percent=${Math.round(v)}`, { method: 'PUT' }); return r.ok ? '' : r.error; };
export const transfer = async (id) => { const r = await api('/me/player', { method: 'PUT', body: { device_ids: [id], play: true } }); return r.ok ? '' : r.error; };
