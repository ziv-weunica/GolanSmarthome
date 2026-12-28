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

import { relocate } from '../src/poll.js';
import { normMac, statusMac } from '../src/shelly.js';

test('device IDs: MAC normalised from the Shelly app / API forms', () => {
  assert.equal(normMac('B81F3F5EC5E4'), 'b81f3f5ec5e4');
  assert.equal(normMac('d8:85:ac:e3:52:f4'), 'd885ace352f4');
  assert.equal(normMac('10.100.102.37'), '');
  assert.equal(normMac(undefined), '');
  assert.equal(statusMac({ sys: { mac: 'D885ACE352F4' }, 'cover:0': {} }), 'd885ace352f4'); // Gen2+
  assert.equal(statusMac({ mac: 'B81F3F5EC5E4', relays: [] }), 'b81f3f5ec5e4'); // Gen1
  assert.equal(statusMac(null), '');
});

test('relocate moves rows to the IP their MAC was found at', () => {
  const lights = [{ id: 1, ip: '10.100.102.37', mac: 'b81f3f5ec5e4' }, { id: 2, ip: '10.100.102.9', mac: '' }, { id: 3, ip: '10.100.102.12', mac: 'aaaaaaaaaaaa' }];
  const shades = [{ id: 1, ip: '10.100.102.47', mac: 'd885ace352f4' }];
  const found = { b81f3f5ec5e4: '10.100.102.52', d885ace352f4: '10.100.102.47', aaaaaaaaaaaa: undefined };
  assert.deepEqual(relocate(lights, shades, found), { lights: { 1: { ip: '10.100.102.52', online: false } }, shades: {} });
});
