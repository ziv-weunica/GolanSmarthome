// The soft backdrop of the "חלון" skin, made on the tablet from whichever family photo is shown. toneDown and skyOf
// are pure (tested in tests/window.test.mjs).
import { CITIES, sunTimes } from '../schedule.js';

const lin = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const gam = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
export const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const CAP = 0.1; // the brightest the backdrop gets: white text on the glass cards over it keeps 4.5:1

// Darkens RGBA pixels in place, keeping their colour: everything in proportion, then what is still too bright.
export function toneDown(px, cap = CAP) {
  const Y = []; for (let i = 0; i < px.length; i += 4) Y.push(lum(px[i], px[i + 1], px[i + 2]));
  const high = [...Y].sort((a, b) => a - b)[Math.floor((Y.length - 1) * 0.8)] || 0, all = Math.min(1, cap / Math.max(high, 1e-6));
  for (let i = 0; i < px.length; i += 4) {
    const k = Math.min(all, cap / Math.max(Y[i / 4], 1e-6));
    if (k < 1) for (let c = 0; c < 3; c++) px[i + c] = Math.floor(gam(lin(px[i + c]) * k));
  }
  return px;
}

// A tiny blurred copy of the photo, toned down; the browser scales it up smoothly. '' if it can't be made.
export async function soften(src) {
  try {
    const img = new Image(); img.src = src; await img.decode();
    const W = 96, H = 60, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true }), k = Math.max((W + 32) / img.width, (H + 32) / img.height), w = img.width * k, h = img.height * k;
    g.filter = 'blur(8px) saturate(1.3)'; g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); g.filter = 'none';
    const d = g.getImageData(0, 0, W, H); toneDown(d.data); g.putImageData(d, 0, 0);
    return c.toDataURL('image/png');
  } catch { return ''; }
}

// What is seen through the windows of the shutters screen: 'day' | 'low' (around sunrise / sunset) | 'night'.
export function skyOf(now, cityId) {
  const [, , lat, lon] = CITIES.find((c) => c[0] === cityId) || CITIES[0], sun = sunTimes(now, lat, lon), t = now.getTime(), near = 45 * 60000;
  const rise = sun?.sunrise?.getTime(), set = sun?.sunset?.getTime();
  if (!rise || !set) return 'day';
  if (Math.abs(t - rise) < near || Math.abs(t - set) < near) return 'low';
  return t > rise && t < set ? 'day' : 'night';
}
