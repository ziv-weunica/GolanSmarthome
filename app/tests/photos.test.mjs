import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextPhoto, normUrl, parsePhotos, sanitizePhotos, syncPlan } from '../src/photos.js';
import { migrate } from '../src/migrate.js';

const id = (n) => String(n).repeat(32);
test('server address: host or link, https only', () => {
  assert.equal(normUrl(' photos.example.com '), 'https://photos.example.com');
  assert.equal(normUrl('https://photos.example.com/#code=abc'), 'https://photos.example.com');
  for (const x of ['', 'photos', 'http://photos.example.com', 'javascript:alert(1)', null]) assert.equal(normUrl(x), '');
});
test('list from the server: bad ids are dropped', () => {
  assert.deepEqual(parsePhotos({ photos: [{ id: id(1), by: 'נועם', at: 5 }, { id: '../x' }, null] }), [{ id: id(1), by: 'נועם', at: 5 }]);
  assert.equal(parsePhotos({}), null);
});
test('keeps the newest photos, removes the rest', () => {
  assert.deepEqual(syncPlan([{ id: 'c' }, { id: 'b' }, { id: 'a' }], ['a', 'b', 'gone'], 2), { get: ['c'], drop: ['a', 'gone'] });
});
test('next photo: in turn, starts over, and copes with a deleted current one', () => {
  const l = [{ id: 'a' }, { id: 'b' }];
  assert.equal(nextPhoto(l, 'a').id, 'b');
  assert.equal(nextPhoto(l, 'b').id, 'a');
  assert.equal(nextPhoto(l, 'gone').id, 'a');
  assert.equal(nextPhoto([], 'a'), null);
});
test('saved settings', () => {
  assert.deepEqual(sanitizePhotos({ source: 'x', url: 'a.b' }), { source: 'local', url: 'https://a.b' });
  assert.equal('photos' in migrate({ photos: 'junk' }), false);
});
