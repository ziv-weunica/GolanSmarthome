import React, { useEffect, useRef, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { Range, btnPrimary, mono, serif } from '../ui.jsx';
import { isNative, openApp, openUrl } from '../kiosk.js';
import * as sp from '../spotify.js';

// Media → ספוטיפיי: the big card is the player (album art, track, controls); the panel lists playlists and devices.
// Spotify plays on a Spotify Connect device (normally the Spotify app on the tablet); we are the remote.
const POLL_MS = 3000;
let playlistCache = null; // per app run; refreshed by the "רענן" button

export function useSpotify(active) {
  const { s, A } = useHome();
  const [player, setPlayer] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState(Date.now()); // when `player` was read (progress keeps moving locally)
  const connected = sp.isConnected() && !!s.spotify?.clientId;
  const timer = useRef(null);

  const refresh = async () => {
    const r = await sp.getPlayer();
    if (r.ok) { setPlayer(r.player); setAt(Date.now()); setErr(''); }
    else if (r.status === 401) { setPlayer(null); setErr(r.error); A.set({ spotify: { ...s.spotify, at: Date.now() } }); }
    else if (r.status !== 429) setErr(r.error);
  };
  useEffect(() => {
    if (!active || !connected) return undefined;
    let alive = true;
    const loop = async () => { if (!document.hidden) await refresh(); if (alive) timer.current = setTimeout(loop, POLL_MS); };
    loop();
    return () => { alive = false; clearTimeout(timer.current); };
  }, [active, connected, s.spotify?.at]); // eslint-disable-line

  // Every command: stop the radio if it plays (one sound at a time), then read the new state.
  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    try {
      if (s.np.kind === 'radio' && s.playing) A.setPlaying(false);
      const e = await fn();
      setErr(e || '');
      setTimeout(refresh, 400);
    } finally { setBusy(false); }
  };
  const playing = !!player?.playing;
  return {
    connected, player, err, busy,
    progress: player ? Math.min(player.duration, player.progress + (playing ? Date.now() - at : 0)) : 0,
    toggle: () => run(() => (playing ? sp.control('pause') : sp.play(undefined, s.spotify?.device))),
    next: () => run(() => sp.control('next')),
    prev: () => run(() => sp.control('previous')),
    playUri: (uri) => run(() => sp.play(uri, s.spotify?.device)),
    transfer: (d) => { A.set({ spotify: { ...s.spotify, device: d.name } }); return run(() => sp.transfer(d.id)); },
    volume: (v) => { setPlayer((p) => (p ? { ...p, device: { ...p.device, volume: v } } : p)); return sp.setVolume(v); },
  };
}

