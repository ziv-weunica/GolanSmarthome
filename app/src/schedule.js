// Automatic schedules: run a scene (or open/close all shades) at a set time, or at sunrise / sunset.
// Pure: no React, no import.meta (tested in tests/schedule.test.mjs). Times are the tablet's local time.
//
// A rule:
//   { id, on,                         // on = active
//     action: 'scene:<id>' | 'shades:100' | 'shades:0',
//     when: 'time' | 'sunrise' | 'sunset',
//     time: 'HH:MM',                  // for 'time'
//     offset: minutes,                // for sunrise / sunset: -60 … +60 (negative = before)
//     days: [0..6] }                  // 0 = Sunday; empty = every day

import { DAY_NAMES } from './quotes.js';

// Cities for sunrise / sunset (Settings → תזמונים). Coordinates rounded; a few km don't change the minute much.
export const CITIES = [
  ['tlv', 'תל אביב', 32.08, 34.78], ['jlm', 'ירושלים', 31.77, 35.21], ['hfa', 'חיפה', 32.79, 34.99],
  ['bsh', 'באר שבע', 31.25, 34.79], ['rlz', 'ראשון לציון', 31.97, 34.79], ['nty', 'נתניה', 32.32, 34.86],
  ['ash', 'אשדוד', 31.80, 34.65], ['ptk', 'פתח תקווה', 32.09, 34.89], ['mod', 'מודיעין', 31.90, 35.01],
  ['ksb', 'כפר סבא', 32.18, 34.91], ['hrz', 'הרצליה', 32.17, 34.84], ['rht', 'רחובות', 31.89, 34.81],
  ['tbr', 'טבריה', 32.79, 35.53], ['ktz', 'קצרין', 32.99, 35.69], ['ksh', 'קריית שמונה', 33.21, 35.57],
  ['afl', 'עפולה', 32.61, 35.29], ['elt', 'אילת', 29.56, 34.95],
];
export const DEFAULT_CITY = 'tlv';
export const OFFSETS = [-60, -30, -15, 0, 15, 30, 60];
export const WHEN = [['time', 'בשעה'], ['sunrise', 'בזריחה'], ['sunset', 'בשקיעה']];
export const SHADE_ACTIONS = [['shades:100', 'פתיחת כל התריסים'], ['shades:0', 'סגירת כל התריסים']];

// Off by default: nothing moves by itself until the admin turns a rule on.
export const DEFAULT_SCHEDULES = [
  { id: 'sh-open', on: false, action: 'shades:100', when: 'time', time: '07:00', offset: 0, days: [] },
  { id: 'sh-close', on: false, action: 'shades:0', when: 'sunset', time: '18:00', offset: 0, days: [] },
];

const city = (id) => CITIES.find((c) => c[0] === id) || CITIES[0];

// --- Sunrise / sunset (the usual sunrise-equation approximation; within a minute or two). ---
const rad = Math.PI / 180, dayMs = 864e5, J1970 = 2440588, J2000 = 2451545, J0 = 0.0009, tilt = rad * 23.4397;
const toDays = (d) => d.valueOf() / dayMs - 0.5 + J1970 - J2000;
const fromJulian = (j) => new Date((j + 0.5 - J1970) * dayMs);
// Sun times for the calendar day of `date` (local). Returns { sunrise, sunset } as Dates, or null (polar day/night).
export function sunTimes(date, lat, lon) {
  const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const lw = rad * -lon, phi = rad * lat;
  const n = Math.round(toDays(noon) - J0 - lw / (2 * Math.PI));
  const ds = J0 + lw / (2 * Math.PI) + n;
  const M = rad * (357.5291 + 0.98560028 * ds);
  const L = M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(L));
  const transit = (a) => J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const cosW = (Math.sin(-0.833 * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (cosW < -1 || cosW > 1) return null;
  const Jnoon = transit(ds), Jset = transit(J0 + (Math.acos(cosW) + lw) / (2 * Math.PI) + n);
  return { sunrise: fromJulian(Jnoon - (Jset - Jnoon)), sunset: fromJulian(Jset) };
}

// Is it light outside now (between sunrise and sunset of the chosen city)?
export function isDay(now, cityId = DEFAULT_CITY) {
  const [, , lat, lon] = city(cityId), sun = sunTimes(now, lat, lon);
  return !!sun && now >= sun.sunrise && now < sun.sunset;
}

const atMinute = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes());
export const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

