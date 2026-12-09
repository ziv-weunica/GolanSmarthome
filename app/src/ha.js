// Minimal Home Assistant client: REST for service calls, WebSocket for live state.
export class HA {
  constructor({ url, token }, onStates, onStatus) {
    this.url = (url || '').replace(/\/+$/, ''); this.token = token;
    this.onStates = onStates; this.onStatus = onStatus; this.id = 1; this.closed = false;
    this.pending = new Map(); // WebSocket request id -> { res, rej }
    if (this.url && this.token) this.connect();
  }
  connect() {
    try { this.ws = new WebSocket(this.url.replace(/^http/, 'ws') + '/api/websocket'); }
    catch { this.onStatus('error'); return; }
    this.onStatus('connecting');
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === 'result' && this.pending.has(m.id)) {
        const p = this.pending.get(m.id); this.pending.delete(m.id);
        if (m.success) p.res(m.result); else p.rej(new Error(m.error?.message || 'request failed'));
      } else if (m.type === 'auth_required') this.ws.send(JSON.stringify({ type: 'auth', access_token: this.token }));
      else if (m.type === 'auth_ok') {
        this.authed = true;
        this.onStatus('connected');
        this.ws.send(JSON.stringify({ id: this.id++, type: 'get_states' }));
        this.ws.send(JSON.stringify({ id: this.id++, type: 'subscribe_events', event_type: 'state_changed' }));
      } else if (m.type === 'auth_invalid') { this.onStatus('auth'); this.closed = true; }
      else if (m.type === 'result' && Array.isArray(m.result)) this.onStates(m.result);
      else if (m.type === 'event' && m.event?.data?.new_state) this.onStates([m.event.data.new_state]);
    };
    this.ws.onclose = () => {
      this.authed = false;
      this.pending.forEach((p) => p.rej(new Error('disconnected'))); this.pending.clear();
      if (this.closed) return; this.onStatus('error'); this.timer = setTimeout(() => this.connect(), 5000); };
  }
  // One WebSocket command with its reply (e.g. media_player/browse_media).
  request(msg) {
    if (!this.authed || this.ws?.readyState !== 1) return Promise.reject(new Error('not connected'));
    const id = this.id++;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ ...msg, id }));
      setTimeout(() => { if (this.pending.delete(id)) rej(new Error('timeout')); }, 15000);
    });
  }
  // Resolves to the fetch Response (null on a network error), so callers can check .ok.
  call(domain, service, data) {
    if (!this.url || !this.token) return Promise.resolve(null);
    return fetch(`${this.url}/api/services/${domain}/${service}`, {
      method: 'POST', headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    }).catch(() => null);
  }
  close() { this.closed = true; clearTimeout(this.timer); this.ws?.close(); }
}
