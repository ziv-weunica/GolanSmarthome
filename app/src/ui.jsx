import React from 'react';
import { AMBER } from './data.js';
export const mono = 'var(--mono)', serif = 'var(--serif)'; // set per skin in styles.css
export const sel = (on) => ({ border: on ? 'rgba(var(--amber-c),.6)' : 'rgba(var(--line-c),.08)', bg: on ? 'rgba(var(--amber-c),.14)' : 'var(--panel)' });
export const chip = (on) => ({ border: on ? AMBER : 'rgba(var(--line-c),.14)', bg: on ? AMBER : 'transparent', color: on ? 'var(--on-amber)' : 'var(--text)' });
export const Switch = ({ on, onClick, label }) => (
  <button role="switch" aria-checked={!!on} aria-label={label} onClick={onClick} style={{ width: 52, height: 30, borderRadius: 15, border: 0, padding: 3, display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start', background: on ? 'var(--switch,var(--amber))' : 'var(--off)', cursor: 'pointer', transition: 'background .2s' }}>
    <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#fff' }} />
  </button>
);
export const Tabs = ({ tabs, value, onChange }) => (
  <div style={{ display: 'flex', gap: 6, padding: 5, borderRadius: 16, background: 'var(--panel)', alignSelf: 'flex-start' }}>
    {tabs.map(([id, label]) => (
      <button key={id} onClick={() => onChange(id)} style={{ height: 40, padding: '0 22px', border: 0, borderRadius: 12, background: value === id ? 'var(--text)' : 'transparent', color: value === id ? 'var(--on-amber)' : 'var(--muted)', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>{label}</button>
    ))}
  </div>
);
// Slider: transparent range input over a visual track (RTL: fills from the right).
export const Range = ({ value, min = 0, max = 100, step = 1, onChange, inset = '-10px 0', label }) => (
  <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)}
    style={{ position: 'absolute', inset, width: '100%', opacity: 0, cursor: 'pointer', margin: 0 }} />
);
export const Card = { borderRadius: 22, background: 'var(--panel)' };
export const btnPrimary = { height: 40, padding: '0 18px', borderRadius: 20, border: 0, background: AMBER, color: 'var(--on-amber)', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
// Shown on a device screen when every device of that kind is hidden (Settings → ניהול התקנים, eye button).
export const NoneShown = ({ what }) => (
  <div style={{ gridColumn: '1 / -1', alignSelf: 'center', justifySelf: 'center', textAlign: 'center', color: 'var(--muted)', fontSize: 16, lineHeight: 1.7, padding: 40 }}>
    אין {what} מוצגים.<br />מציגים אותם בהגדרות → ניהול התקנים (כפתור העין ליד כל התקן).
  </div>
);
