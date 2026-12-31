// Decisions of the "הבית" skin. Pure (tested in tests/house.test.mjs).
import { STOPS } from './pack.js';

// Which light and shutter of the list are the ones in the model: the admin's choice, else the visible one on the
// balcony, else none (null = not shown on the model and its control is hidden).
const pick = (rows, id, prefer) => {
  const seen = (rows || []).filter((r) => !r.hidden);
  return seen.find((r) => r.id === id) || prefer.map((re) => seen.find((r) => re.test(r.name))).find(Boolean) || null;
};
export const modelLight = (s) => pick(s.lights, s.house?.light, [/אוו?ירה.*מרפסת|מרפסת.*אוו?ירה/, /מרפסת/, /אוו?ירה/]);
export const modelShade = (s) => pick(s.shades, s.house?.shade, [/מרפסת/]);

// How bright the balcony is drawn, 0-100. A plain relay has no level of its own.
export const glowOf = (l) => (!l?.on ? 0 : l.kind === 'switch' ? 80 : Math.max(8, Math.min(100, Number(l.level) || 0)));

// The two rendered shutter positions around `open` and how far it is from the first to the second.
export function between(open) {
  const u = Math.max(0, Math.min(100, open)), k = u >= STOPS[2] ? 2 : u >= STOPS[1] ? 1 : 0;
  return [STOPS[k], STOPS[k + 1], (u - STOPS[k]) / (STOPS[k + 1] - STOPS[k])];
}

export const sanitizeHouse = (h) => (h && typeof h === 'object' && !Array.isArray(h)
  ? { light: h.light ?? null, shade: h.shade ?? null } : undefined);

// The skin on screen now. Settings always keeps its own look, and without the model there is nothing to show.
export const SKINS = [['classic', 'קלאסי'], ['house', 'הבית']];
export const skinNow = (s, pack) => (s.skin === 'house' && pack && s.screen !== 'settings' ? 'house' : 'classic');
