import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAP, lum, skyOf, toneDown } from '../src/window/soft.js';

const on = (v) => Math.round(v * 0.87 + 255 * 0.13); // a glass card over it
test('white text stays readable over any photo', () => {
  for (const px of [[255, 255, 255], [255, 220, 120], [120, 200, 255], [30, 20, 10], [0, 0, 0]]) {
    const d = toneDown(new Uint8ClampedArray([...px, 255, 90, 90, 90, 255, 255, 255, 255, 255]));
    for (let i = 0; i < d.length; i += 4) {
      assert.ok(lum(d[i], d[i + 1], d[i + 2]) <= CAP + 0.001);
      assert.ok(1.05 / (lum(on(d[i]), on(d[i + 1]), on(d[i + 2])) + 0.05) >= 4.5);
      assert.equal(d[i + 3], 255);
    }
  }
});
test('a dark photo is left as it is', () => {
  assert.deepEqual([...toneDown(new Uint8ClampedArray([40, 30, 20, 255, 10, 10, 10, 255]))], [40, 30, 20, 255, 10, 10, 10, 255]);
});
test('the view through the windows follows the sun', () => {
  const at = (h, m = 0) => skyOf(new Date(Date.UTC(2026, 5, 21, h, m)), 'tlv'); // Tel Aviv: sunrise 02:34, sunset 16:50 UTC
  assert.equal(at(9), 'day'); assert.equal(at(16, 50), 'low'); assert.equal(at(2, 30), 'low'); assert.equal(at(21), 'night');
});
