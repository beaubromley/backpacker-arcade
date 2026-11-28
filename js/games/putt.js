// Putt Party: nine mini golf holes. Pull back and let go. Sand slows you, water costs a stroke, windmills never wait.
import { shade, poly, gem, beam, block, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, dist, GOOD, BAD, GREAT } from '../kit.js';

const BR = 7, CUP = 11, BORDER = 14, MAXV = 720;
const holes = [
  { name: 'Straight Shot', par: 2, tee: [180, 462], cup: [180, 84] },
  { name: 'Dogleg', par: 3, tee: [80, 462], cup: [90, 90], walls: [[14, 250, 226, 24]] },
  { name: 'Zigzag', par: 3, tee: [60, 462], cup: [300, 80], walls: [[14, 360, 240, 20], [106, 220, 240, 20]] },
  { name: 'Sandy Trap', par: 3, tee: [180, 462], cup: [180, 80], sand: [[80, 220, 200, 100]], bump: [[180, 150, 18]] },
  { name: 'Water Hazard', par: 3, tee: [180, 462], cup: [180, 80], water: [[14, 240, 150, 70], [210, 240, 136, 70]] },
  { name: 'Pinball', par: 3, tee: [180, 470], cup: [180, 70], bump: [[110, 330, 20], [250, 330, 20], [180, 250, 22], [90, 170, 18], [270, 170, 18]] },
  { name: 'Windmill', par: 3, tee: [180, 470], cup: [180, 70], walls: [[14, 140, 110, 240], [236, 140, 110, 240]], mill: [{ x: 180, y: 260, len: 78, w: 1.7 }] },
  { name: 'Island Hopper', par: 4, tee: [60, 462], cup: [300, 70], water: [[14, 350, 200, 70], [150, 200, 196, 70]], sand: [[30, 285, 110, 50]] },
  { name: 'Grand Finale', par: 4, tee: [180, 470], cup: [270, 70], walls: [[14, 300, 190, 22], [156, 170, 190, 22]], sand: [[250, 330, 80, 120]], bump: [[100, 220, 16]], mill: [{ x: 250, y: 120, len: 60, w: -2 }], water: [[14, 80, 100, 60]] },
];
const WALLS = [[0, 0, W, BORDER], [0, H - BORDER, W, BORDER], [0, 0, BORDER, H], [W - BORDER, 0, BORDER, H]];

// Push a ball out of a rectangle and bounce it.
function rectBounce(b, x, y, w, h, e = 0.78) {
  const cx = clamp(b.x, x, x + w), cy = clamp(b.y, y, y + h);
  let dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
  if (d >= BR) return false;
  if (d < 0.001) { const l = b.x - x, r = x + w - b.x, t = b.y - y, bt = y + h - b.y, m = Math.min(l, r, t, bt); dx = m === l ? -1 : m === r ? 1 : 0; dy = m === t ? -1 : m === bt ? 1 : 0; if (!dx && !dy) dy = -1; d = 0; }
  else { dx /= d; dy /= d; }
  b.x = cx + dx * BR + (d === 0 ? dx * BR : 0); b.y = cy + dy * BR + (d === 0 ? dy * BR : 0);
  const vn = b.vx * dx + b.vy * dy;
  if (vn < 0) { b.vx -= (1 + e) * vn * dx; b.vy -= (1 + e) * vn * dy; }
  return true;
}
const inside = (b, [x, y, w, h]) => b.x > x && b.x < x + w && b.y > y && b.y < y + h;

