import { test } from 'node:test';
import assert from 'node:assert/strict';
import { between, glowOf, modelLight, modelShade } from '../src/house/rules.js';
import { skinNow } from '../src/skins.js';
import { NAMES, goodHouse } from '../src/house/pack.js';
import { cmdUrl } from '../src/shelly.js';
import { isDay } from '../src/schedule.js';
import { migrate } from '../src/migrate.js';

const L = (id, name, x = {}) => ({ id, name, on: true, level: 55, kind: 'light', ...x });
test('the model shows the balcony light and shutter; the admin can choose others', () => {
  const s = { lights: [L(1, 'סלון אווירה'), L(2, 'מרפסת'), L(3, 'תאורת אווירה מרפסת')], shades: [{ id: 1, name: 'מרפסת' }, { id: 2, name: 'חדר עידו' }] };
  assert.equal(modelLight(s).id, 3);
  assert.equal(modelShade(s).id, 1);
  assert.equal(modelLight({ ...s, house: { light: 1 } }).id, 1);
  assert.equal(modelShade({ ...s, house: { shade: 2 } }).id, 2);
  s.lights[2].hidden = true;
  assert.equal(modelLight({ ...s, house: { light: 3 } }).id, 2); // a hidden one is not shown
  assert.equal(modelLight({ lights: [L(1, 'מטבח')] }), null);
  assert.equal(modelShade({ shades: [{ id: 2, name: 'חדר עידו' }] }), null);
});
test('brightness: off, relay, dimmer', () => {
  assert.equal(glowOf(null), 0); assert.equal(glowOf(L(1, 'x', { on: false })), 0);
  assert.equal(glowOf(L(1, 'x', { kind: 'switch', level: 3 })), 80);
  assert.equal(glowOf(L(1, 'x', { level: 1 })), 8); assert.equal(glowOf(L(1, 'x')), 55);
});
test('shutter positions between the rendered ones', () => {
  assert.deepEqual(between(0), [0, 33, 0]); assert.deepEqual(between(33), [33, 67, 0]);
  assert.deepEqual(between(100), [67, 100, 1]); assert.deepEqual(between(50), [33, 67, 0.5]);
});
test('the skin waits for the model, and never touches Settings', () => {
  assert.equal(skinNow({ skin: 'house', screen: 'home' }, {}), 'house');
  assert.equal(skinNow({ skin: 'house', screen: 'home' }, null), 'classic');
  assert.equal(skinNow({ skin: 'house', screen: 'settings' }, {}), 'classic');
  assert.equal(skinNow({ screen: 'home' }, {}), 'classic');
  assert.equal(skinNow({ skin: 'mono', screen: 'home' }, null), 'mono'); // needs no file
  assert.equal(skinNow({ skin: 'mono', screen: 'settings' }, null), 'classic');
});
test('model file check', () => {
  const p = { v: 'x', parts: { box: [810, 423, 1563, 1150], lamp: [1, 2], balcony: [1, 2], shutter: [1, 2], images: Object.fromEntries(NAMES.map((n) => [n, 'data:image/webp;base64,AA'])) } };
  assert.equal(NAMES.length, 19);
  assert.equal(goodHouse(p), true);
  const { living, ...rest } = p.parts.images;
  assert.equal(goodHouse({ ...p, parts: { ...p.parts, images: rest } }), false);
  assert.equal(goodHouse({ ...p, parts: { ...p.parts, box: [0, 0, 0, 0] } }), false);
  assert.equal(goodHouse({ v: 'x', parts: null }), false); assert.equal(goodHouse(null), false);
});
test('shutter stop command', () => {
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 0, gen: 2 }, 'cover', { stop: true }), 'http://10.0.0.5/rpc/Cover.Stop?id=0');
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 1, gen: 1 }, 'cover', { stop: true }), 'http://10.0.0.5/roller/1?go=stop');
});
test('day and night by the sun', () => {
  assert.equal(isDay(new Date(2026, 5, 21, 12)), true);
  assert.equal(isDay(new Date(2026, 5, 21, 0, 30)), false);
});
test('saved state: unknown skin and broken choices are dropped', () => {
  assert.equal(migrate({ skin: 'house' }).skin, 'house'); assert.equal(migrate({ skin: 'mono' }).skin, 'mono'); assert.equal('skin' in migrate({ skin: 'zzz' }), false);
  assert.deepEqual(migrate({ house: { light: 3, x: 1 } }).house, { light: 3, shade: null }); assert.equal('house' in migrate({ house: [] }), false);
});
