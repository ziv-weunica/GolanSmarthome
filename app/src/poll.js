// Pure helpers for the Shelly poll loop and commands (used by store.jsx; tested with node --test).
import { parseStatus } from './shelly.js';

// Patch for one row from its device's status reply (null = no reply).
// online = the device answered. missing = it answered but has no such channel.
// A light row whose channel exists as the other kind (relay vs dimmer) gets its kind fixed.
// held = a command was just sent: keep the row's on/level/pos.
export function rowPatch(row, cover, json, gen, held) {
  if (!json) return { online: false };
  let kind = cover ? 'cover' : row.kind === 'switch' ? 'switch' : 'light';
  let st = parseStatus(json, gen, kind, row.ch);
  const patch = { online: true, missing: false };
  if (!st && !cover) {
    const other = kind === 'light' ? 'switch' : 'light';
    const alt = parseStatus(json, gen, other, row.ch);
    if (alt) { st = alt; kind = other; patch.kind = other; }
  }
  if (!st) return { online: true, missing: true };
  if (!held) Object.assign(patch, st);
  return patch;
}

// Rows to move to a new IP: the scan found their MAC at another address. found = { mac: ip }.
// Returns { lights: {id: {ip}}, shades: {...} } with only the rows that changed.
export function relocate(lights, shades, found) {
  const pick = (rows) => Object.fromEntries((rows || []).filter((r) => r.mac && found[r.mac] && found[r.mac] !== r.ip).map((r) => [r.id, { ip: found[r.mac], online: false }]));
  return { lights: pick(lights), shades: pick(shades) };
}

// A command that failed: show the row's state from before the command again, and mark it offline.
export const revertPatch = (prev) => ({ ...(prev || {}), online: false });
