export const AMBER = '#f0a04b';
// Devices marked hidden in Settings → ניהול התקנים stay configured (and still follow scenes) but aren't shown.
export const shown = (list) => (list || []).filter((x) => !x.hidden);
export const PHOTOS = [
  { id: 'bay', src: `${import.meta.env.BASE_URL}assets/family-bay.jpeg`, pos: '50% 40%' },
  { id: 'sunset', src: `${import.meta.env.BASE_URL}assets/family-sunset.jpeg`, pos: '50% 35%' },
  { id: 'canal', src: `${import.meta.env.BASE_URL}assets/family-canal.jpeg`, pos: '50% 40%' },
  { id: 'trio', src: `${import.meta.env.BASE_URL}assets/sunset-trio.jpeg`, pos: '50% 40%' },
  { id: 'table', src: `${import.meta.env.BASE_URL}assets/family-table.jpeg`, pos: '50% 40%' },
];
export const NAV = [
  { id: 'home', label: 'בית', title: 'בית', d: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
  { id: 'media', label: 'מדיה', title: 'מדיה', d: 'M3 5h18v12H3z M8 21h8 M12 17v4' },
  { id: 'lights', label: 'תאורה', title: 'תאורה', d: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z' },
  { id: 'shades', label: 'תריסים', title: 'תריסים', d: 'M3 3h18 M5 3v18 M19 3v18 M5 8h14 M5 12h14 M5 16h14' },
  { id: 'cams', label: 'מצלמות', title: 'מצלמות אבטחה', d: 'M3 7h12v10H3z M15 10.5l6-3.5v10l-6-3.5' },
  { id: 'settings', label: 'הגדרות', title: 'הגדרות', d: 'M4 6h9 M17 6h3 M15 4v4 M4 12h3 M11 12h9 M9 10v4 M4 18h11 M19 18h1 M17 16v4' },
];
export const STATIONS = [
  // Built-in stations: the default favourites, and the fallback when the station list can't be loaded.
  // `url`: live internet stream, played on the tablet's own speaker (checked Dec 2026).
  { id: 'glz', name: 'גלגלצ', freq: '91.8 FM', genre: 'פופ ולהיטים', url: 'https://glzwizzlv.bynetcdn.com/glglz_mp3' },
  { id: 'kan88', name: 'כאן 88', freq: '88.0 FM', genre: 'מוזיקה אלטרנטיבית', url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/KAN_88.mp3' },
  { id: 'eco', name: 'eco99fm', freq: '99.0 FM', genre: 'מוזיקה ותוכן', url: 'https://eco01.livecdn.biz/ecolive/99fm_aac/icecast.audio' },
  { id: '103', name: '103FM', freq: '103.0 FM', genre: 'אקטואליה ושיחות', url: 'https://cdn.cybercdn.live/103FM/Live/icecast.audio' },
  { id: 'tla', name: 'רדיו תל אביב', freq: '102.0 FM', genre: 'מוזיקה ובידור', url: 'https://102.livecdn.biz/102fm_aac' },
  { id: 'gimel', name: 'כאן גימל', freq: '97.8 FM', genre: 'מוזיקה ישראלית', url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/KAN_GIMMEL.mp3' },
];
export const CHANNELS = [
  { id: 'c11', num: '11', name: 'כאן 11' }, { id: 'c12', num: '12', name: 'קשת 12' }, { id: 'c13', num: '13', name: 'רשת 13' },
  { id: 'c14', num: '14', name: 'עכשיו 14' }, { id: 'c15', num: '15', name: 'i24NEWS' }, { id: 'c23', num: '23', name: 'כאן חינוכית' },
];
export const APPS = [{ id: 'nf', name: 'Netflix' }, { id: 'yt', name: 'YouTube' }, { id: 'dp', name: 'Disney+' }, { id: 'atv', name: 'Apple TV' }];
export const ROOMS = ['הכל', 'סלון', 'אוכל ומטבח', 'חדרי שינה', 'שירותים ושירות', 'מעבר ומרפסת'];
export const SCENES = [
  { id: 'morning', name: 'בוקר טוב', desc: 'תריסים נפתחים, מטבח מואר' },
  { id: 'away', name: 'יציאה מהבית', desc: 'הכל כבוי, אזעקה דרוכה' },
  { id: 'evening', name: 'ערב רגוע', desc: 'אור חם 40%, רדיו בסלון' },
  { id: 'cinema', name: 'מצב קולנוע', desc: 'חושך, תריסים סגורים, Netflix' },
  { id: 'dinner', name: 'ארוחת שישי', desc: 'סלון ומטבח 70%, מרפסת' },
  { id: 'night', name: 'לילה טוב', desc: 'כיבוי כללי, שביל 30%' },
];
export const EVENTS = [
  { t: '16:12', cam: 'דלת כניסה', e: 'תנועה — שליח בדלת' },
  { t: '14:47', cam: 'חניה רכב', e: 'רכב נכנס לחניה' },
  { t: '08:20', cam: 'דלת כניסה', e: 'דלת הכניסה נפתחה' },
];
export const MEMBERS = [
  { i: 'א', name: 'אבא', role: 'מנהל' }, { i: 'א', name: 'אמא', role: 'מנהלת' },
  { i: 'ב', name: 'הבת הגדולה', role: 'משתמשת' }, { i: 'ב', name: 'הבן', role: 'משתמש' }, { i: 'ק', name: 'הקטנה', role: 'הרשאות ילד' },
];
export const PREFS = [
  { k: 'night', name: 'מצב לילה אוטומטי', desc: 'עמעום המסך בין 23:00 ל־06:00' },
  { k: 'motion', name: 'התראות תנועה', desc: 'מהמצלמות החיצוניות בלבד' },
  { k: 'lock', name: 'קוד לנטרול אזעקה', desc: 'נדרש לפני כיבוי המערכת' },
  { k: 'sounds', name: 'צלילי מגע', desc: 'משוב קולי בלחיצה' },
];
// Default devices. `ip` + `ch` point at a Shelly channel on the LAN (set them in Settings → ניהול התקנים).
// `kind`: 'light' (dimmer) or 'switch' (relay, on/off only). `online` is live state, refreshed by polling.
export const DEFAULTS = {
  screen: 'home', scene: 'evening', armed: false, room: 'הכל',
  lights: [
    [1, 'סלון', 'סלון 1', true, 40], [2, 'סלון', 'סלון 2', true, 45], [3, 'סלון', 'סלון אווירה', false, 30],
    [4, 'אוכל ומטבח', 'פינת אוכל', true, 50], [5, 'אוכל ומטבח', 'מטבח', true, 60], [6, 'אוכל ומטבח', 'ספוטים פינת אוכל', false, 70],
    [7, 'שירותים ושירות', 'משרד / חדר כביסה', false, 80], [8, 'שירותים ושירות', 'שירותים גדולים', false, 70],
    [9, 'חדרי שינה', 'חדר שינה נועם', false, 30], [10, 'חדרי שינה', 'חדר שינה עידו', false, 30],
    [11, 'חדרי שינה', 'חדר שינה אורי', false, 30], [12, 'חדרי שינה', 'חדר שינה הורים', false, 30],
    [13, 'שירותים ושירות', 'שירותים הורים', false, 60], [14, 'מעבר ומרפסת', 'מזדרון', true, 40], [15, 'מעבר ומרפסת', 'מרפסת', true, 55],
  ].map(([id, room, name, on, level]) => ({ id, room, name, on, level, ip: '', ch: 0, kind: 'light', online: false })),
  shades: [[1, 'מרפסת', 30], [2, 'חדר עידו', 50], [3, 'חדר אורי', 0], [4, 'חדר הורים', 0]]
    .map(([id, name, pos]) => ({ id, room: 'תריס חשמלי', name, pos, ip: '', ch: 0, online: false })),
  cams: [
    { id: 1, name: 'דלת כניסה', src: `${import.meta.env.BASE_URL}assets/family-canal.jpeg`, size: 'auto 380%', pos: '100% 0%', snapshot: '', app: 'com.smartaddx.vicohome' },
    { id: 2, name: 'חניה רכב', src: `${import.meta.env.BASE_URL}assets/family-canal.jpeg`, size: 'auto 500%', pos: '0% 0%', snapshot: '', app: 'com.smartaddx.vicohome' },
  ],
  // Radio favourites (shown first; the full list comes from Radio Browser). Starts with the built-in stations.
  radioFavs: STATIONS.map((x) => ({ id: x.id, name: x.name, url: x.url, logo: '', genre: x.genre, freq: x.freq })),
  mediaTab: 'radio', np: { kind: 'radio', id: 'glz' }, playing: true, volume: 45,
  zones: { 'סלון': true, 'מטבח': true, 'מרפסת': false, 'חדר הורים': false },
  cam: 0, saver: ['bay', 'sunset', 'trio', 'canal'],
  prefs: { night: true, motion: true, lock: true, sounds: false, saverAuto: true, saverDelay: 2 },
  startScreen: 'home', heroPhoto: 'bay', navLabels: true,
  admin: { pinHash: '' }, net: { prefix: '10.100.102' },
};