export default {
  id: 'putt', title: 'Putt Party', tag: 'Sports', color: '#2f6b43', deep: true, tapKey: false,
  blurb: 'Nine holes of mini golf with sand, water, bumpers and windmills. Fewer strokes, more stars.',
  how: 'Drag back from anywhere and let go to putt. The farther you drag, the harder you hit.',
  keys: 'Mouse or touch. Drag away from the way you want the ball to go.',
  levels: holes.map((h, i) => ({ name: `Hole ${i + 1}: ${h.name}`, hole: h, seconds: 150, stars: [200, 300, 500] })),
  make(level) {
    const h = level.hole;
    return base({
      level, ball: { x: h.tee[0], y: h.tee[1], vx: 0, vy: 0 }, last: { x: h.tee[0], y: h.tee[1] }, strokes: 0, drag: null, sunk: 0, moving: false, splash: 0, angle: [0, 0].map(() => 0), pending: 0,
      hud() { return `Par ${h.par}  Stroke ${Math.min(this.strokes + (this.moving ? 0 : 1), 8)}`; },
      down(x, y) { if (!this.moving && !this.sunk) this.drag = { x, y, cx: x, cy: y }; },
      move(x, y) { if (this.drag) { this.drag.cx = x; this.drag.cy = y; } },
      up(x, y) {
        const d = this.drag; this.drag = null;
        if (!d || this.moving || this.sunk) return;
        const dx = d.x - x, dy = d.y - y, len = Math.hypot(dx, dy);
        if (len < 10) return;
        const power = clamp(len / 130, 0.08, 1), sp = power * MAXV;
        this.ball.vx = dx / len * sp; this.ball.vy = dy / len * sp; this.last = { x: this.ball.x, y: this.ball.y };
        this.strokes++; this.moving = true; this.sfx('kick');
      },
      key() {},
      calc() { return Math.max(0, 100 * (h.par + 4 - this.strokes)) + (this.strokes <= h.par ? 100 : 0); },
      update(dt, t) {
        const b = this.ball;
        if (this.sunk) { this.sunk += dt; if (this.sunk > 0.7 && !this.finished) { this.score = this.calc(); this.say(this.strokes === 1 ? 'Hole in one!' : this.strokes < h.par ? 'Birdie!' : this.strokes === h.par ? 'Par!' : 'In the hole', GREAT); this.end(true); this.outro = 1.0; } return; }
        if (!this.moving) return;
        // Bars on windmills turn.
        const mills = (h.mill ?? []).map(m => { const a = t * m.w; return { m, ax: m.x + Math.cos(a) * m.len, ay: m.y + Math.sin(a) * m.len, bx: m.x - Math.cos(a) * m.len, by: m.y - Math.sin(a) * m.len }; });
        let sand = false;
        for (const s of h.sand ?? []) if (inside(b, s)) sand = true;
        const speed = Math.hypot(b.vx, b.vy), fr = sand ? 5.2 : 1.1;
        if (speed > 0) { const ns = Math.max(0, speed - (sand ? 30 : 70) * dt - speed * fr * dt) / speed; b.vx *= ns; b.vy *= ns; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        let hit = false;
        for (const w of [...WALLS, ...(h.walls ?? [])]) if (rectBounce(b, ...w)) hit = true;
        for (const [bx, by, r] of h.bump ?? []) { const dx = b.x - bx, dy = b.y - by, d = Math.hypot(dx, dy); if (d < r + BR) { const nx = dx / d, ny = dy / d; b.x = bx + nx * (r + BR); b.y = by + ny * (r + BR); const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; const sp = Math.hypot(b.vx, b.vy); const k = Math.max(1, 260 / sp); b.vx *= k * 1.05; b.vy *= k * 1.05; this.sfx('boing'); this.fx.burst(t, bx, by, ['#ffffff', '#e8604c'], { n: 5, speed: 90 }); } } }
        for (const ml of mills) { const vx = ml.bx - ml.ax, vy = ml.by - ml.ay, L2 = vx * vx + vy * vy, u = clamp(((b.x - ml.ax) * vx + (b.y - ml.ay) * vy) / L2, 0, 1), px = ml.ax + vx * u, py = ml.ay + vy * u, dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy); if (d < BR + 4 && d > 0.01) { const nx = dx / d, ny = dy / d; b.x = px + nx * (BR + 4); b.y = py + ny * (BR + 4); const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; } b.vx += -ml.m.w * (py - ml.m.y) * 0.6 * 0; b.vy += 0; hit = true; } }
        if (hit && speed > 60 && t - this.splash > 0.08) { this.splash = t; this.sfx('click'); }
        for (const wtr of h.water ?? []) if (inside(b, wtr)) { this.say('Splash! +1 stroke', BAD); this.sfx('thud'); this.fx.burst(t, b.x, b.y, ['#7fd0ff', '#ffffff'], { n: 12, speed: 140 }); this.strokes++; b.x = this.last.x; b.y = this.last.y; b.vx = b.vy = 0; this.moving = false; return this.check(); }
        const cd = dist(b.x, b.y, h.cup[0], h.cup[1]), sp = Math.hypot(b.vx, b.vy);
        if (cd < CUP - 2 && sp < 420) { this.sunk = 0.001; b.x = h.cup[0]; b.y = h.cup[1]; b.vx = b.vy = 0; this.sfx('win'); this.fx.burst(t, h.cup[0], h.cup[1], ['#ffffff', '#f5c542'], { n: 16, speed: 180 }); return; }
        if (sp < 9) { b.vx = b.vy = 0; this.moving = false; this.check(); }
      },
      check() { if (this.strokes >= 8) { this.score = 0; this.say('Pick up the ball', BAD); this.end(false); this.outro = 0.8; } },
      draw(c) { scene(c, this, h); },
    });
  },
};

