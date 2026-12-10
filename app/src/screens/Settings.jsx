import React, { useRef, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER, MEMBERS, PHOTOS, PREFS, ROOMS } from '../data.js';
import { Switch, Tabs, btnPrimary, chip, mono } from '../ui.jsx';
import { channelsOf, get, probe, statusUrl, validIp } from '../shelly.js';
import { canLan } from '../kiosk.js';
import Scan from './Scan.jsx';
import { FILE, loadChannels, readChannels, saveFileChannels } from '../tv.js';

const inp = { flex: 1, minWidth: 0, height: 38, borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: '#2a2420', color: '#f4ede4', padding: '0 12px', font: 'inherit', fontSize: 15, direction: 'rtl' };
const ltr = { ...inp, direction: 'ltr', fontFamily: mono, fontSize: 13 };
const ghost = { height: 38, flex: 'none', borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: 'transparent', cursor: 'pointer' };
const STATUS = { web: ['לא זמין באתר', '#8d8177'], none: ['לא מוגדר', '#8d8177'], ok: ['הכל מחובר', '#7fc49a'], partial: ['חלק לא זמינים', '#f0a04b'], offline: ['לא זמין', '#e5534b'] };

// Media → טלוויזיה shows the channels of an M3U playlist: its link is set here.
function TvSource() {
  const { s, A } = useHome();
  const isFile = (s.tvM3u || '').startsWith(FILE);
  const [url, setUrl] = useState(isFile ? '' : s.tvM3u || '');
  const [st, setSt] = useState(() => { const c = readChannels(s.tvM3u); return c ? { n: c.list.length, msg: '' } : { n: 0, msg: '' }; });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const load = async () => {
    const src = url.trim();
    if (!src && isFile) return; // keep the file until another source is chosen
    A.set({ tvM3u: src });
    if (!src) { setSt({ n: 0, msg: '' }); return; }
    setBusy(true);
    const r = await loadChannels(src, { force: true });
    setBusy(false); setSt({ n: r.list.length, msg: r.error });
  };
  // A playlist or a plain text file (one channel per line: name, link) chosen on the tablet.
  const pick = (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { setSt({ n: 0, msg: 'הקובץ גדול מדי (עד 5MB).' }); return; }
    setBusy(true);
    f.text().then((text) => {
      const r = saveFileChannels(f.name, text);
      if (r.src) { A.set({ tvM3u: r.src }); setUrl(''); }
      setSt({ n: r.list.length, msg: r.error });
    }, () => setSt({ n: 0, msg: 'לא הצלחנו לקרוא את הקובץ.' })).finally(() => setBusy(false));
  };
  const sub = busy ? 'טוען…' : st.msg ? st.msg
    : isFile ? `מקובץ ${s.tvM3u.slice(FILE.length)} · ${st.n} ערוצים`
    : s.tvM3u ? `${st.n} ערוצים נטענו` : 'קישור לרשימת M3U, או קובץ (M3U או טקסט: שם, קישור בכל שורה)';
  return (
    <div style={{ borderRadius: 22, background: '#1f1b18', padding: '16px 22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><h3 style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>טלוויזיה</h3><span style={{ fontSize: 13, color: st.msg && !busy ? '#f3b1ab' : '#a89c8f' }}>{sub}</span></div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') load(); }} placeholder="https://…/channels.m3u" style={ltr} />
        <button onClick={load} disabled={busy || (!url.trim() && isFile)} style={{ ...btnPrimary, height: 38, flex: 'none', opacity: busy || (!url.trim() && isFile) ? 0.6 : 1 }}>{s.tvM3u && url.trim() === s.tvM3u ? 'רענן' : 'שמור וטען'}</button>
        <button onClick={() => fileRef.current?.click()} disabled={busy} style={{ ...ghost, padding: '0 14px', color: '#f4ede4', fontSize: 14 }}>מקובץ…</button>
        <input ref={fileRef} type="file" accept=".m3u,.m3u8,.txt,text/plain,audio/x-mpegurl,application/vnd.apple.mpegurl,application/x-mpegurl" onChange={pick} style={{ display: 'none' }} />
      </div>
    </div>);
}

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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>שומר מסך</h3><span style={{ fontSize: 13, color: '#a89c8f' }}>{s.prefs.saverAuto ? `נפתח לבד אחרי ${s.prefs.saverDelay || 2} דקות ללא מגע` : 'כבוי: לא נפתח לבד'}</span></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Switch on={!!s.prefs.saverAuto} onClick={() => A.set({ prefs: { ...s.prefs, saverAuto: !s.prefs.saverAuto } })} />
              <button onClick={openSaver} style={btnPrimary}>הצג עכשיו</button>
            </div>
          </div>
          {s.prefs.saverAuto && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, color: '#a89c8f', marginLeft: 4 }}>אחרי</span>
              {[1, 2, 5, 10, 30].map((m) => { const on = (s.prefs.saverDelay || 2) === m; const c = chip(on); return (
                <button key={m} onClick={() => A.set({ prefs: { ...s.prefs, saverDelay: m } })} style={{ height: 32, padding: '0 12px', borderRadius: 16, border: `1px solid ${c.border}`, background: c.bg, color: c.color, fontSize: 13, cursor: 'pointer' }}>{m} דק׳</button>); })}
            </div>)}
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
        <TvSource />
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

