// Direct HTTP control of Shelly devices on the home LAN (no server, no cloud).
// Plain ES module (no JSX, no React) so it runs under `node --test`.
// Gen1: /shelly has `type`; REST paths /relay /light /roller, status at /status.
// Gen2+ (Plus/Pro/Gen3/Gen4): /shelly has `gen`; RPC paths, status at /rpc/Shelly.GetStatus.

const OCTET = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
export const validIp = (ip) => typeof ip === 'string' && ip.split('.').length === 4 && ip.split('.').every((o) => OCTET.test(o));

const pct = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const chOf = (ch) => Math.max(0, Math.floor(Number(ch) || 0));

// Device ID = its MAC (the "מזהה התקן" in the Shelly app): 12 hex digits, lowercase; '' if not one.
// It never changes, unlike the IP the router hands out after a power cut.
export const normMac = (x) => { const h = String(x || '').toLowerCase().replace(/[^0-9a-f]/g, ''); return h.length === 12 ? h : ''; };
// The MAC inside a status reply (Gen2+: sys.mac, Gen1: mac), to check that the device at an IP is still the same one.
export const statusMac = (json) => normMac(json?.sys?.mac || json?.mac);

export function parseInfo(json) {
  if (!json || typeof json !== 'object') return null;
  if (Number(json.gen) >= 2) return { gen: Number(json.gen), model: json.model || '', name: json.name || '', mac: json.mac || '' };
  if (!json.type && !json.mac) return null; // not a Shelly reply
  return { gen: 1, model: json.type || '', name: json.name || '', mac: json.mac || '', ...(json.mode ? { mode: json.mode } : {}) };
}

// URL for one command; null when the device has no valid IP (nothing is sent then).
export function cmdUrl(dev, kind, patch = {}) {
  if (!dev || !validIp(dev.ip)) return null;
  const base = `http://${dev.ip}`, id = chOf(dev.ch), g2 = Number(dev.gen) >= 2;
  if (kind === 'cover') {
    if (patch.stop) return g2 ? `${base}/rpc/Cover.Stop?id=${id}` : `${base}/roller/${id}?go=stop`;
    const p = pct(patch.pos);
    return g2 ? `${base}/rpc/Cover.GoToPosition?id=${id}&pos=${p}` : `${base}/roller/${id}?go=to_pos&roller_pos=${p}`;
  }
  const on = !!patch.on;
  const bri = kind === 'light' && on && patch.level != null ? pct(patch.level) : null;
  if (kind === 'light') {
    return g2 ? `${base}/rpc/Light.Set?id=${id}&on=${on}${bri != null ? `&brightness=${bri}` : ''}`
      : `${base}/light/${id}?turn=${on ? 'on' : 'off'}${bri != null ? `&brightness=${bri}` : ''}`;
  }
  return g2 ? `${base}/rpc/Switch.Set?id=${id}&on=${on}` : `${base}/relay/${id}?turn=${on ? 'on' : 'off'}`;
}

export const statusUrl = (ip, gen) => `http://${ip}${Number(gen) >= 2 ? '/rpc/Shelly.GetStatus' : '/status'}`;

// State of one channel from a full status reply; null if that channel isn't in it.
export function parseStatus(json, gen, kind, ch) {
  if (!json || typeof json !== 'object') return null;
  const id = chOf(ch);
  if (Number(gen) >= 2) {
    const c = json[`${kind}:${id}`];
    if (!c || typeof c !== 'object') return null;
    if (kind === 'cover') return c.current_pos != null ? { pos: pct(c.current_pos) } : null;
    if (kind === 'light') return { on: !!c.output, ...(c.brightness != null ? { level: pct(c.brightness) } : {}) };
    return { on: !!c.output };
  }
  const arr = json[kind === 'cover' ? 'rollers' : kind === 'light' ? 'lights' : 'relays'];
  const c = Array.isArray(arr) ? arr[id] : null;
  if (!c || typeof c !== 'object') return null;
  if (kind === 'cover') return c.current_pos != null ? { pos: pct(c.current_pos) } : null;
  if (kind === 'light') return { on: !!c.ison, ...(c.brightness != null ? { level: pct(c.brightness) } : {}) };
  return { on: !!c.ison };
}

