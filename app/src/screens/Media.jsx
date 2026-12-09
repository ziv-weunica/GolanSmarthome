import React, { useEffect, useState } from 'react';
import { useHome } from '../store.jsx';
import { APPS, CHANNELS, STATIONS, AMBER } from '../data.js';
import { Range, Tabs, chip, mono, serif, sel } from '../ui.jsx';

// Spotify info is "fresh" once HA reports a song other than the one playing before the playlist was tapped.
const spotFresh = (np, spot) => !!spot?.title && spot.title !== np.stale;
export function npInfo(np, spot) {
  if (np.kind === 'spotify') return spotFresh(np, spot)
    ? { kind: 'ספוטיפיי', title: spot.title, sub: [spot.artist, spot.album].filter(Boolean).join(' · ') }
    : { kind: 'ספוטיפיי', title: np.name || 'ספוטיפיי', sub: 'פלייליסט' };
  if (np.kind === 'radio') { const r = STATIONS.find((x) => x.id === np.id) || STATIONS[0]; return { kind: 'רדיו · ' + r.freq, title: r.name, sub: r.genre }; }
  if (np.kind === 'tv') { const c = CHANNELS.find((x) => x.id === np.id) || CHANNELS[0]; return { kind: 'טלוויזיה · ערוץ ' + c.num, title: c.name, sub: 'שידור חי · טלוויזיה בסלון' }; }
  const a = APPS.find((x) => x.id === np.id) || APPS[0]; return { kind: 'סטרימינג', title: a.name, sub: 'ממשיכים לצפות · טלוויזיה בסלון' };
}
const round = { borderRadius: '50%', border: '1px solid rgba(255,240,225,.25)', background: 'rgba(20,17,15,.4)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' };

export default function Media() {
  const { s, A, radio, spot, spotErr } = useHome();
  const info = npInfo(s.np, spot);
  const isRadio = s.np.kind === 'radio', isSpotify = s.np.kind === 'spotify';
  const cover = isSpotify && ((spotFresh(s.np, spot) && spot.picture) || s.np.thumb || spot.picture);
  // Radio streams on the tablet's speaker (see store.jsx); TV and apps go to the HA media player.
  const play = (kind, id) => { A.set({ np: { kind, id }, playing: true }); if (kind !== 'radio') A.media('media_play'); };
  const step = (d) => {
    if (isSpotify) return A.spotifyStep(d);
    const list = isRadio ? STATIONS : s.np.kind === 'tv' ? CHANNELS : APPS;
    const i = list.findIndex((x) => x.id === s.np.id);
    play(s.np.kind, list[(i + d + list.length) % list.length].id);
    if (!isRadio) A.media(d > 0 ? 'media_next_track' : 'media_previous_track');
  };
  const stateLabel = (isRadio && radio === 'error') || (isSpotify && spotErr) ? 'לא זמין · '
    : isRadio && s.playing && radio === 'loading' ? 'מתחבר לשידור… · '
    : s.playing ? 'מתנגן עכשיו · ' : 'מושהה · ';
  const item = (on) => { const c = sel(on); return { border: `1px solid ${c.border}`, background: c.bg, cursor: 'pointer' }; };
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1fr 1.1fr', gap: 18 }}>
      <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', background: '#2a2420', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
        <img src={cover || `${import.meta.env.BASE_URL}assets/family-sunset.jpeg`} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: cover ? '50% 30%' : '50% 18%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(20,17,15,.1) 0%,rgba(20,17,15,.55) 45%,rgba(20,17,15,.96) 100%)' }} />
        <div style={{ position: 'relative', padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <span style={{ fontSize: 13, letterSpacing: '.12em', color: '#f6c38a' }}>{stateLabel}{info.kind}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><h2 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: 44, lineHeight: 1.05 }}>{info.title}</h2><span style={{ fontSize: 16, color: '#e9dfd3' }}>{info.sub}</span></div>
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
            {isSpotify
              ? <SpotifyDevice />
              : isRadio
              ? (() => { const c = chip(true); return <span style={{ height: 36, padding: '0 14px', borderRadius: 18, border: `1px solid ${c.border}`, background: c.bg, color: c.color, fontSize: 14, display: 'inline-flex', alignItems: 'center' }}>רמקול הטאבלט</span>; })()
              : Object.keys(s.zones).map((z) => { const c = chip(s.zones[z]); return <button key={z} onClick={() => A.set({ zones: { ...s.zones, [z]: !s.zones[z] } })} style={{ height: 36, padding: '0 14px', borderRadius: 18, border: `1px solid ${c.border}`, background: c.bg, color: c.color, fontSize: 14, cursor: 'pointer' }}>{z}</button>; })}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minHeight: 0 }}>
        <Tabs tabs={[['tv', 'טלוויזיה'], ['radio', 'רדיו'], ['spotify', 'ספוטיפיי']]} value={s.mediaTab} onChange={(v) => A.set({ mediaTab: v })} />
        {s.mediaTab === 'spotify' ? <SpotifyTab item={item} /> : s.mediaTab === 'tv' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span style={{ fontSize: 14, color: '#a89c8f' }}>ערוצים בשידור חי</span>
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
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {STATIONS.map((r) => (
              <button key={r.id} onClick={() => play('radio', r.id)} style={{ ...item(s.np.kind === 'radio' && s.np.id === r.id), height: 72, borderRadius: 18, padding: '0 20px', display: 'flex', alignItems: 'center', gap: 16, textAlign: 'right' }}>
                <span style={{ width: 44, height: 44, borderRadius: 12, background: '#2a2420', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: serif, fontSize: 20, color: AMBER }}>{r.name[0]}</span>
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 17, fontWeight: 500 }}>{r.name}</span><span style={{ fontSize: 13, color: '#a89c8f' }}>{r.genre}</span></span>
                <span style={{ fontFamily: mono, fontSize: 14, color: '#d9cfc4', direction: 'ltr' }}>{r.freq}</span>
              </button>))}
          </div>
        )}
      </div>
    </div>
  );
}

