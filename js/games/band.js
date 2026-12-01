// Circuit Jam: a robot band. Play the drums, bass, guitar or vocals on a Guitar Hero style highway, or the whole band at once.
// Every instrument is synthesized. The part you play only sounds when you hit it, so a miss leaves a hole in the song.
import { shade, poly, gem, beam, limb, gradient, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, lerp, GOOD, BAD, GREAT } from '../kit.js';
import { clock, outputLatency } from '../sound.js';
import * as store from '../store.js';

const HORIZON = 190, HIT = 440, LOOK = 2.0, LEAD = 2.6, PX = 170, PLAYHEAD = 92;
const midi = n => 440 * 2 ** ((n - 69) / 12);
const PENT = [0, 3, 5, 7, 10];
const PROGS = [[[45, 1], [41, 0], [48, 0], [43, 0]], [[45, 1], [43, 0], [41, 0], [40, 0]], [[40, 1], [36, 0], [43, 0], [38, 0]], [[47, 1], [43, 0], [40, 0], [45, 0]]];
const GROOVES = [
  { kick: [0, 2], snare: [1, 3], hat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] },
  { kick: [0, 1.5, 2], snare: [1, 3], hat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] },
  { kick: [0, 0.5, 2, 2.75], snare: [1, 3], hat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] },
  { kick: [0, 0.75, 1.5, 2, 2.5], snare: [1, 3], hat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], crashEvery: 4 },
  { kick: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], snare: [1, 3], hat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] },
];
const BASS_PATS = [[[0, 0], [0.5, 0], [1, 7], [1.5, 0], [2, 0], [2.5, 10], [3, 7], [3.5, 5]], [[0, 0], [1, 12], [1.5, 10], [2, 7], [3, 5], [3.5, 7]], [[0, 0], [0.5, 0], [1.5, 0], [2, 7], [3, 5], [3.5, 7]], [[0, 0], [1, 0], [2, 12], [2.5, 10], [3, 7]], [[0, 0], [0.75, 0], [1.5, 7], [2, 0], [3, 12]]];
const KITS = {
  drums: [['KICK', '#e8412b'], ['SNARE', '#f5c542'], ['HAT', '#4aa0dc'], ['CRASH', '#5cbf6a']],
  bass: [['ROOT', '#e8412b'], ['5TH', '#f5c542'], ['7TH', '#4aa0dc'], ['OCT', '#5cbf6a']],
  guitar: [['1', '#5cbf6a'], ['2', '#e8412b'], ['3', '#f5c542'], ['4', '#4aa0dc'], ['5', '#f08a3c']],
  band: [['DRUMS', '#4aa0dc'], ['BASS', '#e8412b'], ['GUITAR', '#f5c542'], ['VOCALS', '#e0508a']],
};
const LANE_KEYS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'], ARROWS = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
const ROLES = { drums: 'DRUMS', bass: 'BASS', guitar: 'GUITAR', vocals: 'VOCALS', band: 'FULL BAND' };