// Re-render every second while playing, so the progress bar moves between polls.
function useTick(on) {
  const [, set] = useState(0);
  useEffect(() => { if (!on) return undefined; const t = setInterval(() => set((x) => x + 1), 1000); return () => clearInterval(t); }, [on]);
}
const mmss = (ms) => { const t = Math.floor(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const round = { borderRadius: '50%', border: '1px solid rgba(var(--line-c),.25)', background: 'rgba(var(--shade-c),.4)', color: 'var(--text)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' };

// The big card on the media screen while the Spotify tab is open.
export function SpotifyNowPlaying({ sx }) {
  const p = sx.player;
  useTick(!!p?.playing);
  const vol = useRef(null);
  const [v, setV] = useState(null); // slider value while dragging
  useEffect(() => { setV(null); }, [p?.device?.id]);
  const onVol = (n) => { setV(n); clearTimeout(vol.current); vol.current = setTimeout(() => sx.volume(n), 300); };
  return (
    <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', background: 'var(--raised)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      {p?.art && <img src={p.art} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(28px) brightness(.55)', transform: 'scale(1.2)' }} />}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(var(--shade-c),.05) 0%,rgba(var(--shade-c),.5) 50%,rgba(var(--shade-c),.95) 100%)' }} />
      <div style={{ position: 'relative', padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {p?.art
          ? <img src={p.art} alt="" style={{ width: 210, height: 210, borderRadius: 18, objectFit: 'cover', boxShadow: '0 20px 50px rgba(0,0,0,.5)' }} />
          : <div style={{ width: 210, height: 210, borderRadius: 18, background: 'var(--panel)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><SpotifyLogo size={72} /></div>}
        <span style={{ fontSize: 13, letterSpacing: '.12em', color: 'var(--amber2)' }}>{!sx.connected ? 'ספוטיפיי · לא מחובר' : !p ? 'ספוטיפיי · לא מתנגן' : `${p.playing ? 'מתנגן עכשיו' : 'מושהה'} · ${p.device.name}`}</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: 38, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p?.title || 'ספוטיפיי'}</h2>
          <span style={{ fontSize: 16, color: 'var(--bright)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p?.artist || (sx.connected ? 'בוחרים פלייליסט מהרשימה' : 'מתחברים בצד שמאל')}</span>
        </div>
        {p && p.duration > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, direction: 'ltr', fontFamily: mono, fontSize: 12, color: 'var(--soft)' }}>
            <span>{mmss(sx.progress)}</span>
            <div style={{ flex: 1, height: 4, borderRadius: 2, background: 'rgba(var(--line-c),.2)' }}><div style={{ width: `${(sx.progress / p.duration) * 100}%`, height: '100%', borderRadius: 2, background: 'var(--text)' }} /></div>
            <span>{mmss(p.duration)}</span>
          </div>)}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: sx.connected ? 1 : 0.4, pointerEvents: sx.connected ? 'auto' : 'none' }}>
          <button onClick={sx.prev} style={{ ...round, width: 52, height: 52 }}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14l-10-7z" /></svg></button>
          <button onClick={sx.toggle} style={{ width: 72, height: 72, borderRadius: '50%', border: 0, background: AMBER, color: 'var(--on-amber)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: sx.busy ? 0.6 : 1 }}><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d={p?.playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4v16l13-8z'} /></svg></button>
          <button onClick={sx.next} style={{ ...round, width: 52, height: 52 }}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l10-7z" /></svg></button>
          {p?.device?.canVolume && p.device.volume != null && (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, marginRight: 10 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 9v6h4l5 4V5L8 9z M16 9a4 4 0 0 1 0 6" /></svg>
              <div style={{ position: 'relative', flex: 1, height: 8, borderRadius: 4, background: 'rgba(var(--line-c),.2)' }}>
                <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: (v ?? p.device.volume) + '%', borderRadius: 4, background: 'var(--text)' }} />
                <Range value={v ?? p.device.volume} onChange={onVol} />
              </div>
            </div>)}
        </div>
        {sx.err && <span style={{ fontSize: 14, color: '#f3b1ab' }}>{sx.err}</span>}
      </div>
    </div>
  );
}

const SpotifyLogo = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="#1ed760"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.6 14.4a.6.6 0 0 1-.9.2c-2.4-1.5-5.4-1.8-9-1a.6.6 0 1 1-.3-1.2c3.9-.9 7.2-.5 9.9 1.1.3.2.4.6.3.9zm1.2-2.7a.8.8 0 0 1-1 .3c-2.7-1.7-6.9-2.2-10.2-1.2a.8.8 0 1 1-.4-1.5c3.7-1.1 8.3-.6 11.4 1.4.3.2.4.7.2 1zm.1-2.8C14.7 9 9.4 8.8 6.3 9.7a.9.9 0 1 1-.5-1.8c3.5-1.1 9.4-.9 13.1 1.3a.9.9 0 0 1-1 1.7z" /></svg>
);

// First run: Client ID + login. Shown in the panel until connected.
function Setup() {
  const { s, A } = useHome();
  const [id, setId] = useState(s.spotify?.clientId || '');
  const [msg, setMsg] = useState(s.spotify?.msg || '');
  const native = isNative();
  const redirect = sp.redirectFor(native, window.location);
  const login = async () => {
    const clientId = id.trim();
    if (!/^[0-9a-f]{32}$/i.test(clientId)) { setMsg('Client ID הוא 32 תווים (ספרות ואותיות a–f), מהעמוד של האפליקציה בפורטל המפתחים.'); return; }
    A.set({ spotify: { ...s.spotify, clientId, msg: '' } });
    const url = await sp.startLogin(clientId, redirect);
    if (native) { if (!openUrl(url)) setMsg('לא הצלחתי לפתוח את הדפדפן להתחברות.'); else setMsg('ממשיכים בדפדפן. אחרי האישור חוזרים לכאן אוטומטית.'); }
    else window.location.assign(url);
  };
  const box = { borderRadius: 18, border: '1px solid rgba(var(--line-c),.12)', padding: '18px 20px', fontSize: 14, lineHeight: 1.7, color: 'var(--soft)', display: 'flex', flexDirection: 'column', gap: 12 };
  return (
    <div style={{ ...box, overflow: 'auto' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 17, color: 'var(--text)' }}><SpotifyLogo /> חיבור לספוטיפיי (פעם אחת)</span>
      <ol style={{ margin: 0, paddingInlineStart: 20 }}>
        <li>נכנסים ל־developer.spotify.com/dashboard עם חשבון הספוטיפיי (Premium) ויוצרים אפליקציה (Create app), עם Web API.</li>
        <li>ב־Redirect URIs מוסיפים בדיוק את הכתובת: <code dir="ltr" style={{ fontFamily: mono, fontSize: 12, color: 'var(--amber2)', userSelect: 'all' }}>{redirect}</code>
          {window.location.hostname === 'localhost' && <span style={{ color: '#f3b1ab' }}> (ספוטיפיי לא מקבלת localhost: פותחים את האפליקציה בכתובת 127.0.0.1 במקום)</span>}</li>
        <li>ב־User Management מוסיפים את חשבונות הספוטיפיי של מי שיתחבר.</li>
        <li>מעתיקים לכאן את ה־Client ID ולוחצים "התחבר".</li>
      </ol>
      <div style={{ display: 'flex', gap: 10 }}>
        <input dir="ltr" value={id} onChange={(e) => setId(e.target.value)} placeholder="Client ID" style={{ flex: 1, minWidth: 0, height: 40, borderRadius: 10, border: '1px solid rgba(var(--line-c),.12)', background: 'var(--raised)', color: 'var(--text)', padding: '0 12px', fontFamily: mono, fontSize: 13 }} />
        <button onClick={login} style={btnPrimary}>התחבר</button>
      </div>
      {msg && <span style={{ color: /ממשיכים/.test(msg) ? 'var(--soft)' : '#f3b1ab' }}>{msg}</span>}
    </div>
  );
}

