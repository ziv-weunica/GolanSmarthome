import React, { useEffect, useRef, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { serif } from '../ui.jsx';
import { groupsOf, loadChannels, readChannels } from '../tv.js';

const norm = (x) => String(x || '').toLowerCase();
const muted = { fontSize: 14, color: '#8d8177' };

// Channels of the M3U playlist set in Settings (cached for a day). state: 'none' | 'loading' | 'ok' | 'error'.
export function useChannels(src) {
  const [st, setSt] = useState(() => ({ state: src ? 'loading' : 'none', list: readChannels(src)?.list || [], error: '' }));
  const load = (force) => {
    if (!src) { setSt({ state: 'none', list: [], error: '' }); return; }
    setSt((x) => ({ ...x, state: 'loading', error: '' }));
    loadChannels(src, { force }).then((r) => setSt({ state: r.error ? 'error' : 'ok', list: r.list, error: r.error }));
  };
  useEffect(() => { load(false); }, [src]); // eslint-disable-line
  return { ...st, reload: () => load(true) };
}

const Logo = ({ c, size }) => (
  <span style={{ position: 'relative', width: size, height: size, flex: 'none', borderRadius: 12, overflow: 'hidden', background: '#2a2420', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: serif, fontSize: size * 0.42, color: AMBER }}>
    {(c.name || '?')[0]}
    {c.logo && <img src={c.logo} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', background: '#2a2420', padding: 4, boxSizing: 'border-box' }} />}
  </span>);

// Media → טלוויזיה: the playlist's channels, with search and group chips. A tap plays the channel in the media card.
export function TvTab({ item, channels, playChannel }) {
  const { s, A } = useHome();
  const [q, setQ] = useState('');
  const [g, setG] = useState('');
  if (!s.tvM3u) return (
    <div style={{ borderRadius: 18, border: '1px solid rgba(255,240,225,.12)', padding: '18px 20px', fontSize: 15, lineHeight: 1.6, color: '#d9cfc4', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
      <span>עדיין לא הוגדרה רשימת ערוצים. בהגדרות → כללי → טלוויזיה מוסיפים קישור לרשימת M3U, או טוענים קובץ מהטאבלט (M3U, או קובץ טקסט עם שורה לכל ערוץ: שם, קישור).</span>
      <button onClick={() => A.go('settings')} style={{ height: 40, padding: '0 18px', borderRadius: 20, border: 0, background: AMBER, color: '#14110f', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>להגדרות</button>
    </div>);
  const groups = groupsOf(channels.list);
  const list = channels.list.filter((c) => (!g || c.group === g) && (!q || norm(c.name).includes(norm(q)) || norm(c.group).includes(norm(q))));
  const chipStyle = (on) => ({ flex: 'none', height: 32, padding: '0 12px', borderRadius: 16, border: `1px solid ${on ? 'rgba(240,160,75,.6)' : 'rgba(255,240,225,.12)'}`, background: on ? 'rgba(240,160,75,.16)' : 'transparent', color: on ? '#f6c38a' : '#d9cfc4', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' });
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ flex: 'none', display: 'flex', gap: 10, alignItems: 'center' }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש ערוץ…" style={{ flex: 1, minWidth: 0, height: 42, borderRadius: 14, border: '1px solid rgba(255,240,225,.12)', background: '#1f1b18', color: '#f4ede4', padding: '0 14px', font: 'inherit', fontSize: 15 }} />
        <span style={{ fontSize: 13, color: '#a89c8f', whiteSpace: 'nowrap' }}>{channels.list.length} ערוצים</span>
      </div>
      {groups.length > 1 && (
        <div style={{ flex: 'none', display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
          {[['', 'הכל'], ...groups.map((x) => [x, x])].map(([v, label]) => <button key={v || '*'} onClick={() => setG(v)} style={chipStyle(g === v)}>{label}</button>)}
        </div>)}
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {channels.state === 'error' && (
          <span style={{ fontSize: 14, color: '#f3b1ab', display: 'flex', gap: 10, alignItems: 'center' }}>{channels.error}
            <button onClick={channels.reload} style={{ border: 0, background: 'transparent', color: AMBER, cursor: 'pointer', fontSize: 14 }}>נסה שוב</button></span>)}
        {channels.state === 'loading' && !channels.list.length ? <span style={muted}>טוען ערוצים…</span>
          : !list.length ? (channels.list.length ? <span style={muted}>אין ערוצים שמתאימים לחיפוש</span> : null)
          : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
            {list.map((c) => {
              const on = s.np.kind === 'tv' && s.np.url === c.url;
              return (
                <button key={c.id} onClick={() => playChannel(c)} style={{ ...item(on), height: 64, borderRadius: 16, padding: '0 8px 0 12px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right', color: '#f4ede4', font: 'inherit' }}>
                  <Logo c={c} size={44} />
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 16, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                    {c.group && <span style={{ fontSize: 12, color: '#a89c8f', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.group}</span>}
                  </span>
                </button>);
            })}
          </div>}
      </div>
    </div>);
}

const ERR = { 4: 'הערוץ לא זמין כרגע, או שהפורמט שלו לא נתמך בטאבלט.' };
const FULL_D = 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5', EXIT_D = 'M9 4v5H4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5';

// The media card while a TV channel is selected: the live video, with the title and the controls over it.
// "מסך מלא" fills the whole tablet screen; there the controls hide after a few seconds and come back on a tap.
export function TvPanel({ np, playing, volume, label, controls }) {
  const { A } = useHome();
  const ref = useRef(null);
  const [vs, setVs] = useState('loading'); // loading | playing | error
  const [err, setErr] = useState('');
  const [full, setFull] = useState(false);
  const [show, setShow] = useState(true);
  useEffect(() => {
    const v = ref.current; if (!v) return;
    setErr(''); setVs('loading');
    v.src = np.url || '';
    if (playing) v.play().catch(() => {});
  }, [np.url]); // eslint-disable-line
  useEffect(() => {
    const v = ref.current; if (!v || !np.url) return;
    if (playing && v.error) { setErr(''); setVs('loading'); v.src = np.url; } // retry after a failed stream
    if (playing) { if (v.paused) v.play().catch(() => {}); } else v.pause();
  }, [playing]); // eslint-disable-line
  useEffect(() => { if (ref.current) ref.current.volume = volume / 100; }, [volume]);
  useEffect(() => () => { const v = ref.current; if (v) { v.pause(); v.removeAttribute('src'); v.load(); } }, []);
  useEffect(() => {
    if (!full || !show) return;
    const t = setTimeout(() => setShow(false), 4000);
    return () => clearTimeout(t);
  }, [full, show]);
  const onErr = () => { const code = ref.current?.error?.code; setVs('error'); setErr(ERR[code] || 'השידור של הערוץ לא זמין כרגע.'); A.setPlaying(false); };
  const state = vs === 'error' ? 'לא זמין · ' : playing && vs === 'loading' ? 'מתחבר לשידור… · ' : label;
  const box = full
    ? { position: 'fixed', inset: 0, zIndex: 60, borderRadius: 0 }
    : { position: 'relative', flex: 1, borderRadius: 24 };
  return (
    <div onPointerDown={() => setShow(true)} style={{ ...box, overflow: 'hidden', background: '#000', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <video ref={ref} playsInline autoPlay={playing}
        onPlaying={() => { setVs('playing'); setErr(''); }} onWaiting={() => setVs('loading')} onError={onErr}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', background: '#000' }} />
      {vs !== 'playing' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40, textAlign: 'center', color: vs === 'error' ? '#f3b1ab' : '#a89c8f', fontSize: 16 }}>
          {vs === 'error' ? err : playing ? 'טוען שידור…' : ''}
        </div>)}
      <button title={full ? 'יציאה ממסך מלא' : 'מסך מלא'} onClick={(e) => { e.stopPropagation(); setFull(!full); setShow(true); }}
        style={{ position: 'absolute', top: 16, left: 16, width: 44, height: 44, borderRadius: 12, border: '1px solid rgba(255,240,225,.25)', background: 'rgba(20,17,15,.55)', color: '#f4ede4', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: show ? 1 : 0, transition: 'opacity .3s' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={full ? EXIT_D : FULL_D} /></svg>
      </button>
      <div style={{ position: 'relative', padding: full ? '28px 40px 32px' : 24, display: 'flex', flexDirection: 'column', gap: 14, background: 'linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,.75) 45%,rgba(0,0,0,.9) 100%)', opacity: show ? 1 : 0, pointerEvents: show ? 'auto' : 'none', transition: 'opacity .3s' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Logo c={np} size={48} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span style={{ fontSize: 13, letterSpacing: '.12em', color: '#f6c38a' }}>{state}טלוויזיה{np.group ? ' · ' + np.group : ''}</span>
            <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: 32, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{np.name}</h2>
          </div>
        </div>
        {controls}
      </div>
    </div>);
}
