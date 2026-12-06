import React from 'react';
import { useHome } from '../store.jsx';
import { AMBER, EVENTS } from '../data.js';
import { mono } from '../ui.jsx';

// Live HA camera image if available, else the design's placeholder crop.
const bg = (c, live) => live[c.entity] ? { backgroundImage: `url(${live[c.entity]})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { backgroundImage: `url(${c.src})`, backgroundSize: c.size, backgroundPosition: c.pos };
const glass = { height: 44, padding: '0 18px', borderRadius: 22, border: 0, background: 'rgba(20,17,15,.7)', backdropFilter: 'blur(8px)', fontSize: 14, cursor: 'pointer' };

export default function Cams({ now }) {
  const { s, liveCams } = useHome();
  const cam = s.cams[Math.min(s.cam, s.cams.length - 1)];
  const { A } = useHome();
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1fr 300px', gap: 18 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
        <div style={{ position: 'relative', flex: 1, borderRadius: 22, overflow: 'hidden', backgroundColor: '#000', ...(cam ? bg(cam, liveCams) : {}), filter: 'saturate(.55) contrast(1.08)' }}>
          <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg,rgba(0,0,0,.06) 0 1px,transparent 1px 3px),linear-gradient(180deg,rgba(0,0,0,.35),transparent 25%,transparent 70%,rgba(0,0,0,.7))' }} />
          <div style={{ position: 'absolute', top: 18, right: 20, left: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 500 }}><span style={{ width: 9, height: 9, borderRadius: '50%', background: '#e5534b' }} />{cam?.name ?? '—'} · שידור חי</span>
            <span style={{ fontFamily: mono, fontSize: 14, direction: 'ltr' }}>{now.toLocaleDateString('en-GB')}  {time}</span>
          </div>
          <div style={{ position: 'absolute', bottom: 18, right: 20, display: 'flex', gap: 8 }}>
            <button style={glass}>דבר באינטרקום</button><button style={glass}>צילום מסך</button>
            <button style={{ ...glass, background: AMBER, color: '#14110f', fontWeight: 500 }}>פתח שער</button>
          </div>
        </div>
        <div style={{ height: 120, flex: 'none', display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 10 }}>
          {s.cams.map((c, i) => (
            <button key={c.id} onClick={() => A.set({ cam: i })} style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', border: `2px solid ${i === s.cam ? AMBER : 'transparent'}`, padding: 0, cursor: 'pointer', backgroundColor: '#000', ...bg(c, liveCams), filter: 'saturate(.55)' }}>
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
