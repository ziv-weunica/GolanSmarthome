// Upgrades saved state (localStorage) from older versions. Pure: no React, no import.meta.
// Drops the old server fields (ha, entity, liveCams); adds Shelly fields with defaults. Callers merge the result over DEFAULTS.
import { sanitizeQuotes } from './quotes.js';
import { sanitizePhotos } from './photos.js';
import { sanitizeHouse } from './house/rules.js';
import { SKINS } from './skins.js';
import { normMac } from './shelly.js';
import { sanitizeScenes } from './scenes.js';
import { CITIES, sanitizeSchedules } from './schedule.js';

export const VICOHOME = 'com.smartaddx.vicohome';

const rows = (list, fix) => (Array.isArray(list) ? list.filter((x) => x && typeof x === 'object').map(fix) : undefined);
const strip = ({ entity, ...rest }) => rest; // eslint-disable-line no-unused-vars
const net = (d) => ({ ...strip(d), ip: typeof d.ip === 'string' ? d.ip.trim() : '', mac: normMac(d.mac), ch: Number.isInteger(d.ch) && d.ch >= 0 ? d.ch : 0, online: false });

export function migrate(saved) {
  if (!saved || typeof saved !== 'object') return {};
  const { ha, liveCams, spot, ...s } = saved; // eslint-disable-line no-unused-vars
  for (const k of ['lights', 'shades', 'cams']) if (k in s && !Array.isArray(s[k])) delete s[k];
  if (s.lights) s.lights = rows(s.lights, (d) => ({ ...net(d), kind: d.kind === 'switch' ? 'switch' : 'light' }));
  if (s.shades) s.shades = rows(s.shades, net);
  if (s.cams) s.cams = rows(s.cams, (d) => ({ ...strip(d), snapshot: typeof d.snapshot === 'string' ? d.snapshot : '', app: typeof d.app === 'string' && d.app ? d.app : VICOHOME }));
  // The old placeholder crop of a family photo -> the photos of the real spots (entrance / parking).
  if (s.cams) s.cams = s.cams.map((d) => (typeof d.src === 'string' && d.src.endsWith('assets/family-canal.jpeg') && (d.id === 1 || d.id === 2)
    ? { ...d, src: d.src.replace('family-canal.jpeg', d.id === 1 ? 'cam-entrance.jpg' : 'cam-parking.jpg'), size: 'cover', pos: d.id === 1 ? '50% 50%' : '50% 45%' } : d));
  // Spotify playback went through the old server; it is gone, so fall back to the radio.
  if (s.np?.kind === 'spotify') { s.np = { kind: 'radio', id: 'glz' }; s.playing = false; }
  if ('scenes' in s) { const sc = sanitizeScenes(s.scenes); if (sc) s.scenes = sc; else delete s.scenes; }
  // The fake TV channels / streaming apps were replaced by channels from an M3U playlist (they carry a stream url).
  if (s.np?.kind === 'app' || (s.np?.kind === 'tv' && !s.np.url)) { s.np = { kind: 'radio', id: 'glz' }; s.playing = false; }
  if ('tvPrefs' in s && (!s.tvPrefs || typeof s.tvPrefs !== 'object' || !Array.isArray(s.tvPrefs.hidden) || !Array.isArray(s.tvPrefs.hiddenGroups))) delete s.tvPrefs;
  if (s.admin && typeof s.admin !== 'object') delete s.admin;
  if (s.net && typeof s.net !== 'object') delete s.net;
  if ('spotify' in s && (!s.spotify || typeof s.spotify !== 'object')) delete s.spotify;
  if ('quotes' in s) { const q = sanitizeQuotes(s.quotes); if (q) s.quotes = q; else delete s.quotes; }
  if ('nuki' in s && (!s.nuki || typeof s.nuki !== 'object' || typeof s.nuki.lockId !== 'string')) delete s.nuki;
  if ('photos' in s) { const p = sanitizePhotos(s.photos); if (p) s.photos = p; else delete s.photos; }
  if ('schedules' in s) { const r = sanitizeSchedules(s.schedules); if (r) s.schedules = r; else delete s.schedules; }
  if ('skin' in s && !SKINS.some((k) => k[0] === s.skin)) delete s.skin;
  if ('house' in s) { const h = sanitizeHouse(s.house); if (h) s.house = h; else delete s.house; }
  if ('city' in s && !CITIES.some((c) => c[0] === s.city)) delete s.city;
  return s;
}
