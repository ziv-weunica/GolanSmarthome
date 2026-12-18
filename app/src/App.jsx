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
import PinGate from './screens/PinGate.jsx';

const KIOSK = isKiosk();
// Sidebar connection dot: Shelly devices on the LAN ('web' = browser build, no LAN access; 'none' = nothing set up).
const CONN = { web: ['מקומי', '#8d8177'], none: ['מקומי', '#8d8177'], ok: ['מחובר', '#7fc49a'], partial: ['חלקי', '#f0a04b'], offline: ['מנותק', '#e5534b'] };

// Settings is behind the PIN lock; leaving it unmounts the gate, which locks it again.
const LockedSettings = (props) => <PinGate><Settings {...props} /></PinGate>;
const SCREENS = { home: Home, media: Media, lights: Lights, shades: Shades, cams: Cams, settings: LockedSettings };

function Saver({ now, onClose }) {
  const { s } = useHome();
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ fontFamily: mono, fontSize: 96, lineHeight: 1, direction: 'ltr', textAlign: 'right', color: '#fff' }}>{time}</span><span style={{ fontSize: 20, color: '#f4ede4' }}>{dateStr} · 19° בהיר</span></div>
        <span style={{ fontSize: 14, color: '#e9dfd3' }}>הקש לחזרה</span>
      </div>
    </div>
  );
}

function Shell() {
  const { s, A, status } = useHome();
  const [now, setNow] = useState(new Date());
  const [scale, setScale] = useState(1);
  const [saver, setSaver] = useState(false);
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
  useEffect(() => { A.setIdle(saver); window.dispatchEvent(new CustomEvent('golan:saver', { detail: saver })); }, [saver]); // eslint-disable-line
  const tvOn = s.screen === 'media' && s.np.kind === 'tv' && s.playing;
  // Auto screensaver after N minutes without touch (Settings → שומר מסך: on/off and delay).
  useEffect(() => {
    if (!s.prefs.saverAuto || saver || tvOn) return; // never over a TV channel that is playing
    const ms = (Number(s.prefs.saverDelay) || 2) * 60000;
    let t; const reset = () => { clearTimeout(t); t = setTimeout(() => setSaver(true), ms); };
    reset(); window.addEventListener('pointerdown', reset);
    return () => { clearTimeout(t); window.removeEventListener('pointerdown', reset); };
  }, [s.prefs.saverAuto, s.prefs.saverDelay, saver, tvOn]);

  const Screen = SCREENS[s.screen] || Home;
  const nav = NAV.find((n) => n.id === s.screen) || NAV[0];
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dim = s.prefs.night && isNight(now);
  const [connLabel, connCol] = CONN[status] || CONN.web;
  const frame = KIOSK
    ? { width: 1280, height: 800, flex: 'none', transform: `scale(${scale})`, transformOrigin: 'center center' }
    : { width: 1328, height: 848, flex: 'none', padding: 24, borderRadius: 46, background: '#070606', boxShadow: '0 0 0 2px #2a2521,0 40px 120px rgba(0,0,0,.6)', transform: `scale(${scale})`, transformOrigin: 'center center' };
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: KIOSK ? '#14110f' : 'radial-gradient(ellipse at 50% 40%,#1d1916 0%,#0b0a09 70%)' }}>
      <div style={frame}>
        <div dir="rtl" style={{ position: 'relative', width: 1280, height: 800, borderRadius: KIOSK ? 0 : 22, overflow: 'hidden', background: '#14110f', color: '#f4ede4', fontFamily: 'Rubik,sans-serif', display: 'grid', gridTemplateColumns: '96px 1fr' }}>
          <nav style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '22px 0 18px', background: '#100d0b', borderLeft: '1px solid rgba(255,240,225,.06)' }}>
            <button onClick={() => setSaver(true)} title="שומר מסך" style={{ width: 52, height: 52, borderRadius: 16, border: '1px solid rgba(240,160,75,.45)', background: 'linear-gradient(160deg,#2b2017,#16110d)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 18, cursor: 'pointer', fontFamily: serif, fontSize: 30, fontWeight: 500, color: AMBER, lineHeight: 1 }}>G</button>
            {NAV.map((n) => { const on = s.screen === n.id; return (
              <button key={n.id} onClick={() => A.go(n.id)} style={{ width: 76, padding: '10px 0 8px', border: 0, borderRadius: 16, background: on ? 'rgba(240,160,75,.14)' : 'transparent', color: on ? AMBER : '#a89c8f', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, cursor: 'pointer', transition: 'background .2s' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={n.d} /></svg>
                {s.navLabels && <span style={{ fontSize: 13, fontWeight: 500 }}>{n.label}</span>}
              </button>); })}
            <div style={{ flex: 1 }} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 11, color: '#8d8177' }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: connCol }} />{connLabel}</div>
          </nav>
          <main style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
            <header style={{ height: 84, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 32px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 12, letterSpacing: '.22em', color: '#a89c8f', direction: 'ltr', textAlign: 'right' }}>GOLAN SMART HOME</span>
                <h1 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: 32, lineHeight: 1.1 }}>{nav.title}</h1>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button onClick={() => A.setArmed(!s.armed)} style={{ display: 'flex', alignItems: 'center', gap: 8, height: 40, padding: '0 16px', borderRadius: 20, border: `1px solid ${s.armed ? 'rgba(229,83,75,.5)' : 'transparent'}`, background: s.armed ? 'rgba(229,83,75,.12)' : '#1f1b18', cursor: 'pointer', fontSize: 14 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.armed ? '#e5534b' : '#7fc49a' }} />{s.armed ? 'אזעקה דרוכה' : 'אזעקה מנוטרלת'}<span style={{ fontSize: 11, color: '#8d8177' }}>· לא מחובר</span>
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 40, padding: '0 16px', borderRadius: 20, background: '#1f1b18', fontSize: 14, color: '#d9cfc4' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={AMBER} strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>19° בהיר
                </div>
                <div style={{ fontFamily: mono, fontSize: 22, fontWeight: 500, direction: 'ltr', minWidth: 72, textAlign: 'left' }}>{time}</div>
              </div>
            </header>
            <section style={{ flex: 1, minHeight: 0, padding: '0 32px 28px', position: 'relative' }}>
              <Screen now={now} openSaver={() => setSaver(true)} />
            </section>
          </main>
          {saver && <Saver now={now} onClose={() => setSaver(false)} />}
          {/* Night mode 23:00–06:00: dim everything; touches still pass through. */}
          <div style={{ position: 'absolute', inset: 0, zIndex: 60, background: '#000', opacity: dim ? 0.55 : 0, pointerEvents: 'none', transition: 'opacity 2s ease' }} />
        </div>
      </div>
    </div>
  );
}
export default function App() { return <HomeProvider><Shell /></HomeProvider>; }
