// Lamp Lights: tap a lamp to flip it and its neighbours. Turn all the lights off in as few taps as you can.
import { shade, poly, gem, beam, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, GOOD, BAD, GREAT } from '../kit.js';

// Solve a lights-out board over GF(2): returns the fewest taps that turn everything off, and one such set.
export function solve(n, lit) {
  const N = n * n, rows = [];
  for (let i = 0; i < N; i++) { const r = new Uint8Array(N + 1); const y = Math.floor(i / n), x = i % n; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < n && yy >= 0 && yy < n) r[yy * n + xx] ^= 1; } r[N] = lit[i] ? 1 : 0; rows.push(r); }
  const pivots = []; let row = 0;
  for (let col = 0; col < N && row < N; col++) { let p = -1; for (let i = row; i < N; i++) if (rows[i][col]) { p = i; break; } if (p < 0) continue; [rows[row], rows[p]] = [rows[p], rows[row]]; for (let i = 0; i < N; i++) if (i !== row && rows[i][col]) for (let j = 0; j <= N; j++) rows[i][j] ^= rows[row][j]; pivots.push(col); row++; }
  for (let i = row; i < N; i++) if (rows[i][N]) return null;
  const free = []; for (let c = 0; c < N; c++) if (!pivots.includes(c)) free.push(c);
  let best = null;
  for (let mask = 0; mask < 1 << free.length; mask++) { const sol = new Uint8Array(N); free.forEach((f, k) => { sol[f] = (mask >> k) & 1; }); pivots.forEach((pc, i) => { let v = rows[i][N]; free.forEach((f, k) => { if (rows[i][f] && sol[f]) v ^= 1; }); sol[pc] = v; }); const w = sol.reduce((a, b) => a + b, 0); if (!best || w < best.w) best = { w, sol }; }
  return best;
}

