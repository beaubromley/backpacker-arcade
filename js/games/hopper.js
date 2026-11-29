// Sky Hopper: bounce up a mountain of ledges. Steer left and right, grab stars, spring over gaps, and stomp the bats.
import { shade, poly, gem, beam, gradient, sky, ridge, cloud, shadow, words, star as starPoly } from '../lowpoly.js';
import { W, H, base, clamp, wrap, GOOD, BAD, GREAT } from '../kit.js';

const GRAV = 1250, JUMP = 640, SPRING = 1000, PW = 62;
const SKIES = [['#8fd0f0', '#eaf7e0'], ['#7fb4e6', '#eef6ff'], ['#5a86c8', '#cfe3f6'], ['#46538f', '#c9b3d9'], ['#1f2547', '#59609a']];

export default {
  id: 'hopper', title: 'Sky Hopper', tag: 'Action', color: '#7ac27a', wide: true, tapKey: false,
  blurb: 'Bounce your way up the mountain. Springs, moving ledges, crumbling rock and cranky bats.',
  how: 'Drag left and right to steer. You bounce by yourself. Land on top of the bats to stomp them.',
  keys: 'Left and right arrows, or A and D.',
  levels: [
    { name: 'Foothills', summit: 2400, gap: 95, move: 0.1, crumble: 0.05, spring: 0.08, bats: 0, seconds: 90, stars: [300, 600, 850] },
    { name: 'Pine Ridge', summit: 3600, gap: 105, move: 0.2, crumble: 0.12, spring: 0.08, bats: 0.04, seconds: 100, stars: [450, 800, 1100] },
    { name: 'Cloud Line', summit: 4800, gap: 112, move: 0.25, crumble: 0.18, spring: 0.07, bats: 0.07, seconds: 110, stars: [600, 1000, 1400] },
    { name: 'Storm Peak', summit: 6000, gap: 118, move: 0.3, crumble: 0.22, spring: 0.07, bats: 0.1, seconds: 120, stars: [700, 1250, 1700] },
    { name: 'The Summit', summit: 7500, gap: 124, move: 0.35, crumble: 0.26, spring: 0.06, bats: 0.12, seconds: 130, stars: [900, 1600, 2200] },
  ],
  make(level, rand) {
    const plats = [], stars = [], bats = [];
    const cols = Math.max(1, Math.round(W / 360)); // a wider board gets more ledges per row
    let y = 460; plats.push({ x: W / 2 - PW / 2, y, k: 'rock', w: PW * 1.6 });
    while (y > -level.summit - 200) {
      y -= 50 + rand() * (level.gap - 50);
      for (let ci = 0; ci < cols; ci++) {
      const r = rand(), k = r < level.move ? 'move' : r < level.move + level.crumble ? 'crumble' : r < level.move + level.crumble + level.spring ? 'spring' : 'rock';
      const w = PW - (y < -level.summit * 0.5 ? 8 : 0), x = 10 + (ci + rand()) * (W - 20 - w) / cols;
      plats.push({ x, y, k, w, ox: x, ph: rand() * 6, gone: 0 });
      if (rand() < 0.28) stars.push({ x: x + w / 2, y: y - 30, got: false });
      if (rand() < level.bats && y < 300) bats.push({ x: rand() * W, y: y - 60, dir: rand() < 0.5 ? 1 : -1, dead: false });
      }
    }
    return base({
      level, plats, stars, bats, x: W / 2, y: 420, vx: 0, vy: -JUMP, tx: W / 2, face: 1, cam: 0, top: 0, collected: 0, stomps: 0, jet: 0,
      meters() { return Math.round(this.top / 10); },
      hud() { return `${this.meters()}m of ${level.summit / 10}m`; },
      down(x) { this.tx = x; }, move(x) { this.tx = x; }, hover(x) { this.tx = x; },
      lock() { this.gems = Math.floor(this.score / 120) + (this.win ? 8 : 0); },
      update(dt, t) {
        const k = this.keys, dir = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
        if (dir) this.tx = this.x + dir * 120;
        const want = clamp((this.tx - this.x) * 7, -330 * Math.max(1, W / 480), 330 * Math.max(1, W / 480));
        this.vx += (want - this.vx) * Math.min(1, dt * 10); this.x += this.vx * dt; if (this.vx) this.face = this.vx > 0 ? 1 : -1;
        if (this.x < -10) this.x += W + 20; if (this.x > W + 10) this.x -= W + 20;
        const prev = this.y; this.vy += GRAV * dt; this.y += this.vy * dt;
        for (const p of plats) {
          if (p.k === 'move') p.x = clamp(p.ox + Math.sin(t * 1.4 + p.ph) * 60, 6, W - 6 - p.w);
          if (p.gone) { p.gone += dt; continue; }
          if (this.vy > 0 && prev + 10 <= p.y + 2 && this.y + 10 >= p.y && this.x + 9 > p.x && this.x - 9 < p.x + p.w) {
            this.y = p.y - 10;
            if (p.k === 'spring') { this.vy = -SPRING; this.sfx('boing'); this.say('Boing!', GREAT); } else { this.vy = -JUMP; this.sfx('bounce'); }
            if (p.k === 'crumble') { p.gone = 0.001; this.sfx('thud'); }
            this.fx.burst(t, this.x, this.sy(p.y), ['#ffffff', '#d9c9a0'], { n: 4, speed: 70, up: 20, life: 0.4 });
          }
        }
        for (const s of stars) if (!s.got && Math.hypot(s.x - this.x, s.y - this.y) < 20) { s.got = true; this.collected++; this.sfx('coin'); }
        for (const b of bats) {
          if (b.dead) continue;
          b.x += b.dir * 55 * dt; if (b.x < 10 || b.x > W - 10) b.dir *= -1;
          if (Math.abs(b.x - this.x) < 20 && Math.abs(b.y - this.y) < 18) {
            if (this.vy > 80 && this.y < b.y) { b.dead = true; this.vy = -JUMP * 0.9; this.stomps++; this.say('Stomp! +50', GREAT); this.sfx('hit'); this.fx.burst(t, this.x, this.sy(b.y), ['#4a3f55', '#ffffff'], { n: 8 }); }
            else { this.say('Ouch!', BAD); this.sfx('crash'); this.end(false); this.outro = 1.0; }
          }
        }
        this.top = Math.max(this.top, 420 - this.y);
        this.cam = Math.min(this.cam, this.y - 300);
        this.score = this.meters() + this.collected * 10 + this.stomps * 50 + (this.win ? 400 : 0);
        if (this.top >= level.summit && !this.win) { this.win = true; this.gain(400, 'Summit!', GREAT); this.sfx('win'); this.end(true); this.outro = 1.2; }
        if (this.y > this.cam + H + 30 && !this.finished) { this.say('You fell!', BAD); this.sfx('lose'); this.end(false); this.outro = 1.0; }
      },
      sy(wy) { return wy - this.cam; },
      draw(c) { scene(c, this, level); },
    });
  },
};

