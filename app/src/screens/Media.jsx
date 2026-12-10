import React, { useEffect, useState } from 'react';
import { outputLabel, pickOutput, readOutputs } from '../audio.js';
import { loadStations, nextStation } from '../radio.js';
import { isNative, openApp } from '../kiosk.js';
import { useHome } from '../store.jsx';
import { APPS, CHANNELS, STATIONS, AMBER } from '../data.js';
import { Range, Tabs, chip, mono, serif, sel } from '../ui.jsx';

export function npInfo(np) {
  if (np.kind === 'radio') { const r = np.name ? np : STATIONS.find((x) => x.id === np.id) || STATIONS[0]; return { kind: 'רדיו' + (r.freq ? ' · ' + r.freq : ''), title: r.name, sub: r.genre || '' }; }
  if (np.kind === 'tv') { const c = CHANNELS.find((x) => x.id === np.id) || CHANNELS[0]; return { kind: 'טלוויזיה · ערוץ ' + c.num, title: c.name, sub: 'שידור חי · טלוויזיה בסלון' }; }
  const a = APPS.find((x) => x.id === np.id) || APPS[0]; return { kind: 'סטרימינג', title: a.name, sub: 'ממשיכים לצפות · טלוויזיה בסלון' };
}
// Small tag on controls that don't reach a real device (TV, alarm).
const NC = { fontSize: 11, padding: '2px 8px', borderRadius: 10, border: '1px solid rgba(255,240,225,.18)', color: '#a89c8f' };
// Where the sound goes (APK: asks Android every 3 s while this screen is open; web: unknown).
function useAudioOutput() {
  const [out, setOut] = useState(() => pickOutput(readOutputs()));
  useEffect(() => {
    if (!isNative()) return undefined;
    const read = () => setOut((o) => { const n = pickOutput(readOutputs()); return n.kind === o.kind && n.name === o.name ? o : n; });
    const t = setInterval(read, 3000);
    document.addEventListener('visibilitychange', read);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', read); };
  }, []);
  return out;
}

// Animated equalizer bars. Decorative (stream audio can't be analysed: cross-origin radio would go
// silent), shown moving only while sound really plays; at rest the bars lie flat.
const EQ_N = 36;
const EQ_BARS = Array.from({ length: EQ_N }, (_, i) => ({
  h: 0.35 + 0.65 * Math.sin((Math.PI * (i + 0.5)) / EQ_N) * (0.75 + 0.25 * (((i * 7) % 5) / 4)),
  dur: 0.65 + ((i * 37) % 9) / 10,
  delay: -((i * 53) % 13) / 10,
}));
export function Equalizer({ active, height = 52, bars = EQ_BARS, gap = 4, width = 'auto' }) {
  return (
    <div aria-hidden style={{ display: 'flex', alignItems: 'flex-end', gap, height, width, direction: 'ltr' }}>
      {bars.map((b, i) => (
        <span key={i} style={{ flex: 1, minWidth: 2, height: `${Math.round(b.h * 100)}%`, display: 'flex', alignItems: 'flex-end' }}>
          <span style={{ width: '100%', height: '100%', borderRadius: 2, background: 'linear-gradient(0deg,#f0a04b,#f6c38a)', transformOrigin: 'bottom',
            transform: active ? undefined : 'scaleY(.07)', opacity: active ? 0.95 : 0.45, transition: 'transform .5s ease, opacity .5s ease',
            animation: active ? `eq ${b.dur}s ease-in-out ${b.delay}s infinite alternate` : 'none' }} />
        </span>))}
    </div>);
}
const MINI_BARS = [{ h: 0.7, dur: 0.7, delay: -0.2 }, { h: 1, dur: 0.95, delay: -0.6 }, { h: 0.8, dur: 0.8, delay: -0.4 }, { h: 0.6, dur: 1.1, delay: -0.1 }];

