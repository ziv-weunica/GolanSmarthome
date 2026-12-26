import React from 'react';
import { useHome } from '../store.jsx';
import { AMBER, shown } from '../data.js';
import { Range, serif, NoneShown } from '../ui.jsx';
import { validIp } from '../shelly.js';
import { shadeScheduleText } from '../schedule.js';

const sb = { flex: 1, height: 38, borderRadius: 12, border: '1px solid rgba(255,240,225,.14)', background: '#2a2420', fontSize: 14, cursor: 'pointer' };
export default function Shades() {
  const { s, A } = useHome();
  const auto = shadeScheduleText(s.schedules, s.scenes, new Date(), s.city);
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div onClick={() => { A.set({ settingsTab: 'schedule' }); A.go('settings'); }} title="הגדרות ← תזמונים" style={{ display: 'flex', alignItems: 'center', gap: 10, height: 44, padding: '0 18px', borderRadius: 22, background: '#1f1b18', fontSize: 14, color: auto ? '#d9cfc4' : '#a89c8f', cursor: 'pointer' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={AMBER} strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></svg>{auto ? `אוטומטי: ${auto}` : 'ללא תזמון אוטומטי'}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => A.allShades(100)} style={{ height: 44, padding: '0 20px', borderRadius: 22, border: 0, background: AMBER, color: '#14110f', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>פתח הכל</button>
          <button onClick={() => A.allShades(0)} style={{ height: 44, padding: '0 20px', borderRadius: 22, border: '1px solid rgba(255,240,225,.18)', background: 'transparent', fontSize: 15, cursor: 'pointer' }}>סגור הכל</button>
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gridTemplateRows: '1fr 1fr', gap: 14 }}>
        {!shown(s.shades).length && <NoneShown what="תריסים" />}
        {shown(s.shades).map((x) => (
          <div key={x.id} style={{ borderRadius: 22, background: '#1f1b18', padding: 16, display: 'grid', gridTemplateColumns: '96px 1fr', gap: 16, minHeight: 0 }}>
            <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', border: '3px solid #3a332d', background: 'linear-gradient(180deg,#9cc9d6 0%,#cfe3e0 55%,#e8d2a8 100%)' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: (100 - x.pos) * 0.92 + 4 + '%', background: 'repeating-linear-gradient(180deg,#d8cdbf 0 9px,#b9ad9f 9px 10px)', boxShadow: '0 2px 6px rgba(0,0,0,.35)', transition: 'height .9s cubic-bezier(.4,0,.2,1)' }} />
              <div style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: 3, marginLeft: -1.5, background: '#3a332d' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minWidth: 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 17, fontWeight: 500 }}>{x.name}</span><span style={{ fontSize: 13, color: '#a89c8f' }}>{x.room}{validIp(x.ip) && !x.online ? ' · לא זמין' : ''}</span></div>
              <span style={{ fontFamily: serif, fontSize: 36, fontWeight: 500, lineHeight: 1 }}>{x.pos === 100 ? 'פתוח' : x.pos === 0 ? 'סגור' : x.pos + '%'}</span>
              <div style={{ position: 'relative', height: 8, borderRadius: 4, background: 'rgba(255,240,225,.1)' }}>
                <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: x.pos + '%', borderRadius: 4, background: '#4fb3bf', transition: 'width .9s' }} />
                <Range step={5} value={x.pos} onChange={(v) => A.setShade(x.id, v)} />
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button style={sb} onClick={() => A.setShade(x.id, 100)}>פתח</button>
                <button style={sb} onClick={() => A.setShade(x.id, 50)}>חצי</button>
                <button style={sb} onClick={() => A.setShade(x.id, 0)}>סגור</button>
              </div>
            </div>
          </div>))}
      </div>
    </div>
  );
}
