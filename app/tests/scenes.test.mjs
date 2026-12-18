import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captureState, defaultScenes, newScene, sanitizeScenes, sceneActions, sceneSummary } from '../src/scenes.js';
import { migrate } from '../src/migrate.js';

const lights = [
  { id: 1, room: 'סלון', on: true, level: 40 }, { id: 3, room: 'סלון', on: false, level: 30 },
  { id: 5, room: 'אוכל ומטבח', on: true, level: 60 }, { id: 14, room: 'מעבר ומרפסת', on: true, level: 40 },
];
const shades = [{ id: 1, pos: 30 }, { id: 2, pos: 50 }];

test('default scenes reproduce the old hard-coded behaviour', () => {
  const sc = Object.fromEntries(defaultScenes(lights, shades).map((x) => [x.id, x]));
  assert.equal(Object.keys(sc).length, 6);
  assert.ok(Object.values(sc).every((x) => x.show));
  const morning = sceneActions(sc.morning, { lights, shades });
  assert.deepEqual(morning.lights, [[1, { on: false }], [3, { on: false }], [5, { on: true, level: 100 }], [14, { on: false }]]);
  assert.deepEqual(morning.shades, [[1, 100], [2, 100]]);
  assert.deepEqual(morning.set, { scene: 'morning', armed: false });
  const evening = sceneActions(sc.evening, { lights, shades });
  assert.deepEqual(evening.lights, [[1, { on: true, level: 40 }], [3, { on: true, level: 40 }], [14, { on: true, level: 40 }]]);
  assert.deepEqual(evening.shades, [[1, 30]]);
  assert.deepEqual(evening.set, { scene: 'evening', np: { kind: 'radio', id: 'glz' }, playing: true });
  const withUrl = sceneActions(sc.evening, { lights, shades, stations: [{ id: 'glz', name: 'גלגלצ', url: 'https://x/glz' }] });
  assert.deepEqual(withUrl.set.np, { kind: 'radio', id: 'glz', name: 'גלגלצ', url: 'https://x/glz' });
  const cinema = sceneActions(sc.cinema, { lights, shades });
  assert.equal(cinema.tv, true);
  assert.deepEqual(cinema.set, { scene: 'cinema', mediaTab: 'tv', screen: 'media' });
  assert.deepEqual(sceneActions(sc.night, { lights, shades }).set, { scene: 'night', armed: true, playing: false });
});

test('devices that no longer exist are skipped; a new scene changes nothing', () => {
  const a = sceneActions({ id: 'x', lights: { 99: { on: true, level: 50 }, 1: { on: true, level: 20 } }, shades: { 7: 0 }, armed: 'keep', media: 'keep' }, { lights, shades });
  assert.deepEqual(a.lights, [[1, { on: true, level: 20 }]]);
  assert.deepEqual(a.shades, []);
  assert.deepEqual(sceneActions(newScene('n'), { lights, shades }), { lights: [], shades: [], set: { scene: 'n' } });
  assert.equal(sceneSummary(newScene('n')), 'לא משנה כלום');
});

test('capture state survives a JSON round trip (string keys)', () => {
  const cap = JSON.parse(JSON.stringify(captureState(lights, shades)));
  const a = sceneActions({ id: 'c', ...cap, armed: 'keep', media: 'keep' }, { lights, shades });
  assert.deepEqual(a.lights, [[1, { on: true, level: 40 }], [3, { on: false }], [5, { on: true, level: 60 }], [14, { on: true, level: 40 }]]);
  assert.deepEqual(a.shades, [[1, 30], [2, 50]]);
  assert.equal(sceneSummary({ ...cap, armed: 'arm', media: 'radio:glz' }), '4 אורות · 2 תריסים · דריכה · מדיה');
});

test('sanitize drops junk and clamps values; migrate uses it', () => {
  assert.equal(sanitizeScenes('bad'), undefined);
  const [s] = sanitizeScenes([null, { id: 'a', lights: { 1: { on: 1, level: 500 }, 2: 'x' }, shades: { 1: -5, 2: 'nope' }, armed: 'bogus', media: 'radio:', show: false }]);
  assert.deepEqual(s, { id: 'a', name: 'תרחיש', desc: '', show: false, lights: { 1: { on: true, level: 100 } }, shades: { 1: 0 }, armed: 'keep', lock: 'keep', media: 'keep' });
  assert.equal('scenes' in migrate({ scenes: 'bad' }), false);
  assert.equal(migrate({ scenes: [{ id: 'a' }] }).scenes.length, 1);
});

test('a Spotify playlist scene stops the radio and names the playlist', () => {
  const a = sceneActions({ id: 'sp', lights: {}, shades: {}, armed: 'keep', media: 'spotify:spotify:playlist:37i9' }, { lights, shades });
  assert.equal(a.spotify, 'spotify:playlist:37i9');
  assert.deepEqual(a.set, { scene: 'sp', playing: false });
  assert.equal(sanitizeScenes([{ id: 'x', media: 'spotify:spotify:playlist:1' }])[0].media, 'spotify:spotify:playlist:1');
});

test('old streaming-app scenes become TV scenes', () => {
  const [a, b] = sanitizeScenes([{ id: 'a', media: 'app:nf' }, { id: 'b', media: 'tv' }]);
  assert.equal(a.media, 'tv');
  assert.equal(b.media, 'tv');
});

test('a scene can lock the Nuki door (never open it)', () => {
  const sc = Object.fromEntries(defaultScenes(lights, shades).map((x) => [x.id, x]));
  assert.equal(sceneActions(sc.away, { lights, shades }).lock, true);
  assert.equal(sceneActions(sc.night, { lights, shades }).lock, true);
  assert.equal(sceneActions(sc.morning, { lights, shades }).lock, undefined);
  const [a, b] = sanitizeScenes([{ id: 'a', lock: 'lock' }, { id: 'b', lock: 'unlock' }]);
  assert.equal(a.lock, 'lock');
  assert.equal(b.lock, 'keep');
  assert.match(sceneSummary({ lights: {}, shades: {}, armed: 'keep', lock: 'lock', media: 'keep' }), /נעילת דלת/);
});
