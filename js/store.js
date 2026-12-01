// Everything saved on this device: best scores and stars per level, gems and upgrades, settings.
// Storage can be blocked (private windows, embedded pages), so every touch is guarded and it falls back to memory.
const KEY = 'backpacker-arcade:v1';
const fresh = () => ({ scores: {}, gems: 0, up: {}, sound: true, plays: {}, tot: {}, kv: {} });
let data = (() => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return fresh(); } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };

export const best = (id, i) => data.scores[id]?.[i]?.best ?? 0;
export const stars = (id, i) => data.scores[id]?.[i]?.stars ?? 0;
export const gameStars = (id, count) => Array.from({ length: count }, (_, i) => stars(id, i)).reduce((a, b) => a + b, 0);
// Add ?unlock to the address to open every level (handy for testing).
const OPEN = typeof location !== 'undefined' && /[?&]unlock/.test(location.search);
export const unlockAll = OPEN;
export const unlocked = (id, i) => OPEN || i === 0 || stars(id, i - 1) >= 1;
export const plays = id => data.plays[id] ?? 0;
// Everything scored in a game added together. For Miles that is the total feet travelled across every trip.
export const total = id => data.tot?.[id] ?? 0;
// Free-form saved state for one game (Miles keeps the vehicles it has found here).
export const kv = id => ({ ...data.kv?.[id] });
export function setKv(id, obj) { (data.kv ??= {})[id] = { ...obj }; save(); }
// Add to a game's running total as it happens, so nothing is lost if a trip is cut short.
export function addTotal(id, n) { if (n > 0) { data.tot[id] = (data.tot[id] ?? 0) + n; save(); } }
export function record(id, i, score, earned, noTotal = false) {
  const row = (data.scores[id] ??= {}), old = row[i] ?? { best: 0, stars: 0 };
  const isBest = score > old.best;
  row[i] = { best: Math.max(old.best, score), stars: Math.max(old.stars, earned) };
  data.plays[id] = (data.plays[id] ?? 0) + 1;
  if (!noTotal) data.tot[id] = (data.tot[id] ?? 0) + Math.max(0, score);
  save();
  return isBest;
}
export const gems = () => data.gems;
export function addGems(n) { data.gems += Math.max(0, Math.floor(n)); save(); }
export const upgrades = id => ({ ...data.up[id] });
export function buy(id, upId, cost) {
  if (data.gems < cost) return false;
  data.gems -= cost;
  (data.up[id] ??= {})[upId] = (data.up[id][upId] ?? 0) + 1;
  save();
  return true;
}
export const soundSetting = () => data.sound;
// The sound sync for rhythm games, in milliseconds. null means use what the device reports.
export const syncMs = () => data.syncMs ?? null;
export function setSyncMs(v) { data.syncMs = v; save(); }
export function setSoundSetting(on) { data.sound = on; save(); }
export function reset() { data = fresh(); save(); }
