// Dodge Arena: survive in the ring. Balls come in from the edge, so watch the warnings, grab stars, and keep moving.
import { shade, poly, gem, shadow, words, star as starPoly } from '../lowpoly.js';
import { W, H, base, clamp, dist, GOOD, BAD, GREAT } from '../kit.js';

const CX = 180, CY = 270;
const TYPES = { red: { r: 11, c: '#e8412b', sp: 1, bounce: 0 }, fast: { r: 7, c: '#f08a3c', sp: 1.7, bounce: 0 }, big: { r: 20, c: '#8a5fc4', sp: 0.65, bounce: 0 }, bouncy: { r: 10, c: '#2fa3b5', sp: 1.1, bounce: 3 } };

export default {
  id: 'dodge', title: 'Dodge Arena', tag: 'Action', color: '#c8412b', tapKey: false,
  blurb: 'Survive the dodgeball ring. Red flashes mean a ball is coming. Stars are worth the risk.',
  how: 'Touch anywhere and drag to use the control stick: your player runs the way you push it. Dodge the balls, grab the stars, and use shields to take a hit for free.',
  keys: 'Arrow keys or WASD, or click and drag for the stick.',
  levels: [
    { name: 'Gym Class', radius: 160, spawn: 1.3, ramp: 0.012, speed: 130, types: ['red'], seconds: 45, stars: [250, 420, 600] },
    { name: 'Field Day', radius: 160, spawn: 1.1, ramp: 0.014, speed: 150, types: ['red', 'fast'], seconds: 45, stars: [300, 480, 680] },
    { name: 'Big Game', radius: 160, spawn: 1.0, ramp: 0.016, speed: 160, types: ['red', 'fast', 'big'], seconds: 50, stars: [340, 540, 760] },
    { name: 'Ricochet', radius: 160, spawn: 0.95, ramp: 0.016, speed: 170, types: ['red', 'bouncy', 'fast', 'big'], seconds: 50, stars: [380, 600, 820] },
    { name: 'Shrinking Ring', radius: 160, shrink: 50, spawn: 0.85, ramp: 0.018, speed: 180, types: ['red', 'bouncy', 'fast', 'big'], seconds: 55, stars: [420, 660, 900] },
  ],
  make(level, rand) {
    return base({
      level, p: { x: CX, y: CY, vx: 0, vy: 0 }, tx: CX, ty: CY, stick: null, lives: 3, safe: 0, shield: 0, balls: [], warns: [], stars: [], pickups: [], nextSpawn: 1.0, nextStar: 2.5, collected: 0, hitFlash: 0,
      ring(t) { return level.radius - (level.shrink ? level.shrink * Math.min(1, t / level.seconds) : 0); },
      hud() { return `Lives ${this.lives}${this.shield ? '  Shield' : ''}`; },
      // A control stick wherever you touch: push it the way you want to run, and push harder to run faster.
      down(x, y, id) { if (!this.stick) this.stick = { id, x0: x, y0: y, x, y }; },
      move(x, y, id) { if (this.stick && this.stick.id === id) { this.stick.x = x; this.stick.y = y; } },
      up(x, y, from, id) { if (this.stick && this.stick.id === id) this.stick = null; },
      lock() { this.gems = Math.floor(this.score / 150); },
      update(dt, t) {
        const k = this.keys, ax = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), ay = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
        if (ax || ay) { this.tx = this.p.x + ax * 80; this.ty = this.p.y + ay * 80; }
        // The stick's push (0 to 1) sets the speed; the keys and the test bot aim at a point instead.
        let spd = 270;
        if (this.stick) { const sx = this.stick.x - this.stick.x0, sy = this.stick.y - this.stick.y0, sd = Math.hypot(sx, sy), m = Math.min(1, sd / 46); if (sd > 6) { this.tx = this.p.x + sx / sd * 80; this.ty = this.p.y + sy / sd * 80; spd = 270 * Math.max(0.25, m); } else { this.tx = this.p.x; this.ty = this.p.y; } }
        const p = this.p, dx = this.tx - p.x, dy = this.ty - p.y, d = Math.hypot(dx, dy), step = Math.min(d, spd * dt);
        if (d > 1) { p.x += dx / d * step; p.y += dy / d * step; }
        const R = this.ring(t), pd = dist(p.x, p.y, CX, CY); if (pd > R - 12) { p.x = CX + (p.x - CX) / pd * (R - 12); p.y = CY + (p.y - CY) / pd * (R - 12); }
        this.safe = Math.max(0, this.safe - dt); this.hitFlash = Math.max(0, this.hitFlash - dt);
        // New throws are announced at the edge first.
        if (t > this.nextSpawn) {
          const a = rand() * Math.PI * 2, kind = level.types[Math.floor(rand() * level.types.length)], ty = TYPES[kind];
          this.warns.push({ a, kind, at: t, tx: p.x + (rand() - 0.5) * 60, ty: p.y + (rand() - 0.5) * 60 });
          this.nextSpawn = t + Math.max(0.3, level.spawn - t * level.ramp) * (0.7 + rand() * 0.6);
        }
        for (const w of this.warns) if (t - w.at > 0.7 && !w.done) {
          w.done = true; const ty = TYPES[w.kind], sx = CX + Math.cos(w.a) * (R + 8), sy = CY + Math.sin(w.a) * (R + 8), ang = Math.atan2(w.ty - sy, w.tx - sx), sp = level.speed * ty.sp + t * 0.8;
          this.balls.push({ x: sx, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, kind: w.kind, r: ty.r, bounces: ty.bounce, spin: rand() * 6 }); this.sfx('whoosh');
        }
        this.warns = this.warns.filter(w => !w.done);
        for (const b of this.balls) {
          b.x += b.vx * dt; b.y += b.vy * dt; b.spin += dt * 6;
          const bd = dist(b.x, b.y, CX, CY);
          if (b.bounces > 0 && bd > R - b.r && bd < R + 20 && b.vx * (b.x - CX) + b.vy * (b.y - CY) > 0) { const nx = (b.x - CX) / bd, ny = (b.y - CY) / bd, vn = b.vx * nx + b.vy * ny; b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; b.bounces--; this.sfx('bounce'); }
          if (!this.safe && dist(b.x, b.y, p.x, p.y) < b.r + 9) {
            b.dead = true;
            if (this.shield) { this.shield = 0; this.say('Shield!', GREAT); this.sfx('boing'); }
            else { this.lives--; this.safe = 1.3; this.hitFlash = 0.4; this.say('Ouch!', BAD); this.sfx('hit'); this.fx.shake(t, 6); this.fx.burst(t, p.x, p.y, ['#ffffff', '#e8412b'], { n: 10 }); if (this.lives <= 0) { this.end(false); this.outro = 1.0; } }
          }
        }
        this.balls = this.balls.filter(b => !b.dead && dist(b.x, b.y, CX, CY) < R + 90);
        if (t > this.nextStar) { const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * (R - 30); const shield = rand() < 0.2; this.pickups.push({ x: CX + Math.cos(a) * rr, y: CY + Math.sin(a) * rr, shield, born: t }); this.nextStar = t + 1.8 + rand() * 1.6; }
        for (const s of this.pickups) if (dist(s.x, s.y, p.x, p.y) < 20) { s.got = true; if (s.shield) { this.shield = 1; this.say('Shield!', GREAT); this.sfx('ding'); } else { this.collected++; this.sfx('coin'); } }
        this.pickups = this.pickups.filter(s => !s.got && t - s.born < 7);
        this.score = Math.floor(t * 8) + this.collected * 25;
      },
      draw(c) { scene(c, this, level); },
    });
  },
};

