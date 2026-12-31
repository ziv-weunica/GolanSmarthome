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

// Line icons (24x24) by `icon`.
const CLOUD = 'M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z';
const UP_CLOUD = 'M7 14h10a3.5 3.5 0 0 0 .4-7 6 6 0 0 0-11.3 1.2A3 3 0 0 0 7 14z';
export const WEATHER_ICONS = {
  clear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  night: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  partly: 'M8 4V2.5 M3.8 5.8 2.7 4.7 M2.5 10H1 M12.2 5.8l1.1-1.1 M5 11.5A3.5 3.5 0 0 1 11 7.3 M8 20h9.5a3.5 3.5 0 0 0 .4-7 5.5 5.5 0 0 0-10.4 1.2A3 3 0 0 0 8 20z',
  cloud: CLOUD,
  fog: `${UP_CLOUD} M5 18h14 M8 21h8`,
  rain: `${UP_CLOUD} M8 17l-1 3 M12 17l-1 3 M16 17l-1 3`,
  snow: `${UP_CLOUD} M8 18h.01 M12 20h.01 M16 18h.01`,
  storm: `${UP_CLOUD} M13 15l-3 4h4l-3 4`,
};