// ---- The songs are written by code: chords, a drum groove, a bass line, a riff and a melody, all from the level's seed.
function compose(level, rand) {
  const beat = 60 / level.bpm, prog = PROGS[level.prog ?? 0], full = { drums: [], bass: [], guitar: [], vox: [] }, auto = { pad: [], arp: [] };
  // Riffs follow a few tight rhythm patterns that repeat every bar, so the guitar locks in with the drums and bass.
  const RHYTHMS = [[0, 0.5, 1.5, 2, 3], [0, 1, 1.5, 2.5, 3], [0, 0.5, 1, 2, 2.5, 3.5], [0, 1.5, 2, 2.5, 3]], rhythm = RHYTHMS[(level.seed ?? 0) % RHYTHMS.length];
  const riffs = prog.map(() => { const r = []; let deg = 2; for (const off of rhythm) { deg = clamp(deg + Math.floor(rand() * 3) - 1, 0, 4); r.push({ off, deg }); } return r; });
  const groove = GROOVES[level.groove ?? 0];
  let idx = 4;
  for (let bar = 0; bar < level.bars; bar++) {
    const b0 = bar * 4, [root, minor] = prog[bar % 4], sec = Math.floor(bar / 4);
    for (const o of groove.kick) full.drums.push({ b: b0 + o, k: 'kick' });
    for (const o of groove.snare) full.drums.push({ b: b0 + o, k: 'snare' });
    for (const o of groove.hat) full.drums.push({ b: b0 + o, k: 'hat' });
    if (bar % 8 === 0) full.drums.push({ b: b0, k: 'crash' });
    for (const [o, semi] of BASS_PATS[(sec + (level.seed ?? 0)) % BASS_PATS.length]) full.bass.push({ b: b0 + o, semi, midi: root - 12 + semi });
    for (const r of riffs[bar % 4]) full.guitar.push({ b: b0 + r.off, deg: r.deg, midi: root + 12 + PENT[r.deg] });
    if (bar % 4 !== 3) { let o = rand() < 0.5 ? 0 : 1; while (o < 3.5) { const len = [1, 2, 1][Math.floor(rand() * 3)]; idx = clamp(idx + Math.floor(rand() * 5) - 2, 0, 9); const m = 57 + 12 * Math.floor(idx / 5) + PENT[idx % 5]; full.vox.push({ b: b0 + o, len: Math.min(len, 4 - o), p: (m - 57) / 22, midi: m }); o += len + (rand() < 0.5 ? 0 : 0.5); } }
    for (const iv of [0, minor ? 3 : 4, 7]) auto.pad.push({ b: b0, len: 4, midi: root + 12 + iv });
    for (let o = 0; o < 4; o += 0.5) auto.arp.push({ b: b0 + o, len: 0.4, midi: root + 24 + [0, minor ? 3 : 4, 7, 12][Math.floor(o * 2) % 4] });
  }
  const T = list => list.map(e => ({ ...e, t: e.b * beat, d: (e.len ?? 0.5) * beat }));
  return { beat, full: { drums: T(full.drums), bass: T(full.bass), guitar: T(full.guitar), vox: T(full.vox) }, auto: { pad: T(auto.pad), arp: T(auto.arp) }, length: level.bars * 4 * beat };
}
// The notes the player has to hit, picked out of the song for the instrument they are playing.
function playerNotes(level, song, rand) {
  const out = [], dens = level.density, lastT = {};
  const push = (t, lane, kind, freq, len) => { if (t - (lastT[lane] ?? -9) < 0.19) return; lastT[lane] = t; out.push({ t, lane, kind, freq, len, hit: false, miss: false }); };
  // Thinning is by place, not by chance: the same spots in every two-bar loop are kept, so the part sounds like a groove.
  const f = song.full, keep = (p, b = 0) => { let x = (Math.floor((b % 8) * 4) + 1) * 2654435761 + (level.seed ?? 0) * 40503; x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 2246822519) >>> 0; return (x % 10007) / 10007 < p; };
  if (level.mode === 'drums') for (const e of f.drums) { if (e.k === 'kick') push(e.t, 0, 'kick', 0, 0.2); else if (e.k === 'snare') push(e.t, 1, 'snare', 0, 0.2); else if (e.k === 'hat' && (e.b % 1 === 0 || (dens > 0.8 && keep(0.4, e.b + 0.1)))) { if (keep(dens, e.b)) push(e.t, 2, 'hat', 0, 0.1); } else if (e.k === 'crash') push(e.t, 3, 'crash', 0, 1); }
  if (level.mode === 'bass') for (const e of f.bass) { if (keep(dens, e.b)) push(e.t, e.semi === 0 ? 0 : e.semi === 7 || e.semi === 5 ? 1 : e.semi === 10 ? 2 : 3, 'bass', midi(e.midi), e.d * 0.9); }
  if (level.mode === 'guitar') for (const e of f.guitar) { if (keep(dens, e.b)) push(e.t, e.deg, 'guitar', midi(e.midi), 0.5); }
  if (level.mode === 'band') {
    for (const e of f.drums) if ((e.k === 'kick' || e.k === 'snare') && keep(dens, e.b)) push(e.t, 0, e.k, 0, 0.2);
    for (const e of f.bass) if (e.b % 1 === 0 && keep(dens, e.b)) push(e.t, 1, 'bass', midi(e.midi), e.d);
    for (const e of f.guitar) if (e.b % 1 === 0.5 && keep(dens * 0.8, e.b)) push(e.t, 2, 'guitar', midi(e.midi), 0.5);
    for (const e of f.vox) if (keep(dens, e.b)) push(e.t, 3, 'vox', midi(e.midi), e.d);
  }
  // Guitar solos: whole bars of single notes walking up and down the five lanes, stair steps and zig-zags with the odd skip, and never a chord.
  const isSolo = bar => level.mode === 'guitar' && level.solo && bar >= level.solo.from && (bar - level.solo.from) % level.solo.period < level.solo.len;
  if (level.mode === 'guitar' && level.solo) {
    const so = level.solo, step = so.step ?? 0.5, count = Math.floor(4 / step), prog = PROGS[level.prog ?? 0]; let lane = 2, dir = 1;
    for (let bar = 0; bar < level.bars; bar++) {
      if (!isSolo(bar)) continue;
      const w0 = bar * 4 * song.beat, w1 = (bar + 1) * 4 * song.beat, root = prog[bar % 4][0];
      for (let i = out.length - 1; i >= 0; i--) if (out[i].t >= w0 - 0.3 && out[i].t < w1 + 0.3) out.splice(i, 1);
      for (let i = 0; i < count; i++) {
        out.push({ t: w0 + i * step * song.beat, lane, kind: 'guitar', freq: midi(root + 12 + PENT[lane]), len: Math.max(0.12, step * song.beat * 0.9), solo: true, hit: false, miss: false });
        const prev = lane; if (rand() < 0.14) dir = -dir; lane += dir;
        if (lane > 4) { lane = 8 - lane; dir = -1; } if (lane < 0) { lane = -lane; dir = 1; }
        if (lane === prev) lane = prev < 4 ? prev + 1 : prev - 1;
        lane = Math.max(0, Math.min(4, lane));
      }
    }
  }
  // Runs: stair steps up and down, zig-zags, skips and two-note hits, in the last two beats of some bars. They replace the plain notes there.
  if (level.runs && ['drums', 'bass', 'guitar'].includes(level.mode)) {
    const nl = level.mode === 'guitar' ? 5 : 4, step = level.runStep ?? 0.5, count = Math.floor(2 / step), kinds = ['kick', 'snare', 'hat', 'crash'], semis = [0, 7, 10, 12], prog = PROGS[level.prog ?? 0];
    const SKIPS = nl === 5 ? [[0, 3, 1, 4, 2], [4, 1, 3, 0, 2]] : [[0, 2, 1, 3], [3, 1, 2, 0], [0, 3, 1, 2]];
    const noteFor = (bar, lane, t) => { const root = prog[bar % 4][0]; return level.mode === 'guitar' ? { t, lane, kind: 'guitar', freq: midi(root + 12 + PENT[lane]), len: 0.4 } : level.mode === 'bass' ? { t, lane, kind: 'bass', freq: midi(root - 12 + semis[lane]), len: 0.3 } : { t, lane, kind: kinds[lane], freq: 0, len: kinds[lane] === 'crash' ? 0.6 : 0.2 }; };
    for (let bar = 0; bar < level.bars; bar++) {
      if (bar % (level.runEvery ?? 4) !== (level.runEvery ?? 4) - 1 || isSolo(bar)) continue;
      const w0 = (bar * 4 + 4 - count * step) * song.beat, w1 = (bar + 1) * 4 * song.beat, type = level.runs[Math.floor(rand() * level.runs.length)];
      for (let i = out.length - 1; i >= 0; i--) if (out[i].t >= w0 - 0.01 && out[i].t < w1 - 0.01) out.splice(i, 1);
      const seq = [];
      if (type === 'double') { const pairs = nl === 5 ? [[0, 2], [1, 3], [2, 4], [0, 3]] : [[0, 2], [1, 3], [0, 3], [1, 2]]; for (let i = 0; i < Math.floor(count / 2); i++) seq.push(pairs[(i + Math.floor(rand() * 4)) % 4]); }
      else for (let i = 0; i < count; i++) seq.push([type === 'up' ? i % nl : type === 'down' ? nl - 1 - (i % nl) : type === 'zig' ? (() => { const m = i % (2 * nl - 2); return m < nl ? m : 2 * nl - 2 - m; })() : SKIPS[bar % SKIPS.length][i % SKIPS[0].length]]);
      seq.forEach((lanes, i) => { const t = type === 'double' ? w0 + i * step * 2 * song.beat : w0 + i * step * song.beat; for (const lane of lanes) out.push({ ...noteFor(bar, Math.min(lane, nl - 1), t), run: true, hit: false, miss: false }); });
    }
  }
  out.sort((a, b) => a.t - b.t);
  // Easy songs: one note at a time, at least `easy` beats apart so there is always time to recover. The band plays the rest for you.
  const easyDrop = [];
  if (level.easy) { const gap = level.easy * song.beat - 0.01, keepE = []; let last = -9; for (const nt of out) { if (nt.t - last >= gap) { keepE.push(nt); last = nt.t; } else easyDrop.push(nt); } out.length = 0; out.push(...keepE); }
  // Two thumbs: the left thumb takes the left lanes and the right thumb the right ones. A thumb gets a plain note at most every `thumbGap`
  // seconds (runs and solos are slides, so they are left alone), and two notes at once only if they are on opposite sides of the screen.
  const nl2 = level.mode === 'guitar' ? 5 : 4, side = l => nl2 === 5 ? (l <= 1 ? 0 : l >= 3 ? 1 : 2) : (l < 2 ? 0 : 1), gapT = level.thumbGap ?? 0.13, lastSide = [-9, -9], thumbDrop = [], paced = [], gapAll = level.minGap ?? 0; let lastAny = -9, lastKept = -9;
  for (const nt of out) {
    const sd = side(nt.lane), plain = !nt.run && !nt.solo;
    if (plain && sd !== 2 && nt.t - lastSide[sd] < gapT) { thumbDrop.push(nt); continue; }
    if (plain && gapAll && nt.t - lastKept < gapAll && nt.t - lastKept > 0.05) { thumbDrop.push(nt); continue; }
    if (sd !== 2) lastSide[sd] = nt.t; lastKept = nt.t; paced.push(nt);
  }
  out.length = 0; out.push(...paced);
  // We play with two thumbs, so never more than two notes at once. The extras are not thrown away: the band plays them for you.
  const PRI = { crash: 0, kick: 1, snare: 2, bass: 3, vox: 4, guitar: 5, hat: 6 }, dropped = [...easyDrop, ...thumbDrop], kept = [];
  for (let i = 0; i < out.length;) {
    let j = i; while (j < out.length && out[j].t - out[i].t < 0.05) j++;
    const cluster = out.slice(i, j).sort((a, b) => (PRI[a.kind] ?? 9) - (PRI[b.kind] ?? 9));
    const first = cluster[0], second = cluster.slice(1).find(n => side(n.lane) !== side(first.lane) || side(n.lane) === 2 || side(first.lane) === 2);
    kept.push(first); if (second) kept.push(second); dropped.push(...cluster.slice(1).filter(n => n !== second)); i = j;
  }
  kept.sort((a, b) => a.t - b.t);
  // A beginner drum part that still has some variety: the notes stay one a beat, but which drum you hit changes from bar to bar
  // (kick, snare, hat and the odd crash) instead of kick-snare-kick-snare. The band keeps playing the real groove underneath.
  if (level.varied && level.mode === 'drums') {
    const PATS = [[0, 1, 0, 1], [0, 2, 1, 2], [0, 1, 2, 1], [0, 0, 1, 2], [2, 1, 0, 1], [0, 2, 2, 1], [1, 0, 2, 0], [0, 1, 1, 2], [0, 2, 1, 0], [2, 0, 1, 2]], KIND = ['kick', 'snare', 'hat', 'crash'];
    let sd = (level.seed ?? 0) * 7919 + 13, prev = -1, bar = -1, pat = PATS[0];
    const rnd = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
    for (const nt of kept) {
      const b = nt.t / song.beat, br = Math.floor(b / 4 + 1e-6), pos = Math.round(b - br * 4);
      if (br !== bar) { bar = br; let k; do k = br === 0 ? 0 : Math.floor(rnd() * PATS.length); while (k === prev); prev = k; pat = PATS[k]; }
      let lane = pat[Math.min(3, Math.max(0, pos))]; if (br > 0 && br % 4 === 0 && pos === 0) lane = 3; // a crash to open each new section
      if (lane === 3 && !(br % 4 === 0 && pos === 0) && rnd() < 0.7) lane = 0;
      if (lane === (nt.lane)) continue;
      dropped.push({ ...nt }); nt.lane = lane; nt.kind = KIND[lane]; nt.len = 0.2;
    }
  }
  // Streaks you can slide across: four or more quick notes in neighbouring lanes are linked. Tap the first one, then slide your finger along the lanes.
  if (level.mode === 'guitar' || level.mode === 'bass') {
    let chain = [];
    const flush = () => { if (chain.length >= 4) chain.forEach((nt, i) => { nt.slide = i ? 'link' : 'start'; nt.prev = chain[i - 1] ?? null; }); chain = []; };
    for (const nt of kept) { const last = chain[chain.length - 1]; if (last && Math.abs(nt.lane - last.lane) === 1 && nt.t - last.t <= 0.26 && nt.t - last.t > 0.04 && (!level.solo || (nt.solo && last.solo))) chain.push(nt); else { flush(); chain = [nt]; } }
    flush();
  }
  return { notes: kept, dropped };
}