// The panel beside the player: playlists to play, and where the sound goes.
export function SpotifyPanel({ sx }) {
  const { s, A } = useHome();
  const [lists, setLists] = useState(playlistCache);
  const [devices, setDevices] = useState(null); // null = picker closed
  const load = async () => { const l = await sp.getPlaylists(); playlistCache = l; setLists(l); };
  useEffect(() => { if (sx.connected && !playlistCache) load(); }, [sx.connected]); // eslint-disable-line
  if (!sx.connected) return <Setup />;
  const openDevices = async () => setDevices(await sp.getDevices());
  const cur = sx.player?.context;
  const ghost = { height: 34, padding: '0 12px', borderRadius: 17, border: '1px solid rgba(var(--line-c),.14)', background: 'transparent', color: 'var(--soft)', fontSize: 13, cursor: 'pointer', flex: 'none' };
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ flex: 1, fontSize: 14, color: 'var(--muted)' }}>הפלייליסטים שלי</span>
        <button onClick={devices ? () => setDevices(null) : openDevices} style={ghost}>{sx.player?.device?.name || s.spotify?.device || 'בחירת מכשיר'}</button>
        <button onClick={load} style={ghost}>רענן</button>
        <button onClick={() => { if (window.confirm('להתנתק מספוטיפיי?')) { sp.logout(); playlistCache = null; A.set({ spotify: { ...s.spotify, at: Date.now() } }); } }} style={ghost}>התנתק</button>
      </div>
      {devices && (
        <div style={{ borderRadius: 16, background: 'var(--panel)', padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {devices.map((d) => (
            <button key={d.id} onClick={() => { setDevices(null); sx.transfer(d); }} style={{ height: 44, borderRadius: 12, border: `1px solid ${d.is_active ? 'rgba(var(--amber-c),.6)' : 'transparent'}`, background: d.is_active ? 'rgba(var(--amber-c),.14)' : 'var(--raised)', color: 'var(--text)', fontSize: 15, textAlign: 'right', padding: '0 14px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{d.name}</span><span style={{ fontSize: 12, color: 'var(--muted)' }}>{d.type}</span>
            </button>))}
          {!devices.length && <span style={{ fontSize: 14, color: 'var(--soft)', padding: 6 }}>אין מכשירי ספוטיפיי פעילים. פותחים את אפליקציית ספוטיפיי בטאבלט פעם אחת, והיא תופיע כאן.</span>}
          {isNative() && <button onClick={() => openApp('com.spotify.music')} style={{ ...ghost, alignSelf: 'flex-start' }}>פתח את ספוטיפיי בטאבלט</button>}
        </div>)}
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: 72, gap: 10, alignContent: 'start' }}>
        {(lists || []).map((p) => { const on = p.uri === cur; return (
          <button key={p.uri} onClick={() => sx.playUri(p.uri)} style={{ borderRadius: 16, border: `1px solid ${on ? 'rgba(var(--amber-c),.6)' : 'rgba(var(--line-c),.08)'}`, background: on ? 'rgba(var(--amber-c),.14)' : 'var(--panel)', padding: 8, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'right', cursor: 'pointer', minWidth: 0 }}>
            {p.art ? <img src={p.art} alt="" loading="lazy" style={{ width: 54, height: 54, borderRadius: 10, objectFit: 'cover', flex: 'none' }} /> : <span style={{ width: 54, height: 54, borderRadius: 10, background: 'var(--raised)', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><SpotifyLogo /></span>}
            <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 15, fontWeight: 500, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
              {p.count != null && <span style={{ fontSize: 12, color: 'var(--muted)' }}>{p.count} שירים</span>}
            </span>
          </button>); })}
        {lists && !lists.length && <span style={{ fontSize: 14, color: 'var(--muted)' }}>לא נמצאו פלייליסטים בחשבון.</span>}
        {!lists && <span style={{ fontSize: 14, color: 'var(--muted)' }}>טוען…</span>}
      </div>
    </div>
  );
}

