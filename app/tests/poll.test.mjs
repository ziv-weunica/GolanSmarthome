import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowPatch, revertPatch } from '../src/poll.js';

const light = { id: 1, ip: '10.0.0.5', ch: 0, kind: 'light', on: false, level: 40 };

test('answering device is online even when the channel is missing', () => {
  assert.deepEqual(rowPatch({ ...light, ch: 3 }, false, { 'switch:0': { output: true } }, 2, false), { online: true, missing: true });
  assert.deepEqual(rowPatch({ id: 2, ip: '10.0.0.6', ch: 0 }, true, { 'cover:0': { state: 'stopped' } }, 2, false), { online: true, missing: true });
});

test('no reply → offline, state untouched', () => {
  assert.deepEqual(rowPatch(light, false, null, 2, false), { online: false });
});

test('light row on a relay device fixes its kind (gen2 and gen1)', () => {
  assert.deepEqual(rowPatch(light, false, { 'switch:0': { output: true } }, 2, false), { online: true, missing: false, kind: 'switch', on: true });
  assert.deepEqual(rowPatch(light, false, { relays: [{ ison: true }] }, 1, false), { online: true, missing: false, kind: 'switch', on: true });
  assert.deepEqual(rowPatch({ ...light, kind: 'switch' }, false, { 'light:0': { output: true, brightness: 20 } }, 2, false), { online: true, missing: false, kind: 'light', on: true, level: 20 });
});

test('held row keeps its state but still gets online/kind', () => {
  assert.deepEqual(rowPatch(light, false, { 'switch:0': { output: true } }, 2, true), { online: true, missing: false, kind: 'switch' });
  assert.deepEqual(rowPatch(light, false, { 'light:0': { output: true, brightness: 9 } }, 2, true), { online: true, missing: false });
});

test('revertPatch restores pre-command values', () => {
  assert.deepEqual(revertPatch({ on: true, level: 30 }), { on: true, level: 30, online: false });
  assert.deepEqual(revertPatch({ pos: 70 }), { pos: 70, online: false });
  assert.deepEqual(revertPatch(undefined), { online: false });
});
