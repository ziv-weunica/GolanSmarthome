import test from 'node:test';
import assert from 'node:assert/strict';
import { canPlay, cardSwaps, clockPlan, nextAct } from '../src/figures/plan.js';
import { IDLE, PARTS, RIG, legOps, walkLayers, warp } from '../src/figures/rig.js';
import { goodPack } from '../src/figures/pack.js';

const run = (text) => { // plays the plan; the digit elements as they stand on the clock
  const d = [...text], p = clockPlan(d); if (!p) return null;
  const at = [0, 1, 2, 3], swap = ([a, b]) => { const i = at.indexOf(a), j = at.indexOf(b); at[i] = b; at[j] = a; };
  p.swaps.forEach(swap); const mixed = at.map((i) => d[i]).join('');
  [...p.swaps].reverse().forEach(swap);
  return { mixed, back: at.map((i) => d[i]).join(''), flip: p.flip };
};

test('clock: for every minute of the day the scramble shows another time and is undone', () => {
  for (let m = 0; m < 1440; m++) {
    const t = `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}`, r = run(t);
    if (new Set(t).size === 1) { assert.equal(r, null, t); continue; }
    assert.notEqual(r.mixed, t); assert.equal(r.back, t);
    assert.equal(r.flip === null, !/[69]/.test(t), t);
  }
});

test('acts: only what the screen allows, all of them before a repeat, never twice in a row', () => {
  assert.deepEqual(canPlay({ panel: true, cards: 6, tiles: 4, digits: [...'2126'] }), ['digits', 'push', 'sit', 'order', 'stage']);
  assert.deepEqual(canPlay({ panel: true, cards: 2, tiles: 4, digits: [...'1111'] }), ['push', 'sit', 'stage']);
  const able = ['a', 'b', 'c'], done = [], seen = [];
  for (let i = 0; i < 60; i++) seen.push(nextAct(able, done));
  for (let i = 0; i < 60; i += 3) assert.equal(new Set(seen.slice(i, i + 3)).size, 3);
  for (let i = 1; i < 60; i++) assert.notEqual(seen[i], seen[i - 1]);
  for (let n = 4; n < 9; n++) for (const [a, b] of cardSwaps(n)) assert.ok(a !== b && a < n && b < n && a >= 0);
});

test('walk: the lowest foot stays on the floor and every layer has a picture', () => {
  for (const who of ['him', 'her']) for (let i = 0; i < 40; i++) {
    const R = RIG[who], legs = walkLayers(who, i / 40).filter(([n]) => n === `${who}_leg`);
    const low = Math.max(...legs.flatMap(([, ops]) => [R.heel, R.toe].map((p) => warp(...p, ops)[1])));
    assert.ok(Math.abs(low - R.foot) < 12, `${who} ${i} ${low}`);
    walkLayers(who, i / 40).forEach(([n]) => assert.ok(PARTS.includes(n)));
  }
  assert.ok(RIG.him.L > 800 && RIG.her.L > 800 && legOps(RIG.him, 0).length === 3);
  assert.deepEqual(warp(10, 20, []), [10, 20]);
});

test('pack: refused when a picture is missing or is not an image', () => {
  const q = { x: 1, y: 1, w: 9, h: 9, src: 'data:image/webp;base64,AA' }, parts = Object.fromEntries(PARTS.map((n) => [n, q]));
  assert.ok(goodPack({ v: 'a', parts })); assert.equal(Object.keys(IDLE).length, 12);
  assert.ok(!goodPack(null)); assert.ok(!goodPack({ v: 'a', parts: { ...parts, him_sit: undefined } }));
  assert.ok(!goodPack({ v: 'a', parts: { ...parts, him_sit: { ...q, src: 'https://x' } } }));
});
