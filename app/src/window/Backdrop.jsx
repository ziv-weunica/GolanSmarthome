import React, { useEffect, useState } from 'react';
import { useHome } from '../store.jsx';
import { useSlides } from '../slides.js';
import { soften } from './soft.js';

const MASK = 'linear-gradient(to right,transparent 62px,#000 19%),linear-gradient(to top,transparent 36px,#000 30%)';
const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%' };

// Behind every screen of the "חלון" skin: the photo's own colours, softened; on the home screen the photo itself
// melts into them. Both change together, once the soft copy of the next photo is ready.
export default function Backdrop({ photo }) {
  const { s, cloud } = useHome();
  const { layers } = useSlides(s, cloud);
  const [soft, setSoft] = useState({});
  const ids = layers.map((l) => l.n).join();
  useEffect(() => {
    let on = true;
    layers.forEach((l) => { if (!(l.n in soft)) soften(l.src).then((url) => on && setSoft((m) => ({ ...Object.fromEntries(layers.filter((x) => x.n in m).map((x) => [x.n, m[x.n]])), [l.n]: url }))); });
    return () => { on = false; };
  }, [ids]); // eslint-disable-line
  return (
    <div aria-hidden style={{ ...fill, overflow: 'hidden', background: 'linear-gradient(200deg,#5a4630,#2e2422)' }}>
      {layers.filter((l) => l.n in soft).map((l, k) => (
        <div key={l.n} style={{ ...fill, animation: k ? 'photofade 2.5s ease' : 'none' }}>
          {soft[l.n] ? <img src={soft[l.n]} alt="" style={{ ...fill, objectFit: 'fill' }} /> : <div style={{ ...fill, background: '#3a2f2a' }} />}
          {photo && <img data-photo={l.id} src={l.src} alt="" style={{ position: 'absolute', right: 0, top: 0, width: 880, height: 660, objectFit: 'cover', objectPosition: l.pos, maskImage: MASK, WebkitMaskImage: MASK, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }} />}
        </div>))}
    </div>
  );
}
