// Claw Grab: line up the claw over a prize, drop it, and carry the prize to the chute. Grip is never perfect.
import { shade, poly, gem, beam, shadow, words, star as starPoly } from '../lowpoly.js';
import { W, H, base, clamp, lerp, GOOD, BAD, GREAT } from '../kit.js';
import { halves } from '../halves.js';

const RAIL = 70, CHUTE_X = 54, FLOOR = 438, LEFT = 22, RIGHT = 338;
const KINDS = [
  { name: 'duck', c: '#f5d442', r: 15, v: 10, grip: 0.95 }, { name: 'bear', c: '#c98d66', r: 19, v: 25, grip: 0.8 },
  { name: 'frog', c: '#4fc46a', r: 17, v: 20, grip: 0.85 }, { name: 'star', c: '#ffd45c', r: 17, v: 100, grip: 0.62, rare: true }, { name: 'whale', c: '#5aa0ea', r: 23, v: 50, grip: 0.7 },
];

export default {
  id: 'claw', title: 'Claw Grab', tag: 'Skill', color: '#b47ad9', tapKey: false,
  blurb: 'A claw machine with plush prizes. Big ones are tricky and the golden stars are worth the most.',
  how: 'Hold the left or right half of the screen to slide the claw. Tap both halves together (or double tap) to drop it. Bring the prize to the chute on the left.',
  keys: 'Left and right arrows to move, space or down arrow to drop. With a mouse, double-click to drop.',
  levels: [
    { name: 'Corner Store', drops: 7, grip: 1.0, sway: 0, prizes: 18, seconds: 80, stars: [60, 120, 190] },
    { name: 'Arcade Alley', drops: 7, grip: 0.92, sway: 0, prizes: 20, seconds: 80, stars: [70, 130, 200] },
    { name: 'Boardwalk', drops: 7, grip: 0.84, sway: 8, prizes: 22, seconds: 80, stars: [70, 140, 210] },
    { name: 'Midnight Machine', drops: 6, grip: 0.76, sway: 14, prizes: 22, seconds: 80, stars: [70, 140, 210] },
    { name: 'Jackpot', drops: 6, grip: 0.68, sway: 20, prizes: 24, seconds: 80, stars: [70, 140, 220] },
  ],
  make(level, rand) {
    const prizes = [];
    for (let i = 0, tries = 0; i < level.prizes && tries < 400; tries++) {
      const kind = KINDS[Math.floor(rand() * (rand() < 0.14 ? KINDS.length : 3))], x = LEFT + 70 + kind.r + rand() * (RIGHT - LEFT - 80 - kind.r * 2), y = FLOOR - kind.r - rand() * 70;
      if (prizes.some(p => Math.hypot(p.x - x, p.y - y) < (p.k.r + kind.r) * 0.62)) continue;
      prizes.push({ x, y, k: kind, got: false, rot: (rand() - 0.5) * 0.5 }); i++;
    }
    return base({
      level, prizes, sides: new Map(), lastTap: -9, cx: 200, tx: 200, cy: RAIL, state: 'idle', stateAt: 0, open: 1, held: null, dropsLeft: level.drops, gripT: 0, slip: 0, drop: 0, sway: 0, winnings: [],
      hud() { return `Drops ${this.dropsLeft}`; },
      down(x, y, id) {
        this.sides.set(id, x < W / 2 ? -1 : 1);
        const both = [...this.sides.values()];
        if (both.includes(-1) && both.includes(1)) this.dropClaw();
        else if (this.now - this.lastTap < 0.32) this.dropClaw();
        this.lastTap = this.now;
      },
      move(x, y, id) { if (this.sides.has(id)) this.sides.set(id, x < W / 2 ? -1 : 1); },
      up(x, y, from, id) { this.sides.delete(id); },
      key(code, on) { if (on && (code === 'Space' || code === 'ArrowDown')) this.dropClaw(); },
      dropClaw() { if (this.state !== 'idle' || this.dropsLeft <= 0) return; this.dropsLeft--; this.state = 'down'; this.stateAt = this.now; this.sfx('whoosh'); },
      surface(x) { let top = FLOOR; for (const p of this.prizes) if (!p.got && Math.abs(p.x - x) < p.k.r + 6) top = Math.min(top, p.y - p.k.r * 0.85); return top; },
      lock() { this.gems = 0; },
      update(dt, t) {
        const k = this.keys, dir = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
        const sd = [...this.sides.values()], tdir = (sd.includes(1) ? 1 : 0) - (sd.includes(-1) ? 1 : 0);
        if (this.state === 'idle') { if (dir || tdir) this.tx = clamp(this.cx + (dir || tdir) * 60, LEFT + 30, RIGHT - 30); const d = this.tx - this.cx; this.cx += Math.sign(d) * Math.min(Math.abs(d), 170 * dt); this.cy = RAIL; if (this.dropsLeft <= 0 && !this.held && !this.finished) { this.end(true); this.outro = 1.2; } }
        this.sway = level.sway * Math.sin(t * 2.2);
        if (this.state === 'down') { const lim = this.surface(this.cx) - 6; this.cy += 210 * dt; this.open = 1; if (this.cy >= Math.min(lim, FLOOR - 8)) { this.cy = Math.min(lim, FLOOR - 8); this.state = 'close'; this.stateAt = t; this.sfx('click'); } }
        else if (this.state === 'close') {
          this.open = Math.max(0, 1 - (t - this.stateAt) / 0.4);
          if (t - this.stateAt > 0.45) {
            let best = null, bd = 1e9; for (const p of this.prizes) { if (p.got) continue; const d = Math.hypot(p.x - this.cx, p.y - (this.cy + 14)); if (d < p.k.r + 16 && d < bd) { bd = d; best = p; } }
            this.held = best; this.state = 'up'; this.stateAt = t; this.gripT = 0; if (best) { this.say('Got one!', GOOD); this.sfx('coin'); } else this.sfx('buzz');
          }
        }
        else if (this.state === 'up') {
          this.cy -= 210 * dt;
          if (this.held) { this.gripT += dt; const p = this.held; p.x = this.cx + this.sway * (RAIL > 0 ? (this.cy - RAIL) / 300 : 0); p.y = this.cy + 22; if (this.gripT > 0.25 && rand() < (1 - p.k.grip * level.grip) * dt * 1.1 * (p.k.r > 20 ? 1.4 : 1)) { this.slipPrize(); } }
          if (this.cy <= RAIL) { this.cy = RAIL; this.state = 'carry'; this.stateAt = t; }
        }
        else if (this.state === 'carry') {
          const d = CHUTE_X - this.cx; this.cx += Math.sign(d) * Math.min(Math.abs(d), 190 * dt);
          if (this.held) { const p = this.held; p.x = this.cx; p.y = this.cy + 22; if (this.gripT += dt, rand() < (1 - p.k.grip * level.grip) * dt * 0.6) this.slipPrize(); }
          if (Math.abs(d) < 1) { this.state = 'release'; this.stateAt = t; }
        }
        else if (this.state === 'release') {
          this.open = Math.min(1, (t - this.stateAt) / 0.3);
          if (this.held && t - this.stateAt > 0.1) { const p = this.held; p.y += 260 * dt * 2; p.x = this.cx; if (p.y > FLOOR + 10) { p.got = true; this.winnings.push(p.k.name); this.gain(p.k.v, `${p.k.name === 'star' ? 'Golden star! ' : ''}+${p.k.v}`, p.k.rare ? GREAT : GOOD); this.sfx(p.k.rare ? 'win' : 'ding'); this.fx.burst(t, CHUTE_X, FLOOR - 20, [p.k.c, '#ffffff'], { n: 12, speed: 160 }); this.held = null; } }
          if (!this.held && t - this.stateAt > 0.5) { this.state = 'idle'; this.cy = RAIL; }
        }
        for (const p of this.prizes) if (!p.got && p !== this.held && p.y < FLOOR - p.k.r - 1 && !this.supported(p)) p.y = Math.min(FLOOR - p.k.r, p.y + 220 * dt);
      },
      supported(p) { return this.prizes.some(o => o !== p && !o.got && Math.abs(o.x - p.x) < (o.k.r + p.k.r) * 0.7 && o.y > p.y && o.y - p.y < (o.k.r + p.k.r) * 0.9); },
      slipPrize() { const p = this.held; this.held = null; this.say('It slipped!', BAD); this.sfx('thud'); p.fall = true; },
      draw(c) { scene(c, this, level); },
    });
  },
};

