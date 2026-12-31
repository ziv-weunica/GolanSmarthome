import test from 'node:test';
import assert from 'node:assert/strict';
import { WARDROBE, dress } from '../src/figures/wardrobe.js';
import { roundSize, nextAct } from '../src/figures/plan.js';

const W = 160, H = 330;
const fill = (rgb, a = 255) => { const p = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) p.set([...rgb, a], i * 4); return p; };
const at = (p, x, y) => [...p.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];
const COAT = [178, 140, 92], SKIN = [236, 160, 110], NAVY = [28, 34, 62], HIS_SKIN = [205, 145, 110];

test('clothes: the coat takes the skin\'s colour, the hand and see-through pixels do not change', () => {
  const p = fill(COAT); for (let y = 195; y < 270; y++) for (let x = 0; x < 50; x++) p.set([...SKIN, 255], (y * W + x) * 4);
  p.set([...COAT, 0], (20 * W + 100) * 4);
  assert.equal(dress('her_arm', p, W, H, WARDROBE.house), true);
  const [r, , b] = at(p, 100, 80); assert.ok(b > r + 30, 'blue coat');
  assert.deepEqual(at(p, 20, 230), [...SKIN, 255]); assert.deepEqual(at(p, 100, 20), [...COAT, 0]);
});

test('clothes: the sweater changes, his skin and the bracelet do not, and light and shade stay', () => {
  const p = fill(NAVY); for (let y = 160; y < H; y++) for (let x = 0; x < W; x++) p.set([...(y > 250 && y < 258 ? [30, 28, 28] : HIS_SKIN), 255], (y * W + x) * 4);
  p.set([14, 17, 31, 255], (50 * W + 50) * 4);
  dress('him_arm', p, W, H, WARDROBE.mono);
  const lit = at(p, 80, 50), dark = at(p, 50, 50); assert.ok(lit[0] > 120 && lit[0] > lit[2] * 2); assert.ok(dark[0] < lit[0]);
  assert.deepEqual(at(p, 80, 200), [...HIS_SKIN, 255]); assert.deepEqual(at(p, 80, 254), [30, 28, 28, 255]);
});

test('clothes: classic keeps the pictures as they are', () => {
  const p = fill(COAT), was = p.slice(); assert.equal(dress('her_arm', p, W, H, WARDROBE.classic), false); assert.deepEqual(p, was);
});

test('round: as many acts as asked, never more than possible; all = every act once', () => {
  const able = ['a', 'b', 'c'];
  assert.equal(roundSize(undefined, able, []), 1); assert.equal(roundSize(2, able, []), 2); assert.equal(roundSize(3, ['a', 'b'], []), 2);
  for (let k = 0; k < 40; k++) {
    const done = []; for (let i = 0; i < k % 5; i++) nextAct(able, done);
    const last = done[done.length - 1], n = roundSize('all', able, done), seen = Array.from({ length: n }, () => nextAct(able, done));
    assert.equal(new Set(seen).size, 3); assert.notEqual(seen[0], last);
  }
});
