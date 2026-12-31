// Clothes per skin: recolours the couple's own pictures on the tablet, so one figures file serves every skin.
// Pure (tested in tests/wardrobe.test.mjs). A picture is RGBA bytes; positions below are its own pixels.
//  - her coat: tan cloth; hair and skin are close to it in colour, so near them a stricter test is used
//  - his sweater / jeans: everything that is not skin above / all blue below the waist line

// hair: its outline [x, y, ...]; skin: boxes around the hands [x0, y0, x1, y1]; shirt: a box around it; shoes: from this corner on
const HER = {
  stand: { shirt: [128, 148, 172, 292], hair: [0, 0, 243, 0, 243, 140, 212, 156, 198, 154, 185, 143, 172, 130, 164, 128, 160, 156, 130, 156, 126, 168, 115, 187, 100, 193, 86, 190, 78, 165, 64, 148, 56, 160, 50, 200, 25, 205, 0, 205], skin: [[26, 336, 68, 440], [204, 336, 240, 440]], shoes: [0, 660] },
  sit: { shirt: [136, 165, 172, 325], hair: [0, 0, 341, 0, 341, 130, 172, 130, 173, 185, 160, 188, 150, 180, 137, 174, 134, 185, 124, 183, 112, 176, 98, 168, 84, 178, 70, 192, 58, 208, 56, 240, 52, 268, 35, 272, 0, 272], skin: [[140, 325, 275, 392]], shoes: [130, 600] },
  lean: { shirt: [130, 148, 182, 298], hair: [0, 0, 238, 0, 238, 140, 215, 162, 200, 158, 188, 145, 176, 132, 170, 128, 162, 158, 150, 158, 146, 180, 134, 183, 115, 170, 100, 152, 88, 150, 74, 160, 68, 185, 64, 208, 0, 208], skin: [[95, 195, 142, 242], [145, 228, 206, 286]], shoes: [0, 640] },
  point: { shirt: [122, 148, 176, 300], hair: [0, 0, 417, 0, 417, 100, 215, 100, 212, 150, 195, 152, 185, 172, 176, 165, 172, 150, 160, 132, 150, 160, 126, 160, 124, 185, 112, 195, 92, 200, 85, 180, 76, 158, 64, 152, 54, 165, 46, 200, 0, 205], skin: [[314, 122, 417, 180], [38, 334, 78, 430]], shoes: [0, 660] },
  caught: { shirt: [142, 145, 186, 296], hair: [60, 0, 260, 0, 250, 130, 243, 170, 232, 160, 220, 142, 205, 130, 190, 126, 182, 140, 178, 158, 152, 158, 146, 180, 130, 195, 118, 185, 108, 165, 106, 130, 98, 118, 80, 130, 62, 150], skin: [[0, 105, 76, 206], [228, 118, 310, 206]], shoes: [0, 660] },
  push: { shirt: [245, 145, 295, 290], hair: [0, 0, 478, 0, 478, 80, 320, 105, 290, 112, 286, 135, 283, 145, 268, 145, 258, 128, 245, 130, 232, 142, 222, 150, 214, 165, 207, 185, 204, 215, 198, 238, 180, 242, 0, 242], skin: [[400, 78, 478, 216]], shoes: [0, 600] },
  torso: { shirt: [200, 148, 242, 305], hair: [0, 0, 255, 0, 255, 110, 215, 110, 212, 135, 205, 148, 206, 175, 198, 190, 185, 180, 178, 158, 150, 155, 140, 165, 122, 190, 112, 215, 105, 232, 0, 235], skin: [] },
  arm: { skin: [[0, 186, 52, 273]] }, farm: { skin: [[52, 112, 121, 191]] }, panel: { skin: [] },
};
// waist: the line between sweater and jeans [x, y, ...]; not: outlines that hold no clothes (head, watch)
const HIM = {
  stand: { waist: [0, 300, 45, 340, 52, 357, 120, 367, 200, 367, 206, 330, 258, 300], not: [[60, 0, 180, 0, 160, 100, 140, 108, 110, 108, 92, 100], [200, 352, 258, 352, 258, 385, 200, 385]], shoes: 670 },
  sit: { waist: [0, 300, 50, 318, 58, 336, 110, 330, 170, 338, 235, 330, 262, 322, 368, 322], not: [[120, 0, 260, 0, 240, 108, 222, 116, 200, 118, 165, 100, 148, 104], [310, 360, 342, 360, 344, 384, 314, 386]], shoes: 592 },
  lean: { waist: [0, 345, 40, 346, 100, 354, 182, 366, 235, 366], not: [[50, 0, 170, 0, 152, 98, 135, 108, 110, 108, 92, 98], [90, 206, 106, 206, 108, 232, 90, 234]], shoes: 608 },
  push: { waist: [0, 270, 112, 280, 130, 292, 180, 312, 225, 320, 250, 290, 512, 290], not: [[225, 0, 360, 0, 335, 104, 310, 104, 285, 95, 256, 84], [450, 140, 480, 140, 480, 182, 450, 182]], shoes: 554 },
  point: { waist: [0, 300, 48, 352, 120, 358, 204, 352, 435, 300], not: [[70, 0, 180, 0, 160, 104, 140, 114, 112, 114, 92, 104], [342, 138, 366, 138, 366, 176, 342, 176]], shoes: 668 },
  caught: { waist: [0, 300, 122, 340, 150, 346, 200, 350, 284, 344, 426, 300], not: [[140, 0, 270, 0, 250, 84, 238, 106, 212, 122, 188, 108, 172, 84], [318, 140, 360, 140, 360, 178, 318, 178]], shoes: 670 },
  torso: { waist: [0, 400, 151, 400], not: [[30, 0, 151, 0, 151, 108, 110, 106, 90, 98, 66, 100]], shoes: 0 },
  arm: { waist: [0, 400, 154, 400], not: [[0, 240, 154, 240, 154, 326, 0, 326]], shoes: 0 },
  farm: { waist: [0, 400, 141, 400], not: [[60, 135, 141, 135, 141, 226, 60, 226]], shoes: 0 },
  leg: { waist: [0, -1, 305, -1], not: [], shoes: 270 },
};

