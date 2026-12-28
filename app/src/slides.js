import { useEffect, useRef, useState } from 'react';
import { PHOTOS } from './data.js';
import { keptBlob, nextPhoto } from './photos.js';

// Home slideshow. A photo is put on screen only after it is fully loaded and decoded, and then fades in
// over the previous one, which stays fully visible below: no dark moment between photos.
let top = null, stepNow = 0, count = 0; // kept while another screen is open, so coming back is instant

async function load(p) {
  const blob = p.cloud ? await keptBlob(p.id) : null;
  if (p.cloud && !blob) return null;
  const src = blob ? URL.createObjectURL(blob) : p.src;
  const img = new Image(); img.src = src;
  try { await img.decode(); } catch { if (blob) URL.revokeObjectURL(src); return null; }
  return { id: p.id, src, pos: p.pos, n: ++count, blob: !!blob };
}
const free = (l) => { if (l.blob) URL.revokeObjectURL(l.src); };

// Built-in photos: the ones chosen for the screensaver, or the single home photo when the slideshow is off.
// Cloud: all photos kept on the tablet, newest first (off = the newest). Until there is one: the built-in ones.
export function useSlides(s, cloud) {
  const on = s.prefs?.heroSlides !== false;
  const wait = s.photos?.source === 'cloud' && !cloud.ready; // reading the kept photos: a few ms at start
  const isCloud = s.photos?.source === 'cloud' && cloud.photos.length > 0;
  const sel = PHOTOS.filter((p) => (s.saver || []).includes(p.id));
  const all = isCloud ? cloud.photos.map((p) => ({ id: p.id, cloud: true, pos: '50% 35%' }))
    : on && sel.length ? sel : [PHOTOS.find((p) => p.id === s.heroPhoto) || PHOTOS[0]];
  const every = Math.max(1, Number(s.prefs?.heroEvery) || 1) * 60000;
  const [layers, setLayers] = useState(top ? [top] : []);
  const [step, setStep] = useState(stepNow);
  const ref = useRef({}); ref.current = { all, layers };
  const seen = useRef(null), job = useRef(0), alive = useRef(true);

  const show = async (p) => {
    if (!p || p.id === top?.id) return;
    const mine = ++job.current, l = await load(p);
    if (!l) return;
    if (!alive.current || mine !== job.current) { free(l); return; } // a newer choice won
    const prev = top; top = l;
    setLayers((old) => { old.filter((x) => x !== prev).forEach(free); return prev ? [prev, l] : [l]; });
  };

  // The list changed (photo added / deleted, other source): keep the current photo if it is still in it.
  const ids = all.map((p) => p.id).join();
  useEffect(() => {
    if (wait) return;
    const list = ref.current.all, had = isCloud ? seen.current : null;
    seen.current = isCloud ? new Set(list.map((p) => p.id)) : null;
    const fresh = had && list.find((p) => !had.has(p.id));
    if (!on) show(list[0]);
    else if (fresh && !(top && list.findIndex((p) => p.id === top.id) < list.indexOf(fresh))) show(fresh); // just uploaded: right away
    else if (!list.some((p) => p.id === top?.id)) show(list[0]);
  }, [ids, wait, isCloud, on]); // eslint-disable-line

  useEffect(() => {
    if (!on) return undefined;
    const t = setInterval(() => { stepNow++; setStep(stepNow); show(nextPhoto(ref.current.all, top?.id)); }, every);
    return () => clearInterval(t);
  }, [on, every]); // eslint-disable-line
  useEffect(() => { alive.current = true; return () => { alive.current = false; ref.current.layers.filter((l) => l !== top).forEach(free); }; }, []);
  return { layers, step };
}
