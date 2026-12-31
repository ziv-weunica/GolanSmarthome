import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { DEFAULTS, STATIONS } from './data.js';
import { migrate } from './migrate.js';
import { readChannels } from './tv.js';
import { cmdUrl, get, normMac, probe, scan, statusMac, statusUrl, validIp } from './shelly.js';
import { relocate, revertPatch, rowPatch } from './poll.js';
import { sceneActions } from './scenes.js';
import { dueRules } from './schedule.js';
import * as spotify from './spotify.js';
import * as nuki from './nuki.js';
import * as cloudPhotos from './photos.js';
import { figuresPack } from './figures/pack.js';
import { housePack } from './house/pack.js';
import { skinNow } from './house/rules.js';
import { REFRESH_MS, RETRY_MS, STALE_MS, parseWeather, weatherUrl } from './weather.js';
import { canLan, isNative, takeLink } from './kiosk.js';

const KEY = 'golan-smart-home/v1';
const load = () => { try { return { ...DEFAULTS, ...migrate(JSON.parse(localStorage.getItem(KEY) || '{}')) }; } catch { return DEFAULTS; } };
const Ctx = createContext(null);
export const useHome = () => useContext(Ctx);

const POLL_MS = 3000, IDLE_POLL_MS = 15000; // idle = screensaver shown or app in background
// After a command, polling doesn't overwrite that row for a moment (a status reply already on its way
// would flip the switch back). Shades move for many seconds, so they are held longer.
const HOLD_LIGHT_MS = 1500, HOLD_SHADE_MS = 30000, SEND_DEBOUNCE_MS = 150;
// A device with a known MAC that stops answering (2 polls in a row) starts a network search for it, at most once a minute.
const SEARCH_GAP_MS = 60000, MISSES_BEFORE_SEARCH = 2;

const upd = (arr, id, patch) => arr.map((x) => (x.id === id ? { ...x, ...patch } : x));
// Applies {id: patch} to rows; returns the same array when nothing changed (no re-render, no save).
const merge = (arr, m) => {
  let changed = false;
  const out = arr.map((x) => { const p = m[x.id]; if (!p || Object.keys(p).every((k) => x[k] === p[k])) return x; changed = true; return { ...x, ...p }; });
  return changed ? out : arr;
};
function reducer(s, a) {
  switch (a.t) {
    case 'set': return { ...s, ...a.p };
    case 'light': return { ...s, lights: upd(s.lights, a.id, a.p) };
    case 'shade': return { ...s, shades: upd(s.shades, a.id, a.p) };
    case 'cam': return { ...s, cams: upd(s.cams, a.id, a.p) };
    case 'list': return { ...s, [a.k]: a.v };
    case 'admin': return { ...s, admin: { ...s.admin, ...a.p } };
    case 'net': return { ...s, net: { ...s.net, ...a.p } };
    case 'poll': {
      const lights = merge(s.lights, a.p.lights || {}), shades = merge(s.shades, a.p.shades || {});
      return lights === s.lights && shades === s.shades ? s : { ...s, lights, shades };
    }
    default: return s;
  }
}

// A picture pack: the kept one at once, then checked at the server now and once a day. { pack, err, busy, refresh, load }
function usePack(src, wanted, url, at) {
  const [st, setSt] = useState({ pack: null, err: '', busy: false });
  const act = useRef({ refresh() {}, load: async () => ({ ok: false, error: '' }) });
  useEffect(() => {
    if (!wanted) return undefined;
    let stop = false, t = null, busy = false, pack = null;
    const tick = async () => {
      if (busy) return;
      clearTimeout(t); const key = cloudPhotos.getKey();
      if (!url || !key) { setSt({ pack, err: 'קודם מתחברים לשרת: מסך הבית ← מקור ← שירות הענן', busy: false }); return; }
      busy = true; setSt((f) => ({ ...f, busy: true }));
      const had = pack, r = await src.fetch(url, key, pack);
      busy = false; if (stop) return;
      if (r.ok && pack === had) pack = r.pack; // a file loaded meanwhile stays
      setSt({ pack, err: r.ok ? '' : r.error, busy: false });
      t = setTimeout(tick, r.ok ? 86400000 : 600000);
    };
    act.current = { refresh: tick, load: async (text) => { const r = await src.fromText(text); if (r.ok && !stop) { pack = r.pack; setSt((f) => ({ ...f, pack, err: '' })); } return r; } };
    src.kept().then((p) => { if (stop) return; pack ||= p; if (pack) setSt((f) => ({ ...f, pack })); tick(); });
    window.addEventListener('online', tick);
    return () => { stop = true; clearTimeout(t); window.removeEventListener('online', tick); };
  }, [wanted, url, at]); // eslint-disable-line
  return { ...st, refresh: () => act.current.refresh(), load: (text) => act.current.load(text) };
}

