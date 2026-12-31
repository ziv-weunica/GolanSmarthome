// Nuki smart lock through the Nuki Web API (cloud): https://api.nuki.io, with an API token made at
// web.nuki.io → API. The Smart Lock Pro has no local HTTP API (only MQTT / Matter), so this is the way
// without extra hardware. In the APK, fetch goes through CapacitorHttp (no CORS limits).
// The pure helpers at the top are tested in tests/nuki.test.mjs; the rest needs a browser.

export const API = 'https://api.nuki.io';
export const TOKEN_KEY = 'golan-smart-home/nuki-token';
export const ACTIONS = { unlock: 1, lock: 2, unlatch: 3 }; // smart lock types 0/3/4/5

// Lock state (state.state) → [text, kind]: kind locked | unlocked | moving | error.
const STATES = {
  0: ['לא מכויל', 'error'], 1: ['נעולה', 'locked'], 2: ['נפתחת…', 'moving'], 3: ['לא נעולה', 'unlocked'],
  4: ['ננעלת…', 'moving'], 5: ['הדלת שוחררה', 'unlocked'], 6: ['לא נעולה', 'unlocked'], 7: ['משחררת…', 'moving'],
  224: ['קוד שגוי הוקש', 'error'], 225: ['טביעת אצבע שגויה', 'error'], 254: ['המנוע נתקע', 'error'], 255: ['לא ידוע', 'error'],
};
export const stateInfo = (n) => STATES[n] || ['לא ידוע', 'error'];

// Door sensor (state.doorState): only 2 / 3 mean something to show.
export const doorText = (n) => (n === 2 ? 'דלת סגורה' : n === 3 ? 'דלת פתוחה' : '');

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

// GET /smartlock → our own small records (locks only: types 0, 3, 4, 5; not the Opener or Box).
export function parseLocks(json) {
  if (!Array.isArray(json)) return [];
  return json.filter((x) => isObj(x) && x.smartlockId != null && [0, 3, 4, 5].includes(Number(x.type))).map((x) => {
    const st = isObj(x.state) ? x.state : {};
    const [text, kind] = stateInfo(Number(st.state));
    return {
      id: String(x.smartlockId),
      name: String(x.name || 'מנעול'),
      state: Number(st.state),
      text, kind,
      door: doorText(Number(st.doorState)),
      doorOpen: Number(st.doorState) === 3,
      battery: Number.isFinite(Number(st.batteryCharge)) ? Math.round(Number(st.batteryCharge)) : null,
      batteryLow: !!st.batteryCritical,
      online: x.serverState == null || Number(x.serverState) === 0,
    };
  });
}

export function errorText(status) {
  if (status === 401 || status === 403) return 'הטוקן לא תקין או בלי הרשאה למנעול';
  if (status === 402) return 'החשבון ב־Nuki Web לא פעיל';
  if (status === 429) return 'יותר מדי בקשות, נסה שוב בעוד דקה';
  if (status === 0) return 'אין חיבור לאינטרנט / ל־Nuki';
  return `שגיאה מ־Nuki (${status})`;
}

// ---- Browser side ----
export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
export const setToken = (t) => { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch {} };

async function call(path, { method = 'GET', body, token = getToken() } = {}) {
  if (!token) return { ok: false, status: 401, error: errorText(401) };
  try {
    const r = await fetch(API + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    if (r.status !== 204) { try { data = await r.json(); } catch {} }
    return r.ok ? { ok: true, status: r.status, data } : { ok: false, status: r.status, error: errorText(r.status) };
  } catch {
    return { ok: false, status: 0, error: errorText(0) };
  }
}

export async function getLocks(token) {
  const r = await call('/smartlock', { token });
  return r.ok ? { ...r, locks: parseLocks(r.data) } : r;
}

export const lockAction = (id, action) => call(`/smartlock/${encodeURIComponent(id)}/action`, { method: 'POST', body: { action: ACTIONS[action], option: 0 } });
