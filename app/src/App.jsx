import React, { useEffect, useState } from 'react';
import { HomeProvider, useHome } from './store.jsx';
import { AMBER, NAV, PHOTOS } from './data.js';
import { mono, serif } from './ui.jsx';
import { isKiosk, isNight, useKiosk } from './kiosk.js';
import Home from './screens/Home.jsx';
import Media from './screens/Media.jsx';
import Lights from './screens/Lights.jsx';
import Shades from './screens/Shades.jsx';
import Cams from './screens/Cams.jsx';
import Settings from './screens/Settings.jsx';
import FiguresSaver from './screens/FiguresSaver.jsx';
import { WARDROBE } from './figures/wardrobe.js';
import PinGate from './screens/PinGate.jsx';
import { WEATHER_ICONS, weatherText } from './weather.js';
import HouseHome from './house/HouseHome.jsx';
import { HouseLights, HouseShades } from './house/HouseDevices.jsx';
import Backdrop from './window/Backdrop.jsx';
import WindowHome from './window/WindowHome.jsx';
import { WindowLights, WindowShades } from './window/WindowDevices.jsx';
import MonoHome from './mono/MonoHome.jsx';
import { MonoLights, MonoShades } from './mono/MonoDevices.jsx';

const KIOSK = isKiosk();
// Sidebar connection dot: Shelly devices on the LAN ('web' = browser build, no LAN access; 'none' = nothing set up).
const CONN = { web: ['מקומי', '#8d8177'], none: ['מקומי', '#8d8177'], ok: ['מחובר', '#7fc49a'], partial: ['חלקי', '#f0a04b'], offline: ['מנותק', '#e5534b'] };

// Settings is behind the PIN lock; leaving it unmounts the gate, which locks it again.
const LockedSettings = (props) => <PinGate><Settings {...props} /></PinGate>;
const SCREENS = { home: Home, media: Media, lights: Lights, shades: Shades, cams: Cams, settings: LockedSettings };