// Controllable channels of a device, from its status reply.
export function channelsOf(info, status) {
  if (!status || typeof status !== 'object') return [];
  const out = [];
  if (Number(info?.gen) >= 2) {
    for (const k of Object.keys(status)) {
      const m = /^(switch|light|cover):(\d+)$/.exec(k);
      if (m) out.push({ ch: +m[2], kind: m[1] });
    }
  } else {
    // A Shelly 2/2.5 reports both relays and rollers; its mode says which one is real.
    const mode = info?.mode;
    const add = (key, kind) => { if (Array.isArray(status[key])) status[key].forEach((_, ch) => out.push({ ch, kind })); };
    if (mode !== 'roller') add('relays', 'switch');
    add('lights', 'light');
    if (mode !== 'relay') add('rollers', 'cover');
  }
  return out.sort((a, b) => a.kind.localeCompare(b.kind) || a.ch - b.ch);
}

const toJson = (data) => {
  if (data && typeof data === 'object') return data;
  try { return JSON.parse(data); } catch { return {}; } // some Gen1 commands reply with non-JSON; still a success
};

const toText = (data) => (typeof data === 'string' ? data : data && typeof data === 'object' ? JSON.stringify(data) : '');

// GET with a hard timeout. Resolves to the parsed JSON (or, with text = true, the body as a string), or null on any failure. Never throws.
export async function get(url, timeoutMs = 2500, text = false) {
  const parse = text ? toText : toJson;
  if (!url) return null;
  // In the APK, call the native HTTP plugin directly with connect/read timeouts: the patched fetch
  // can't be aborted, so a device that never answers would leave native requests piling up.
  const nativeHttp = globalThis.window?.Capacitor?.isNativePlatform?.() && globalThis.window.Capacitor.Plugins?.CapacitorHttp;
  if (nativeHttp?.get) {
    let timer;
    const timeout = new Promise((res) => { timer = setTimeout(() => res(null), timeoutMs + 500); });
    const req = nativeHttp.get({ url, connectTimeout: timeoutMs, readTimeout: timeoutMs })
      .then((r) => (r && r.status >= 200 && r.status < 300 ? parse(r.data) : null), () => null);
    try { return await Promise.race([req, timeout]); } finally { clearTimeout(timer); }
  }
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer;
  const timeout = new Promise((res) => { timer = setTimeout(() => { ctl?.abort(); res(null); }, timeoutMs); });
  const req = (async () => {
    try {
      const r = await fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' });
      if (!r.ok) return null;
      return parse(await r.text());
    } catch { return null; }
  })();
  try { return await Promise.race([req, timeout]); } finally { clearTimeout(timer); }
}

export async function probe(ip, timeoutMs = 1500) {
  if (!validIp(ip)) return null;
  return parseInfo(await get(`http://${ip}/shelly`, timeoutMs));
}

// Probe prefix.1–254 with limited concurrency; onFound(ip, info) per Shelly; onProgress(done, 254).
export async function scan(prefix, onFound, { concurrency = 32, timeoutMs = 1500, onProgress, signal } = {}) {
  const p = String(prefix || '').trim().replace(/\.+$/, '');
  if (!validIp(`${p}.1`)) return;
  let next = 1, done = 0;
  const worker = async () => {
    while (next <= 254 && !signal?.aborted) {
      const ip = `${p}.${next++}`;
      const info = await probe(ip, timeoutMs);
      done++;
      if (info && !signal?.aborted) onFound?.(ip, info);
      onProgress?.(done, 254);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
}
