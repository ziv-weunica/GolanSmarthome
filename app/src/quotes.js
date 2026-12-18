// Home-screen lines under the greeting: daily motivation or a greeting to someone on a given day.
// A line: { id, text, days: [0..6] }  (0 = Sunday … 6 = Saturday; empty = every day).
// Pure (tested in tests/quotes.test.mjs).

export const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
export const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export const DEFAULT_QUOTES = [
  { id: 'q1', text: 'שבוע טוב ומוצלח לכולם', days: [0] },
  { id: 'q2', text: 'כל יום הוא הזדמנות חדשה', days: [] },
  { id: 'q3', text: 'קטן על קטן — וזה מה שעושה את ההבדל', days: [] },
  { id: 'q4', text: 'שישי שמח ושבת שלום', days: [5] },
  { id: 'q5', text: 'שבת של מנוחה וזמן משפחה', days: [6] },
];

// Lines for this day: the ones set for this weekday first, then the every-day ones.
export function todaysQuotes(list, date) {
  const d = date.getDay(), ok = (Array.isArray(list) ? list : []).filter((q) => q && String(q.text || '').trim());
  return [...ok.filter((q) => q.days?.includes(d)), ...ok.filter((q) => !q.days?.length)];
}

// Which line to show: one set for today wins over the every-day ones; several of a kind take turns,
// starting from a different one each day. `step` moves on (the home slideshow advances it).
export function pickQuote(list, date, step = 0) {
  const all = todaysQuotes(list, date);
  const special = all.filter((q) => q.days?.length);
  const pool = special.length ? special : all;
  if (!pool.length) return null;
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
  return pool[(day + step) % pool.length];
}

export const describeDays = (days) => (!days?.length ? 'כל יום' : days.length === 7 ? 'כל יום' : [...days].sort().map((d) => DAYS[d]).join(' '));

export function sanitizeQuotes(list) {
  if (!Array.isArray(list)) return undefined;
  return list.filter((q) => q && typeof q === 'object' && typeof q.text === 'string').map((q, i) => ({
    id: typeof q.id === 'string' && q.id ? q.id : `q${Date.now()}${i}`,
    text: q.text.slice(0, 140),
    days: Array.isArray(q.days) ? [...new Set(q.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [],
  }));
}
