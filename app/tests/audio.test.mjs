import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickOutput, outputLabel } from '../src/audio.js';

// Android AudioDeviceInfo types: 2 builtin speaker, 3 wired headset, 4 wired headphones, 7 BT SCO (calls),
// 8 BT A2DP, 9 HDMI, 11 USB device, 22 USB headset, 26 BLE headset, 27 BLE speaker.
test('pickOutput: bluetooth wins over the built-in speaker', () => {
  assert.deepEqual(pickOutput([{ type: 2, name: 'SM-X200' }, { type: 8, name: 'JBL Flip 5' }]), { kind: 'bt', name: 'JBL Flip 5' });
  assert.deepEqual(pickOutput([{ type: 27, name: 'Echo' }, { type: 2, name: 'x' }]), { kind: 'bt', name: 'Echo' });
});

test('pickOutput: wired, usb, hdmi, speaker; SCO alone is not media', () => {
  assert.equal(pickOutput([{ type: 2 }, { type: 4, name: 'h' }]).kind, 'wired');
  assert.equal(pickOutput([{ type: 2 }, { type: 22, name: 'u' }]).kind, 'usb');
  assert.equal(pickOutput([{ type: 2 }, { type: 9, name: 'tv' }]).kind, 'hdmi');
  assert.deepEqual(pickOutput([{ type: 2, name: 'SM-X200' }, { type: 7, name: 'JBL' }]), { kind: 'speaker', name: '' });
  assert.deepEqual(pickOutput([{ type: 7, name: 'JBL' }, { type: 8, name: 'JBL' }, { type: 2 }]), { kind: 'bt', name: 'JBL' });
});

test('pickOutput: nothing known', () => {
  assert.deepEqual(pickOutput(null), { kind: 'unknown', name: '' });
  assert.deepEqual(pickOutput([]), { kind: 'unknown', name: '' });
  assert.deepEqual(pickOutput('junk'), { kind: 'unknown', name: '' });
});

test('outputLabel', () => {
  assert.equal(outputLabel({ kind: 'bt', name: 'JBL Flip 5' }), 'בלוטות׳ · JBL Flip 5');
  assert.equal(outputLabel({ kind: 'bt', name: '' }), 'רמקול בלוטות׳');
  assert.equal(outputLabel({ kind: 'speaker', name: '' }), 'רמקול הטאבלט');
  assert.equal(outputLabel({ kind: 'wired', name: '' }), 'אוזניות');
  assert.equal(outputLabel({ kind: 'unknown', name: '' }), 'רמקול המכשיר');
});
