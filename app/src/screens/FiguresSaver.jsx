import React, { useEffect, useRef, useState } from 'react';
import { createPlayer } from '../figures/player.js';

// Animated screensaver ("אנחנו"): lies over the home screen. `count` acts (or 'all'), then a quiet home screen for
// `every` minutes, and again. `clothes`: what they wear in this skin (figures/wardrobe.js). A touch during an act only wakes (they run off); between acts it wakes and also works as a normal tap.
export default function FiguresSaver({ parts, clothes, count, every, awake, onWake, onGone, onFail }) {
  const ref = useRef(null), canvas = useRef(null), dim = useRef(null), sh = [useRef(null), useRef(null)];
  const player = useRef(null), cb = useRef({}); cb.current = { count, every, onWake, onGone, onFail };
  const [acting, setActing] = useState(true);

  useEffect(() => {
    let stop = false, t = 0, left = 0;
    const root = ref.current.closest('[data-screen]');
    const fail = (e) => { console.error(e); if (!stop) cb.current.onFail(); };
    const next = async () => {
      if (stop) return;
      if (document.hidden) { t = setTimeout(next, 5000); return; }
      setActing(true);
      try { if (!left) left = player.current.round(cb.current.count); if (!(await player.current.play()) || stop) return; } catch (e) { fail(e); return; }
      if (--left > 0) { t = setTimeout(next, 2500); return; } // the next act of this round
      setActing(false);
      t = setTimeout(next, cb.current.every * 60000);
    };
    try {
      player.current = createPlayer({ root, canvas: canvas.current, dimEl: dim.current, shadows: sh.map((r) => r.current), parts, clothes });
      player.current.ready.then(() => { t = setTimeout(next, 700); }, fail); // the home screen settles first
    } catch (e) { fail(e); }
    return () => { stop = true; clearTimeout(t); player.current?.destroy(); player.current = null; };
  }, [parts]); // the clothes are chosen once, when it opens. eslint-disable-line

  // Woken: run off, then leave.
  useEffect(() => {
    if (!awake) return undefined;
    let here = true;
    (player.current ? player.current.caught() : Promise.resolve()).then(() => { if (here) cb.current.onGone(); });
    return () => { here = false; };
  }, [awake]);
  useEffect(() => {
    if (acting || awake) return undefined;
    const f = () => cb.current.onWake();
    window.addEventListener('pointerdown', f, true);
    return () => window.removeEventListener('pointerdown', f, true);
  }, [acting, awake]);

  const shadow = { position: 'absolute', left: 0, top: 0, width: 190, height: 26, margin: '-13px 0 0 -95px', borderRadius: '50%', background: 'radial-gradient(closest-side,rgba(0,0,0,.6),transparent)', opacity: 0 };
  return (
    <div ref={ref} data-figures={awake ? 'leaving' : acting ? 'act' : 'rest'} onClick={onWake} dir="ltr" style={{ position: 'absolute', inset: 0, zIndex: 50, overflow: 'hidden', pointerEvents: acting && !awake ? 'auto' : 'none' }}>
      <div ref={dim} style={{ position: 'absolute', inset: 0, opacity: 0, background: 'radial-gradient(ellipse 42% 70% at 50% 62%,rgba(240,160,75,.34),rgba(8,6,5,.95) 78%)' }} />
      <div ref={sh[0]} style={shadow} /><div ref={sh[1]} style={shadow} />
      <canvas ref={canvas} width="1920" height="1200" style={{ position: 'absolute', inset: 0, width: 1280, height: 800 }} />
    </div>
  );
}