// The Israeli station list from Radio Browser (cached for a day). state: 'loading' | 'ok' | 'error'.
function useStations() {
  const [st, setSt] = useState({ state: 'loading', list: [] });
  const load = (force) => { setSt((x) => ({ ...x, state: 'loading' })); loadStations({ force }).then((list) => setSt({ state: list.length ? 'ok' : 'error', list }), () => setSt({ state: 'error', list: [] })); };
  useEffect(() => { load(false); }, []);
  return { ...st, reload: () => load(true) };
}

const STAR = 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z';
const norm = (x) => String(x || '').toLowerCase();
function RadioTab({ item, sounding, playStation, stations }) {
  const { s, A } = useHome();
  const [q, setQ] = useState('');
  const favs = s.radioFavs || [];
  const isFav = (r) => favs.some((f) => f.id === r.id || norm(f.name) === norm(r.name));
  const toggleFav = (r) => A.set({ radioFavs: isFav(r) ? favs.filter((f) => !(f.id === r.id || norm(f.name) === norm(r.name))) : [...favs, r] });
  const match = (r) => !q || norm(r.name).includes(norm(q)) || norm(r.genre).includes(norm(q));
  const rest = stations.list.filter((r) => !isFav(r));
  const row = (r) => {
    const on = s.np.kind === 'radio' && (s.np.id === r.id || (!!s.np.name && norm(s.np.name) === norm(r.name)));
    const fav = isFav(r);
    return (
      <div key={r.id} role="button" onClick={() => playStation(r)} style={{ ...item(on), flex: 'none', height: 68, borderRadius: 18, padding: '0 14px 0 8px', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'right' }}>
        <span style={{ position: 'relative', width: 44, height: 44, flex: 'none', borderRadius: 12, overflow: 'hidden', background: '#2a2420', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: serif, fontSize: 20, color: AMBER }}>
          {on && sounding ? <Equalizer active height={20} bars={MINI_BARS} gap={2} width={20} />
            : <>{r.name[0]}{r.logo && <img src={r.logo} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', background: '#fff' }} />}</>}
        </span>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 17, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
          <span style={{ fontSize: 13, color: '#a89c8f', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.genre || (r.freq ? '' : 'רדיו')}</span>
        </span>
        {r.freq && <span style={{ fontFamily: mono, fontSize: 14, color: '#d9cfc4', direction: 'ltr' }}>{r.freq}</span>}
        <button title={fav ? 'הסר ממועדפים' : 'הוסף למועדפים'} onClick={(e) => { e.stopPropagation(); toggleFav(r); }} style={{ width: 44, height: 44, flex: 'none', border: 0, borderRadius: 12, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: fav ? AMBER : '#8d8177' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d={STAR} /></svg>
        </button>
      </div>);
  };
  const head = (t, extra) => <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 14, color: '#a89c8f', marginTop: 4 }}><span>{t}</span>{extra}</div>;
  const F = favs.filter(match), R = rest.filter(match);
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש תחנה…" style={{ flex: 'none', height: 42, borderRadius: 14, border: '1px solid rgba(255,240,225,.12)', background: '#1f1b18', color: '#f4ede4', padding: '0 14px', font: 'inherit', fontSize: 15 }} />
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {head('מועדפים')}
        {F.length ? F.map(row) : <span style={{ fontSize: 14, color: '#8d8177' }}>{q ? 'אין התאמה במועדפים' : 'סמנו ★ ליד תחנה כדי להוסיף אותה לכאן'}</span>}
        {head('כל התחנות בישראל', stations.state === 'error' && <button onClick={stations.reload} style={{ border: 0, background: 'transparent', color: AMBER, cursor: 'pointer', fontSize: 14 }}>נסה שוב</button>)}
        {stations.state === 'loading' && !stations.list.length ? <span style={{ fontSize: 14, color: '#8d8177' }}>טוען תחנות…</span>
          : stations.state === 'error' && !stations.list.length ? <span style={{ fontSize: 14, color: '#8d8177' }}>לא ניתן לטעון את רשימת התחנות כרגע (צריך חיבור לאינטרנט).</span>
          : R.length ? R.map(row) : <span style={{ fontSize: 14, color: '#8d8177' }}>אין תחנות נוספות{q ? ' שמתאימות לחיפוש' : ''}</span>}
        <span style={{ fontSize: 12, color: '#6b625a', marginTop: 6 }}>רשימת התחנות: Radio Browser (radio-browser.info), מתעדכנת פעם ביום</span>
      </div>
    </div>);
}

const round = { borderRadius: '50%', border: '1px solid rgba(255,240,225,.25)', background: 'rgba(20,17,15,.4)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' };

export default function Media() {
  const { s, A, radio } = useHome();
  const info = npInfo(s.np);
  const isRadio = s.np.kind === 'radio';
  const out = useAudioOutput();
  const sounding = isRadio && s.playing && radio === 'playing'; // the stream is really playing
  // Radio streams on the tablet's speaker (see store.jsx). TV and apps are not connected: local state only.
  const play = (kind, id) => A.set({ np: { kind, id }, playing: true });
  const playStation = (st) => A.set({ np: { kind: 'radio', ...st }, playing: true });
  // Radio: next/previous favourite (or, for a station that isn't one, the next in the full list).
  const stations = useStations();
  const step = (d) => {
    if (isRadio) {
      const favs = s.radioFavs || [];
      const list = favs.some((x) => x.id === s.np.id) || !stations.list.length ? favs : stations.list;
      const n = nextStation(list.length ? list : STATIONS, s.np.id, d);
      if (n) playStation(n);
      return;
    }
    const list = s.np.kind === 'tv' ? CHANNELS : APPS;
    const i = list.findIndex((x) => x.id === s.np.id);
    play(s.np.kind, list[(i + d + list.length) % list.length].id);
  };
  const stateLabel = isRadio && radio === 'error' ? 'לא זמין · '
    : isRadio && s.playing && radio === 'loading' ? 'מתחבר לשידור… · '
    : s.playing ? 'מתנגן עכשיו · ' : 'מושהה · ';
  const item = (on) => { const c = sel(on); return { border: `1px solid ${c.border}`, background: c.bg, cursor: 'pointer' }; };
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1fr 1.1fr', gap: 18 }}>
      <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', background: '#2a2420', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
        <img src={`${import.meta.env.BASE_URL}assets/family-sunset.jpeg`} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 18%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(20,17,15,.1) 0%,rgba(20,17,15,.55) 45%,rgba(20,17,15,.96) 100%)' }} />
        <div style={{ position: 'relative', padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <span style={{ fontSize: 13, letterSpacing: '.12em', color: '#f6c38a' }}>{stateLabel}{info.kind}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><h2 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: 44, lineHeight: 1.05 }}>{info.title}</h2><span style={{ fontSize: 16, color: '#e9dfd3' }}>{info.sub}</span></div>
          {isRadio && <Equalizer active={sounding} />}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button onClick={() => step(-1)} style={{ ...round, width: 52, height: 52 }}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14l-10-7z" /></svg></button>
            <button onClick={() => A.setPlaying(!s.playing)} style={{ width: 72, height: 72, borderRadius: '50%', border: 0, background: AMBER, color: '#14110f', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d={s.playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4v16l13-8z'} /></svg></button>
            <button onClick={() => step(1)} style={{ ...round, width: 52, height: 52 }}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l10-7z" /></svg></button>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, marginRight: 10 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 9v6h4l5 4V5L8 9z M16 9a4 4 0 0 1 0 6" /></svg>
              <div style={{ position: 'relative', flex: 1, height: 8, borderRadius: 4, background: 'rgba(255,240,225,.2)' }}>
                <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: s.volume + '%', borderRadius: 4, background: '#f4ede4' }} />
                <Range value={s.volume} onChange={A.setVolume} />
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {isRadio
              ? (() => { const c = chip(true); return <span style={{ height: 36, padding: '0 14px', borderRadius: 18, border: `1px solid ${c.border}`, background: c.bg, color: c.color, fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 8, maxWidth: 360 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}><path d={out.kind === 'bt' ? 'M7 7l10 10-5 5V2l5 5L7 17' : out.kind === 'wired' ? 'M4 15v-3a8 8 0 0 1 16 0v3 M4 15h3v5H4z M17 15h3v5h-3z' : 'M4 9v6h4l5 4V5L8 9z M16 9a4 4 0 0 1 0 6 M19 6a8 8 0 0 1 0 12'} /></svg>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{outputLabel(out)}</span></span>; })()
              : Object.keys(s.zones).map((z) => { const c = chip(s.zones[z]); return <button key={z} onClick={() => A.set({ zones: { ...s.zones, [z]: !s.zones[z] } })} style={{ height: 36, padding: '0 14px', borderRadius: 18, border: `1px solid ${c.border}`, background: c.bg, color: c.color, fontSize: 14, cursor: 'pointer' }}>{z}</button>; })}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minHeight: 0 }}>
        <Tabs tabs={[['tv', 'טלוויזיה'], ['radio', 'רדיו'], ['spotify', 'ספוטיפיי']]} value={s.mediaTab} onChange={(v) => A.set({ mediaTab: v })} />
        {s.mediaTab === 'spotify' ? <SpotifyTab /> : s.mediaTab === 'tv' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span style={{ fontSize: 14, color: '#a89c8f', display: 'flex', alignItems: 'center', gap: 10 }}>ערוצים בשידור חי<span style={NC}>לא מחובר</span></span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
              {CHANNELS.map((c) => (
                <button key={c.id} onClick={() => play('tv', c.id)} style={{ ...item(s.np.kind === 'tv' && s.np.id === c.id), height: 92, borderRadius: 18, padding: '14px 16px', textAlign: 'right', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <span style={{ fontFamily: mono, fontSize: 13, color: '#a89c8f' }}>{c.num}</span><span style={{ fontSize: 18, fontWeight: 500 }}>{c.name}</span>
                </button>))}
            </div>
            <span style={{ fontSize: 14, color: '#a89c8f', marginTop: 6 }}>אפליקציות סטרימינג</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
              {APPS.map((a) => (
                <button key={a.id} onClick={() => play('app', a.id)} style={{ ...item(s.np.kind === 'app' && s.np.id === a.id), height: 84, borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 600, letterSpacing: '.02em', direction: 'ltr' }}>{a.name}</button>))}
            </div>
          </div>
        ) : <RadioTab item={item} sounding={sounding} playStation={playStation} stations={stations} />}
      </div>
    </div>
  );
}

const pill = { height: 40, padding: '0 18px', borderRadius: 20, fontSize: 15, display: 'inline-flex', alignItems: 'center' };
// No server controls Spotify any more: the tab opens the Spotify app itself on the tablet (APK only); the Back button returns here.
function SpotifyTab() {
  const [err, setErr] = useState('');
  const open = () => setErr(openApp('com.spotify.music') ? '' : 'ספוטיפיי לא מותקנת בטאבלט.');
  return (
    <div style={{ borderRadius: 18, border: '1px solid rgba(255,240,225,.12)', padding: '18px 20px', fontSize: 15, lineHeight: 1.6, color: '#d9cfc4', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
      {isNative() ? <>
        <span>ספוטיפיי מתנגנת באפליקציה של ספוטיפיי בטאבלט. כפתור "חזרה" של אנדרואיד מחזיר לכאן.</span>
        <button onClick={open} style={{ ...pill, border: 0, background: AMBER, color: '#14110f', fontWeight: 500, cursor: 'pointer' }}>פתח את ספוטיפיי</button>
        {err && <span style={{ color: '#f3b1ab' }}>{err}</span>}
      </> : <span>פתיחת ספוטיפיי זמינה רק באפליקציה בטאבלט.</span>}
    </div>);
}
