// Minimal Home Assistant client: REST for service calls, WebSocket for live state.
export class HA {
  constructor({ url, token }, onStates, onStatus) {
    this.url = (url || '').replace(/\/+$/, ''); this.token = token;
    this.onStates = onStates; this.onStatus = onStatus; this.id = 1; this.closed = false;
    if (this.url && this.token) this.connect();
  }
  connect() {
    try { this.ws = new WebSocket(this.url.replace(/^http/, 'ws') + '/api/websocket'); }
    catch { this.onStatus('error'); return; }
    this.onStatus('connecting');
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === 'auth_required') this.ws.send(JSON.stringify({ type: 'auth', access_token: this.token }));
      else if (m.type === 'auth_ok') {
        this.onStatus('connected');
        this.ws.send(JSON.stringify({ id: this.id++, type: 'get_states' }));
        this.ws.send(JSON.stringify({ id: this.id++, type: 'subscribe_events', event_type: 'state_changed' }));
      } else if (m.type === 'auth_invalid') { this.onStatus('auth'); this.closed = true; }
      else if (m.type === 'result' && Array.isArray(m.result)) this.onStates(m.result);
      else if (m.type === 'event' && m.event?.data?.new_state) this.onStates([m.event.data.new_state]);
    };
    this.ws.onclose = () => { if (this.closed) return; this.onStatus('error'); this.timer = setTimeout(() => this.connect(), 5000); };
  }
  call(domain, service, data) {
    if (!this.url || !this.token) return Promise.resolve();
    return fetch(`${this.url}/api/services/${domain}/${service}`, {
      method: 'POST', headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    }).catch(() => {});
  }
  close() { this.closed = true; clearTimeout(this.timer); this.ws?.close(); }
}
