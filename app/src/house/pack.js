// The rendered model of our home (see packs.js). parts = {
//   box: [x0, y0, x1, y1],           // where the balcony crops lie on the 1920x1200 picture
//   lamp, balcony, shutter: [x, y],  // points on the 1280x800 screen
//   images: { nbase, dbase,          // the whole home, evening (n) and day (d): balcony light off, shutter open
//             n0<open> n1<open> d0<open> d1<open>,  // balcony crops: light off / on, shutter open 0, 33, 67, 100 %
//             living } }             // the living room, for the media screen
import { makePack } from '../packs.js';

export const STOPS = [0, 33, 67, 100];
export const NAMES = ['living', ...['n', 'd'].flatMap((m) => [`${m}base`, ...['0', '1'].flatMap((l) => STOPS.map((o) => m + l + o))])];
const nums = (a, n, max) => Array.isArray(a) && a.length === n && a.every((x) => Number.isFinite(x) && x >= 0 && x <= max);
export const goodHouse = (p) => {
  const h = p?.parts;
  return typeof p?.v === 'string' && !!h && nums(h.box, 4, 1920) && h.box[2] > h.box[0] && h.box[3] > h.box[1] && h.box[3] <= 1200
    && ['lamp', 'balcony', 'shutter'].every((k) => nums(h[k], 2, 1280))
    && NAMES.every((n) => typeof h.images?.[n] === 'string' && h.images[n].startsWith('data:image/webp;base64,'));
};
export const housePack = makePack({ db: 'golan-house', path: '/api/house', good: goodHouse, missing: 'הדגם עוד לא הותקן בשרת', bad: 'זה לא קובץ הדגם של הבית' });