export default {
  id: 'band', title: 'Circuit Jam', tag: 'Rhythm', color: '#e0508a', deep: true, wide: true, tapKey: false, sync: true,
  blurb: 'Join a robot band. Play drums, bass, guitar or vocals, shred a guitar solo, then take on the whole band. Miss notes and the crowd turns on you.',
  how: 'Tap lanes as the notes reach the glowing line, using two thumbs: never more than two notes at once. Notes joined by a white bar are a SLIDE: tap the first one, then slide your finger along the lanes with the notes (or just tap each one). In Voice Box, slide up and down to follow the pitch. Misses drain the CROWD bar and an empty bar fails the song. Overdrive fills as you hit notes, switches on by itself for double points, and protects you from failing.',
  keys: 'D F J K (and L for five lanes), or the arrow keys. In Voice Box use the up and down arrows.',
  levels: [
    { name: 'First Beat', mode: 'drums', bpm: 76, bars: 12, density: 1, groove: 0, seed: 0, easy: 1, varied: true, stars: [600, 1100, 1600] },
    { name: 'Slow Bass', mode: 'bass', bpm: 80, bars: 12, density: 1, groove: 0, seed: 1, easy: 1, stars: [550, 1000, 1450] },
    { name: 'Gentle Guitar', mode: 'guitar', bpm: 84, bars: 14, density: 1, groove: 0, prog: 1, seed: 2, easy: 1, stars: [550, 1000, 1400] },
    { name: 'Beat Check', mode: 'drums', bpm: 100, bars: 16, density: 0.8, groove: 0, seed: 0, stars: [2200, 3900, 5600] },
    { name: 'Low Voltage', mode: 'bass', bpm: 108, bars: 18, density: 0.85, groove: 1, seed: 1, runs: ['up', 'down', 'zig'], runStep: 0.5, runEvery: 3, stars: [1650, 2950, 4200] },
    { name: 'Six-String Circuit', mode: 'guitar', bpm: 116, bars: 20, density: 0.8, groove: 1, prog: 1, seed: 2, runs: ['up', 'down', 'zig', 'skip', 'double'], runStep: 0.25, runEvery: 2, stars: [3100, 5600, 8000] },
    { name: 'Voice Box', mode: 'vocals', bpm: 104, bars: 16, density: 1, groove: 0, seed: 0, stars: [800, 1500, 2250] },
    { name: 'Full Circuit', mode: 'band', bpm: 116, bars: 20, density: 0.7, groove: 2, prog: 1, seed: 1, stars: [2700, 4800, 6900] },
    { name: 'Encore', mode: 'band', bpm: 132, bars: 22, density: 0.85, groove: 2, seed: 2, stars: [3500, 6200, 9000] },
    { name: 'Turbo Beat', mode: 'drums', bpm: 116, bars: 28, density: 0.65, groove: 1, prog: 2, seed: 3, stars: [4300, 7700, 11200] },
    { name: 'Solo Spotlight', mode: 'guitar', bpm: 126, bars: 28, density: 0.8, groove: 1, prog: 2, seed: 4, solo: { from: 2, period: 4, len: 2, step: 0.5 }, stars: [3100, 5600, 8000] },
    { name: 'Shred Alley', mode: 'guitar', bpm: 150, bars: 34, density: 0.9, groove: 4, prog: 3, seed: 5, solo: { from: 1, period: 4, len: 3, step: 0.5 }, stars: [4600, 8200, 11700] },
    { name: 'Overdrive Finale', mode: 'band', bpm: 150, bars: 40, density: 0.88, groove: 3, prog: 3, seed: 6, thumbGap: 0.2, minGap: 0.15, stars: [6300, 11200, 16000] },
    // More songs like Six-String Circuit: guitar front and centre, stair-step and zig-zag runs, some solos. Each opens after the one before it.
    { name: 'Neon Strings', mode: 'guitar', bpm: 112, bars: 22, density: 0.8, groove: 1, prog: 0, seed: 7, runs: ['up', 'down', 'zig'], runStep: 0.25, runEvery: 2, after: 5, stars: [3000, 5300, 7600] },
    { name: 'Fretboard Fever', mode: 'guitar', bpm: 120, bars: 24, density: 0.8, groove: 1, prog: 2, seed: 8, runs: ['zig', 'skip', 'up', 'down'], runStep: 0.25, runEvery: 2, after: 13, stars: [3700, 6600, 9400] },
    { name: 'Riff Rider', mode: 'guitar', bpm: 124, bars: 26, density: 0.85, groove: 2, prog: 3, seed: 9, runs: ['up', 'down', 'zig', 'skip', 'double'], runStep: 0.25, runEvery: 2, after: 14, stars: [3700, 6600, 9500] },
    { name: 'String Storm', mode: 'guitar', bpm: 132, bars: 28, density: 0.85, groove: 2, prog: 1, seed: 10, runs: ['up', 'down', 'zig', 'skip', 'double'], runStep: 0.5, runEvery: 2, solo: { from: 3, period: 6, len: 1, step: 0.5 }, after: 15, stars: [3300, 6000, 8500] },
    { name: 'Cosmic Shred', mode: 'guitar', bpm: 138, bars: 30, density: 0.85, groove: 3, prog: 2, seed: 11, runs: ['zig', 'skip', 'double', 'up'], runStep: 0.5, runEvery: 2, solo: { from: 2, period: 5, len: 2, step: 0.5 }, after: 16, stars: [3800, 6800, 9700] },
    { name: 'Lightning Licks', mode: 'guitar', bpm: 144, bars: 32, density: 0.9, groove: 3, prog: 3, seed: 12, runs: ['zig', 'skip', 'double', 'up', 'down'], runStep: 0.5, runEvery: 2, solo: { from: 1, period: 4, len: 2, step: 0.5 }, after: 17, stars: [4000, 7100, 10200] },
    { name: 'Final Riff', mode: 'guitar', bpm: 150, bars: 36, density: 0.9, groove: 4, prog: 0, seed: 13, runs: ['zig', 'skip', 'double', 'up', 'down'], runStep: 0.5, runEvery: 2, solo: { from: 1, period: 4, len: 3, step: 0.5 }, after: 18, stars: [4900, 8800, 12500] },
  ].map(l => ({ ...l, label: { drums: 'Drums', bass: 'Bass', guitar: 'Guitar', vocals: 'Vocals', band: 'Full band' }[l.mode], seconds: Math.ceil(LEAD + l.bars * 4 * 60 / l.bpm + 1.8) })),
  make(level, rand) {
    const song = compose(level, rand), vocals = level.mode === 'vocals', kit = KITS[level.mode] ?? KITS.band, n = kit.length;
    const chart = vocals ? null : playerNotes(level, song, rand);
    // Voice Box notes carry a syllable to sing, and the long ones glide up or down to a second pitch.
    const SYL = ['la', 'oh', 'hey', 'yeah', 'woo', 'na', 'ooh', 'ay'], vbeat = 60 / level.bpm;
    const notes = vocals ? song.full.vox.map((e, i) => { const glide = e.d >= vbeat * 1.9 && rand() < 0.65, up = e.p < 0.5 ? 1 : rand() < 0.5 ? 1 : -1, p2 = glide ? clamp(e.p + up * (0.18 + rand() * 0.14), 0.06, 0.94) : null; return { t: e.t, d: e.d, p: e.p, p2: p2 !== null && Math.abs(p2 - e.p) > 0.1 ? p2 : null, midi: e.midi, syl: SYL[(i * 3 + Math.floor(rand() * 3)) % SYL.length], held: 0, hit: false, miss: false, lane: 0 }; }) : chart.notes;
    // Ad-lib stars float in the gaps between phrases: slide to one as it crosses the line for bonus points.
    const stars = []; if (vocals) for (let i = 0; i < notes.length - 1; i++) { const a = notes[i], b = notes[i + 1], gap = b.t - (a.t + a.d); if (gap >= vbeat * 0.9) stars.push({ t: a.t + a.d + gap / 2, p: clamp(a.p + (rand() - 0.5) * 0.7, 0.1, 0.9), got: false }); }
    // What plays by itself: everything except the part you are playing.
    const autoDefs = { pad: { list: song.auto.pad, kind: 'pad', vol: 0.7 }, arp: { list: song.auto.arp, kind: 'arp', vol: 0.55 } };
    // The rest of the band sits a little under you: your part stands out, but you can still hear the song.
    const addAuto = (name, list, fn) => { autoDefs[name] = { list: list.map(fn), kind: null, vol: level.mode === 'band' ? 0.9 : 0.75 }; };
    const dm = e => ({ ...e, kind: e.k, freq: 0, len: 0.2 }), bm = e => ({ ...e, kind: 'bass', freq: midi(e.midi), len: e.d * 0.9 }), gm = e => ({ ...e, kind: 'guitar', freq: midi(e.midi), len: 0.5 }), vm = e => ({ ...e, kind: 'vox', freq: midi(e.midi), len: e.d * 0.95 });
    if (level.mode !== 'drums' && level.mode !== 'band') addAuto('drums', song.full.drums, dm);
    if (level.mode === 'band') addAuto('hats', song.full.drums.filter(e => e.k === 'hat' || e.k === 'crash'), dm);
    if (level.mode !== 'bass' && level.mode !== 'band') addAuto('bass', song.full.bass, bm);
    if (level.mode !== 'guitar' && level.mode !== 'band') addAuto('guitar', song.full.guitar, gm);
    if (level.mode !== 'vocals' && level.mode !== 'band') addAuto('vox', song.full.vox, vm);
    if (chart?.dropped.length) autoDefs.spill = { list: chart.dropped, kind: null, vol: level.mode === 'band' ? 0.95 : 0.85 };
    for (const a of Object.values(autoDefs)) { a.i = 0; a.j = 0; }
    const g = base({
      level, song, notes, stars, adlibs: 0, kit, n, vocals, autoDefs, health: 0.6, failed: false, savedAt: -9, combo: 0, best: 0, perfects: 0, goods: 0, misses: 0, mult: 1, od: 0, odUntil: -1, t0: null, holds: new Map(), sync: Math.max(-0.3, Math.min(0.4, (store.syncMs() ?? Math.round(Math.min(0.25, outputLatency()) * 1000)) / 1000)), flash: new Array(5).fill(-9), judge: '', judgeAt: -9, ptrs: new Map(), pc: 0.5, py: 360, trail: [], anim: { kick: -9, snare: -9, hat: -9, crash: -9, bass: -9, guitar: -9, vox: -9, lane: 2 }, sung: 0, singAt: -9, over: false,
      // tt is the song time you see and are judged on; ta is the audio's. They differ by the sound sync, for speakers that lag (Bluetooth, TVs).
      tt() { return this.now - LEAD - this.sync; },
      ta() { return this.now - LEAD; },
      // Seconds from now until song time `at`, measured on the audio clock when there is one.
      delayFor(at, tt) { const ac = clock(); return Math.max(0, this.t0 !== null && ac > 0 ? this.t0 + at - ac : at - tt); },
      hud() { return `x${this.mult * (this.odUntil > this.now ? 2 : 1)}  ${this.combo}`; },
      laneW() { return n === 5 ? 66 : 80; },
      laneAt(x) { const w = this.laneW(), l = Math.floor((x - (W / 2 - n * w / 2)) / w); return clamp(l, 0, n - 1); },
      down(x, y, id) {
        if (vocals) { this.setPitch(y); return; }
        const lane = this.laneAt(x); this.holds.set(id, { lane }); this.press(lane);
      },
      // Sliding a finger from lane to lane plays the linked notes of a streak (hammer-ons and pull-offs).
      move(x, y, id) {
        if (vocals) return this.setPitch(y);
        const h = this.holds.get(id); if (!h) return;
        const l = this.laneAt(x);
        if (l !== h.lane) { const dir = Math.sign(l - h.lane); for (let k = h.lane + dir; ; k += dir) { this.slideInto(k); if (k === l) break; } h.lane = l; }
      },
      up(x, y, from, id) { this.holds.delete(id); },
      hover(x, y) { if (vocals && !this.touch) this.setPitch(y); },
      // The next linked note in this lane, if the one before it was played and it is about due.
      linkNear(lane, early, late = early) { const tt = this.tt(); for (const nt of this.notes) { if (nt.hit || nt.miss || nt.lane !== lane || nt.slide !== 'link' || !nt.prev?.hit) continue; if (nt.t - tt < early && tt - nt.t < late) return nt; if (nt.t - tt > 0.5) break; } return null; },
      slideInto(lane) { const nt = this.linkNear(lane, 0.32, 0.22); this.flash[lane] = this.now; if (nt) this.hit(nt, Math.abs(nt.t - this.tt()), 'slide'); },
      setPitch(y) { this.pc = clamp(1 - (y - 235) / 250, 0, 1); },
      key(code, on) {
        if (!on) return;
        if (vocals) { if (code === 'ArrowUp') this.pc = clamp(this.pc + 0.12, 0, 1); if (code === 'ArrowDown') this.pc = clamp(this.pc - 0.12, 0, 1); return; }
        const l = LANE_KEYS.indexOf(code); if (l >= 0 && l < n) return this.press(l);
        if (code in ARROWS && ARROWS[code] < n) this.press(ARROWS[code]);
      },
      // The crowd meter. Misses drain it and hits refill it. Run it dry and the song is over, unless overdrive is up: while it is on, misses cannot
      // hurt you, and a charged overdrive meter (half or more) spends itself to save you at the last moment.
      heal(x) { this.health = Math.min(1, this.health + x); },
      hurt(x) {
        if (this.finished || this.odUntil > this.now) return;
        this.health -= level.easy ? x * 0.5 : x;
        if (this.health > 0) return;
        if (this.od >= 0.5) { this.od -= 0.5; this.health = 0.4; this.savedAt = this.now; this.say('OVERDRIVE SAVED THE SONG!', GREAT); this.sfx('boing'); return; }
        this.health = 0; this.failed = true; this.say('SONG FAILED', BAD); this.sfx('crash'); this.end(false); this.outro = 1.2;
      },
      // A full meter deploys overdrive on its own, for eight seconds of double points.
      overdrive() { if (this.od >= 1 && this.odUntil < this.now) { this.odUntil = this.now + 8; this.say('OVERDRIVE!', GREAT); this.sfx('boing'); } },
      press(lane) {
        const tt = this.tt(); this.flash[lane] = this.now;
        let best = null, bd = 0.16;
        for (const nt of this.notes) { if (nt.hit || nt.miss || nt.lane !== lane) continue; const d = Math.abs(nt.t - tt); if (d < bd) { bd = d; best = nt; } if (nt.t - tt > 0.3) break; }
        if (!best) { this.combo = 0; this.mult = 1; this.voice('flub', 0, 0, 0.1, 0.6); this.hurt(0.04); return; }
        this.hit(best, bd, 'tap');
      },
      hit(best, bd, how) {
        best.hit = true; this.combo++; this.best = Math.max(this.best, this.combo); this.mult = 1 + Math.min(3, Math.floor(this.combo / 10));
        const perfect = bd < 0.07, pts = (perfect ? 10 : 5) * this.mult * (this.odUntil > this.now ? 2 : 1); this.score += pts; perfect ? this.perfects++ : this.goods++; this.heal(perfect ? 0.03 : 0.018);
        this.judge = how === 'slide' ? (perfect ? 'SLIDE!' : 'SLIDE') : perfect ? 'PERFECT' : 'GOOD'; this.judgeAt = this.now; if (this.odUntil < this.now) this.od = Math.min(1, this.od + (perfect ? 0.045 : 0.025));
        // The note you play is the sound you hear.
        this.voice(best.kind, best.freq, this.delayFor(best.t, this.ta()), best.len, 1.2); this.anim[best.kind] = this.tt(); this.anim.lane = best.lane;
      },
      lock() { this.gems = 0; },
      update(dt, t) {
        const tt = this.tt(), ta = this.ta();
        // Tie the song clock to the audio clock so every note lands exactly on the beat, whatever the frame rate does.
        const ac = clock();
        if (ac > 0) { const est = ac - ta; if (this.t0 === null || Math.abs(est - this.t0) > 0.25) this.t0 = est; else this.t0 += (est - this.t0) * 0.04; }
        // Everything that plays by itself, scheduled a moment ahead so it stays in time.
        for (const a of Object.values(this.autoDefs)) {
          while (a.i < a.list.length && a.list[a.i].t - ta < 0.1) { const e = a.list[a.i++]; if (e.t - ta > -0.2) this.voice(a.kind ?? e.kind, e.freq ?? midi(e.midi), this.delayFor(e.t, ta), e.len ?? e.d, a.vol * (e.k === 'hat' ? 0.9 : 1)); }
          while (a.j < a.list.length && a.list[a.j].t <= tt) { const e = a.list[a.j++]; if (e.kind && this.anim[e.kind] !== undefined) this.anim[e.kind] = e.t; }
        }
        if (this.odUntil > t) this.od = Math.max(0, (this.odUntil - t) / 8); else if (this.od >= 1) this.overdrive();
        // A finger resting in a lane plays the next linked note as it comes by: that is the hammer-on.
        if (!vocals) for (const h of this.holds.values()) { const nt = this.linkNear(h.lane, 0.2, 0.12); if (nt) this.hit(nt, Math.abs(nt.t - tt), 'slide'); }
        if (vocals) this.vocalStep(dt, t, tt);
        else for (const nt of this.notes) if (!nt.hit && !nt.miss && tt - nt.t > (nt.slide === 'link' ? 0.24 : 0.16)) { nt.miss = true; this.misses++; if (this.combo >= 4) { this.sfx('buzz'); this.voice('flub', 0, 0, 0.12, 0.6); } this.combo = 0; this.mult = 1; this.judge = 'MISS'; this.judgeAt = t; this.hurt(0.09); }
        if (!this.finished && tt > this.song.length + 1.2) { const done = this.notes.filter(x => x.hit).length, total = Math.max(1, this.notes.length), acc = done / total, full = done === total, bonus = Math.round(acc * acc * 10 * total + (full ? 5 * total : 0)); this.gain(bonus, full ? `FULL COMBO! +${bonus}` : `Encore! +${bonus}`, GREAT); this.sfx('win'); this.end(true); this.outro = 0.9; }
      },
      // The pitch a vocal note is asking for at song time tt: flat, or sliding to its second pitch.
      pitchAt(nt, tt) { if (nt.p2 == null) return nt.p; const u = clamp(((tt - nt.t) / nt.d - 0.25) / 0.6, 0, 1); return nt.p + (nt.p2 - nt.p) * u * u * (3 - 2 * u); },
      vocalStep(dt, t, tt) {
        this.trail.push([t, this.pc]); while (this.trail.length && t - this.trail[0][0] > 1.4) this.trail.shift();
        let active = null; for (const nt of this.notes) if (!nt.hit && !nt.miss && tt >= nt.t && tt <= nt.t + nt.d) { active = nt; break; }
        this.activeNote = active;
        if (active) {
          const want = this.pitchAt(active, tt), on = Math.abs(this.pc - want) < 0.085;
          if (on) { active.held += dt; this.score += Math.round(15 * dt * this.mult * (this.odUntil > t ? 2 : 1)); this.od = this.odUntil > t ? this.od : Math.min(1, this.od + dt * 0.06); this.sung = t; if (t - this.singAt > 0.17) { this.singAt = t; this.voice('vox', midi(active.midi + (want - active.p) * 22), 0, 0.28, 1.2); this.anim.vox = tt; } }
        }
        for (const s of this.stars) if (!s.got && Math.abs(tt - s.t) < 0.1 && Math.abs(this.pc - s.p) < 0.13) { s.got = true; this.adlibs++; const pts = 25 * this.mult * (this.odUntil > t ? 2 : 1); this.score += pts; this.judge = `AD-LIB! +${pts}`; this.judgeAt = t; this.heal(0.03); this.sfx('coin'); this.voice('arp', midi(81 + Math.floor(s.p * 12)), 0, 0.25, 1); this.fx?.burst(t, PLAYHEAD, lerp(485, 240, s.p), ['#ffd45c', '#ffffff', '#e0508a'], { n: 14, speed: 170 }); }
        for (const nt of this.notes) if (!nt.hit && !nt.miss && tt > nt.t + nt.d) { if (nt.held / nt.d >= 0.65) { nt.hit = true; this.combo++; this.best = Math.max(this.best, this.combo); this.mult = 1 + Math.min(3, Math.floor(this.combo / 4)); this.perfects++; this.heal(0.06); this.judge = nt.held / nt.d > 0.9 ? 'PERFECT' : 'GOOD'; this.judgeAt = t; } else { nt.miss = true; this.misses++; this.combo = 0; this.mult = 1; this.judge = 'MISS'; this.judgeAt = t; this.hurt(0.12); } }
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

// ---- Robots: helmet, visor, jacket and arms that hit things. Everything joins at round joints.
const ROBOT = { drums: ['#9fb8d8', '#4aa0dc'], bass: ['#cfd5df', '#e8412b'], guitar: ['#e0b840', '#f5c542'], vox: ['#d98a5a', '#e0508a'] };
function robot(c, g, role, x, y, s, tt) {
  const [shell, glow] = ROBOT[role], beatPh = ((tt / g.song.beat) % 1 + 1) % 1, bob = Math.abs(Math.sin(beatPh * Math.PI)) * 2.4 * s, hit = k => clamp(1 - (tt - g.anim[k]) / 0.14, 0, 1);
  const hot = g.odUntil > g.now, lightA = hot ? 0.9 : 0.55;
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 1, 22, 5, 0.35);
  limb(c, '#1b1f2b', -5, -18, -6, -8, -6, 0, 8, 6.6, 6); limb(c, '#1b1f2b', 5, -18, 6, -8, 6, 0, 8, 6.6, 6);
  gem(c, '#cfd5df', -6.5, 1, 6.5, 3.4, { sides: 6, depth: 0.2 }); gem(c, '#cfd5df', 6.5, 1, 6.5, 3.4, { sides: 6, depth: 0.2 });
  c.translate(0, -bob);
  // Instrument behind the body, for the drummer.
  if (role === 'drums') {
    gem(c, '#2a2f3d', 0, -6, 17, 15, { sides: 12, depth: 0.2 }); gem(c, shade('#e8412b', hit('kick') * 0.3), 0, -6, 12, 11, { sides: 12, depth: 0.2 }); gem(c, '#cfd5df', 0, -6, 3.5, 3.5, { sides: 6, depth: 0 });
    beam(c, '#8a93a3', 29, -2, 29, -30, 3, 3); gem(c, shade('#e0b840', hit('crash') * 0.4), 29, -32 + hit('crash') * 2, 14, 4, { sides: 10, depth: 0.2 });
    beam(c, '#8a93a3', -30, 4, -30, -16, 3, 3); gem(c, shade('#e0b840', hit('hat') * 0.3), -30, -16 + hit('hat') * 3, 11, 3.4, { sides: 10, depth: 0.2 }); gem(c, '#e0b840', -30, -19, 11, 3.2, { sides: 10, depth: 0.2 });
    gem(c, shade('#f4f2ea', -0.1 + hit('snare') * 0.3), -13, -10, 10, 5, { sides: 10, depth: 0.2 });
  }
  // Jacket with a glowing chest strip.
  poly(c, '#12141c', [[-11, -28], [11, -28], [9, -4], [-9, -4]]); poly(c, '#262a38', [[-11, -28], [0, -28], [0, -4], [-9, -4]]);
  c.globalAlpha = lightA + 0.3 * Math.sin(tt * 8); poly(c, glow, [[-3.4, -25], [3.4, -25], [3, -8], [-3, -8]]); c.globalAlpha = 1;
  poly(c, '#cfd5df', [[-9, -29], [9, -29], [7, -26], [-7, -26]]);
  // Arms: shoulder, elbow, hand. The pose depends on the instrument and when it was last played.
  const arm = (side, ex, ey, hx, hy) => limb(c, '#1b1f2b', side * 10, -25, ex, ey, hx, hy, 5.2, 4.4, 4);
  const hand = (hx, hy) => gem(c, '#cfd5df', hx, hy, 3.2, 3.2, { sides: 6, depth: 0.2 });
  if (role === 'drums') {
    const L = g.anim.snare > g.anim.hat ? hit('snare') : hit('hat'), R = Math.max(hit('crash') * 0.7, hit('kick') * 0.2);
    const lx = lerp(-22, -14, L), ly = lerp(-30, -12, L), rx = lerp(20, 24, R), ry = lerp(-30, -26, R);
    arm(-1, -20, -22, lx, ly); arm(1, 20, -22, rx, ry); hand(lx, ly); hand(rx, ry); beam(c, '#e8d9b0', lx, ly, lx - 6, ly - 8, 2.2, 1.6); beam(c, '#e8d9b0', rx, ry, rx + 6, ry - 8, 2.2, 1.6);
  } else if (role === 'bass') {
    const pk = hit('bass');
    poly(c, '#7a2a2a', [[-4, -16], [14, -22], [18, -12], [4, -4]]); gem(c, '#e8412b', 8, -13, 10, 8, { sides: 8, depth: 0.3 }); beam(c, '#3a2a20', 12, -17, -30, -34, 3.4, 2.8); gem(c, '#2a2f3d', -31, -35, 4, 3, { sides: 5, depth: 0 });
    arm(-1, -16, -28, lerp(-17, -23, g.anim.lane / 3), lerp(-30, -32, g.anim.lane / 3)); hand(lerp(-17, -23, g.anim.lane / 3), lerp(-30, -32, g.anim.lane / 3)); arm(1, 14, -18, 11, -14 + pk * 3); hand(11, -14 + pk * 3);
  } else if (role === 'guitar') {
    const st = hit('guitar');
    beam(c, '#3a2a20', 0, -14, 28, -34, 3.4, 2.8); gem(c, '#1b1f2b', 30, -35, 4, 3, { sides: 5, depth: 0 });
    gem(c, '#f5c542', -2, -12, 12, 9, { sides: 9, depth: 0.3 }); gem(c, '#e8a02c', -4, -10, 7, 5, { sides: 7, depth: 0.2 });
    arm(-1, 14, -28, lerp(11, 22, g.anim.lane / 4), lerp(-26, -32, g.anim.lane / 4)); hand(lerp(11, 22, g.anim.lane / 4), lerp(-26, -32, g.anim.lane / 4)); arm(1, 12, -18, 4 + st * 3, -12 + st * 6); hand(4 + st * 3, -12 + st * 6);
  } else {
    const v = clamp(1 - (tt - g.anim.vox) / 0.3, 0, 1);
    beam(c, '#8a93a3', 18, 4, 18, -26, 3, 3); beam(c, '#8a93a3', 18, -26, 8, -34, 2.6, 2.6); gem(c, '#2a2f3d', 7, -35, 3.4, 3.4, { sides: 6, depth: 0.3 });
    arm(-1, -18, -22, -22 + v * 3, -34 - v * 3); hand(-22 + v * 3, -34 - v * 3); arm(1, 14, -26, 8, -33); hand(8, -33);
  }
  // Helmet: a round shell, a dark visor with lit bars, headphone discs.
  const tilt = role === 'vox' ? Math.sin(tt * 3) * 0.1 : Math.sin(beatPh * Math.PI * 2) * 0.05;
  c.save(); c.translate(0, -36); c.rotate(tilt);
  gem(c, shell, 0, 0, 12.5, 12.5, { sides: 14, depth: 0.3 });
  poly(c, '#0c0f18', [[-10, -4], [10, -4], [9, 4], [-9, 4]]);
  c.globalAlpha = lightA; for (let i = 0; i < 5; i++) { const on = (Math.floor(tt * 6) + i) % 5 === 0; poly(c, on ? '#ffffff' : glow, [[-8 + i * 3.4, -2], [-5.4 + i * 3.4, -2], [-5.4 + i * 3.4, 2], [-8 + i * 3.4, 2]]); } c.globalAlpha = 1;
  for (const sd of [-1, 1]) { gem(c, shade(shell, -0.15), sd * 12.5, 0, 3.6, 4.8, { sides: 6, depth: 0.2 }); gem(c, glow, sd * 12.8, 0, 1.6, 2.4, { sides: 5, depth: 0 }); }
  beam(c, shade(shell, -0.1), 0, -11, 0, -17, 1.8, 1.4); gem(c, glow, 0, -18, 2, 2, { sides: 5, depth: 0 });
  c.restore();
  c.restore();
}

function scene(c, g, level) {
  const t = g.now, tt = g.tt(), n = g.n, hot = g.odUntil > t, laneW = g.laneW(), beat = g.song.beat, ox = (W - 360) / 2; // the band and the highway stay in the middle of a wide board
  // ---- Stage.
  c.fillStyle = gradient(c, 0, HORIZON, '#0f0c24', '#2b1f4f'); c.fillRect(0, 0, W, HORIZON);
  const pulse = ((tt / beat) % 1 + 1) % 1, glowCols = ['#e0508a', '#4aa0dc', '#f5c542', '#5cbf6a'];
  for (let i = 0, ni = Math.ceil(W / 22.5); i < ni; i++) for (let j = 0; j < 4; j++) { const v = Math.sin(t * 1.8 + i * 0.7 + j * 1.3) * 0.5 + 0.5, col = glowCols[(i + j + Math.floor(t * (hot ? 3 : 1))) % 4]; c.globalAlpha = 0.18 + 0.4 * v * (1 - pulse * 0.5); poly(c, col, [[i * 22.5 + 2, 20 + j * 14], [i * 22.5 + 20, 20 + j * 14], [i * 22.5 + 20, 31 + j * 14], [i * 22.5 + 2, 31 + j * 14]]); } c.globalAlpha = 1;
  beam(c, '#6a7080', 0, 12, W, 12, 6, 6); c.save(); c.translate(ox, 0); for (let k = 0; k < 4; k++) gem(c, '#cfd5df', 45 + k * 90, 16, 7, 5, { sides: 6, depth: 0.2 });
  for (let k = 0; k < 4; k++) { const sw = Math.sin(t * 0.9 + k * 1.7) * 0.5, x0 = 45 + k * 90; c.globalAlpha = hot ? 0.2 : 0.11; poly(c, glowCols[k], [[x0 - 4, 18], [x0 + 4, 18], [x0 + 70 * sw + 40, 168], [x0 + 70 * sw - 40, 168]]); c.globalAlpha = 1; } c.restore();
  poly(c, '#1a1530', [[0, 152], [W, 152], [W, HORIZON], [0, HORIZON]]); poly(c, shade('#2b1f4f', 0.1), [[0, 152], [W, 152], [W, 156], [0, 156]]);
  c.save(); c.translate(ox, 0); robot(c, g, 'drums', 222, 164, 1.0, tt); robot(c, g, 'bass', 46, 178, 1.12, tt); robot(c, g, 'vox', 124, 188, 1.18, tt); robot(c, g, 'guitar', 318, 178, 1.12, tt); c.restore();
  // ---- Highway or pitch lane.
  c.fillStyle = '#0c0a1c'; c.fillRect(0, HORIZON, W, H - HORIZON);
  if (g.vocals) vocalView(c, g, level, tt); else { c.save(); c.translate(ox, 0); highway(c, g, tt, laneW, n); c.restore(); }
  c.save(); c.translate(ox, 0);
  // ---- Overlays.
  c.fillStyle = 'rgba(29,27,22,.6)'; c.fillRect(8, 214, 12, 200); c.fillStyle = hot ? '#ffd45c' : g.od >= 1 ? '#7ae0a4' : '#e0508a'; const h = 200 * clamp(g.od, 0, 1); c.fillRect(8, 414 - h, 12, h);
  // The crowd meter across the top: red when the song is about to fail, gold and protected while overdrive is on.
  { const hp = clamp(g.health, 0, 1), low = hp < 0.28, col = hot ? '#ffd45c' : low ? '#ff5a4a' : hp < 0.5 ? '#f5c542' : '#5cbf6a', pulse = low && !hot ? 0.7 + 0.3 * Math.sin(t * 14) : 1;
    c.fillStyle = 'rgba(12,10,28,.7)'; c.fillRect(60, 52, 240, 12); c.globalAlpha = pulse; c.fillStyle = col; c.fillRect(62, 54, 236 * hp, 8); c.globalAlpha = 1;
    c.strokeStyle = hot ? '#ffd45c' : 'rgba(255,250,240,.5)'; c.lineWidth = hot ? 2.5 : 1.5; c.strokeRect(60, 52, 240, 12);
    words(c, 'CROWD', 31, 62, 10, '#fffaf0', '#0c0a1c'); if (hot) words(c, 'SAFE', 331, 62, 10, '#ffd45c', '#0c0a1c'); }
  if (t - g.savedAt < 1.2) { c.globalAlpha = clamp(1.2 - (t - g.savedAt), 0, 1); words(c, 'SAVED!', 180, 120, 30, '#ffd45c', '#0c0a1c'); c.globalAlpha = 1; }
  streak(c, g, t);
  if (t - g.judgeAt < 0.45) { c.globalAlpha = clamp(1 - (t - g.judgeAt) / 0.45, 0, 1); words(c, g.judge, 180, 330, 24, /PERFECT|AD-LIB/.test(g.judge) ? '#ffd45c' : g.judge === 'GOOD' ? '#7ae0a4' : '#ff7a6a', '#0c0a1c'); c.globalAlpha = 1; }
  words(c, level.name, 100, 40, 14, '#fffaf0', '#0c0a1c'); words(c, ROLES[level.mode], 300, 40, 14, '#ffd45c', '#0c0a1c');
  if (tt < -0.3) words(c, 'Get ready...', 180, 300, 26, '#fffaf0', '#0c0a1c');
  c.restore();
}

function highway(c, g, tt, laneW, n) {
  const sc = u => 1 / (1 + 4 * u), yOf = u => HORIZON + (HIT - HORIZON) * sc(u), xOf = (lane, u) => 180 + (lane - (n - 1) / 2) * laneW * sc(u), half = n * laneW / 2;
  const U0 = 1, U1 = -0.07;
  for (let l = 0; l < n; l++) { const col = g.kit[l][1], f = clamp(1 - (g.now - g.flash[l]) / 0.2, 0, 1); poly(c, shade(col, -0.78 + f * 0.25), [[xOf(l - 0.5, U0), yOf(U0)], [xOf(l + 0.5, U0), yOf(U0)], [xOf(l + 0.5, U1), yOf(U1)], [xOf(l - 0.5, U1), yOf(U1)]]); }
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,.18)'; for (let l = 0; l <= n; l++) { c.beginPath(); c.moveTo(xOf(l - 0.5, U0), yOf(U0)); c.lineTo(xOf(l - 0.5, U1), yOf(U1)); c.stroke(); }
  // Beat lines slide toward you.
  const first = Math.floor(tt / g.song.beat);
  for (let k = first; k < first + 8; k++) { const u = (k * g.song.beat - tt) / LOOK; if (u < U1 || u > U0) continue; c.strokeStyle = k % 4 === 0 ? 'rgba(255,255,255,.4)' : 'rgba(255,255,255,.14)'; c.lineWidth = (k % 4 === 0 ? 2.5 : 1.2) * sc(u) + 0.5; c.beginPath(); c.moveTo(xOf(-0.5, u), yOf(u)); c.lineTo(xOf(n - 0.5, u), yOf(u)); c.stroke(); }
  // Slide streaks: a glowing bar joins each linked note to the one before it.
  c.lineCap = 'round';
  for (const nt of g.notes) {
    if (nt.slide !== 'link' || nt.hit || nt.miss) continue;
    const p = nt.prev, u1 = (nt.t - tt) / LOOK, u0 = (p.t - tt) / LOOK; if (u1 > U0 + 0.05 || u1 < U1) continue;
    const s1 = sc(u1), s0 = sc(Math.max(u0, U1)), x1 = xOf(nt.lane, u1), y1 = yOf(u1), x0 = xOf(p.lane, Math.max(u0, U1)), y0 = yOf(Math.max(u0, U1));
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 16 * (s0 + s1) / 2 + 3; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 5 * (s0 + s1) / 2 + 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  }
  c.lineCap = 'butt';
  // Notes, far to near.
  for (let i = g.notes.length - 1; i >= 0; i--) {
    const nt = g.notes[i]; if (nt.hit) continue; const u = (nt.t - tt) / LOOK; if (u > U0 || u < U1) continue;
    const s = sc(u), x = xOf(nt.lane, u), y = yOf(u), col = g.kit[nt.lane][1];
    c.globalAlpha = nt.miss ? 0.3 : 1; const rx = laneW * 0.36 * s, ry = 11 * s;
    shadow(c, x + 2 * s, y + 6 * s, rx, ry * 0.5, 0.25); gem(c, shade(col, -0.2), x, y, rx, ry + 3 * s, { sides: 12, depth: 0.3 }); gem(c, col, x, y - 1.5 * s, rx * 0.82, ry * 0.8, { sides: 12, depth: 0.25 }); gem(c, '#ffffff', x - rx * 0.3, y - 4 * s, rx * 0.25, ry * 0.2, { sides: 6, depth: 0 }); c.globalAlpha = 1;
    if (nt.slide) { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2.4 * s + 0.6; c.beginPath(); c.ellipse(x, y, rx + 2.5 * s, ry + 5 * s, 0, 0, 7); c.stroke(); if (nt.slide === 'start') words(c, 'SLIDE', x, y - ry - 9 * s, 8 + 6 * s, '#ffffff', '#0c0a1c'); }
  }
  // The fret buttons.
  for (let l = 0; l < n; l++) { const x = xOf(l, 0), f = clamp(1 - (g.now - g.flash[l]) / 0.2, 0, 1), col = g.kit[l][1], r = laneW * 0.37; c.lineWidth = 4; c.strokeStyle = col; c.globalAlpha = 0.6 + 0.4 * f; c.beginPath(); c.arc(x, HIT, r + f * 4, 0, 7); c.stroke(); c.globalAlpha = 1; gem(c, shade(col, -0.15 + f * 0.4), x, HIT, r * 0.7 + f * 3, r * 0.7 + f * 3, { sides: 12, depth: 0.3 }); words(c, g.kit[l][0], x, HIT + r + 16, n === 5 ? 11 : 12, 'rgba(255,250,240,.75)'); }
  if (g.now < 8) words(c, 'Tap a lane as the notes hit the circles', 180, 500, 13, '#fffaf0', '#0c0a1c');
}

function vocalView(c, g, level, tt) {
  const yOf = p => lerp(485, 240, p);
  for (let i = 0; i <= 5; i++) { c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, yOf(i / 5)); c.lineTo(W, yOf(i / 5)); c.stroke(); }
  const first = Math.floor((tt - 0.6) / g.song.beat);
  for (let k = first; k < first + 10; k++) { const x = PLAYHEAD + (k * g.song.beat - tt) * PX; if (x < 0 || x > W) continue; c.strokeStyle = k % 4 === 0 ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.1)'; c.lineWidth = k % 4 === 0 ? 2 : 1; c.beginPath(); c.moveTo(x, 200); c.lineTo(x, 500); c.stroke(); }
  for (const nt of g.notes) {
    const x0 = PLAYHEAD + (nt.t - tt) * PX, x1 = x0 + nt.d * PX; if (x1 < -10 || x0 > W + 10) continue;
    const y = yOf(nt.p), y2 = yOf(nt.p2 ?? nt.p), on = tt >= nt.t && tt <= nt.t + nt.d, col = nt.hit ? '#7ae0a4' : nt.miss ? '#6a5a78' : '#e0508a';
    const path = () => { c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + (x1 - x0) * 0.25, y); c.lineTo(x0 + (x1 - x0) * 0.85, y2); c.lineTo(x1, y2); };
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = shade(col, -0.2); c.lineWidth = 25; path(); c.stroke();
    c.strokeStyle = col; c.lineWidth = 17; path(); c.stroke();
    c.strokeStyle = shade(col, 0.25); c.lineWidth = 5; c.save(); c.translate(0, -4); path(); c.stroke(); c.restore();
    if (on && !nt.miss) { c.globalAlpha = 0.3 + 0.2 * Math.sin(g.now * 14); c.strokeStyle = '#ffffff'; c.lineWidth = 17; path(); c.stroke(); c.globalAlpha = 1; }
    if (nt.p2 != null && !nt.hit && !nt.miss) { const ax = x0 + (x1 - x0) * 0.55, ay = (y + y2) / 2, dir = y2 < y ? -1 : 1; c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.moveTo(ax - 5, ay - 5 * dir); c.lineTo(ax + 5, ay - 5 * dir); c.lineTo(ax, ay + 6 * dir); c.closePath(); c.fill(); }
    c.lineCap = 'butt';
    if (x1 - x0 > 22 && x0 < W - 10) words(c, nt.syl, Math.max(x0 + 14, Math.min((x0 + x1) / 2, W - 20)), Math.min(y, y2) - 24, on ? 15 : 12, on ? '#ffd45c' : nt.hit ? '#7ae0a4' : '#fffaf0', '#0c0a1c');
  }
  // Ad-lib stars.
  for (const s of g.stars) {
    if (s.got) continue; const x = PLAYHEAD + (s.t - tt) * PX, y = yOf(s.p); if (x < -12 || x > W + 12) continue;
    const missed = tt > s.t + 0.12, r1 = 12 + 2 * Math.sin(g.now * 8), pts = []; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + g.now * 0.8, rr = k % 2 ? 4.5 : r1; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
    c.globalAlpha = missed ? 0.25 : 1; poly(c, missed ? '#6a5a78' : '#ffd45c', pts); gem(c, missed ? '#6a5a78' : '#ffffff', x, y, 3, 3, { sides: 6, depth: 0 }); c.globalAlpha = 1;
  }
  // Your voice: a glowing orb with a trail.
  c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,212,92,.5)'; c.beginPath(); g.trail.forEach(([tm, p], i) => { const x = PLAYHEAD - (g.now - tm) * PX * 0.6, y = yOf(p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
  const on = g.activeNote && Math.abs(g.pc - g.pitchAt(g.activeNote, tt)) < 0.085, y = yOf(g.pc);
  c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.beginPath(); c.moveTo(PLAYHEAD, 200); c.lineTo(PLAYHEAD, 500); c.stroke();
  gem(c, on ? '#7ae0a4' : '#ffd45c', PLAYHEAD, y, on ? 17 : 13, on ? 17 : 13, { sides: 12, depth: 0.3 }); gem(c, '#ffffff', PLAYHEAD - 4, y - 4, 4, 4, { sides: 6, depth: 0 });
  // The robot sings the syllable.
  if (g.activeNote && g.now - (g.sung ?? -9) < 0.3) words(c, `${g.activeNote.syl}!`, 124, 108, 15 + 5 * clamp(1 - (g.now - g.sung) / 0.3, 0, 1), '#ffd45c', '#0c0a1c');
  if (g.now < 8) words(c, 'Follow the bars, slide with the arrows, grab the stars', 180, 505, 13, '#fffaf0', '#0c0a1c');
}

