// The couple's pictures: downloaded once from the family's server (server/photos, tablet key) and kept on the
// tablet, so the screensaver works offline. Its own database: photos.js clears everything that isn't a listed photo.
import { request } from '../photos.js';
import { PARTS } from './rig.js';

const num = (x) => Number.isFinite(x) && x >= 0 && x <= 4096;
export const goodPack = (p) => !!p && typeof p.v === 'string' && !!p.parts && PARTS.every((n) => {
  const q = p.parts[n]; return q && num(q.x) && num(q.y) && num(q.w) && num(q.h) && q.w > 0 && q.h > 0 && typeof q.src === 'string' && q.src.startsWith('data:image/webp;base64,');
});

let db = null;
const open = () => (db ||= new Promise((res, rej) => {
  const r = indexedDB.open('golan-figures', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('pack');
  r.onsuccess = () => res(r.result);
  r.onerror = () => { db = null; rej(r.error); };
}));
const tx = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction('pack', mode), q = fn(t.objectStore('pack')); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); }); };
export const keptPack = () => tx('readonly', (s) => s.get('pack')).then((p) => (goodPack(p) ? p : null), () => null);

// { ok, pack } (pack: the new one, or the same object when nothing changed) or { ok: false, error }.
export async function fetchPack(url, key, have) {
  const r = await request(url, `/api/figures${have ? `?have=${have.v}` : ''}`, { key, timeout: 60000 });
  if (!r.ok) return { ok: false, error: r.status === 404 ? 'הדמויות עוד לא הותקנו בשרת' : r.error };
  if (have && r.data?.same) return { ok: true, pack: have };
  if (!goodPack(r.data)) return { ok: false, error: 'קובץ הדמויות בשרת לא תקין' };
  await tx('readwrite', (s) => s.put(r.data, 'pack')).catch(() => {}); // storage full: works until the app restarts
  return { ok: true, pack: r.data };
}
