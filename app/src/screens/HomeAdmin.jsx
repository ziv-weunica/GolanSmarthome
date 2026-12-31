import React, { useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { Switch, btnPrimary, chip } from '../ui.jsx';
import { DAYS, DAY_NAMES, describeDays } from '../quotes.js';
import { deletePhoto, fetchList, getKey, normUrl, setKey, thumbUrl } from '../photos.js';

// Settings → מסך הבית: the home photo slideshow (own on/off, apart from the screensaver) and the
// lines under the greeting, each for chosen weekdays or every day.
const card = { borderRadius: 22, background: '#1f1b18', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 };
const inp = { flex: 1, minWidth: 0, height: 40, borderRadius: 12, border: '1px solid rgba(255,240,225,.12)', background: '#2a2420', color: '#f4ede4', padding: '0 12px', font: 'inherit', fontSize: 15, direction: 'rtl' };

// Family photos server: address + tablet key (both printed by server/photos/install.sh), then the photos, with delete.
function Cloud() {
  const { s, A, cloud } = useHome();
  const url = s.photos?.url || '';
  const [key, setK] = useState(getKey());
  const [form, setForm] = useState({ url: url.replace('https://', ''), key: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(''); // photo waiting for a second tap to delete
  const connect = async () => {
    const u = normUrl(form.url), k = form.key.trim();
    if (!u) { setMsg('הכתובת לא תקינה'); return; }
    if (!k) { setMsg('חסר מפתח'); return; }
    setBusy(true); setMsg('');
    const r = await fetchList(u, k);
    setBusy(false);
    if (!r.ok) { setMsg(r.error); return; }
    setKey(k); setK(k); A.set({ photos: { source: 'cloud', url: u, at: Date.now() } });
  };
  const del = async (id) => {
    if (ask !== id) { setAsk(id); return; }
    setAsk(''); const r = await deletePhoto(url, key, id);
    setMsg(r.ok ? '' : r.error); A.refreshPhotos();
  };
  if (!url || !key) return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <input dir="ltr" aria-label="כתובת השרת" placeholder="photos.example.com" autoCapitalize="none" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} style={{ ...inp, flex: 'none', direction: 'ltr' }} />
      <input dir="ltr" aria-label="מפתח הטאבלט" type="password" placeholder="מפתח הטאבלט" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} style={{ ...inp, flex: 'none', direction: 'ltr' }} />
      <button onClick={connect} disabled={busy} style={btnPrimary}>{busy ? 'מתחבר…' : 'התחבר'}</button>
      <span style={{ fontSize: 13, color: msg ? '#f08a83' : '#a89c8f' }}>{msg || 'עד החיבור מוצגות התמונות המובנות.'}</span>
    </div>);
  const err = msg || cloud.err;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: err ? '#f08a83' : '#7fc49a' }}>
        <span style={{ flex: 1 }}>{err || (cloud.all.length ? `${cloud.photos.length} מוכנות להצגה מתוך ${cloud.all.length}` : 'מחובר. עוד אין תמונות, אז מוצגות המובנות')}</span>
        <button onClick={() => { setKey(''); setK(''); A.set({ photos: { source: 'cloud', url: '', at: Date.now() } }); }} style={{ height: 30, padding: '0 12px', borderRadius: 15, border: '1px solid rgba(255,240,225,.14)', background: 'transparent', color: '#d9cfc4', fontSize: 13, cursor: 'pointer' }}>נתק</button>
      </div>
      <div style={{ overflow: 'auto', minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
        {cloud.all.map((p) => (
          <div key={p.id} style={{ position: 'relative', aspectRatio: '1', borderRadius: 10, overflow: 'hidden', background: '#2a2420' }}>
            <img src={thumbUrl(url, p.id)} alt={p.by ? `תמונה של ${p.by}` : ''} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <button onClick={() => del(p.id)} title="מחיקה" style={{ position: 'absolute', top: 4, left: 4, height: 28, minWidth: 28, padding: '0 8px', borderRadius: 14, border: 0, background: ask === p.id ? '#e5534b' : 'rgba(0,0,0,.6)', color: '#fff', fontSize: 13, cursor: 'pointer' }}>{ask === p.id ? 'למחוק?' : '×'}</button>
          </div>))}
      </div>
    </div>);
}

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
      <div style={{ ...card, alignSelf: 'start', maxHeight: '100%', boxSizing: 'border-box' }}>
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
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 14, color: '#a89c8f', marginLeft: 4 }}>מקור</span>
          {[['local', 'מובנות'], ['cloud', 'שירות הענן']].map(([v, label]) => <button key={v} onClick={() => A.set({ photos: { ...s.photos, source: v } })} style={pick((s.photos?.source || 'local') === v)}>{label}</button>)}
        </div>
        {s.photos?.source === 'cloud' ? <Cloud />
          : <span style={{ fontSize: 13, color: '#a89c8f', lineHeight: 1.6 }}>התמונות הן אלה שנבחרו לשומר המסך (הגדרות ← כללי). ההפעלה כאן לא תלויה בשומר המסך.</span>}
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
