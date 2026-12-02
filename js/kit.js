// Shared helpers for every game: board size, seeded random, small math, and the common game base.
import { effects } from './lowpoly.js';
// The board is always 520 tall. Its width is 360 (a portrait phone) unless the game supports wide boards and the screen is landscape;
// W is a live binding, so every game reads the current width each time it updates or draws.
export const MIN_W = 360, MAX_W = 760;
export let H = 520, W = MIN_W;
// Games that fill the whole screen (Miles) take any board size, and keep clear of the notch and home bar with SAFE (in board units).
export const SAFE = { l: 0, r: 0 };
export const setSize = (w, h) => { W = Math.round(Math.min(1600, Math.max(MIN_W, w))); H = Math.round(Math.max(300, h)); return W; };
export const setWidth = w => { W = Math.round(Math.min(MAX_W, Math.max(MIN_W, w))); return W; };
export const GOOD = '#1f7a4a', BAD = '#c43d2b', GREAT = '#1f5f9e';

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const wrap = (v, size) => ((v % size) + size) % size;
export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
export const pick = (rand, list) => list[Math.floor(rand() * list.length)];
export const between = (rand, a, b) => a + rand() * (b - a);

// Every game is a plain object with update(dt, t), draw(c) and optional down/move/up/key.
// The base adds a score that never drops below zero, floating messages, and gems earned.
export function base(extra) {
  return {
    score: 0, now: 0, gems: 0, fx: effects(), finished: false, win: false, sounds: [], touch: false,
    // Games ask for a sound by name; the engine plays it, so games stay free of browser code.
    sfx(name, delay = 0) { if (this.sounds.length < 8) this.sounds.push(delay ? { name, delay } : name); },
    // A band instrument note, possibly scheduled a moment ahead.
    voice(kind, freq, delay, len, vol) { if (this.sounds.length < 60) this.sounds.push({ voice: kind, freq, delay, len, vol }); },
    gain(points, text, color) { this.score = Math.max(0, this.score + points); if (text) this.fx.say(this.now, text, color ?? (points < 0 ? BAD : GOOD)); },
    say(text, color = GOOD) { this.fx.say(this.now, text, color); },
    end(win = false) { if (!this.finished) { this.finished = true; this.win = win; } },
    ...extra,
  };
}
