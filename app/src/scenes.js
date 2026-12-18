// Scenes as editable data. Pure: no React, no import.meta (tested in tests/scenes.test.mjs).
//
// A scene:
//   { id, name, desc, show,              // show = button on the home screen
//     lights: { [lightId]: { on, level } },  // lights not listed are left as they are
//     shades: { [shadeId]: pos },            // 0 closed … 100 open; not listed = left as is
//     armed: 'keep' | 'arm' | 'disarm',
//     lock: 'keep' | 'lock',                 // the Nuki door lock (opening is never done by a scene)
//     media: 'keep' | 'stop' | 'radio:<stationId>' | 'tv' | 'spotify:<playlist uri>' }
//     ('tv' = the channel playing now, or the first channel of the M3U list; old 'app:<id>' values become 'tv')

export const ARMED = [['keep', 'ללא שינוי'], ['arm', 'דריכה'], ['disarm', 'נטרול']];
export const LOCK = [['keep', 'ללא שינוי'], ['lock', 'נעילה']];
export const LEVELS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
export const POSITIONS = [[0, 'סגור'], [25, '25%'], [50, '50%'], [75, '75%'], [100, 'פתוח']];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Math.round(n)));
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

export const newScene = (id) => ({ id, name: 'תרחיש חדש', desc: '', show: true, lights: {}, shades: {}, armed: 'keep', lock: 'keep', media: 'keep' });

// The six built-in scenes, written for the given lights/shades (same behaviour as the old hard-coded ones).
export function defaultScenes(lights, shades) {
  const per = (fn) => Object.fromEntries(lights.map((l) => [l.id, fn(l)]).filter(([, p]) => p));
  const rooms = (list, level) => per((l) => (list.includes(l.room) ? { on: true, level } : null));
  const allShades = (pos) => Object.fromEntries(shades.map((x) => [x.id, pos]));
  const off = { on: false, level: 50 };
  return [
    { id: 'morning', name: 'בוקר טוב', desc: 'תריסים נפתחים, מטבח מואר', lights: per((l) => (l.room === 'אוכל ומטבח' ? { on: true, level: 100 } : off)), shades: allShades(100), armed: 'disarm', media: 'keep' },
    { id: 'away', name: 'יציאה מהבית', desc: 'הכל כבוי, אזעקה דרוכה', lights: per(() => off), shades: allShades(0), armed: 'arm', lock: 'lock', media: 'stop' },
    { id: 'evening', name: 'ערב רגוע', desc: 'אור חם 40%, רדיו בסלון', lights: rooms(['סלון', 'מעבר ומרפסת'], 40), shades: { 1: 30 }, armed: 'keep', media: 'radio:glz' },
    { id: 'cinema', name: 'מצב קולנוע', desc: 'חושך, תריסים סגורים, טלוויזיה', lights: per((l) => (l.id === 3 ? { on: true, level: 15 } : off)), shades: { 1: 0 }, armed: 'keep', media: 'tv' },
    { id: 'dinner', name: 'ארוחת שישי', desc: 'סלון ומטבח 70%, מרפסת', lights: rooms(['סלון', 'אוכל ומטבח', 'מעבר ומרפסת'], 70), shades: {}, armed: 'keep', media: 'keep' },
    { id: 'night', name: 'לילה טוב', desc: 'כיבוי כללי, שביל 30%', lights: per((l) => (l.id === 14 ? { on: true, level: 30 } : off)), shades: allShades(0), armed: 'arm', lock: 'lock', media: 'stop' },
  ].map((sc) => ({ show: true, lock: 'keep', ...sc }));
}

// "צלם מצב נוכחי": every light and shade as it is right now.
export function captureState(lights, shades) {
  return {
    lights: Object.fromEntries(lights.map((l) => [l.id, { on: !!l.on, level: clamp(l.level ?? 50, 1, 100) }])),
    shades: Object.fromEntries(shades.map((x) => [x.id, clamp(x.pos ?? 0, 0, 100)])),
  };
}

// What running a scene does, as plain data: commands for existing devices only, plus a state patch.
// `stations`: radio stations to look the id up in (favourites first), so the stream url comes along.
export function sceneActions(scene, { lights, shades, stations = [] }) {
  const L = scene.lights || {}, S = scene.shades || {};
  const out = {
    lights: lights.filter((l) => L[l.id]).map((l) => [l.id, L[l.id].on ? { on: true, level: L[l.id].level } : { on: false }]),
    shades: shades.filter((x) => S[x.id] != null).map((x) => [x.id, S[x.id]]),
    set: { scene: scene.id },
  };
  if (scene.armed === 'arm') out.set.armed = true;
  if (scene.armed === 'disarm') out.set.armed = false;
  if (scene.lock === 'lock') out.lock = true;
  const [kind, id] = String(scene.media || 'keep').split(':');
  if (kind === 'stop') out.set.playing = false;
  if (kind === 'radio' && id) {
    const st = stations.find((x) => String(x.id) === id);
    Object.assign(out.set, { np: st ? { kind: 'radio', ...st } : { kind: 'radio', id }, playing: true });
  }
  // TV: store.jsx picks the channel (the M3U list lives there) and opens the media screen.
  if (kind === 'tv') { out.tv = true; Object.assign(out.set, { mediaTab: 'tv', screen: 'media' }); }
  // Spotify plays on a Spotify Connect device (store.jsx calls the API); the radio stops.
  if (kind === 'spotify' && id) { out.spotify = String(scene.media).slice('spotify:'.length); out.set.playing = false; }
  return out;
}

// Short automatic summary for the editor ("4 אורות · 2 תריסים · רדיו").
export function sceneSummary(scene) {
  const parts = [];
  const nl = Object.keys(scene.lights || {}).length, ns = Object.keys(scene.shades || {}).length;
  if (nl) parts.push(`${nl} אורות`);
  if (ns) parts.push(`${ns} תריסים`);
  if (scene.armed && scene.armed !== 'keep') parts.push(scene.armed === 'arm' ? 'דריכה' : 'נטרול');
  if (scene.lock === 'lock') parts.push('נעילת דלת');
  if (scene.media && scene.media !== 'keep') parts.push(scene.media === 'stop' ? 'עצירת מדיה' : 'מדיה');
  return parts.join(' · ') || 'לא משנה כלום';
}

// Cleans scenes loaded from storage; returns undefined for junk so the defaults are used.
export function sanitizeScenes(list) {
  if (!Array.isArray(list)) return undefined;
  return list.filter((x) => isObj(x) && (typeof x.id === 'string' || typeof x.id === 'number')).map((x) => {
    const lights = {}, shades = {};
    if (isObj(x.lights)) for (const [k, v] of Object.entries(x.lights)) if (isObj(v)) lights[k] = { on: !!v.on, level: clamp(Number(v.level) || 50, 1, 100) };
    if (isObj(x.shades)) for (const [k, v] of Object.entries(x.shades)) if (Number.isFinite(Number(v))) shades[k] = clamp(Number(v), 0, 100);
    return {
      id: x.id, name: typeof x.name === 'string' ? x.name : 'תרחיש', desc: typeof x.desc === 'string' ? x.desc : '',
      show: x.show !== false, lights, shades,
      armed: ['keep', 'arm', 'disarm'].includes(x.armed) ? x.armed : 'keep',
      lock: x.lock === 'lock' ? 'lock' : 'keep',
      media: typeof x.media !== 'string' ? 'keep' : /^app:/.test(x.media) ? 'tv' : /^(keep|stop|tv|radio:.+|spotify:.+)$/.test(x.media) ? x.media : 'keep',
    };
  });
}
