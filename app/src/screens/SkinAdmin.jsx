import React, { useRef, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { btnPrimary } from '../ui.jsx';
import { pictureSrc } from '../house/HouseModel.jsx';
import { modelLight, modelShade } from '../house/rules.js';

// Settings → עיצוב: the look of all screens but Settings. "הבית" needs the model file: from the family's server, or
// chosen on the tablet.
const card = { borderRadius: 22, background: '#1f1b18', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 14 };
const ghost = { ...btnPrimary, background: '#2a2420', color: '#f4ede4' };
const pick = { height: 42, minWidth: 220, borderRadius: 12, border: '1px solid rgba(255,240,225,.12)', background: '#2a2420', color: '#f4ede4', padding: '0 12px', font: 'inherit', fontSize: 15 };
const Classic = () => (
  <span style={{ position: 'absolute', inset: 0, background: '#14110f', display: 'grid', gridTemplateColumns: '1.45fr 1fr 16px', gridTemplateRows: '1fr 34px', gap: 8, padding: 12, direction: 'ltr' }}>
    <span style={{ gridColumn: 2, gridRow: 1, borderRadius: 8, background: 'linear-gradient(180deg,#6d4f38,#1f1b18)', order: 1 }} /><span style={{ gridColumn: 1, gridRow: 1, borderRadius: 8, background: '#1f1b18' }} />
    <span style={{ gridColumn: '1 / 3', gridRow: 2, borderRadius: 8, background: '#1f1b18' }} /><span style={{ gridColumn: 3, gridRow: '1 / 3', borderRadius: 8, background: 'rgba(240,160,75,.35)' }} />
  </span>);
const Mono = () => (
  <span style={{ position: 'absolute', inset: 0, background: '#0c0c0c', display: 'grid', gridTemplateColumns: '1fr 80px', direction: 'ltr' }}>
    <img src={`${import.meta.env.BASE_URL}assets/family-canal.jpeg`} alt="" style={{ width: '100%', height: '100%', minHeight: 0, objectFit: 'cover', filter: 'grayscale(1) contrast(1.12)' }} />
    <span style={{ padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: 9 }}><b style={{ fontFamily: 'Heebo,Rubik,sans-serif', fontWeight: 900, fontSize: 25, lineHeight: 1, letterSpacing: '-.05em', color: '#fff' }}>14:26</b>
      {[0, 1, 2, 3].map((i) => <span key={i} style={{ height: 14, background: i === 1 ? '#ff4a2e' : 'none', borderTop: '1px solid #3c3c3c' }} />)}</span>
  </span>);
const Pane = () => (
  <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(200deg,#8a6636,#33211d 70%,#5a4552)', direction: 'ltr' }}>
    <img src={`${import.meta.env.BASE_URL}assets/family-sunset.jpeg`} alt="" style={{ position: 'absolute', right: 0, top: 0, width: '70%', height: '84%', objectFit: 'cover', objectPosition: '50% 35%', maskImage: 'linear-gradient(to right,transparent,#000 36%),linear-gradient(to top,transparent,#000 28%)', WebkitMaskImage: 'linear-gradient(to right,transparent,#000 36%),linear-gradient(to top,transparent,#000 28%)', maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }} />
    <span style={{ position: 'absolute', left: 12, top: 10, fontFamily: 'Heebo,Rubik,sans-serif', fontWeight: 200, fontSize: 30, lineHeight: 1, color: '#fff' }}>14:26</span>
    <span style={{ position: 'absolute', left: 12, top: 52, width: 70, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>{[0, 1, 2, 3].map((i) => <span key={i} style={{ height: 16, borderRadius: 5, background: i === 1 ? '#fff' : 'rgba(255,255,255,.2)' }} />)}</span>
    <span style={{ position: 'absolute', left: '25%', right: '25%', bottom: 8, height: 14, borderRadius: 7, background: 'rgba(255,255,255,.24)' }} />
  </span>);

export default function SkinAdmin() {
  const { s, A, house } = useHome();
  const file = useRef(null);
  const [msg, setMsg] = useState('');
  const on = s.skin === 'house';
  const load = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { setMsg('הקובץ גדול מדי'); return; }
    const r = await f.text().then(A.houseFromFile, () => ({ ok: false, error: 'לא הצלחנו לקרוא את הקובץ' }));
    setMsg(r.ok ? '' : r.error);
  };
  const skin = (id, name, desc, preview) => { const sel = (s.skin || 'classic') === id; return (
    <button key={id} aria-pressed={sel} onClick={() => A.set({ skin: id })} style={{ ...card, padding: 14, border: `2px solid ${sel ? AMBER : 'transparent'}`, textAlign: 'right', cursor: 'pointer' }}>
      <span style={{ position: 'relative', width: '100%', aspectRatio: '1.6', borderRadius: 12, overflow: 'hidden', background: '#05070c' }}>{preview}</span>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><span style={{ fontSize: 18, fontWeight: 500 }}>{name}</span>{sel && <span style={{ fontSize: 14, color: AMBER }}>נבחר</span>}</span>
      <span style={{ fontSize: 14, color: '#a89c8f', whiteSpace: 'normal', lineHeight: 1.5 }}>{desc}</span>
    </button>); };
  const choose = (key, rows, now) => {
    const seen = rows.filter((r) => !r.hidden), id = s.house?.[key];
    return (
      <select value={seen.some((r) => r.id === id) ? id : ''} onChange={(e) => A.set({ house: { ...s.house, [key]: e.target.value === '' ? null : Number(e.target.value) } })} style={pick}>
        <option value="">{now ? `אוטומטי: ${now.name}` : 'אוטומטי: לא נמצא'}</option>
        {seen.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>);
  };
  const state = house.pack ? ['הדגם מוכן בטאבלט', '#7fc49a'] : house.busy ? ['מוריד את הדגם…', '#a89c8f'] : [house.err || 'טוען…', house.err ? '#f08a83' : '#a89c8f'];
  return (
    <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'grid', gridTemplateColumns: '1fr 1.1fr', gap: 18, alignContent: 'start', alignItems: 'start' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {skin('classic', 'קלאסי', 'המראה הרגיל, עם התמונות המשפחתיות.', <Classic />)}
        {skin('house', 'הבית', 'הדגם של הבית שלנו, עם תאורת המרפסת והתריס בזמן אמת.', house.pack
          ? <img src={pictureSrc(house.pack, 'nbase')} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffc98a' }}><svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg></span>)}
        {skin('mono', 'שחור לבן', 'שעון ענק, התמונות המשפחתיות בשחור לבן, ואדום אחד.', <Mono />)}
        {skin('window', 'חלון', 'התמונה המשפחתית נמסה לתוך הצבעים שלה, והתפריט למטה.', <Pane />)}
        <span style={{ gridColumn: '1 / -1', fontSize: 14, color: '#a89c8f', lineHeight: 1.6 }}>העיצוב חל על כל המסכים חוץ מההגדרות. רק המראה משתנה, לא מה שהמערכת עושה.</span>
      </div>
      {on && <div style={card}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>הדגם של הבית</h3>
        <span role="status" style={{ fontSize: 15, color: msg ? '#f08a83' : state[1], lineHeight: 1.5 }}>{msg || state[0]}{!house.pack && !house.busy && !msg && house.err ? '. עד אז מוצג העיצוב הקלאסי.' : ''}</span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={() => { setMsg(''); A.refreshHouse(); }} style={ghost}>בדוק בשרת</button>
          <button onClick={() => file.current?.click()} style={house.pack ? ghost : btnPrimary}>טען מקובץ</button>
          <input ref={file} type="file" accept=".json,application/json" onChange={load} style={{ display: 'none' }} />
        </div>
        <div style={{ height: 1, background: 'rgba(255,240,225,.08)' }} />
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, fontSize: 15 }}>תאורת האווירה בדגם{choose('light', s.lights, modelLight({ ...s, house: null }))}</label>
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, fontSize: 15 }}>התריס בדגם{choose('shade', s.shades, modelShade({ ...s, house: null }))}</label>
        <span style={{ fontSize: 13, color: '#a89c8f', lineHeight: 1.6 }}>אלה הרכיבים שנדלקים וזזים בתוך הדגם ונשלטים ממסך הבית. נגיעה במרפסת או בתריס שבדגם מפעילה אותם. ברשימה מופיעים רק התקנים שמוצגים במסכים.</span>
      </div>}
    </div>
  );
}
