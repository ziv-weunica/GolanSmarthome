import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { serif } from '../ui.jsx';
import { applyTvPrefs, groupsOf, loadChannels, readChannels, readLogos } from '../tv.js';

const norm = (x) => String(x || '').toLowerCase();
const muted = { fontSize: 14, color: 'var(--faint)' };

// Channels of the M3U playlist set in Settings (cached for a day). state: 'none' | 'loading' | 'ok' | 'error'.
export function useChannels(src) {
  const [st, setSt] = useState(() => ({ state: src ? 'loading' : 'none', list: readChannels(src)?.list || [], error: '' }));
  const load = (force) => {
    if (!src) { setSt({ state: 'none', list: [], error: '' }); return; }
    setSt((x) => ({ ...x, state: 'loading', error: '' }));
    loadChannels(src, { force }).then((r) => setSt({ state: r.error ? 'error' : 'ok', list: r.list, error: r.error }));
  };
  useEffect(() => { load(false); }, [src]); // eslint-disable-line
  return { ...st, reload: () => load(true), refresh: () => load(false) };
}

// Custom channel icons (Settings → ערוצים), kept in their own storage key; updates live.
export function useTvLogos() {
  const [logos, setLogos] = useState(readLogos);
  useEffect(() => { const on = () => setLogos(readLogos()); window.addEventListener('golan:tvlogos', on); return () => window.removeEventListener('golan:tvlogos', on); }, []);
  return logos;
}
// The channels the family sees: hidden ones / categories removed, custom icons applied.
export function useVisibleChannels(s) {
  const channels = useChannels(s.tvM3u);
  const logos = useTvLogos();
  const list = useMemo(() => applyTvPrefs(channels.list, s.tvPrefs, logos), [channels.list, s.tvPrefs, logos]);
  return { ...channels, list, total: channels.list.length, logos };
}

