// Beat Rail: notes ride down four rails toward the hit line. Tap each lane in time with the music.
import { shade, poly, gem, beam, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, GOOD, BAD, GREAT } from '../kit.js';

const LANES = 4, LX = 20, LW = 80, HIT = 420, COLORS = ['#e8412b', '#f5c542', '#4aa0dc', '#5cbf6a'];
const KEYS = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };

export default {
  id: 'beat', title: 'Beat Rail', tag: 'Rhythm', color: '#e0508a', tapKey: false,
  blurb: 'A rhythm game on the rails. Five tracks, each faster than the last. Chain hits for a bigger multiplier.',
  how: 'Tap a lane as a note reaches the glowing line. Perfect timing scores the most. Misses break your combo.',
  keys: 'D F J K or the arrow keys.',
  levels: [
    { name: 'Campfire Tune', bpm: 88, density: 0.6, seconds: 38, stars: [2500, 6300, 11600] },
    { name: 'Trail Mix', bpm: 100, density: 0.55, seconds: 38, stars: [2700, 6700, 12300] },
    { name: 'Summit Stomp', bpm: 112, density: 0.6, seconds: 38, stars: [3600, 9000, 16500] },
    { name: 'Rapid Rails', bpm: 124, density: 0.65, seconds: 38, stars: [4400, 11000, 20000] },
    { name: 'Thunder Trek', bpm: 138, density: 0.7, seconds: 38, stars: [5000, 12600, 23000] },
  ],
  make(level, rand) {
    const beat = 60 / level.bpm, lead = 2.4, notes = [];
    let lastLane = -1;
    for (let t = lead + beat * 2; t < level.seconds - 1.2; t += beat / 2) {
      const strong = Math.round((t - lead) / beat * 2) % 2 === 0;
      if (rand() < level.density * (strong ? 1.15 : 0.85)) { let lane = Math.floor(rand() * LANES); if (lane === lastLane && rand() < 0.6) lane = (lane + 1 + Math.floor(rand() * 3)) % LANES; notes.push({ t, lane, hit: false, miss: false }); lastLane = lane; if (rand() < level.density * 0.12) { notes.push({ t, lane: (lane + 2) % LANES, hit: false, miss: false }); } }
    }
    const speed = 300 + level.bpm * 1.2;
    return base({
      level, notes, speed, combo: 0, best: 0, perfects: 0, goods: 0, misses: 0, flash: [0, 0, 0, 0], judge: '', judgeAt: -9, lastBeat: -1, mult: 1, ptr: new Map(),
      hud() { return `Combo ${this.combo}  x${this.mult}`; },
      down(x, y, id) { const lane = Math.floor((x - LX) / LW); if (lane >= 0 && lane < LANES) this.press(lane); else { const l2 = clamp(Math.floor((x - 0) / 90), 0, 3); this.press(l2); } },
      key(code, on) { if (on && code in KEYS) this.press(KEYS[code]); },
      press(lane) {
        const t = this.now - lead; this.flash[lane] = this.now;
        let best = null, bd = 0.2;
        for (const n of this.notes) if (!n.hit && !n.miss && n.lane === lane) { const d = Math.abs(n.t - lead - t); if (d < bd) { bd = d; best = n; } }
        if (!best) { return; }
        best.hit = true; this.combo++; this.best = Math.max(this.best, this.combo); this.mult = 1 + Math.min(3, Math.floor(this.combo / 10));
        const perfect = bd < 0.065, pts = (perfect ? 100 : 50) * this.mult; this.score += pts; perfect ? this.perfects++ : this.goods++;
        this.judge = perfect ? 'PERFECT' : 'GOOD'; this.judgeAt = this.now; this.sfx(['n0', 'n1', 'n2', 'n3'][lane]);
        this.fx.burst(this.now, LX + lane * LW + LW / 2, HIT, [COLORS[lane], '#ffffff'], { n: perfect ? 8 : 4, speed: 130 });
      },
      lock() { this.gems = 0; },
      update(dt, t) {
        // A steady backing beat from the clock.
        const bn = Math.floor((t - lead) / (beat / 2)); if (t > lead - beat * 2 && bn !== this.lastBeat) { this.lastBeat = bn; this.sfx(bn % 2 === 0 ? (bn % 4 === 0 ? 'beat' : 'hat') : 'hat'); }
        for (const n of this.notes) if (!n.hit && !n.miss && t - n.t > 0.18) { n.miss = true; if (this.combo >= 5) this.sfx('buzz'); this.combo = 0; this.mult = 1; this.misses++; this.judge = 'MISS'; this.judgeAt = t; }
        if (this.notes.every(n => n.hit || n.miss) && !this.finished) { const acc = this.notes.filter(n => n.hit).length / this.notes.length; const bonus = Math.round(acc * 500); this.gain(bonus, `Finished! +${bonus}`, GREAT); this.end(true); this.outro = 1.0; }
      },
      draw(c) { scene(c, this, level, lead); },
    });
  },
};

