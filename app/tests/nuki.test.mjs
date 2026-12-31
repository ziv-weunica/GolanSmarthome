import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, doorText, errorText, parseLocks, stateInfo } from '../src/nuki.js';

// Shape of GET https://api.nuki.io/smartlock (trimmed).
const SAMPLE = [
  { smartlockId: 17999999999, type: 5, name: 'דלת כניסה', serverState: 0, state: { mode: 2, state: 1, trigger: 0, batteryCritical: false, batteryCharge: 84, doorState: 2 } },
  { smartlockId: 18000000001, type: 2, name: 'Opener', state: { state: 1 } }, // Opener: not a lock
  { smartlockId: 18000000002, type: 4, name: 'מחסן', serverState: 4, state: { state: 3, batteryCritical: true, doorState: 3 } },
  null, { type: 4 },
];

test('parseLocks keeps locks only and reads state, door and battery', () => {
  const locks = parseLocks(SAMPLE);
  assert.equal(locks.length, 2);
  assert.deepEqual(locks[0], { id: '17999999999', name: 'דלת כניסה', state: 1, text: 'נעולה', kind: 'locked', door: 'דלת סגורה', doorOpen: false, battery: 84, batteryLow: false, online: true });
  assert.equal(locks[1].kind, 'unlocked');
  assert.equal(locks[1].doorOpen, true);
  assert.equal(locks[1].battery, null);
  assert.equal(locks[1].batteryLow, true);
  assert.equal(locks[1].online, false);
  assert.deepEqual(parseLocks({ error: 'x' }), []);
});

test('states, door and errors in Hebrew; action codes of the Web API', () => {
  assert.deepEqual(stateInfo(4), ['ננעלת…', 'moving']);
  assert.deepEqual(stateInfo(254), ['המנוע נתקע', 'error']);
  assert.equal(stateInfo(99)[1], 'error');
  assert.equal(doorText(0), '');
  assert.match(errorText(401), /טוקן/);
  assert.match(errorText(0), /אינטרנט/);
  assert.deepEqual(ACTIONS, { unlock: 1, lock: 2, unlatch: 3 });
});
