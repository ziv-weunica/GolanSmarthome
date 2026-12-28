// Upload page. The code comes from the shared link (#code=…) or is typed once; it stays on this phone.
const $ = (id) => document.getElementById(id);
const store = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const ERR = { 401: 'הקוד לא נכון', 413: 'התמונה גדולה מדי', 415: 'סוג הקובץ לא נתמך', 429: 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה', 507: 'האלבום מלא. צריך למחוק תמונות בטאבלט' };
let code = new URLSearchParams(location.hash.slice(1)).get('code') || store.get('code');
if (location.hash) history.replaceState(null, '', location.pathname);
$('name').value = store.get('name');

const say = (text, kind = '') => { $('msg').textContent = text; $('msg').className = kind; };
const api = (opts = {}) => fetch('/api/photos', { ...opts, headers: { authorization: `Bearer ${code}`, ...opts.headers } });

async function refresh() {
  if (!code) { $('login').hidden = false; $('upload').hidden = true; return; }
  let r;
  try { r = await api(); } catch { say('אין חיבור לשרת', 'bad'); return; }
  if (!r.ok) { $('login').hidden = false; $('upload').hidden = true; say(ERR[r.status] || 'שגיאה בשרת', 'bad'); return; }
  store.set('code', code);
  $('login').hidden = true; $('upload').hidden = false;
  const { photos } = await r.json();
  $('count').textContent = `(${photos.length})`;
  $('grid').replaceChildren(...photos.slice(0, 60).map((p) => { const i = new Image(); i.loading = 'lazy'; i.alt = p.by ? `תמונה של ${p.by}` : 'תמונה'; i.src = `/p/${p.id}-s.jpg`; return i; }));
}

// Shrinks on the phone first: a faster upload, and iPhone HEIC photos become JPEG. If that fails, sends the original.
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return (await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88))) || file;
  } catch { return file; } finally { URL.revokeObjectURL(url); }
}

$('login').addEventListener('submit', (e) => { e.preventDefault(); code = $('code').value.trim(); say(''); refresh(); });
$('name').addEventListener('change', () => store.set('name', $('name').value.trim()));
$('files').addEventListener('change', async () => {
  const files = [...$('files').files]; if (!files.length) return;
  const pick = document.querySelector('.pick'); pick.classList.add('busy');
  let ok = 0, err = '';
  for (const [i, f] of files.entries()) {
    say(`מעלה ${i + 1} מתוך ${files.length}…`);
    try {
      const r = await api({ method: 'POST', body: await shrink(f), headers: { 'content-type': 'application/octet-stream', 'x-name': encodeURIComponent($('name').value.trim()) } });
      if (r.ok) ok++; else err = ERR[r.status] || 'שגיאה בשרת';
    } catch { err = 'החיבור נקטע'; }
  }
  $('files').value = ''; pick.classList.remove('busy');
  await refresh();
  const done = ok === 1 ? 'התמונה הועלתה' : `${ok} תמונות הועלו`;
  if (err) say(`${ok ? `${done}. ` : ''}${files.length - ok} לא הועלו: ${err}`, 'bad'); else say(`${done} ✓`, 'good');
});
refresh();