const dot = (d) => (!validIp(d.ip) ? ['לא מוגדר', '#8d8177'] : !d.online ? ['לא זמין', '#e5534b'] : d.missing ? ['ערוץ לא נמצא', '#f0a04b'] : ['מחובר', '#7fc49a']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// IP + channel + status + "בדוק" for one Shelly-driven row (light or shade).
function NetLine({ kind, d }) {
  const { A } = useHome();
  const [busy, setBusy] = useState(false);
  const [label, col] = dot(d);
  const lan = canLan();
  const test = async () => {
    if (busy || !validIp(d.ip)) return;
    setBusy(true);
    try {
      if (kind === 'light') {
        // Learn whether this channel is a dimmer or a plain relay, then blink it once.
        const info = await probe(d.ip, 2500);
        const chans = info ? channelsOf(info, await get(statusUrl(d.ip, info.gen))) : [];
        const c = chans.find((x) => x.ch === d.ch && x.kind !== 'cover');
        if (c && c.kind !== d.kind) A.device('light', d.id, { kind: c.kind });
        const was = d.on;
        A.setLight(d.id, { on: !was }); await sleep(1000); A.setLight(d.id, { on: was });
      } else {
        await probe(d.ip, 2500); // shade: only check that it answers; the poll updates its dot
      }
    } finally { setBusy(false); }
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <input dir="ltr" placeholder="10.100.102.40" value={d.ip || ''} onChange={(e) => A.device(kind, d.id, { ip: e.target.value.trim(), online: false })} style={{ ...ltr, height: 30, fontSize: 12 }} />
      <select title="ערוץ" value={d.ch || 0} onChange={(e) => A.device(kind, d.id, { ch: +e.target.value, online: false })} style={{ ...ltr, flex: 'none', width: 52, height: 30, fontSize: 12, padding: '0 6px' }}>
        {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <span title={label} style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#a89c8f', width: 86 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: col, flex: 'none' }} />{label}</span>
      {lan && <button onClick={test} disabled={busy || !validIp(d.ip)} style={{ ...ghost, height: 30, padding: '0 10px', fontSize: 12, color: validIp(d.ip) ? '#d9cfc4' : '#6b625a' }}>{busy ? '…' : 'בדוק'}</button>}
    </div>
  );
}

function Devices() {
  const { s, A } = useHome();
  const row = (kind, key, d, extra, below) => (
    <div key={d.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 10, borderBottom: '1px solid rgba(255,240,225,.06)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input value={d.name} onChange={(e) => A.device(kind, d.id, { name: e.target.value })} style={{ ...inp, opacity: d.hidden ? 0.5 : 1 }} />
        {extra}
        <button title={d.hidden ? 'מוסתר מהמסכים: לחצו להצגה' : 'מוצג במסכים: לחצו להסתרה'} onClick={() => A.device(kind, d.id, { hidden: !d.hidden })} style={{ ...ghost, width: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', color: d.hidden ? '#e5534b' : '#d9cfc4', borderColor: d.hidden ? 'rgba(229,83,75,.45)' : 'rgba(255,240,225,.12)' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d={d.hidden ? 'M3 3l18 18 M10.6 6.1A9.6 9.6 0 0 1 12 6c5 0 9 6 9 6a15 15 0 0 1-2.6 3.2 M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6c1.6 0 3-.4 4.3-1.1 M9.9 9.9a3 3 0 0 0 4.2 4.2' : 'M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'} /></svg>
        </button>
        <button title="מחק" onClick={() => A.list(key, s[key].filter((y) => y.id !== d.id))} style={{ ...ghost, width: 38, color: '#e5534b', fontSize: 18 }}>×</button>
      </div>
      {d.hidden && <span style={{ fontSize: 12, color: '#e5534b' }}>מוסתר מהמסכים (ההגדרות נשמרות)</span>}
      {below}
    </div>
  );
  const R = ROOMS.slice(1);
  const small = { ...ltr, height: 30, fontSize: 12, flex: 'none' };
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1.45fr) minmax(0,1.15fr) minmax(0,1fr)', gap: 16 }}>
      <List title="תאורה" items={s.lights} onAdd={() => A.list('lights', [...s.lights, { id: Date.now(), room: 'סלון', name: 'תאורה חדשה', on: false, level: 50, ip: '', ch: 0, kind: 'light', online: false }])}
        render={(d) => row('light', 'lights', d, <>
          <button title="סוג" onClick={() => A.device('light', d.id, { kind: d.kind === 'switch' ? 'light' : 'switch' })} style={{ ...ghost, width: 64, fontSize: 13, color: '#d9cfc4' }}>{d.kind === 'switch' ? 'ממסר' : 'דימר'}</button>
          <button onClick={() => A.device('light', d.id, { room: R[(R.indexOf(d.room) + 1) % R.length] })} style={{ ...ghost, width: 112, fontSize: 13, color: '#d9cfc4' }}>{d.room}</button>
        </>, <NetLine kind="light" d={d} />)} />
      <List title="תריסים" items={s.shades} onAdd={() => A.list('shades', [...s.shades, { id: Date.now(), room: 'תריס חשמלי', name: 'תריס חדש', pos: 0, ip: '', ch: 0, online: false }])}
        render={(d) => row('shade', 'shades', d, null, <NetLine kind="shade" d={d} />)} />
      <List title="מצלמות" items={s.cams} onAdd={() => A.list('cams', [...s.cams, { id: Date.now(), name: 'מצלמה חדשה', src: `${import.meta.env.BASE_URL}assets/family-canal.jpeg`, size: 'auto 380%', pos: '100% 0%', snapshot: '', app: 'com.smartaddx.vicohome' }])}
        render={(d) => row('cam', 'cams', d, null, <>
          <input dir="ltr" title="כתובת תמונה" placeholder="http://…/snapshot.jpg" value={d.snapshot || ''} onChange={(e) => A.device('cam', d.id, { snapshot: e.target.value.trim() })} style={small} />
        </>)} />
    </div>
  );
}

export default function Settings({ openSaver }) {
  const [tab, setTab] = useState('general');
  const [scan, setScan] = useState(false);
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Tabs tabs={[['general', 'כללי'], ['devices', 'ניהול התקנים']]} value={tab} onChange={(v) => { setTab(v); setScan(false); }} />
        {tab === 'devices' && <button onClick={() => setScan(!scan)} style={btnPrimary}>{scan ? 'חזרה להתקנים' : 'סרוק רשת'}</button>}
      </div>
      {tab === 'general' ? <General openSaver={openSaver} /> : scan ? <Scan /> : <Devices />}
    </div>
  );
}
