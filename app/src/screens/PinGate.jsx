import React, { useEffect, useRef, useState } from 'react';
import { useHome } from '../store.jsx';
import { AMBER } from '../data.js';
import { serif } from '../ui.jsx';
import { hashPin, isValidPin } from '../pin.js';

const IDLE_LOCK_MS = 120000;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', ''];

// Settings stay locked behind a 4-digit PIN. Unlocked state lives only here (not saved), so leaving
// Settings (this unmounts) or 2 minutes without a touch locks it again.
// Forgot the PIN: clear the app's data in Android settings (this also resets all settings).
export default function PinGate({ children }) {
  const { s, A } = useHome();
  const saved = s.admin?.pinHash || '';
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [first, setFirst] = useState(''); // setting a new PIN: the first entry, waiting for confirmation
  const [msg, setMsg] = useState('');
  const [shake, setShake] = useState(0);
  const busy = useRef(false);

  // Relock after 2 minutes without a touch inside Settings.
  const timer = useRef(null);
  const touch = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(false), IDLE_LOCK_MS); };
  useEffect(() => { if (open) touch(); return () => clearTimeout(timer.current); }, [open]); // eslint-disable-line
  useEffect(() => { if (!open) { setCode(''); setFirst(''); setMsg(''); } }, [open]);

  const fail = (text) => { setMsg(text); setShake((x) => x + 1); setCode(''); };
  const submit = async (pin) => {
    if (!isValidPin(pin) || busy.current) return;
    busy.current = true;
    try {
      const h = await hashPin(pin);
      if (saved) { if (h === saved) setOpen(true); else fail('קוד שגוי'); return; }
      if (!first) { setFirst(h); setCode(''); setMsg(''); return; }
      if (h !== first) { setFirst(''); fail('הקודים לא תואמים'); return; }
      A.setAdmin({ pinHash: h }); setOpen(true);
    } finally { busy.current = false; }
  };
  const press = (k) => {
    if (k === 'del') { setCode((c) => c.slice(0, -1)); return; }
    if (!k || code.length >= 4) return;
    const next = code + k; setCode(next); setMsg('');
    if (next.length === 4) submit(next);
  };

  if (open) return <div onPointerDown={touch} style={{ height: '100%' }}>{children}</div>;

  const title = saved ? 'הקלד קוד PIN' : first ? 'הקלד שוב לאימות' : 'קבע קוד PIN';
  const sub = saved ? 'ההגדרות נעולות' : 'קוד של 4 ספרות להגנה על ההגדרות';
  return (
    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 360, borderRadius: 26, background: '#1f1b18', padding: '28px 30px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
          <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 500, fontSize: 28 }}>{title}</h2>
          <span style={{ fontSize: 14, color: msg ? '#f08a83' : '#a89c8f', minHeight: 20 }}>{msg || sub}</span>
        </div>
        <div key={shake} style={{ display: 'flex', gap: 16, direction: 'ltr', animation: shake ? 'pinshake .4s' : 'none' }}>
          {[0, 1, 2, 3].map((i) => <span key={i} style={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${AMBER}`, background: i < code.length ? AMBER : 'transparent' }} />)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,84px)', gap: 12, direction: 'ltr' }}>
          {KEYS.map((k, i) => k ? (
            <button key={i} onClick={() => press(k)} style={{ height: 64, borderRadius: 20, border: 0, background: k === 'del' ? 'transparent' : '#2a2420', fontSize: k === 'del' ? 16 : 26, color: k === 'del' ? '#a89c8f' : '#f4ede4', cursor: 'pointer' }}>{k === 'del' ? 'מחק' : k}</button>
          ) : <span key={i} />)}
        </div>
      </div>
    </div>
  );
}
