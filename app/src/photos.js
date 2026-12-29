// Home screen photos from the family's server (server/photos). No React here (tested in tests/photos.test.mjs).
// Photos are downloaded in the background and kept on the tablet (IndexedDB); the slideshow shows only
// kept ones, so it never waits for the network and goes on working offline.
export const KEY_STORE = 'golan-smart-home/photos-key'; // the tablet key: only on this tablet
const LIST_STORE = 'golan-smart-home/photos-list';
export const KEEP = 200; // the newest photos kept on the tablet (about 50 MB)

// 'photos.example.com' or a full link -> 'https://photos.example.com'; '' if it isn't an address.
export function normUrl(text) {
  const t = String(text || '').trim(); if (!t) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    const local = u.hostname === 'localhost';
    return (u.protocol === 'https:' || local) && (local || u.hostname.includes('.')) ? u.origin : '';
  } catch { return ''; }
}

const isId = (x) => typeof x === 'string' && /^[0-9a-f]{32}$/.test(x);
export const parsePhotos = (json) => (Array.isArray(json?.photos) ? json.photos.filter((p) => isId(p?.id)).map((p) => ({ id: p.id, by: typeof p.by === 'string' ? p.by : '', at: Number(p.at) || 0 })) : null);
export const sanitizePhotos = (p) => (p && typeof p === 'object' && !Array.isArray(p) ? { source: p.source === 'cloud' ? 'cloud' : 'local', url: normUrl(p.url) } : undefined);

// What to download and what to remove so the tablet keeps exactly the newest KEEP photos.
export function syncPlan(list, kept, keep = KEEP) {
  const want = list.slice(0, keep).map((p) => p.id), have = new Set(kept), wanted = new Set(want);
  return { get: want.filter((id) => !have.has(id)), drop: kept.filter((id) => !wanted.has(id)) };
}

// The photo after the current one (the first, if the current one is gone).
export function nextPhoto(list, curId) {
  if (!list.length) return null;
  return list[(list.findIndex((p) => p.id === curId) + 1) % list.length];
}

const ERR = { 401: 'המפתח לא נכון', 403: 'זה הקוד המשפחתי. כאן צריך את מפתח הטאבלט', 429: 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה' };
export const getKey = () => { try { return localStorage.getItem(KEY_STORE) || ''; } catch { return ''; } };
export const setKey = (k) => { try { if (k) localStorage.setItem(KEY_STORE, k); else localStorage.removeItem(KEY_STORE); } catch {} };
export const savedList = () => { try { return parsePhotos({ photos: JSON.parse(localStorage.getItem(LIST_STORE)) }) || []; } catch { return []; } };
const saveList = (l) => { try { localStorage.setItem(LIST_STORE, JSON.stringify(l)); } catch {} };

// The browser's own fetch: in the APK the patched one passes every image through the native bridge as text.
const webFetch = (...a) => (globalThis.window?.CapacitorWebFetch || globalThis.fetch)(...a);
export async function request(url, path, { key, method = 'GET', timeout = 15000, as = 'json' } = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await webFetch(url + path, { method, signal: ctl.signal, headers: key ? { authorization: `Bearer ${key}` } : {} });
    if (!r.ok) return { ok: false, status: r.status, error: ERR[r.status] || `השרת החזיר שגיאה (${r.status})` };
    return { ok: true, data: await r[as]() };
  } catch { return { ok: false, error: 'אין חיבור לשרת התמונות' }; } finally { clearTimeout(t); }
}

export async function fetchList(url, key) {
  const r = await request(url, '/api/photos', { key });
  if (!r.ok) return r;
  if (r.data?.role !== 'tablet') return { ok: false, error: r.data?.role ? ERR[403] : 'זה לא שרת התמונות' };
  const photos = parsePhotos(r.data) || [];
  saveList(photos);
  return { ok: true, photos };
}
export const deletePhoto = (url, key, id) => request(url, `/api/photos/${id}`, { key, method: 'DELETE' });
export const thumbUrl = (url, id) => `${url}/p/${id}-s.jpg`;

// --- Photos kept on the tablet ---
let db = null;
const open = () => (db ||= new Promise((res, rej) => {
  const r = indexedDB.open('golan-photos', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('img');
  r.onsuccess = () => res(r.result);
  r.onerror = () => { db = null; rej(r.error); };
}));
const tx = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction('img', mode), q = fn(t.objectStore('img')); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); }); };
export const keptIds = () => tx('readonly', (s) => s.getAllKeys()).catch(() => []);
export const keptBlob = (id) => tx('readonly', (s) => s.get(id)).catch(() => null);

// Brings the kept photos in line with the list, newest first; onKept(ids) after each change.
export async function sync(url, list, onKept, stopped = () => false) {
  let kept = await keptIds();
  const plan = syncPlan(list, kept);
  if (plan.drop.length) { await tx('readwrite', (s) => { let q; plan.drop.forEach((id) => { q = s.delete(id); }); return q; }).catch(() => {}); kept = await keptIds(); }
  if (!stopped()) onKept(kept);
  for (const id of plan.get) {
    if (stopped()) return;
    const r = await request(url, `/p/${id}.jpg`, { as: 'blob', timeout: 30000 });
    if (!r.ok) continue;
    try { await tx('readwrite', (s) => s.put(r.data, id)); } catch { return; } // storage full: keep what there is
    kept = [...kept, id];
    if (!stopped()) onKept(kept);
  }
}
