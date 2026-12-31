import React from 'react';
import { useHome } from '../store.jsx';
import { isDay } from '../schedule.js';
import { Range } from '../ui.jsx';
import HouseModel from './HouseModel.jsx';
import { glowOf, modelLight, modelShade } from './rules.js';

export const Icon = ({ d, size = 24, w = 1.4 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}><path d={d} /></svg>;
export const LAMPS = 'M3 5c5 6 13 6 18 0 M7 8.3v3 M12 9.6v3 M17 8.3v3 M7 11.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z M12 12.8a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z M17 11.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z';
export const openText = (pos) => (pos === 100 ? 'פתוח' : pos === 0 ? 'סגור' : 'פתוח חלקית');

// A wide bar that is dragged; its text turns dark where the fill passes under it.
export function Bar({ value, min = 0, step = 1, label, left, right, on = true, onChange, height = 44 }) {
  const row = { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 14px', fontSize: 16, fontWeight: 500, pointerEvents: 'none' };
  return (
    <div style={{ position: 'relative', height, borderRadius: 14, background: 'var(--raised)', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: '0 0 0 auto', width: value + '%', background: on ? 'var(--fill,var(--amber))' : 'var(--off)' }} />
      <span style={row}><span>{right}</span><span>{left}</span></span>
      {on && <span aria-hidden style={{ ...row, color: 'var(--on-fill,var(--on-amber))', clipPath: `inset(0 0 0 ${100 - value}%)` }}><span>{right}</span><span>{left}</span></span>}
      <Range label={label} min={min} step={step} value={value} onChange={onChange} inset="0" />
    </div>
  );
}
export const Btn = ({ onClick, children, title }) => <button onClick={onClick} title={title} style={{ flex: 1, height: 44, borderRadius: 14, border: 0, background: 'var(--raised)', fontSize: 16, cursor: 'pointer' }}>{children}</button>;

// The model with the real balcony light and shutter; a tap on them works them.
export function LiveModel({ now, style }) {
  const { s, A, house } = useHome();
  const l = modelLight(s), x = modelShade(s);
  return <HouseModel pack={house.pack} day={isDay(now, s.city)} light={glowOf(l)} open={x ? x.pos : 100} style={style}
    onLight={l && (() => A.setLight(l.id, { on: !l.on }))} onShade={x && (() => A.setShade(x.id, x.pos > 50 ? 0 : 100))} />;
}
