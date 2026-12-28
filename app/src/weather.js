// Current weather for the chosen city, from Open-Meteo (free, no key; only the city's coordinates are sent).
// Pure: no React, no import.meta (tested in tests/weather.test.mjs).
import { CITIES } from './schedule.js';

export const REFRESH_MS = 30 * 60000, RETRY_MS = 2 * 60000, STALE_MS = 3 * 3600000;

export function weatherUrl(cityId) {
  const [, , lat, lon] = CITIES.find((c) => c[0] === cityId) || CITIES[0];
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day`;
}

// WMO weather codes -> [codes, Hebrew text, icon].
const KINDS = [
  [[0], 'בהיר', 'clear'], [[1], 'בהיר ברובו', 'clear'], [[2], 'מעונן חלקית', 'partly'], [[3], 'מעונן', 'cloud'],
  [[45, 48], 'ערפל', 'fog'], [[51, 53, 55, 56, 57], 'טפטוף', 'rain'], [[61, 63, 66, 80, 81], 'גשם', 'rain'],
  [[65, 67, 82], 'גשם חזק', 'rain'], [[71, 73, 75, 77, 85, 86], 'שלג', 'snow'], [[95, 96, 99], 'סופת רעמים', 'storm'],
];

// { temp, text, icon } from the reply, or null if it isn't a weather reply.
export function parseWeather(json) {
  const c = json?.current;
  if (!c || !Number.isFinite(c.temperature_2m)) return null;
  const [, text, icon] = KINDS.find(([codes]) => codes.includes(c.weather_code)) || [null, '', 'cloud'];
  return { temp: Math.round(c.temperature_2m), text, icon: icon === 'clear' && c.is_day === 0 ? 'night' : icon };
}

export const weatherText = (w) => (w ? `${w.temp}°${w.text ? ` ${w.text}` : ''}` : '');
