// Lily Leap: hop a frog across traffic and a river to the lily pads. Tap the sides to hop sideways, the middle to hop up.
import { shade, poly, gem, beam, limb, shadow, words } from '../lowpoly.js';
import { W, H, base, clamp, wrap, GOOD, BAD, GREAT } from '../kit.js';

const CELL = 40, ROWS = 12, COLS = 9, HOME_ROW = 0, RIVER = [1, 2, 3, 4], ROAD = [6, 7, 8, 9, 10];
let PADS = [], START = 4 * CELL + CELL / 2;
// The frog starts in the middle; the four pads sit on the frog's hopping grid, spread out as far as the board is wide.
const layout = () => { START = Math.round((W / 2 - CELL / 2) / CELL) * CELL + CELL / 2; const s = 2 * Math.max(1, Math.floor(W / 360)); PADS = [-1.5, -0.5, 0.5, 1.5].map(v => START + v * s * CELL); };
const rowY = r => r * CELL;

export default {
  id: 'lily', title: 'Lily Leap', tag: 'Action', color: '#3fae5a', wide: true, tapKey: false,
  blurb: 'Dodge the traffic, ride the logs, and fill every lily pad before time runs out.',
  how: 'Tap the left or right side to hop sideways, the middle to hop forward, the bottom to hop back. Swipes work too.',
  keys: 'Arrow keys or WASD to hop.',
  levels: [
    { name: 'Quiet Pond', speed: 1, cars: 0.5, logs: 1, lives: 4, seconds: 90, stars: [500, 900, 1300] },
    { name: 'Busy Road', speed: 1.2, cars: 0.8, logs: 0.95, lives: 3, seconds: 90, stars: [600, 1000, 1400] },
    { name: 'Rush Hour', speed: 1.45, cars: 1.0, logs: 0.85, lives: 3, seconds: 90, stars: [700, 1100, 1500] },
    { name: 'Rapid River', speed: 1.7, cars: 1.0, logs: 0.75, lives: 3, seconds: 90, stars: [700, 1100, 1500] },
    { name: 'Frog Frenzy', speed: 2.0, cars: 1.15, logs: 0.7, lives: 3, seconds: 90, stars: [700, 1100, 1500] },
  ],
  make(level, rand) {
    layout();
    const wideK = W / 360, lanes = {};
    for (const r of ROAD) { const dir = r % 2 ? 1 : -1, speed = (38 + (r * 17) % 30) * level.speed, n = Math.round((2 + level.cars * 1.4) * wideK), trucks = r === 7 || r === 9, w = trucks ? 74 : 38; lanes[r] = { dir, speed, items: Array.from({ length: n }, (_, i) => ({ x: (i + rand() * 0.5) * (W + 60) / n, w, color: ['#e8604c', '#f5c542', '#5aa0ea', '#7ac27a', '#b47ad9'][Math.floor(rand() * 5)] })) }; }
    for (const r of RIVER) { const dir = r % 2 ? -1 : 1, speed = (30 + r * 11) * level.speed, turtles = r % 2 === 0, n = Math.round(3 * wideK); lanes[r] = { dir, speed, turtles, items: Array.from({ length: n }, (_, i) => ({ x: (i + rand() * 0.4) * (W + 80) / n, w: Math.round((turtles ? 120 : 92 + (r % 3) * 16) * Math.min(1, level.logs + 0.15)), ph: rand() * 6 })) }; }
    const gap = level.logs;
    return base({
      level, lanes, col: 4, x: START, row: 11, hop: null, lives: level.lives, home: PADS.map(() => false), best: 11, dead: 0, carry: 0, drawFrog: 0, startAt: 0, stuck: 0, ptr: null, gap,
      hud() { return `Pads ${this.home.filter(Boolean).length}/${PADS.length}  Lives ${this.lives}`; },
      move() {}, down(x, y) { this.ptr = { x, y }; },
      up(x, y, from) {
        const dx = x - from.x, dy = y - from.y;
        if (Math.hypot(dx, dy) > 28) return this.hopDir(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
        this.hopDir(y > 440 ? [0, 1] : x < W / 2 - 60 ? [-1, 0] : x > W / 2 + 60 ? [1, 0] : [0, -1]);
      },
      key(code, on) { if (!on) return; const m = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[code]; if (m) this.hopDir(m); },
      hopDir([dx, dy]) {
        if (this.hop || this.dead) return;
        const nr = clamp(this.row + dy, 0, 11), nx = clamp(this.x + dx * CELL, CELL / 2, W - CELL / 2);
        if (nr === this.row && nx === this.x) return;
        this.hop = { t: 0, fx: this.x, fy: this.row, tx: nx, ty: nr }; this.sfx('jump');
      },
      lock() { this.gems = 0; },
      kill(text) { this.lives--; this.dead = 1; this.say(text, BAD); this.sfx('crash'); this.fx.shake(this.now, 5); this.fx.burst(this.now, this.x, rowY(this.row) + 20, ['#ffffff', '#7fd0ff', '#e8604c'], { n: 12, speed: 150 }); if (this.lives <= 0) { this.end(false); this.outro = 1.0; } },
      respawn() { this.row = 11; this.x = START; this.hop = null; this.dead = 0; this.best = Math.min(this.best, 11); },
      update(dt, t) {
        for (const l of Object.values(lanes)) for (const it of l.items) { it.x += l.dir * l.speed * dt; if (l.dir > 0 && it.x > W + 40) it.x -= W + 40 + it.w + 60; if (l.dir < 0 && it.x + it.w < -40) it.x += W + 40 + it.w + 60; }
        if (this.dead) { this.dead += dt; if (this.dead > 0.9 && !this.finished) this.respawn(); return; }
        if (this.hop) {
          const h = this.hop; h.t += dt / 0.13; const u = Math.min(1, h.t);
          this.x = h.fx + (h.tx - h.fx) * u; this.drawFrog = h.fy + (h.ty - h.fy) * u;
          if (u >= 1) { this.row = h.ty; this.x = h.tx; this.hop = null; this.drawFrog = this.row; if (this.row < this.best) { this.best = this.row; this.score += 10; this.sfx('tick'); } this.land(t); }
        } else this.drawFrog = this.row;
        // Carry the frog along on whatever it rides.
        if (!this.hop && RIVER.includes(this.row)) { const l = lanes[this.row], on = l.items.find(it => this.x > it.x + 4 && this.x < it.x + it.w - 4 && !(l.turtles && Math.sin(t * 0.9 + it.ph) > 0.82)); if (!on) { this.kill('Splash!'); return; } this.x += l.dir * l.speed * dt; if (this.x < 6 || this.x > W - 6) { this.kill('Swept away!'); return; } }
        if (ROAD.includes(this.row) && !this.hop) for (const it of lanes[this.row].items) if (this.x > it.x - 6 && this.x < it.x + it.w + 6) { this.kill('Splat!'); return; }
        this.score = Math.max(this.score, 0);
      },
      land(t) {
        if (this.row === HOME_ROW) {
          const k = PADS.findIndex(p => Math.abs(this.x - p) < CELL * 0.55);
          if (k < 0 || this.home[k]) { this.kill(k < 0 ? 'Missed the pad!' : 'Already taken!'); return; }
          this.home[k] = true; this.gain(200 + Math.round(Math.max(0, level.seconds - t) * 2), 'Home safe!', GREAT); this.sfx('win'); this.fx.burst(t, PADS[k], 20, ['#f5c542', '#7ac27a', '#ffffff'], { n: 16, speed: 180 });
          if (this.home.every(Boolean)) { this.gain(300, 'All home!', GREAT); this.end(true); this.outro = 1.2; return; }
          this.respawn();
        }
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function scene(c, g, level) {
  const t = g.now;
  for (let r = 0; r < ROWS; r++) {
    const y = rowY(r), river = RIVER.includes(r), road = ROAD.includes(r);
    poly(c, r === HOME_ROW ? '#2f7a4a' : river ? (r % 2 ? '#3f8fcf' : '#3a86c4') : road ? '#4a4f5c' : '#6aa14f', [[0, y], [W, y], [W, y + CELL], [0, y + CELL]]);
    if (river) for (let i = 0; i < 5; i++) { const x = wrap(i * 80 + t * 14 * (r % 2 ? -1 : 1), 400) - 20; poly(c, '#7fc4ec', [[x, y + 12 + (i * 9) % 18], [x + 16, y + 9 + (i * 9) % 18], [x + 28, y + 13 + (i * 9) % 18]]); }
    if (road) { for (let i = 0, n = Math.ceil(W / 44); i < n; i++) poly(c, '#f5e9a0', [[i * 44 + 8, y + CELL - 2], [i * 44 + 26, y + CELL - 2], [i * 44 + 26, y + CELL], [i * 44 + 8, y + CELL]]); }
  }
  PADS.forEach((x, k) => { gem(c, '#2f8a4a', x, 20, 17, 11, { sides: 9, depth: 0.2 }); if (g.home[k]) frog(c, x, 20, 0.7, true); else { poly(c, '#f4a3c4', [[x - 3, 18], [x, 10], [x + 3, 18]]); } });
  for (const [r, l] of Object.entries(g.lanes)) {
    const y = rowY(Number(r));
    for (const it of l.items) {
      if (l.turtles !== undefined) {
        if (l.turtles) { const dive = Math.sin(t * 0.9 + it.ph); for (let k = 0; k < 3; k++) { const x = it.x + 20 + k * 40; c.globalAlpha = dive > 0.82 ? 0.25 : dive > 0.6 ? 0.6 : 1; gem(c, '#3f6f45', x, y + 20, 17, 12, { sides: 8, depth: 0.25 }); gem(c, '#5a9a5a', x, y + 20, 10, 7, { sides: 6, depth: 0.2 }); gem(c, '#8fbf6a', x + (l.dir > 0 ? 17 : -17), y + 20, 5, 4, { sides: 6, depth: 0.1 }); c.globalAlpha = 1; } }
        else { poly(c, '#8a5f3c', [[it.x, y + 8], [it.x + it.w, y + 8], [it.x + it.w - 4, y + 32], [it.x + 4, y + 32]]); poly(c, '#a9774a', [[it.x, y + 8], [it.x + it.w, y + 8], [it.x + it.w - 4, y + 18], [it.x + 4, y + 18]]); gem(c, '#c9955a', it.x + it.w, y + 20, 5, 12, { sides: 7, depth: 0.1 }); }
      } else {
        const x = it.x, w = it.w, dir = l.dir;
        shadow(c, x + w / 2, y + 34, w / 2, 4, 0.2);
        poly(c, shade(it.color, -0.2), [[x, y + 12], [x + w, y + 12], [x + w, y + 32], [x, y + 32]]); poly(c, it.color, [[x, y + 12], [x + w, y + 12], [x + w - 3, y + 20], [x + 3, y + 20]]);
        if (w < 50) { poly(c, shade(it.color, 0.15), [[x + 9, y + 12], [x + 15, y + 5], [x + w - 15, y + 5], [x + w - 9, y + 12]]); poly(c, '#bfe3f5', [[x + 13, y + 11], [x + 17, y + 7], [x + w - 17, y + 7], [x + w - 13, y + 11]]); }
        else { poly(c, '#e8e8ee', [[x + (dir > 0 ? w - 26 : 0), y + 8], [x + (dir > 0 ? w : 26), y + 8], [x + (dir > 0 ? w : 26), y + 32], [x + (dir > 0 ? w - 26 : 0), y + 32]]); }
        poly(c, '#ffe9a0', [[dir > 0 ? x + w - 3 : x, y + 22], [dir > 0 ? x + w : x + 3, y + 22], [dir > 0 ? x + w : x + 3, y + 28], [dir > 0 ? x + w - 3 : x, y + 28]]);
        for (const wx of [x + 9, x + w - 9]) gem(c, '#25262e', wx, y + 33, 5.5, 5.5, { sides: 8, depth: 0.1 });
      }
    }
  }
  if (g.dead) { c.globalAlpha = Math.max(0, 1 - g.dead); gem(c, '#ffffff', g.x, rowY(g.row) + 20, 18 + g.dead * 20, 12 + g.dead * 12, { sides: 8, depth: 0.1 }); c.globalAlpha = 1; }
  else { const fy = rowY(g.drawFrog) + 20, hopU = g.hop ? Math.sin(Math.min(1, g.hop.t) * Math.PI) * 10 : 0; shadow(c, g.x, fy + 10, 11, 4, 0.2); frog(c, g.x, fy - hopU, 1, false, g.hop ? g.hop.ty - g.hop.fy : -1, g.hop ? Math.sin(Math.min(1, g.hop.t) * Math.PI) : 0); }
  poly(c, 'rgba(29,27,22,.8)', [[0, H - 40], [W, H - 40], [W, H], [0, H]]); words(c, 'tap sides to hop sideways  |  middle to hop up', 180, H - 14, 14, '#fffaf0');
  const left = Math.max(0, level.seconds - t); c.fillStyle = 'rgba(29,27,22,.5)'; c.fillRect(0, 0, W, 4); c.fillStyle = left < 20 ? '#e8412b' : '#f5c542'; c.fillRect(0, 0, W * left / level.seconds, 4);
}
function frog(c, x, y, s = 1, sit = false, dir = -1, stretch = 0) {
  c.save(); c.translate(x, y); c.scale(s * (1 - 0.14 * stretch), s * (1 + 0.28 * stretch)); if (dir > 0) c.scale(1, -1);
  const kick = 4 + 8 * stretch;
  limb(c, '#2f8a4a', -9, 3, -15 - 3 * stretch, 7 + 2 * stretch, -13 - 5 * stretch, 9 + kick, 5.5, 4.6, 3.6); limb(c, '#2f8a4a', 9, 3, 15 + 3 * stretch, 7 + 2 * stretch, 13 + 5 * stretch, 9 + kick, 5.5, 4.6, 3.6);
  for (const sx of [-1, 1]) gem(c, '#3f9a5a', sx * (13 + 5 * stretch), 10 + kick, 4.4, 2.6, { sides: 6, depth: 0.15 });
  gem(c, '#4fc46a', 0, 2, 13, 11, { sides: 9, depth: 0.28 }); gem(c, '#cfe9a8', 0, 6, 7, 5, { sides: 7, depth: 0.1 });
  for (const e of [-6, 6]) { gem(c, '#4fc46a', e, -7, 5.5, 5.5, { sides: 7, depth: 0.2 }); gem(c, '#ffffff', e, -8, 3.4, 3.4, { sides: 7, depth: 0 }); gem(c, '#1d2433', e, -8.5, 1.7, 1.7, { sides: 6, depth: 0 }); }
  c.restore();
}
