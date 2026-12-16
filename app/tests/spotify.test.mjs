import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { NATIVE_REDIRECT, authUrl, b64url, errorText, parseCallback, parsePlayer, pickDevice, redirectFor } from '../src/spotify.js';

test('PKCE challenge: base64url of SHA-256 (RFC 7636 example)', () => {
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  const digest = createHash('sha256').update(verifier).digest();
  assert.equal(b64url(digest), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});

test('redirect and login URL', () => {
  assert.equal(redirectFor(true, {}), NATIVE_REDIRECT);
  assert.equal(redirectFor(false, { origin: 'https://ziv-weunica.github.io', pathname: '/GolanSmarthome/' }), 'https://ziv-weunica.github.io/GolanSmarthome/');
  const u = new URL(authUrl({ clientId: 'abc', redirect: NATIVE_REDIRECT, challenge: 'ch', state: 'st' }));
  assert.equal(u.origin + u.pathname, 'https://accounts.spotify.com/authorize');
  assert.equal(u.searchParams.get('redirect_uri'), 'golan-smarthome://spotify-callback');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.match(u.searchParams.get('scope'), /user-modify-playback-state/);
});

test('parse redirect callbacks', () => {
  assert.deepEqual(parseCallback('golan-smarthome://spotify-callback?code=C1&state=S1'), { code: 'C1', state: 'S1', error: '' });
  assert.deepEqual(parseCallback('https://x.io/app/?error=access_denied&state=S2'), { code: '', state: 'S2', error: 'access_denied' });
  assert.equal(parseCallback('https://x.io/app/?kiosk'), null);
  assert.equal(parseCallback('not a url'), null);
});

test('parse player state', () => {
  assert.equal(parsePlayer(null), null);
  const p = parsePlayer({
    is_playing: true, progress_ms: 1000, context: { uri: 'spotify:playlist:1' },
    device: { id: 'd1', name: 'Tablet', type: 'Tablet', volume_percent: 30, supports_volume: false },
    item: { name: 'שיר', duration_ms: 200000, artists: [{ name: 'א' }, { name: 'ב' }], album: { images: [{ url: 'big', width: 640 }, { url: 'mid', width: 300 }, { url: 'small', width: 64 }] } },
  });
  assert.deepEqual(p, { playing: true, title: 'שיר', artist: 'א, ב', art: 'mid', progress: 1000, duration: 200000, context: 'spotify:playlist:1', device: { id: 'd1', name: 'Tablet', type: 'Tablet', volume: 30, canVolume: false } });
});

test('device choice and error text', () => {
  const devs = [{ id: 'a', name: 'Echo', type: 'Speaker' }, { id: 'b', name: 'Galaxy Tab', type: 'Tablet' }, { id: 'c', name: 'TV', type: 'TV' }];
  assert.equal(pickDevice([], 'x'), null);
  assert.equal(pickDevice(devs, '').id, 'b');
  assert.equal(pickDevice(devs, 'TV').id, 'c');
  assert.equal(pickDevice([...devs, { id: 'd', name: 'PC', type: 'Computer', is_active: true }], 'TV').id, 'd');
  assert.match(errorText(403, 'PREMIUM_REQUIRED'), /Premium/);
  assert.match(errorText(404), /אין מכשיר/);
});
