import React from 'react';
import { useHome } from '../store.jsx';
import { AMBER, ROOMS, shown } from '../data.js';
import { Range, Switch, chip, mono, NoneShown } from '../ui.jsx';
import { validIp } from '../shelly.js';

export default function Lights() {
  const { s, A } = useHome();
  const lights = shown(s.lights);
  const on = lights.filter((l) => l.on);
  const view = lights.filter((l) => s.room === 'הכל' || l.room === s.room);
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {ROOMS.map((r) => { const c = chip(s.room === r); return <button key={r} onClick={() => A.set({ room: r })} style={{ height: 40, padding: '0 18px', borderRadius: 20, border: `1px solid ${c.border}`, background: c.bg, color: c.color, fontSize: 15, cursor: 'pointer' }}>{r}</button>; })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ fontSize: 14, color: '#a89c8f' }}>{on.length} דולקים · {on.reduce((a, l) => a + l.level * 0.12, 0).toFixed(0)}W</span>
          <button onClick={A.allLightsOff} style={{ height: 40, padding: '0 18px', borderRadius: 20, border: '1px solid rgba(255,240,225,.18)', background: 'transparent', fontSize: 15, cursor: 'pointer' }}>כבה הכל</button>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gridAutoRows: 'minmax(0,186px)', gap: 14, alignContent: 'start', overflow: 'auto' }}>
        {!lights.length && <NoneShown what="גופי תאורה" />}
        {view.map((l) => { const a = l.level / 100; return (
          <div key={l.id} style={{ borderRadius: 22, padding: '18px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: l.on ? `linear-gradient(160deg, rgba(240,160,75,${0.10 + a * 0.16}) 0%, #1f1b18 70%)` : '#1a1714', border: `1px solid ${l.on ? 'rgba(240,160,75,.28)' : 'rgba(255,240,225,.05)'}`, transition: 'background .3s' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <span style={{ width: 46, height: 46, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', background: l.on ? AMBER : '#2a2420', color: l.on ? '#14110f' : '#8d8177', boxShadow: l.on ? `0 0 ${10 + a * 26}px rgba(240,160,75,${0.25 + a * 0.4})` : 'none', transition: 'all .3s' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z" /></svg>
              </span>
              <Switch on={l.on} onClick={() => A.setLight(l.id, { on: !l.on })} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 17, fontWeight: 500 }}>{l.name}</span><span style={{ fontSize: 13, color: '#a89c8f' }}>{l.room} · {l.on ? 'דולק' : 'כבוי'}{validIp(l.ip) && !l.online ? ' · לא זמין' : ''}</span></div>
            {l.kind === 'switch' ? <div style={{ height: 30 }} /> : <div style={{ position: 'relative', height: 30, borderRadius: 15, background: 'rgba(255,240,225,.07)', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: l.level + '%', background: l.on ? 'linear-gradient(270deg,#f0a04b,#f6c38a)' : 'rgba(255,240,225,.14)', transition: 'background .3s' }} />
              <span style={{ position: 'absolute', left: 14, top: 0, lineHeight: '30px', fontFamily: mono, fontSize: 13, direction: 'ltr' }}>{l.level}%</span>
              <Range min={1} value={l.level} onChange={(v) => A.setLight(l.id, { level: v, on: true })} inset="0" />
            </div>}
          </div>); })}
      </div>
    </div>
  );
}
