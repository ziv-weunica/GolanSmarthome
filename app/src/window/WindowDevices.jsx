import React from 'react';
import { useHome } from '../store.jsx';
import { NAV, ROOMS, shown } from '../data.js';
import { NoneShown, Switch } from '../ui.jsx';
import { validIp } from '../shelly.js';
import { shadeScheduleText } from '../schedule.js';
import { Bar, Btn, Icon, openText } from '../house/ui.jsx';
import { skyOf } from './soft.js';

const offline = (d) => (validIp(d.ip) && !d.online ? ' · לא זמין' : '');
const pill = (on) => ({ height: 44, padding: '0 18px', borderRadius: 22, border: `1px solid ${on ? '#fff' : 'var(--edge)'}`, background: on ? 'var(--amber)' : 'var(--panel)', color: on ? 'var(--on-amber)' : 'var(--text)', fontSize: 16, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' });
const cut = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const LIT = { '--raised': '#efe3d7', '--fill': '#ffc27a', '--on-fill': '#3a1c0c', '--muted': '#6b4028', background: '#fff', color: '#3a1c0c', border: '1px solid #fff' }; // a light that is on: its card lights up

const Page = ({ top, children, cols, center }) => (
  <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>{top}</div>
    <div style={{ flex: 1, minHeight: 0, overflow: 'auto', scrollbarWidth: 'none', display: 'grid', gridTemplateColumns: cols, gap: 12, alignContent: 'start', justifyContent: center ? 'center' : 'stretch' }}>{children}</div>
  </div>
);

export function WindowLights() {
  const { s, A } = useHome();
  const lights = shown(s.lights), on = lights.filter((l) => l.on);
  return (
    <Page cols="repeat(4,minmax(0,1fr))" top={<>
      <div style={{ display: 'flex', gap: 8 }}>{ROOMS.map((r) => <button key={r} aria-pressed={s.room === r} onClick={() => A.set({ room: r })} style={pill(s.room === r)}>{r}</button>)}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><span style={{ fontSize: 16, whiteSpace: 'nowrap' }}>{on.length} דולקים · {on.reduce((a, l) => a + l.level * 0.12, 0).toFixed(0)}W</span><button onClick={A.allLightsOff} style={pill(false)}>כבה הכל</button></div></>}>
      {!lights.length && <NoneShown what="גופי תאורה" />}
      {lights.filter((l) => s.room === 'הכל' || l.room === s.room).map((l) => (
        <div key={l.id} style={{ borderRadius: 24, padding: '14px 16px', height: 134, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'var(--panel)', border: '1px solid var(--edge)', transition: 'background .3s', ...(l.on ? LIT : {}) }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span style={{ ...cut, fontSize: 19, fontWeight: 600, lineHeight: 1.3 }}>{l.name}</span>
              <span style={{ ...cut, fontSize: 14, color: 'var(--muted)' }}>{l.room} · {l.on ? 'דולק' : 'כבוי'}{offline(l)}</span></span>
            <Switch label={l.name} on={l.on} onClick={() => A.setLight(l.id, { on: !l.on })} />
          </div>
          {l.kind !== 'switch' && <Bar height={40} label={`עוצמה, ${l.name}`} min={1} on={l.on} value={l.level} right="עוצמה" left={`${l.level}%`} onChange={(v) => A.setLight(l.id, { level: v, on: true })} />}
        </div>))}
    </Page>
  );
}

// The view outside right now, and the shutter as far down as it really is.
const SKY = { day: 'linear-gradient(#4f9be0,#a9d4f5 62%,#dcecf5)', low: 'linear-gradient(#5b5a9a,#e8835c 58%,#ffd08a)', night: 'linear-gradient(#0a1230,#1c2a55 70%,#33406e)' };
const DISC = { day: { top: '16%', background: '#fff6d2', boxShadow: '0 0 40px 14px rgba(255,246,210,.6)' }, low: { top: '52%', background: '#ffe9a8', boxShadow: '0 0 46px 18px rgba(255,205,120,.6)' }, night: { top: '18%', background: '#eef1ff', boxShadow: '0 0 30px 6px rgba(220,228,255,.3)' } };
const View = ({ pos, sky }) => (
  <div aria-hidden style={{ position: 'relative', flex: 1, minHeight: 150, borderRadius: 18, border: '6px solid #f4eee7', overflow: 'hidden', background: SKY[sky] }}>
    <span style={{ position: 'absolute', left: '22%', width: 38, height: 38, borderRadius: '50%', ...DISC[sky] }} />
    <span style={{ position: 'absolute', inset: 'auto 0 0 0', height: '24%', background: sky === 'night' ? '#0d1730' : sky === 'low' ? '#6b4a5c' : '#3f7fa8' }} />
    <span style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 5, marginLeft: -2.5, background: '#f4eee7' }} />
    <div style={{ position: 'absolute', inset: '0 0 auto 0', height: `${100 - pos}%`, background: 'repeating-linear-gradient(#d9cfc4 0 12px,#a89c90 12px 14px)', boxShadow: pos < 100 ? '0 5px 12px rgba(0,0,0,.35)' : 'none', transition: 'height .6s ease' }} />
  </div>
);

export function WindowShades({ now }) {
  const { s, A } = useHome();
  const auto = shadeScheduleText(s.schedules, s.scenes, now, s.city), shades = shown(s.shades), sky = skyOf(now, s.city), n = shades.length;
  return (
    <Page center={n < 3} cols={!n ? '1fr' : n < 3 ? `repeat(${n},520px)` : `repeat(${n === 3 ? 3 : 4},minmax(0,1fr))`} top={<>
      <button onClick={() => { A.set({ settingsTab: 'schedule' }); A.go('settings'); }} title="הגדרות ← תזמונים" style={pill(false)}><Icon d="M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M12 9v4l2 2 M9 2h6" size={20} w={1.6} />{auto ? `אוטומטי: ${auto}` : 'ללא תזמון אוטומטי'}</button>
      <div style={{ display: 'flex', gap: 8 }}><button onClick={() => A.allShades(100)} style={pill(true)}>פתח הכל</button><button onClick={() => A.allShades(0)} style={pill(false)}>סגור הכל</button></div></>}>
      {!n && <NoneShown what="תריסים" />}
      {shades.map((x) => (
        <div key={x.id} style={{ height: n > 4 ? 400 : 540, borderRadius: 28, padding: 16, minWidth: 0, background: 'var(--panel)', border: '1px solid var(--edge)', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <View pos={x.pos} sky={sky} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon d={NAV[3].d} size={26} w={1.5} />
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}><span style={{ ...cut, fontSize: 20, fontWeight: 600, lineHeight: 1.25 }}>{x.name}</span><span style={{ ...cut, fontSize: 14, color: 'var(--muted)' }}>{x.room}{offline(x)}</span></span>
          </div>
          <Bar label={`תריס ${x.name}`} step={5} value={x.pos} right={openText(x.pos)} left={x.pos % 100 ? `${x.pos}%` : ''} onChange={(v) => A.setShade(x.id, v)} />
          <div style={{ display: 'flex', gap: 6 }}>
            <Btn onClick={() => A.setShade(x.id, 100)}>פתח</Btn><Btn onClick={() => A.setShade(x.id, 50)}>חצי</Btn><Btn onClick={() => A.stopShade(x.id)}>עצור</Btn><Btn onClick={() => A.setShade(x.id, 0)}>סגור</Btn>
          </div>
        </div>))}
    </Page>
  );
}
