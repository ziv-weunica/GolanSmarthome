import React from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { Switch, btnPrimary, chip } from '../ui.jsx';
import { DAYS, DAY_NAMES, describeDays } from '../quotes.js';

// Settings → מסך הבית: the home photo slideshow (own on/off, apart from the screensaver) and the
// lines under the greeting, each for chosen weekdays or every day.
const card = { borderRadius: 22, background: '#1f1b18', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 };
const inp = { flex: 1, minWidth: 0, height: 40, borderRadius: 12, border: '1px solid rgba(255,240,225,.12)', background: '#2a2420', color: '#f4ede4', padding: '0 12px', font: 'inherit', fontSize: 15, direction: 'rtl' };

export default function HomeAdmin() {
  const { s, A } = useHome();
  const prefs = s.prefs || {};
  const slidesOn = prefs.heroSlides !== false;
  const every = Number(prefs.heroEvery) || 1;
  const quotes = s.quotes || [];
  const setQuotes = (q) => A.set({ quotes: q });
  const upd = (id, p) => setQuotes(quotes.map((q) => (q.id === id ? { ...q, ...p } : q)));
  const toggleDay = (q, d) => upd(q.id, { days: q.days.includes(d) ? q.days.filter((x) => x !== d) : [...q.days, d].sort() });
  const add = () => setQuotes([...quotes, { id: `q${Date.now()}`, text: '', days: [] }]);
  const pick = (on) => { const c = chip(on); return { height: 30, minWidth: 34, padding: '0 8px', borderRadius: 15, border: `1px solid ${c.border}`, background: c.bg, color: c.color, fontSize: 13, cursor: 'pointer' }; };
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 18, minHeight: 0 }}>
      <div style={{ ...card, alignSelf: 'start' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>תמונות מתחלפות</h3>
            <span style={{ fontSize: 13, color: '#a89c8f' }}>{slidesOn ? `תמונה חדשה כל ${every === 1 ? 'דקה' : `${every} דקות`}` : 'כבוי: תמונה קבועה'}</span>
          </div>
          <Switch on={slidesOn} onClick={() => A.set({ prefs: { ...prefs, heroSlides: !slidesOn } })} />
        </div>
        {slidesOn && <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 14, color: '#a89c8f', marginLeft: 4 }}>החלפה כל</span>
          {[1, 2, 5, 10, 30].map((m) => <button key={m} onClick={() => A.set({ prefs: { ...prefs, heroEvery: m } })} style={pick(every === m)}>{m} דק׳</button>)}
        </div>}
        <span style={{ fontSize: 13, color: '#a89c8f', lineHeight: 1.6 }}>התמונות הן אלה שנבחרו לשומר המסך (הגדרות ← כללי). ההפעלה כאן לא תלויה בשומר המסך.</span>
      </div>

      <div style={card}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>משפטים מתחת לברכה</h3>
            <span style={{ fontSize: 13, color: '#a89c8f' }}>משפט ליום מסוים מוצג באותו יום; אחרת מתחלפים המשפטים של "כל יום"</span>
          </div>
          <button onClick={add} style={{ ...btnPrimary, height: 36, borderRadius: 18 }}>+ משפט</button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {!quotes.length && <span style={{ fontSize: 14, color: '#a89c8f', padding: '20px 0' }}>אין משפטים: מתחת לברכה לא יוצג כלום.</span>}
          {quotes.map((q) => (
            <div key={q.id} style={{ borderRadius: 16, background: '#2a2420', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 10 }}>
                <input value={q.text} maxLength={140} placeholder="לדוגמה: מזל טוב לנועה! 🎉" onChange={(e) => upd(q.id, { text: e.target.value })} style={{ ...inp, background: '#1f1b18' }} />
                <button onClick={() => setQuotes(quotes.filter((x) => x.id !== q.id))} title="מחק" style={{ width: 40, height: 40, borderRadius: 12, border: '1px solid rgba(240,138,131,.35)', background: 'transparent', color: '#f08a83', fontSize: 18, cursor: 'pointer' }}>×</button>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <button onClick={() => upd(q.id, { days: [] })} style={pick(!q.days.length)}>כל יום</button>
                {DAYS.map((d, i) => <button key={i} title={DAY_NAMES[i]} onClick={() => toggleDay(q, i)} style={pick(q.days.includes(i))}>{d}</button>)}
                <span style={{ marginRight: 'auto', fontSize: 12, color: q.days.length ? AMBER : '#8d8177' }}>{describeDays(q.days)}</span>
              </div>
            </div>))}
        </div>
      </div>
    </div>
  );
}
