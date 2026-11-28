// Bubble Burst: aim and shoot bubbles to match three or more. Cut a cluster loose and everything hanging from it falls.
import { shade, poly, gem, beam, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, GOOD, BAD, GREAT } from '../kit.js';

const R = 20, COLS = 9, ROWH = 34.64, TOP = 52, SHOOT = { x: 180, y: 468 }, DEAD_Y = 430;
const PAL = ['#e8412b', '#f5c542', '#4aa0dc', '#5cbf6a', '#b47ad9', '#f08a3c'];
const cx = (r, c) => (r % 2 ? 40 : 20) + c * 40, cy = r => TOP + r * ROWH, per = r => (r % 2 ? COLS - 1 : COLS);

export default {
  id: 'bubbles', title: 'Bubble Burst', tag: 'Puzzle', color: '#4aa0dc', tapKey: false,
  blurb: 'Shoot, match, pop. Clear the whole field before the ceiling comes down on you.',
  how: 'Aim with your finger or mouse and let go to shoot. Match three or more of a color. Bank shots off the walls.',
  keys: 'Move the mouse to aim and click to shoot. Left and right arrows rotate, space shoots.',
  levels: [
    { name: 'Soap Suds', colors: 3, rows: 5, every: 9, seconds: 120, stars: [900, 1600, 2200] },
    { name: 'Bath Time', colors: 4, rows: 6, every: 8, seconds: 120, stars: [1000, 1800, 2600] },
    { name: 'Pool Party', colors: 4, rows: 7, every: 7, seconds: 120, stars: [1100, 2000, 2800] },
    { name: 'Rainbow Fizz', colors: 5, rows: 7, every: 6, seconds: 130, stars: [1200, 2200, 3200] },
    { name: 'Bubble Storm', colors: 6, rows: 8, every: 6, seconds: 140, stars: [600, 1100, 1700] },
  ],
  make(level, rand) {
    const grid = new Map(), key = (r, c) => r * 20 + c, colorOf = () => Math.floor(rand() * level.colors);
    for (let r = 0; r < level.rows; r++) for (let c = 0; c < per(r); c++) grid.set(key(r, c), { r, c, k: colorOf() });
    const g = base({
      level, grid, key, shot: null, next: colorOf(), cur: colorOf(), angle: -Math.PI / 2, fall: [], pops: [], misses: 0, shots: 0, offset: 0, tilt: 0,
      hud() { return `Bubbles ${this.grid.size}`; },
      aimAt(x, y) { const a = Math.atan2(y - SHOOT.y, x - SHOOT.x); this.angle = clamp(a, -Math.PI + 0.18, -0.18); },
      hover(x, y) { this.aimAt(x, y); }, move(x, y) { this.aimAt(x, y - (this.touch ? 40 : 0)); }, down(x, y) { this.aimAt(x, y - (this.touch ? 40 : 0)); },
      up(x, y) { this.aimAt(x, y - (this.touch ? 40 : 0)); this.fire(); },
      key(code, on) { if (!on) return; if (code === 'Space' || code === 'ArrowUp') this.fire(); },
      fire() { if (this.shot || this.finished || this.fall.length > 8) return; this.shot = { x: SHOOT.x, y: SHOOT.y, vx: Math.cos(this.angle) * 720, vy: Math.sin(this.angle) * 720, k: this.cur }; this.cur = this.next; this.next = colorOf(); this.shots++; this.sfx('whoosh'); },
      // Follow a shot's path, bouncing off the walls, to the cell where it would land.
      trace(angle) {
        let x = SHOOT.x, y = SHOOT.y, vx = Math.cos(angle), vy = Math.sin(angle); const pts = [[x, y]];
        for (let i = 0; i < 900; i++) {
          x += vx * 4; y += vy * 4; if (x < R) { x = R; vx = Math.abs(vx); pts.push([x, y]); } if (x > W - R) { x = W - R; vx = -Math.abs(vx); pts.push([x, y]); }
          if (this.hits(x, y) || y <= TOP - ROWH + R - 2 + this.offset * ROWH) { pts.push([x, y]); return { x, y, pts, cell: this.snap(x, y) }; }
        }
        return { x, y, pts, cell: this.snap(x, y) };
      },
      hits(x, y) { for (const b of this.grid.values()) if (Math.hypot(cx(b.r, b.c) - x, cy(b.r) + this.offset * ROWH - y) < 2 * R - 5) return true; return false; },
      snap(x, y) {
        let best = null, bd = 1e9; const row0 = Math.max(0, Math.round((y - TOP - this.offset * ROWH) / ROWH) - 1);
        for (let r = row0; r <= row0 + 2; r++) for (let c = 0; c < per(r); c++) { if (this.grid.has(key(r, c))) continue; const d = Math.hypot(cx(r, c) - x, cy(r) + this.offset * ROWH - y); if (d < bd) { bd = d; best = { r, c }; } }
        return best;
      },
      neighbors(r, c) { const o = r % 2 ? 0 : -1, out = [[r, c - 1], [r, c + 1], [r - 1, c + o], [r - 1, c + o + 1], [r + 1, c + o], [r + 1, c + o + 1]]; return out.filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < per(rr)); },
      cluster(r, c, k) { const seen = new Set([key(r, c)]), stack = [[r, c]], out = []; while (stack.length) { const [rr, cc] = stack.pop(); out.push([rr, cc]); for (const [nr, nc] of this.neighbors(rr, cc)) { const b = this.grid.get(key(nr, nc)); if (b && b.k === k && !seen.has(key(nr, nc))) { seen.add(key(nr, nc)); stack.push([nr, nc]); } } } return out; },
      lock() { this.gems = 0; },
      land(cell, k, t) {
        if (!cell) return;
        this.grid.set(key(cell.r, cell.c), { r: cell.r, c: cell.c, k });
        const group = this.cluster(cell.r, cell.c, k);
        if (group.length >= 3) {
          this.misses = 0;
          for (const [r, c] of group) { this.grid.delete(key(r, c)); this.pops.push({ x: cx(r, c), y: cy(r) + this.offset * ROWH, k, t }); }
          this.score += group.length * 10 + (group.length - 3) * 10; this.sfx('pop');
          // Anything no longer joined to the ceiling falls.
          const keep = new Set(), stack = [...this.grid.values()].filter(b => b.r === 0).map(b => [b.r, b.c]);
          for (const [r, c] of stack) keep.add(key(r, c));
          while (stack.length) { const [r, c] = stack.pop(); for (const [nr, nc] of this.neighbors(r, c)) if (this.grid.has(key(nr, nc)) && !keep.has(key(nr, nc))) { keep.add(key(nr, nc)); stack.push([nr, nc]); } }
          let dropped = 0; for (const [kk, b] of [...this.grid]) if (!keep.has(kk)) { this.grid.delete(kk); this.fall.push({ x: cx(b.r, b.c), y: cy(b.r) + this.offset * ROWH, vy: -60, k: b.k, vx: (rand() - 0.5) * 80 }); dropped++; }
          if (dropped) { this.score += dropped * 25; this.say(`Drop! +${dropped * 25}`, GREAT); this.sfx('win'); } else this.say(group.length > 3 ? `${group.length} pop!` : 'Pop!', GOOD);
        } else { this.misses++; this.sfx('thud'); }
        if (this.misses >= level.every) { this.misses = 0; this.addRow(); }
        if (!this.grid.size && !this.finished) { const bonus = 400 + Math.max(0, 40 - this.shots) * 10; this.gain(bonus, `Cleared! +${bonus}`, GREAT); this.sfx('win'); this.end(true); this.outro = 1.5; }
        for (const b of this.grid.values()) if (cy(b.r) + this.offset * ROWH > DEAD_Y && !this.finished) { this.say('Too low!', BAD); this.sfx('lose'); this.end(false); this.outro = 1.0; }
      },
      addRow() {
        const moved = new Map(); for (const b of this.grid.values()) moved.set(key(b.r + 1, b.c + (b.r % 2 ? 0 : 0)), { ...b, r: b.r + 1 });
        // New top row. Odd/even shape flips as rows shift, so keep columns as they are and fill row 0.
        const next = new Map();
        for (const b of this.grid.values()) { const nr = b.r + 1; let nc = b.c; if (nr % 2 === 0 && b.r % 2 === 1) nc = b.c + 1; else if (nr % 2 === 1 && b.r % 2 === 0) nc = b.c; if (nc < per(nr)) next.set(key(nr, nc), { r: nr, c: nc, k: b.k }); }
        for (let c = 0; c < per(0); c++) next.set(key(0, c), { r: 0, c, k: colorOf() });
        this.grid.clear(); for (const [k, b] of next) this.grid.set(k, b); this.fx.shake(this.now, 3); this.sfx('thud'); this.say('New row!', BAD); void moved;
      },
      update(dt, t) {
        const k = this.keys; if (k.has('ArrowLeft')) this.angle = clamp(this.angle - 1.6 * dt, -Math.PI + 0.18, -0.18); if (k.has('ArrowRight')) this.angle = clamp(this.angle + 1.6 * dt, -Math.PI + 0.18, -0.18);
        const s = this.shot;
        if (s) {
          s.x += s.vx * dt; s.y += s.vy * dt;
          if (s.x < R) { s.x = R; s.vx = Math.abs(s.vx); this.sfx('click'); } if (s.x > W - R) { s.x = W - R; s.vx = -Math.abs(s.vx); this.sfx('click'); }
          if (this.hits(s.x, s.y) || s.y <= TOP + this.offset * ROWH + 2) { const cell = this.snap(s.x, s.y); this.shot = null; this.land(cell ?? { r: 0, c: 0 }, s.k, t); }
        }
        for (const f of this.fall) { f.vy += 1500 * dt; f.y += f.vy * dt; f.x += f.vx * dt; } this.fall = this.fall.filter(f => f.y < H + 30);
        this.pops = this.pops.filter(p => t - p.t < 0.3);
      },
      draw(c) { scene(c, this, level); },
    });
    return g;
  },
};