export default {
  id: 'lamps', title: 'Lamp Lights', tag: 'Puzzle', color: '#f5c542', tapKey: false,
  blurb: 'A lights-out puzzle. Every tap flips a lamp and the four beside it. Three boards per level.',
  how: 'Tap a lamp to flip it and its neighbours. Turn them all off. Fewer taps earn more points.',
  keys: 'Click or tap lamps. Press H for a hint (it costs points).',
  levels: [
    { name: 'Porch Light', n: 3, rounds: 3, seconds: 120, stars: [900, 1700, 2400] },
    { name: 'Campsite', n: 4, rounds: 3, seconds: 150, stars: [900, 1700, 2400] },
    { name: 'Lodge', n: 5, rounds: 3, seconds: 180, stars: [850, 1600, 2300] },
    { name: 'Lighthouse', n: 5, rounds: 3, seconds: 180, stars: [850, 1600, 2300], hard: true },
    { name: 'Grand Hotel', n: 6, rounds: 3, seconds: 240, stars: [800, 1500, 2200] },
  ],
  make(level, rand) {
    const n = level.n, N = n * n;
    const fresh = () => {
      for (let tries = 0; tries < 50; tries++) {
        const lit = new Array(N).fill(0), presses = level.hard ? 12 : n * 2 + 2;
        for (let i = 0; i < presses; i++) { const p = Math.floor(rand() * N), y = Math.floor(p / n), x = p % n; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < n && yy >= 0 && yy < n) lit[yy * n + xx] ^= 1; } }
        const s = solve(n, lit); if (s && s.w >= Math.min(4, n)) return { lit, best: s.w, sol: s.sol };
      }
      const lit = new Array(N).fill(0); lit[0] = 1; lit[1] = 1; const s = solve(n, lit) ?? { w: 2, sol: new Uint8Array(N) }; return { lit, best: s.w, sol: s.sol };
    };
    const first = fresh();
    return base({
      level, n, ...first, taps: 0, round: 0, hints: 0, hint: -1, flashes: new Array(N).fill(-9), roundStart: 0, done: 0, banner: '', bannerAt: -9, total: 0, roundScores: [],
      hud() { return `Board ${this.round + 1}/${level.rounds}  Taps ${this.taps}`; },
      cell(x, y) { const size = this.size(), ox = (W - size * n) / 2, oy = 130; const cx = Math.floor((x - ox) / size), cy = Math.floor((y - oy) / size); return cx >= 0 && cx < n && cy >= 0 && cy < n ? cy * n + cx : -1; },
      size() { return Math.min(64, 330 / n); },
      down(x, y) { if (this.done) return; if (y > 450 && x < 180) return this.askHint(); const i = this.cell(x, y); if (i >= 0) this.tap(i); },
      key(code, on) { if (on && code === 'KeyH') this.askHint(); },
      askHint() { const idx = this.sol.findIndex(v => v === 1); if (idx >= 0) { this.hint = idx; this.hints++; this.say('Hint: -100', BAD); this.sfx('click'); } },
      tap(i) {
        const y = Math.floor(i / n), x = i % n;
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < n && yy >= 0 && yy < n) { this.lit[yy * n + xx] ^= 1; this.flashes[yy * n + xx] = this.now; } }
        this.taps++; this.sfx('click'); this.hint = -1;
        const s = solve(n, this.lit); if (s) { this.sol = s.sol; }
        if (this.lit.every(v => !v)) this.cleared();
      },
      cleared() {
        const over = Math.max(0, this.taps - this.best), time = this.now - this.roundStart, bonus = Math.max(0, Math.round(250 * (1 - time / (level.seconds / level.rounds))));
        const pts = Math.max(100, 700 - over * 40 - this.hints * 100 + bonus);
        this.score += pts; this.roundScores.push(pts); this.say(over === 0 ? `Perfect! +${pts}` : `Solved! +${pts}`, over === 0 ? GREAT : GOOD); this.sfx(over === 0 ? 'win' : 'ding'); this.fx.burst(this.now, 180, 250, ['#f5c542', '#ffffff'], { n: 22, speed: 220 });
        this.banner = over === 0 ? 'Perfect!' : 'Solved!'; this.bannerAt = this.now; this.done = this.now;
      },
      lock() { this.gems = 0; },
      update(dt, t) {
        if (this.done && t - this.done > 1.1) {
          this.round++;
          if (this.round >= level.rounds) { this.done = 0; this.end(true); this.outro = 0.6; return; }
          const f = fresh(); this.lit = f.lit; this.best = f.best; this.sol = f.sol; this.taps = 0; this.hints = 0; this.hint = -1; this.done = 0; this.roundStart = t;
        }
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function scene(c, g, level) {
  const t = g.now, n = g.n, size = g.size(), ox = (W - size * n) / 2, oy = 130;
  c.fillStyle = '#1b2236'; c.fillRect(0, 0, W, H); for (let i = 0; i < 8; i++) poly(c, i % 2 ? '#1f273e' : '#232c46', [[i * 50 - 10, 0], [i * 50 + 30, 0], [i * 50 + 10, H]]);
  words(c, level.name, 180, 36, 22, '#fffaf0', '#1d1b16'); words(c, `Best possible: ${g.best} taps`, 180, 64, 14, 'rgba(255,250,240,.8)', '#1d1b16');
  poly(c, '#10151f', [[ox - 12, oy - 12], [ox + size * n + 12, oy - 12], [ox + size * n + 12, oy + size * n + 12], [ox - 12, oy + size * n + 12]]);
  for (let i = 0; i < n * n; i++) {
    const x = ox + (i % n) * size + size / 2, y = oy + Math.floor(i / n) * size + size / 2, lit = g.lit[i], r = size * 0.4, pulse = clamp(1 - (t - g.flashes[i]) / 0.25, 0, 1);
    poly(c, '#2a3350', [[x - size / 2 + 2, y - size / 2 + 2], [x + size / 2 - 2, y - size / 2 + 2], [x + size / 2 - 2, y + size / 2 - 2], [x - size / 2 + 2, y + size / 2 - 2]]);
    if (lit) { c.globalAlpha = 0.28 + pulse * 0.25; gem(c, '#ffe28a', x, y, r * 1.7, r * 1.7, { sides: 12, depth: 0 }); c.globalAlpha = 1; gem(c, '#f5c542', x, y, r, r, { sides: 9, depth: 0.3 }); gem(c, '#fff6c8', x - r * 0.2, y - r * 0.25, r * 0.5, r * 0.5, { sides: 7, depth: 0.1 }); }
    else { gem(c, '#3a4258', x, y, r, r, { sides: 9, depth: 0.25 }); gem(c, '#4c566f', x - r * 0.2, y - r * 0.25, r * 0.4, r * 0.4, { sides: 7, depth: 0.1 }); }
    if (g.hint === i) { c.lineWidth = 3; c.strokeStyle = '#7ae0a4'; c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 8); c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.stroke(); c.globalAlpha = 1; }
  }
  words(c, `Taps ${g.taps}`, 270, 480, 22, '#fffaf0', '#1d1b16'); poly(c, '#2f6b43', [[20, 456], [170, 456], [170, 500], [20, 500]]); words(c, 'HINT (-100)', 95, 485, 16, '#fffaf0');
  for (let i = 0; i < level.rounds; i++) { c.fillStyle = i < g.round + (g.done ? 1 : 0) ? '#7ae0a4' : i === g.round ? '#ffd45c' : 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(180 + (i - (level.rounds - 1) / 2) * 24, 100, 7, 0, 7); c.fill(); }
  if (g.now - g.bannerAt < 1.0) { c.globalAlpha = clamp(1 - (g.now - g.bannerAt), 0, 1); words(c, g.banner, 180, 400, 36, '#ffd45c', '#1d1b16'); c.globalAlpha = 1; }
}
