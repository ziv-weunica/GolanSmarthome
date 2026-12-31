import React from 'react';
import { useHome } from '../store.jsx';
import { NAV, ROOMS, shown } from '../data.js';
import { NoneShown, Switch } from '../ui.jsx';
import { validIp } from '../shelly.js';
import { shadeScheduleText } from '../schedule.js';
import { Bar, Btn, Icon, LiveModel, openText } from './ui.jsx';

const offline = (d) => (validIp(d.ip) && !d.online ? ' · לא זמין' : '');
const pill = (on) => ({ height: 44, padding: '0 18px', borderRadius: 22, border: `1px solid ${on ? 'var(--amber)' : 'rgba(var(--line-c),.2)'}`, background: on ? 'var(--amber)' : 'transparent', color: on ? 'var(--on-amber)' : 'var(--text)', fontSize: 16, cursor: 'pointer' });
const row = { borderRadius: 18, background: 'var(--panel)', padding: '12px 16px', flex: 'none' };

const FADE = 'linear-gradient(90deg,transparent 2%,#000 15%,#000 86%,transparent 97%),linear-gradient(transparent,#000 2%,#000 84%,transparent 97%)';
// Lights and shutters of the "הבית" skin: the live model on the left, the list on the right.
function Split({ now, top, children }) {
  return (
    <div style={{ height: '100%', position: 'relative' }}>
      <LiveModel now={now} style={{ position: 'absolute', left: -150, top: 96, width: 860, height: 537.5, maskImage: FADE, WebkitMaskImage: FADE, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>{top}</div>
      <div style={{ position: 'absolute', right: 0, top: 62, bottom: 0, width: 500, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10, scrollbarWidth: 'none' }}>{children}</div>
    </div>
  );
}

export function HouseLights({ now }) {
  const { s, A } = useHome();
  const lights = shown(s.lights), on = lights.filter((l) => l.on);
  const view = lights.filter((l) => s.room === 'הכל' || l.room === s.room);
  return (
    <Split now={now} top={<>
      <div style={{ display: 'flex', gap: 8 }}>{ROOMS.map((r) => <button key={r} onClick={() => A.set({ room: r })} style={pill(s.room === r)}>{r}</button>)}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <span style={{ fontSize: 15, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{on.length} דולקים · {on.reduce((a, l) => a + l.level * 0.12, 0).toFixed(0)}W</span>
        <button onClick={A.allLightsOff} style={pill(false)}>כבה הכל</button>
      </div></>}>
      {!lights.length && <NoneShown what="גופי תאורה" />}
      {view.map((l) => (
        <div key={l.id} style={{ ...row, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 46 }}>
            <span style={{ color: l.on ? 'var(--amber)' : 'var(--fainter)', display: 'flex' }}><Icon d={NAV[2].d} size={28} /></span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span style={{ fontSize: 19, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.name}</span>
              <span style={{ fontSize: 14, color: 'var(--muted)' }}>{l.room} · {l.on ? 'דולק' : 'כבוי'}{offline(l)}</span></span>
            <Switch label={l.name} on={l.on} onClick={() => A.setLight(l.id, { on: !l.on })} />
          </div>
          {l.kind !== 'switch' && <Bar height={38} label={`עוצמה, ${l.name}`} min={1} on={l.on} value={l.level} right="עוצמה" left={`${l.level}%`} onChange={(v) => A.setLight(l.id, { level: v, on: true })} />}
        </div>))}
    </Split>
  );
}

export function HouseShades({ now }) {
  const { s, A } = useHome();
  const auto = shadeScheduleText(s.schedules, s.scenes, now, s.city), shades = shown(s.shades);
  return (
    <Split now={now} top={<>
      <button onClick={() => { A.set({ settingsTab: 'schedule' }); A.go('settings'); }} title="הגדרות ← תזמונים" style={{ height: 44, border: 0, padding: 0, background: 'none', display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, color: 'var(--soft)', cursor: 'pointer' }}>
        <span style={{ color: 'var(--amber)', display: 'flex' }}><Icon d="M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M12 9v4l2 2 M9 2h6" size={22} /></span>{auto ? `אוטומטי: ${auto}` : 'ללא תזמון אוטומטי'}
      </button>
      <div style={{ display: 'flex', gap: 8 }}><button onClick={() => A.allShades(100)} style={pill(true)}>פתח הכל</button><button onClick={() => A.allShades(0)} style={pill(false)}>סגור הכל</button></div></>}>
      {!shades.length && <NoneShown what="תריסים" />}
      {shades.map((x) => (
        <div key={x.id} style={{ ...row, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span style={{ color: 'var(--amber)', display: 'flex' }}><Icon d={NAV[3].d} size={28} /></span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span style={{ fontSize: 19, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</span>
              <span style={{ fontSize: 14, color: 'var(--muted)' }}>{x.room}{offline(x)}</span></span>
          </div>
          <Bar label={`תריס ${x.name}`} step={5} value={x.pos} right={openText(x.pos)} left={x.pos % 100 ? `${x.pos}%` : ''} onChange={(v) => A.setShade(x.id, v)} />
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn onClick={() => A.setShade(x.id, 100)}>פתח</Btn><Btn onClick={() => A.setShade(x.id, 50)}>חצי</Btn><Btn onClick={() => A.stopShade(x.id)}>עצור</Btn><Btn onClick={() => A.setShade(x.id, 0)}>סגור</Btn>
          </div>
        </div>))}
    </Split>
  );
}
