import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStations, stationsUrl, nextStation } from '../src/radio.js';

const rb = (o) => ({ stationuuid: o.id, name: o.name, url: o.url, url_resolved: o.res ?? o.url, favicon: o.fav ?? '', tags: o.tags ?? '',
  codec: o.codec ?? 'MP3', bitrate: o.br ?? 128, hls: o.hls ?? 0, lastcheckok: o.ok ?? 1, clickcount: o.clicks ?? 1, votes: o.votes ?? 0 });

test('maps Radio Browser stations', () => {
  const [s] = normalizeStations([rb({ id: 'u1', name: '  Radio 103FM ', url: 'https://cdn.x/103', fav: 'https://x/l.png', tags: 'news,talk' })]);
  assert.deepEqual(s, { id: 'u1', name: 'Radio 103FM', url: 'https://cdn.x/103', logo: 'https://x/l.png', genre: 'news · talk' });
});

test('drops broken, HLS, non-http and empty entries', () => {
  const out = normalizeStations([
    rb({ id: 'a', name: 'ok', url: 'https://a' }),
    rb({ id: 'b', name: 'broken', url: 'https://b', ok: 0 }),
    rb({ id: 'c', name: 'hls', url: 'https://c/p.m3u8', hls: 1 }),
    rb({ id: 'd', name: 'ftp', url: 'ftp://d' }),
    rb({ id: 'e', name: '', url: 'https://e' }),
    null, 'junk',
  ]);
  assert.deepEqual(out.map((x) => x.id), ['a']);
  assert.deepEqual(normalizeStations('junk'), []);
});

test('dedupes the same station by name, keeping the most popular, order by popularity', () => {
  const out = normalizeStations([
    rb({ id: 'g2', name: 'Glglz', url: 'https://g2', clicks: 3 }),
    rb({ id: 'g1', name: 'glglz ', url: 'https://g1', clicks: 37 }),
    rb({ id: 'k', name: 'Kan Bet', url: 'https://k', clicks: 10 }),
  ]);
  assert.deepEqual(out.map((x) => x.id), ['g1', 'k']);
});

test('prefers https when the resolved url is http but the plain url is https', () => {
  const [s] = normalizeStations([rb({ id: 'x', name: 'x', url: 'https://x/s', res: 'http://x/s' })]);
  assert.equal(s.url, 'https://x/s');
});

test('real sample from the API parses', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const f = new URL('./fixtures/radio-browser-il.json', import.meta.url);
  if (!existsSync(f)) return;
  const out = normalizeStations(JSON.parse(readFileSync(f, 'utf8')));
  assert.ok(out.length > 20);
  assert.ok(out.every((s) => /^https?:\/\//.test(s.url) && s.name && s.id));
  assert.equal(new Set(out.map((s) => s.name.toLowerCase())).size, out.length);
});

test('stationsUrl', () => {
  assert.equal(stationsUrl('de1.api.radio-browser.info'), 'https://de1.api.radio-browser.info/json/stations/search?countrycode=IL&hidebroken=true&order=clickcount&reverse=true&limit=200');
});

test('nextStation wraps around', () => {
  const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(nextStation(l, 'c', 1).id, 'a');
  assert.equal(nextStation(l, 'a', -1).id, 'c');
  assert.equal(nextStation(l, 'zzz', 1).id, 'a');
  assert.equal(nextStation([], 'a', 1), null);
});
