import React, { useMemo, useRef, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { Switch, btnPrimary, mono } from '../ui.jsx';
import { FILE, groupsOf, loadChannels, readChannels, saveFileChannels, setChannelsHidden, setLogo, toggleTvPref } from '../tv.js';
import { Logo, useChannels, useTvLogos } from './Tv.jsx';

// Settings → ערוצים: where the TV channels come from (link or file), and what the family sees:
// show/hide each channel or a whole category, and a custom icon per channel (shown on the Media screen).
const inp = { flex: 1, minWidth: 0, height: 38, borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: '#2a2420', color: '#f4ede4', padding: '0 12px', font: 'inherit', fontSize: 15, direction: 'rtl' };
const ltr = { ...inp, direction: 'ltr', fontFamily: mono, fontSize: 13 };
const ghost = { height: 38, flex: 'none', borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: 'transparent', cursor: 'pointer' };
const card = { borderRadius: 22, background: '#1f1b18', padding: '16px 22px', display: 'flex', flexDirection: 'column', gap: 10 };
const norm = (x) => String(x || '').toLowerCase();
const NO_GROUP = 'ללא קטגוריה';

// An uploaded picture -> a small square PNG (fits inside 128×128, transparent around), as a data URL.
function toIcon(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const N = 128, k = Math.min(N / img.width, N / img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
      const c = document.createElement('canvas'); c.width = N; c.height = N;
      c.getContext('2d').drawImage(img, (N - w) / 2, (N - h) / 2, w, h);
      URL.revokeObjectURL(url); res(c.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}

// Media → טלוויזיה shows the channels of an M3U playlist: its link is set here.
function TvSource({ onLoaded }) {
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
    setBusy(false); setSt({ n: r.list.length, msg: r.error }); onLoaded?.();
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
      setSt({ n: r.list.length, msg: r.error }); onLoaded?.();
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


export default function TvAdmin() {
  const { s, A } = useHome();
  const channels = useChannels(s.tvM3u);
  const logos = useTvLogos();
  const prefs = s.tvPrefs || { hidden: [], hiddenGroups: [] };
  const hid = new Set(prefs.hidden), hg = new Set(prefs.hiddenGroups);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(() => new Set());
  const [msg, setMsg] = useState('');
  const fileRef = useRef(null), target = useRef(null);
  const list = channels.list;
  const groups = useMemo(() => { const g = groupsOf(list); return list.some((c) => !c.group) ? [...g, ''] : g; }, [list]);
  const byGroup = useMemo(() => { const m = new Map(); for (const c of list) { const k = c.group || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(c); } return m; }, [list]);
  const isShown = (c) => !hid.has(c.id) && !hg.has(c.group || '');
  const shownCount = list.filter(isShown).length;
  const toggle = (kind, key) => A.set({ tvPrefs: toggleTvPref(prefs, kind, key) });
  const pickIcon = (c) => { target.current = c.id; fileRef.current?.click(); };
  const onIcon = (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f || !target.current) return;
    toIcon(f).then((d) => setMsg(setLogo(target.current, d) ? '' : 'אין מקום לשמור עוד אייקונים בטאבלט.'), () => setMsg('לא הצלחנו לקרוא את התמונה.'));
  };
  const row = (c, withGroup) => {
    const on = isShown(c), custom = !!logos[c.id];
    return (
      <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 4px', borderBottom: '1px solid rgba(255,240,225,.06)', opacity: on ? 1 : 0.5 }}>
        <button title="החלפת אייקון" onClick={() => pickIcon(c)} style={{ position: 'relative', padding: 0, border: 0, background: 'transparent', cursor: 'pointer', borderRadius: 12 }}>
          <Logo c={custom ? { ...c, logo: logos[c.id] } : c} size={44} />
          <span style={{ position: 'absolute', bottom: -3, left: -3, width: 20, height: 20, borderRadius: '50%', background: AMBER, color: '#14110f', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </span>
        </button>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
          <span style={{ fontSize: 12, color: '#8d8177', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {withGroup ? (c.group || NO_GROUP) + ' · ' : ''}{hg.has(c.group || '') ? 'הקטגוריה מוסתרת' : on ? 'מוצג' : 'מוסתר'}
          </span>
        </span>
        {custom && <button onClick={() => setLogo(c.id, '')} style={{ ...ghost, height: 32, padding: '0 10px', color: '#d9cfc4', fontSize: 13 }}>אייקון מקורי</button>}
        <Switch on={!hid.has(c.id)} onClick={() => toggle('channel', c.id)} />
      </div>);
  };
  const matches = q ? list.filter((c) => norm(c.name).includes(norm(q)) || norm(c.group).includes(norm(q))).slice(0, 300) : null;
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 18 }}>
      <div style={{ ...card, minHeight: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>מה מוצג במסך המדיה</h3>
            <span style={{ fontSize: 13, color: '#a89c8f' }}>{list.length ? `מוצגים ${shownCount} מתוך ${list.length} ערוצים · ${groups.length} קטגוריות` : channels.state === 'loading' ? 'טוען ערוצים…' : 'אין ערוצים: טוענים רשימה מקישור או מקובץ'}</span>
          </div>
          {list.length > 0 && <>
            <button onClick={() => A.set({ tvPrefs: { hidden: [], hiddenGroups: [] } })} style={{ ...ghost, padding: '0 12px', color: '#f4ede4', fontSize: 13 }}>הצג הכל</button>
            <button onClick={() => A.set({ tvPrefs: { hidden: [], hiddenGroups: groups } })} style={{ ...ghost, padding: '0 12px', color: '#f4ede4', fontSize: 13 }}>הסתר הכל</button>
          </>}
        </div>
        {list.length > 0 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש ערוץ או קטגוריה…" style={{ ...inp, flex: 'none', height: 40 }} />}
        {msg && <span style={{ fontSize: 13, color: '#f3b1ab' }}>{msg}</span>}
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
          {matches ? (matches.length ? matches.map((c) => row(c, true)) : <span style={{ fontSize: 14, color: '#8d8177' }}>אין התאמה</span>)
            : groups.map((g) => {
              const items = byGroup.get(g) || [], isOpen = open.has(g), gOn = !hg.has(g);
              const vis = gOn ? items.filter((c) => !hid.has(c.id)).length : 0;
              return (
                <div key={g || '*'} style={{ display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 4px', borderBottom: '1px solid rgba(255,240,225,.1)' }}>
                    <button onClick={() => setOpen((o) => { const n = new Set(o); if (n.has(g)) n.delete(g); else n.add(g); return n; })}
                      style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, border: 0, background: 'transparent', color: '#f4ede4', cursor: 'pointer', font: 'inherit', textAlign: 'right', padding: 0 }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', transform: isOpen ? 'rotate(90deg)' : 'none', transition: 'transform .2s' }}><path d="M15 6l-6 6 6 6" /></svg>
                      <span style={{ fontSize: 16, fontWeight: 500, opacity: gOn ? 1 : 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g || NO_GROUP}</span>
                      <span style={{ fontSize: 13, color: '#8d8177', whiteSpace: 'nowrap' }}>{gOn ? `${vis}/${items.length} מוצגים` : `מוסתרת · ${items.length} ערוצים`}</span>
                    </button>
                    <Switch on={gOn} onClick={() => toggle('group', g)} />
                  </div>
                  {isOpen && (
                    <div style={{ paddingRight: 28 }}>
                      {/* Whole list at once: e.g. hide them all, then turn on just the ones to watch. */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 4px' }}>
                        <span style={{ flex: 1, fontSize: 13, color: '#8d8177' }}>{gOn ? 'כל הערוצים ברשימה:' : 'הקטגוריה מוסתרת: הדליקו את המתג שלה כדי להציג ערוצים ממנה'}</span>
                        <button onClick={() => A.set({ tvPrefs: setChannelsHidden(prefs, items.map((c) => c.id), true) })} style={{ ...ghost, height: 32, padding: '0 12px', color: '#f4ede4', fontSize: 13 }}>הסתר את כולם</button>
                        <button onClick={() => A.set({ tvPrefs: setChannelsHidden(prefs, items.map((c) => c.id), false) })} style={{ ...ghost, height: 32, padding: '0 12px', color: '#f4ede4', fontSize: 13 }}>הצג את כולם</button>
                      </div>
                      {items.map((c) => row(c, false))}
                    </div>)}
                </div>);
            })}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minHeight: 0 }}>
        <TvSource onLoaded={channels.refresh} />
        <div style={{ ...card, fontSize: 13, color: '#a89c8f', lineHeight: 1.7 }}>
          <span>• מתג ליד קטגוריה מסתיר או מציג את כל הערוצים שלה. בתוך קטגוריה אפשר להסתיר ערוצים בודדים.</span>
          <span>• לחיצה על האייקון של ערוץ מחליפה אותו בתמונה מהטאבלט. "אייקון מקורי" מחזיר את האייקון מהרשימה.</span>
          <span>• ההגדרות נשמרות גם כשטוענים את הרשימה מחדש (לפי הקישור של כל ערוץ).</span>
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/*" onChange={onIcon} style={{ display: 'none' }} />
    </div>);
}