function scene(c, g, h) {
  const t = g.now;
  c.fillStyle = '#2f7a4a'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 12; i++) poly(c, i % 2 ? '#2c7646' : '#33814f', [[0, i * 44], [W, i * 44], [W, i * 44 + 44], [0, i * 44 + 44]]);
  for (const s of h.sand ?? []) { poly(c, '#e8d29a', [[s[0], s[1]], [s[0] + s[2], s[1]], [s[0] + s[2], s[1] + s[3]], [s[0], s[1] + s[3]]]); for (let i = 0; i < 14; i++) poly(c, '#d6bc7c', [[s[0] + (i * 37) % s[2], s[1] + (i * 53) % s[3]], [s[0] + (i * 37) % s[2] + 6, s[1] + (i * 53) % s[3] - 3], [s[0] + (i * 37) % s[2] + 10, s[1] + (i * 53) % s[3] + 2]]); }
  for (const w of h.water ?? []) { poly(c, '#3f8fcf', [[w[0], w[1]], [w[0] + w[2], w[1]], [w[0] + w[2], w[1] + w[3]], [w[0], w[1] + w[3]]]); for (let i = 0; i < 6; i++) { const x = w[0] + ((i * 41 + t * 20) % w[2]), y = w[1] + 10 + (i * 23) % (w[3] - 14); poly(c, '#8fd0f2', [[x, y], [x + 14, y - 3], [x + 24, y]]); } }
  // The cup and its flag.
  const [cx, cy] = h.cup; gem(c, '#14201a', cx, cy, CUP, CUP * 0.8, { sides: 12, depth: 0.1 }); beam(c, '#e8e8ee', cx + 2, cy, cx + 2, cy - 44, 3, 2); poly(c, '#e8412b', [[cx + 3, cy - 44], [cx + 24, cy - 37], [cx + 3, cy - 30]]);
  for (const [x, y, w, hh] of h.walls ?? []) block(c, '#8f6a45', x, y, w, hh, 7);
  for (const [x, y, w, hh] of WALLS) block(c, '#6a4a2e', x, y, w, hh, 0);
  for (const [bx, by, r] of h.bump ?? []) { gem(c, '#c8412b', bx, by, r + 3, r + 3, { sides: 10, depth: 0.3 }); gem(c, '#f4f2ea', bx, by, r * 0.55, r * 0.55, { sides: 8, depth: 0.1 }); }
  for (const m of h.mill ?? []) { const a = t * m.w, ax = m.x + Math.cos(a) * m.len, ay = m.y + Math.sin(a) * m.len, bx = m.x - Math.cos(a) * m.len, by = m.y - Math.sin(a) * m.len; beam(c, '#e0a526', ax, ay, bx, by, 9, 9); beam(c, '#f5c542', ax, ay, m.x, m.y, 6, 6); gem(c, '#8a2f2a', m.x, m.y, 12, 12, { sides: 8, depth: 0.3 }); }
  const b = g.ball, s = g.sunk ? Math.max(0, 1 - g.sunk * 1.6) : 1;
  shadow(c, b.x + 2, b.y + 3, 7 * s, 3 * s, 0.3); gem(c, '#fffaf0', b.x, b.y, BR * s, BR * s, { sides: 10, depth: 0.3 });
  if (g.drag && !g.moving) {
    const d = g.drag, dx = d.x - d.cx, dy = d.y - d.cy, len = Math.hypot(dx, dy), p = clamp(len / 130, 0, 1);
    if (len > 8) { const nx = dx / len, ny = dy / len; c.setLineDash([6, 5]); c.lineWidth = 3; c.strokeStyle = `rgb(${Math.round(255 * p)},${Math.round(255 - 140 * p)},90)`; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x + nx * (30 + p * 120), b.y + ny * (30 + p * 120)); c.stroke(); c.setLineDash([]); poly(c, '#ffffff', [[b.x + nx * (36 + p * 120), b.y + ny * (36 + p * 120)], [b.x + nx * (22 + p * 120) - ny * 7, b.y + ny * (22 + p * 120) + nx * 7], [b.x + nx * (22 + p * 120) + ny * 7, b.y + ny * (22 + p * 120) - nx * 7]]); c.fillStyle = 'rgba(29,27,22,.6)'; c.fillRect(20, H - 34, 100, 8); c.fillStyle = `rgb(${Math.round(255 * p)},${Math.round(230 - 140 * p)},90)`; c.fillRect(20, H - 34, 100 * p, 8); }
  }
  if (t < 6 && !g.strokes) words(c, 'Drag back, then let go', 180, 296, 18, '#fffaf0', '#1d1b16');
  words(c, h.name, 180, 40, 16, 'rgba(255,250,240,.85)', '#1d1b16');
}