function scene(c, g, level, lead) {
  const t = g.now, tr = t - lead;
  c.fillStyle = '#17142b'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 7; i++) poly(c, i % 2 ? '#1b1733' : '#201b3c', [[i * 60 - 20, 0], [i * 60 + 30, 0], [i * 60 + 10, H]]);
  for (let l = 0; l < LANES; l++) {
    const x = LX + l * LW, f = clamp(1 - (t - g.flash[l]) / 0.2, 0, 1);
    poly(c, f > 0 ? shade(COLORS[l], -0.55 + f * 0.25) : '#26204a', [[x + 3, 0], [x + LW - 3, 0], [x + LW - 3, H], [x + 3, H]]);
    for (let k = 0; k < 14; k++) { const y = (((k * 42 + tr * g.speed) % (14 * 42)) + 14 * 42) % (14 * 42) - 20; poly(c, 'rgba(255,255,255,.07)', [[x + 6, y], [x + LW - 6, y], [x + LW - 6, y + 4], [x + 6, y + 4]]); }
    beam(c, '#6a5fa0', x + 8, 0, x + 8, H, 3, 3); beam(c, '#6a5fa0', x + LW - 8, 0, x + LW - 8, H, 3, 3);
  }
  poly(c, 'rgba(255,255,255,.15)', [[LX, HIT - 22], [LX + LANES * LW, HIT - 22], [LX + LANES * LW, HIT + 22], [LX, HIT + 22]]);
  for (let l = 0; l < LANES; l++) { const x = LX + l * LW + LW / 2, f = clamp(1 - (t - g.flash[l]) / 0.2, 0, 1); c.lineWidth = 4; c.strokeStyle = COLORS[l]; c.globalAlpha = 0.5 + f * 0.5; c.beginPath(); c.arc(x, HIT, 26 + f * 5, 0, 7); c.stroke(); c.globalAlpha = 1; gem(c, COLORS[l], x, HIT, 14 + f * 4, 14 + f * 4, { sides: 8, depth: 0.2 }); }
  for (const n of g.notes) {
    if (n.hit) continue; const y = HIT - (n.t - lead - tr) * g.speed, x = LX + n.lane * LW + LW / 2;
    if (y < -30 || y > H + 30) continue; if (n.miss) c.globalAlpha = 0.3;
    shadow(c, x + 2, y + 6, 20, 5, 0.2); gem(c, shade(COLORS[n.lane], -0.2), x, y, 25, 17, { sides: 10, depth: 0.3 }); gem(c, COLORS[n.lane], x, y - 2, 20, 13, { sides: 10, depth: 0.25 }); gem(c, '#ffffff', x - 7, y - 6, 5, 3, { sides: 6, depth: 0 });
    c.globalAlpha = 1;
  }
  if (t - g.judgeAt < 0.5) { c.globalAlpha = clamp(1 - (t - g.judgeAt) / 0.5, 0, 1); words(c, g.judge, 180, 300, 26, g.judge === 'PERFECT' ? '#ffd45c' : g.judge === 'GOOD' ? '#7ae0a4' : '#ff7a6a', '#1d1b16'); c.globalAlpha = 1; }
  if (g.combo >= 3) words(c, `${g.combo}`, 180, 240, 54 + Math.min(10, g.combo / 4), 'rgba(255,250,240,.85)', '#1d1b16');
  words(c, level.name, 180, 26, 17, '#fffaf0', '#1d1b16'); if (t < lead - 0.2) { words(c, 'Get ready', 180, 200, 24, '#fffaf0', '#1d1b16'); }
  poly(c, 'rgba(29,27,22,.65)', [[0, 470], [W, 470], [W, H], [0, H]]); ['D', 'F', 'J', 'K'].forEach((k, i) => words(c, k, LX + i * LW + LW / 2, 500, 20, 'rgba(255,250,240,.7)'));
}