function scene(c, g, level) {
  const p = clamp(g.top / level.summit, 0, 1), i = Math.min(SKIES.length - 2, Math.floor(p * (SKIES.length - 1))), u = p * (SKIES.length - 1) - i;
  const mix = (a, b) => { const A = [1, 3, 5].map(k => parseInt(a.slice(k, k + 2), 16)), B = [1, 3, 5].map(k => parseInt(b.slice(k, k + 2), 16)); return `rgb(${A.map((v, k) => Math.round(v + (B[k] - v) * u)).join(',')})`; };
  c.fillStyle = gradient(c, 0, H, mix(SKIES[i][0], SKIES[i + 1][0]), mix(SKIES[i][1], SKIES[i + 1][1])); c.fillRect(0, 0, W, H);
  if (p > 0.6) for (let k = 0; k < 20; k++) { c.fillStyle = `rgba(255,255,255,${0.2 + p * 0.5})`; c.fillRect((k * 71) % W, (k * 37 + g.cam * 0.05) % H, 2, 2); }
  for (let k = 0, n = Math.ceil(W / 150) + 2; k < n; k++) cloud(c, wrap(k * 150 + 30, n * 150) - 80, wrap(k * 160 - g.cam * 0.3, 700) - 80, 1 - (k % 4) * 0.15);
  ridge(c, '#8fa8c0', 520 - Math.max(-100, g.cam * 0.12) + 20, 150, 0, 160, 900);
  // Platforms.
  for (const pl of g.plats) {
    const y = g.sy(pl.y); if (y < -20 || y > H + 20 || (pl.gone > 0.5)) continue;
    const col = pl.k === 'move' ? '#5a97bd' : pl.k === 'crumble' ? '#b8885a' : pl.k === 'spring' ? '#7ac27a' : '#7ac27a', a = pl.gone ? 1 - pl.gone * 2 : 1;
    c.globalAlpha = Math.max(0, a); const off = pl.gone ? pl.gone * 40 : 0;
    poly(c, shade('#8a6a4a', -0.1), [[pl.x + 3, y + 3 + off], [pl.x + pl.w - 3, y + 3 + off], [pl.x + pl.w - 10, y + 13 + off], [pl.x + 10, y + 13 + off]]);
    poly(c, shade(col, 0.1), [[pl.x, y + off], [pl.x + pl.w, y + off], [pl.x + pl.w - 3, y + 6 + off], [pl.x + 3, y + 6 + off]]); poly(c, shade(col, -0.2), [[pl.x + 3, y + 6 + off], [pl.x + pl.w - 3, y + 6 + off], [pl.x + pl.w - 4, y + 9 + off], [pl.x + 4, y + 9 + off]]);
    if (pl.k === 'spring') { const sx = pl.x + pl.w / 2; beam(c, '#cfd5df', sx - 6, y, sx + 6, y - 8, 3, 3); beam(c, '#cfd5df', sx + 6, y - 8, sx - 6, y - 14, 3, 3); poly(c, '#e8412b', [[sx - 9, y - 14], [sx + 9, y - 14], [sx + 7, y - 18], [sx - 7, y - 18]]); }
    c.globalAlpha = 1;
  }
  for (const s of g.stars) { const y = g.sy(s.y); if (s.got || y < -20 || y > H + 20) continue; starPoly(c, '#f5c542', s.x, y + Math.sin(g.now * 4 + s.x) * 3, 9, g.now); }
  for (const b of g.bats) { if (b.dead) continue; const y = g.sy(b.y), fl = Math.sin(g.now * 14 + b.x) * 8; poly(c, '#4a3f55', [[b.x - 16, y - fl], [b.x, y - 2], [b.x - 4, y + 4]]); poly(c, '#4a3f55', [[b.x + 16, y - fl], [b.x, y - 2], [b.x + 4, y + 4]]); gem(c, '#6a5a78', b.x, y + 2, 8, 7, { sides: 7, depth: 0.2 }); gem(c, '#ffffff', b.x - 3, y, 2, 2, { sides: 6, depth: 0 }); gem(c, '#ffffff', b.x + 3, y, 2, 2, { sides: 6, depth: 0 }); }
  // The hopper: a little round climber with a backpack and a hat.
  const y = g.sy(g.y), sq = clamp(Math.abs(g.vy) / 1000, 0, 0.18), f = g.face;
  shadow(c, g.x, y + 12, 10, 3, 0.15);
  c.save(); c.translate(g.x, y); c.scale(f * (1 - sq * 0.5), 1 + sq); poly(c, '#d9822b', [[-13, -10], [-6, -12], [-6, 4], [-13, 2]]);
  gem(c, '#5a97bd', 0, -2, 11, 11, { sides: 9, depth: 0.28 }); gem(c, '#f2c9a0', 3, -8, 7, 7, { sides: 8, depth: 0.2 });
  poly(c, '#c8412b', [[-5, -12], [11, -12], [8, -18], [-2, -18]]); poly(c, '#a8321f', [[-7, -12], [12, -12], [12, -10], [-7, -10]]);
  gem(c, '#1d2433', 6, -9, 1.4, 1.6, { sides: 6, depth: 0 }); beam(c, '#2a3a5c', -3, 8, -4, 13, 3.5, 3); beam(c, '#2a3a5c', 4, 8, 5, 13, 3.5, 3); c.restore();
  c.fillStyle = 'rgba(29,27,22,.55)'; c.fillRect(20, 8, W - 40, 6); c.fillStyle = '#f5c542'; c.fillRect(20, 8, (W - 40) * p, 6);
  if (g.now < 5) words(c, 'Drag left and right to steer', W / 2, 480, 16, '#1d2433', '#ffffff');
}
