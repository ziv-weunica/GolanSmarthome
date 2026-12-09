import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { DEFAULTS, STATIONS } from './data.js';
import { HA } from './ha.js';

const KEY = 'golan-smart-home/v1';
const load = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return DEFAULTS; } };
const Ctx = createContext(null);
const NO_SPOT = { state: '', title: '', artist: '', album: '', picture: '', source: '', sources: [], volume: null };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const useHome = () => useContext(Ctx);

const upd = (arr, id, patch) => arr.map((x) => (x.id === id ? { ...x, ...patch } : x));
function reducer(s, a) {
  switch (a.t) {
    case 'set': return { ...s, ...a.p };
    case 'light': return { ...s, lights: upd(s.lights, a.id, a.p) };
    case 'shade': return { ...s, shades: upd(s.shades, a.id, a.p) };
    case 'cam': return { ...s, cams: upd(s.cams, a.id, a.p) };
    case 'list': return { ...s, [a.k]: a.v };
    case 'ha': return { ...s, ha: { ...s.ha, ...a.p } };
    default: return s;
  }
}

export function HomeProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  const [status, setStatus] = useState('off'); // off | connecting | connected | error | auth
  const [liveCams, setLiveCams] = useState({}); // entity -> image url
  const haRef = useRef(null);
  const stRef = useRef(state); stRef.current = state;
  // Spotify (via the HA Spotify integration): live state of its media_player, not stored.
  const [spot, setSpotState] = useState(NO_SPOT);
  const spotRef = useRef(NO_SPOT);
  const setSpot = (v) => { spotRef.current = v; setSpotState(v); };
  const [spotErr, setSpotErr] = useState(''); // '' | 'not-found' | 'failed'
  const spotHold = useRef(0); // until then, HA's (polled, possibly stale) play state doesn't override a tap
  const onStatesRef = useRef(null);

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }, [state]);

  // Connect to Home Assistant whenever URL/token change.
  const { url, token } = state.ha;
  useEffect(() => {
    haRef.current?.close(); haRef.current = null;
    if (!url || !token) { setStatus('off'); return; }
    const base = url.replace(/\/+$/, '');
    const abs = (u) => (!u ? '' : /^https?:/.test(u) ? u : base + u);
    const onStates = (list) => {
      const s = stRef.current;
      for (const e of list) {
        const id = e.entity_id, at = e.attributes || {};
        const l = s.lights.find((x) => x.entity === id);
        if (l) dispatch({ t: 'light', id: l.id, p: { on: e.state === 'on', ...(at.brightness != null ? { level: Math.max(1, Math.round(at.brightness / 2.55)) } : {}) } });
        const sh = s.shades.find((x) => x.entity === id);
        if (sh && at.current_position != null) dispatch({ t: 'shade', id: sh.id, p: { pos: at.current_position } });
        const c = s.cams.find((x) => x.entity === id);
        if (c && at.entity_picture) setLiveCams((m) => ({ ...m, [id]: url.replace(/\/+$/, '') + at.entity_picture }));
        if (id === s.ha.alarmEntity) dispatch({ t: 'set', p: { armed: e.state.startsWith('armed') || e.state === 'triggered' } });
        if (id === s.ha.spotifyEntity) {
          setSpot({ state: e.state, title: at.media_title || '', artist: at.media_artist || '', album: at.media_album_name || '', picture: abs(at.entity_picture),
            source: at.source || '', sources: at.source_list || [], volume: at.volume_level ?? null });
          if (s.np.kind === 'spotify' && Date.now() > spotHold.current) dispatch({ t: 'set', p: { playing: e.state === 'playing', ...(at.volume_level != null ? { volume: Math.round(at.volume_level * 100) } : {}) } });
        }
        // Radio plays on the tablet itself and Spotify has its own entity, so the HA media player must not pause/resume them.
        if (id === s.ha.mediaEntity && s.np.kind !== 'radio' && s.np.kind !== 'spotify') dispatch({ t: 'set', p: { playing: e.state === 'playing', ...(at.volume_level != null ? { volume: Math.round(at.volume_level * 100) } : {}) } });
      }
    };
    onStatesRef.current = onStates;
    haRef.current = new HA({ url, token }, onStates, setStatus);
    return () => haRef.current?.close();
  }, [url, token]);
  // Spotify entity entered/changed in Settings while connected: fetch its state now.
  const spotEntity = state.ha.spotifyEntity || '';
  useEffect(() => {
    setSpot(NO_SPOT);
    if (status !== 'connected' || !spotEntity) return;
    haRef.current?.request({ type: 'get_states' }).then((l) => onStatesRef.current?.(l.filter((e) => e.entity_id === spotEntity))).catch(() => {});
  }, [spotEntity, status === 'connected']);

  // Radio: live stream on the tablet's own speaker. One <audio> for the whole app.
  const [radio, setRadio] = useState('idle'); // idle | loading | playing | error
  const audioRef = useRef(null);
  // Never start the radio by itself when the app opens (only after a tap or a scene).
  useEffect(() => { if (stRef.current.np.kind === 'radio') dispatch({ t: 'set', p: { playing: false } }); }, []);
  const radioUrl = state.np.kind === 'radio' && state.playing ? (STATIONS.find((x) => x.id === state.np.id)?.url || '') : '';
  useEffect(() => {
    let a = audioRef.current;
    if (!a) {
      a = audioRef.current = new Audio();
      a.preload = 'none';
      a.addEventListener('playing', () => setRadio('playing'));
      a.addEventListener('waiting', () => setRadio('loading'));
      a.addEventListener('error', () => {
        if (!a.getAttribute('src')) return; // error from clearing the source
        setRadio('error'); dispatch({ t: 'set', p: { playing: false } });
      });
    }
    if (!radioUrl) {
      a.pause(); a.removeAttribute('src'); a.load();
      setRadio((r) => (r === 'error' ? r : 'idle')); // keep the error visible after stopping
      return;
    }
    setRadio('loading');
    a.src = radioUrl;
    a.volume = stRef.current.volume / 100;
    a.play().catch((e) => {
      if (e.name === 'AbortError') return; // a newer station replaced this one
      // e.g. autoplay blocked; a broken stream also rejects here, after the 'error' event, so keep 'error'.
      setRadio((r) => (r === 'error' ? r : 'idle')); dispatch({ t: 'set', p: { playing: false } });
    });
  }, [radioUrl]);
  useEffect(() => { if (audioRef.current) audioRef.current.volume = state.volume / 100; }, [state.volume]);

  const api = useMemo(() => {
    const call = (d, s, data) => haRef.current?.call(d, s, data);
    const lightCall = (l, patch) => {
      if (!l.entity) return;
      if (patch.on === false) call('light', 'turn_off', { entity_id: l.entity });
      else call('light', 'turn_on', { entity_id: l.entity, brightness_pct: patch.level ?? l.level });
    };
    const A = {
      go: (screen) => dispatch({ t: 'set', p: { screen } }),
      set: (p) => dispatch({ t: 'set', p }),
      setLight(id, patch) {
        const l = stRef.current.lights.find((x) => x.id === id); if (!l) return;
        dispatch({ t: 'light', id, p: patch });
        if ('on' in patch || 'level' in patch) lightCall(l, { ...patch, on: patch.on ?? l.on });
      },
      allLightsOff() { stRef.current.lights.forEach((l) => A.setLight(l.id, { on: false })); },
      setShade(id, pos) {
        const x = stRef.current.shades.find((y) => y.id === id); if (!x) return;
        dispatch({ t: 'shade', id, p: { pos } });
        if (x.entity) call('cover', 'set_cover_position', { entity_id: x.entity, position: pos });
      },
      allShades(pos) { stRef.current.shades.forEach((x) => A.setShade(x.id, pos)); },
      setArmed(armed) {
        dispatch({ t: 'set', p: { armed } });
        const e = stRef.current.ha.alarmEntity;
        if (e) call('alarm_control_panel', armed ? 'alarm_arm_away' : 'alarm_disarm', { entity_id: e });
      },
      media(service, extra = {}) {
        const e = stRef.current.ha.mediaEntity;
        if (e) call('media_player', service, { entity_id: e, ...extra });
      },
      // Radio is handled by the tablet's <audio>; Spotify by its own HA entity; TV/apps go to the HA media player.
      setPlaying(playing) {
        dispatch({ t: 'set', p: { playing } });
        const k = stRef.current.np.kind;
        if (k === 'spotify') {
          spotHold.current = Date.now() + 8000;
          if (playing) A.spotifyPlay(() => A.spotify('media_play')); else A.spotify('media_pause');
        } else if (k !== 'radio') A.media(playing ? 'media_play' : 'media_pause');
      },
      setVolume(v) {
        dispatch({ t: 'set', p: { volume: v } });
        const k = stRef.current.np.kind;
        if (k === 'spotify') A.spotify('volume_set', { volume_level: v / 100 });
        else if (k !== 'radio') A.media('volume_set', { volume_level: v / 100 });
      },
      // --- Spotify (HA Spotify integration; Spotify Connect plays on the device named in Settings, i.e. the tablet) ---
      spotify(service, extra = {}) {
        const e = stRef.current.ha.spotifyEntity;
        return e ? call('media_player', service, { entity_id: e, ...extra }) : Promise.resolve(null);
      },
      // Moves Spotify to the tablet's device if it is elsewhere, then runs start().
      async spotifyPlay(start) {
        const dev = (stRef.current.ha.spotifyDevice || '').trim();
        const fail = (code) => { setSpotErr(code); spotHold.current = 0; dispatch({ t: 'set', p: { playing: false } }); };
        setSpotErr('');
        // HA refreshes Spotify's device list only every 5 minutes and silently ignores an unknown source
        // (it would then play on some other device). So if the tablet isn't listed, reload the Spotify
        // integration (fetches the devices again) and check once more; if it still isn't there, don't play.
        const listed = () => !dev || !spotRef.current.sources.length || spotRef.current.sources.includes(dev);
        if (!listed()) {
          const e = stRef.current.ha.spotifyEntity;
          await call('homeassistant', 'reload_config_entry', { entity_id: e });
          await sleep(4000);
          const l = await haRef.current?.request({ type: 'get_states' }).catch(() => null);
          if (l) onStatesRef.current?.(l.filter((x) => x.entity_id === e));
          if (!listed()) return fail('not-found');
        }
        if (dev && spotRef.current.source !== dev) {
          const r = await A.spotify('select_source', { source: dev });
          if (!r?.ok) return fail('failed');
          await sleep(1500); // let Spotify finish the transfer before starting playback
        }
        const r = await start();
        if (!r?.ok) fail('failed');
      },
      playSpotify(item) {
        spotHold.current = Date.now() + 8000;
        dispatch({ t: 'set', p: { np: { kind: 'spotify', id: item.id, type: item.type, name: item.title, thumb: item.thumb, stale: spotRef.current.title }, playing: true } });
        return A.spotifyPlay(() => A.spotify('play_media', { media_content_id: item.id, media_content_type: item.type }));
      },
      spotifyStep(d) { spotHold.current = Date.now() + 8000; A.spotify(d > 0 ? 'media_next_track' : 'media_previous_track'); },
      // The user's playlists, through HA's media browser.
      async spotifyPlaylists() {
        const ha = haRef.current, entity_id = stRef.current.ha.spotifyEntity;
        if (!ha || !entity_id) throw new Error('not configured');
        const base = stRef.current.ha.url.replace(/\/+$/, '');
        const b = (extra) => ha.request({ type: 'media_player/browse_media', entity_id, ...extra });
        const kids = (await b({})).children || [];
        const pl = kids.find((c) => /current_user_playlists/.test(`${c.media_content_id} ${c.media_content_type}`)) || kids.find((c) => /playlist/i.test(c.title));
        const list = pl ? (await b({ media_content_id: pl.media_content_id, media_content_type: pl.media_content_type })).children || [] : kids;
        return list.filter((c) => c.can_play).map((c) => ({ id: c.media_content_id, type: c.media_content_type, title: c.title,
          thumb: !c.thumbnail ? '' : /^https?:/.test(c.thumbnail) ? c.thumbnail : base + c.thumbnail }));
      },
      device(kind, id, p) { dispatch({ t: kind, id, p }); },
      list: (k, v) => dispatch({ t: 'list', k, v }),
      setHa: (p) => dispatch({ t: 'ha', p }),
      runScene(id) {
        const s = stRef.current, L = (fn) => s.lights.forEach((l) => { const p = fn(l); if (p) A.setLight(l.id, p); });
        const S = (fn) => s.shades.forEach((x) => { const p = fn(x); if (p != null) A.setShade(x.id, p); });
        const ROOMS_ON = (rooms, level) => (l) => (rooms.includes(l.room) ? { on: true, level } : null);
        const set = { scene: id };
        if (id === 'morning') { L((l) => (l.room === 'אוכל ומטבח' ? { on: true, level: 100 } : { on: false })); S(() => 100); A.setArmed(false); }
        if (id === 'away') { L(() => ({ on: false })); S(() => 0); A.setArmed(true); A.setPlaying(false); }
        if (id === 'evening') { L(ROOMS_ON(['סלון', 'מעבר ומרפסת'], 40)); S((x) => (x.id === 1 ? 30 : null)); Object.assign(set, { np: { kind: 'radio', id: 'glz' }, playing: true }); }
        if (id === 'cinema') { L((l) => (l.id === 3 ? { on: true, level: 15 } : { on: false })); S((x) => (x.id === 1 ? 0 : null)); Object.assign(set, { np: { kind: 'app', id: 'nf' }, mediaTab: 'tv', playing: true }); A.media('media_play'); }
        if (id === 'dinner') L(ROOMS_ON(['סלון', 'אוכל ומטבח', 'מעבר ומרפסת'], 70));
        if (id === 'night') { L((l) => (l.id === 14 ? { on: true, level: 30 } : { on: false })); S(() => 0); A.setArmed(true); A.setPlaying(false); }
        dispatch({ t: 'set', p: set });
      },
    };
    return A;
  }, []);

  // Leaving Spotify for radio/TV/apps pauses it, so two things never play at once.
  const prevKind = useRef(state.np.kind);
  useEffect(() => {
    if (prevKind.current === 'spotify' && state.np.kind !== 'spotify' && spotRef.current.state === 'playing') api.spotify('media_pause');
    prevKind.current = state.np.kind;
  }, [state.np.kind]);

  return <Ctx.Provider value={{ s: state, A: api, status, liveCams, radio, spot, spotErr }}>{children}</Ctx.Provider>;
}
