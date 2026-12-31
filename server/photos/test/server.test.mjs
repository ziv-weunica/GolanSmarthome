import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createApp } from '../server.js';

const F = 'family-code-1', T = 'tablet-key-0123456789abcdef';
let dir, app, base;
const start = async (opts) => { const a = await createApp({ dataDir: dir, familyCode: F, tabletKey: T, ...opts }); await new Promise((r) => a.listen(0, '127.0.0.1', r)); return [a, `http://127.0.0.1:${a.address().port}`]; };
before(async () => { dir = await mkdtemp(join(tmpdir(), 'photos-')); [app, base] = await start(); });
after(async () => { app.close(); app.closeAllConnections(); await rm(dir, { recursive: true }); });
const call = (path, code, opts = {}) => fetch(base + path, { ...opts, headers: { ...(code ? { authorization: `Bearer ${code}` } : {}), ...opts.headers } });
const img = (color, w = 3000, h = 2000) => sharp({ create: { width: w, height: h, channels: 3, background: color } }).jpeg();

test('an upload is shrunk, turned upright, stripped of metadata, and listed', async () => {
  const body = await img('red').withExif({ IFD0: { Make: 'Phone' }, IFD3: { GPSLatitudeRef: 'N' } }).withMetadata({ orientation: 6 }).toBuffer();
  const r = await call('/api/photos', F, { method: 'POST', body, headers: { 'x-name': encodeURIComponent('נועם') } });
  assert.equal(r.status, 201);
  const p = await r.json();
  const list = await (await call('/api/photos', T)).json();
  assert.deepEqual(list, { role: 'tablet', photos: [p] });
  assert.equal(p.by, 'נועם');
  const got = await call(`/p/${p.id}.jpg`);
  assert.match(got.headers.get('cache-control'), /immutable/);
  const meta = await sharp(Buffer.from(await got.arrayBuffer())).metadata();
  assert.deepEqual([meta.width, meta.height, meta.exif, meta.orientation], [1067, 1600, undefined, undefined]);
  assert.equal((await call(`/p/${p.id}-s.jpg`)).status, 200);
  // The same picture again is kept once.
  assert.equal((await (await call('/api/photos', F, { method: 'POST', body })).json()).id, p.id);
});

test('codes: nothing without one, and each code only does its part', async () => {
  assert.equal((await call('/api/photos')).status, 401);
  assert.equal((await call('/api/photos', '', { method: 'POST', body: 'x' })).status, 401);
  assert.equal((await call('/api/photos', T, { method: 'POST', body: 'x' })).status, 403);
  const id = (await (await call('/api/photos', F)).json()).photos[0].id;
  assert.equal((await call(`/api/photos/${id}`, F, { method: 'DELETE' })).status, 403);
  assert.equal((await call('/p/' + '0'.repeat(32) + '.jpg')).status, 404);
  for (const p of ['/p/../index.json', '/p/%2e%2e/index.json', '/index.json', '/server.js']) assert.equal((await call(p)).status, 404);
});

test('rejects files that are not images, and files over the limit', async () => {
  assert.equal((await call('/api/photos', F, { method: 'POST', body: '<svg onload=alert(1)>' })).status, 415);
  assert.equal((await call('/api/photos', F, { method: 'POST', body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' })).status, 415);
  const [small, url] = await start({ maxBytes: 100 });
  const r = await fetch(`${url}/api/photos`, { method: 'POST', body: 'x'.repeat(200), headers: { authorization: `Bearer ${F}` } });
  assert.equal(r.status, 413);
  small.close(); small.closeAllConnections();
});

test('photos survive a restart; delete removes the files', async () => {
  const [again, url] = await start();
  const { photos } = await (await fetch(`${url}/api/photos`, { headers: { authorization: `Bearer ${T}` } })).json();
  assert.equal(photos.length, 1);
  again.close(); again.closeAllConnections();
  assert.equal((await call(`/api/photos/${photos[0].id}`, T, { method: 'DELETE' })).status, 200);
  assert.deepEqual((await (await call('/api/photos', T)).json()).photos, []);
  assert.deepEqual(await readdir(join(dir, 'photos')), []);
});

test('uploads at the same time all get in; a full album says so', async () => {
  const [a, url] = await start({ maxPhotos: 3 });
  const res = await Promise.all(['red', 'green', 'blue', 'white'].map(async (c) => (await fetch(`${url}/api/photos`, { method: 'POST', body: await img(c, 50, 50).toBuffer(), headers: { authorization: `Bearer ${F}` } })).status));
  assert.deepEqual(res.sort(), [201, 201, 201, 507]);
  a.close(); a.closeAllConnections();
});

test('guessing codes gets blocked, per address', async () => {
  const from = (ip, code) => call('/api/photos', code, { headers: { 'x-forwarded-for': ip } });
  for (let i = 0; i < 10; i++) assert.equal((await from('1.1.1.1', `wrong-${i}`)).status, 401);
  assert.equal((await from('1.1.1.1', F)).status, 429);
  assert.equal((await from('2.2.2.2', F)).status, 200);
});

for (const pack of ['figures', 'house']) test(`${pack}: only for the tablet, sent again only when it changes`, async () => {
  assert.equal((await call(`/api/${pack}`, T)).status, 404);
  await writeFile(join(dir, `${pack}.json`), '{"a":{"x":1}}');
  assert.equal((await call(`/api/${pack}`)).status, 401);
  assert.equal((await call(`/api/${pack}`, F)).status, 403);
  const got = await (await call(`/api/${pack}`, T)).json();
  assert.deepEqual(got.parts, { a: { x: 1 } });
  assert.deepEqual(await (await call(`/api/${pack}?have=${got.v}`, T)).json(), { v: got.v, same: true });
  await writeFile(join(dir, `${pack}.json`), '{"a":{"x":2}}');
  assert.deepEqual((await (await call(`/api/${pack}?have=${got.v}`, T)).json()).parts, { a: { x: 2 } });
});
