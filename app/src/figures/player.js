// The couple on the home screen: finds the real cards and clock (data-fx in Home.jsx), moves them only visually
// (CSS transforms, no taps are sent), and always puts everything back. Coordinates: the 1280x800 screen.
import { INFO, RIG } from './rig.js';
import { Stage } from './stage.js';
import { canPlay, cardSwaps, clockPlan, nextAct, roundSize } from './plan.js';

const FLOOR = 786, H = 400, UNIT = 1467; // UNIT: his height in the pictures
const STOP = Symbol('stop');
const io = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2), lin = (t) => t, inn = (t) => t * t, back = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const frame = () => new Promise((r) => requestAnimationFrame(r));
const quiet = (e) => { if (e !== STOP) throw e; };
const done = []; // acts already shown in this round; kept between openings

export function createPlayer({ root, canvas, dimEl, shadows, parts, clothes }) {
  const S = Stage(canvas, parts, clothes);
  const mk = (who) => ({ who, x: -500, y: FLOOR, h: H, face: 1, pose: 'stand', prev: null, fade: 1, o: 1, phase: 0, k: 0, r: 0, sx: 1, sy: 1, lit: 1 });
  const him = mk('him'), her = mk('her');
  let gen = 0, raf = 0, dead = false;

  // --- The real elements ---
  const held = new Map(); // element -> { style before, timer }
  const place = (it) => { it.el.style.transform = `translate(${it.dx}px,${it.dy}px) rotate(${it.r}deg) scale(${it.s})`; };
  const hold = (el, box, origin = '') => {
    const h = held.get(el); if (h) clearTimeout(h.timer);
    held.set(el, { was: h ? h.was : { transition: el.style.transition, overflow: el.style.overflow }, timer: 0 });
    Object.assign(el.style, { transition: 'none', transform: '', transformOrigin: origin, willChange: 'transform' });
    return { el, dx: 0, dy: 0, r: 0, s: 1, ...box() };
  };
  const screenBox = (el) => () => { const o = root.getBoundingClientRect(), k = o.width / 1280, b = el.getBoundingClientRect(); return { x: (b.left - o.left) / k, y: (b.top - o.top) / k, w: b.width / k, h: b.height / k }; };
  const release = () => held.forEach((h, el) => {
    if (h.timer) return;
    Object.assign(el.style, { transition: 'transform .5s cubic-bezier(.3,1.3,.5,1)', transform: 'none', zIndex: '' });
    h.timer = setTimeout(() => { Object.assign(el.style, { ...h.was, transform: '', transformOrigin: '', willChange: '' }); held.delete(el); }, 540);
  });
  const all = (name) => [...root.querySelectorAll(`[data-fx="${name}"]`)];
  const look = () => {
    const grid = all('cards')[0], cards = grid && grid.scrollHeight <= grid.clientHeight + 2 ? all('card') : []; // a scrolling list stays put
    return { panel: all('panel')[0], grid, cards, tiles: all('tile'), clock: all('clock')[0], digits: all('digit') };
  };

  const can = (el) => canPlay({ panel: !!el.panel, cards: el.cards.length, tiles: el.tiles.length, digits: el.clock ? el.digits.map((d) => d.textContent) : [] });

  // --- Time, poses, steps ---
  async function tween(ms, fn, my, e = io) { const t0 = performance.now(); for (;;) { await frame(); if (my !== gen) throw STOP; const t = Math.min(1, (performance.now() - t0) / ms); fn(e(t), t); if (t === 1) return; } }
  const wait = (ms, my) => tween(ms, () => {}, my);
  const slide = (o, p, ms, my, e) => { const a = {}; for (const k in p) a[k] = o[k]; return tween(ms, (t) => { for (const k in p) o[k] = a[k] + (p[k] - a[k]) * t; if (o.el) place(o); }, my, e); };
  const light = { _v: 0, get v() { return this._v; }, set v(x) { this._v = x; dimEl.style.opacity = x; } };
  // Feet to seat, so standing and sitting line up while one fades into the other.
  const seat = (a) => (a.h / UNIT) * (a.who === 'him' ? 592 * 0.97 : 470 * 0.86);
  function pose(a, name, my, ms = 200, face = a.face) {
    if (a.pose === name && a.face === face) return Promise.resolve();
    const d = name === 'sit' && a.pose !== 'sit' ? -seat(a) : a.pose === 'sit' && name !== 'sit' ? seat(a) : 0;
    Object.assign(a, { prev: a.pose, pf: a.face, pdy: -d, y: a.y + d, pose: name, face, fade: 0 });
    return tween(ms, (t) => { a.fade = t; }, my, lin);
  }
  const stop = (a, my, name = 'stand', face) => pose(a, name, my, 220, face);
  async function walk(a, x, my, v = 235) {
    const x0 = a.x, d = Math.abs(x - x0); if (d < 3) return;
    const face = x > x0 ? 1 : -1;
    if (a.pose !== 'walk' || a.face !== face) { if (a.face !== face && a.pose !== 'stand') await pose(a, 'stand', my, 150); a.phase = 0.12; pose(a, 'walk', my, 170, face).catch(quiet); }
    const cyc = (RIG[a.who].L * INFO[`${a.who}_walk`][0] * a.h) / UNIT, p0 = a.phase;
    await tween((d / v) * 1000, (e, t) => { a.x = x0 + (x - x0) * t; a.phase = p0 + (t * d) / cyc; }, my, lin);
  }
  async function jump(a, x, y, my, name, h = 70, face = a.face) { // y: where the new pose lands
    await slide(a, { sy: 0.93, sx: 1.04 }, 150, my);
    const x0 = a.x, y0 = a.y + (name === 'sit' ? -seat(a) : a.pose === 'sit' ? seat(a) : 0);
    pose(a, name, my, 260, face).catch(quiet);
    await tween(560, (e, t) => { a.x = x0 + (x - x0) * t; a.y = y0 + (y - y0) * t - Math.sin(Math.PI * t) * h; a.sy = 0.93 + 0.07 * Math.min(1, t * 4); a.sx = 1.04 - 0.04 * Math.min(1, t * 4); }, my, lin);
    await slide(a, { sy: 0.95, sx: 1.03 }, 90, my); await slide(a, { sy: 1, sx: 1 }, 160, my);
  }
  // From the middle of the pushing figure to the hands.
  const reach = (a) => (530 * a.h * INFO[`${a.who}_push`][0]) / UNIT;
  // One heave: lean into it, the thing moves with the hands, then the feet catch up.
  async function heave(a, it, d, my) {
    const g = a.face, d0 = it.dx, x0 = a.x, lean = (a.h / UNIT) * 118;
    await tween(620, (t) => { a.k = t; it.dx = d0 + g * d * t; place(it); a.x = x0 + g * (d - lean) * t; }, my);
    const x1 = a.x;
    await tween(300, (e, t) => { a.k = 1 - e; a.x = x1 + g * lean * e; a.y = FLOOR - Math.sin(Math.PI * t) * 3; }, my);
  }
  const nudge = async (a, my) => { await slide(a, { k: 1 }, 300, my); await wait(260, my); await slide(a, { k: 0 }, 380, my); }; // a push that moves something else
  function swap(A, B, my) {
    const pa = [A.x + A.dx, A.y + A.dy], pb = [B.x + B.dx, B.y + B.dy], sa = [A.dx, A.dy], sb = [B.dx, B.dy];
    A.el.style.zIndex = 6;
    return tween(750, (e, t) => {
      const h = Math.sin(Math.PI * t);
      A.dx = sa[0] + (pb[0] - pa[0]) * e; A.dy = sa[1] + (pb[1] - pa[1]) * e - h * 46; A.r = h * 9;
      B.dx = sb[0] + (pa[0] - pb[0]) * e; B.dy = sb[1] + (pa[1] - pb[1]) * e + h * 20; B.r = -h * 7;
      place(A); place(B); if (t === 1) A.el.style.zIndex = '';
    }, my);
  }
  const enter = (a, x, o = {}) => Object.assign(a, { x, y: FLOOR, h: H, o: 1, k: 0, r: 0, sx: 1, sy: 1, pose: 'stand', prev: null, fade: 1, face: x < 640 ? 1 : -1 }, o);

  const acts = {
    async digits(my, el) { // he scrambles the clock and runs; she puts the time right (the real one: the digits are live)
      const C = hold(el.clock, screenBox(el.clock), '0 100%');
      const D = el.digits.map((d) => hold(d, () => ({ x: d.offsetLeft, y: 0, w: d.offsetWidth, h: d.offsetHeight })));
      const plan = clockPlan(el.digits.map((d) => d.textContent)); if (!plan) return;
      // The clock comes to them: down to where they reach it, and towards the middle when it stands at an edge.
      const home = { x: C.x, y: C.y }; C.x = Math.max(300, Math.min(C.x, 540)); const up = 480 - (C.y + C.h);
      const [one, two] = plan.swaps.map((p) => p.map((i) => D[i])), F = plan.flip === null ? null : D[plan.flip], BIG = 1.5;
      enter(him, 1420, { h: 440 }); enter(her, -500, { h: 440 });
      const right = C.x + C.w * BIG + reach(him) + 6, left = C.x - reach(him) - 6;
      slide(C, { s: BIG, dx: C.x - home.x, dy: up }, 900, my, back).catch(quiet);
      await walk(him, right, my, 190); await stop(him, my); await wait(700, my); // looks around first
      await pose(him, 'push', my, 240);
      await Promise.all([swap(...one, my), nudge(him, my)]); await wait(260, my);
      if (two && !F) { await Promise.all([swap(...two, my), nudge(him, my)]); await wait(260, my); }
      await stop(him, my, 'stand', -1); await wait(250, my); await walk(him, left, my, 260);
      if (F) {
        await pose(him, 'push', my, 220, 1); await wait(150, my);
        if (two) { await Promise.all([swap(...two, my), nudge(him, my)]); await wait(200, my); }
        slide(him, { k: 1 }, 320, my).catch(quiet); await slide(F, { r: 180, dy: -8 }, 700, my, back); // 6 <-> 9
        await slide(him, { k: 0 }, 250, my); await stop(him, my);
      } else await stop(him, my, 'stand', 1);
      await wait(250, my); await stop(him, my, 'point', 1); him.k = 1; await wait(1500, my); him.k = 0;
      await stop(him, my, 'caught'); await wait(1000, my);
      await stop(him, my, 'stand', 1); await wait(200, my); await walk(him, 1540, my, 600); await wait(500, my); // and out
      await walk(her, left, my, 230); await stop(her, my); await wait(900, my); await stop(her, my, 'caught'); await wait(1600, my);
      await stop(her, my, 'stand'); await wait(200, my); await stop(her, my, 'point', 1); her.k = 1;
      if (F) { await slide(F, { r: 0, dy: 0 }, 650, my, back); await wait(300, my); }
      if (two) { await swap(...two, my); await wait(300, my); }
      her.k = 0; await stop(her, my, 'stand'); await walk(her, C.x + C.w * BIG + reach(her) + 6, my, 250); await pose(her, 'push', my, 240, -1);
      await Promise.all([swap(...one, my), nudge(her, my)]);
      const last = D[3]; await slide(last, { r: 13 }, 160, my); await wait(450, my); // one digit is still crooked
      await slide(her, { k: 0.8 }, 260, my); await slide(last, { r: 0 }, 260, my, back); await slide(her, { k: 0 }, 260, my);
      await stop(her, my, 'stand'); await wait(250, my); await stop(her, my, 'lean'); await wait(1900, my);
      await stop(her, my, 'stand', 1); slide(C, { s: 1, dx: 0, dy: 0 }, 900, my).catch(quiet); await walk(her, 1520, my, 250);
    },
    async push(my, el) { // he pushes the scenes panel off the screen, she brings it back
      const P = hold(el.panel, screenBox(el.panel)), R = P.x + P.w;
      enter(him, 1420); enter(her, -500);
      await walk(him, R + 210, my); await stop(him, my); await wait(500, my);
      await walk(him, R + reach(him) + 2, my, 160); await pose(him, 'push', my, 240); await wait(250, my);
      const out = R + 30; for (const f of [0.06, 0.13, 0.17, 0.2, 0.22, 0.22]) await heave(him, P, out * f, my);
      await stop(him, my); await wait(350, my); await walk(him, R - 20, my, 200); await stop(him, my, 'stand', 1); await stop(him, my, 'lean'); await wait(1700, my);
      enter(her, P.x - reach(her) + P.dx, { pose: 'push', face: 1 }); // here she comes, pushing it back
      await heave(her, P, out * 0.24, my); stop(him, my, 'caught', -1).catch(quiet); await heave(her, P, out * 0.26, my);
      const away = (async () => { await wait(150, my); await walk(him, R + 310, my, 260); await stop(him, my, 'stand', -1); })();
      away.catch(quiet);
      await heave(her, P, out * 0.26, my); await heave(her, P, -P.dx, my); await away;
      await stop(her, my, 'stand'); await wait(300, my); await walk(her, R - 190, my, 190); await stop(her, my, 'point'); her.k = 1; await wait(900, my);
      await stop(him, my, 'caught'); await wait(1300, my); her.k = 0; await stop(her, my, 'caught'); await wait(1700, my);
      await stop(her, my, 'stand'); await Promise.all([walk(her, 1480, my, 260), (async () => { await wait(900, my); await walk(him, 1520, my, 260); })()]);
    },
    async sit(my, el) { // both sit on the cards, his gives way
      const [A, B] = [el.tiles[1], el.tiles[2]].map((t) => hold(t, screenBox(t))), ax = A.x + A.w / 2, bx = B.x + B.w / 2;
      enter(him, 1420); enter(her, -160);
      await Promise.all([walk(him, ax + 40, my), (async () => { await wait(900, my); await walk(her, bx - 30, my); })()]);
      stop(her, my).catch(quiet); await stop(him, my); await wait(250, my); await jump(him, ax, A.y + 4, my, 'sit', 90, -1);
      (async () => { await slide(A, { dy: 7 }, 120, my); await slide(A, { dy: 0 }, 240, my); })().catch(quiet); await wait(500, my);
      await jump(her, bx - 10, B.y + 4, my, 'sit', 90, 1); await slide(B, { dy: 5 }, 110, my); await slide(B, { dy: 0 }, 220, my);
      await wait(2600, my);
      const sx = him.x, sy = him.y; him.k = 1; // his card starts to give
      await tween(2300, (e, t) => { A.r = Math.sin(t * Math.PI * 7) * 5.5 * t; place(A); him.r = A.r * 0.9; him.x = sx + A.r * 1.4; }, my, lin);
      him.k = 0; A.el.style.zIndex = 4;
      await tween(620, (e, t) => { A.r = -16 * t; A.dy = 430 * t * t; place(A); him.r = A.r * 0.6; him.y = sy + 430 * t * t; }, my, lin);
      await wait(260, my); await jump(her, bx, B.y + 2, my, 'caught', 26, 1); await wait(1500, my);
      enter(him, ax, { y: FLOOR + 470, face: -1 }); // he comes back up, card and all
      await Promise.all([slide(him, { y: FLOOR }, 900, my, back), (async () => { await wait(260, my); await slide(A, { dy: 0, r: 0 }, 900, my, back); })()]);
      A.el.style.zIndex = '';
      await wait(200, my); await stop(him, my, 'caught'); await wait(1200, my); await stop(her, my, 'lean'); await stop(him, my, 'lean'); await wait(1700, my);
      await stop(him, my); await stop(her, my); await jump(her, bx + 30, FLOOR, my, 'stand', 40, 1);
      await Promise.all([walk(him, 1480, my, 250), walk(her, 1480, my, 250)]);
    },
    async order(my, el) { // she rearranges the scenes, he quietly puts them back
      const grid = hold(el.grid, () => ({})), cards = el.cards.map((c) => hold(c, screenBox(c)));
      grid.el.style.overflow = 'visible'; // a card in the air must not bring up scroll bars
      const edge = Math.max(...cards.map((c) => c.x + c.w)), mid = edge + 180;
      enter(her, 1420); enter(him, 1700);
      await walk(her, mid, my); await stop(her, my); await wait(300, my); await stop(her, my, 'point', -1);
      const comes = walk(him, mid + 330, my, 230).then(() => stop(him, my, 'lean', -1)); comes.catch(quiet);
      for (const [a, b] of cardSwaps(cards.length)) { her.k = 1; await swap(cards[a], cards[b], my); her.k = 0; await wait(330, my); }
      await comes; await stop(her, my, 'lean', 1); await wait(1600, my); await stop(her, my, 'stand', 1);
      const pass = (async () => { await stop(him, my, 'stand', -1); await walk(him, edge - 265, my, 230); })(); pass.catch(quiet);
      await wait(1900, my);
      await Promise.all([pass, ...cards.map(async (c, i) => { await wait(i * 230, my); c.el.style.zIndex = 6; await slide(c, { dx: 0, dy: 0, r: 0 }, 620, my, back); c.el.style.zIndex = ''; })]);
      await stop(him, my, 'stand', 1); await stop(her, my, 'caught', -1); await wait(500, my); await stop(him, my, 'caught'); await wait(1700, my);
      await stop(her, my, 'stand'); await stop(him, my); await Promise.all([walk(him, -220, my, 250), walk(her, -280, my, 300)]);
    },
    async stage(my) { // lights down, they meet in the middle
      enter(him, -240, { h: 590 }); enter(her, 1520, { h: 590 });
      await Promise.all([slide(light, { v: 1 }, 1600, my), walk(him, 520, my, 280), walk(her, 770, my, 280)]);
      await Promise.all([stop(him, my), stop(her, my)]); await wait(500, my); await stop(him, my, 'point', 1); await wait(1500, my);
      await Promise.all([stop(him, my, 'lean', -1), stop(her, my, 'lean', 1)]); await Promise.all([slide(him, { x: 545 }, 500, my), slide(her, { x: 735 }, 500, my)]); await wait(3200, my);
      await Promise.all([stop(him, my, 'stand', 1), stop(her, my, 'stand', 1)]);
      await Promise.all([walk(her, 1580, my, 290), walk(him, 1540, my, 290), (async () => { await wait(1500, my); await slide(light, { v: 0 }, 1500, my); })()]);
    },
  };

  // --- Drawing: only while someone is on screen ---
  const draw = (now) => {
    S.clear();
    [him, her].forEach((a, i) => {
      const seen = a.x > -320 && a.x < 1620; if (seen) S.draw(a, now / 1000);
      const up = FLOOR - a.y, sh = shadows[i];
      sh.style.opacity = !seen || a.pose === 'sit' || up > 120 || up < -20 ? 0 : 0.9 * Math.max(0, 1 - up / 120);
      sh.style.transform = `translate(${a.x}px,${FLOOR - 2}px) scale(${(a.h / 400) * (a.pose === 'push' || a.pose === 'walk' ? 1.25 : 1)},1)`;
    });
    raf = requestAnimationFrame(draw);
  };
  const start = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  const finish = () => { cancelAnimationFrame(raf); raf = 0; him.x = her.x = -500; light.v = 0; shadows.forEach((x) => { x.style.opacity = 0; }); S.clear(); };

  return {
    ready: S.ready,
    round: (want) => roundSize(want, can(look()), done), // how many acts to play now
    // Plays one act to its end. Resolves to its name, or null if it was interrupted.
    async play(name) {
      const el = look(), able = can(el);
      const act = name && able.includes(name) ? name : nextAct(able, done), my = ++gen;
      start();
      try { await acts[act](my, el); release(); finish(); return act; } catch (e) { if (e !== STOP) { gen++; release(); finish(); } quiet(e); return null; }
    },
    // Touched: everything goes back at once; whoever is on screen is startled and runs off.
    async caught() {
      const my = ++gen; release();
      const on = [him, her].filter((a) => a.x > -120 && a.x < 1400);
      try {
        on.forEach((a) => Object.assign(a, { k: 0, r: 0, sx: 1, sy: 1, o: 1, fade: 1 }));
        await Promise.all([slide(light, { v: 0 }, 400, my), ...on.map(async (a) => {
          await pose(a, 'caught', my, 130); if (a.y !== FLOOR) await slide(a, { y: FLOOR }, 260, my, inn);
          await wait(650, my); await stop(a, my); await walk(a, a.x < 640 ? -300 : 1580, my, 620);
        })]);
        finish();
      } catch (e) { quiet(e); }
    },
    destroy() { if (dead) return; dead = true; gen++; release(); finish(); S.free(); },
  };
}
