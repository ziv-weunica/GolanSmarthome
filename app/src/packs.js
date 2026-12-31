// Private picture packs (the couple of the screensaver, the model of our home): made for this family, so they are
// never part of this public repo. Downloaded once from the family's server (server/photos, tablet key) and kept on
// the tablet, each in its own database (photos.js clears everything that isn't a listed photo), so they work offline.
import { request } from './photos.js';

export function makePack({ db: name, path, good, missing, bad }) {
  let db = null;
  const open = () => (db ||= new Promise((res, rej) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pack');
    r.onsuccess = () => res(r.result);
    r.onerror = () => { db = null; rej(r.error); };
  }));
  const tx = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction('pack', mode), q = fn(t.objectStore('pack')); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); }); };
  const keep = (p) => tx('readwrite', (s) => s.put(p, 'pack')).catch(() => {}); // storage full: works until the app restarts
  return {
    kept: () => tx('readonly', (s) => s.get('pack')).then((p) => (good(p) ? p : null), () => null),
    // { ok, pack } (pack: the new one, or the same object when nothing changed) or { ok: false, error }.
    async fetch(url, key, have) {
      const r = await request(url, `${path}${have ? `?have=${have.v}` : ''}`, { key, timeout: 60000 });
      if (!r.ok) return { ok: false, error: r.status === 404 ? missing : r.error };
      if (have && r.data?.same) return { ok: true, pack: have };
      if (!good(r.data)) return { ok: false, error: bad };
      await keep(r.data);
      return { ok: true, pack: r.data };
    },
    // The same file the server holds, chosen on the tablet. Its version is unknown, so the server's one replaces it.
    async fromText(text) {
      let parts = null; try { parts = JSON.parse(text); } catch { /* not JSON: refused below */ }
      const p = { v: 'file', parts };
      if (!good(p)) return { ok: false, error: bad };
      await keep(p);
      return { ok: true, pack: p };
    },
  };
}
