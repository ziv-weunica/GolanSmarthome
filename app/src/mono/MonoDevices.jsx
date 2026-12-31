import React from 'react';
import { useHome } from '../store.jsx';
import { ROOMS, shown } from '../data.js';
import { NoneShown, Switch } from '../ui.jsx';
import { validIp } from '../shelly.js';
import { shadeScheduleText } from '../schedule.js';
import { Bar, Btn, openText } from '../house/ui.jsx';

const offline = (d) => (validIp(d.ip) && !d.online ? ' · לא זמין' : '');
const line = { height: 56, flex: 'none', border: 0, borderTop: '1px solid var(--rule)', padding: '0 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', textAlign: 'right', cursor: 'pointer' };
const block = (primary) => ({ height: 56, flex: 'none', width: '100%', border: primary ? 0 : '1px solid var(--text)', background: primary ? 'var(--text)' : 'none', color: primary ? '#0c0c0c' : 'var(--text)', fontSize: 19, fontWeight: 700, cursor: 'pointer' });
const name = { fontSize: 23, fontWeight: 700, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

// Lights and shutters of the "שחור לבן" skin: one huge number and the choices on the right, the devices on the left.
function Split({ count, unit, note, side, children }) {
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '316px minmax(0,1fr)', gap: 40 }}>
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16 }}>
          <span style={{ fontSize: 176, fontWeight: 900, lineHeight: 0.8, letterSpacing: '-.06em', marginRight: 6 }}>{count}</span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 25, fontWeight: 700, lineHeight: 1.1 }}>{unit}</span><span style={{ fontSize: 16, color: 'var(--muted)' }}>{note}</span></span>
        </div>
        {side}
      </div>
      <div style={{ minHeight: 0, overflow: 'auto', scrollbarWidth: 'none', display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', columnGap: 32, rowGap: 0, alignContent: 'start' }}>{children}</div>
    </div>
  );
}

export function MonoLights() {
  const { s, A } = useHome();
  const lights = shown(s.lights), on = lights.filter((l) => l.on);
  const view = lights.filter((l) => s.room === 'הכל' || l.room === s.room);
  return (
    <Split count={on.length} unit="דולקים" note={`מתוך ${lights.length} · ${on.reduce((a, l) => a + l.level * 0.12, 0).toFixed(0)}W`} side={<>
      <div style={{ marginTop: 30, borderBottom: '1px solid var(--rule)' }}>
        {ROOMS.map((r) => { const sel = s.room === r, n = on.filter((l) => r === 'הכל' || l.room === r).length; return (
          <button key={r} aria-pressed={sel} onClick={() => A.set({ room: r })} style={{ ...line, background: sel ? 'var(--amber)' : 'none', color: sel ? 'var(--on-amber)' : 'var(--text)' }}>
            <span style={{ fontSize: 20, fontWeight: sel ? 700 : 500 }}>{r}</span><span style={{ fontSize: 16, color: sel ? 'var(--on-amber)' : 'var(--muted)' }}>{n || ''}</span></button>); })}
      </div>
      <button onClick={A.allLightsOff} style={{ ...block(true), marginTop: 'auto' }}>כבה הכל</button></>}>
      {!lights.length && <NoneShown what="גופי תאורה" />}
      {view.map((l) => (
        <div key={l.id} style={{ borderTop: '1px solid var(--rule)', padding: '16px 0 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 48 }}>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', color: l.on ? 'var(--text)' : 'var(--muted)' }}>
              <span style={name}>{l.name}</span><span style={{ fontSize: 15, color: 'var(--muted)' }}>{l.room} · {l.on ? 'דולק' : 'כבוי'}{offline(l)}</span></span>
            <Switch label={l.name} on={l.on} onClick={() => A.setLight(l.id, { on: !l.on })} />
          </div>
          {l.kind !== 'switch' && <Bar height={40} label={`עוצמה, ${l.name}`} min={1} on={l.on} value={l.level} right="עוצמה" left={`${l.level}%`} onChange={(v) => A.setLight(l.id, { level: v, on: true })} />}
        </div>))}
    </Split>
  );
}

// The shutter itself, seen from inside: daylight, and the slats as far down as they really are.
const Slats = ({ pos }) => (
  <div aria-hidden style={{ position: 'relative', height: 132, overflow: 'hidden', background: 'linear-gradient(#fff,#dcdcdc)' }}>
    <div style={{ position: 'absolute', inset: 0, bottom: 'auto', height: `${100 - pos}%`, background: 'repeating-linear-gradient(#1b1b1b 0 10px,#3d3d3d 10px 12px)', transition: 'height .6s ease' }} />
    <span style={{ position: 'absolute', right: 16, bottom: 10, fontSize: 52, fontWeight: 900, lineHeight: 1, letterSpacing: '-.03em', color: '#fff', mixBlendMode: pos ? 'difference' : 'normal' }}>{pos === 0 ? 'סגור' : pos === 100 ? 'פתוח' : <span dir="ltr">{pos}%</span>}</span>
  </div>
);

export function MonoShades({ now }) {
  const { s, A } = useHome();
  const auto = shadeScheduleText(s.schedules, s.scenes, now, s.city), shades = shown(s.shades);
  return (
    <Split count={shades.filter((x) => x.pos > 0).length} unit="פתוחים" note={`מתוך ${shades.length}`} side={<>
      <button onClick={() => { A.set({ settingsTab: 'schedule' }); A.go('settings'); }} title="הגדרות ← תזמונים" style={{ ...line, height: 'auto', padding: '16px 0', marginTop: 30, background: 'none', borderBottom: '1px solid var(--rule)', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
        <span style={{ fontSize: 15, color: 'var(--muted)' }}>תזמון אוטומטי</span><span style={{ fontSize: 20, fontWeight: 500, whiteSpace: 'normal', lineHeight: 1.35 }}>{auto || 'ללא תזמון'}</span></button>
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}><button onClick={() => A.allShades(100)} style={block(true)}>פתח הכל</button><button onClick={() => A.allShades(0)} style={block(false)}>סגור הכל</button></div></>}>
      {!shades.length && <NoneShown what="תריסים" />}
      {shades.map((x) => (
        <div key={x.id} style={{ borderTop: '1px solid var(--rule)', padding: '14px 0 22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}><span style={name}>{x.name}</span><span style={{ fontSize: 15, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{x.room}{offline(x)}</span></span>
          <Slats pos={x.pos} />
          <Bar height={40} label={`תריס ${x.name}`} step={5} value={x.pos} right={openText(x.pos)} left={x.pos % 100 ? `${x.pos}%` : ''} onChange={(v) => A.setShade(x.id, v)} />
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn onClick={() => A.setShade(x.id, 100)}>פתח</Btn><Btn onClick={() => A.setShade(x.id, 50)}>חצי</Btn><Btn onClick={() => A.stopShade(x.id)}>עצור</Btn><Btn onClick={() => A.setShade(x.id, 0)}>סגור</Btn>
          </div>
        </div>))}
    </Split>
  );
}