function plush(c, p, t) {
  const k = p.k, { x, y } = p; c.save(); c.translate(x, y); c.rotate(p.rot);
  gem(c, shade(k.c, -0.1), 0, 4, k.r, k.r * 0.9, { sides: 9, depth: 0.28 });
  if (k.name === 'duck') { poly(c, '#f08a3c', [[k.r * 0.5, -2], [k.r * 1.05, 0], [k.r * 0.5, 3]]); }
  if (k.name === 'bear') { gem(c, shade(k.c, -0.15), -k.r * 0.6, -k.r * 0.7, 6, 6, { sides: 7, depth: 0.2 }); gem(c, shade(k.c, -0.15), k.r * 0.6, -k.r * 0.7, 6, 6, { sides: 7, depth: 0.2 }); gem(c, '#f2d8b8', 0, 4, k.r * 0.5, k.r * 0.4, { sides: 7, depth: 0.1 }); }
  if (k.name === 'frog') { gem(c, k.c, -k.r * 0.5, -k.r * 0.7, 6, 6, { sides: 7, depth: 0.2 }); gem(c, k.c, k.r * 0.5, -k.r * 0.7, 6, 6, { sides: 7, depth: 0.2 }); }
  if (k.name === 'whale') { poly(c, shade(k.c, -0.2), [[-k.r, 0], [-k.r * 1.5, -10], [-k.r * 1.3, 6]]); gem(c, '#cfe8ff', 2, 8, k.r * 0.6, k.r * 0.35, { sides: 7, depth: 0.1 }); }
  if (k.name === 'star') starPoly(c, '#fff2b0', 0, 2, k.r * 0.7, t * 2);
  else { gem(c, '#1d2433', -k.r * 0.32, -1, 2, 2.2, { sides: 6, depth: 0 }); gem(c, '#1d2433', k.r * 0.32, -1, 2, 2.2, { sides: 6, depth: 0 }); }
  c.restore();
}

