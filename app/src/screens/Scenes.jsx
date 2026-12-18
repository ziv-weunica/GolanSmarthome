import React, { useEffect, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER, ROOMS, STATIONS } from '../data.js';
import { Switch, btnPrimary } from '../ui.jsx';
import { ARMED, LOCK, LEVELS, POSITIONS, captureState, newScene, sceneSummary } from '../scenes.js';
import { getPlaylists, isConnected } from '../spotify.js';

// Settings → תרחישים: edit, add, delete and reorder scenes, and choose which appear on the home screen.
const card = { borderRadius: 22, background: '#1f1b18', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 };
const inp = { flex: 1, minWidth: 0, height: 38, borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: '#2a2420', color: '#f4ede4', padding: '0 12px', font: 'inherit', fontSize: 15, direction: 'rtl' };
const pick = { ...inp, flex: 'none', width: 132, height: 34, fontSize: 14, padding: '0 8px' };
const ghost = { height: 34, flex: 'none', borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: 'transparent', color: '#d9cfc4', cursor: 'pointer', fontSize: 14 };
const h4 = { margin: 0, fontSize: 15, fontWeight: 500, color: '#a89c8f' };
const rowSt = { display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderBottom: '1px solid rgba(255,240,225,.06)' };

// Media options: radio favourites (then the built-in stations), and TV (the current / first channel).
const mediaOptions = (favs) => {
  const seen = new Set(), radio = [];
  for (const x of [...(favs || []), ...STATIONS]) if (x?.id != null && !seen.has(String(x.id))) { seen.add(String(x.id)); radio.push([`radio:${x.id}`, `רדיו · ${x.name}`]); }
  return [['keep', 'ללא שינוי'], ['stop', 'עצירת מדיה'], ['tv', 'טלוויזיה · הערוץ האחרון'], ...radio];
};

// One select per light: ללא שינוי / כבוי / דולק N%. A relay ('switch') only has דולק.
const lightValue = (p, kind) => (!p ? 'keep' : !p.on ? 'off' : kind === 'switch' ? '100' : String(p.level));
// Level options; a captured level that isn't a multiple of 10 (e.g. 45) is added so the select shows it.
const levelOpts = (p) => [...new Set([...LEVELS, ...(p?.on ? [p.level] : [])])].sort((a, b) => a - b).map((n) => [String(n), `דולק ${n}%`]);
const Select = ({ value, onChange, options, style }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} style={{ ...pick, ...style }}>
    {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
  </select>
);

// Spotify playlists as scene media options (only when Spotify is connected).
let spLists = null;
function useSpotifyOptions(current) {
  const [lists, setLists] = useState(spLists);
  useEffect(() => { if (!spLists && isConnected()) getPlaylists().then((l) => { spLists = l; setLists(l); }); }, []);
  const opts = (lists || []).map((p) => [`spotify:${p.uri}`, `ספוטיפיי · ${p.name}`]);
  if (current?.startsWith('spotify:') && !opts.some(([v]) => v === current)) opts.push([current, 'ספוטיפיי · פלייליסט שמור']);
  return opts;
}