// The streak badge under the crowd meter: the run of hits in a row, the score multiplier it has earned, and how far to the next one.
function streak(c, g, t) {
  if (g.combo !== g.scSeen) { if (g.combo === 0 && g.scSeen >= 8) { g.scLost = g.scSeen; g.scLostAt = t; } g.scSeen = g.combo; g.scAt = t; }
  if (g.scLost && t - g.scLostAt < 1.1) { c.globalAlpha = clamp(1.1 - (t - g.scLostAt), 0, 1); words(c, `${g.scLost} streak lost`, 180, 94, 15, '#ff7a6a', '#0c0a1c'); c.globalAlpha = 1; }
  if (g.combo < 2) return;
  const od = g.odUntil > t, step = g.vocals ? 4 : 10, mult = g.mult * (od ? 2 : 1), lvl = Math.min(3, g.mult - 1), cols = ['#fffaf0', '#7ae0a4', '#ffd45c', '#ff7ac8'], col = od ? '#ffd45c' : cols[lvl];
  const pop = clamp(1 - (t - g.scAt) / 0.28, 0, 1), prog = g.mult >= 4 ? 1 : (g.combo % step) / step;
  const x0 = 100, x1 = 260, y0 = 70, y1 = 110;
  // A ring spreads out each time the multiplier steps up.
  if (g.combo % step === 0 && g.mult > 1 && t - g.scAt < 0.6) { c.globalAlpha = clamp(1 - (t - g.scAt) / 0.6, 0, 1) * 0.8; c.strokeStyle = col; c.lineWidth = 3; c.strokeRect(x0 - (t - g.scAt) * 60, y0 - (t - g.scAt) * 30, x1 - x0 + (t - g.scAt) * 120, y1 - y0 + (t - g.scAt) * 60); c.globalAlpha = 1; }
  poly(c, 'rgba(12,10,28,.78)', [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(x0, y0, x1 - x0, y1 - y0);
  words(c, 'STREAK', 138, y0 + 8, 8, 'rgba(255,250,240,.75)');
  words(c, String(g.combo), 138, y0 + 25, 20 + 6 * pop, col, '#0c0a1c');
  words(c, od ? 'ROCKING' : g.mult >= 4 ? 'MAX' : 'NEXT x' + (g.mult + 1), 224, y0 + 8, 8, 'rgba(255,250,240,.75)');
  words(c, `x${mult}`, 224, y0 + 25, 20 + 5 * pop, col, '#0c0a1c');
  // Progress to the next multiplier.
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x0 + 6, y1 - 7, x1 - x0 - 12, 4); c.fillStyle = col; c.globalAlpha = g.mult >= 4 ? 0.6 + 0.4 * Math.sin(t * 10) : 1; c.fillRect(x0 + 6, y1 - 7, (x1 - x0 - 12) * prog, 4); c.globalAlpha = 1;
}
