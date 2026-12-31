import React from 'react';
import { useHome } from '../store.jsx';
import { NAV } from '../data.js';
import { pickQuote } from '../quotes.js';
import { sceneSummary } from '../scenes.js';
import { WEATHER_ICONS, weatherText } from '../weather.js';
import { LockPanel } from '../screens/Lock.jsx';
import { greetingOf, useHomeTiles } from '../screens/Home.jsx';
import { Icon } from '../house/ui.jsx';

const LOCK = 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3';
const glass = { background: 'var(--panel)', border: '1px solid var(--edge)' };
const chip = { ...glass, height: 44, padding: '0 16px', borderRadius: 22, display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' };
const cut = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' };

// Home screen of the "חלון" skin. The photo is behind it (Backdrop.jsx).
export default function WindowHome({ now }) {
  const { s, A, weather } = useHome();
  const { tiles, lockOpen, setLockOpen } = useHomeTiles(now);
  const every = Math.max(1, Number(s.prefs?.heroEvery) || 1) * 60000;
  const quote = pickQuote(s.quotes, now, Math.floor(now.getTime() / every));
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  const date = now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  const scenes = (s.scenes || []).filter((x) => x.show), many = tiles.length > 4;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: 40, top: 28, width: 430, height: 584, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', gap: 10, fontSize: 15, fontWeight: 500 }}>
          <button onClick={() => A.setArmed(!s.armed)} style={{ ...chip, cursor: 'pointer' }}><span style={{ width: 9, height: 9, borderRadius: '50%', background: s.armed ? '#ff8d80' : '#7df0b0' }} />{s.armed ? 'אזעקה דרוכה' : 'אזעקה מנוטרלת'}<span style={{ fontSize: 13, fontWeight: 400, color: 'var(--soft)' }}>לא מחובר</span></button>
          {weather && <span style={chip}><Icon d={WEATHER_ICONS[weather.icon]} size={20} w={1.7} />{weatherText(weather)}</span>}
        </div>
        <div data-fx="clock" style={{ direction: 'ltr', width: 'max-content', fontSize: 128, fontWeight: 200, lineHeight: 1, letterSpacing: '-.03em', margin: '8px 0 0', textShadow: '0 0 30px rgba(0,0,0,.35)' }}>{[...time].map((c, i) => <span key={i} data-fx={c === ':' ? undefined : 'digit'} style={{ display: 'inline-block' }}>{c}</span>)}</div>
        <span style={{ fontSize: 17 }}>{date}</span>
        <h1 style={{ margin: '4px 0 0', fontSize: 33, fontWeight: 600, lineHeight: 1.2, whiteSpace: 'nowrap' }}>{greetingOf(now)}, משפחת גולן</h1>
        {quote && <span key={quote.id} style={{ flex: 'none', marginTop: 2, fontSize: 18, lineHeight: 1.3, color: 'var(--amber2)', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', textWrap: 'pretty', animation: 'herofade 1.2s ease' }}>{quote.text}</span>}
        <div data-fx="panel" style={{ marginTop: 'auto', paddingTop: 14, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {!!scenes.length && <div data-fx="cards" style={{ minHeight: 0, overflow: 'auto', scrollbarWidth: 'none', display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gridAutoRows: 'minmax(72px,80px)', gap: 10 }}>
            {scenes.map((sc) => { const on = s.scene === sc.id; return (
              <button key={sc.id} data-fx="card" aria-pressed={on} onClick={() => A.runScene(sc.id)} style={{ ...glass, ...(on ? { background: 'var(--amber)', borderColor: 'var(--amber)', color: 'var(--on-amber)' } : {}), borderRadius: 22, padding: '10px 16px', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', cursor: 'pointer' }}>
                <span style={{ ...cut, fontSize: 19, fontWeight: 600, lineHeight: 1.25 }}>{sc.name}</span>
                <span style={{ ...cut, fontSize: 14, lineHeight: 1.3, color: on ? '#6b4028' : 'var(--soft)' }}>{sc.desc || sceneSummary(sc)}</span>
              </button>); })}
          </div>}
          {!scenes.length && <button onClick={() => A.go('settings')} style={{ ...glass, height: 80, borderRadius: 22, fontSize: 16, cursor: 'pointer' }}>אין תרחישים במסך הבית. להגדרות</button>}
        </div>
      </div>

      {/* One strip, in pieces: each can be sat on by the figures of the screensaver. */}
      <div style={{ position: 'absolute', left: 40, right: 40, top: 626, height: 84, display: 'grid', gridTemplateColumns: `repeat(${tiles.length},minmax(0,1fr))` }}>
        {tiles.map((t, i) => (
          <button key={t.key || t.label} data-fx="tile" className="tl" onClick={() => (t.open ? t.open() : A.go(t.go))}
            style={{ ...glass, borderLeftWidth: i === tiles.length - 1 ? 1 : 0, borderRadius: `${i === tiles.length - 1 ? 28 : 0}px ${i ? 0 : 28}px ${i ? 0 : 28}px ${i === tiles.length - 1 ? 28 : 0}px`, padding: many ? '0 16px' : '0 24px', minWidth: 0, display: 'flex', alignItems: 'center', gap: many ? 12 : 16, textAlign: 'right', cursor: 'pointer' }}>
            <span style={{ flex: 'none', width: many ? 44 : 52, height: many ? 44 : 52, borderRadius: '50%', background: 'rgba(255,255,255,.16)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={t.open ? LOCK : NAV.find((n) => n.id === t.go)?.d} size={24} w={1.5} /></span>
            <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <span style={{ fontSize: 14, lineHeight: 1.25, color: 'var(--soft)' }}>{t.label}</span>
              <span dir="auto" style={{ ...cut, fontSize: many || t.small ? 21 : 25, fontWeight: 600, lineHeight: 1.2 }}>{t.value}</span>
              <span dir="auto" style={{ ...cut, fontSize: 14, lineHeight: 1.25, color: 'var(--soft)' }}>{t.note}</span>
            </span>
          </button>))}
      </div>
      {lockOpen && <LockPanel onClose={() => setLockOpen(false)} />}
    </div>
  );
}
