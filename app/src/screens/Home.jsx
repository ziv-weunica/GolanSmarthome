import React, { useEffect, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER, shown } from '../data.js';
import { mono, serif } from '../ui.jsx';
import { Equalizer, npInfo } from './Media.jsx';
import { pickQuote } from '../quotes.js';
import { useSlides } from '../slides.js';
import * as sp from '../spotify.js';
import { sceneSummary } from '../scenes.js';
import { shadeScheduleText } from '../schedule.js';
import { LockPanel, lockTile } from './Lock.jsx';

const MINI_EQ = [{ h: 0.6, dur: 1.3, delay: -0.4 }, { h: 1, dur: 1.7, delay: -1.1 }, { h: 0.75, dur: 1.45, delay: -0.7 }, { h: 0.9, dur: 2, delay: -0.2 }, { h: 0.55, dur: 1.6, delay: -0.9 }];
const SPOTIFY_GREEN = '#1ed760';

// What plays on Spotify, for the media tile: read every 15 s while the home screen is shown (not on the
// screensaver or in the background). Only when Spotify is connected.
function useSpotifyNow(s) {
  const [now, setNow] = useState(null);
  const connected = !!s.spotify?.clientId && sp.isConnected();
  useEffect(() => {
    if (!connected) { setNow(null); return undefined; }
    let alive = true, t = null, saver = false;
    const onSaver = (e) => { saver = !!e.detail && e.detail !== 'figures'; }; // the animated one shows this screen
    window.addEventListener('golan:saver', onSaver);
    const loop = async () => {
      if (!document.hidden && !saver) { const r = await sp.getPlayer(); if (alive && r.ok) setNow(r.player?.playing ? r.player : null); }
      if (alive) t = setTimeout(loop, 15000);
    };
    loop();
    return () => { alive = false; clearTimeout(t); window.removeEventListener('golan:saver', onSaver); };
  }, [connected]);
  return now;
}

export const greetingOf = (now) => { const h = now.getHours(); return h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 21 ? 'ערב טוב' : 'לילה טוב'; };

// The status tiles and the lock panel's state: the same in every skin.
export function useHomeTiles(now) {
  const { s, lock, lockErr, radio } = useHome();
  const spNow = useSpotifyNow(s);
  const [lockOpen, setLockOpen] = useState(false);
  useEffect(() => { const f = (e) => { if (e.detail) setLockOpen(false); }; window.addEventListener('golan:saver', f); return () => window.removeEventListener('golan:saver', f); }, []);
  const np = npInfo(s.np);
  const tiles = [
    { label: 'תאורה', value: shown(s.lights).filter((l) => l.on).length + ' דולקים', note: 'מתוך ' + shown(s.lights).length + ' גופי תאורה', nc: '#a89c8f', go: 'lights' },
    { label: 'תריסים', value: shown(s.shades).filter((x) => x.pos > 0).length + ' פתוחים', note: shadeScheduleText(s.schedules, s.scenes, now, s.city, 1) || 'ללא תזמון אוטומטי', nc: '#a89c8f', go: 'shades' },
    { label: 'מצלמות', value: shown(s.cams).length + ' פעילות', note: s.armed ? 'מערכת דרוכה' : 'אין אירועים חריגים', nc: s.armed ? '#f08a83' : '#7fc49a', go: 'cams' },
    spNow
      ? { label: <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: SPOTIFY_GREEN }}><SpotifyMark />מתנגן בספוטיפיי</span>, key: 'media', small: true, value: spNow.title, note: spNow.artist, nc: '#d9cfc4', go: 'media', extra: <Equalizer active height={26} bars={MINI_EQ} gap={3} width={34} /> }
      : { label: s.playing ? 'מתנגן עכשיו' : 'מדיה', key: 'media', value: np.title, note: s.playing ? np.kind : 'מושהה', nc: s.playing ? '#f6c38a' : '#a89c8f', go: 'media',
        extra: s.playing && (s.np.kind !== 'radio' || radio === 'playing') ? <Equalizer active height={26} bars={MINI_EQ} gap={3} width={34} /> : null },
  ];
  // Nuki lock configured (Settings → מנעול): its own tile, opening the lock panel.
  if (s.nuki?.lockId) tiles.push({ ...lockTile(lock, lockErr), open: () => setLockOpen(true) });
  return { tiles, lockOpen, setLockOpen };
}

// Long names wrap and then end with …, so every scene card keeps the same size.
const clamp = (n) => ({ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: n, overflow: 'hidden', whiteSpace: 'normal', maxWidth: '100%' });

