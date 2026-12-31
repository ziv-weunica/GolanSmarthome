import React from 'react';
import { useHome } from '../store.jsx';
import { pickQuote } from '../quotes.js';
import { useSlides } from '../slides.js';
import { sceneSummary } from '../scenes.js';
import { WEATHER_ICONS, weatherText } from '../weather.js';
import { LockPanel } from '../screens/Lock.jsx';
import { greetingOf, useHomeTiles } from '../screens/Home.jsx';
import { Icon } from '../house/ui.jsx';

const cut = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' };

// Home screen of the "שחור לבן" skin: a huge clock and the scenes on black, the family photo without colour, one red.
export default function MonoHome({ now }) {
  const { s, A, weather, cloud } = useHome();
  const slides = useSlides(s, cloud);
  const quote = pickQuote(s.quotes, now, slides.step);
  const { tiles, lockOpen, setLockOpen } = useHomeTiles(now);
  const time = now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
  const date = now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  const scenes = (s.scenes || []).filter((x) => x.show);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 820, height: 800, overflow: 'hidden', background: '#1a1a1a' }}>
        {slides.layers.map((p, k) => <img key={p.n} className="photo" data-photo={p.id} src={p.src} alt="" decoding="sync" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: p.pos, animation: k ? 'photofade 2.5s ease' : 'none' }} />)}
        <div style={{ position: 'absolute', inset: 'auto 0 0 0', height: 300, background: 'linear-gradient(transparent,rgba(0,0,0,.88) 72%)' }} />
      </div>

      <div style={{ position: 'absolute', left: 844, top: 0, width: 336, bottom: 0, padding: '24px 0', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 15 }}>
          <button onClick={() => A.setArmed(!s.armed)} style={{ height: 44, border: 0, padding: 0, background: 'none', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <span data-dot style={{ width: 9, height: 9, borderRadius: '50%', background: s.armed ? 'var(--amber)' : '#7df0b0' }} />{s.armed ? 'אזעקה דרוכה' : 'אזעקה מנוטרלת'}<span style={{ fontSize: 13, color: 'var(--faint)' }}>לא מחובר</span>
          </button>
          {weather && <span style={{ display: 'flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap' }}><Icon d={WEATHER_ICONS[weather.icon]} size={20} w={1.7} />{weatherText(weather)}</span>}
        </div>
        <div data-fx="clock" style={{ direction: 'ltr', width: 'max-content', fontSize: 138, fontWeight: 900, lineHeight: 0.95, letterSpacing: '-.055em', margin: '16px 4px 4px -8px', whiteSpace: 'nowrap', filter: 'drop-shadow(0 0 14px rgba(0,0,0,.6))' }}>{[...time].map((c, i) => <span key={i} data-fx={c === ':' ? undefined : 'digit'} style={{ display: 'inline-block' }}>{c}</span>)}</div>
        <span style={{ fontSize: 17, color: 'var(--soft)' }}>{date}</span>
        <h1 style={{ margin: '12px 0 4px', fontSize: 28, lineHeight: 1.15, textWrap: 'balance' }}>{greetingOf(now)}, משפחת גולן</h1>
        {quote && <span key={quote.id} style={{ fontSize: 17, lineHeight: 1.35, color: 'var(--soft)', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 3, overflow: 'hidden', flex: 'none', textWrap: 'pretty', animation: 'herofade 1.2s ease' }}>{quote.text}</span>}
        <div style={{ marginTop: 'auto', paddingTop: 14, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: '0 1 auto', minHeight: 0, overflow: 'auto', scrollbarWidth: 'none', borderBottom: '1px solid var(--rule)', display: 'flex', flexDirection: 'column' }}>
            {scenes.map((sc) => { const on = s.scene === sc.id; return (
              <button key={sc.id} aria-pressed={on} onClick={() => A.runScene(sc.id)} style={{ flex: '0 1 64px', minHeight: 52, border: 0, borderTop: '1px solid var(--rule)', padding: '0 18px', background: on ? 'var(--amber)' : 'none', color: on ? 'var(--on-amber)' : 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, cursor: 'pointer' }}>
                <span style={{ ...cut, flex: 'none', maxWidth: 190, fontSize: 22, fontWeight: on ? 700 : 500 }}>{sc.name}</span>
                <span style={{ ...cut, minWidth: 0, fontSize: 15, color: on ? 'var(--on-amber)' : 'var(--muted)' }}>{sc.desc || sceneSummary(sc)}</span>
              </button>); })}
            {!scenes.length && <button onClick={() => A.go('settings')} style={{ height: 64, border: 0, borderTop: '1px solid var(--rule)', background: 'none', color: 'var(--muted)', fontSize: 16, cursor: 'pointer' }}>אין תרחישים במסך הבית. להגדרות</button>}
          </div>
        </div>
      </div>

      <div data-fx="panel" style={{ position: 'absolute', left: 32, width: 756, bottom: 24, display: 'grid', gridTemplateColumns: `repeat(${tiles.length},minmax(0,1fr))`, gap: 18 }}>
        {tiles.map((t) => (
          <button key={t.key || t.label} onClick={() => (t.open ? t.open() : A.go(t.go))} style={{ border: 0, background: 'none', padding: 0, minWidth: 0, minHeight: 76, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'flex-start', gap: 2, textAlign: 'right', cursor: 'pointer' }}>
            <span style={{ fontSize: 15, color: 'var(--soft)' }}>{t.label}</span>
            <span dir="auto" style={{ ...cut, fontSize: tiles.length > 4 || t.small ? 25 : 29, fontWeight: 700, lineHeight: 1.15 }}>{t.value}</span>
            <span dir="auto" style={{ ...cut, fontSize: 14, color: 'var(--soft)' }}>{t.note}</span>
          </button>))}
      </div>
      {lockOpen && <LockPanel onClose={() => setLockOpen(false)} />}
    </div>
  );
}
