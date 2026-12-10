// TV channels from an M3U playlist (a link, or a file chosen on the tablet) set in Settings → ערוצים.
// A plain text file also works: one channel per line, "name, url" (or "name | url", or just the url).
// Pure helpers (tested with node --test) + the fetch with a cache.
import { get } from './shelly.js';

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const attr = (line, name) => { const m = line.match(new RegExp(`${name}="([^"]*)"`, 'i')); return m ? clean(m[1]) : ''; };
const abs = (u, base) => { try { return new URL(u, base || undefined).href; } catch { return ''; } };
const MAX = 1500;

const URL_IN = /(https?:\/\/\S+)\s*$/i;
// M3U / M3U8 playlist or plain text -> [{ id, name, url, logo, group }]. Only http(s) streams, one per URL, in file order.
export function parseM3U(text, base = '') {
  if (typeof text !== 'string') return [];
  const out = [], seen = new Set();
  let info = null;
  for (const raw of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^#EXTINF/i.test(line)) {
      const comma = line.search(/,(?=[^"]*$)/); // the name follows the last comma outside quotes
      info = { ...info, name: comma >= 0 ? clean(line.slice(comma + 1)) : '', logo: attr(line, 'tvg-logo'), group: attr(line, 'group-title'), tvgName: attr(line, 'tvg-name'), ua: attr(line, 'user-agent') || info?.ua || '' };
      continue;
    }
    // Per-channel HTTP options some IPTV lists carry (played by the native player in the APK).
    const opt = line.match(/^#EXTVLCOPT:\s*http-(user-agent|referrer|referer)\s*=\s*(.+)$/i);
    if (opt) { info = info || { name: '', logo: '', group: '' }; info[/agent/i.test(opt[1]) ? 'ua' : 'ref'] = clean(opt[2]); continue; }
    if (/^#EXTGRP:/i.test(line)) { if (info && !info.group) info.group = clean(line.slice(8)); continue; }
    if (line.startsWith('#')) continue;
    // Plain text: "name, url" / "name | url" / "name<tab>url" on one line.
    const inl = !info && line.match(URL_IN);
    if (inl && inl.index > 0) info = { name: clean(line.slice(0, inl.index).replace(/[\s,;|=:\t-]+$/, '')), logo: '', group: '' };
    // Kodi style options after the link: url|User-Agent=...&Referer=...
    const [link, pipe = ''] = (inl ? inl[1] : line).split('|');
    const kv = Object.fromEntries(pipe.split('&').map((x) => x.split('=')).filter((x) => x.length > 1).map(([k, ...v]) => [k.toLowerCase(), clean(decodeURIComponent(v.join('=')))]));
    const url = abs(link, base);
    if (/^https?:\/\//i.test(url) && !seen.has(url)) {
      seen.add(url);
      const name = info?.name || info?.tvgName || decodeURIComponent(url.split('/').pop().split('?')[0] || '') || url;
      const logo = /^https?:\/\//i.test(info?.logo || '') ? info.logo : '';
      const ch = { id: url, name, url, logo, group: info?.group || '' };
      const ua = kv['user-agent'] || info?.ua, ref = kv.referer || kv.referrer || info?.ref;
      if (ua) ch.ua = ua;
      if (ref) ch.ref = ref;
      out.push(ch);
      if (out.length >= MAX) break;
    }
    info = null;
  }
  return out;
}

// Channel groups in order of first appearance (for the filter chips).
export const groupsOf = (list) => [...new Set((list || []).map((c) => c.group).filter(Boolean))];

const CACHE = 'golan-smart-home/tv-cache';
const DAY = 24 * 3600 * 1000;
export function readChannels(src) {
  try { const c = JSON.parse(localStorage.getItem(CACHE) || 'null'); return c && c.src === src && Array.isArray(c.list) ? c : null; } catch { return null; }
}
// A playlist / text file chosen on the tablet: parsed once and kept in the cache (there is no link to download it again).
// Returns { src, list, error }; src ('file:<name>') goes into state.tvM3u.
export const FILE = 'file:';
export function saveFileChannels(name, text) {
  const list = parseM3U(text);
  if (!list.length) return { src: '', list: [], error: 'בקובץ לא נמצאו ערוצים (צריך M3U, או שורה לכל ערוץ: שם, קישור).' };
  const src = FILE + (clean(name) || 'channels.txt');
  try { localStorage.setItem(CACHE, JSON.stringify({ src, at: Date.now(), list })); } catch { return { src: '', list: [], error: 'הקובץ גדול מדי לשמירה בטאבלט.' }; }
  return { src, list, error: '' };
}

// The playlist's channels: from the cache when it's from the same link and under a day old, else downloaded.
// Resolves to { list, error }: error is '' on success; on a failed download the older cached list is kept.
export async function loadChannels(src, { force = false } = {}) {
  src = clean(src);
  if (!src) return { list: [], error: '' };
  const cached = readChannels(src);
  if (src.startsWith(FILE)) return cached?.list.length ? { list: cached.list, error: '' } : { list: [], error: 'קובץ הערוצים לא נמצא בטאבלט. טענו אותו שוב בהגדרות.' };
  if (!force && cached?.list.length && Date.now() - cached.at < DAY) return { list: cached.list, error: '' };
  const text = await get(src, 15000, true);
  const list = parseM3U(text || '', src);
  if (list.length) {
    try { localStorage.setItem(CACHE, JSON.stringify({ src, at: Date.now(), list })); } catch {}
    return { list, error: '' };
  }
  const error = text == null ? 'לא הצלחנו להוריד את הקובץ. בדקו את הקישור והחיבור לאינטרנט.' : 'הקובץ לא נראה כמו רשימת M3U עם ערוצים.';
  return { list: cached?.list || [], error };
}

// ---- What the family sees: hidden channels / categories and custom icons (Settings → ערוצים) ----
// prefs = { hidden: [channel id], hiddenGroups: [group name; '' = no category] } (in the app state);
// logos = { [channel id]: image data URL } (own storage key, so the big images aren't rewritten on every state change).
export function applyTvPrefs(list, prefs, logos) {
  const hid = new Set(prefs?.hidden || []), hg = new Set(prefs?.hiddenGroups || []);
  return (list || []).filter((c) => !hid.has(c.id) && !hg.has(c.group || ''))
    .map((c) => (logos?.[c.id] ? { ...c, logo: logos[c.id] } : c));
}
// Show/hide one channel or a whole category: returns the new prefs.
export function toggleTvPref(prefs, kind, key) {
  const p = { hidden: [...(prefs?.hidden || [])], hiddenGroups: [...(prefs?.hiddenGroups || [])] };
  const k = kind === 'group' ? 'hiddenGroups' : 'hidden';
  p[k] = p[k].includes(key) ? p[k].filter((x) => x !== key) : [...p[k], key];
  return p;
}

const LOGOS = 'golan-smart-home/tv-logos';
export function readLogos() { try { return JSON.parse(localStorage.getItem(LOGOS) || '{}') || {}; } catch { return {}; } }
// Set (or, with '', remove) a channel's custom icon. Returns false when there is no room left to store it.
export function setLogo(id, dataUrl) {
  const all = readLogos();
  if (dataUrl) all[id] = dataUrl; else delete all[id];
  try { localStorage.setItem(LOGOS, JSON.stringify(all)); } catch { return false; }
  try { window.dispatchEvent(new Event('golan:tvlogos')); } catch {}
  return true;
}
// Hide (or show) many channels at once, e.g. every channel of a category, to then turn on only a few.
export function setChannelsHidden(prefs, ids, hidden) {
  const set = new Set(prefs?.hidden || []);
  for (const id of ids) { if (hidden) set.add(id); else set.delete(id); }
  return { hidden: [...set], hiddenGroups: [...(prefs?.hiddenGroups || [])] };
}
