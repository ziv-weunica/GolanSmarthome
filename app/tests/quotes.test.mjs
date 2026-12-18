import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_QUOTES, describeDays, pickQuote, sanitizeQuotes, todaysQuotes } from '../src/quotes.js';

const fri = new Date(2026, 11, 18, 12), tue = new Date(2026, 11, 15, 12), tue2 = new Date(2026, 11, 22, 12);

test('a line set for today wins over the every-day lines', () => {
  assert.equal(fri.getDay(), 5);
  assert.equal(pickQuote(DEFAULT_QUOTES, fri).text, 'שישי שמח ושבת שלום');
  assert.equal(pickQuote(DEFAULT_QUOTES, fri, 3).text, 'שישי שמח ושבת שלום');
  assert.deepEqual(todaysQuotes(DEFAULT_QUOTES, fri).map((q) => q.id), ['q4', 'q2', 'q3']);
});

test('every-day lines take turns (by step and by day)', () => {
  const a = pickQuote(DEFAULT_QUOTES, tue).id, b = pickQuote(DEFAULT_QUOTES, tue, 1).id;
  assert.notEqual(a, b);
  assert.ok(['q2', 'q3'].includes(a));
  assert.equal(pickQuote(DEFAULT_QUOTES, tue2).id, pickQuote(DEFAULT_QUOTES, tue, 1).id); // 7 days later, the next one
  assert.equal(pickQuote([], tue), null);
  assert.equal(pickQuote([{ id: 'x', text: '  ', days: [] }], tue), null);
});

test('sanitize and day labels', () => {
  assert.equal(sanitizeQuotes('x'), undefined);
  assert.deepEqual(sanitizeQuotes([null, { id: 'a', text: 'שלום', days: [1, 1, 9, '3'] }]), [{ id: 'a', text: 'שלום', days: [1, 3] }]);
  assert.equal(describeDays([]), 'כל יום');
  assert.equal(describeDays([5, 0]), 'א׳ ו׳');
});