export const Logo = ({ c, size }) => (
  <span style={{ position: 'relative', width: size, height: size, flex: 'none', borderRadius: 12, overflow: 'hidden', background: 'var(--raised)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: serif, fontSize: size * 0.42, color: AMBER }}>
    {(c.name || '?')[0]}
    {c.logo && <img src={c.logo} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', background: 'var(--raised)', padding: 4, boxSizing: 'border-box' }} />}
  </span>);

// Media → טלוויזיה: the playlist's channels, with search and group chips. A tap plays the channel in the media card.
export function TvTab({ item, channels, playChannel }) {
  const { s, A } = useHome();
  const [q, setQ] = useState('');
  const [g, setG] = useState('');
  if (!s.tvM3u) return (
    <div style={{ borderRadius: 18, border: '1px solid rgba(var(--line-c),.12)', padding: '18px 20px', fontSize: 15, lineHeight: 1.6, color: 'var(--soft)', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
      <span>עדיין לא הוגדרה רשימת ערוצים. בהגדרות → ערוצים מוסיפים קישור לרשימת M3U, או טוענים קובץ מהטאבלט (M3U, או קובץ טקסט עם שורה לכל ערוץ: שם, קישור).</span>
      <button onClick={() => A.go('settings')} style={{ height: 40, padding: '0 18px', borderRadius: 20, border: 0, background: AMBER, color: 'var(--on-amber)', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>להגדרות</button>
    </div>);
  const groups = groupsOf(channels.list);
  const list = channels.list.filter((c) => (!g || c.group === g) && (!q || norm(c.name).includes(norm(q)) || norm(c.group).includes(norm(q))));
  const chipStyle = (on) => ({ flex: 'none', height: 32, padding: '0 12px', borderRadius: 16, border: `1px solid ${on ? 'rgba(var(--amber-c),.6)' : 'rgba(var(--line-c),.12)'}`, background: on ? 'rgba(var(--amber-c),.16)' : 'transparent', color: on ? 'var(--amber2)' : 'var(--soft)', fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' });
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ flex: 'none', display: 'flex', gap: 10, alignItems: 'center' }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש ערוץ…" style={{ flex: 1, minWidth: 0, height: 42, borderRadius: 14, border: '1px solid rgba(var(--line-c),.12)', background: 'var(--panel)', color: 'var(--text)', padding: '0 14px', font: 'inherit', fontSize: 15 }} />
        <span style={{ fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{channels.list.length} ערוצים</span>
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
          : !list.length ? (channels.list.length ? <span style={muted}>אין ערוצים שמתאימים לחיפוש</span>
            : channels.total ? <span style={muted}>כל הערוצים מוסתרים. בוחרים מה להציג בהגדרות → ערוצים.</span> : null)
          : <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 8 }}>
            {list.map((c) => {
              const on = s.np.kind === 'tv' && s.np.url === c.url;
              return (
                <button key={c.id} onClick={() => playChannel(c)} style={{ ...item(on), height: 64, borderRadius: 16, padding: '0 8px 0 12px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right', color: 'var(--text)', font: 'inherit' }}>
                  <Logo c={c} size={44} />
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 16, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                    {c.group && <span style={{ fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.group}</span>}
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
export function TvPanel(props) {
  return hasNativeVideo() ? <NativeTvPanel {...props} /> : <WebTvPanel {...props} />;
}

function WebTvPanel({ np, playing, volume, label, controls }) {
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
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40, textAlign: 'center', color: vs === 'error' ? '#f3b1ab' : 'var(--muted)', fontSize: 16 }}>
          {vs === 'error' ? err : playing ? 'טוען שידור…' : ''}
        </div>)}
      <button title={full ? 'יציאה ממסך מלא' : 'מסך מלא'} onClick={(e) => { e.stopPropagation(); setFull(!full); setShow(true); }}
        style={{ position: 'absolute', top: 16, left: 16, width: 44, height: 44, borderRadius: 12, border: '1px solid rgba(var(--line-c),.25)', background: 'rgba(var(--shade-c),.55)', color: 'var(--text)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: show ? 1 : 0, transition: 'opacity .3s' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={full ? EXIT_D : FULL_D} /></svg>
      </button>
      <div style={{ position: 'relative', padding: full ? '28px 40px 32px' : 24, display: 'flex', flexDirection: 'column', gap: 14, background: 'linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,.75) 45%,rgba(0,0,0,.9) 100%)', opacity: show ? 1 : 0, pointerEvents: show ? 'auto' : 'none', transition: 'opacity .3s' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Logo c={np} size={48} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span style={{ fontSize: 13, letterSpacing: '.12em', color: 'var(--amber2)' }}>{state}טלוויזיה{np.group ? ' · ' + np.group : ''}</span>
            <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: 32, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{np.name}</h2>
          </div>
        </div>
        {controls}
      </div>
    </div>);
}

// ---- APK: the native player (MainActivity.java, Media3/ExoPlayer) placed over the video box ----
// The WebView's own <video> can't play most IPTV streams; IPTV apps use this same engine.
const nv = () => window.GolanNative;
const hasNativeVideo = () => { try { return typeof window.GolanNative?.videoPlay === 'function'; } catch { return false; } };
const NV_ERR = (name) => (/BAD_HTTP_STATUS|INVALID_HTTP_CONTENT_TYPE|FILE_NOT_FOUND|NO_PERMISSION/.test(name) ? 'שרת הערוץ סירב לבקשה (ייתכן שהקישור לא בתוקף).'
  : /NETWORK|TIMEOUT|CLEARTEXT/.test(name) ? 'אין חיבור לשרת של הערוץ.'
  : /PARSING|DECOD|DECODER|UNSUPPORTED|DRM/.test(name) ? 'הפורמט של הערוץ לא נתמך.'
  : 'הערוץ לא זמין כרגע.');

function NativeTvPanel({ np, playing, volume, label, controls }) {
  const { A } = useHome();
  const box = useRef(null);
  const [vs, setVs] = useState('loading'); // loading | playing | error
  const [err, setErr] = useState('');
  const [full, setFull] = useState(false);
  // Tell the native view where the video box is, in physical pixels; full screen = the whole WebView.
  const saverRef = useRef(false); // the native view would cover the screensaver: tuck it away meanwhile
  const sendRect = () => {
    const d = window.devicePixelRatio || 1;
    if (saverRef.current) { try { nv().videoRect(0, 0, 1, 1); } catch {} return; }
    const r = full ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight } : box.current?.getBoundingClientRect();
    if (r) try { nv().videoRect(Math.round(r.left * d), Math.round(r.top * d), Math.round(r.width * d), Math.round(r.height * d)); } catch {}
  };
  useEffect(() => {
    window.__golanVideo = (e) => {
      if (e.type === 'state') { if (e.state === 'buffering') setVs('loading'); else if (e.state === 'ready' || e.state === 'playing') { setVs('playing'); setErr(''); } }
      else if (e.type === 'error') { setVs('error'); setErr(NV_ERR(e.name || '') + (e.name ? ` (${e.name})` : '')); A.setPlaying(false); }
      else if (e.type === 'paused') A.setPlaying(false);
      else if (e.type === 'tap') setFull((f) => !f);
    };
    const onSaver = (e) => { saverRef.current = !!e.detail; if (e.detail) A.setPlaying(false); sendRect(); };
    window.addEventListener('golan:saver', onSaver);
    return () => { window.removeEventListener('golan:saver', onSaver); delete window.__golanVideo; try { nv().videoStop(); } catch {} };
  }, []); // eslint-disable-line
  useEffect(() => {
    setVs('loading'); setErr('');
    try { nv().videoPlay(np.url, np.ua || '', np.ref || ''); nv().videoVolume(volume / 100); if (!playing) nv().videoPause(true); } catch {}
    sendRect();
  }, [np.url]); // eslint-disable-line
  useEffect(() => { try { nv().videoPause(!playing); } catch {} if (playing && vs === 'error') { setVs('loading'); setErr(''); } }, [playing]); // eslint-disable-line
  useEffect(() => { try { nv().videoVolume(volume / 100); } catch {} }, [volume]);
  useLayoutEffect(() => {
    sendRect();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sendRect) : null;
    if (box.current && ro) ro.observe(box.current);
    window.addEventListener('resize', sendRect);
    return () => { ro?.disconnect(); window.removeEventListener('resize', sendRect); };
  }); // every render: cheap, and the box can move when the layout changes
  const state = vs === 'error' ? 'לא זמין · ' : playing && vs === 'loading' ? 'מתחבר לשידור… · ' : label;
  const status = vs === 'playing' ? '' : vs === 'error' ? err : playing ? 'טוען שידור…' : 'מושהה';
  const msg = (extra) => <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', justifyContent: 'center', padding: 30, textAlign: 'center', color: vs === 'error' ? '#f3b1ab' : 'var(--muted)', fontSize: 16 }}>{status}{extra}</div>;
  const fullBtn = (
    <button title={full ? 'יציאה ממסך מלא' : 'מסך מלא'} onClick={() => setFull(!full)}
      style={{ width: 44, height: 44, flex: 'none', borderRadius: 12, border: '1px solid rgba(var(--line-c),.25)', background: 'rgba(var(--shade-c),.55)', color: 'var(--text)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={full ? EXIT_D : FULL_D} /></svg>
    </button>);
  return (
    <div style={{ position: 'relative', flex: 1, borderRadius: 24, overflow: 'hidden', background: '#000', display: 'flex', flexDirection: 'column' }}>
      {/* The native video sits exactly over this box (it can't be covered by the page, so nothing is drawn over it). */}
      <div ref={box} style={{ position: 'relative', flex: 1, minHeight: 0, background: '#000' }}>{!full && status && msg()}</div>
      <div style={{ padding: '18px 24px 22px', display: 'flex', flexDirection: 'column', gap: 14, background: 'var(--on-amber)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Logo c={np} size={48} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span style={{ fontSize: 13, letterSpacing: '.12em', color: 'var(--amber2)' }}>{state}טלוויזיה{np.group ? ' · ' + np.group : ''}</span>
            <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: 30, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{np.name}</h2>
          </div>
          {fullBtn}
        </div>
        {controls}
      </div>
      {/* Full screen: black page under the native video; shows the status while there is no picture. A tap on the video exits. */}
      {full && <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: '#000' }}>{msg(<button onClick={() => setFull(false)} style={{ height: 40, padding: '0 18px', borderRadius: 20, border: '1px solid rgba(var(--line-c),.25)', background: 'transparent', color: 'var(--text)', fontSize: 15, cursor: 'pointer' }}>יציאה ממסך מלא</button>)}</div>}
    </div>);
}
