// Radio stations from Radio Browser (radio-browser.info): a free, open, community-kept directory
// that checks every stream regularly. Pure helpers (tested with node --test) + the fetch with a cache.
import { get } from './shelly.js';

export const RB_HOSTS = ['de1.api.radio-browser.info', 'de2.api.radio-browser.info'];
export const stationsUrl = (host) => `https://${host}/json/stations/search?countrycode=IL&hidebroken=true&order=clickcount&reverse=true&limit=200`;

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const httpUrl = (u) => /^https?:\/\//i.test(u || '');

// Radio Browser entries -> [{ id, name, url, logo, genre }], working streams only, one per name, most played first.
export function normalizeStations(list) {
  if (!Array.isArray(list)) return [];
  const best = new Map();
  for (const r of list) {
    if (!r || typeof r !== 'object' || Number(r.lastcheckok) !== 1 || Number(r.hls) === 1) continue;
    const name = clean(r.name);
    const cands = [r.url_resolved, r.url].filter(httpUrl);
    const url = cands.find((u) => /^https:/i.test(u)) || cands[0];
    if (!name || !url || /\.m3u8(\?|$)/i.test(url)) continue;
    const key = name.toLowerCase();
    const clicks = Number(r.clickcount) || 0;
    const prev = best.get(key);
    if (prev && prev.clicks >= clicks) continue;
    const genre = clean(r.tags).split(',').map(clean).filter(Boolean).slice(0, 2).join(' · ');
    best.set(key, { clicks, s: { id: String(r.stationuuid || url), name, url, logo: httpUrl(r.favicon) ? r.favicon : '', genre } });
  }
  return [...best.values()].sort((a, b) => b.clicks - a.clicks).map((x) => x.s);
}

// Next/previous station in a list (wraps); null for an empty list.
export function nextStation(list, id, d) {
  if (!list?.length) return null;
  const i = list.findIndex((x) => x.id === id);
  return list[(((i < 0 ? (d > 0 ? -1 : 0) : i) + d) % list.length + list.length) % list.length];
}

const CACHE = 'golan-smart-home/radio-cache';
const DAY = 24 * 3600 * 1000;
// The Israeli station list: from the cache when it's less than a day old, else from Radio Browser
// (second server if the first fails). Falls back to an older cache; [] when nothing is available.
export async function loadStations({ force = false } = {}) {
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch {}
  if (!force && cached?.list?.length && Date.now() - cached.at < DAY) return cached.list;
  for (const h of RB_HOSTS) {
    const list = normalizeStations(await get(stationsUrl(h), 8000));
    if (list.length) {
      try { localStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), list })); } catch {}
      return list;
    }
  }
  return cached?.list || [];
}
