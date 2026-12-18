// Which speaker the tablet's sound actually goes to. Pure (tested with node --test).
// The APK lists Android's audio outputs (AudioDeviceInfo type + product name) via
// window.GolanNative.audioOutputs(); media goes to an external device when one is connected.
const KIND = {
  8: 'bt', 26: 'bt', 27: 'bt', 30: 'bt', // Bluetooth A2DP, BLE headset/speaker/broadcast
  3: 'wired', 4: 'wired', 22: 'usb', 11: 'usb', 12: 'usb', 9: 'hdmi', 10: 'hdmi',
  2: 'speaker',
};
const RANK = ['bt', 'wired', 'usb', 'hdmi', 'speaker']; // first one present is where media plays

export function pickOutput(list) {
  if (!Array.isArray(list)) return { kind: 'unknown', name: '' };
  for (const kind of RANK) {
    const d = list.find((x) => x && KIND[x.type] === kind);
    if (d) return { kind, name: kind === 'speaker' ? '' : String(d.name || '').trim() };
  }
  return { kind: 'unknown', name: '' };
}

const LABEL = { wired: 'אוזניות', usb: 'התקן USB', hdmi: 'HDMI', speaker: 'רמקול הטאבלט', unknown: 'רמקול המכשיר' };
export const outputLabel = (o) => (o?.kind === 'bt' ? (o.name ? `בלוטות׳ · ${o.name}` : 'רמקול בלוטות׳') : LABEL[o?.kind] || LABEL.unknown);

// Reads the current outputs from the APK; null in a browser (the web can't tell).
export function readOutputs() {
  try {
    const raw = globalThis.window?.GolanNative?.audioOutputs?.();
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
