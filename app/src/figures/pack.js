// The couple's pictures for the animated screensaver (see packs.js).
import { makePack } from '../packs.js';
import { PARTS } from './rig.js';

const num = (x) => Number.isFinite(x) && x >= 0 && x <= 4096;
export const goodPack = (p) => !!p && typeof p.v === 'string' && !!p.parts && PARTS.every((n) => {
  const q = p.parts[n]; return q && num(q.x) && num(q.y) && num(q.w) && num(q.h) && q.w > 0 && q.h > 0 && typeof q.src === 'string' && q.src.startsWith('data:image/webp;base64,');
});
export const figuresPack = makePack({ db: 'golan-figures', path: '/api/figures', good: goodPack, missing: 'הדמויות עוד לא הותקנו בשרת', bad: 'קובץ הדמויות בשרת לא תקין' });