function scene(c, g, level) {
  const t = g.now;
  c.fillStyle = '#2a1f4a'; c.fillRect(0, 0, W, H); for (let i = 0; i < 7; i++) poly(c, i % 2 ? '#32265a' : '#3a2c66', [[i * 60 - 20, 0], [i * 60 + 30, 0], [i * 60, H]]);
  poly(c, '#1d1630', [[LEFT - 8, 40], [RIGHT + 8, 40], [RIGHT + 8, FLOOR + 18], [LEFT - 8, FLOOR + 18]]);
  poly(c, '#5a4a9a', [[LEFT, 48], [RIGHT, 48], [RIGHT, FLOOR + 10], [LEFT, FLOOR + 10]]);
  poly(c, '#8a70d0', [[LEFT, FLOOR], [RIGHT, FLOOR], [RIGHT, FLOOR + 10], [LEFT, FLOOR + 10]]);
  poly(c, '#1d1630', [[LEFT, FLOOR - 70], [CHUTE_X + 30, FLOOR - 70], [CHUTE_X + 30, FLOOR + 10], [LEFT, FLOOR + 10]]); words(c, 'CHUTE', CHUTE_X, FLOOR - 76, 12, '#ffd45c');
  beam(c, '#cfd5df', LEFT, RAIL - 8, RIGHT, RAIL - 8, 8, 8);
  for (const p of g.prizes) if (!p.got && p !== g.held) plush(c, p, t);
  // Claw on its cable.
  const sway = g.sway * (g.cy - RAIL) / 200, x = g.cx + sway, y = g.cy, o = g.open;
  beam(c, '#9aa3b2', g.cx, RAIL - 8, x, y, 4, 3); gem(c, '#e0a526', g.cx, RAIL - 8, 14, 9, { sides: 8, depth: 0.2 });
  gem(c, '#d5dae3', x, y, 11, 9, { sides: 7, depth: 0.25 });
  for (const s of [-1, 1]) { const ax = x + s * 9, bx = x + s * (10 + o * 16), by = y + 24; beam(c, '#cfd5df', ax, y + 4, bx, by - 6, 5, 4); beam(c, '#e8ecf4', bx, by - 6, bx - s * (7 - o * 6), by + 12, 4, 2.5); }
  if (g.held) plush(c, g.held, t);
  // Drop button.
  const sd = [...g.sides.values()]; halves(c, g.now, 'HOLD: LEFT', 'HOLD: RIGHT', sd.includes(-1), sd.includes(1), 'Both halves together, or double tap: DROP');
  words(c, `Prizes ${g.winnings.length}`, 300, 34, 14, '#fffaf0', '#1d1b16');
}