function bubble(c, x, y, k, r = R - 1) { const col = PAL[k]; gem(c, shade(col, -0.12), x, y, r, r, { sides: 12, depth: 0.3 }); gem(c, col, x - 1, y - 1, r * 0.78, r * 0.78, { sides: 10, depth: 0.25 }); gem(c, '#ffffff', x - r * 0.38, y - r * 0.4, r * 0.22, r * 0.18, { sides: 6, depth: 0 }); }

function scene(c, g, level) {
  const t = g.now;
  c.fillStyle = '#1d2d52'; c.fillRect(0, 0, W, H); for (let i = 0; i < 8; i++) poly(c, i % 2 ? '#213158' : '#26375f', [[i * 50 - 10, 0], [i * 50 + 30, 0], [i * 50 + 10, H]]);
  poly(c, '#12182a', [[0, 0], [W, 0], [W, TOP - 22 + g.offset * ROWH], [0, TOP - 22 + g.offset * ROWH]]);
  c.setLineDash([8, 8]); c.strokeStyle = 'rgba(232,65,43,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, DEAD_Y + 8); c.lineTo(W, DEAD_Y + 8); c.stroke(); c.setLineDash([]);
  for (const b of g.grid.values()) bubble(c, cx(b.r, b.c), cy(b.r) + g.offset * ROWH, b.k);
  for (const f of g.fall) bubble(c, f.x, f.y, f.k);
  for (const p of g.pops) { const u = (t - p.t) / 0.3; c.globalAlpha = 1 - u; gem(c, PAL[p.k], p.x, p.y, R * (1 + u * 0.6), R * (1 + u * 0.6), { sides: 10, depth: 0.1 }); c.globalAlpha = 1; }
  // Aiming guide with wall bounces.
  if (!g.shot) { const tr = g.trace(g.angle); c.setLineDash([5, 7]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); tr.pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.setLineDash([]); if (tr.cell) { c.globalAlpha = 0.35; bubble(c, cx(tr.cell.r, tr.cell.c), cy(tr.cell.r) + g.offset * ROWH, g.cur); c.globalAlpha = 1; } }
  if (g.shot) bubble(c, g.shot.x, g.shot.y, g.shot.k);
  // The shooter.
  const a = g.angle; poly(c, '#3a4256', [[SHOOT.x - 26, 504], [SHOOT.x + 26, 504], [SHOOT.x + 18, 482], [SHOOT.x - 18, 482]]);
  c.save(); c.translate(SHOOT.x, SHOOT.y); c.rotate(a + Math.PI / 2); poly(c, '#cfd5df', [[-7, 0], [7, 0], [5, -34], [-5, -34]]); poly(c, '#e8ecf4', [[-7, 0], [0, 0], [0, -34], [-5, -34]]); c.restore();
  if (!g.shot) bubble(c, SHOOT.x, SHOOT.y, g.cur); bubble(c, SHOOT.x - 80, 492, g.next, 13); words(c, 'NEXT', SHOOT.x - 80, 468, 11, '#fffaf0');
  words(c, `${level.name}`, 180, 28, 16, '#fffaf0', '#1d1b16'); const left = level.every - g.misses; words(c, `New row in ${left}`, 290, 494, 12, left <= 2 ? '#ff8a7a' : '#fffaf0');
  if (t < 6) words(c, 'Aim and let go to shoot', 180, 410, 15, '#fffaf0', '#1d1b16');
}
