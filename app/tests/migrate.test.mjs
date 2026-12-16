import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from '../src/migrate.js';

test('drops HA fields and adds Shelly defaults', () => {
  const out = migrate({
    ha: { url: 'x', token: 'y' }, liveCams: { a: 1 },
    lights: [{ id: 1, name: 'סלון', room: 'סלון', on: true, level: 40, entity: 'light.a' }],
    shades: [{ id: 2, name: 'מרפסת', room: 'תריס חשמלי', pos: 30, entity: 'cover.a' }],
    cams: [{ id: 3, name: 'דלת', entity: 'camera.a' }],
  });
  assert.equal('ha' in out, false);
  assert.equal('liveCams' in out, false);
  const l = out.lights[0];
  assert.equal('entity' in l, false);
  assert.equal(l.ip, ''); assert.equal(l.ch, 0); assert.equal(l.kind, 'light');
  assert.equal(l.name, 'סלון'); assert.equal(l.room, 'סלון'); assert.equal(l.level, 40);
  const sh = out.shades[0];
  assert.equal('entity' in sh, false); assert.equal(sh.ip, ''); assert.equal(sh.ch, 0); assert.equal(sh.name, 'מרפסת');
  const c = out.cams[0];
  assert.equal('entity' in c, false); assert.equal(c.app, 'com.smartaddx.vicohome'); assert.equal(c.snapshot, '');
});

test('keeps existing Shelly config and tolerates junk', () => {
  const out = migrate({ lights: [{ id: 1, name: 'a', ip: '10.0.0.2', ch: 1, kind: 'switch', online: true }], cams: [{ id: 1, snapshot: 'http://x/s.jpg', app: 'p' }] });
  assert.deepEqual([out.lights[0].ip, out.lights[0].ch, out.lights[0].kind], ['10.0.0.2', 1, 'switch']);
  assert.equal(out.lights[0].online, false); // never trust a stored online flag
  assert.equal(out.cams[0].snapshot, 'http://x/s.jpg'); assert.equal(out.cams[0].app, 'p');
  assert.deepEqual(migrate(null), {});
  assert.deepEqual(migrate({ lights: 'bad' }), {});
  assert.equal(migrate({ lights: [null, { id: 2 }] }).lights.length, 1);
});

test('old Spotify now-playing falls back to radio', () => {
  const out = migrate({ np: { kind: 'spotify', id: 'x' }, mediaTab: 'spotify' });
  assert.equal(out.np.kind, 'radio');
});

test('old fake TV channel / streaming app falls back to radio; M3U channel kept', () => {
  assert.equal(migrate({ np: { kind: 'app', id: 'nf' }, playing: true }).np.kind, 'radio');
  assert.equal(migrate({ np: { kind: 'tv', id: 'c11' } }).playing, false);
  const np = { kind: 'tv', id: 'https://x/1.m3u8', url: 'https://x/1.m3u8', name: 'כאן 11' };
  assert.deepEqual(migrate({ np }).np, np);
});

test('old camera placeholder crop -> photos of the real spots; custom pictures kept', () => {
  const out = migrate({ cams: [
    { id: 1, name: 'דלת כניסה', src: '/GolanSmarthome/assets/family-canal.jpeg', size: 'auto 380%', pos: '100% 0%' },
    { id: 2, name: 'חניה רכב', src: './assets/family-canal.jpeg', size: 'auto 500%', pos: '0% 0%' },
    { id: 3, name: 'אחרת', src: '/x/other.jpg', size: 'cover', pos: 'center' }] }).cams;
  assert.equal(out[0].src, '/GolanSmarthome/assets/cam-entrance.jpg');
  assert.equal(out[1].src, './assets/cam-parking.jpg');
  assert.equal(out[1].size, 'cover');
  assert.equal(out[2].src, '/x/other.jpg');
});
