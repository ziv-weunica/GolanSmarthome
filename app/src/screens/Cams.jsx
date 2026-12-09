import React, { useEffect, useState } from 'react';
import { isNative, openApp } from '../kiosk.js';
import { useHome } from '../store.jsx';
import { AMBER, EVENTS } from '../data.js';
import { mono } from '../ui.jsx';

// The design's placeholder crop.
const bg = (c) => ({ backgroundImage: `url(${c.src})`, backgroundSize: c.size, backgroundPosition: c.pos });
const glass = { height: 44, padding: '0 18px', borderRadius: 22, border: 0, background: 'rgba(20,17,15,.7)', backdropFilter: 'blur(8px)', fontSize: 14, cursor: 'pointer' };

const VICOHOME = 'com.smartaddx.vicohome';
// Cache-buster so the snapshot image is fetched again on every refresh.
const snapSrc = (url, tick) => url + (url.includes('?') ? '&' : '?') + 't=' + tick;

export default function Cams({ now }) {
  const { s, A } = useHome();
  const cam = s.cams[Math.min(s.cam, s.cams.length - 1)];
  const snapshot = cam?.snapshot || '';
  // Local snapshot URL (future cameras): refreshed every 2 s while this screen is open.
  const [tick, setTick] = useState(Date.now());
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
    if (!snapshot) return undefined;
    const t = setInterval(() => setTick(Date.now()), 2000);
    return () => clearInterval(t);
  }, [snapshot]);
  const live = !!snapshot && !broken;
  // VicoHome has no local API: open its own app (APK only). Back returns here.
  const [toast, setToast] = useState('');
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);
  const openVico = () => { if (!openApp(cam?.app || VICOHOME)) setToast('VicoHome לא מותקנת'); };
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1fr 300px', gap: 18 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
        <div style={{ position: 'relative', flex: 1, borderRadius: 22, overflow: 'hidden', backgroundColor: '#000', ...(cam && !live ? bg(cam) : {}), filter: live ? 'none' : 'saturate(.55) contrast(1.08)' }}>
          {/* Kept mounted while broken (hidden), so it keeps retrying and comes back by itself. */}
          {snapshot && <img src={snapSrc(snapshot, tick)} alt="" onLoad={() => setBroken(false)} onError={() => setBroken(true)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: broken ? 0 : 1 }} />}
          <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg,rgba(0,0,0,.06) 0 1px,transparent 1px 3px),linear-gradient(180deg,rgba(0,0,0,.35),transparent 25%,transparent 70%,rgba(0,0,0,.7))' }} />
          <div style={{ position: 'absolute', top: 18, right: 20, left: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 500 }}><span style={{ width: 9, height: 9, borderRadius: '50%', background: '#e5534b' }} />{cam?.name ?? '—'}{live ? ' · שידור חי' : ''}</span>
            <span style={{ fontFamily: mono, fontSize: 14, direction: 'ltr' }}>{now.toLocaleDateString('en-GB')}  {time}</span>
          </div>
          <div style={{ position: 'absolute', bottom: 18, right: 20, display: 'flex', gap: 8 }}>
            <button style={glass}>דבר באינטרקום</button><button style={glass}>צילום מסך</button>
            <button style={{ ...glass, background: AMBER, color: '#14110f', fontWeight: 500 }}>פתח שער</button>
          </div>
          {!live && isNative() && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
              <button onClick={openVico} style={{ height: 56, padding: '0 28px', borderRadius: 28, border: 0, background: AMBER, color: '#14110f', fontSize: 18, fontWeight: 500, cursor: 'pointer', boxShadow: '0 10px 30px rgba(0,0,0,.4)' }}>פתח ב־VicoHome</button>
              {toast && <span style={{ padding: '8px 16px', borderRadius: 16, background: 'rgba(20,17,15,.85)', fontSize: 14, color: '#f3b1ab' }}>{toast}</span>}
            </div>)}
        </div>
        <div style={{ height: 120, flex: 'none', display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 10 }}>
          {s.cams.map((c, i) => (
            <button key={c.id} onClick={() => A.set({ cam: i })} style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: `2px solid ${i === s.cam ? AMBER : 'transparent'}`, padding: 0, cursor: 'pointer', backgroundColor: '#000', ...bg(c), filter: 'saturate(.55)' }}>
              <span style={{ position: 'absolute', inset: 'auto 0 0 0', padding: '20px 10px 8px', background: 'linear-gradient(180deg,transparent,rgba(0,0,0,.75))', fontSize: 13, textAlign: 'right', color: '#fff' }}>{c.name}</span>
            </button>))}
        </div>
      </div>
      <div style={{ borderRadius: 22, background: '#1f1b18', padding: 20, display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>אירועים היום</h3><span style={{ fontSize: 13, color: '#a89c8f' }}>{EVENTS.length}</span></div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {EVENTS.map((e) => (
            <div key={e.t} style={{ display: 'grid', gridTemplateColumns: '52px 1fr', gap: 12, padding: '14px 0', borderBottom: '1px solid rgba(255,240,225,.07)' }}>
              <span style={{ fontFamily: mono, fontSize: 14, color: AMBER, direction: 'ltr', textAlign: 'right' }}>{e.t}</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}><span style={{ fontSize: 15 }}>{e.e}</span><span style={{ fontSize: 13, color: '#a89c8f' }}>{e.cam}</span></span>
            </div>))}
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ borderRadius: 16, background: '#2a2420', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ fontSize: 13, color: '#a89c8f' }}>הקלטה בענן</span><span style={{ fontSize: 15 }}>30 יום · {s.cams.length} מצלמות פעילות</span></div>
      </div>
    </div>
  );
}
