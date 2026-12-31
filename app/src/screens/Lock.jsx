import React, { useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { btnPrimary, mono, serif } from '../ui.jsx';
import { hashPin } from '../pin.js';
import * as nuki from '../nuki.js';

// Nuki door lock: home tile + panel (lock freely; opening asks for the Settings PIN), and Settings → מנעול.
const KIND_COLOR = { locked: '#7fc49a', unlocked: 'var(--amber)', moving: 'var(--amber2)', error: '#f08a83' };

// Nuki's own symbols: a closed ring = locked, a ring open at the top = unlocked (pulses while moving).
export const NukiRing = ({ kind, size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={KIND_COLOR[kind] || 'var(--muted)'} strokeWidth="2.6" strokeLinecap="round" aria-label={kind === 'locked' ? 'נעול' : 'לא נעול'}
    style={{ flex: 'none', animation: kind === 'moving' ? 'ringpulse 1s ease-in-out infinite alternate' : 'none' }}>
    {kind === 'locked' ? <circle cx="12" cy="12" r="9" /> : <path d="M16.5 4.21A9 9 0 1 1 7.5 4.21" />}
  </svg>
);

export function lockTile(lock, lockErr) {
  if (!lock) return { label: 'דלת כניסה', value: lockErr ? 'לא זמין' : '…', note: lockErr || 'מתחבר ל־Nuki', nc: lockErr ? '#f08a83' : 'var(--muted)', extra: <NukiRing kind="error" size={30} /> };
  const note = [lock.door, lock.batteryLow ? 'סוללה חלשה' : lock.battery != null ? `סוללה ${lock.battery}%` : ''].filter(Boolean).join(' · ');
  return { label: 'דלת כניסה', value: lock.text, note: lockErr || note || 'Nuki', nc: lock.batteryLow || lockErr ? '#f08a83' : KIND_COLOR[lock.kind], extra: <NukiRing kind={lock.kind} size={30} /> };
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', ''];
function PinPad({ onOk, onCancel }) {
  const { s } = useHome();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const press = async (k) => {
    if (k === 'del') { setCode((c) => c.slice(0, -1)); return; }
    if (!k || code.length >= 4) return;
    const next = code + k; setCode(next); setMsg('');
    if (next.length < 4) return;
    if ((await hashPin(next)) === s.admin?.pinHash) onOk(); else { setCode(''); setMsg('קוד שגוי'); }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      <span style={{ fontSize: 15, color: msg ? '#f08a83' : 'var(--soft)' }}>{msg || 'קוד PIN לפתיחת הדלת'}</span>
      <div style={{ display: 'flex', gap: 14, direction: 'ltr' }}>
        {[0, 1, 2, 3].map((i) => <span key={i} style={{ width: 14, height: 14, borderRadius: '50%', border: `2px solid ${AMBER}`, background: i < code.length ? AMBER : 'transparent' }} />)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,72px)', gap: 10, direction: 'ltr' }}>
        {KEYS.map((k, i) => k ? (
          <button key={i} onClick={() => press(k)} style={{ height: 54, borderRadius: 16, border: 0, background: k === 'del' ? 'transparent' : 'var(--raised)', fontSize: k === 'del' ? 15 : 22, color: k === 'del' ? 'var(--muted)' : 'var(--text)', cursor: 'pointer' }}>{k === 'del' ? 'מחק' : k}</button>
        ) : <button key={i} onClick={onCancel} style={{ height: 54, borderRadius: 16, border: 0, background: 'transparent', fontSize: 15, color: 'var(--muted)', cursor: 'pointer' }}>ביטול</button>)}
      </div>
    </div>
  );
}

export function LockPanel({ onClose }) {
  const { s, A, lock, lockErr } = useHome();
  const [ask, setAsk] = useState(''); // action waiting for the PIN
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const run = async (action) => {
    setAsk(''); setBusy(action); setMsg('');
    const r = await A.lockAction(action);
    setBusy(''); setMsg(r.ok ? 'הפקודה נשלחה' : r.error);
  };
  const open = (action) => (s.admin?.pinHash ? setAsk(action) : setMsg('כדי לפתוח מהטאבלט קובעים קוד PIN (נכנסים להגדרות)'));
  const kind = lock?.kind || 'error';
  const big = (label, onClick, primary) => (
    <button disabled={!!busy} onClick={onClick} style={{ flex: 1, height: 64, borderRadius: 18, border: primary ? 0 : '1px solid rgba(var(--line-c),.14)', background: primary ? AMBER : 'var(--raised)', color: primary ? 'var(--on-amber)' : 'var(--text)', fontSize: 18, fontWeight: 500, cursor: 'pointer', opacity: busy && busy !== label ? 0.5 : 1 }}>{label}</button>
  );
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(10,8,7,.72)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 440, borderRadius: 26, background: 'var(--sheet,var(--panel))', padding: '26px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ width: 60, height: 60, borderRadius: 18, background: 'var(--raised)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><NukiRing kind={lock ? kind : 'error'} size={40} /></span>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 14, color: 'var(--muted)' }}>{lock?.name || s.nuki?.name || 'דלת כניסה'}</span>
            <span style={{ fontFamily: serif, fontSize: 30, fontWeight: 500, color: KIND_COLOR[kind] }}>{lock ? lock.text : lockErr || 'מתחבר…'}</span>
          </div>
          <button onClick={onClose} style={{ width: 40, height: 40, borderRadius: 20, border: 0, background: 'var(--raised)', color: 'var(--soft)', fontSize: 18, cursor: 'pointer' }}>×</button>
        </div>
        {lock && <div style={{ display: 'flex', gap: 10, fontSize: 14, color: 'var(--soft)' }}>
          {lock.door && <span style={{ padding: '6px 12px', borderRadius: 14, background: 'var(--raised)', color: lock.doorOpen ? 'var(--amber)' : 'var(--soft)' }}>{lock.door}</span>}
          {lock.battery != null && <span style={{ padding: '6px 12px', borderRadius: 14, background: 'var(--raised)', color: lock.batteryLow ? '#f08a83' : 'var(--soft)' }}>סוללה <span style={{ fontFamily: mono }}>{lock.battery}%</span></span>}
          {!lock.online && <span style={{ padding: '6px 12px', borderRadius: 14, background: 'var(--raised)', color: '#f08a83' }}>המנעול לא מחובר</span>}
        </div>}
        {ask ? <PinPad onOk={() => run(ask)} onCancel={() => setAsk('')} /> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 10 }}>{big(busy === 'lock' ? 'נועל…' : 'נעל', () => run('lock'), true)}{big(busy === 'unlock' ? 'פותח…' : 'פתח', () => open('unlock'))}</div>
            <div style={{ display: 'flex' }}>{big(busy === 'unlatch' ? 'פותח…' : 'פתח דלת (שחרור לשונית)', () => open('unlatch'))}</div>
          </div>
        )}
        <span style={{ fontSize: 13, color: msg && msg !== 'הפקודה נשלחה' ? '#f08a83' : 'var(--muted)', minHeight: 18 }}>{msg || 'נעילה בלחיצה; פתיחה דורשת את קוד ה־PIN של ההגדרות.'}</span>
      </div>
    </div>
  );
}

