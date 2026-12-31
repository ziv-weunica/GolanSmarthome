// The skins, and which one is on screen. Pure (tested in tests/house.test.mjs).
export const SKINS = [['classic', 'קלאסי'], ['house', 'הבית'], ['mono', 'שחור לבן'], ['window', 'חלון']];
// Settings always keeps the classic look. "הבית" waits for its model (house/pack.js).
export const skinNow = (s, pack) => (s.screen === 'settings' || (s.skin === 'house' && !pack) || !SKINS.some((k) => k[0] === s.skin) ? 'classic' : s.skin);
