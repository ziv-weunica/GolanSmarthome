import React, { useEffect, useRef } from 'react';
import { NAMES } from './pack.js';
import { between } from './rules.js';

// The model of our home, live: the balcony light and the shutter are blended from rendered pictures (house/pack.js).
// Drawing happens only while something changes.
let loaded = { pack: null, img: {}, glow: {} };
const at = { light: null, open: null }; // what is drawn now; kept between screens, so a moving shutter goes on
function picture(pack, name) {
  if (loaded.pack !== pack) loaded = { pack, img: {}, glow: {} };
  const { img } = loaded;
  return (img[name] ||= (() => { const i = new Image(); i.src = pack.parts.images[name]; return { i, ok: false, ready: i.decode().then(() => { img[name].ok = true; }, () => {}) }; })());
}
export const pictureSrc = (pack, name) => pack.parts.images[name];

const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
// Soft edges, so a crop leaves no seam on the full picture.
function softMask(w, h) { const c = sheet(w, h), x = c.getContext('2d'); x.filter = 'blur(9px)'; x.fillRect(26, 26, w - 52, h - 52); return c; }
// What the balcony light adds to the picture, warmed and spread.
function glowSheet(pack, mode, mask) {
  if (loaded.glow[mode]) return loaded.glow[mode];
  const lit = picture(pack, `${mode}1100`), base = picture(pack, `${mode}base`); if (!lit.ok || !base.ok) return null;
  const [x0, y0] = pack.parts.box, { width: w, height: h } = mask;
  const d = sheet(w, h), x = d.getContext('2d');
  x.drawImage(lit.i, 0, 0, w, h); x.globalCompositeOperation = 'difference'; x.drawImage(base.i, x0, y0, w, h, 0, 0, w, h);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = '#ff9a3c'; x.fillRect(0, 0, w, h);
  const o = sheet(w, h), y = o.getContext('2d');
  y.filter = 'blur(16px)'; y.globalAlpha = 0.75; y.drawImage(d, 0, 0);
  y.filter = 'none'; y.globalAlpha = 0.22; y.globalCompositeOperation = 'lighter'; y.drawImage(d, 0, 0);
  y.globalAlpha = 1; y.globalCompositeOperation = 'destination-in'; y.drawImage(mask, 0, 0);
  return (loaded.glow[mode] = o);
}

// light: 0-100, open: 0-100 (null = no such device in the model: drawn off / open). onLight / onShade: taps on the model.
export default function HouseModel({ pack, day, light, open, onLight, onShade, style }) {
  const ref = useRef(null), want = useRef({}), kick = useRef(() => {});
  want.current = { mode: day ? 'd' : 'n', light: light ?? 0, open: open ?? 100 };
  useEffect(() => {
    const cv = ref.current, cx = cv.getContext('2d'), { box } = pack.parts;
    const w = box[2] - box[0], h = box[3] - box[1], mask = softMask(w, h), tmp = sheet(w, h), tx = tmp.getContext('2d');
    let raf = 0, t0 = 0, stop = false, mode = '';
    if (at.open === null) Object.assign(at, { light: want.current.light, open: want.current.open });
    const crop = (key, alpha) => {
      const [a, b, t] = between(at.open), A = picture(pack, key + a), B = picture(pack, key + b);
      if (!A.ok || !B.ok) return;
      tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, w, h);
      tx.globalAlpha = 1; tx.drawImage(A.i, 0, 0, w, h); tx.globalAlpha = t; tx.drawImage(B.i, 0, 0, w, h);
      tx.globalAlpha = 1; tx.globalCompositeOperation = 'destination-in'; tx.drawImage(mask, 0, 0);
      cx.globalAlpha = alpha; cx.drawImage(tmp, box[0], box[1]); cx.globalAlpha = 1;
    };
    const draw = () => {
      const base = picture(pack, `${mode}base`); if (!base.ok) return;
      cx.drawImage(base.i, 0, 0, 1920, 1200); crop(`${mode}0`, 1);
      if (at.light <= 0) return;
      crop(`${mode}1`, (at.light / 100) ** 0.55);
      const g = glowSheet(pack, mode, mask); if (!g) return;
      cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = (at.light / 100) ** 0.8; cx.drawImage(g, box[0], box[1]);
      cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    };
    const still = window.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
    const step = (t) => {
      const dt = Math.min(60, t - (t0 || t)), W = want.current; t0 = t;
      const to = (a, b, v) => (still || Math.abs(b - a) <= v ? b : a + Math.sign(b - a) * v);
      at.light = to(at.light, W.light, dt * 0.2); at.open = to(at.open, W.open, dt * 0.032);
      draw();
      raf = at.light !== W.light || at.open !== W.open ? requestAnimationFrame(step) : 0;
    };
    const go = () => { if (!raf && !stop) { t0 = 0; raf = requestAnimationFrame(step); } };
    kick.current = () => {
      const m = want.current.mode;
      if (m !== mode) {
        // The other time of day: shown once all its pictures are ready.
        const names = NAMES.filter((n) => n[0] === m && n !== 'living');
        picture(pack, `${m}base`).ready.then(() => { if (!stop && !mode) { mode = m; go(); } });
        Promise.all(names.map((n) => picture(pack, n).ready)).then(() => { if (!stop && want.current.mode === m) { mode = m; go(); } });
      } else go();
    };
    kick.current();
    return () => { stop = true; cancelAnimationFrame(raf); };
  }, [pack]);
  useEffect(() => { kick.current(); }, [pack, day, light, open]);

  const tap = (e) => {
    const r = ref.current.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 1280, y = ((e.clientY - r.top) / r.height) * 800;
    const near = ([a, b], d) => Math.hypot(x - a, y - b) < d, P = pack.parts;
    if (onShade && near(P.shutter, 62)) onShade(); else if (onLight && (near(P.balcony, 95) || near(P.lamp, 60))) onLight();
  };
  return <canvas ref={ref} width="1920" height="1200" onClick={tap} role="img" aria-label="דגם הבית" style={{ display: 'block', ...style }} />;
}