// A skin has its own home, lights and shutters; the other screens only change colours and font (styles.css).
const SKIN_SCREENS = {
  classic: SCREENS,
  house: { ...SCREENS, home: HouseHome, lights: HouseLights, shades: HouseShades },
  mono: { ...SCREENS, home: MonoHome, lights: MonoLights, shades: MonoShades },
  window: { ...SCREENS, home: WindowHome, lights: WindowLights, shades: WindowShades },
};
// The frame around the screens, per skin.
const col = { display: 'flex', flexDirection: 'column', alignItems: 'center' };
const SHELL = {
  classic: {
    bg: '#14110f', pill: '#1f1b18', stroke: 1.6, label: { fontSize: 13, fontWeight: 500 }, small: 11, title: { fontWeight: 500, fontSize: 32 }, clock: { fontSize: 22, fontWeight: 500 },
    nav: { gap: 6, padding: '22px 0 18px', background: '#100d0b', borderLeft: '1px solid rgba(255,240,225,.06)' },
    logo: { width: 52, height: 52, borderRadius: 16, border: '1px solid rgba(240,160,75,.45)', background: 'linear-gradient(160deg,#2b2017,#16110d)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 18, cursor: 'pointer', fontFamily: serif, fontSize: 30, fontWeight: 500, color: AMBER, lineHeight: 1 },
    item: (on) => ({ ...col, width: 76, padding: '10px 0 8px', border: 0, borderRadius: 16, background: on ? 'rgba(240,160,75,.14)' : 'transparent', color: on ? AMBER : '#a89c8f', gap: 6, cursor: 'pointer', transition: 'background .2s' }),
  },
  house: { // over the full-screen model: only the buttons take touches
    bg: '#04060c', pill: 'var(--panel)', stroke: 1.3, label: { fontSize: 15, fontWeight: 400 }, small: 13, title: { fontWeight: 300, fontSize: 32 }, clock: { fontSize: 22, fontWeight: 500 },
    nav: { gap: 2, padding: '16px 0 12px', position: 'relative', zIndex: 1, pointerEvents: 'none' },
    logo: { width: 50, height: 50, borderRadius: '50%', border: '1px solid var(--amber)', background: 'none', color: 'var(--amber)', fontSize: 23, fontWeight: 300, marginBottom: 4, cursor: 'pointer', pointerEvents: 'auto' },
    item: (on) => ({ ...col, width: 84, height: 55, border: 0, background: 'none', color: on ? 'var(--amber)' : 'var(--soft)', justifyContent: 'center', gap: 2, cursor: 'pointer', pointerEvents: 'auto' }),
  },
  mono: {
    bg: '#0c0c0c', pill: 'transparent', stroke: 1.5, label: { fontSize: 15, fontWeight: 500 }, small: 13, title: { fontWeight: 900, fontSize: 44, letterSpacing: '-.03em' }, clock: { fontSize: 32, fontWeight: 900, letterSpacing: '-.03em' },
    nav: { gap: 6, padding: '24px 0 18px', position: 'relative', zIndex: 1, pointerEvents: 'none' },
    logo: { width: 52, height: 52, border: '2px solid var(--text)', background: 'none', fontSize: 28, fontWeight: 900, padding: 0, marginBottom: 14, cursor: 'pointer', pointerEvents: 'auto' },
    item: (on) => ({ ...col, width: 88, height: 74, border: 0, background: 'none', color: on ? 'var(--amber)' : 'var(--text)', justifyContent: 'center', gap: 4, cursor: 'pointer', pointerEvents: 'auto' }),
  },
  window: { // the navigation is a bar at the bottom
    bg: '#3a2f2a', pill: 'var(--panel)', stroke: 1.6, label: { fontSize: 16, fontWeight: 500 }, small: 13, title: { fontWeight: 600, fontSize: 34 }, clock: { fontSize: 28, fontWeight: 400 },
    cols: '1fr', bar: true, side: 40, bottom: 100,
    nav: { flexDirection: 'row', gap: 2, position: 'absolute', zIndex: 1, bottom: 14, left: '50%', transform: 'translateX(-50%)', padding: 5, borderRadius: 32, background: 'var(--panel)', border: '1px solid var(--edge)' },
    logo: { width: 52, height: 52, borderRadius: '50%', border: 0, background: 'rgba(255,255,255,.2)', fontSize: 22, fontWeight: 600, padding: 0, cursor: 'pointer' },
    item: (on) => ({ height: 52, padding: '0 18px', border: 0, borderRadius: 26, display: 'flex', alignItems: 'center', gap: 9, background: on ? 'var(--amber)' : 'transparent', color: on ? 'var(--on-amber)' : 'var(--text)', cursor: 'pointer' }),
  },
};

function Saver({ now, onClose }) {
  const { s, weather } = useHome();
  const sel = PHOTOS.filter((p) => s.saver.includes(p.id));
  const list = sel.length ? sel : [PHOTOS[0]];
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => x + 1), 6500); return () => clearInterval(t); }, []);
  const cur = i % list.length;
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dateStr = now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 50, background: '#000', cursor: 'pointer' }}>
      {list.map((p, k) => <div key={p.id} style={{ position: 'absolute', inset: 0, backgroundImage: `url(${p.src})`, backgroundSize: 'cover', backgroundPosition: 'center', opacity: k === cur ? 1 : 0, transform: `scale(${k === cur ? 1.06 : 1})`, transition: 'opacity 1.6s ease,transform 8s linear' }} />)}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(0,0,0,.25) 0%,transparent 30%,transparent 55%,rgba(0,0,0,.75) 100%)' }} />
      <div style={{ position: 'absolute', top: 32, right: 40, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontFamily: serif, fontSize: 28, fontWeight: 500, direction: 'ltr', textAlign: 'right' }}>Golan</span><span style={{ fontSize: 11, letterSpacing: '.3em', color: '#e9dfd3', direction: 'ltr', textAlign: 'right' }}>SMART HOME</span></div>
      <div style={{ position: 'absolute', bottom: 40, right: 40, left: 40, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ fontFamily: mono, fontSize: 96, lineHeight: 1, direction: 'ltr', textAlign: 'right', color: '#fff' }}>{time}</span><span style={{ fontSize: 20, color: '#f4ede4' }}>{dateStr}{weather ? ` · ${weatherText(weather)}` : ''}</span></div>
        <span style={{ fontSize: 14, color: '#e9dfd3' }}>הקש לחזרה</span>
      </div>
    </div>
  );
}

