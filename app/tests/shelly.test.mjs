import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validIp, parseInfo, cmdUrl, statusUrl, parseStatus, channelsOf, get } from '../src/shelly.js';

test('validIp', () => {
  assert.equal(validIp('10.100.102.40'), true);
  for (const bad of ['10.100.102.', 'abc', '', undefined, null, '10.100.102.256', '1.2.3.4.5', ' 10.0.0.1']) assert.equal(validIp(bad), false, String(bad));
});

test('parseInfo gen2 and gen1', () => {
  const g2 = parseInfo({ gen: 2, model: 'SNSW-102P16EU', name: 'Salon', mac: 'AABB' });
  assert.deepEqual(g2, { gen: 2, model: 'SNSW-102P16EU', name: 'Salon', mac: 'AABB' });
  const g1 = parseInfo({ type: 'SHSW-25', mac: 'X' });
  assert.equal(g1.gen, 1); assert.equal(g1.model, 'SHSW-25'); assert.equal(g1.mac, 'X');
  assert.equal(parseInfo(null), null);
});

test('cmdUrl gen2', () => {
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 1, gen: 2 }, 'switch', { on: true }), 'http://10.0.0.5/rpc/Switch.Set?id=1&on=true');
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 0, gen: 2 }, 'light', { on: true, level: 40 }), 'http://10.0.0.5/rpc/Light.Set?id=0&on=true&brightness=40');
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 0, gen: 2 }, 'cover', { pos: 30 }), 'http://10.0.0.5/rpc/Cover.GoToPosition?id=0&pos=30');
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 0, gen: 3 }, 'light', { on: false }), 'http://10.0.0.5/rpc/Light.Set?id=0&on=false');
});

test('cmdUrl gen1', () => {
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 0, gen: 1 }, 'switch', { on: false }), 'http://10.0.0.5/relay/0?turn=off');
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 0, gen: 1 }, 'light', { on: true, level: 40 }), 'http://10.0.0.5/light/0?turn=on&brightness=40');
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 0, gen: 1 }, 'cover', { pos: 30 }), 'http://10.0.0.5/roller/0?go=to_pos&roller_pos=30');
});

test('cmdUrl clamps and rounds, rejects bad ip', () => {
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 0, gen: 2 }, 'cover', { pos: 130.6 }), 'http://10.0.0.5/rpc/Cover.GoToPosition?id=0&pos=100');
  assert.equal(cmdUrl({ ip: '10.0.0.5', ch: 0, gen: 2 }, 'light', { on: true, level: -4 }), 'http://10.0.0.5/rpc/Light.Set?id=0&on=true&brightness=0');
  assert.equal(cmdUrl({ ip: 'abc', ch: 0, gen: 2 }, 'switch', { on: true }), null);
});

test('statusUrl', () => {
  assert.equal(statusUrl('10.0.0.5', 2), 'http://10.0.0.5/rpc/Shelly.GetStatus');
  assert.equal(statusUrl('10.0.0.5', 1), 'http://10.0.0.5/status');
});

test('parseStatus gen2', () => {
  assert.deepEqual(parseStatus({ 'switch:1': { output: true } }, 2, 'switch', 1), { on: true });
  assert.deepEqual(parseStatus({ 'light:0': { output: true, brightness: 55 } }, 2, 'light', 0), { on: true, level: 55 });
  assert.deepEqual(parseStatus({ 'cover:0': { current_pos: 70 } }, 2, 'cover', 0), { pos: 70 });
  assert.equal(parseStatus({ 'switch:0': { output: true } }, 2, 'switch', 1), null);
});

test('parseStatus gen1', () => {
  assert.deepEqual(parseStatus({ relays: [{ ison: false }] }, 1, 'switch', 0), { on: false });
  assert.deepEqual(parseStatus({ lights: [{ ison: true, brightness: 20 }] }, 1, 'light', 0), { on: true, level: 20 });
  assert.deepEqual(parseStatus({ rollers: [{ current_pos: 10 }] }, 1, 'cover', 0), { pos: 10 });
  assert.equal(parseStatus({ relays: [{ ison: false }] }, 1, 'switch', 1), null);
  assert.equal(parseStatus(null, 1, 'switch', 0), null);
});

test('channelsOf', () => {
  assert.deepEqual(channelsOf({ gen: 2 }, { 'switch:0': {}, 'switch:1': {}, sys: {} }), [{ ch: 0, kind: 'switch' }, { ch: 1, kind: 'switch' }]);
  assert.deepEqual(channelsOf({ gen: 1 }, { rollers: [{}] }), [{ ch: 0, kind: 'cover' }]);
  assert.deepEqual(channelsOf({ gen: 1 }, { relays: [{}, {}] }), [{ ch: 0, kind: 'switch' }, { ch: 1, kind: 'switch' }]);
  assert.deepEqual(channelsOf({ gen: 1 }, null), []);
});

test('get resolves null on failure, within timeout', async () => {
  const t = Date.now();
  assert.equal(await get('http://127.0.0.1:9/', 2500), null);
  assert.ok(Date.now() - t < 3000);
});

test('get in the APK uses native CapacitorHttp with timeouts', async () => {
  const calls = [];
  globalThis.window = { Capacitor: { isNativePlatform: () => true, Plugins: { CapacitorHttp: { get: async (o) => { calls.push(o); return { status: 200, data: { ok: 1 } }; } } } } };
  try {
    assert.deepEqual(await get('http://10.0.0.5/shelly', 1500), { ok: 1 });
    assert.equal(calls[0].url, 'http://10.0.0.5/shelly');
    assert.equal(calls[0].connectTimeout, 1500); assert.equal(calls[0].readTimeout, 1500);
    window.Capacitor.Plugins.CapacitorHttp.get = async () => ({ status: 500, data: {} });
    assert.equal(await get('http://10.0.0.5/x'), null);
    window.Capacitor.Plugins.CapacitorHttp.get = async () => { throw new Error('timeout'); };
    assert.equal(await get('http://10.0.0.5/x'), null);
    window.Capacitor.Plugins.CapacitorHttp.get = async () => ({ status: 200, data: 'not json' });
    assert.deepEqual(await get('http://10.0.0.5/x'), {});
  } finally { delete globalThis.window; }
});