export default function Home({ now }) {
  const { s, A, cloud } = useHome();
  const slides = useSlides(s, cloud);
  const quote = pickQuote(s.quotes, now, slides.step);
  const { tiles, lockOpen, setLockOpen } = useHomeTiles(now);
  const greeting = greetingOf(now);
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dateStr = now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  const scenes = (s.scenes || []).filter((x) => x.show);
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: 'minmax(0,1.45fr) minmax(0,1fr)', gridTemplateRows: 'minmax(0,1fr) 150px', gap: 18 }}>
      <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', background: '#2a2420' }}>
        {slides.layers.map((p, k) => <img key={p.n} data-photo={p.id} src={p.src} alt="" decoding="sync" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: p.pos, animation: k ? 'photofade 2.5s ease' : 'none' }} />)}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(20,17,15,0) 35%,rgba(20,17,15,.88) 100%)' }} />
        <div style={{ position: 'absolute', right: 32, left: 32, bottom: 28, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 15, color: '#e9dfd3' }}>{dateStr}</span>
            <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: quote ? 42 : 46, lineHeight: 1.05, textWrap: 'pretty' }}>{greeting}, משפחת גולן</h2>
            {quote && <span key={quote.id} style={{ fontSize: 19, color: '#f6c38a', lineHeight: 1.35, textWrap: 'pretty', animation: 'herofade 1.2s ease' }}>{quote.text}</span>}
          </div>
          <div data-fx="clock" style={{ fontFamily: mono, fontSize: 64, lineHeight: 1, direction: 'ltr', color: '#fff', whiteSpace: 'nowrap', flex: 'none' }}>{[...time].map((c, i) => <span key={i} data-fx={c === ':' ? undefined : 'digit'} style={{ display: 'inline-block' }}>{c}</span>)}</div>
        </div>
      </div>
      <div data-fx="panel" style={{ borderRadius: 24, background: '#1f1b18', padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>תרחישים</h3><span style={{ fontSize: 13, color: '#a89c8f' }}>הקשה אחת — כל הבית</span></div>
        {!scenes.length && <button onClick={() => A.go('settings')} style={{ flex: 1, borderRadius: 16, border: '1px dashed rgba(255,240,225,.18)', background: 'transparent', color: '#a89c8f', fontSize: 15, cursor: 'pointer' }}>אין תרחישים במסך הבית — מוסיפים בהגדרות ← תרחישים</button>}
        {!!scenes.length && <div data-fx="cards" style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gridAutoRows: `minmax(${scenes.length > 6 ? 88 : 0}px,1fr)`, gap: 10 }}>
          {scenes.map((sc) => { const on = s.scene === sc.id; return (
            <button key={sc.id} data-fx="card" onClick={() => A.runScene(sc.id)} style={{ minWidth: 0, borderRadius: 16, border: `1px solid ${on ? AMBER : 'transparent'}`, background: on ? AMBER : '#2a2420', padding: '14px 16px', textAlign: 'right', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer', transition: 'all .2s' }}>
              <span style={{ ...clamp(scenes.length > 6 ? 1 : 2), fontSize: 17, fontWeight: 500, color: on ? '#14110f' : '#f4ede4' }}>{sc.name}</span>
              <span style={{ ...clamp(scenes.length > 6 ? 1 : 2), fontSize: 13, color: on ? '#3d2a16' : '#a89c8f' }}>{sc.desc || sceneSummary(sc)}</span>
            </button>); })}
        </div>}
      </div>
      <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: `repeat(${tiles.length},minmax(0,1fr))`, gap: 14 }}>
        {tiles.map((t) => (
          <button key={t.key || t.label} data-fx="tile" className="hov" onClick={() => (t.open ? t.open() : A.go(t.go))} style={{ border: 0, borderRadius: 20, background: '#1f1b18', padding: '18px 20px', minWidth: 0, textAlign: 'right', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer' }}>
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 30 }}><span style={{ fontSize: 14, color: '#a89c8f' }}>{t.label}</span>{t.extra}</span>
            <span dir="auto" style={{ textAlign: 'right', fontFamily: serif, fontSize: t.small ? 24 : tiles.length > 4 ? 30 : 34, fontWeight: 500, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.value}</span>
            <span dir="auto" style={{ textAlign: 'right', fontSize: 13, color: t.nc, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.note}</span>
          </button>
        ))}
      </div>
      {lockOpen && <LockPanel onClose={() => setLockOpen(false)} />}
    </div>
  );
}

const SpotifyMark = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill={SPOTIFY_GREEN} aria-hidden><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.6 14.4a.6.6 0 0 1-.9.2c-2.4-1.5-5.4-1.8-9-1a.6.6 0 1 1-.3-1.2c3.9-.9 7.2-.5 9.9 1.1.3.2.4.6.3.9zm1.2-2.7a.8.8 0 0 1-1 .3c-2.7-1.7-6.9-2.2-10.2-1.2a.8.8 0 1 1-.4-1.5c3.7-1.1 8.4-.6 11.5 1.4.3.2.4.7.1 1zm.1-2.8C14.7 9 9.4 8.8 6.3 9.7a.9.9 0 1 1-.5-1.8c3.5-1.1 9.4-.9 13.1 1.3a.9.9 0 0 1-.9 1.6z" /></svg>
);
