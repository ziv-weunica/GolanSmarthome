import React from 'react';
import { useHome } from '../store.jsx';
import { NAV } from '../data.js';
import { Switch } from '../ui.jsx';
import { pickQuote } from '../quotes.js';
import { validIp } from '../shelly.js';
import { weatherText } from '../weather.js';
import { LockPanel } from '../screens/Lock.jsx';
import { greetingOf, useHomeTiles } from '../screens/Home.jsx';
import { modelLight, modelShade } from './rules.js';
import { Bar, Btn, Icon, LAMPS, LiveModel, openText } from './ui.jsx';

const LOCK = 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3';
const icon = (id) => NAV.find((n) => n.id === id)?.d;
const offline = (d) => (validIp(d.ip) && !d.online ? ' · לא זמין' : '');

// Home screen of the "הבית" skin: the live model fills the screen, everything else lies around it.
export default function HouseHome({ now }) {
  const { s, A, weather, house } = useHome();
  const { tiles, lockOpen, setLockOpen } = useHomeTiles(now);
  const light = modelLight(s), shade = modelShade(s), P = house.pack.parts;
  const every = Math.max(1, Number(s.prefs?.heroEvery) || 1) * 60000;
  const quote = pickQuote(s.quotes, now, Math.floor(now.getTime() / every));
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  const date = now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  const scenes = (s.scenes || []).filter((x) => x.show);
  const card = { position: 'absolute', left: 966, width: 274, borderRadius: 20, background: 'var(--panel)', padding: '13px 16px 12px', display: 'flex', flexDirection: 'column', gap: 9 };
  const head = (d, title, sub, extra) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ color: 'var(--amber)', display: 'flex' }}><Icon d={d} size={26} /></span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 17, fontWeight: 500, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
        <span style={{ fontSize: 14, fontWeight: 300, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{sub}</span>
      </span>{extra}
    </div>);
  const name = light?.name.replace(/\s*[,-]?\s*ב?ה?מרפסת$/, '') || light?.name; // "תאורת אווירה מרפסת": the place goes to the second line
  const from = [P.balcony[0] + 58, P.balcony[1] - 4], to = [P.shutter[0] + 6, P.shutter[1] + 4];
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <LiveModel now={now} style={{ position: 'absolute', inset: 0, width: 1280, height: 800 }} />
      <div style={{ position: 'absolute', inset: 'auto 0 0 0', height: 170, background: 'linear-gradient(transparent,rgba(4,6,10,.94) 62%)', pointerEvents: 'none' }} />
      <svg width="1280" height="800" viewBox="0 0 1280 800" aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', color: 'var(--amber)' }}>
        <g fill="none" stroke="currentColor" strokeWidth="1.3" opacity=".85">
          {light && <path d={`M${from}V503H966`} />}{shade && <path d={`M${to}L${to[0] + 46} 640H966`} />}</g>
        <g fill="currentColor">{light && <circle cx={from[0]} cy={from[1]} r="4.5" />}{shade && <circle cx={to[0]} cy={to[1]} r="4.5" />}</g>
      </svg>

      <div style={{ position: 'absolute', left: 40, top: 28, width: 310 }}>
        <h1 style={{ margin: 0, fontSize: 25, fontWeight: 300, lineHeight: 1.2, whiteSpace: 'nowrap' }}>{greetingOf(now)}, משפחת גולן</h1>
        {quote && <p key={quote.id} style={{ margin: '4px 0 0', fontSize: 16, color: 'var(--muted)', lineHeight: 1.35, textWrap: 'pretty', animation: 'herofade 1.2s ease' }}>{quote.text}</p>}
        <button onClick={() => A.setArmed(!s.armed)} style={{ height: 44, border: 0, padding: 0, background: 'none', display: 'flex', alignItems: 'center', gap: 9, fontSize: 16, cursor: 'pointer' }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: s.armed ? '#ff7a70' : '#7df0b0' }} />{s.armed ? 'אזעקה דרוכה' : 'אזעקה מנוטרלת'}<span style={{ fontSize: 14, color: 'var(--faint)' }}>לא מחובר</span>
        </button>
      </div>

      <div style={{ position: 'absolute', right: 124, top: 26, textAlign: 'right' }}>
        <div data-fx="clock" style={{ direction: 'ltr', fontWeight: 200, fontSize: 104, lineHeight: 0.95, letterSpacing: '-.045em', width: 'max-content', textShadow: '0 0 3px rgba(4,6,10,.8),0 2px 22px rgba(4,6,10,.95)' }}>{[...time].map((c, i) => <span key={i} data-fx={c === ':' ? undefined : 'digit'} style={{ display: 'inline-block' }}>{c}</span>)}</div>
        <p style={{ margin: '8px 0 0', fontSize: 16, color: 'var(--soft)' }}>{date}{weather ? `, ${weatherText(weather)}` : ''}</p>
      </div>

      <div data-fx="panel" style={{ position: 'absolute', left: 32, bottom: 86, width: 208, display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 2 }}>
        {tiles.map((t) => (
          <button key={t.key || t.label} onClick={() => (t.open ? t.open() : A.go(t.go))} style={{ height: tiles.length > 4 ? 48 : 52, border: 0, padding: 0, background: 'none', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'right', cursor: 'pointer' }}>
            <span style={{ color: 'var(--amber)', display: 'flex' }}><Icon d={t.open ? LOCK : icon(t.go)} size={26} w={1.3} /></span>
            <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span dir="auto" style={{ textAlign: 'right', fontSize: 20, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.value}</span>
              <span dir="auto" style={{ textAlign: 'right', fontSize: 14, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.note}</span>
            </span>
          </button>))}
      </div>

      {light && <div style={{ ...card, top: 464 }}>
        {head(LAMPS, name, `${name === light.name ? '' : 'מרפסת · '}${light.on ? 'דולק' : 'כבוי'}${offline(light)}`, <Switch label={light.name} on={light.on} onClick={() => A.setLight(light.id, { on: !light.on })} />)}
      </div>}
      {shade && <div style={{ ...card, top: 552 }}>
        {head(icon('shades'), `תריס ${shade.name}`, `${openText(shade.pos)}${offline(shade)}`)}
        <Bar label={`תריס ${shade.name}`} step={5} value={shade.pos} right={openText(shade.pos)} left={shade.pos % 100 ? `${shade.pos}%` : ''} onChange={(v) => A.setShade(shade.id, v)} />
        <div style={{ display: 'flex', gap: 8 }}>
          <Btn onClick={() => A.setShade(shade.id, 100)}>פתח</Btn><Btn onClick={() => A.stopShade(shade.id)}>עצור</Btn><Btn onClick={() => A.setShade(shade.id, 0)}>סגור</Btn>
        </div>
      </div>}

      <div style={{ position: 'absolute', right: 40, left: 40, bottom: 14, display: 'grid', gridAutoFlow: 'column', gridAutoColumns: `minmax(${scenes.length > 6 ? 170 : 0}px,1fr)`, gap: 14, overflowX: 'auto', scrollbarWidth: 'none' }}>
        {scenes.map((sc) => { const on = s.scene === sc.id; return (
          <button key={sc.id} aria-pressed={on} onClick={() => A.runScene(sc.id)} style={{ height: 58, border: 0, borderTop: on ? '2px solid var(--amber)' : '1px solid rgba(255,255,255,.24)', background: 'none', color: on ? 'var(--amber)' : 'var(--text)', fontSize: 19, fontWeight: on ? 500 : 300, overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'pointer' }}>{sc.name}</button>); })}
        {!scenes.length && <button onClick={() => A.go('settings')} style={{ height: 58, border: 0, background: 'none', color: 'var(--muted)', fontSize: 16, cursor: 'pointer' }}>אין תרחישים במסך הבית. להגדרות</button>}
      </div>
      {lockOpen && <LockPanel onClose={() => setLockOpen(false)} />}
    </div>
  );
}