const cloth = (ang, l, c, from) => step(ang, from, from + 3) * (1 - step(l, 72, 76)) * (1 - step(c, 43, 47)); // not skin
const EDGE = [[10, 0], [-10, 0], [0, 10], [7, 7], [-7, 7]]; // only a strip along the hair's outline can still be coat
const step = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y) && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const inBox = (z, x, y) => x >= z[0] && x < z[2] && y >= z[1] && y < z[3];
const lineAt = (l, x) => { for (let i = 2; i < l.length; i += 2) if (x <= l[i]) return l[i - 1] + ((l[i + 1] - l[i - 1]) * (x - l[i - 2])) / (l[i] - l[i - 2]); return l[l.length - 1]; };
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
function blur(src, w, h, r) { // box, twice
  let a = src; const n = 2 * r + 1;
  for (let k = 0; k < 2; k++) for (const [len, rows, dx, dy] of [[w, h, 1, w], [h, w, w, 1]]) {
    const b = new Float32Array(w * h);
    for (let j = 0; j < rows; j++) { const o = j * dy; let s = 0; for (let i = -r; i < len; i++) { if (i + r < len) s += a[o + (i + r) * dx]; if (i - r - 1 >= 0) s -= a[o + (i - r - 1) * dx]; if (i >= 0) b[o + i * dx] = s / n; } }
    a = b;
  }
  return a;
}

