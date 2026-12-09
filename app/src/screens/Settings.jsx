import React, { useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER, MEMBERS, PHOTOS, PREFS, ROOMS } from '../data.js';
import { Switch, Tabs, btnPrimary, mono } from '../ui.jsx';
import { validIp } from '../shelly.js';

const inp = { flex: 1, minWidth: 0, height: 38, borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: '#2a2420', color: '#f4ede4', padding: '0 12px', font: 'inherit', fontSize: 15, direction: 'rtl' };
const ltr = { ...inp, direction: 'ltr', fontFamily: mono, fontSize: 13 };
const ghost = { height: 38, flex: 'none', borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: 'transparent', cursor: 'pointer' };
const STATUS = { web: ['לא זמין באתר', '#8d8177'], none: ['לא מוגדר', '#8d8177'], ok: ['הכל מחובר', '#7fc49a'], partial: ['חלק לא זמינים', '#f0a04b'], offline: ['לא זמין', '#e5534b'] };

function General({ openSaver }) {
  const { s, A, status } = useHome();
  const [st, col] = STATUS[status] || STATUS.none;
  const rows = [...s.lights, ...s.shades];
  const set = rows.filter((x) => validIp(x.ip)), online = set.filter((x) => x.online).length;
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 18 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minHeight: 0 }}>
        <div style={{ borderRadius: 22, background: '#1f1b18', overflow: 'hidden', display: 'grid', gridTemplateColumns: '200px 1fr' }}>
          <img src={`${import.meta.env.BASE_URL}assets/family-table.jpeg`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '60% 30%' }} />
          <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>בני הבית</h3><span style={{ fontSize: 13, color: '#a89c8f' }}>5 משתמשים · 2 מנהלים</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {MEMBERS.map((m, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ width: 34, height: 34, borderRadius: '50%', background: '#2a2420', border: '1px solid rgba(240,160,75,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Frank Ruhl Libre',serif", fontSize: 16, color: AMBER }}>{m.i}</span>
                  <span style={{ flex: 1, fontSize: 15 }}>{m.name}</span><span style={{ fontSize: 13, color: '#a89c8f' }}>{m.role}</span>
                </div>))}
            </div>
          </div>
        </div>
        <div style={{ flex: 1, borderRadius: 22, background: '#1f1b18', padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>שומר מסך</h3><span style={{ fontSize: 13, color: '#a89c8f' }}>תמונות משפחתיות כשהטאבלט במנוחה</span></div>
            <button onClick={openSaver} style={btnPrimary}>הצג עכשיו</button>
          </div>
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 10 }}>
            {PHOTOS.map((p) => { const on = s.saver.includes(p.id); return (
              <button key={p.id} onClick={() => A.set({ saver: on ? s.saver.filter((y) => y !== p.id) : [...s.saver, p.id] })} style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', padding: 0, border: `2px solid ${on ? AMBER : 'transparent'}`, opacity: on ? 1 : 0.45, cursor: 'pointer', background: '#2a2420', transition: 'all .2s' }}>
                <span style={{ position: 'absolute', inset: 0, backgroundImage: `url(${p.src})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
                <span style={{ position: 'absolute', top: 6, left: 6, width: 20, height: 20, borderRadius: '50%', background: on ? AMBER : 'rgba(0,0,0,.35)', border: '1.5px solid #fff' }} />
              </button>); })}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minHeight: 0 }}>
        <div style={{ borderRadius: 22, background: '#1f1b18', padding: '0 22px' }}>
          {PREFS.map((p) => (
            <div key={p.k} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '11px 0', borderBottom: '1px solid rgba(255,240,225,.07)' }}>
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 16 }}>{p.name}</span><span style={{ fontSize: 13, color: '#a89c8f' }}>{p.desc}</span></span>
              <Switch on={s.prefs[p.k]} onClick={() => A.set({ prefs: { ...s.prefs, [p.k]: !s.prefs[p.k] } })} />
            </div>))}
        </div>
        <div style={{ flex: 1, borderRadius: 22, background: '#1f1b18', padding: '16px 22px', display: 'flex', flexDirection: 'column', gap: 10, overflow: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>רשת</h3>
            <span style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: col }} />{st}</span>
          </div>
          {status === 'web'
            ? <span style={{ fontSize: 14, color: '#d9cfc4', lineHeight: 1.6 }}>שליטה זמינה רק באפליקציה. האתר לא יכול לפנות לרכיבי Shelly ברשת הביתית.</span>
            : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
              {[['מחוברים', online, '#7fc49a'], ['לא זמינים', set.length - online, '#e5534b'], ['לא מוגדרים', rows.length - set.length, '#8d8177']].map(([label, n, c]) => (
                <div key={label} style={{ borderRadius: 14, background: '#2a2420', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontFamily: mono, fontSize: 26, color: c }}>{n}</span><span style={{ fontSize: 13, color: '#a89c8f' }}>{label}</span>
                </div>))}
            </div>}
          <span style={{ fontSize: 13, color: '#a89c8f', lineHeight: 1.6 }}>התאורה והתריסים מחוברים ישירות לרכיבי Shelly ברשת (רשת {s.net?.prefix || '10.100.102'}.x). מגדירים אותם ב"ניהול התקנים".</span>
        </div>
      </div>
    </div>
  );
}

function List({ title, items, onAdd, render }) {
  return (
    <div style={{ borderRadius: 22, background: '#1f1b18', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>{title}</h3><button onClick={onAdd} style={{ ...btnPrimary, height: 36, padding: '0 14px', borderRadius: 18 }}>+ הוסף</button></div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>{items.map(render)}</div>
    </div>
  );
}

function Devices() {
  const { s, A } = useHome();
  const row = (kind, key, d, extra) => (
    <div key={d.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input value={d.name} onChange={(e) => A.device(kind, d.id, { name: e.target.value })} style={inp} />
        {extra}
        <button title="מחק" onClick={() => A.list(key, s[key].filter((y) => y.id !== d.id))} style={{ ...ghost, width: 38, color: '#e5534b', fontSize: 18 }}>×</button>
      </div>
    </div>
  );
  const R = ROOMS.slice(1);
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1.6fr 1fr 1fr', gap: 16 }}>
      <List title="תאורה" items={s.lights} onAdd={() => A.list('lights', [...s.lights, { id: Date.now(), room: 'סלון', name: 'תאורה חדשה', on: false, level: 50, ip: '', ch: 0, kind: 'light', online: false }])}
        render={(d) => row('light', 'lights', d, <button onClick={() => A.device('light', d.id, { room: R[(R.indexOf(d.room) + 1) % R.length] })} style={{ ...ghost, width: 118, fontSize: 13, color: '#d9cfc4' }}>{d.room}</button>)} />
      <List title="תריסים" items={s.shades} onAdd={() => A.list('shades', [...s.shades, { id: Date.now(), room: 'תריס חשמלי', name: 'תריס חדש', pos: 0, ip: '', ch: 0, online: false }])} render={(d) => row('shade', 'shades', d)} />
      <List title="מצלמות" items={s.cams} onAdd={() => A.list('cams', [...s.cams, { id: Date.now(), name: 'מצלמה חדשה', src: `${import.meta.env.BASE_URL}assets/family-canal.jpeg`, size: 'auto 380%', pos: '100% 0%', snapshot: '', app: 'com.smartaddx.vicohome' }])} render={(d) => row('cam', 'cams', d)} />
    </div>
  );
}

export default function Settings({ openSaver }) {
  const [tab, setTab] = useState('general');
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Tabs tabs={[['general', 'כללי'], ['devices', 'ניהול התקנים']]} value={tab} onChange={setTab} />
      {tab === 'general' ? <General openSaver={openSaver} /> : <Devices />}
    </div>
  );
}
