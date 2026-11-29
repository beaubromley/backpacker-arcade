// Campfire Beats: call and response around the fire. The trail guide drums a pattern; listen, count in, and drum it back in time.
// Early levels have one log drum, then two, then three drums around the fire (deep, middle, high). Later levels are fast, the patterns hide,
// and some rounds say BACKWARDS: you drum the pattern back in reverse. It is call and response, not a scrolling highway like Circuit Jam.
import { shade, poly, gem, beam, gradient, pine, ridge, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, lerp, GOOD, BAD, GREAT } from '../kit.js';
import { clock } from '../sound.js';

let FIRE = [W / 2, 300], DRUMS = {}; // set for the board's width when a round starts: the fire and drums stay in the middle, spread out a little more on a wide board
const layout = () => { const m = W / 2, k = 1 + (W / 360 - 1) * 0.8; FIRE = [m, 300]; DRUMS = { 1: [[m, 408]], 2: [[m - 76 * k, 408], [m + 76 * k, 408]], 3: [[m - 118 * k, 412], [m, 404], [m + 118 * k, 412]] }; };
const SIDE_COL = ['#e8924a', '#3fb5b0', '#c05ad8'], SIDE_FREQ = [92, 150, 236];
const COUNT = 4, GRACE = 0.2;

export default {
  id: 'campfire', title: 'Campfire Beats', tag: 'Rhythm', color: '#e8604c', wide: true, tapKey: true,
  blurb: 'The trail guide drums a pattern around the fire. Listen, count in, and drum it back in time.',
  how: 'Watch and listen while the guide plays, then tap the drums on the same beats after the count of four. With two or three drums, tap the left, middle or right of the screen. When a round says BACKWARDS, play the pattern in reverse.',
  keys: 'Space or click for the log drum. F and J (or the left and right arrows) for two drums. For three: F, G and J (or the left, down and right arrows).',
  levels: [
    { name: 'Campfire Clap', drums: 1, bpm: 104, len: 4, grid: 1, notes: [3, 5], rounds: 6, hint: true, stars: [275, 515, 695] },
    { name: 'Marshmallow Groove', drums: 2, bpm: 118, len: 4, grid: 0.5, notes: [4, 7], rounds: 7, hint: true, stars: [540, 1010, 1360] },
    { name: 'Three Log Drums', drums: 3, bpm: 120, len: 4, grid: 0.5, notes: [4, 8], rounds: 7, hint: true, stars: [570, 1060, 1435] },
    { name: 'Starlight Syncopation', drums: 3, bpm: 128, len: 8, grid: 0.5, notes: [6, 12], rounds: 8, hint: false, twist: true, stars: [1000, 1870, 2525] },
    { name: 'Wildfire Jam', drums: 3, bpm: 140, len: 8, grid: 0.25, notes: [9, 15], rounds: 9, hint: false, twist: true, stars: [1535, 2855, 3860] },
  ].map(l => ({ ...l, seconds: Math.ceil(2 + l.rounds * (l.len * 2 + 2 * COUNT + 3) * 60 / l.bpm + l.rounds * 2.2 + 6) })),
  make(level, rand) {
    layout();
    const beat = 60 / level.bpm, drums = DRUMS[level.drums];
    // A round's pattern: n hits on a grid of beats, on the downbeat most of the time, each one on a drum.
    const pattern = round => {
      const slots = Math.floor(level.len / level.grid), n = Math.min(slots, Math.round(lerp(level.notes[0], level.notes[1], round / (level.rounds - 1)))), picked = new Set();
      if (rand() < 0.75) picked.add(0);
      while (picked.size < n) picked.add(Math.floor(rand() * slots));
      let last = -1;
      return [...picked].sort((a, b) => a - b).map(sl => { let side = Math.floor(rand() * level.drums); if (level.drums > 1 && last >= 0 && rand() < 0.3) side = last; last = side; return { beat: sl * level.grid, side }; });
    };
    const g = base({
      level, beat, drums, round: 0, phase: 'intro', phaseAt: 0, hearts: 3, combo: 0, best: 0, hits: 0, perfects: 0, misses: 0, extras: 0, pat: [], ev: [], exp: [], flash: [-9, -9, -9], flip: false, pulse: 0, result: null, resultAt: -9, t0: null, grade: '', gradeAt: -9, say2: '',
      hud() { return `Round ${Math.min(level.rounds, this.round + 1)}/${level.rounds}`; },
      lock() { this.gems = 0; },
      // Seconds from now until `at`, measured on the audio clock so the tempo is steady.
      delayFor(at) { const ac = clock(); return Math.max(0, this.t0 !== null && ac > 0 ? this.t0 + at - ac : at - this.now); },
      sideAt(x) { const m = W / 2, h = 60 * (1 + (W / 360 - 1) * 0.8); return level.drums === 3 ? (x < m - h ? 0 : x < m + h ? 1 : 2) : level.drums === 2 ? (x < m ? 0 : 1) : 0; },
      down(x) { this.tap(this.sideAt(x)); },
      key(code, on) {
        if (!on) return;
        if (level.drums === 3) { if (code === 'KeyF' || code === 'ArrowLeft' || code === 'KeyA') return this.tap(0); if (code === 'KeyG' || code === 'ArrowDown' || code === 'KeyS' || code === 'Space' || code === 'Enter') return this.tap(1); if (code === 'KeyJ' || code === 'ArrowRight' || code === 'KeyD') return this.tap(2); return; }
        if (code === 'Space' || code === 'Enter') return this.tap(0);
        if (level.drums === 2) { if (code === 'KeyF' || code === 'ArrowLeft' || code === 'KeyA') return this.tap(0); if (code === 'KeyJ' || code === 'ArrowRight' || code === 'KeyD') return this.tap(1); }
        else if (code === 'KeyF' || code === 'KeyJ') this.tap(0);
      },
      tap(side) {
        if (this.finished) return;
        const now = this.now;
        this.flash[side] = now; this.voice('tom', SIDE_FREQ[side], 0, 0.3, 1); this.pulse = Math.max(this.pulse, 0.6);
        if (this.phase !== 'echo') return;
        // Match the tap to the nearest hit still waiting on this drum.
        let best = null, bd = GRACE;
        for (const e of this.exp) if (!e.done && e.side === side) { const d = Math.abs(e.t - now); if (d < bd) { bd = d; best = e; } }
        if (!best) { this.extras++; this.combo = 0; this.grade = 'OOPS'; this.gradeAt = now; return; }
        best.done = true; best.hit = bd < 0.07 ? 'perfect' : bd < 0.14 ? 'good' : 'ok'; best.err = best.t - now;
        this.hits++; this.combo++; this.best = Math.max(this.best, this.combo);
        const base = best.hit === 'perfect' ? 10 : best.hit === 'good' ? 6 : 3; if (best.hit === 'perfect') this.perfects++;
        this.score += base * (1 + Math.min(3, Math.floor(this.combo / 6)));
        this.grade = best.hit.toUpperCase(); this.gradeAt = now;
      },
      start(phase, now) { this.phase = phase; this.phaseAt = now; },
      // Lay out a stretch of time: four count-in ticks, then the hits.
      schedule(start, hitsToo) {
        this.ev = []; for (let i = 0; i < COUNT; i++) this.ev.push({ t: start + i * beat, kind: 'tick', accent: i === 0 });
        if (hitsToo) for (const p of this.pat) this.ev.push({ t: start + (COUNT + p.beat) * beat, kind: 'note', side: p.side });
      },
      update(dt, t) {
        // Tie the song clock to the audio clock so the drumming is steady.
        const ac = clock(); if (ac > 0) { const est = ac - t; if (this.t0 === null || Math.abs(est - this.t0) > 0.25) this.t0 = est; else this.t0 += (est - this.t0) * 0.04; }
        this.pulse = Math.max(0, this.pulse - dt * 2.4);
        // Everything scheduled plays a moment ahead of its time.
        for (const e of this.ev) {
          if (!e.sched && e.t - t < 0.12) { e.sched = true; const d = this.delayFor(e.t); if (e.kind === 'tick') this.voice('hat', 0, d, 0.06, e.accent ? 1 : 0.7); else this.voice('tom', SIDE_FREQ[e.side], d, 0.3, 1); }
          if (!e.shown && t >= e.t) { e.shown = true; if (e.kind === 'note') { this.flash[e.side] = e.t; this.pulse = Math.max(this.pulse, 0.7); } else this.pulse = Math.max(this.pulse, e.accent ? 0.3 : 0.15); }
        }
        const age = t - this.phaseAt;
        if (this.phase === 'intro') { if (age > 0.9) this.beginRound(t); return; }
        if (this.phase === 'listen') { if (age > (COUNT + level.len + 0.5) * beat) { this.schedule(t + 0.3, false); this.start('echo', t + 0.3); this.exp = this.pat.map(p => ({ t: t + 0.3 + (COUNT + (this.flip ? level.len - level.grid - p.beat : p.beat)) * beat, side: p.side, done: false })); this.hits0 = this.hits; } return; }
        if (this.phase === 'echo') {
          if (t - this.phaseAt > (COUNT + level.len + 0.6) * beat) this.finishRound(t);
          return;
        }
        if (this.phase === 'result' && age > 1.3) { if (this.hearts <= 0) { this.end(false); return; } if (this.round >= level.rounds) { this.say('Campfire legend!', GREAT); this.sfx('win'); this.end(true); return; } this.beginRound(t); }
      },
      beginRound(t) {
        this.pat = pattern(this.round); this.flip = !!level.twist && this.round % 3 === 2; this.schedule(t + 0.4, true); this.start('listen', t + 0.4); this.result = null;
      },
      finishRound(t) {
        let n = 0, good = 0, weight = 0; for (const e of this.exp) { n++; if (e.done) { good++; weight += e.hit === 'perfect' ? 1 : e.hit === 'good' ? 0.8 : 0.5; } else { this.misses++; this.combo = 0; } }
        const acc = weight / Math.max(1, n); this.result = { acc, hit: good, n, perfect: good === n && this.exp.every(e => e.hit === 'perfect') };
        if (good === n) { const bonus = 20 + Math.round(acc * 20); this.score += bonus; this.say(this.result.perfect ? `PERFECT ROUND! +${bonus}` : `Round clear! +${bonus}`, GREAT); this.sfx('win'); }
        else if (acc < 0.5) { this.hearts--; this.say('Lost the beat', BAD); this.sfx('buzz'); }
        else { this.say('Close!', GOOD); this.sfx('coin'); }
        this.round++; this.resultAt = t; this.start('result', t);
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

function scene(c, g, level) {
  const t = g.now, beat = g.beat;
  // Night sky, stars, ridge lines and pines.
  c.fillStyle = gradient(c, 0, 360, '#0d1230', '#2c3560', '#5b4a6e'); c.fillRect(0, 0, W, 380);
  for (let i = 0; i < 40; i++) { const x = (i * 83) % W, y = (i * 47) % 190, tw = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2 + i)); c.fillStyle = `rgba(255,255,255,${tw})`; c.fillRect(x, y, 2, 2); }
  gem(c, '#f6efc8', 300, 70, 20, 20, { sides: 14, depth: 0.1 });
  ridge(c, '#26325a', 250, 80, 40, 150, 380); ridge(c, '#1b2548', 270, 60, 120, 110, 380);
  for (let i = 0; i < 7; i++) pine(c, 18 + i * 56 + (i % 2) * 10, 292 + (i % 3) * 6, 0.9 + (i % 2) * 0.25, i % 2 ? '#1f4a35' : '#285a40');
  c.fillStyle = gradient(c, 300, H, '#2a2a22', '#14120e'); c.fillRect(0, 300, W, H - 300);
  // The fire: logs, and flames that leap on every hit.
  const jump = g.pulse + Math.min(0.45, g.combo * 0.025), flick = (k) => Math.sin(t * (7 + k * 1.3) + k * 2.1);
  c.globalAlpha = 0.1 + 0.16 * jump; gem(c, '#ffb347', FIRE[0], FIRE[1] + 10, 84 + jump * 30, 54 + jump * 16, { sides: 16, depth: 0 }); c.globalAlpha = 1;
  beam(c, '#6a4529', FIRE[0] - 46, FIRE[1] + 38, FIRE[0] + 30, FIRE[1] + 22, 13, 11); beam(c, '#7a5232', FIRE[0] + 46, FIRE[1] + 38, FIRE[0] - 30, FIRE[1] + 22, 13, 11);
  for (const [k, col, w, h] of [[0, '#d9482b', 38, 96], [1, '#f08a3c', 28, 78], [2, '#ffd45c', 17, 52], [3, '#fff3b0', 8, 28]]) {
    const hh = (h + jump * 38) * (0.92 + 0.08 * flick(k)), ww = w + jump * 6, sway = flick(k + 3) * 4;
    poly(c, col, [[FIRE[0] - ww, FIRE[1] + 30], [FIRE[0] - ww * 0.5 + sway * 0.4, FIRE[1] + 30 - hh * 0.55], [FIRE[0] + sway, FIRE[1] + 30 - hh], [FIRE[0] + ww * 0.5 + sway * 0.4, FIRE[1] + 30 - hh * 0.5], [FIRE[0] + ww, FIRE[1] + 30]]);
  }
  for (let i = 0; i < 6; i++) { const u = (t * 0.7 + i * 0.37) % 1; c.globalAlpha = 1 - u; gem(c, '#ffd45c', FIRE[0] + Math.sin(i * 2 + t * 2) * 28, FIRE[1] - 30 - u * 120, 2.4, 2.4, { sides: 5, depth: 0 }); } c.globalAlpha = 1;
  // The trail guide behind the fire, drumming along when it is the guide's turn.
  const listening = g.phase === 'listen', hitNow = Math.max(...g.flash), swing = clamp(1 - (t - hitNow) / 0.14, 0, 1) * (listening ? 1 : 0); c.save(); c.translate(W / 2 - 180, 0);
  shadow(c, 180, 168, 26, 6, 0.3); gem(c, '#4f7a4a', 180, 140, 22, 26, { sides: 9, depth: 0.25 }); gem(c, '#e8b58e', 180, 108, 14, 15, { sides: 9 }); poly(c, '#7a4b2a', [[165, 104], [195, 104], [190, 92], [170, 92]]); poly(c, '#7a4b2a', [[158, 106], [202, 106], [196, 101], [164, 101]]);
  beam(c, '#e8b58e', 164, 130, 150, 150 - swing * 8, 6, 5); beam(c, '#e8b58e', 196, 130, 210, 150 - swing * 8, 6, 5);
  gem(c, '#8a5a3a', 180, 160, 26, 10, { sides: 10, depth: 0.2 }); c.restore();
  // The drums in front, flashing when hit.
  const ds = g.drums.length === 3 ? 0.72 : 1;
  g.drums.forEach(([x, y], side) => {
    const since = t - g.flash[side], k = clamp(1 - since / 0.2, 0, 1), col = SIDE_COL[side], w = 50 * ds, w2 = 40 * ds, hh = 52 * ds;
    shadow(c, x, y + 44 * ds, 56 * ds, 12 * ds, 0.35);
    poly(c, shade(col, -0.45), [[x - w, y], [x + w, y], [x + w2, y + hh], [x - w2, y + hh]]); poly(c, shade(col, -0.62), [[x, y], [x + w, y], [x + w2, y + hh], [x, y + hh]]);
    for (let i = -2; i <= 2; i++) beam(c, '#cfd5df', x + i * 18 * ds, y + 4, x + i * 14 * ds, y + hh - 2, 2.4);
    gem(c, k > 0 ? shade('#f4e3b8', 0.1 * k) : '#e9d6a0', x, y + 2 - k * 4, (54 + k * 6) * ds, (20 + k * 3) * ds, { sides: 16, depth: 0.14 });
    if (k > 0) { c.globalAlpha = 0.6 * k; c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y + 2, (54 + (1 - k) * 26) * ds, (20 + (1 - k) * 10) * ds, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
    if (level.drums > 1) { c.fillStyle = col; c.beginPath(); c.arc(x, y + hh + 24, 7, 0, 7); c.fill(); }
  });
  // The timeline of the pattern: dots along a bar, lit as the guide plays them, and a playhead.
  const bx0 = 24, bx1 = W - 24, by = 196, span = (COUNT + level.len) * beat, start = g.phaseAt, show = g.pat.length && (g.phase === 'listen' || g.phase === 'echo' || g.phase === 'result');
  poly(c, 'rgba(10,12,30,.62)', [[10, by - 24], [W - 10, by - 24], [W - 10, by + 24], [10, by + 24]]);
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(bx0, by - 1, bx1 - bx0, 2);
  const xAt = b => lerp(bx0, bx1, (COUNT + b) / (COUNT + level.len));
  for (let i = 0; i < COUNT + level.len; i++) { c.fillStyle = i < COUNT ? 'rgba(255,212,92,.5)' : 'rgba(255,255,255,.28)'; c.fillRect(lerp(bx0, bx1, i / (COUNT + level.len)) - 1, by - 8, 2, 16); }
  if (show) {
    const reveal = g.phase === 'listen' || level.hint || g.phase === 'result';
    for (const e of (g.phase === 'echo' || g.phase === 'result') ? g.exp : g.pat.map(p => ({ t: start + (COUNT + p.beat) * beat, side: p.side, beat: p.beat }))) {
      const b = e.beat ?? (e.t - start) / beat - COUNT, x = xAt(b), done = e.done, played = g.phase === 'listen' && t >= start + (COUNT + b) * beat;
      if (!reveal && !done) continue;
      c.globalAlpha = done || played ? 1 : 0.55; c.fillStyle = done ? (e.hit === 'perfect' ? '#ffd45c' : e.hit === 'good' ? '#7ae0a4' : '#a8c8ff') : SIDE_COL[e.side]; c.beginPath(); c.arc(x, by, done || played ? 8 : 6, 0, 7); c.fill(); c.globalAlpha = 1;
    }
    if (g.phase === 'listen' || g.phase === 'echo') { const px = lerp(bx0, bx1, clamp((t - start) / span, 0, 1)); c.fillStyle = '#ffffff'; c.fillRect(px - 1.5, by - 18, 3, 36); }
  }
  // What is happening: LISTEN or YOUR TURN, with the four count-in dots.
  if (g.flip && (g.phase === 'listen' || g.phase === 'echo')) words(c, g.phase === 'listen' ? 'then play it BACKWARDS' : 'BACKWARDS!', W / 2, 276, 15, '#ff9ad0', '#0d1230');
  const label = g.phase === 'listen' ? 'LISTEN' : g.phase === 'echo' ? 'YOUR TURN' : g.phase === 'intro' ? 'GET READY' : '';
  if (label) words(c, label, W / 2, 230, g.phase === 'echo' ? 26 : 22, g.phase === 'echo' ? '#ffd45c' : '#fffaf0', '#0d1230');
  if (g.phase === 'listen' || g.phase === 'echo') for (let i = 0; i < COUNT; i++) { const on = t >= g.phaseAt + i * beat; c.fillStyle = on ? (i === 0 ? '#ffd45c' : '#fffaf0') : 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(W / 2 + (i - 1.5) * 22, 248, on ? 6.5 : 5, 0, 7); c.fill(); }
  // Hearts, and the last grade.
  for (let i = 0; i < 3; i++) gem(c, i < g.hearts ? '#e8412b' : '#443a3a', 28 + i * 20, 24, 8, 7.5, { sides: 6, depth: 0.3 });
  words(c, `Round ${Math.min(level.rounds, g.round + 1)} of ${level.rounds}`, W / 2, 28, 14, '#fffaf0', '#0d1230'); if (g.combo >= 3) words(c, `x${g.combo}`, W - 30, 28, 16, '#ffd45c', '#0d1230');
  if (t - g.gradeAt < 0.5 && g.grade) { c.globalAlpha = clamp(1 - (t - g.gradeAt) / 0.5, 0, 1); words(c, g.grade, W / 2, 330, 26, g.grade === 'PERFECT' ? '#ffd45c' : g.grade === 'OOPS' ? '#ff7a6a' : '#7ae0a4', '#0d1230'); c.globalAlpha = 1; }
  if (g.phase === 'result' && g.result) words(c, g.result.hit === g.result.n ? 'Clean!' : `${g.result.hit} of ${g.result.n}`, W / 2, 300, 22, '#fffaf0', '#0d1230');
  if (g.round === 0 && t < 9 && (g.phase === 'listen' || g.phase === 'echo')) words(c, g.phase === 'listen' ? 'Watch and listen' : level.drums === 3 ? 'Tap the left, middle or right' : level.drums === 2 ? 'Tap the left or right side' : 'Tap anywhere on the beat', W / 2, 502, 14, '#fffaf0', '#0d1230');
}