function Editor({ sc, update }) {
  const { s, A } = useHome();
  const spOpts = useSpotifyOptions(sc.media);
  const setLight = (id, v, kind) => {
    const lights = { ...sc.lights };
    if (v === 'keep') delete lights[id];
    else if (v === 'off') lights[id] = { on: false, level: sc.lights[id]?.level || 50 };
    else lights[id] = { on: true, level: kind === 'switch' ? 100 : +v };
    update({ lights });
  };
  const setShade = (id, v) => {
    const shades = { ...sc.shades };
    if (v === 'keep') delete shades[id]; else shades[id] = +v;
    update({ shades });
  };
  const allLights = (v) => update({ lights: v === 'keep' ? {} : Object.fromEntries(s.lights.map((l) => [l.id, { on: v === 'on', level: v === 'on' ? 100 : 50 }])) });
  const rooms = ROOMS.slice(1).filter((r) => s.lights.some((l) => l.room === r));
  return (
    <div style={{ ...card, flex: 1 }}>
      <div style={{ display: 'flex', gap: 10 }}>
        <input value={sc.name} placeholder="שם התרחיש" onChange={(e) => update({ name: e.target.value })} style={{ ...inp, fontSize: 17, fontWeight: 500 }} />
        <button onClick={() => update(captureState(s.lights, s.shades))} title="כל האורות והתריסים כפי שהם עכשיו" style={{ ...ghost, height: 38, padding: '0 14px' }}>צלם מצב נוכחי</button>
        <button onClick={() => A.runScene(sc.id)} style={{ ...btnPrimary, height: 38 }}>הפעל עכשיו</button>
      </div>
      <input value={sc.desc} placeholder={`תיאור קצר במסך הבית (ריק = ${sceneSummary(sc)})`} onChange={(e) => update({ desc: e.target.value })} style={{ ...inp, flex: 'none', fontSize: 14 }} />
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)', gap: 18 }}>
        <div style={{ minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h4 style={{ ...h4, flex: 1 }}>תאורה · {Object.keys(sc.lights).length} מתוך {s.lights.length}</h4>
            <button onClick={() => allLights('off')} style={ghost}>&nbsp;הכל כבוי&nbsp;</button>
            <button onClick={() => allLights('keep')} style={ghost}>&nbsp;נקה&nbsp;</button>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
            {rooms.map((r) => (
              <div key={r}>
                <div style={{ fontSize: 13, color: AMBER, padding: '8px 0 2px' }}>{r}</div>
                {s.lights.filter((l) => l.room === r).map((l) => (
                  <div key={l.id} style={rowSt}>
                    <span style={{ flex: 1, fontSize: 15, color: sc.lights[l.id] ? '#f4ede4' : '#8d8177' }}>{l.name}</span>
                    <Select value={lightValue(sc.lights[l.id], l.kind)} onChange={(v) => setLight(l.id, v, l.kind)}
                      options={[['keep', 'ללא שינוי'], ['off', 'כבוי'], ...(l.kind === 'switch' ? [['100', 'דולק']] : levelOpts(sc.lights[l.id]))]} />
                  </div>))}
              </div>))}
            {/* Lights whose room is not in the list (shouldn't happen, but never hide a device). */}
            {s.lights.filter((l) => !rooms.includes(l.room)).map((l) => (
              <div key={l.id} style={rowSt}><span style={{ flex: 1, fontSize: 15 }}>{l.name}</span>
                <Select value={lightValue(sc.lights[l.id])} onChange={(v) => setLight(l.id, v, l.kind)} options={[['keep', 'ללא שינוי'], ['off', 'כבוי'], ...LEVELS.map((n) => [String(n), `דולק ${n}%`])]} /></div>))}
          </div>
        </div>
        <div style={{ minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h4 style={h4}>תריסים</h4>
          {s.shades.map((x) => (
            <div key={x.id} style={rowSt}>
              <span style={{ flex: 1, fontSize: 15, color: sc.shades[x.id] != null ? '#f4ede4' : '#8d8177' }}>{x.name}</span>
              <Select value={sc.shades[x.id] != null ? String(sc.shades[x.id]) : 'keep'} onChange={(v) => setShade(x.id, v)}
                options={[['keep', 'ללא שינוי'], ...POSITIONS.map(([v, l]) => [String(v), l]),
                  ...(sc.shades[x.id] != null && !POSITIONS.some(([v]) => v === sc.shades[x.id]) ? [[String(sc.shades[x.id]), `${sc.shades[x.id]}%`]] : [])]} />
            </div>))}
          <h4 style={{ ...h4, marginTop: 14 }}>אזעקה</h4>
          <div style={rowSt}><span style={{ flex: 1, fontSize: 15 }}>מצב אזעקה</span><Select value={sc.armed} onChange={(v) => update({ armed: v })} options={ARMED} /></div>
          {!!s.nuki?.lockId && <div style={rowSt}><span style={{ flex: 1, fontSize: 15 }}>מנעול דלת</span><Select value={sc.lock || 'keep'} onChange={(v) => update({ lock: v })} options={LOCK} /></div>}
          <h4 style={{ ...h4, marginTop: 14 }}>מדיה</h4>
          <div style={rowSt}><span style={{ flex: 1, fontSize: 15 }}>מה מתנגן</span><Select value={sc.media} onChange={(v) => update({ media: v })} options={[...mediaOptions(s.radioFavs), ...(sc.media.startsWith('radio:') && !mediaOptions(s.radioFavs).some(([v]) => v === sc.media) ? [[sc.media, 'רדיו · תחנה שמורה']] : []), ...spOpts]} style={{ width: 170 }} /></div>
        </div>
      </div>
    </div>
  );
}

export default function Scenes() {
  const { s, A } = useHome();
  const scenes = s.scenes || [];
  const [selId, setSel] = useState(scenes[0]?.id);
  const sc = scenes.find((x) => x.id === selId) || scenes[0];
  const save = (list) => A.list('scenes', list);
  const update = (id, p) => save(scenes.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= scenes.length) return; const l = [...scenes]; [l[i], l[j]] = [l[j], l[i]]; save(l); };
  const add = () => { const n = newScene(`s${Date.now()}`); save([...scenes, n]); setSel(n.id); };
  const remove = (x) => { if (!window.confirm(`למחוק את "${x.name}"?`)) return; save(scenes.filter((y) => y.id !== x.id)); if (x.id === sc?.id) setSel(undefined); };
  const shown = scenes.filter((x) => x.show).length;
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,2.1fr)', gap: 16 }}>
      <div style={card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>תרחישים</h3><span style={{ fontSize: 13, color: '#a89c8f' }}>{shown} מוצגים במסך הבית</span></div>
          <button onClick={add} style={{ ...btnPrimary, height: 36, padding: '0 14px', borderRadius: 18 }}>+ חדש</button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {scenes.map((x, i) => { const on = x.id === sc?.id; return (
            <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 6, borderRadius: 14, padding: '8px 10px', background: on ? 'rgba(240,160,75,.14)' : '#2a2420', border: `1px solid ${on ? 'rgba(240,160,75,.6)' : 'transparent'}` }}>
              <button onClick={() => setSel(x.id)} style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', textAlign: 'right', cursor: 'pointer', padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 15, color: '#f4ede4', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.name || 'ללא שם'}</span>
                <span style={{ fontSize: 12, color: '#a89c8f', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sceneSummary(x)}</span>
              </button>
              <span title="להציג במסך הבית"><Switch on={x.show} onClick={() => update(x.id, { show: !x.show })} /></span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <button title="למעלה" disabled={!i} onClick={() => move(i, -1)} style={{ ...ghost, height: 20, width: 28, fontSize: 10, opacity: i ? 1 : 0.3 }}>▲</button>
                <button title="למטה" disabled={i === scenes.length - 1} onClick={() => move(i, 1)} style={{ ...ghost, height: 20, width: 28, fontSize: 10, opacity: i < scenes.length - 1 ? 1 : 0.3 }}>▼</button>
              </div>
              <button title="מחק" onClick={() => remove(x)} style={{ ...ghost, width: 34, color: '#e5534b', fontSize: 18 }}>×</button>
            </div>); })}
          {!scenes.length && <span style={{ fontSize: 14, color: '#a89c8f' }}>אין תרחישים. לוחצים "+ חדש".</span>}
        </div>
      </div>
      {sc ? <Editor key={sc.id} sc={sc} update={(p) => update(sc.id, p)} /> : <div style={{ ...card, alignItems: 'center', justifyContent: 'center', color: '#a89c8f' }}>בוחרים תרחיש מהרשימה</div>}
    </div>
  );
}