export function HomeProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  const stRef = useRef(state); stRef.current = state;
  const lan = canLan();

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }, [state]);

  // --- Shelly: generation per IP (from /shelly), cached; forgotten when the device stops answering. ---
  const genRef = useRef({});
  const holdRef = useRef({}); // 'l:<id>' | 's:<id>' -> time until polling may overwrite the row again
  const idleRef = useRef(false);
  const wakeRef = useRef(() => {});
  // Finding devices again after the router gave them new IPs (power cut): scan the network for the
  // MACs of the rows and move each row to the IP its device answers at now.
  const searchRef = useRef({ busy: false, last: 0 });
  const missRef = useRef({}); // row key -> polls in a row without an answer from its device
  const macAtRef = useRef({}); // ip -> MAC of the device that last answered there
  const search = async () => {
    const sr = searchRef.current;
    if (!lan || sr.busy || Date.now() - sr.last < SEARCH_GAP_MS) return;
    sr.busy = true;
    try {
      const found = {};
      await scan(stRef.current.net?.prefix ?? '10.100.102', (ip, info) => { const m = normMac(info.mac); if (m) found[m] = ip; }, { concurrency: 24, timeoutMs: 1200 });
      const s = stRef.current, p = relocate(s.lights, s.shades, found);
      if (Object.keys(p.lights).length || Object.keys(p.shades).length) {
        Object.values(found).forEach((ip) => delete genRef.current[ip]);
        dispatch({ t: 'poll', p });
        wakeRef.current();
      }
    } finally { sr.busy = false; sr.last = Date.now(); }
  };
  const genOf = async (ip) => {
    if (genRef.current[ip]) return genRef.current[ip];
    const info = await probe(ip, 2500);
    if (info) genRef.current[ip] = info.gen;
    return info?.gen || 0;
  };

  // Poll loop: one status request per device IP (a 2-channel device serves several rows).
  useEffect(() => {
    if (!lan) return undefined;
    let alive = true, timer = null;
    const busy = new Set(); // IPs with a status request in flight
    // Each device's result is applied as soon as it arrives, so one slow or dead device doesn't delay the others.
    const tick = async () => {
      const s = stRef.current, groups = {}, cleared = { lights: {}, shades: {} };
      const add = (key, hold, row) => {
        if (!validIp(row.ip)) { if (row.online) cleared[key][row.id] = { online: false }; return; }
        (groups[row.ip] ||= []).push({ key, hold: hold + row.id, row });
      };
      s.lights.forEach((l) => add('lights', 'l:', l));
      s.shades.forEach((x) => add('shades', 's:', x));
      dispatch({ t: 'poll', p: cleared });
      // Not awaited: the next tick comes on time; an IP whose request is still running is skipped.
      Object.entries(groups).forEach(async ([ip, rows]) => {
        if (busy.has(ip)) return;
        busy.add(ip);
        try { await pollIp(ip, rows); } finally { busy.delete(ip); }
      });
    };
    const pollIp = async (ip, rows) => {
      const gen = await genOf(ip);
      const json = gen ? await get(statusUrl(ip, gen)) : null;
      if (!json) delete genRef.current[ip];
      if (!alive) return;
      const now = Date.now(), p = { lights: {}, shades: {} }, mac = statusMac(json);
      if (mac) macAtRef.current[ip] = mac;
      let lost = false;
      for (const { key, hold, row } of rows) {
        // Another device answers at this IP (the router moved them around): the row's device is lost, not online.
        const other = json && mac && row.mac && row.mac !== mac;
        if (!json || other) {
          p[key][row.id] = { online: false };
          missRef.current[hold] = (missRef.current[hold] || 0) + 1;
          if (row.mac && missRef.current[hold] >= MISSES_BEFORE_SEARCH) lost = true;
          continue;
        }
        missRef.current[hold] = 0;
        // Learn the device's MAC the first time it answers, so it can be found again if its IP changes.
        p[key][row.id] = { ...rowPatch(row, key === 'shades', json, gen, (holdRef.current[hold] || 0) > now), ...(mac && !row.mac ? { mac } : {}) };
      }
      dispatch({ t: 'poll', p });
      if (lost) search();
    };
    const loop = async () => {
      timer = null; wakeRef.current = () => {};
      await tick();
      if (!alive) return;
      timer = setTimeout(loop, idleRef.current || document.hidden ? IDLE_POLL_MS : POLL_MS);
      wakeRef.current = () => { if (timer) { clearTimeout(timer); timer = setTimeout(loop, 0); } };
    };
    const onVis = () => { if (!document.hidden) wakeRef.current(); };
    document.addEventListener('visibilitychange', onVis);
    loop();
    return () => { alive = false; clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); };
  }, []); // eslint-disable-line

  // Commands: the row's latest state is sent shortly after the last change (a dragged slider sends once).
  // Fire and forget: a device that doesn't answer is marked offline, nothing is thrown.
  const sendTimers = useRef({});
  const stopRef = useRef({}); // when a shutter was last told to stop
  const prevRef = useRef({}); // row values before the first command of a burst, restored if it fails
  const send = (kindKey, id, before) => {
    if (!lan) return;
    const k = kindKey + id, cover = kindKey === 's:';
    if (!(k in prevRef.current)) prevRef.current[k] = before;
    holdRef.current[k] = Date.now() + 60000; // until the command is answered
    clearTimeout(sendTimers.current[k]);
    sendTimers.current[k] = setTimeout(async () => {
      const s = stRef.current, key = cover ? 'shades' : 'lights';
      const row = s[key].find((x) => x.id === id);
      const prev = prevRef.current[k]; delete prevRef.current[k];
      if (!row || !validIp(row.ip)) { delete holdRef.current[k]; return; }
      // Its IP now belongs to another device: send nothing (it would switch the wrong one), look for it instead.
      const there = macAtRef.current[row.ip];
      if (row.mac && there && there !== row.mac) { delete holdRef.current[k]; dispatch({ t: 'poll', p: { [key]: { [id]: revertPatch(prev) } } }); search(); return; }
      const sentAt = Date.now();
      const kind = cover ? 'cover' : row.kind === 'switch' ? 'switch' : 'light';
      const gen = await genOf(row.ip);
      const r = gen ? await get(cmdUrl({ ip: row.ip, ch: row.ch, gen }, kind, cover ? { pos: row.pos } : { on: row.on, level: row.level })) : null;
      if (stopRef.current[k] >= sentAt) return; // stopped meanwhile: the real position comes from the poll
      holdRef.current[k] = Date.now() + (cover ? HOLD_SHADE_MS : HOLD_LIGHT_MS);
      // Failed: show what the device most likely still does (the state before the command), marked offline.
      if (!r && !(k in prevRef.current)) dispatch({ t: 'poll', p: { [key]: { [id]: revertPatch(prev) } } });
      else if (!r) dispatch({ t: 'poll', p: { [key]: { [id]: { online: false } } } });
    }, SEND_DEBOUNCE_MS);
  };

  // Overall connection state for the sidebar and Settings.
  const status = useMemo(() => {
    if (!lan) return 'web';
    const rows = [...state.lights, ...state.shades].filter((x) => validIp(x.ip));
    if (!rows.length) return 'none';
    const on = rows.filter((x) => x.online).length;
    return on === rows.length ? 'ok' : on ? 'partial' : 'offline';
  }, [state.lights, state.shades]); // eslint-disable-line

  // Spotify login coming back: a golan-smarthome:// link (APK) or ?code=…&state=… on the page (web).
  useEffect(() => {
    const done = async (url) => {
      const cb = spotify.parseCallback(url); if (!cb) return;
      const msg = await spotify.finishLogin(cb);
      const sp0 = stRef.current.spotify || {};
      dispatch({ t: 'set', p: { screen: 'media', mediaTab: 'spotify', spotify: { ...sp0, msg, at: Date.now() } } });
    };
    if (isNative()) {
      done(takeLink());
      const onLink = (e) => done(takeLink() || e.detail); // takeLink also clears the native copy
      window.addEventListener('golan-link', onLink);
      return () => window.removeEventListener('golan-link', onLink);
    }
    if (spotify.parseCallback(window.location.href)) {
      const href = window.location.href;
      const u = new URL(href); ['code', 'state', 'error'].forEach((k) => u.searchParams.delete(k));
      window.history.replaceState(null, '', u.pathname + u.search + u.hash);
      done(href);
    }
    return undefined;
  }, []);

  // Radio: live stream on the tablet's own speaker. One <audio> for the whole app.
  const [radio, setRadio] = useState('idle'); // idle | loading | playing | error
  const audioRef = useRef(null);
  // Never start the radio by itself when the app opens (only after a tap or a scene).
  useEffect(() => { if (stRef.current.np.kind === 'radio') dispatch({ t: 'set', p: { playing: false } }); }, []);
  const radioUrl = state.np.kind === 'radio' && state.playing ? (state.np.url || STATIONS.find((x) => x.id === state.np.id)?.url || '') : '';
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

  // Nuki lock (Nuki Web, cloud): state every 30 s (2 min while the screensaver is on), every 2 s for
  // 20 s after a command so the change shows quickly. lock = the chosen lock's record, or null.
  const [lock, setLock] = useState(null);
  const [lockErr, setLockErr] = useState('');
  const lockFast = useRef(0), lockTick = useRef(() => {});
  const lockId = state.nuki?.lockId || '';
  useEffect(() => {
    if (!lockId) { setLock(null); setLockErr(''); return undefined; }
    let stop = false, t = null;
    const tick = async () => {
      clearTimeout(t);
      const r = await nuki.getLocks();
      if (stop) return;
      if (r.ok) { setLock(r.locks.find((x) => x.id === lockId) || null); setLockErr(r.locks.some((x) => x.id === lockId) ? '' : 'המנעול לא נמצא בחשבון'); }
      else setLockErr(r.error);
      t = setTimeout(tick, Date.now() < lockFast.current ? 2000 : idleRef.current ? 120000 : 30000);
    };
    lockTick.current = tick;
    tick();
    return () => { stop = true; clearTimeout(t); lockTick.current = () => {}; };
  }, [lockId]);

  const apiRef = useRef(null); // the actions object below, for the schedule timer
  // Schedules: every 20 s, runs the active rules whose minute came since the last check. Starts from "now"
  // (nothing missed while the app was closed is run later); a gap of more than 10 min is not caught up.
  useEffect(() => {
    let last = new Date();
    const t = setInterval(() => {
      const now = new Date(), from = new Date(Math.max(last.getTime(), now.getTime() - 600000));
      last = now;
      const s = stRef.current;
      for (const r of dueRules(s.schedules, from, now, s.city)) apiRef.current.runRule(r);
    }, 20000);
    return () => clearInterval(t);
  }, []);

  // Family photos (cloud): the list every minute (5 min on the screensaver); new ones are downloaded in the
  // background. cloud.photos = the ones kept on the tablet, newest first; total = on the server.
  const [cloud, setCloud] = useState({ ready: false, photos: [], all: [], err: '' });
  const cloudTick = useRef(async () => {});
  const cloudOn = state.photos?.source === 'cloud', cloudUrl = state.photos?.url || '', cloudAt = state.photos?.at || 0;
  useEffect(() => {
    if (!cloudOn) return undefined;
    let stop = false, t = null, busy = false, again = false, list = cloudUrl && cloudPhotos.getKey() ? cloudPhotos.savedList() : [], kept = [];
    const put = (p = {}) => { if (!stop) { const have = new Set(kept); setCloud((c) => ({ ...c, all: list, photos: list.filter((x) => have.has(x.id)), ...p })); } };
    const tick = async () => {
      if (busy) { again = true; return; }
      clearTimeout(t); busy = true;
      const key = cloudPhotos.getKey();
      if (cloudUrl && key) {
        const r = await cloudPhotos.fetchList(cloudUrl, key);
        if (stop) return;
        if (r.ok) list = r.photos;
        put({ err: r.ok ? '' : r.error });
        if (r.ok) await cloudPhotos.sync(cloudUrl, list, (ids) => { kept = ids; put(); }, () => stop);
      }
      busy = false;
      if (stop) return;
      const now = again; again = false;
      t = setTimeout(tick, now ? 0 : idleRef.current ? 300000 : 60000);
    };
    cloudTick.current = tick;
    cloudPhotos.keptIds().then((ids) => { kept = ids; put({ ready: true, err: '' }); tick(); });
    window.addEventListener('online', tick);
    return () => { stop = true; clearTimeout(t); window.removeEventListener('online', tick); cloudTick.current = async () => {}; };
  }, [cloudOn, cloudUrl, cloudAt]);

  // Private picture packs (packs.js): the couple of the screensaver, and the model of our home for the "הבית" skin.
  const figures = usePack(figuresPack, state.prefs?.saverKind === 'figures', cloudUrl, cloudAt);
  const house = usePack(housePack, state.skin === 'house', cloudUrl, cloudAt);
  const packRef = useRef({}); packRef.current = { figures, house };

  // Weather for the chosen city, every 30 min (sooner after a failure). A reading older than 3 h is hidden.
  const [weather, setWeather] = useState(null);
  useEffect(() => {
    let stop = false, t = null, at = 0;
    setWeather(null); // another city's reading must not stay on screen
    const tick = async () => {
      clearTimeout(t);
      const w = parseWeather(await get(weatherUrl(state.city), 8000));
      if (stop) return;
      if (w) { at = Date.now(); setWeather(w); }
      else if (Date.now() - at > STALE_MS) setWeather(null);
      t = setTimeout(tick, w ? REFRESH_MS : RETRY_MS);
    };
    const onOnline = () => tick();
    window.addEventListener('online', onOnline);
    tick();
    return () => { stop = true; clearTimeout(t); window.removeEventListener('online', onOnline); };
  }, [state.city]);

  const api = useMemo(() => {
    const A = {
      go: (screen) => dispatch({ t: 'set', p: { screen } }),
      set: (p) => dispatch({ t: 'set', p }),
      setLight(id, patch) {
        const l = stRef.current.lights.find((x) => x.id === id); if (!l) return;
        dispatch({ t: 'light', id, p: patch });
        if ('on' in patch || 'level' in patch) send('l:', id, { on: l.on, level: l.level });
      },
      allLightsOff() { stRef.current.lights.forEach((l) => A.setLight(l.id, { on: false })); },
      setShade(id, pos) {
        const x = stRef.current.shades.find((y) => y.id === id); if (!x) return;
        dispatch({ t: 'shade', id, p: { pos } });
        send('s:', id, { pos: x.pos });
      },
      // Stops a moving shutter where it is; the next poll reads the real position.
      async stopShade(id) {
        const x = stRef.current.shades.find((y) => y.id === id), k = 's:' + id;
        if (!x || !lan || !validIp(x.ip)) return;
        clearTimeout(sendTimers.current[k]); delete prevRef.current[k];
        const there = macAtRef.current[x.ip];
        if (x.mac && there && there !== x.mac) { search(); return; }
        stopRef.current[k] = Date.now();
        const gen = await genOf(x.ip);
        const r = gen ? await get(cmdUrl({ ip: x.ip, ch: x.ch, gen }, 'cover', { stop: true })) : null;
        holdRef.current[k] = Date.now() + (r ? HOLD_LIGHT_MS : 0);
        if (!r) dispatch({ t: 'poll', p: { shades: { [id]: { online: false } } } });
      },
      allShades(pos) { stRef.current.shades.forEach((x) => A.setShade(x.id, pos)); },
      // The alarm is not connected to anything: local state only.
      setArmed(armed) { dispatch({ t: 'set', p: { armed } }); },
      setPlaying(playing) { dispatch({ t: 'set', p: { playing } }); },
      setVolume(v) { dispatch({ t: 'set', p: { volume: v } }); },
      device(kind, id, p) { dispatch({ t: kind, id, p }); },
      list: (k, v) => dispatch({ t: 'list', k, v }),
      setAdmin: (p) => dispatch({ t: 'admin', p }),
      setNet: (p) => dispatch({ t: 'net', p }),
      // Screensaver shown: poll slowly; closed: poll right away.
      setIdle(idle) { const was = idleRef.current; idleRef.current = !!idle; if (was && !idle) wakeRef.current(); },
      // Nuki: 'lock' | 'unlock' | 'unlatch'. Resolves to { ok, error }. The PIN for opening is asked by the UI.
      async lockAction(action) {
        const id = stRef.current.nuki?.lockId; if (!id) return { ok: false, error: 'לא נבחר מנעול' };
        const r = await nuki.lockAction(id, action);
        if (r.ok) { lockFast.current = Date.now() + 20000; setTimeout(() => lockTick.current(), 1500); }
        return r;
      },
      refreshLock() { lockTick.current(); },
      refreshPhotos() { cloudTick.current(); },
      refreshFigures() { packRef.current.figures.refresh(); },
      refreshHouse() { packRef.current.house.refresh(); },
      houseFromFile: (text) => packRef.current.house.load(text),
      // Scenes (editable, see scenes.js): each device gets its own command, in parallel; one that fails doesn't stop the others.
      runScene(id) {
        const s = stRef.current, sc = (s.scenes || []).find((x) => x.id === id); if (!sc) return;
        const act = sceneActions(sc, { lights: s.lights, shades: s.shades, stations: [...(s.radioFavs || []), ...STATIONS] });
        act.lights.forEach(([lid, p]) => A.setLight(lid, p));
        act.shades.forEach(([sid, pos]) => A.setShade(sid, pos));
        if (act.tv) {
          // TV: the channel playing now, else the first channel of the list; without channels just the TV tab.
          const ch = s.np.kind === 'tv' ? s.np : readChannels(s.tvM3u)?.list[0];
          if (ch) Object.assign(act.set, { np: { kind: 'tv', ...ch }, playing: true }); else delete act.set.screen;
        }
        dispatch({ t: 'set', p: act.set });
        if (act.lock && s.nuki?.lockId) A.lockAction('lock');
        // Spotify (fire and forget): a playlist plays on the remembered device; stop/radio/TV pause Spotify.
        if (spotify.isConnected()) {
          if (act.spotify) spotify.play(act.spotify, s.spotify?.device);
          else if (act.set.playing !== undefined) spotify.control('pause');
        }
      },
      // A schedule rule (schedule.js): a scene, or all shades open / closed. Remembers when it last ran.
      runRule(r) {
        const [kind, arg] = [r.action.split(':')[0], r.action.slice(r.action.indexOf(':') + 1)];
        if (kind === 'shades') A.allShades(Number(arg));
        else if (kind === 'scene') {
          const s = stRef.current, sc = (s.scenes || []).find((x) => String(x.id) === arg);
          if (!sc) return;
          // A scheduled scene doesn't jump the screen to Media (someone may be using the tablet).
          const screen = s.screen;
          A.runScene(sc.id);
          dispatch({ t: 'set', p: { screen } });
        }
        dispatch({ t: 'set', p: { schedRuns: { ...(stRef.current.schedRuns || {}), [r.id]: Date.now() } } });
      },
    };
    apiRef.current = A;
    return A;
  }, []); // eslint-disable-line

  return <Ctx.Provider value={{ s: state, A: api, status, radio, lock, lockErr, weather, cloud, figures, house, skin: skinNow(state, house.pack) }}>{children}</Ctx.Provider>;
}
