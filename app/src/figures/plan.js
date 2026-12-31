// What the couple can do right now. Pure (tested in tests/figures.test.mjs).

// The clock joke for the digits on screen: up to two swaps (positions in the list), each one visible, and a 6 or 9 to
// turn upside down. null when there is nothing to scramble (11:11).
export function clockPlan(digits) {
  const now = digits.map((_, i) => i), swaps = []; // now[place] = which digit stands there
  for (const [p, q] of [[3, 0], [0, 1], [3, 1], [2, 1], [2, 0], [3, 2]]) {
    if (swaps.length === 2) break;
    const a = now[p], b = now[q];
    if (digits[a] === digits[b]) continue;
    const next = [...now]; next[p] = b; next[q] = a;
    if (next.every((d, i) => digits[d] === digits[i])) continue; // would put the right time back
    swaps.push([a, b]); now.splice(0, 4, ...next);
  }
  if (!swaps.length) return null;
  const flip = digits.findIndex((d) => d === '6' || d === '9');
  return { swaps, flip: flip < 0 ? null : flip };
}

// Swaps for the scene cards; needs at least four cards.
export const cardSwaps = (n) => (n < 4 ? [] : [[0, n - 1], [1, 2], [n - 2, 0], [n - 1, 2]]);

export const canPlay = ({ panel, cards, tiles, digits }) => [
  digits.length === 4 && clockPlan(digits) && 'digits', panel && 'push', tiles >= 3 && 'sit', cards >= 4 && 'order', 'stage'].filter(Boolean);

// How many acts to show in one go: 'all' (each one the screen allows, once) or a number, never more than the screen allows.
export function roundSize(want, able, done) {
  if (want !== 'all') return Math.max(1, Math.min(Number(want) || 1, able.length));
  const last = done[done.length - 1]; // start a full round; the last act seen does not open it
  if (last) done.splice(0, done.length, ...able.filter((a) => a !== last), last);
  return able.length;
}

// The next act: every act once in random order before one comes again, and never the same one twice in a row.
export function nextAct(able, done, rnd = Math.random) {
  const last = done[done.length - 1];
  let left = able.filter((a) => !done.includes(a));
  if (!left.length) { done.length = 0; left = able.filter((a) => a !== last); }
  if (!left.length) left = able;
  const act = left[Math.floor(rnd() * left.length)];
  done.push(act);
  return act;
}
