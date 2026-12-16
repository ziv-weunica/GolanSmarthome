import React from 'react';
import { AMBER } from './data.js';
export const mono = "'IBM Plex Mono',monospace", serif = "'Frank Ruhl Libre',serif";
export const sel = (on) => ({ border: on ? 'rgba(240,160,75,.6)' : 'rgba(255,240,225,.08)', bg: on ? 'rgba(240,160,75,.14)' : '#1f1b18' });
export const chip = (on) => ({ border: on ? AMBER : 'rgba(255,240,225,.14)', bg: on ? AMBER : 'transparent', color: on ? '#14110f' : '#f4ede4' });
export const Switch = ({ on, onClick }) => (
  <button onClick={onClick} style={{ width: 52, height: 30, borderRadius: 15, border: 0, padding: 3, display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start', background: on ? AMBER : '#3a332d', cursor: 'pointer', transition: 'background .2s' }}>
    <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#fff' }} />
  </button>
);
export const Tabs = ({ tabs, value, onChange }) => (
  <div style={{ display: 'flex', gap: 6, padding: 5, borderRadius: 16, background: '#1f1b18', alignSelf: 'flex-start' }}>
    {tabs.map(([id, label]) => (
      <button key={id} onClick={() => onChange(id)} style={{ height: 40, padding: '0 22px', border: 0, borderRadius: 12, background: value === id ? '#f4ede4' : 'transparent', color: value === id ? '#14110f' : '#a89c8f', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>{label}</button>
    ))}
  </div>
);
// Slider: transparent range input over a visual track (RTL: fills from the right).
export const Range = ({ value, min = 0, max = 100, step = 1, onChange, inset = '-10px 0' }) => (
  <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)}
    style={{ position: 'absolute', inset, width: '100%', opacity: 0, cursor: 'pointer', margin: 0 }} />
);
export const Card = { borderRadius: 22, background: '#1f1b18' };
export const btnPrimary = { height: 40, padding: '0 18px', borderRadius: 20, border: 0, background: AMBER, color: '#14110f', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
// Shown on a device screen when every device of that kind is hidden (Settings → ניהול התקנים, eye button).
export const NoneShown = ({ what }) => (
  <div style={{ gridColumn: '1 / -1', alignSelf: 'center', justifySelf: 'center', textAlign: 'center', color: '#a89c8f', fontSize: 16, lineHeight: 1.7, padding: 40 }}>
    אין {what} מוצגים.<br />מציגים אותם בהגדרות → ניהול התקנים (כפתור העין ליד כל התקן).
  </div>
);