function scene(c, g, level) {
  const t = g.now, R = g.ring(t);
  c.fillStyle = '#2a3250'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) poly(c, i % 2 ? '#2e3757' : '#333c5f', [[i * 46 - 10, 0], [i * 46 + 30, 0], [i * 46 + 10, H]]);
  gem(c, '#8f6a45', CX, CY, 176, 176, { sides: 24, depth: 0.08 });
  gem(c, '#d9a366', CX, CY, R, R, { sides: 24, depth: 0.1, turn: 0.1 });
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.beginPath(); c.arc(CX, CY, 40, 0, 7); c.stroke(); c.beginPath(); c.moveTo(CX - R, CY); c.lineTo(CX + R, CY); c.stroke();
  c.strokeStyle = '#e8412b'; c.lineWidth = 6; c.beginPath(); c.arc(CX, CY, R, 0, 7); c.stroke();
  for (const w of g.warns) { const u = (t - w.at) / 0.7, ex = CX + Math.cos(w.a) * R, ey = CY + Math.sin(w.a) * R; c.globalAlpha = 0.4 + 0.5 * Math.sin(u * 25) ** 2; poly(c, '#e8412b', [[ex + Math.cos(w.a) * 20, ey + Math.sin(w.a) * 20], [ex + Math.cos(w.a + 2.4) * 20, ey + Math.sin(w.a + 2.4) * 20], [ex + Math.cos(w.a - 2.4) * 20, ey + Math.sin(w.a - 2.4) * 20]]); c.globalAlpha = 1; }
  for (const s of g.pickups) { const y = s.y + Math.sin(t * 4 + s.x) * 2, a = t - s.born > 5 ? (Math.floor(t * 10) % 2 ? 0.3 : 1) : 1; c.globalAlpha = a; if (s.shield) { gem(c, '#5aa0ea', s.x, y, 12, 12, { sides: 8, depth: 0.3 }); gem(c, '#cfe8ff', s.x, y, 6, 6, { sides: 8, depth: 0.1 }); } else starPoly(c, '#f5c542', s.x, y, 12, t); c.globalAlpha = 1; }
  for (const b of g.balls) { const ty = TYPES[b.kind]; shadow(c, b.x + 3, b.y + 5, b.r, b.r * 0.4, 0.25); gem(c, ty.c, b.x, b.y, b.r, b.r, { sides: 9, depth: 0.35, turn: b.spin }); gem(c, shade(ty.c, 0.4), b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.3, b.r * 0.3, { sides: 6, depth: 0 }); }
  const p = g.p, blink = g.safe > 0 && Math.floor(t * 14) % 2;
  if (!blink) {
    shadow(c, p.x + 2, p.y + 8, 11, 4, 0.3);
    if (g.shield) { c.strokeStyle = '#7fd0ff'; c.lineWidth = 3; c.globalAlpha = 0.8; c.beginPath(); c.arc(p.x, p.y, 17, 0, 7); c.stroke(); c.globalAlpha = 1; }
    gem(c, '#1f5f9e', p.x, p.y + 2, 10, 10, { sides: 8, depth: 0.28 }); gem(c, '#e8b58e', p.x, p.y - 8, 7, 7, { sides: 8, depth: 0.2 });
    poly(c, '#c8412b', [[p.x - 7, p.y - 11], [p.x + 7, p.y - 11], [p.x + 5, p.y - 16], [p.x - 5, p.y - 16]]); gem(c, '#1d2433', p.x + 2, p.y - 8, 1.3, 1.5, { sides: 6, depth: 0 });
  }
  if (g.hitFlash > 0) { c.globalAlpha = g.hitFlash; c.fillStyle = '#e8412b'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  words(c, level.name, 180, 26, 16, '#fffaf0', '#1d1b16');
  drawStick(c, g.stick);
  if (t < 5 && !g.stick) words(c, 'Touch anywhere and drag to run', 180, 482, 14, '#fffaf0', '#1d1b16');
  if (t < 4) words(c, 'Red arrows show where balls will come from', 180, 504, 14, '#fffaf0', '#1d1b16');
}

// The on-screen control stick: a ring where you touched and a knob that follows your finger.
function drawStick(c, st) {
  if (!st) return;
  const dx = st.x - st.x0, dy = st.y - st.y0, d = Math.hypot(dx, dy) || 1, m = Math.min(d, 46), kx = st.x0 + dx / d * m, ky = st.y0 + dy / d * m;
  c.globalAlpha = 0.4; c.fillStyle = '#1d1b16'; c.beginPath(); c.arc(st.x0, st.y0, 46, 0, 7); c.fill();
  c.globalAlpha = 0.8; c.lineWidth = 4; c.strokeStyle = '#fffaf0'; c.beginPath(); c.arc(st.x0, st.y0, 46, 0, 7); c.stroke();
  c.globalAlpha = 0.95; gem(c, '#fffaf0', kx, ky, 17, 17, { sides: 12, depth: 0.2 }); c.globalAlpha = 1;
}
