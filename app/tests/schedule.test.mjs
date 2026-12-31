import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SCHEDULES, dueRules, nextRun, ruleAt, sanitizeSchedules, shadeScheduleText, sunTimes } from '../src/schedule.js';

// Times are the machine's local time; the sun check compares in UTC so it passes in any time zone.
const at = (h, m = 0, d = 18) => new Date(2026, 11, d, h, m);

test('sun times for Tel Aviv in December are about 06:36 and 16:40', () => {
  const { sunrise, sunset } = sunTimes(at(12), 32.08, 34.78);
  const utc = (d) => d.getUTCHours() * 60 + d.getUTCMinutes();
  assert.ok(Math.abs(utc(sunrise) - (4 * 60 + 36)) <= 3, sunrise.toISOString());
  assert.ok(Math.abs(utc(sunset) - (14 * 60 + 39)) <= 3, sunset.toISOString());
});

test('a fixed-time rule fires once, inside its minute window, only on its days', () => {
  const r = { id: 'a', on: true, action: 'shades:100', when: 'time', time: '07:00', offset: 0, days: [] };
  assert.equal(dueRules([r], at(6, 59), at(7, 0)).length, 1);
  assert.equal(dueRules([r], at(7, 0), at(7, 1)).length, 0); // already ran
  assert.equal(dueRules([{ ...r, on: false }], at(6, 59), at(7, 0)).length, 0);
  assert.equal(dueRules([{ ...r, days: [6] }], at(6, 59), at(7, 0)).length, 0); // Friday, rule is Saturday only
  assert.equal(dueRules([{ ...r, time: '00:00' }], at(23, 59, 18), at(0, 0, 19)).length, 1); // across midnight
});

test('sunset rule with an offset, and next run', () => {
  const r = { id: 'b', on: true, action: 'shades:0', when: 'sunset', time: '18:00', offset: -30, days: [] };
  const t = ruleAt(r, at(12)), plain = ruleAt({ ...r, offset: 0 }, at(12));
  assert.equal(plain - t, 30 * 60000);
  assert.equal(nextRun(r, at(12)).getTime(), t.getTime());
  assert.equal(nextRun(r, at(20)).getDate(), 19);
  assert.equal(nextRun({ ...r, on: false }, at(12)), null);
});

test('shades text lists the active rules that move shades, next first', () => {
  const scenes = [{ id: 'night', name: 'לילה טוב', shades: { 1: 0, 2: 0 } }, { id: 'dinner', name: 'ארוחה', shades: {} }];
  assert.equal(shadeScheduleText(DEFAULT_SCHEDULES, scenes, at(12)), ''); // defaults are off
  const on = DEFAULT_SCHEDULES.map((r) => ({ ...r, on: true }));
  assert.match(shadeScheduleText(on, scenes, at(12)), /^סגירה בשקיעה \d\d:\d\d · פתיחה 07:00$/);
  const sc = [{ id: 'x', on: true, action: 'scene:night', when: 'time', time: '23:00', days: [] }, { id: 'y', on: true, action: 'scene:dinner', when: 'time', time: '19:00', days: [] }];
  assert.equal(shadeScheduleText(sc, scenes, at(12)), 'סגירה 23:00');
});

test('sanitize keeps good rules and fixes bad fields', () => {
  assert.equal(sanitizeSchedules('x'), undefined);
  assert.deepEqual(sanitizeSchedules([{ id: 'a', on: 1, action: 'rm -rf', when: 'noon', time: '25:00', offset: 999, days: [3, 3, 9, 1] }, null, { id: 5 }]),
    [{ id: 'a', on: true, action: 'shades:0', when: 'time', time: '07:00', offset: 120, days: [1, 3] }]);
});
