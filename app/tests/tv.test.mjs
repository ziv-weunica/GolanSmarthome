import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseM3U, groupsOf } from '../src/tv.js';

const M3U = `﻿#EXTM3U x-tvg-url="https://epg.example/guide.xml"
#EXTINF:-1 tvg-id="Kan11.il" tvg-name="Kan 11" tvg-logo="https://logo.example/kan11.png" group-title="חדשות",כאן 11
https://kan.example/live/index.m3u8
#EXTINF:-1 tvg-logo="logo.png" group-title="ילדים",Channel, with comma
#EXTVLCOPT:http-user-agent=Mozilla
http://kids.example/stream.m3u8?token=1

#EXTINF:-1 group-title="חדשות",כפול
https://kan.example/live/index.m3u8
#EXTINF:-1,Relative
live/sport.m3u8
#EXTINF:-1,Not http
rtmp://x.example/live
#EXTINF:0 tvg-name="Only tvg"
#EXTGRP:ספורט
https://sport.example/a.m3u8
`;

test('parses channels: name, logo, group, url', () => {
  const l = parseM3U(M3U, 'https://lists.example/il/list.m3u');
  assert.deepEqual(l[0], { id: 'https://kan.example/live/index.m3u8', name: 'כאן 11', url: 'https://kan.example/live/index.m3u8', logo: 'https://logo.example/kan11.png', group: 'חדשות' });
  assert.equal(l[1].name, 'Channel, with comma');
  assert.equal(l[1].logo, '', 'relative logo dropped');
  assert.equal(l[1].url, 'http://kids.example/stream.m3u8?token=1');
});

test('skips duplicate URLs and non-http streams, resolves relative URLs', () => {
  const l = parseM3U(M3U, 'https://lists.example/il/list.m3u');
  assert.deepEqual(l.map((c) => c.name), ['כאן 11', 'Channel, with comma', 'Relative', 'Only tvg']);
  assert.equal(l[2].url, 'https://lists.example/il/live/sport.m3u8');
  assert.equal(l[3].group, 'ספורט');
});

test('groups in order of appearance', () => {
  assert.deepEqual(groupsOf(parseM3U(M3U, 'https://lists.example/x.m3u')), ['חדשות', 'ילדים', 'ספורט']);
});

test('bare URL list and junk', () => {
  assert.deepEqual(parseM3U('https://a.example/1.m3u8\nhttps://a.example/2.mp4').map((c) => c.name), ['1.m3u8', '2.mp4']);
  assert.deepEqual(parseM3U('<html>not a playlist</html>'), []);
  assert.deepEqual(parseM3U(null), []);
});

test('plain text: "name, url" / "name | url" / url only, comments skipped', () => {
  const txt = '# my channels\nכאן 11, https://kan.example/11.m3u8\nערוץ 12 | http://x.example/12/index.m3u8?a=1\ni24 News\thttps://i24.example/live.m3u8\nhttps://bare.example/live/ch.m3u8\nשורה בלי קישור\n';
  const l = parseM3U(txt);
  assert.deepEqual(l.map((c) => [c.name, c.url]), [
    ['כאן 11', 'https://kan.example/11.m3u8'],
    ['ערוץ 12', 'http://x.example/12/index.m3u8?a=1'],
    ['i24 News', 'https://i24.example/live.m3u8'],
    ['ch.m3u8', 'https://bare.example/live/ch.m3u8'],
  ]);
});

test('EXTINF name wins over an inline-looking URL line', () => {
  const l = parseM3U('#EXTM3U\n#EXTINF:-1,שם מהרשימה\nhttps://a.example/1.m3u8\n');
  assert.equal(l[0].name, 'שם מהרשימה');
});

test('per-channel user agent / referrer (EXTVLCOPT, attribute, Kodi pipe)', () => {
  const l = parseM3U(`#EXTM3U
#EXTINF:-1 group-title="A",One
#EXTVLCOPT:http-user-agent=Mozilla/5.0 Test
#EXTVLCOPT:http-referrer=https://ref.example/
https://a.example/1.m3u8
#EXTINF:-1 user-agent="MyUA",Two
https://a.example/2.m3u8
#EXTINF:-1,Three
https://a.example/3.ts|User-Agent=Kodi%2F20&Referer=https://r.example/
#EXTINF:-1,Four
https://a.example/4.m3u8
`);
  assert.deepEqual(l.map((c) => [c.name, c.url, c.ua, c.ref]), [
    ['One', 'https://a.example/1.m3u8', 'Mozilla/5.0 Test', 'https://ref.example/'],
    ['Two', 'https://a.example/2.m3u8', 'MyUA', undefined],
    ['Three', 'https://a.example/3.ts', 'Kodi/20', 'https://r.example/'],
    ['Four', 'https://a.example/4.m3u8', undefined, undefined],
  ]);
});

test('hidden channels / categories and custom icons', async () => {
  const { applyTvPrefs, toggleTvPref } = await import('../src/tv.js');
  const list = [{ id: 'a', name: 'A', group: 'חדשות', logo: 'x' }, { id: 'b', name: 'B', group: 'ילדים', logo: '' }, { id: 'c', name: 'C', group: '' }, { id: 'd', name: 'D', group: 'חדשות' }];
  let p = toggleTvPref(undefined, 'channel', 'd');
  p = toggleTvPref(p, 'group', 'ילדים');
  assert.deepEqual(p, { hidden: ['d'], hiddenGroups: ['ילדים'] });
  const v = applyTvPrefs(list, p, { a: 'data:image/png;base64,AAA' });
  assert.deepEqual(v.map((c) => [c.id, c.logo]), [['a', 'data:image/png;base64,AAA'], ['c', undefined]]);
  assert.equal(list[0].logo, 'x', 'input untouched');
  assert.deepEqual(applyTvPrefs(list, toggleTvPref(p, 'group', 'ילדים'), {}).map((c) => c.id), ['a', 'b', 'c']);
  assert.deepEqual(applyTvPrefs(list, { hiddenGroups: [''] }).map((c) => c.id), ['a', 'b', 'd'], "'' hides channels without a category");
});

test('hide every channel of a category, then show a chosen one', async () => {
  const { setChannelsHidden, toggleTvPref, applyTvPrefs } = await import('../src/tv.js');
  const list = [{ id: 'm1', group: 'סרטים' }, { id: 'm2', group: 'סרטים' }, { id: 'm3', group: 'סרטים' }, { id: 'n1', group: 'חדשות' }];
  let p = setChannelsHidden({ hidden: ['n1'], hiddenGroups: [] }, ['m1', 'm2', 'm3'], true);
  p = toggleTvPref(p, 'channel', 'm2');
  assert.deepEqual(applyTvPrefs(list, p).map((c) => c.id), ['m2']);
  assert.deepEqual(setChannelsHidden(p, ['m1', 'm3'], false).hidden, ['n1']);
});