function coatMask(px, w, h, q) {
  const n = w * h, L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n), W = new Float32Array(n), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (px[i * 4 + 3] < 20) continue;
    const r = LIN[px[i * 4]], g = LIN[px[i * 4 + 1]], b = LIN[px[i * 4 + 2]];
    const X = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), Y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), Z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    L[i] = 116 * Y - 16; A[i] = 500 * (X - Y); B[i] = 200 * (Y - Z); W[i] = 1;
  }
  const w1 = blur(W, w, h, 2), l1 = blur(L, w, h, 2), a1 = blur(A, w, h, 2), b1 = blur(B, w, h, 2), l2 = blur(L.map((v) => v * v), w, h, 2);
  for (let i = 0; i < n; i++) {
    if (!W[i]) continue;
    const x = i % w, y = (i - x) / w, C = Math.hypot(A[i], B[i]), ang = (Math.atan2(B[i], A[i]) * 180) / Math.PI;
    const need = (L[i] < 22 ? 12 : 9) + (q.shirt && inBox(q.shirt, x, y) ? Math.max(0, L[i] - 50) * 0.9 : Math.max(0, L[i] - 60) * 0.15);
    if (q.shoes && x > q.shoes[0] && y > q.shoes[1]) continue;
    let m = step(C, need, need + 5) * step(ang, 40, 48) * (1 - step(ang, 88, 96));
    if (!m) continue;
    const k = w1[i], a = a1[i] / k, b = b1[i] / k, l = l1[i] / k, c = Math.hypot(a, b), s = (Math.atan2(b, a) * 180) / Math.PI, rough = Math.sqrt(Math.max(0, l2[i] / k - l * l));
    if (q.hair && inside(q.hair, x, y)) m *= !EDGE.some(([u, v]) => !inside(q.hair, x + u, y + v)) ? 0 : step(s, 59.5, 62) * (1 - step(c, 42, 45)) * (1 - step(rough, 10, 14)) * step(l, 38, 46);
    else if (q.skin.some((z) => inBox(z, x, y))) m *= Math.max(cloth(s, l, c, 60.5), cloth(ang, L[i], C, 59.5), 1 - step(l, 34, 42)); // the last: coat in the hand's shadow
    out[i] = m;
  }
  return out;
}

function hisMask(px, w, h, q, jeans) {
  const out = new Float32Array(w * h);
  for (let x = 0; x < w; x++) {
    const line = lineAt(q.waist, x);
    for (let y = jeans ? Math.max(0, Math.ceil(line)) : 0, end = jeans ? h : Math.min(h, line); y < end; y++) {
      const i = y * w + x, r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2]; if (px[i * 4 + 3] < 8 || q.not.some((p) => inside(p, x, y))) continue;
      const mx = Math.max(r, g, b, 1);
      out[i] = jeans ? step((b - r) / mx, y > q.shoes ? 0.14 : 0.04, y > q.shoes ? 0.24 : 0.14) : (1 - step((r - b) / mx, 0.12, 0.38)) * (1 - step(mx, 120, 165));
    }
  }
  return out;
}

const Y = (r, g, b) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;
// The cloth keeps its own light and shade: how bright a pixel is against the cloth's usual brightness.
function paint(px, mask, [R, G, B], usual, soft) {
  for (let i = 0; i < mask.length; i++) {
    const m = mask[i]; if (!m) continue;
    const o = i * 4, k = (Y(px[o], px[o + 1], px[o + 2]) / usual) ** soft, up = k > 1 ? Math.exp(-(k - 1) * 0.6) : 1;
    [R, G, B].forEach((c, j) => { const v = k <= 1 ? c * k : 255 - (255 - c) * up; px[o + j] = px[o + j] * (1 - m) + v * m; });
  }
}

export const WARDROBE = {
  mono: { sweater: [205, 48, 30], jeans: [62, 62, 66], coat: [44, 44, 47] },
  house: { sweater: [214, 192, 162], coat: [42, 68, 104] },
  window: { sweater: [72, 104, 80], coat: [172, 80, 56] },
};
const hint = (name) => { const [who, part] = name.split('_'); return [who, (who === 'her' ? HER : HIM)[part]]; };

// Changes the picture's bytes in place. False when this skin leaves it as it is.
export function dress(name, px, w, h, look) {
  const [who, q] = hint(name); if (!look || !q) return false;
  if (who === 'her') { if (!look.coat) return false; paint(px, coatMask(px, w, h, q), look.coat, 0.56, 1); return true; }
  const top = look.sweater && hisMask(px, w, h, q, false), low = look.jeans && hisMask(px, w, h, q, true);
  if (top) paint(px, top, look.sweater, 0.15, 0.8);
  if (low) paint(px, low, look.jeans, 0.35, 1);
  return !!(top || low);
}