// When the rule fires on the calendar day of `day` (whatever its weekdays), or null.
export function ruleAt(rule, day, cityId = DEFAULT_CITY) {
  if (rule.when === 'time') {
    const [h, m] = String(rule.time || '').split(':').map(Number);
    if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
  }
  const [, , lat, lon] = city(cityId);
  const sun = sunTimes(day, lat, lon);
  if (!sun) return null;
  return atMinute(new Date(sun[rule.when === 'sunrise' ? 'sunrise' : 'sunset'].getTime() + (Number(rule.offset) || 0) * 60000));
}

const onDay = (rule, d) => !rule.days?.length || rule.days.includes(d.getDay());
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Active rules whose time falls in (from, to]: what the store runs on each check.
export function dueRules(rules, from, to, cityId) {
  const out = [];
  for (const r of rules || []) {
    if (!r?.on) continue;
    for (let d = dayStart(from); d <= to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const t = ruleAt(r, d, cityId);
      if (t && onDay(r, t) && t > from && t <= to) { out.push(r); break; }
    }
  }
  return out;
}

// The next time an active rule fires after `now` (within 8 days), or null.
export function nextRun(rule, now, cityId) {
  if (!rule?.on) return null;
  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const t = ruleAt(rule, d, cityId);
    if (t && onDay(rule, t) && t > now) return t;
  }
  return null;
}

export const whenText = (rule, day, cityId) => {
  if (rule.when === 'time') return rule.time;
  const t = ruleAt(rule, day, cityId), off = Number(rule.offset) || 0;
  const base = rule.when === 'sunrise' ? 'בזריחה' : 'בשקיעה';
  const shift = off ? ` ${Math.abs(off)} דק׳ ${off < 0 ? 'לפני' : 'אחרי'}` : '';
  return off ? `${base}${shift}${t ? ` (${hhmm(t)})` : ''}` : `${base}${t ? ` ${hhmm(t)}` : ''}`;
};

export const actionText = (action, scenes) => {
  const sh = SHADE_ACTIONS.find(([v]) => v === action);
  if (sh) return sh[1];
  const id = String(action || '').slice('scene:'.length);
  const sc = (scenes || []).find((x) => String(x.id) === id);
  return sc ? `תרחיש: ${sc.name}` : 'תרחיש שנמחק';
};

export const dayText = (days) => (!days?.length || days.length === 7 ? 'כל יום' : days.map((d) => DAY_NAMES[d]).join(', '));

// What a rule does to the shades: 'open' | 'close' | 'scene' (a scene that moves shades) | null.
function shadeEffect(rule, scenes) {
  if (rule.action === 'shades:100') return 'open';
  if (rule.action === 'shades:0') return 'close';
  const id = String(rule.action || '').slice('scene:'.length);
  const sc = (scenes || []).find((x) => String(x.id) === id);
  const pos = Object.values(sc?.shades || {});
  if (!pos.length) return null;
  return pos.every((p) => p === 100) ? 'open' : pos.every((p) => p === 0) ? 'close' : 'scene';
}

// Text for the shades screen / home tile: the active rules that move shades, in the order they come next.
// e.g. 'פתיחה 07:00 · סגירה בשקיעה 16:38'; '' when there are none.
export function shadeScheduleText(rules, scenes, now, cityId, max = 2) {
  const items = (rules || []).map((r) => ({ r, fx: shadeEffect(r, scenes), t: nextRun(r, now, cityId) })).filter((x) => x.fx && x.t)
    .sort((a, b) => a.t - b.t).slice(0, max);
  return items.map(({ r, fx, t }) => {
    const verb = fx === 'open' ? 'פתיחה' : fx === 'close' ? 'סגירה' : actionText(r.action, scenes).replace('תרחיש: ', '');
    return `${verb} ${whenText(r, t, cityId)}`;
  }).join(' · ');
}

// Cleans rules loaded from storage; returns undefined for junk so the defaults are used.
export function sanitizeSchedules(list) {
  if (!Array.isArray(list)) return undefined;
  return list.filter((x) => x && typeof x === 'object' && typeof x.id === 'string').map((x) => ({
    id: x.id, on: !!x.on,
    action: typeof x.action === 'string' && /^(scene:.+|shades:(0|100))$/.test(x.action) ? x.action : 'shades:0',
    when: ['time', 'sunrise', 'sunset'].includes(x.when) ? x.when : 'time',
    time: typeof x.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time) ? x.time : '07:00',
    offset: Math.max(-120, Math.min(120, Math.round(Number(x.offset) || 0))),
    days: Array.isArray(x.days) ? [...new Set(x.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [],
  }));
}