const pill = { height: 36, padding: '0 14px', borderRadius: 18, fontSize: 14, display: 'inline-flex', alignItems: 'center' };
// Where Spotify is playing (Spotify Connect device), with a button to bring it to the tablet.
function SpotifyDevice() {
  const { s, A, spot } = useHome();
  const dev = (s.ha.spotifyDevice || '').trim(), here = spot.source || dev || 'ספוטיפיי';
  const on = chip(true), off = chip(false);
  return (<>
    <span style={{ ...pill, border: `1px solid ${on.border}`, background: on.bg, color: on.color }}>{dev && here === dev ? 'רמקול הטאבלט' : here}</span>
    {dev && spot.source && spot.source !== dev && (
      <button onClick={() => A.spotifyPlay(() => A.spotify('media_play'))} style={{ ...pill, border: `1px solid ${off.border}`, background: off.bg, color: off.color, cursor: 'pointer' }}>העבר לטאבלט</button>)}
  </>);
}

const ERRS = {
  'not-found': 'הטאבלט לא מופיע כרגע במכשירים של ספוטיפיי. פתחו את אפליקציית ספוטיפיי בטאבלט ונסו שוב.',
  failed: 'ספוטיפיי לא הצליח להתחיל לנגן. נסו שוב.',
};
function SpotifyTab({ item }) {
  const { s, A, status, spotErr } = useHome();
  const [lists, setLists] = useState(null); // null = loading, 'error', or the playlists
  const ready = status === 'connected' && !!s.ha.spotifyEntity;
  const load = () => { setLists(null); A.spotifyPlaylists().then(setLists, () => setLists('error')); };
  useEffect(() => { if (ready) load(); }, [ready, s.ha.spotifyEntity]); // eslint-disable-line
  const note = (text, extra) => (
    <div style={{ borderRadius: 18, border: '1px solid rgba(255,240,225,.12)', padding: '18px 20px', fontSize: 15, lineHeight: 1.6, color: '#d9cfc4', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>{text}{extra}</div>);
  if (!ready) return note('כדי לנגן מספוטיפיי: חברו את Home Assistant, הוסיפו בו את השילוב של Spotify, והזינו בהגדרות את ישות הספוטיפיי ואת שם הטאבלט בספוטיפיי.',
    <button onClick={() => A.go('settings')} style={{ ...pill, border: `1px solid ${AMBER}`, background: 'transparent', color: AMBER, cursor: 'pointer' }}>להגדרות</button>);
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {spotErr && <div style={{ borderRadius: 14, background: 'rgba(229,83,75,.14)', color: '#f3b1ab', padding: '10px 14px', fontSize: 14 }}>{ERRS[spotErr] || ERRS.failed}</div>}
      <span style={{ fontSize: 14, color: '#a89c8f' }}>הפלייליסטים שלי</span>
      {lists === null ? note('טוען פלייליסטים…')
        : lists === 'error' ? note('לא הצלחנו לטעון את הפלייליסטים מספוטיפיי.', <button onClick={load} style={{ ...pill, border: `1px solid ${AMBER}`, background: 'transparent', color: AMBER, cursor: 'pointer' }}>נסו שוב</button>)
        : !lists.length ? note('לא נמצאו פלייליסטים בחשבון הספוטיפיי.')
        : (
          <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 10, alignContent: 'start' }}>
            {lists.map((p) => (
              <button key={p.id} onClick={() => A.playSpotify(p)} style={{ ...item(s.np.kind === 'spotify' && s.np.id === p.id), height: 72, borderRadius: 18, padding: '0 10px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right', color: 'inherit', font: 'inherit' }}>
                {p.thumb ? <img src={p.thumb} alt="" style={{ width: 52, height: 52, borderRadius: 10, objectFit: 'cover', flex: 'none' }} />
                  : <span style={{ width: 52, height: 52, borderRadius: 10, background: '#2a2420', flex: 'none' }} />}
                <span style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</span>
              </button>))}
          </div>)}
    </div>);
}