function Shell() {
  const { s, A, status, weather, figures, skin } = useHome();
  const K = SHELL[skin], plain = skin === 'classic', full = !plain && s.screen === 'home'; // full: the home screen takes the whole display
  const [now, setNow] = useState(new Date());
  const [scale, setScale] = useState(1);
  const [saver, setSaver] = useState(''); // '' | 'auto' | 'manual'
  const dim = s.prefs.night && isNight(now);
  // The couple walk over the home screen; by night (unless asked for), or without their pictures: the photo screensaver.
  const [figFail, setFigFail] = useState(false);
  const kind = !saver ? '' : s.prefs.saverKind === 'figures' && figures.pack && !figFail && !(saver === 'auto' && dim) ? 'figures' : 'photos';
  const [figOn, setFigOn] = useState(0); // which showing; stays a moment after waking, while they run off (0: none)
  useEffect(() => {
    // Kiosk: the 1280×800 screen fills the display (scaled up or down). Otherwise: framed preview, never upscaled.
    const fit = () => setScale(KIOSK ? Math.min(window.innerWidth / 1280, window.innerHeight / 800)
      : Math.min(1, (window.innerWidth - 24) / 1328, (window.innerHeight - 24) / 848));
    fit(); window.addEventListener('resize', fit);
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => { window.removeEventListener('resize', fit); clearInterval(t); };
  }, []);
  useEffect(() => { A.go(s.startScreen || 'home'); }, []); // eslint-disable-line
  useKiosk(KIOSK);
  const tvOn = s.screen === 'media' && s.np.kind === 'tv' && s.playing;
  useEffect(() => {
    A.setIdle(!!kind); window.dispatchEvent(new CustomEvent('golan:saver', { detail: kind }));
    if (kind === 'figures') { if (tvOn) A.setPlaying(false); A.go('home'); setFigOn(Date.now()); } else if (kind) setFigOn(0);
  }, [kind]); // eslint-disable-line
  // Auto screensaver after N minutes without touch (Settings → שומר מסך: on/off and delay).
  useEffect(() => {
    if (!s.prefs.saverAuto || saver || tvOn) return; // never over a TV channel that is playing
    const ms = (Number(s.prefs.saverDelay) || 2) * 60000;
    let t; const reset = () => { clearTimeout(t); t = setTimeout(() => setSaver('auto'), ms); };
    reset(); window.addEventListener('pointerdown', reset);
    return () => { clearTimeout(t); window.removeEventListener('pointerdown', reset); };
  }, [s.prefs.saverAuto, s.prefs.saverDelay, saver, tvOn]);

  const Screen = SKIN_SCREENS[skin][s.screen] || SKIN_SCREENS[skin].home;
  const nav = NAV.find((n) => n.id === s.screen) || NAV[0];
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  const [connLabel, connCol] = CONN[status] || CONN.web;
  const frame = KIOSK
    ? { width: 1280, height: 800, flex: 'none', transform: `scale(${scale})`, transformOrigin: 'center center' }
    : { width: 1328, height: 848, flex: 'none', padding: 24, borderRadius: 46, background: '#070606', boxShadow: '0 0 0 2px #2a2521,0 40px 120px rgba(0,0,0,.6)', transform: `scale(${scale})`, transformOrigin: 'center center' };
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: KIOSK ? '#14110f' : 'radial-gradient(ellipse at 50% 40%,#1d1916 0%,#0b0a09 70%)' }}>
      <div style={frame}>
        <div dir="rtl" data-screen data-skin={skin} style={{ position: 'relative', width: 1280, height: 800, borderRadius: KIOSK ? 0 : 22, overflow: 'hidden', background: K.bg, color: 'var(--text)', fontFamily: 'var(--sans)', display: 'grid', gridTemplateColumns: K.cols || '96px 1fr' }}>
          {skin === 'window' && <Backdrop photo={full} />}
          <nav style={{ ...col, ...K.nav }}>
            <button onClick={() => setSaver('manual')} title="שומר מסך" style={K.logo}>G</button>
            {NAV.map((n) => { const on = s.screen === n.id; return (
              <button key={n.id} onClick={() => A.go(n.id)} style={K.item(on)}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={K.stroke} strokeLinecap="round" strokeLinejoin="round"><path d={n.d} /></svg>
                {s.navLabels && <span style={K.label}>{n.label}</span>}
              </button>); })}
            {!K.bar && !(full && skin === 'house') && <div style={{ flex: 1 }} />}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: K.small, color: 'var(--faint)', ...(K.bar ? { flexDirection: 'row', gap: 6, padding: '0 14px 0 16px' } : full && skin === 'house' ? { flexDirection: 'row', marginTop: 6 } : {}) }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: connCol }} />{connLabel}</div>
          </nav>
          <main style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, ...(K.bar ? { position: 'relative' } : {}) }}>
            {!full && <header style={{ height: 84, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${K.side || 32}px` }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {plain && <span style={{ fontSize: 12, letterSpacing: '.22em', color: '#a89c8f', direction: 'ltr', textAlign: 'right' }}>GOLAN SMART HOME</span>}
                <h1 style={{ margin: 0, fontFamily: serif, ...K.title, lineHeight: 1.1 }}>{nav.title}</h1>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button onClick={() => A.setArmed(!s.armed)} style={{ display: 'flex', alignItems: 'center', gap: 8, height: 40, padding: '0 16px', borderRadius: 20, border: `1px solid ${s.armed ? 'rgba(229,83,75,.5)' : 'transparent'}`, background: s.armed ? 'rgba(229,83,75,.12)' : K.pill, cursor: 'pointer', fontSize: 14 }}>
                  <span data-dot style={{ width: 8, height: 8, borderRadius: '50%', background: s.armed ? '#e5534b' : '#7fc49a' }} />{s.armed ? 'אזעקה דרוכה' : 'אזעקה מנוטרלת'}<span style={{ fontSize: K.small, color: 'var(--faint)' }}>· לא מחובר</span>
                </button>
                {weather && <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 40, padding: '0 16px', borderRadius: 20, background: K.pill, fontSize: 14, color: 'var(--soft)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={AMBER} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={WEATHER_ICONS[weather.icon]} /></svg>{weatherText(weather)}
                </div>}
                <div style={{ fontFamily: mono, ...K.clock, direction: 'ltr', minWidth: 72, textAlign: 'left' }}>{time}</div>
              </div>
            </header>}
            <section style={full ? { position: 'absolute', inset: 0 } : { flex: 1, minHeight: 0, padding: `0 ${K.side || 32}px ${K.bottom || 28}px`, position: 'relative' }}>
              <Screen now={now} openSaver={() => { setFigFail(false); setSaver('manual'); }} />
            </section>
          </main>
          {kind === 'photos' && <Saver now={now} onClose={() => setSaver('')} />}
          {figOn > 0 && figures.pack && <FiguresSaver key={figOn} parts={figures.pack.parts} clothes={WARDROBE[skin]} count={s.prefs.figCount || 1} every={Number(s.prefs.figEvery) || 2} awake={!kind} onWake={() => setSaver('')} onGone={() => setFigOn(0)} onFail={() => { setFigOn(0); setFigFail(true); }} />}
          {/* Night mode 23:00–06:00: dim everything; touches still pass through. */}
          <div style={{ position: 'absolute', inset: 0, zIndex: 60, background: '#000', opacity: dim ? 0.55 : 0, pointerEvents: 'none', transition: 'opacity 2s ease' }} />
        </div>
      </div>
    </div>
  );
}
export default function App() { return <HomeProvider><Shell /></HomeProvider>; }
