import React, { useEffect, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { Switch, btnPrimary, chip, mono } from '../ui.jsx';
import { DAYS, DAY_NAMES } from '../quotes.js';
import { CITIES, OFFSETS, SHADE_ACTIONS, WHEN, actionText, dayText, hhmm, nextRun, sunTimes, whenText } from '../schedule.js';

// Settings → תזמונים: automatic runs of a scene (or all shades open / closed) at a set time,
// at sunrise or at sunset, on chosen weekdays. Each rule has its own on/off switch.
const card = { borderRadius: 22, background: '#1f1b18', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 };
const pickSt = { height: 36, borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: '#1f1b18', color: '#f4ede4', padding: '0 8px', font: 'inherit', fontSize: 14, direction: 'rtl' };
const Select = ({ value, onChange, options, style }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} style={{ ...pickSt, ...style }}>
    {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
  </select>
);
const offText = (m) => (m === 0 ? 'בדיוק' : `${Math.abs(m)} דק׳ ${m < 0 ? 'לפני' : 'אחרי'}`);
const nextText = (t, now) => {
  if (!t) return '';
  const days = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  return `הפעלה הבאה: ${days === 0 ? 'היום' : days === 1 ? 'מחר' : `יום ${DAY_NAMES[t.getDay()]}`} ${hhmm(t)}`;
};

export default function ScheduleAdmin() {
  const { s, A } = useHome();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  const rules = s.schedules || [];
  const setRules = (r) => A.set({ schedules: r });
  const upd = (id, p) => setRules(rules.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const toggleDay = (r, d) => upd(r.id, { days: r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d].sort() });
  const add = () => setRules([...rules, { id: `r${Date.now()}`, on: true, action: s.scenes?.[0] ? `scene:${s.scenes[0].id}` : 'shades:0', when: 'time', time: '08:00', offset: 0, days: [] }]);
  const pick = (on) => { const c = chip(on); return { height: 30, minWidth: 34, padding: '0 8px', borderRadius: 15, border: `1px solid ${c.border}`, background: c.bg, color: c.color, fontSize: 13, cursor: 'pointer' }; };
  const actions = [...SHADE_ACTIONS, ...(s.scenes || []).map((x) => [`scene:${x.id}`, `תרחיש: ${x.name}`])];
  const [, cname, lat, lon] = CITIES.find((c) => c[0] === s.city) || CITIES[0];
  const sun = sunTimes(now, lat, lon);
  const runs = s.schedRuns || {};
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 18, minHeight: 0 }}>
      <div style={{ ...card, alignSelf: 'start' }}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>זריחה ושקיעה</h3>
        <span style={{ fontSize: 13, color: '#a89c8f', lineHeight: 1.6 }}>השעות ומזג האוויר הם לפי העיר. בחרו את העיר הקרובה לבית.</span>
        <Select value={s.city || CITIES[0][0]} onChange={(v) => A.set({ city: v })} options={CITIES.map(([id, name]) => [id, name])} style={{ background: '#2a2420', height: 40, fontSize: 15 }} />
        {sun && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {[['זריחה היום', sun.sunrise], ['שקיעה היום', sun.sunset]].map(([label, t]) => (
            <div key={label} style={{ borderRadius: 14, background: '#2a2420', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontFamily: mono, fontSize: 26, color: AMBER, direction: 'ltr', textAlign: 'right' }}>{hhmm(t)}</span><span style={{ fontSize: 13, color: '#a89c8f' }}>{label} · {cname}</span>
            </div>))}
        </div>}
        <span style={{ fontSize: 13, color: '#a89c8f', lineHeight: 1.6 }}>התזמונים פועלים כשהאפליקציה פתוחה בטאבלט. תזמון שהגיע בזמן שהאפליקציה הייתה סגורה לא יופעל אחר כך.</span>
      </div>

      <div style={card}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>תזמונים אוטומטיים</h3>
            <span style={{ fontSize: 13, color: '#a89c8f' }}>{rules.filter((r) => r.on).length} פעילים מתוך {rules.length}</span>
          </div>
          <button onClick={add} style={{ ...btnPrimary, height: 36, borderRadius: 18 }}>+ תזמון</button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {!rules.length && <span style={{ fontSize: 14, color: '#a89c8f', padding: '20px 0' }}>אין תזמונים: שום דבר לא יופעל לבד.</span>}
          {rules.map((r) => {
            const nx = nextRun(r, now, s.city);
            return (
              <div key={r.id} style={{ borderRadius: 16, background: '#2a2420', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10, opacity: r.on ? 1 : 0.6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <Switch on={r.on} onClick={() => upd(r.id, { on: !r.on })} />
                  <Select value={r.action} onChange={(v) => upd(r.id, { action: v })} style={{ flex: 1, minWidth: 180 }}
                    options={actions.some(([v]) => v === r.action) ? actions : [...actions, [r.action, actionText(r.action, s.scenes)]]} />
                  <Select value={r.when} onChange={(v) => upd(r.id, { when: v })} options={WHEN} style={{ width: 110 }} />
                  {r.when === 'time'
                    ? <input type="time" value={r.time} onChange={(e) => e.target.value && upd(r.id, { time: e.target.value })} style={{ ...pickSt, width: 110, direction: 'ltr', fontFamily: mono }} />
                    : <Select value={String(r.offset || 0)} onChange={(v) => upd(r.id, { offset: +v })} options={OFFSETS.map((m) => [String(m), offText(m)])} style={{ width: 130 }} />}
                  <button onClick={() => setRules(rules.filter((x) => x.id !== r.id))} title="מחק" style={{ width: 36, height: 36, borderRadius: 10, border: '1px solid rgba(240,138,131,.35)', background: 'transparent', color: '#f08a83', fontSize: 18, cursor: 'pointer' }}>×</button>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button onClick={() => upd(r.id, { days: [] })} style={pick(!r.days.length)}>כל יום</button>
                  {DAYS.map((d, i) => <button key={i} title={DAY_NAMES[i]} onClick={() => toggleDay(r, i)} style={pick(r.days.includes(i))}>{d}</button>)}
                  <span style={{ marginRight: 'auto', fontSize: 12, color: r.on ? AMBER : '#8d8177', textAlign: 'left' }}>
                    {r.on ? `${dayText(r.days)} · ${whenText(r, nx || now, s.city)}${nx ? ' · ' + nextText(nx, now) : ''}` : 'כבוי'}
                    {runs[r.id] ? ` · הופעל לאחרונה ${new Date(runs[r.id]).toLocaleString('he-IL', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}` : ''}
                  </span>
                </div>
              </div>);
          })}
        </div>
      </div>
    </div>
  );
}
