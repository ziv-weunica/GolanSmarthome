import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPin, isValidPin } from '../src/pin.js';

test('isValidPin', () => {
  assert.equal(isValidPin('1234'), true);
  for (const bad of ['123', '12a4', '12345', '', null, undefined, 1234]) assert.equal(isValidPin(bad), false, String(bad));
});

test('hashPin', async () => {
  const h = await hashPin('1234');
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(await hashPin('1234'), h);
  assert.notEqual(await hashPin('1235'), h);
});

test('fallback SHA-256 matches crypto.subtle', async () => {
  const { sha256Fallback } = await import('../src/pin.js');
  for (const s of ['', 'abc', 'golan:1234', 'x'.repeat(120)]) {
    const b = new TextEncoder().encode(s);
    const ref = Buffer.from(await crypto.subtle.digest('SHA-256', b)).toString('hex');
    assert.equal(Buffer.from(sha256Fallback(b)).toString('hex'), ref, s);
  }
});
