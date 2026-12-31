import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWeather, weatherText, weatherUrl } from '../src/weather.js';

test('url uses the chosen city, unknown city falls back to the first', () => {
  assert.match(weatherUrl('ktz'), /latitude=32\.99&longitude=35\.69&/);
  assert.equal(weatherUrl('nope'), weatherUrl('tlv'));
});

test('reply becomes temperature, Hebrew text and icon', () => {
  const w = parseWeather({ current: { temperature_2m: 14.6, weather_code: 61, is_day: 1 } });
  assert.deepEqual(w, { temp: 15, text: 'גשם', icon: 'rain' });
  assert.equal(weatherText(w), '15° גשם');
  assert.equal(parseWeather({ current: { temperature_2m: 9, weather_code: 0, is_day: 0 } }).icon, 'night');
  assert.equal(weatherText(parseWeather({ current: { temperature_2m: 9, weather_code: 1234 } })), '9°');
  assert.equal(parseWeather({ error: true }), null);
  assert.equal(parseWeather(null), null);
});
