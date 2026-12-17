import React, { useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER, PHOTOS, shown } from '../data.js';
import { mono, serif } from '../ui.jsx';
import { npInfo } from './Media.jsx';
import { sceneSummary } from '../scenes.js';
import { LockPanel, lockTile } from './Lock.jsx';

export default function Home({ now }) {
  const { s, A, lock, lockErr } = useHome();
  const [lockOpen, setLockOpen] = useState(false);
  const h = now.getHours();
  const greeting = h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 21 ? 'ערב טוב' : 'לילה טוב';
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dateStr = now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  const hero = PHOTOS.find((p) => p.id === s.heroPhoto) || PHOTOS[0];
  const np = npInfo(s.np);
  const scenes = (s.scenes || []).filter((x) => x.show);
  const tiles = [
    { label: 'תאורה', value: shown(s.lights).filter((l) => l.on).length + ' דולקים', note: 'מתוך ' + shown(s.lights).length + ' גופי תאורה', nc: '#a89c8f', go: 'lights' },
    { label: 'תריסים', value: shown(s.shades).filter((x) => x.pos > 0).length + ' פתוחים', note: 'סגירה אוטומטית בשקיעה', nc: '#a89c8f', go: 'shades' },
    { label: 'מצלמות', value: shown(s.cams).length + ' פעילות', note: s.armed ? 'מערכת דרוכה' : 'אין אירועים חריגים', nc: s.armed ? '#f08a83' : '#7fc49a', go: 'cams' },
    { label: s.playing ? 'מתנגן עכשיו' : 'מדיה', value: np.title, note: s.playing ? np.kind : 'מושהה', nc: s.playing ? '#f6c38a' : '#a89c8f', go: 'media' },
  ];
  // Nuki lock configured (Settings → מנעול): its own tile, opening the lock panel.
  if (s.nuki?.lockId) tiles.push({ ...lockTile(lock, lockErr), open: () => setLockOpen(true) });
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1.45fr 1fr', gridTemplateRows: '1fr 150px', gap: 18 }}>
      <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', background: '#2a2420' }}>
        <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${hero.src})`, backgroundSize: 'cover', backgroundPosition: hero.pos }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(20,17,15,0) 35%,rgba(20,17,15,.88) 100%)' }} />
        <div style={{ position: 'absolute', right: 32, left: 32, bottom: 28, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 15, color: '#e9dfd3' }}>{dateStr}</span>
            <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: 46, lineHeight: 1.05, textWrap: 'pretty' }}>{greeting}, משפחת גולן</h2>
          </div>
          <div style={{ fontFamily: mono, fontSize: 64, lineHeight: 1, direction: 'ltr', color: '#fff' }}>{time}</div>
        </div>
      </div>
      <div style={{ borderRadius: 24, background: '#1f1b18', padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>תרחישים</h3><span style={{ fontSize: 13, color: '#a89c8f' }}>הקשה אחת — כל הבית</span></div>
        {!scenes.length && <button onClick={() => A.go('settings')} style={{ flex: 1, borderRadius: 16, border: '1px dashed rgba(255,240,225,.18)', background: 'transparent', color: '#a89c8f', fontSize: 15, cursor: 'pointer' }}>אין תרחישים במסך הבית — מוסיפים בהגדרות ← תרחישים</button>}
        {!!scenes.length && <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: `minmax(${scenes.length > 6 ? 88 : 0}px,1fr)`, gap: 10 }}>
          {scenes.map((sc) => { const on = s.scene === sc.id; return (
            <button key={sc.id} onClick={() => A.runScene(sc.id)} style={{ borderRadius: 16, border: `1px solid ${on ? AMBER : 'transparent'}`, background: on ? AMBER : '#2a2420', padding: '14px 16px', textAlign: 'right', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer', transition: 'all .2s' }}>
              <span style={{ fontSize: 17, fontWeight: 500, color: on ? '#14110f' : '#f4ede4' }}>{sc.name}</span>
              <span style={{ fontSize: 13, color: on ? '#3d2a16' : '#a89c8f' }}>{sc.desc || sceneSummary(sc)}</span>
            </button>); })}
        </div>}
      </div>
      <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: `repeat(${tiles.length},minmax(0,1fr))`, gap: 14 }}>
        {tiles.map((t) => (
          <button key={t.label} className="hov" onClick={() => (t.open ? t.open() : A.go(t.go))} style={{ border: 0, borderRadius: 20, background: '#1f1b18', padding: '18px 20px', textAlign: 'right', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer' }}>
            <span style={{ fontSize: 14, color: '#a89c8f' }}>{t.label}</span>
            <span style={{ fontFamily: serif, fontSize: tiles.length > 4 ? 30 : 34, fontWeight: 500, lineHeight: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.value}</span>
            <span style={{ fontSize: 13, color: t.nc }}>{t.note}</span>
          </button>
        ))}
      </div>
      {lockOpen && <LockPanel onClose={() => setLockOpen(false)} />}
    </div>
  );
}
