// Family photos for the tablet's home screen. One small HTTP service (behind Caddy, which adds HTTPS):
//   GET  /                 upload page (public shell; does nothing without the family code)
//   GET  /api/photos       list, newest first               (family code or tablet key)
//   POST /api/photos       upload one image, raw body       (family code)
//   DELETE /api/photos/:id                                  (tablet key)
//   GET  /api/figures      the couple's pictures for the animated screensaver (tablet key), from data/figures.json
//   GET  /api/house        the model of the home for the tablet's "הבית" skin (tablet key), from data/house.json
//   GET  /p/:id.jpg, /p/:id-s.jpg   the photo / a thumbnail. The id is 128 random bits and is only given
//        out by the list, so it works as the key for that photo and <img> can load it directly.
// Every upload is re-encoded: rotated upright, at most 1600 px, no metadata (so no GPS location).
import http from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = { '/': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/style.css': ['style.css', 'text/css; charset=utf-8'] };
const MAX_FAILS = 10, FAIL_WINDOW_MS = 15 * 60000;

const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const httpError = (status, message) => Object.assign(new Error(message), { status });

export async function createApp({ dataDir, familyCode, tabletKey, maxPhotos = 2000, maxBytes = 25 * 1024 * 1024 }) {
  if (!familyCode || familyCode.length < 8 || !tabletKey || tabletKey.length < 20) throw new Error('FAMILY_CODE (8+) and TABLET_KEY (20+) must be set');
  const dir = join(dataDir, 'photos'), indexFile = join(dataDir, 'index.json');
  await mkdir(dir, { recursive: true });
  // A damaged index must stop the service, not be replaced by an empty one.
  let photos = await readFile(indexFile, 'utf8').then(JSON.parse, (e) => { if (e.code === 'ENOENT') return []; throw e; });

  // Changes to the index, and image work (memory), run one at a time.
  let queue = Promise.resolve();
  const serial = (fn) => { const r = queue.then(fn); queue = r.catch(() => {}); return r; };
  const save = async (next) => { await writeFile(`${indexFile}.tmp`, JSON.stringify(next)); await rename(`${indexFile}.tmp`, indexFile); photos = next; };

  const fails = new Map(); // address -> { n, until }: wrong codes, to stop guessing
  const role = (req) => {
    const ip = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress;
    const f = fails.get(ip), now = Date.now();
    if (f && f.until > now && f.n >= MAX_FAILS) throw httpError(429, 'too many attempts');
    const code = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1] || '';
    if (code && same(code, tabletKey)) return 'tablet';
    if (code && same(code, familyCode)) return 'family';
    if (code) {
      if (fails.size > 5000) fails.clear();
      fails.set(ip, f && f.until > now ? { n: f.n + 1, until: f.until } : { n: 1, until: now + FAIL_WINDOW_MS });
    }
    throw httpError(401, 'wrong code');
  };

  const readBody = async (req) => {
    if (Number(req.headers['content-length']) > maxBytes) throw httpError(413, 'too large');
    const parts = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > maxBytes) throw httpError(413, 'too large'); parts.push(c); }
    return Buffer.concat(parts);
  };

  const add = (body, by) => serial(async () => {
    let full, thumb;
    try {
      const { format } = await sharp(body, { limitInputPixels: 80e6 }).metadata();
      if (!['jpeg', 'png', 'webp', 'heif', 'gif'].includes(format)) throw new Error('format'); // photos only (no SVG, PDF…)
      const img = sharp(body, { limitInputPixels: 80e6 }).rotate();
      full = await img.clone().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#fff' }).jpeg({ quality: 82, progressive: true }).toBuffer();
      thumb = await sharp(full).resize(320, 320, { fit: 'cover' }).jpeg({ quality: 70 }).toBuffer();
    } catch { throw httpError(415, 'not a supported image'); }
    const hash = createHash('sha256').update(full).digest('hex');
    const old = photos.find((p) => p.hash === hash);
    if (old) return old; // the same picture again (a retry): kept once
    if (photos.length >= maxPhotos) throw httpError(507, 'album is full');
    const id = randomBytes(16).toString('hex');
    await writeFile(join(dir, `${id}.jpg`), full);
    await writeFile(join(dir, `${id}-s.jpg`), thumb);
    const p = { id, by, at: Date.now(), hash };
    await save([p, ...photos]);
    return p;
  });

  const view = ({ id, by, at }) => ({ id, by, at });
  const handle = async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname, m = req.method;
    const json = (status, body) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('x-robots-tag', 'noindex, nofollow');
    res.setHeader('referrer-policy', 'no-referrer');
    if (path.startsWith('/api/') || path.startsWith('/p/')) {
      res.setHeader('access-control-allow-origin', '*'); // no cookies: access is by code only
      if (m === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-headers': 'authorization, content-type, x-name', 'access-control-allow-methods': 'GET, POST, DELETE', 'access-control-max-age': '86400' }); return res.end(); }
    }
    if (path === '/health') return json(200, { ok: true });
    if (path === '/api/photos' && m === 'GET') { const r = role(req); return json(200, { role: r, photos: photos.map(view) }); }
    if (path === '/api/photos' && m === 'POST') {
      if (role(req) !== 'family') throw httpError(403, 'family code needed');
      let by = ''; try { by = decodeURIComponent(req.headers['x-name'] || ''); } catch { /* bad encoding: no name */ }
      return json(201, view(await add(await readBody(req), by.trim().slice(0, 30))));
    }
    const pack = /^\/api\/(figures|house)$/.exec(path)?.[1];
    if (pack && m === 'GET') {
      if (role(req) !== 'tablet') throw httpError(403, 'tablet key needed');
      const parts = await readFile(join(dataDir, `${pack}.json`), 'utf8').catch((e) => { if (e.code === 'ENOENT') throw httpError(404, `no ${pack}`); throw e; });
      const v = createHash('sha256').update(parts).digest('hex').slice(0, 16);
      return json(200, new URL(req.url, 'http://x').searchParams.get('have') === v ? { v, same: true } : { v, parts: JSON.parse(parts) });
    }
    const del = /^\/api\/photos\/([0-9a-f]{32})$/.exec(path);
    if (del && m === 'DELETE') {
      if (role(req) !== 'tablet') throw httpError(403, 'tablet key needed');
      await serial(async () => {
        if (!photos.some((p) => p.id === del[1])) return;
        await save(photos.filter((p) => p.id !== del[1]));
        await Promise.all(['', '-s'].map((s) => rm(join(dir, `${del[1]}${s}.jpg`), { force: true })));
      });
      return json(200, { ok: true });
    }
    const file = /^\/p\/([0-9a-f]{32})(-s)?\.jpg$/.exec(path);
    if (file && m === 'GET' && photos.some((p) => p.id === file[1])) {
      const s = createReadStream(join(dir, `${file[1]}${file[2] || ''}.jpg`));
      s.once('open', () => { res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable' }); s.pipe(res); });
      s.once('error', () => { if (!res.headersSent) json(404, { error: 'not found' }); else res.destroy(); });
      return undefined;
    }
    if (PAGE[path] && m === 'GET') {
      const [name, type] = PAGE[path];
      const body = await readFile(join(HERE, 'public', name));
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" });
      return res.end(body);
    }
    return json(404, { error: 'not found' });
  };

  return http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      if (!e.status) console.error(e);
      if (res.headersSent) return res.destroy();
      res.writeHead(e.status || 500, { 'content-type': 'application/json', connection: 'close' });
      return res.end(JSON.stringify({ error: e.status ? e.message : 'server error' }));
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { DATA_DIR = '/data', FAMILY_CODE, TABLET_KEY, PORT = 8080 } = process.env;
  const app = await createApp({ dataDir: DATA_DIR, familyCode: FAMILY_CODE, tabletKey: TABLET_KEY });
  app.listen(Number(PORT), () => console.log(`golan-photos on ${PORT}`));
  process.on('SIGTERM', () => { app.close(() => process.exit(0)); app.closeIdleConnections(); });
}