// Settings → מנעול: API token from web.nuki.io → API, then pick the lock.
export function NukiSettings() {
  const { s, A, lock, lockErr } = useHome();
  const [token, setTok] = useState('');
  const [locks, setLocks] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const has = !!nuki.getToken();
  const connect = async () => {
    const t = token.trim() || nuki.getToken();
    if (!t) { setMsg('מדביקים את ה־API token'); return; }
    setBusy(true); setMsg('');
    const r = await nuki.getLocks(t);
    setBusy(false);
    if (!r.ok) { setMsg(r.error); return; }
    if (!r.locks.length) { setMsg('לא נמצאו מנעולים בחשבון Nuki Web'); return; }
    nuki.setToken(t); setTok(''); setLocks(r.locks);
    if (r.locks.length === 1) A.set({ nuki: { lockId: r.locks[0].id, name: r.locks[0].name } });
  };
  const logout = () => { nuki.setToken(''); setLocks(null); A.set({ nuki: { lockId: '', name: '' } }); setMsg('המנעול נותק'); };
  const card = { borderRadius: 22, background: 'var(--panel)', padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 12 };
  const inp = { flex: 1, minWidth: 0, height: 42, borderRadius: 12, border: '1px solid rgba(var(--line-c),.12)', background: 'var(--raised)', color: 'var(--text)', padding: '0 12px', font: 'inherit', fontSize: 14, direction: 'ltr', fontFamily: mono };
  return (
    <div style={{ height: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, alignContent: 'start' }}>
      <div style={card}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 10 }}><NukiRing kind="locked" size={22} /> מנעול Nuki</h3>
        {s.nuki?.lockId ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0' }}>
              <span style={{ flex: 1, fontSize: 16 }}>{s.nuki.name}</span>
              <span style={{ fontSize: 14, color: lock ? KIND_COLOR[lock.kind] : '#f08a83' }}>{lock ? lock.text : lockErr || 'מתחבר…'}</span>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => A.refreshLock()} style={{ ...btnPrimary, background: 'var(--raised)', color: 'var(--text)' }}>רענן</button>
              <button onClick={connect} style={{ ...btnPrimary, background: 'var(--raised)', color: 'var(--text)' }}>{busy ? 'טוען…' : 'החלף מנעול'}</button>
              <button onClick={logout} style={{ ...btnPrimary, background: 'transparent', color: '#f08a83', border: '1px solid rgba(240,138,131,.4)' }}>נתק</button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', gap: 10 }}>
            <input value={token} onChange={(e) => setTok(e.target.value)} placeholder={has ? 'הטוקן שמור · אפשר להדביק חדש' : 'API token'} type="password" autoComplete="off" style={inp} />
            <button onClick={connect} disabled={busy} style={btnPrimary}>{busy ? 'מתחבר…' : 'התחבר'}</button>
          </div>
        )}
        {locks && locks.length > 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 14, color: 'var(--muted)' }}>בחר מנעול:</span>
            {locks.map((l) => (
              <button key={l.id} onClick={() => { A.set({ nuki: { lockId: l.id, name: l.name } }); setLocks(null); }} style={{ height: 46, borderRadius: 14, border: `1px solid ${s.nuki?.lockId === l.id ? AMBER : 'rgba(var(--line-c),.1)'}`, background: 'var(--raised)', color: 'var(--text)', fontSize: 15, textAlign: 'right', padding: '0 14px', cursor: 'pointer' }}>{l.name} · {l.text}</button>))}
          </div>
        )}
        {msg && <span style={{ fontSize: 14, color: '#f08a83' }}>{msg}</span>}
      </div>
      <div style={{ ...card, fontSize: 14, color: 'var(--soft)', lineHeight: 1.7 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>איך מתחברים</h3>
        <ol style={{ margin: 0, paddingInlineStart: 20 }}>
          <li>באפליקציית Nuki: מפעילים את Nuki Web למנעול.</li>
          <li>ב־web.nuki.io ← API ← Generate API token, עם הרשאות צפייה והפעלה של המנעול.</li>
          <li>מדביקים כאן ולוחצים "התחבר".</li>
        </ol>
        <span style={{ color: 'var(--muted)' }}>הטוקן נשמר רק בטאבלט. החיבור עובר דרך השרת של Nuki ודורש אינטרנט. בכרטיס "דלת כניסה" במסך הבית: נעילה בלחיצה, פתיחה עם קוד ה־PIN. בתרחישים אפשר להוסיף נעילה.</span>
      </div>
    </div>
  );
}
