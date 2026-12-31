import React, { useEffect, useRef, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { btnPrimary, mono } from '../ui.jsx';
import { channelsOf, get, normMac, scan, statusUrl, validIp } from '../shelly.js';
import { canLan } from '../kiosk.js';

const KIND = { light: 'דימר', switch: 'ממסר', cover: 'תריס' };
const inp = { width: 150, height: 38, borderRadius: 10, border: '1px solid rgba(255,240,225,.12)', background: '#2a2420', color: '#f4ede4', padding: '0 12px', fontFamily: mono, fontSize: 14, direction: 'ltr' };
const small = { height: 32, padding: '0 12px', borderRadius: 16, border: `1px solid ${AMBER}`, background: 'transparent', color: AMBER, fontSize: 13, cursor: 'pointer' };

// Finds Shelly devices on the LAN (GET /shelly on prefix.1–254) and adds their channels as lights/shades.
export default function Scan() {
  const { s, A } = useHome();
  const prefix = s.net?.prefix ?? '10.100.102';
  const [found, setFound] = useState([]); // [{ ip, info, channels }]
  const [done, setDone] = useState(0);
  const [running, setRunning] = useState(false);
  const ctl = useRef(null);
  useEffect(() => () => ctl.current?.abort(), []);

  if (!canLan()) return (
    <div style={{ flex: 1, borderRadius: 22, background: '#1f1b18', padding: '22px 24px', fontSize: 15, color: '#d9cfc4' }}>סריקה זמינה רק באפליקציה.</div>);

  const valid = validIp(`${prefix}.1`);
  const start = async () => {
    if (running || !valid) return;
    ctl.current?.abort(); ctl.current = new AbortController();
    const { signal } = ctl.current;
    setFound([]); setDone(0); setRunning(true);
    await scan(prefix, async (ip, info) => {
      const channels = channelsOf(info, await get(statusUrl(ip, info.gen)));
      if (!signal.aborted) setFound((f) => [...f, { ip, info, channels }].sort((a, b) => +a.ip.split('.')[3] - +b.ip.split('.')[3]));
    }, { onProgress: (n) => { if (!signal.aborted) setDone(n); }, signal });
    if (!signal.aborted) setRunning(false);
  };
  // Same device: by MAC when both are known (the IP may have changed), else by IP.
  const exists = (f, ch) => { const m = normMac(f.info.mac); return [...s.lights, ...s.shades].some((x) => (x.mac && m ? x.mac === m : x.ip === f.ip) && (x.ch || 0) === ch); };
  const label = (f, ch) => (f.info.name || f.info.model || 'Shelly') + (f.channels.length > 1 ? ` ${ch + 1}` : '');
  const addLight = (f, c) => A.list('lights', [...s.lights, { id: Date.now(), room: 'סלון', name: label(f, c.ch), on: false, level: 50, ip: f.ip, mac: normMac(f.info.mac), ch: c.ch, kind: c.kind === 'light' ? 'light' : 'switch', online: false }]);
  const addShade = (f, c) => A.list('shades', [...s.shades, { id: Date.now(), room: 'תריס חשמלי', name: label(f, c.ch), pos: 0, ip: f.ip, mac: normMac(f.info.mac), ch: c.ch, online: false }]);

  return (
    <div style={{ flex: 1, minHeight: 0, borderRadius: 22, background: '#1f1b18', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ fontSize: 15 }}>רשת</span>
        <input dir="ltr" value={prefix} onChange={(e) => A.setNet({ prefix: e.target.value.trim() })} style={{ ...inp, borderColor: valid ? 'rgba(255,240,225,.12)' : '#e5534b' }} />
        <span style={{ fontFamily: mono, fontSize: 14, color: '#a89c8f', direction: 'ltr' }}>.1–254</span>
        <button onClick={start} disabled={running || !valid} style={{ ...btnPrimary, opacity: running || !valid ? 0.5 : 1 }}>{running ? 'סורק…' : 'סרוק רשת'}</button>
        {(running || done > 0) && <span style={{ fontFamily: mono, fontSize: 14, color: '#a89c8f', direction: 'ltr' }}>{done}/254</span>}
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 13, color: '#a89c8f' }}>רכיבים עם סיסמה לא נתמכים</span>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {!found.length && <span style={{ fontSize: 14, color: '#a89c8f' }}>{running ? 'מחפש רכיבי Shelly…' : done ? 'לא נמצאו רכיבי Shelly.' : 'לחצו "סרוק רשת" כדי למצוא רכיבי Shelly.'}</span>}
        {found.map((f) => (
          <div key={f.ip} style={{ borderRadius: 16, background: '#2a2420', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
              <span style={{ fontFamily: mono, fontSize: 15, direction: 'ltr' }}>{f.ip}</span>
              <span style={{ fontSize: 15 }}>{f.info.name || '—'}</span>
              <span style={{ fontFamily: mono, fontSize: 12, color: '#a89c8f', direction: 'ltr' }}>{f.info.model} · Gen{f.info.gen}</span>
            </div>
            {!f.channels.length && <span style={{ fontSize: 13, color: '#a89c8f' }}>אין ערוצי תאורה או תריס</span>}
            {f.channels.map((c) => (
              <div key={c.kind + c.ch} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 14, width: 120 }}>ערוץ {c.ch} · {KIND[c.kind]}</span>
                {exists(f, c.ch) ? <span style={{ fontSize: 13, color: '#7fc49a' }}>כבר קיים</span>
                  : c.kind === 'cover' ? <button onClick={() => addShade(f, c)} style={small}>הוסף כתריס</button>
                  : <button onClick={() => addLight(f, c)} style={small}>הוסף כתאורה</button>}
              </div>))}
          </div>))}
      </div>
    </div>
  );
}
